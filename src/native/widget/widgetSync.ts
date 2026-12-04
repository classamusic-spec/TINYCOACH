/**
 * The iPhone widget's side of the app (b7 native; started by nativeBoot.ts on iOS only):
 * - **The snapshot.** Whenever something the widget shows changes (the habits and their checks, rest days, the name,
 *   the form, sleep, the trip, the day's energy, the clock settings), a new snapshot (./snapshot.ts) goes to the App
 *   Group a moment later (WRITE_DEBOUNCE_MS, so a burst of changes is one write), and right away when the app goes to
 *   the background. An unchanged snapshot isn't written again (each write reloads the widget).
 * - **Checks from the widget.** The widget's check button saves a pending check-in in the App Group (the widget can't
 *   reach the app's data). On launch and every time the app comes back, each one is applied through the normal
 *   `completeHabit` path, so it counts like a check on Today: once (a step already checked stays as it is), for the
 *   day the widget showed it (a check made late last night still counts for last night), and never for a day that
 *   hasn't started (it waits). A check for a habit that was deleted meanwhile is dropped.
 */
import { App } from '@capacitor/app';
import { completeHabit } from '@/game/services/habitService';
import { todayKey } from '@/game/services/progression';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { energyOn, useEnergy } from '@/stores/energyStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import type { DateKey } from '@/utils/time';
import { zonedEpoch } from '../reminders/plan';
import { TinyCoachNative, type PendingCheck } from '../tinyCoachPlugin';
import { buildSnapshot, snapshotSignature, type WidgetSnapshot } from './snapshot';

/** Changes this close together are one write. */
export const WRITE_DEBOUNCE_MS = 1500;
/** An unchanged snapshot is still written again after this long (its `until` moves on). */
export const REFRESH_MS = 6 * 60 * 60 * 1000;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The snapshot for right now, from the live stores (null before onboarding: the widget shows its "open the app" face). */
export function currentSnapshot(now: number = Date.now()): WidgetSnapshot | null {
  const profile = useProfile.getState();
  if (!profile.onboarded) return null;
  const s = useSettings.getState();
  const h = useHabits.getState();
  const pet = usePet.getState();
  return buildSnapshot({
    now,
    timeZone: effectiveTimeZone(s),
    dayStartHour: s.dayStartHour,
    petName: profile.petName,
    stage: useProgress.getState().stage,
    habits: h.habits,
    completions: h.completions,
    restDays: h.restDays,
    pet: { asleep: pet.asleep, wokeAt: pet.wokeAt, tuckedAt: pet.lastCare.tuck ?? null },
    sleep: { bedtimeHour: s.bedtimeHour, wakeHour: s.wakeHour },
    trip: useExpeditions.getState().current,
    energyOn,
  });
}

let last: { sig: string | null; at: number } | null = null;
let chain: Promise<unknown> = Promise.resolve();

/** Queue `job` after every earlier widget job (never two at once); a failure (no widget on this phone) is skipped. */
function queue<T>(job: () => Promise<T>, fallback: T): Promise<T> {
  const run = chain.then(job).catch(() => fallback);
  chain = run;
  return run;
}

/** Write the snapshot now (skipped when it shows what the widget already has, unless `force`). */
export function writeSnapshotNow({ force = false, now }: { force?: boolean; now?: number } = {}): Promise<boolean> {
  return queue(async () => {
    const t = now ?? Date.now();
    const snap = currentSnapshot(t);
    const sig = snap ? snapshotSignature(snap) : null;
    if (!force && last && last.sig === sig && t - last.at < REFRESH_MS) return false;
    await TinyCoachNative.writeSnapshot({ json: snap ? JSON.stringify(snap) : null });
    last = { sig, at: t };
    return true;
  }, false);
}

function validCheck(c: unknown): c is PendingCheck {
  const x = c as Partial<PendingCheck> | null;
  return (
    !!x &&
    typeof x.id === 'string' &&
    typeof x.habitId === 'string' &&
    x.habitId.length > 0 &&
    typeof x.day === 'string' &&
    DAY.test(x.day) &&
    typeof x.at === 'number' &&
    Number.isFinite(x.at)
  );
}

/** A moment inside `day` for completeHabit: the tap itself, or that day's noon if the clock settings changed since. */
function momentIn(day: DateKey, at: number): Date {
  if (todayKey(new Date(at)) === day) return new Date(at);
  return new Date(zonedEpoch(day, 12 * 60, effectiveTimeZone(useSettings.getState())));
}

