/**
 * "Do it together" (batch b7): the session's actions and its watcher's tick (the lazy helpers' chunk: none of this
 * loads with the app). The rules are session.ts; the saved record is stores/togetherStore.ts.
 *
 * - `beginTogether(habitId)`: starts a session at once (Mallow wakes up for it if it was asleep), with a soft sound and
 *   one line; asking for the task already running just shows it; another task's session is never replaced without
 *   asking (the sheet offers "Switch to …").
 * - `chooseTimer`, `switchTogether`, `endTogether` (the sheet's buttons).
 * - `tickTogether` (the watcher, once a second on Home): lets go of a stale session, ends one whose task was checked
 *   off some other way or deleted, notices the gentle timer's end (a soft chime and a line if it ended just now), says
 *   a rare line (about one every 2–3 minutes), and keeps Mallow awake through a bedtime nap while you work (never when
 *   it was tucked in).
 */
import { haptic } from '@/design-system/haptics';
import { sound } from '@/sound/soundEngine';
import { useTogether, type TogetherSession } from '@/stores/togetherStore';
import { completionKey, useHabits, type Habit } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { energyOn } from '@/stores/energyStore';
import { companionAsleep, isBedtime, WAKE_GRACE_MS } from '@/game/rules/care';
import { mimicWant, type MimicVariant, type MimicWant } from '@/game/rules/together';
import { todayKey } from '@/game/services/progression';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { useStage } from '@/game/scene/stageStore';
import { isWatching } from '@/features/watch/watchStore';
import { mimicLine, togetherLine } from '@/features/home/lines/together';
import { sayWhenFree, toolSound } from '@/features/focus/toolsShared';
import { localHour } from '@/utils/time';
import { askFor, BACK_AFTER_MS, endOutcome, isStale, lineKind, nextLineAt, phaseOf, startSession, withTimer, type TogetherEnd } from './session';

/** A timer end noticed within this long of the moment it ran out is "now" (a chime); later, it ended while away. */
const LIVE_END_MS = 5_000;
/** How often the watcher looks at Mallow's after-wake grace at bedtime while you work (ms); it tops the grace up when
 * less than two of these are left, so Mallow never dozes off mid-session. */
const AWAKE_EVERY_MS = 60_000;

/** Memory only: the lines said in this session (the start line is the first), the timer ends noticed, the last wake. */
const lines = { session: 0, said: 0, lastAt: 0 };
const ended = new Set<string>();
let awakeAt = 0;
let hiddenAt: number | null = null;

const sessionNow = () => useTogether.getState().session;
const habitOf = (s: TogetherSession | null): Habit | undefined => (s ? useHabits.getState().habits.find((h) => h.id === s.habitId) : undefined);
const doneToday = (h: Habit) => !!useHabits.getState().completions[completionKey(h.id, todayKey())];

/** Mallow is asleep right now (tucked in, or napping through bedtime). */
function asleepNow(now: number): boolean {
  const s = useSettings.getState();
  return companionAsleep(usePet.getState(), s, localHour(new Date(now), s.timeZone), now);
}

/** What Mallow is doing for the running session right now (the same rule the 3D world follows), or null. */
export function mimicNow(now = Date.now()): MimicWant | null {
  const habit = habitOf(sessionNow());
  if (!habit) return null;
  const s = useSettings.getState();
  return mimicWant({
    category: habit.category,
    view: useStage.getState().view,
    watching: isWatching(),
    tour: !useProfile.getState().tutorialDone,
    asleep: asleepNow(now),
    reduced: prefersReducedMotion(s.motion),
    lowStim: s.calm?.lowStim ?? false,
    lowEnergy: energyOn(todayKey()) === 'low',
    stage: useProgress.getState().hatched ? useProgress.getState().stage : 0,
  });
}

type LineKind = 'start' | 'mimic' | 'company' | 'timerEnd' | 'notNow' | 'back';

/**
 * Is a line still true at the moment it is said (b7 audit: a line may wait for another reply to end, and "We did it"
 * could end the session meanwhile, so its start line came over the bag's card)? The session it was about still runs
 * (for "Not now", which comes after the end: no session has started since); a line about its own task needs Mallow
 * still doing that very clip; "the timer is done" needs that timer still done (not a new one running).
 */
export function lineStillTrue(about: TogetherSession | null, variant: MimicVariant | null, kind: LineKind, now = Date.now()): boolean {
  const s = sessionNow();
  if (!about) return s === null;
  if (!s || s.startedAt !== about.startedAt || s.habitId !== about.habitId) return false;
  if (kind === 'timerEnd' && phaseOf(s, now).kind !== 'timer-done') return false;
  if (!variant) return true;
  const m = mimicNow(now);
  return !!m && !m.still && m.variant === variant;
}

/**
 * Mallow says what it is doing (only while its clip really plays), or a plain company line — once no other reply is
 * showing (toolsShared `sayWhenFree`), and only if it is still true then (`lineStillTrue`); a stale line is let go.
 */
function sayLine(kind: LineKind, now = Date.now()): void {
  const about = sessionNow();
  const m = mimicNow(now);
  const variant = (kind === 'start' || kind === 'mimic') && m && !m.still ? m.variant : null;
  const text = variant ? mimicLine(variant) : togetherLine(kind === 'mimic' ? 'company' : kind);
  sayWhenFree(text, () => lineStillTrue(about, variant, kind));
}

