/**
 * Tasks batch (2026-12-01): what the companion says when a bonus quest is done. Spoken through the thought bubble's
 * `say` (or the speech chip on short phones), and only once no other reply is showing (BonusQuests `sayWhenFree`).
 *
 * In Mallow's voice (docs/design/VOICE.md): glad about an extra small thing, never grading it; ≤ 56 characters for
 * the chip's two lines, typographic apostrophes; never guilt, loss, pressure or a countdown
 * (tests/unit/tasks-quests.test.ts and tests/unit/voice-lint.test.ts check every line).
 */
export const QUEST_LINES: readonly string[] = [
  'A bonus quest. Done. I did a small spin.',
  'Quest done. That was an extra one.',
  'An extra step. I did not expect that one.',
  'Bonus quest done. My leaves went up.',
  'A one-minute quest. I timed it. Roughly.',
  'That was a small quest. Small is my size.',
  'Done. I am curious how it went.',
  'Quests are like errands, but for fun. I like them.',
];

let next = 0;

/** The next quest line, in turn (never the same one twice in a row). */
export function questLine(): string {
  const line = QUEST_LINES[next % QUEST_LINES.length]!;
  next += 1;
  return line;
}
