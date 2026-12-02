/**
 * Tasks batch (2026-12-01): what the companion says when a bonus quest is done. Spoken through the thought bubble's
 * `say` (or the speech chip on short phones), and only once no other reply is showing (BonusQuests `sayWhenFree`).
 *
 * Warm, short (≤ 56 characters for a two-line bubble), second person, typographic apostrophes; never guilt, loss,
 * pressure or a countdown (tests/unit/tasks-quests.test.ts checks every line).
 */
export const QUEST_LINES: readonly string[] = [
  'A bonus quest! You’re full of surprises.',
  'Quest done. I did a tiny happy spin.',
  'Ooh, a little extra. I love that.',
  'Bonus quest complete. My leaves are tingling.',
  'That was a fun one. Thanks for playing.',
  'A tiny quest, a big smile from me.',
  'You did it! I’m curious how it went.',
  'Little quests make the day sparkle.',
];

let next = 0;

/** The next quest line, in turn (never the same one twice in a row). */
export function questLine(): string {
  const line = QUEST_LINES[next % QUEST_LINES.length]!;
  next += 1;
  return line;
}