function heard(now: number): void {
  lines.said += 1;
  lines.lastAt = now;
}

/**
 * Do a task together. Returns what happened: 'started' (a new session), 'same' (it was already running: the sheet
 * shows it), 'other' (another task's session runs: the sheet offers to switch), or 'missing' (no such task, or Little
 * Sprouts).
 */
export function beginTogether(habitId: string, now = Date.now()): 'started' | 'same' | 'other' | 'missing' {
  if (typeof window !== 'undefined' && littleSproutsActive(window.location.pathname)) return 'missing';
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!habit || habit.archived) return 'missing';
  const ask = askFor(sessionNow(), habitId);
  if (ask !== 'start') return ask;
  // Asked for, so Mallow wakes up to do it with you (the after-wake grace keeps it up; the watcher tops it up)
  if (asleepNow(now)) usePet.getState().setAsleep(false);
  useTogether.getState().setSession(startSession(habitId, todayKey(new Date(now)), now));
  lines.session = now;
  lines.said = 0;
  sound.play('ui_tap_confirm', { volume: useSettings.getState().calm?.lowStim ? 0.5 : 0.75 });
  haptic('light');
  sayLine('start', now);
  heard(now);
  return 'started';
}

/** "Switch to …": the running session ends (nothing checked off) and this task's starts. */
export function switchTogether(habitId: string, now = Date.now()): boolean {
  useTogether.getState().setSession(null);
  return beginTogether(habitId, now) === 'started';
}

/** The gentle timer: 2, 5, 10 or 25 minutes from now, or none ("No timer, just company"). */
export function chooseTimer(minutes: number | null, now = Date.now()): void {
  const s = sessionNow();
  if (!s) return;
  useTogether.getState().setSession(withTimer(s, minutes, now));
  toolSound(minutes ? 'reveal' : 'letGo');
}

/**
 * End the session. "We did it" and "Just the tiny version" return the task and how to check it off (the sheet checks
 * it off with the normal tiny-step moment); "Not now" changes nothing and Mallow says something calm.
 */
export function endTogether(how: TogetherEnd): { habit: Habit; lowEnergy: boolean } | null {
  const habit = habitOf(sessionNow());
  useTogether.getState().setSession(null);
  const out = endOutcome(how);
  if (!out.check) {
    toolSound('letGo');
    sayLine('notNow');
    return null;
  }
  return habit && !doneToday(habit) ? { habit, lowEnergy: out.lowEnergy } : null;
}

/** The watcher's tick (on Home, once a second while a session runs, and when the app comes back). */
export function tickTogether(now = Date.now()): void {
  const s = sessionNow();
  if (!s) return;
  const habit = habitOf(s);
  // let go quietly: another day, a forgotten one, its task gone (deleted or archived) or checked off some other way
  if (!habit || habit.archived || isStale(s, todayKey(new Date(now)), now) || doneToday(habit)) {
    useTogether.getState().setSession(null);
    return;
  }
  const visible = typeof document === 'undefined' || document.visibilityState === 'visible';
  if (!visible) {
    hiddenAt ??= now;
    return;
  }
  const away = hiddenAt === null ? 0 : now - hiddenAt;
  hiddenAt = null;
  const home = useStage.getState().view === 'home';
  // the gentle timer's end: a soft chime and a line if it ran out just now; while away, it simply shows as done
  const phase = phaseOf(s, now);
  if (phase.kind === 'timer-done') {
    const key = `${s.startedAt}:${phase.timer.startedAt}`;
    if (!ended.has(key)) {
      ended.add(key);
      if (now - phase.endedAt < LIVE_END_MS) {
        toolSound('end');
        haptic('success');
        if (home) {
          sayLine('timerEnd', now);
          heard(now);
        }
      }
    }
  }
  // bedtime: Mallow stays up while you work — its after-wake grace is topped up before it runs out (a tuck-in is
  // respected: then it stays asleep)
  const pet = usePet.getState();
  if (home && !pet.asleep && now - awakeAt > AWAKE_EVERY_MS) {
    awakeAt = now;
    const st = useSettings.getState();
    if (isBedtime(localHour(new Date(now), st.timeZone), st.bedtimeHour, st.wakeHour) && now - (pet.wokeAt ?? 0) > WAKE_GRACE_MS - 2 * AWAKE_EVERY_MS) pet.setAsleep(false);
  }
  if (!home || asleepNow(now) || isWatching()) return;
  // a session picked up again (a reload, or another session's lines): its lines start over from now
  if (lines.session !== s.startedAt) {
    lines.session = s.startedAt;
    lines.said = 1;
    lines.lastAt = now;
    if (now - s.startedAt >= BACK_AFTER_MS) sayLine('back', now);
    return;
  }
  if (away >= BACK_AFTER_MS) {
    sayLine('back', now);
    heard(now);
    return;
  }
  if (now >= nextLineAt(lines.lastAt, lines.said)) {
    const m = mimicNow(now);
    sayLine(lineKind(lines.said, !!m && !m.still), now);
    heard(now);
  }
}

/** Tests only: forget the lines said and the ends noticed. */
export function __resetTogether(): void {
  lines.session = 0;
  lines.said = 0;
  lines.lastAt = 0;
  ended.clear();
  awakeAt = 0;
  hiddenAt = null;
}
