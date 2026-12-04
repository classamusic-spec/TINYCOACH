/**
 * Hands the plan (./plan.ts) to the phone: local notifications scheduled on the device by @capacitor/local-notifications,
 * no server and no push. Re-planned whenever something it depends on changes (habits and their check-ins, reminder
 * settings, the time zone and day start, today's steps, the trip on its way, the companion's name) and when the app
 * comes back to the front. Only the difference reaches the phone: hellos whose time and words are unchanged stay.
 * The island note (b7) reads the island's weather from the save's seed (progress `deckSeed`).
 *
 * Permission is asked only when the person turns hellos on (Settings, or day one's "Want a hello tomorrow?"), never by
 * itself. Without it nothing is scheduled, and any hello of ours still pending is removed.
 */
import { LocalNotifications, type LocalNotificationSchema, type PendingLocalNotificationSchema } from '@capacitor/local-notifications';
import { create } from 'zustand';
import { todayKey } from '@/game/services/progression';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { nativePlatform } from '../nativePlatform';
import { IDS, isOurId, planReminders, signatureOf, testHello, type PlannedReminder, type ReminderKind } from './plan';

export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unknown';

/** A hello waiting on the phone (read back from the phone itself, so it's the truth). */
export interface ComingHello {
  id: number;
  at: number;
  kind: ReminderKind;
  title: string;
  body: string;
}

interface RemindersState {
  permission: PermissionState;
  /** Our pending hellos, soonest first (the test hello excluded). */
  coming: ComingHello[];
  error: string | null;
}

export const useNativeReminders = create<RemindersState>(() => ({ permission: 'unknown', coming: [], error: null }));

/** Android's notification channel for every hello (people can change its sound in Android's settings). */
const CHANNEL_ID = 'hellos';
const RESCHEDULE_DEBOUNCE_MS = 400;

function toState(display: string | undefined): PermissionState {
  if (display === 'granted') return 'granted';
  if (display === 'denied') return 'denied';
  return display ? 'prompt' : 'unknown';
}

/** What the phone says now (also kept in `useNativeReminders`). */
export async function readPermission(): Promise<PermissionState> {
  try {
    const { display } = await LocalNotifications.checkPermissions();
    const permission = toState(display);
    useNativeReminders.setState({ permission });
    return permission;
  } catch {
    return useNativeReminders.getState().permission;
  }
}

/** Ask the phone (only right after the person chose hellos). True when hellos may be sent. */
export async function askPermission(): Promise<boolean> {
  let permission = await readPermission();
  if (permission === 'prompt' || permission === 'unknown') {
    try {
      const { display } = await LocalNotifications.requestPermissions();
      permission = display === 'granted' ? 'granted' : 'denied';
    } catch {
      permission = 'denied';
    }
    useNativeReminders.setState({ permission });
  }
  return permission === 'granted';
}

/** The plan for right now, from the live stores. */
export function currentPlan(now: number = Date.now()): PlannedReminder[] {
  const s = useSettings.getState();
  if (!useProfile.getState().onboarded) return [];
  const h = useHabits.getState();
  return planReminders({
    now,
    timeZone: effectiveTimeZone(s),
    dayStartHour: s.dayStartHour,
    prefs: s.notifications,
    habits: h.habits,
    completions: h.completions,
    restDays: h.restDays,
    stepsToday: useProgress.getState().sunbeam[todayKey(new Date(now))]?.keys.length ?? 0,
    trip: useExpeditions.getState().current,
    sleep: { bedtimeHour: s.bedtimeHour, wakeHour: s.wakeHour },
    petName: useProfile.getState().petName,
    weatherSeed: useProgress.getState().deckSeed,
    // the island's own reading of its weather (its hemisphere from the time zone above, its seasons on or off)
    weatherSeasons: useSeasons.getState().island,
  });
}

function toSchema(r: PlannedReminder): LocalNotificationSchema {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    schedule: { at: new Date(r.at), allowWhileIdle: true },
    extra: { sig: signatureOf(r), kind: r.kind },
    threadIdentifier: 'tiny-coach-hellos',
    // iOS: a hello that arrives while the app is open would only repeat what's on screen (the test hello is the one
    // you're waiting for, so it shows). Android: no heads-up banner for ordinary hellos.
    foreground: r.kind === 'test',
    // Android: an inexact alarm is fine for a hello, and it never opens the "Alarms & reminders" settings screen.
    isExactNotification: false,
    ...(nativePlatform() === 'android' ? { channelId: CHANNEL_ID } : {}),
  };
}

function kindOf(n: PendingLocalNotificationSchema): ReminderKind {
  const k = (n.extra as { kind?: unknown } | undefined)?.kind;
  return k === 'habit' || k === 'daily' || k === 'mailbox' || k === 'island' || k === 'test' ? k : 'daily';
}

