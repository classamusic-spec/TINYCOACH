/**
 * Days shaped by energy (batch b7), the pure rule Today needs (first load: kept small): what a Today task shows on a
 * low day. When the question comes is question.ts, the answers' words actions.ts (both lazy). No stores, no React,
 * types only at run time (tests/unit/energy-store.test.ts, tests/unit/energy-today.test.tsx).
 *
 * - **A low day:** the tiny version of a task (`habit.lowEnergy`, written by the person or the library) is the task,
 *   with the full version a tap away; checking it saves the existing `lowEnergy: true`. A task without a tiny version
 *   stays as it is. A done task shows what was done.
 */
import type { Energy } from '@/stores/energyStore';

export interface TaskShown {
  /** What the row, the card or the peek shows as the task. */
  title: string;
  /** It is the tiny version (a check saves `lowEnergy: true`). */
  tiny: boolean;
  /** The task's own (full) title. */
  full: string;
}

/**
 * What Today shows for a task. On a low day the tiny version is the task (when the habit has one); once done, the
 * row shows what was done (`done`: the day's completion, or null while open).
 */
export function taskShown(habit: { title: string; lowEnergy?: string }, energy: Energy | null, done: { lowEnergy: boolean } | null = null): TaskShown {
  const tiny = habit.lowEnergy?.trim();
  const full = { title: habit.title, tiny: false, full: habit.title };
  if (!tiny || energy !== 'low') return full;
  if (done && !done.lowEnergy) return full;
  return { title: tiny, tiny: true, full: habit.title };
}
