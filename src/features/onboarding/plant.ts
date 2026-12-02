/**
 * Planting the first habits picked during onboarding.
 *
 * A pick is a library task ("t-water") or one of a routine's tasks ("r-sunday/t-laundry"), which keeps the
 * routine's time of day and days (library.ts `pickInput`).
 *
 * Going Back and changing the picks replaces what this onboarding planted before (the `replace` IDs, kept with
 * the onboarding draft), and nothing else: habits that were already there are never removed or duplicated (a
 * pick whose title is already on the list is skipped). Returns the IDs planted now, for the next replacement.
 */
import { CATEGORY_META } from '@/features/habits/catalog';
import { pickInput, sameTitle } from '@/features/habits/library';
import { useHabits, type HabitInput } from '@/stores/habitStore';

/** A habit written in the person's own words. */
export function customHabitInput(title: string): HabitInput {
  return {
    title: title.trim().slice(0, 80),
    emoji: CATEGORY_META.other.emoji,
    category: 'other',
    size: 'small',
    timeOfDay: 'anytime',
    schedule: { kind: 'daily' },
    lowEnergy: 'Do the tiniest first bit',
  };
}

export function plantFirstHabits({ picks, custom, replace }: { picks: readonly string[]; custom: string; replace: readonly string[] }): string[] {
  const store = useHabits.getState();
  // Undo this onboarding's earlier planting (a habit with any check-in is kept: it's real now).
  for (const id of replace) {
    const used = Object.values(useHabits.getState().completions).some((c) => c.habitId === id);
    if (!used && useHabits.getState().habits.some((h) => h.id === id)) store.deleteHabit(id);
  }
  const inputs: HabitInput[] = [];
  for (const id of picks) {
    const input = pickInput(id);
    if (input) inputs.push(input);
  }
  if (custom.trim()) inputs.push(customHabitInput(custom));
  const planted: string[] = [];
  for (const input of inputs) {
    const existing = useHabits.getState().habits.find((h) => !h.archived && sameTitle(h.title, input.title));
    if (existing) {
      // Already on the list: keep the one that's there (and keep replacing it if this onboarding planted it).
      if (replace.includes(existing.id)) planted.push(existing.id);
      continue;
    }
    planted.push(useHabits.getState().addHabit(input).id);
  }
  return planted;
}