function atOf(n: PendingLocalNotificationSchema): number {
  const at = n.schedule?.at as unknown;
  const t = at instanceof Date ? at.getTime() : typeof at === 'string' || typeof at === 'number' ? new Date(at).getTime() : Number.NaN;
  return Number.isNaN(t) ? 0 : t;
}

async function ourPending(): Promise<PendingLocalNotificationSchema[]> {
  const { notifications } = await LocalNotifications.getPending();
  return notifications.filter((n) => isOurId(n.id));
}

async function refreshComing(): Promise<void> {
  const pending = await ourPending();
  const coming = pending
    .filter((n) => n.id !== IDS.test)
    .map((n) => ({ id: n.id, at: atOf(n), kind: kindOf(n), title: n.title, body: n.body }))
    .sort((a, b) => a.at - b.at);
  useNativeReminders.setState({ coming });
}

/** Make the phone's pending hellos match the plan: cancel what changed or went away, schedule what's new. */
export async function applyPlan(plan: readonly PlannedReminder[]): Promise<void> {
  const pending = (await ourPending()).filter((n) => n.id !== IDS.test);
  const wanted = new Map(plan.map((r) => [r.id, r]));
  const stale = pending.filter((n) => {
    const w = wanted.get(n.id);
    return !w || (n.extra as { sig?: unknown } | undefined)?.sig !== signatureOf(w);
  });
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map((n) => ({ id: n.id })) });
  const kept = new Set(pending.filter((n) => !stale.includes(n)).map((n) => n.id));
  const fresh = plan.filter((r) => !kept.has(r.id));
  if (fresh.length) await LocalNotifications.schedule({ notifications: fresh.map(toSchema) });
}

let chain: Promise<void> = Promise.resolve();

/** Re-plan now (calls queue: never two at once). */
export function rescheduleNow(): Promise<void> {
  chain = chain
    .then(async () => {
      const permission = await readPermission();
      await applyPlan(permission === 'granted' ? currentPlan() : []);
      await refreshComing();
      useNativeReminders.setState({ error: null });
    })
    .catch((err: unknown) => {
      useNativeReminders.setState({ error: err instanceof Error ? err.message : String(err) });
    });
  return chain;
}

let timer: ReturnType<typeof setTimeout> | undefined;
function reschedule(): void {
  if (timer !== undefined) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = undefined;
    void rescheduleNow();
  }, RESCHEDULE_DEBOUNCE_MS);
}

/** Settings → "Send a test hello": one hello in a few seconds (shown even while the app is open). */
export async function sendTestHello(seconds = 5): Promise<boolean> {
  if (!(await askPermission())) return false;
  const r = testHello(Date.now(), useProfile.getState().petName, seconds);
  await LocalNotifications.schedule({ notifications: [toSchema(r)] });
  return true;
}

/** Every hello of ours, gone (Delete all data). */
export async function cancelAllHellos(): Promise<void> {
  try {
    const pending = await ourPending();
    if (pending.length) await LocalNotifications.cancel({ notifications: pending.map((n) => ({ id: n.id })) });
  } catch {
    /* nothing to cancel */
  }
}

/** Tapping a hello opens the app on Home (once there is a garden; mid-onboarding it stays where it is). */
function goHome(): void {
  if (!useProfile.getState().onboarded || window.location.pathname === '/') return;
  window.history.pushState(null, '', '/');
  window.dispatchEvent(new PopStateEvent('popstate'));
}

/** Start listening (nativeBoot.ts, once). Returns a stop function. */
export function installReminders(): () => void {
  if (nativePlatform() === 'android') {
    void LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: 'Hellos',
      description: 'A hello at your habit times, when a story is in the mailbox, and island news.',
      importance: 3,
      visibility: 1,
      vibration: false,
      lights: false,
    }).catch(() => undefined);
  }
  const tap = LocalNotifications.addListener('localNotificationActionPerformed', goHome);

  // What the plan depends on, compared by reference (each store replaces what it changes).
  const watch = <S, T>(store: { getState: () => S; subscribe: (fn: (s: S, prev: S) => void) => () => void }, pick: (s: S) => T[]) =>
    store.subscribe((s, prev) => {
      const a = pick(s);
      const b = pick(prev);
      if (a.some((v, i) => v !== b[i])) reschedule();
    });
  const offs = [
    watch(useSettings, (s) => [s.notifications, s.timeZone, s.dayStartHour, s.bedtimeHour, s.wakeHour]),
    watch(useHabits, (s) => [s.habits, s.completions, s.restDays]),
    watch(useExpeditions, (s) => [s.current]),
    watch(useProgress, (s) => [s.sunbeam, s.deckSeed]),
    watch(useProfile, (s) => [s.petName, s.onboarded]),
    watch(useSeasons, (s) => [s.island]),
  ];
  void rescheduleNow();
  return () => {
    offs.forEach((off) => off());
    void tap.then((h) => h.remove()).catch(() => undefined);
    if (timer !== undefined) clearTimeout(timer);
  };
}
