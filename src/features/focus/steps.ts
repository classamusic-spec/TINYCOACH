/**
 * "Break it down" (focus batch): a habit's steps, one at a time. The rules are pure; the habit store keeps today's
 * ticks (`stepChecks`, in the order they were ticked).
 *
 * - The current step is the first one not ticked yet, in the habit's own order.
 * - Ticking the last one finishes the task (the full version).
 * - After at least one step, "That's enough for now" finishes it as the tiny version: starting is the win.
 * - Undo unticks the step ticked most recently.
 */
import type { Habit, HabitStep } from '@/stores/habitStore';
import { useHabits } from '@/stores/habitStore';
import { uid } from '@/utils/id';

/** Today's ticks that still belong to the habit (an edit can remove steps), in the order they were ticked. */
export function ticked(habit: Pick<Habit, 'steps'>, checks: readonly string[] | undefined): string[] {
  return (checks ?? []).filter((id) => habit.steps.some((s) => s.id === id));
}

/** Index of the first step not ticked yet; -1 when every step is ticked (or there are none). */
export function currentStep(steps: readonly HabitStep[], checked: readonly string[]): number {
  return steps.findIndex((s) => !checked.includes(s.id));
}

/** The word in front of a step: "First", "Next", "Last" (a single step is simply "First"). */
export function stepLead(index: number, count: number): 'First' | 'Next' | 'Last' {
  if (index <= 0) return 'First';
  return index === count - 1 ? 'Last' : 'Next';
}

/** "That's enough for now" is offered once a step is ticked and before they all are. */
export const canStopHere = (steps: readonly HabitStep[], checked: readonly string[]) => checked.length > 0 && currentStep(steps, checked) !== -1;

export const stepsKey = (habitId: string, day: string) => `${habitId}:${day}`;

/**
 * Tick the current step. Returns today's ticks afterwards and whether that was the last step (the task is then done,
 * as its full version). Does nothing if every step is already ticked.
 */
export function tickCurrentStep(habit: Habit, day: string): { checked: string[]; finished: boolean } {
  const hs = useHabits.getState();
  const before = ticked(habit, hs.stepChecks[stepsKey(habit.id, day)]);
  const i = currentStep(habit.steps, before);
  if (i === -1) return { checked: before, finished: false };
  const after = ticked(habit, hs.toggleStep(habit.id, day, habit.steps[i]!.id));
  return { checked: after, finished: currentStep(habit.steps, after) === -1 };
}

/** Untick the step ticked most recently. Returns today's ticks afterwards. */
export function untickLastStep(habit: Habit, day: string): string[] {
  const hs = useHabits.getState();
  const before = ticked(habit, hs.stepChecks[stepsKey(habit.id, day)]);
  const last = before[before.length - 1];
  return last ? ticked(habit, hs.toggleStep(habit.id, day, last)) : before;
}

/** Longest step text kept, and the most steps a habit holds (the same limits as the habit editor). */
export const STEP_MAX_LEN = 60;
export const STEPS_MAX = 8;

/** Add a step at the end (trimmed; empty text or a full list adds nothing). Returns the new step. */
export function addStep(habitId: string, title: string): HabitStep | null {
  const text = title.trim().slice(0, STEP_MAX_LEN);
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!text || !habit || habit.steps.length >= STEPS_MAX) return null;
  const step: HabitStep = { id: uid('step'), title: text };
  useHabits.getState().updateHabit(habitId, { steps: [...habit.steps, step] });
  return step;
}

/** Remove a step; returns it with its place so Undo can put it back. */
export function removeStep(habitId: string, stepId: string): { step: HabitStep; index: number } | null {
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  const index = habit?.steps.findIndex((s) => s.id === stepId) ?? -1;
  if (!habit || index < 0) return null;
  useHabits.getState().updateHabit(habitId, { steps: habit.steps.filter((s) => s.id !== stepId) });
  return { step: habit.steps[index]!, index };
}

/** Put a removed step back where it was. */
export function restoreStep(habitId: string, step: HabitStep, index: number): void {
  const habit = useHabits.getState().habits.find((h) => h.id === habitId);
  if (!habit || habit.steps.some((s) => s.id === step.id)) return;
  const steps = [...habit.steps];
  steps.splice(Math.min(index, steps.length), 0, step);
  useHabits.getState().updateHabit(habitId, { steps });
}