/**
 * Apply the widget's check-ins (see the header). Returns how many steps they checked. The snapshot is written before
 * the check-ins are cleared, so the widget never shows an applied step as open for a moment.
 */
export function applyWidgetChecks(now: number = Date.now()): Promise<number> {
  return queue(async () => {
    if (!useProfile.getState().onboarded || littleSproutsActive(window.location.pathname)) return 0;
    const { checks } = await TinyCoachNative.readPending();
    if (!checks?.length) return 0;
    const today = todayKey(new Date(now));
    const clear: string[] = [];
    const seen = new Set<string>();
    let applied = 0;
    for (const c of [...checks].sort((a, b) => (a?.at ?? 0) - (b?.at ?? 0))) {
      if (!validCheck(c)) {
        if (typeof (c as { id?: unknown })?.id === 'string') clear.push((c as { id: string }).id);
        continue;
      }
      if (c.day > today) continue; // a day that hasn't started here yet (the clock moved back): it waits
      clear.push(c.id);
      const key = `${c.habitId}|${c.day}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (completeHabit(c.habitId, { lowEnergy: c.tiny === true, now: momentIn(c.day, c.at) }).status === 'completed') applied += 1;
    }
    if (applied > 0) {
      const snap = currentSnapshot(now);
      await TinyCoachNative.writeSnapshot({ json: snap ? JSON.stringify(snap) : null });
      last = { sig: snap ? snapshotSignature(snap) : null, at: now };
    }
    if (clear.length) await TinyCoachNative.clearPending({ ids: clear });
    return applied;
  }, 0);
}

/** Delete all data: the widget forgets everything (its empty face until a new garden). */
export async function eraseWidget(): Promise<void> {
  last = null;
  try {
    await TinyCoachNative.eraseWidget();
  } catch {
    /* no widget on this phone */
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;

function scheduleWrite(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    void writeSnapshotNow();
  }, WRITE_DEBOUNCE_MS);
}

/** The app is leaving the screen: write what's pending now (a trip that just set off shows as out exploring). */
function flush(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
  void writeSnapshotNow();
}

let catching: Promise<unknown> | null = null;

/**
 * The app is back (or just started): the widget's check-ins count, then the widget catches up. Coming back fires
 * both Capacitor's `resume` and the page's `visibilitychange`: one catch-up covers both.
 */
function catchUp(): void {
  if (catching) return;
  catching = applyWidgetChecks()
    .then(() => writeSnapshotNow({ force: true }))
    .finally(() => {
      catching = null;
    });
}

/** Start (nativeBoot.ts, iOS, once). Returns a stop function. */
export function installWidget(): () => void {
  const watch = <S, T>(store: { subscribe: (fn: (s: S, prev: S) => void) => () => void }, pick: (s: S) => T[]) =>
    store.subscribe((s, prev) => {
      const a = pick(s);
      const b = pick(prev);
      if (a.some((v, i) => v !== b[i])) scheduleWrite();
    });
  const offs = [
    watch(useHabits, (s) => [s.habits, s.completions, s.restDays]),
    watch(useProfile, (s) => [s.petName, s.onboarded]),
    watch(useProgress, (s) => [s.stage]),
    watch(usePet, (s) => [s.asleep, s.wokeAt, s.lastCare.tuck]),
    watch(useSettings, (s) => [s.timeZone, s.chosenTimeZone, s.dayStartHour, s.bedtimeHour, s.wakeHour]),
    watch(useExpeditions, (s) => [s.current]),
    watch(useEnergy, (s) => [s.days]),
  ];
  const onVisibility = () => (document.visibilityState === 'visible' ? catchUp() : flush());
  document.addEventListener('visibilitychange', onVisibility);
  const resume = App.addListener('resume', catchUp);
  const pause = App.addListener('pause', flush);
  catchUp();
  return () => {
    offs.forEach((off) => off());
    document.removeEventListener('visibilitychange', onVisibility);
    for (const h of [resume, pause]) void h.then((x) => x.remove()).catch(() => undefined);
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
  };
}

/** Tests: forget what was written. */
export function __resetWidgetSync(): void {
  last = null;
  chain = Promise.resolve();
  catching = null;
  if (timer !== undefined) clearTimeout(timer);
  timer = undefined;
}
