/**
 * Habit icon keys, without any art: safe to import from eager screens. The drawn icons themselves load lazily
 * (habits.tsx, through HabitIcon.tsx). A key drops variation selectors, so '🛏️' and '🛏' are the same icon.
 */

/** The registry key for an emoji: variation selectors (U+FE0E, U+FE0F) dropped, whitespace trimmed. */
export function habitIconKey(emoji: string): string {
  return emoji.replace(/[\uFE0E\uFE0F]/g, '').trim();
}

/** Whether two emoji strings show the same icon (variation selectors ignored). */
export function sameHabitIcon(a: string, b: string): boolean {
  return habitIconKey(a) === habitIconKey(b);
}
