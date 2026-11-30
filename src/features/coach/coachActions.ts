/**
 * The ONLY place a coach suggestion can become real data — and only after
 * the user taps "Add to my habits" on the preview card.
 */
import { useHabits, type Habit } from '@/stores/habitStore';
import type { HabitSuggestion } from '@/stores/coachStore';

export function addSuggestedHabit(s: HabitSuggestion): Habit {
  return useHabits.getState().addHabit({
    title: s.title,
    emoji: s.emoji,
    category: s.category,
    size: s.size,
    timeOfDay: s.timeOfDay,
    schedule: { kind: 'daily' },
    lowEnergy: s.lowEnergy,
    steps: s.steps,
  });
}

/** The icon a task breakdown saved as a habit carries (a ladder: one rung at a time). */
export const BREAKDOWN_EMOJI = '🪜';

export function addBreakdownAsHabit(task: string, steps: string[]): Habit {
  return useHabits.getState().addHabit({
    title: task,
    emoji: BREAKDOWN_EMOJI,
    category: 'other',
    size: steps.length >= 4 ? 'big' : 'small',
    timeOfDay: 'anytime',
    schedule: { kind: 'daily' },
    lowEnergy: steps[0] ?? 'Do the first tiny step',
    steps,
  });
}
