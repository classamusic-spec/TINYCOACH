/**
 * The companion's one line on the monthly recap card (arc batch: features/memories/monthRecap.ts,
 * features/home/moments/MonthRecapMoment.tsx), in Mallow's voice (docs/design/VOICE.md): literal, small, glad, never
 * about time away, never a score. `{month}` is the month's name ("September" is the longest). Loaded with the
 * recap card only, never in the first load.
 */
export const RECAP_LINES: readonly string[] = [
  'That was {month}. I put a pebble in the row for it.',
  '{month} is in the book now. I pressed a leaf in it.',
  'I counted the clouds in {month}. I stopped at 40.',
  'The snail went quite far in {month}. So did I.',
  '{month} had a lot of sky in it. I liked the sky.',
  'I wrote {month} on a leaf. The leaf is by the pond.',
];

/** The line for a month: always the same one for the same month (no randomness). */
export function recapLine(month: string, name: string): string {
  let h = 0;
  for (let i = 0; i < month.length; i += 1) h = (h * 31 + month.charCodeAt(i)) >>> 0;
  return RECAP_LINES[h % RECAP_LINES.length]!.replace('{month}', name);
}
