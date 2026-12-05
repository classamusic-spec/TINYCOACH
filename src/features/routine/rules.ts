/**
 * b9 routine, "One at a time": the pure rules of a run through one of Today's routines (no stores, no React; types
 * only at run time). The sheet (RoutineRunSheet.tsx) reads live habits and checks through these; the unit tests pin them
 * (tests/unit/routine-rules.test.ts).
 *
 * - **The order.** The strip is the routine's own order, the order Today lists it before done tasks sink, with the
 *   tasks moved "Later" in this run at its end, in the order they were moved.
 * - **Now and next.** The current task is the first one not done in that order; the next is the first one not done
 *   after it. Done tasks keep their places in the strip, ticked.
 * - **Later** moves a task to the end of the run (again, if it was moved before). It lasts for that run only: closing
 *   keeps every check, and a new run starts at the first task not done in the routine's own order.
 * - **The end.** The run is over when every task in the routine is done.
 * - **The rest.** A check plays the tiny-step moment (about 3 s); the sheet rests low until it is over (`restOver`).
 */
import type { TimeOfDay } from '@/stores/habitStore';

/** Where a task stands in the run: done, the one to do now, the next one, or one that waits after them. */
export type CardState = 'done' | 'now' | 'next' | 'waiting';

export interface StripCard<T> {
  item: T;
  state: CardState;
}

export interface RunView<T> {
  /** The strip, left to right. */
  strip: StripCard<T>[];
  /** The task to do now (null once every task is done). */
  current: T | null;
  /** The task after it (null on the last one). */
  next: T | null;
  /** Every task in the routine is done. */
  finished: boolean;
}

/** The run's order: the routine's own order, with the tasks moved "Later" at the end in the order they were moved. */
export function runOrder<T extends { id: string }>(items: readonly T[], later: readonly string[]): T[] {
  const moved = later.filter((id, i) => later.indexOf(id) === i && items.some((t) => t.id === id));
  return [...items.filter((t) => !moved.includes(t.id)), ...moved.map((id) => items.find((t) => t.id === id)!)];
}

/** What the run shows now: the strip with each task's place, the current task, the next one, and whether it's over. */
export function runView<T extends { id: string }>(items: readonly T[], isDone: (t: T) => boolean, later: readonly string[] = []): RunView<T> {
  const order = runOrder(items, later);
  const open = order.filter((t) => !isDone(t));
  const current = open[0] ?? null;
  const next = open[1] ?? null;
  const state = (t: T): CardState => (isDone(t) ? 'done' : t === current ? 'now' : t === next ? 'next' : 'waiting');
  return { strip: order.map((item) => ({ item, state: state(item) })), current, next, finished: order.length > 0 && current === null };
}

/** "Later": the task goes to the end of the run (moved again if it was moved before). */
export function moveLater(later: readonly string[], id: string): string[] {
  return [...later.filter((x) => x !== id), id];
}

/** Each part's drawn sticker (the same as Today's routine headers, TodayPanel's PART_ICON). */
export const PART_ICON: Readonly<Record<TimeOfDay, string>> = { morning: '🌅', afternoon: '🌤️', evening: '🌙', anytime: '🍃' };

/** The sheet's title, from the part's label (habitStore TIME_OF_DAY_LABEL): "Morning, one at a time". */
export const runTitle = (label: string) => `${label}, one at a time`;
/** The end card: "That’s the morning." (an anytime routine has no part of the day to name). */
export const endTitle = (part: TimeOfDay) => (part === 'anytime' ? 'That’s the anytime routine.' : `That’s the ${part}.`);

/** A sentence about a task's title, without doubling its own end mark ("Now: Stretch!", "Now: Read 5 pages."). */
const sentence = (lead: string, title: string) => `${lead}: ${title.trim()}${/[.!?…]$/.test(title.trim()) ? '' : '.'}`;
/** The polite status after a check or "Later" (screen readers), and the first words of the Now card's heading. */
export const nowStatus = (title: string) => sentence('Now', title);
/** The line while the sheet rests for the moment. */
export const doneLine = (title: string) => sentence('Done', title);

/**
 * A task's name in the run: once checked, what was checked (its tiny version, on any day, when that is what was done);
 * before that, what Today shows for it (`shown`: energy/rules.ts `taskShown`, the tiny version on a low day).
 */
export function nameInRun(habit: { title: string; lowEnergy?: string }, shown: string, done: { lowEnergy: boolean } | null): string {
  if (!done) return shown;
  const tiny = habit.lowEnergy?.trim();
  return done.lowEnergy && tiny ? tiny : habit.title;
}

/** How each card in the strip is read out ("Make the bed: done"). */
export const STATE_WORD: Readonly<Record<CardState, string>> = { done: 'done', now: 'now', next: 'next', waiting: 'to do' };

/**
 * The rest while the tiny-step moment plays (ms). `beat`: the moment's own length from when it starts (moments/
 * sequence.ts STEP_BEAT_MS); `over`: how long past that the sheet waits for a moment the world still says is playing
 * (sheetRest.ts STEP_OVER_MS); `release`: on phones the moment waits for the sheet to rest low (the stage store's
 * `stepHold`), at most this long when its slide never reports its end; `quietRelease`: the same after a cut (reduced
 * motion, Calm), long enough for Home to frame the island above the resting sheet.
 */
export const REST = { beat: 3000, over: 2000, release: 400, quietRelease: 120 } as const;

/**
 * The moment is over: its beat has passed since it was let go (`releasedAt`; null while it waits for the sheet), and
 * the world no longer says it is playing (`stepping`), or has said so for `over` past the beat.
 */
export function restOver({ now, releasedAt, stepping }: { now: number; releasedAt: number | null; stepping: boolean }): boolean {
  if (releasedAt === null) return false;
  const end = releasedAt + REST.beat;
  return now >= end && (!stepping || now >= end + REST.over);
}
