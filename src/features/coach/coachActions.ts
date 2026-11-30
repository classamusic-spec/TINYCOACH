/**
 * The ONLY place a coach suggestion can become real data — and only after
 * the user taps "Add to my habits" on the preview card.
 */
import { useHabits, type Habit } from '@/stores/habitStore';
import type { HabitSuggestion } from '@/stores/coachStore';
import { COACH_SUGGESTIONS } from '@/game/services/coachService';

const norm = (title: string) => title.trim().toLowerCase().replace(/\s+/g, ' ');

/** The person's current (unarchived) habit with this title, if they already have one. */
export function existingHabit(title: string): Habit | undefined {
  const key = norm(title);
  return useHabits.getState().habits.find((h) => !h.archived && norm(h.title) === key);
}

/**
 * The demo coach answers the same words with the same idea, so the screen rotates through its ideas instead: the
 * proposed one if it's new here, else the next idea the person doesn't have and hasn't been shown in this chat (or,
 * once every idea has been shown, the next one they don't have). Null when they already have every idea.
 */
export function freshSuggestion(proposed: HabitSuggestion, shownTitles: readonly string[]): HabitSuggestion | null {
  const shown = new Set(shownTitles.map(norm));
  const usable = (s: HabitSuggestion) => !existingHabit(s.title);
  const unseen = (s: HabitSuggestion) => usable(s) && !shown.has(norm(s.title));
  if (unseen(proposed)) return proposed;
  const start = COACH_SUGGESTIONS.findIndex((s) => norm(s.title) === norm(proposed.title));
  const next = COACH_SUGGESTIONS.map((_, i) => COACH_SUGGESTIONS[(start + 1 + i) % COACH_SUGGESTIONS.length]!);
  return next.find(unseen) ?? (usable(proposed) ? proposed : (next.find(usable) ?? null));
}

/** Adding an idea the person already has (a second card, a double tap) keeps their one habit. */
export function addSuggestedHabit(s: HabitSuggestion): Habit {
  const have = existingHabit(s.title);
  if (have) return have;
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
