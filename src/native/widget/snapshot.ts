/**
 * What the iPhone widget shows (b7 native), worked out here in the app and handed to the widget as a small JSON
 * snapshot in the App Group (src/native/tinyCoachPlugin.ts → ios/App/Shared/WidgetShared.swift). The widget only reads
 * it: every rule lives in this file, pure and tested (tests/unit/native-widget.test.ts).
 *
 * - **Who:** the companion's name and form (0 Seedling Pod … 5 Prism Guardian, StagePortrait's numbering), and whether
 *   it is awake, resting (tucked in, napping through bedtime, or dreaming) or out exploring (a trip that has set off and
 *   isn't due home yet). The same rules as the app: rules/care.ts `companionAsleep`, rules/moments.ts `morningWakeDue`,
 *   and the mailbox's own `mailboxReadyAt` (reminders/plan.ts, from expeditions' `isDueHome`).
 * - **The next step:** Today's own pick (features/home/useToday.ts `recommended`: an open step for this part of the day,
 *   then an anytime one, then the first open one), then the open steps after it, so the widget can move on after its own
 *   check without the app. On a low-energy day (stores/energyStore.ts `energyOn`) a habit's tiny version is the step.
 *   None on a rest day (Today shows none either).
 * - **A timeline:** one entry from now, then one at every moment something changes (a new part of the day, the day's
 *   start, bedtime and wake-up, the end of the wake grace, a trip due home) for HORIZON_MS. After `until` the widget shows
 *   a calm "open the app" face instead of guessing.
 *
 * Nothing leaves the phone: the App Group is shared only by the app and its own widget.
 */
import { stageDef } from '@/game/rules/evolution';
import { isBedtime, WAKE_GRACE_MS } from '@/game/rules/care';
import { morningWakeDue } from '@/game/rules/moments';
import type { Energy } from '@/stores/energyStore';
import { completionKey, isExpectedOn, type Completion, type Habit, type TimeOfDay } from '@/stores/habitStore';
import { addDays, dateKey, dayPartForHour, localHour, type DateKey } from '@/utils/time';
import { mailboxReadyAt, zonedEpoch, type TripForPlan } from '../reminders/plan';

export const SNAPSHOT_VERSION = 1;
/** How far ahead the widget can follow the day without the app (two days: tonight, tomorrow, and the night after). */
export const HORIZON_MS = 48 * 60 * 60 * 1000;
/** Open steps listed per entry: the next one first. */
export const MAX_STEPS = 4;
/** A step's words are cut here (the widget shows two or three lines). */
export const TITLE_MAX = 80;
/** The parts of the day Today recommends by (useToday `currentPart`): morning from 5, afternoon from 12, evening from 17. */
const PART_HOURS = [5, 12, 17] as const;

export type WidgetState = 'awake' | 'asleep' | 'out';

export interface WidgetStep {
  habitId: string;
  /** The words the widget shows: the tiny version on a low-energy day, when the habit has one. */
  title: string;
  /** `title` is the tiny version: a check from the widget saves `lowEnergy: true`, like Today's tiny button. */
  tiny: boolean;
}

export interface WidgetEntry {
  /** From this moment (epoch ms) until the next entry. */
  at: number;
  /** The logical day (Settings → day start) the entry belongs to. */
  day: DateKey;
  state: WidgetState;
  /** That day's open steps, the next one first (none on a rest day). */
  steps: WidgetStep[];
  /** Open steps beyond `steps`. */
  more: number;
  /** Steps done that day, and steps expected that day (a weekly habit whose goal is met isn't expected). */
  done: number;
  total: number;
  rest: boolean;
}

export interface WidgetSnapshot {
  v: typeof SNAPSHOT_VERSION;
  name: string;
  /** 0–5, StagePortrait's stage (the widget's portraits are named `form-<n>`). */
  form: number;
  formName: string;
  /** The moment it was written (entries[0]): the day, asleep or out, and the next step with its habit id. */
  day: DateKey;
  state: WidgetState;
  next: WidgetStep | null;
  entries: WidgetEntry[];
  /** After this the widget stops following the day and asks for the app (HORIZON_MS after writing). */
  until: number;
  writtenAt: number;
}

export interface SnapshotInput {
  now: number;
  timeZone: string;
  dayStartHour: number;
  petName: string;
  /** progressStore `stage` (0 until it hatches). */
  stage: number;
  habits: readonly Habit[];
  completions: Readonly<Record<string, Completion>>;
  restDays: readonly DateKey[];
  /** petStore `asleep` (tucked in) and `wokeAt`, and when it was tucked in (`lastCare.tuck`). */
  pet: { asleep: boolean; wokeAt: number; tuckedAt: number | null };
  sleep: { bedtimeHour: number; wakeHour: number };
  /** expeditionStore `current`. */
  trip: TripForPlan | null;
  /** stores/energyStore.ts `energyOn`. */
  energyOn: (day: DateKey) => Energy | null;
}

/** The part of the day Today recommends by, at a local hour (useToday `currentPart`). */
export function partOfDay(hour: number): Exclude<TimeOfDay, 'anytime'> {
  const p = dayPartForHour(hour);
  if (p === 'dawn' || p === 'morning') return 'morning';
  if (p === 'afternoon') return 'afternoon';
  return 'evening';
}

