/**
 * Adding library tasks to the plan, and taking them back out (Undo). One tap adds; nothing is ever added twice (a
 * task whose title is already in the plan is skipped), and Undo only removes what this tap added and nobody has
 * checked off since.
 */
import { isScheduledOn, useHabits, type Habit, type HabitInput } from '@/stores/habitStore';
import { todayKey } from '@/game/services/progression';
import { addDays } from '@/utils/time';
import { inPlan } from '../library';

/** Add each input whose title isn't in the plan yet; returns the habits added (in order). */
export function addTasks(inputs: readonly HabitInput[]): Habit[] {
  const added: Habit[] = [];
  for (const input of inputs) {
    if (inPlan(useHabits.getState().habits, input.title)) continue;
    added.push(useHabits.getState().addHabit(input));
  }
  return added;
}

/** Undo an add: removes those habits unless one has been checked off meanwhile (then it is real, and stays). */
export function removeAdded(ids: readonly string[]): number {
  const s = useHabits.getState();
  let removed = 0;
  for (const id of ids) {
    const used = Object.values(s.completions).some((c) => c.habitId === id);
    if (!used && useHabits.getState().habits.some((h) => h.id === id)) {
      useHabits.getState().deleteHabit(id);
      removed += 1;
    }
  }
  return removed;
}

/** When a just-added habit first shows up: "today", "tomorrow", or "on Sunday". */
export function firstShowing(habit: Habit, today = todayKey()): string {
  if (isScheduledOn(habit, today)) return 'today';
  for (let n = 1; n <= 7; n += 1) {
    const day = addDays(today, n);
    if (!isScheduledOn(habit, day)) continue;
    if (n === 1) return 'tomorrow';
    return `on ${new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' })}`;
  }
  return 'on its next day';
}