/** Awake, resting or out exploring at `t` (the app's own rules; see the file's header). */
export function companionStateAt(t: number, i: Pick<SnapshotInput, 'timeZone' | 'dayStartHour' | 'pet' | 'sleep' | 'trip'>): WidgetState {
  const trip = i.trip;
  if (trip && trip.departedAt !== null && trip.returnedAt === null) {
    const home = mailboxReadyAt(trip, i.timeZone, i.dayStartHour, i.sleep);
    if (home === null || t < home) return trip.kind === 'dream' ? 'asleep' : 'out';
  }
  const bedtime = isBedtime(localHour(new Date(t), i.timeZone), i.sleep.bedtimeHour, i.sleep.wakeHour);
  // Tucked in: asleep until its morning wake (MorningWake wakes it on the next visit to Home).
  if (i.pet.asleep && !morningWakeDue({ asleep: true, tuckedAt: i.pet.tuckedAt, now: t, timeZone: i.timeZone, wakeHour: i.sleep.wakeHour, bedtime })) return 'asleep';
  // Napping through bedtime, unless it was woken a moment ago (rules/care.ts companionAsleep).
  if (bedtime && t - i.pet.wokeAt > WAKE_GRACE_MS) return 'asleep';
  return 'awake';
}

function stepTitle(habit: Habit, tiny: boolean): string {
  const words = (tiny ? habit.lowEnergy ?? '' : habit.title).trim() || habit.title.trim() || 'Tiny habit';
  return words.length > TITLE_MAX ? `${words.slice(0, TITLE_MAX - 1).trimEnd()}…` : words;
}

/** What the widget shows from `t` (without `at`). */
function entryAt(t: number, i: SnapshotInput): WidgetEntry {
  const day = dateKey(new Date(t), i.timeZone, i.dayStartHour);
  const part = partOfDay(localHour(new Date(t), i.timeZone));
  const expected = i.habits.filter((h) => isExpectedOn(h, day, i.completions)).sort((a, b) => a.order - b.order);
  const isDone = (h: Habit) => !!i.completions[completionKey(h.id, day)];
  const open = expected.filter((h) => !isDone(h));
  // Today's pick first (useToday `recommended`), then the rest in the same spirit.
  const ordered = [
    ...open.filter((h) => h.timeOfDay === part),
    ...open.filter((h) => h.timeOfDay === 'anytime'),
    ...open.filter((h) => h.timeOfDay !== part && h.timeOfDay !== 'anytime'),
  ];
  const rest = i.restDays.includes(day);
  const low = i.energyOn(day) === 'low';
  const steps = rest
    ? []
    : ordered.slice(0, MAX_STEPS).map((h) => {
        const tiny = low && !!h.lowEnergy?.trim();
        return { habitId: h.id, title: stepTitle(h, tiny), tiny };
      });
  return {
    at: t,
    day,
    state: companionStateAt(t, i),
    steps,
    more: rest ? 0 : Math.max(0, ordered.length - steps.length),
    done: expected.length - open.length,
    total: expected.length,
    rest,
  };
}

/** Every moment in (from, to) at which the widget's face may change. */
export function changeMoments(i: SnapshotInput, from: number, to: number): number[] {
  const out = new Set<number>();
  const first = dateKey(new Date(from), i.timeZone);
  const days = Math.ceil((to - from) / 86_400_000) + 2;
  for (let d = -1; d <= days; d += 1) {
    const date = addDays(first, d);
    for (const h of [...PART_HOURS, i.dayStartHour, i.sleep.bedtimeHour, i.sleep.wakeHour]) out.add(zonedEpoch(date, h * 60, i.timeZone));
  }
  out.add(i.pet.wokeAt + WAKE_GRACE_MS + 1);
  const trip = i.trip;
  if (trip && trip.departedAt !== null && trip.returnedAt === null) {
    const home = mailboxReadyAt(trip, i.timeZone, i.dayStartHour, i.sleep);
    if (home !== null) out.add(home);
  }
  return [...out].filter((t) => t > from && t < to).sort((a, b) => a - b);
}

const sameFace = (a: WidgetEntry, b: WidgetEntry) => JSON.stringify({ ...a, at: 0 }) === JSON.stringify({ ...b, at: 0 });

/** The snapshot for the widget at `now`. */
export function buildSnapshot(i: SnapshotInput): WidgetSnapshot {
  const until = i.now + HORIZON_MS;
  const entries: WidgetEntry[] = [];
  for (const t of [i.now, ...changeMoments(i, i.now, until)]) {
    const e = entryAt(t, i);
    const last = entries[entries.length - 1];
    if (!last || !sameFace(last, e)) entries.push(e);
  }
  const now = entries[0]!;
  const form = Math.max(0, Math.min(5, Math.floor(i.stage)));
  return {
    v: SNAPSHOT_VERSION,
    name: i.petName.trim() || 'Mallow',
    form,
    formName: stageDef(form).name,
    day: now.day,
    state: now.state,
    next: now.steps[0] ?? null,
    entries,
    until,
    writtenAt: i.now,
  };
}

/** Two snapshots that show the same thing have the same signature (the write is skipped). */
export function snapshotSignature(s: WidgetSnapshot): string {
  return JSON.stringify({ ...s, writtenAt: 0, until: 0, entries: s.entries.map((e, n) => (n === 0 ? { ...e, at: 0 } : e)) });
}
