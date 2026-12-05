/**
 * b11 (Mallow's house, track "interior"): what Mallow says when you look inside its house (the peek: the roof lifts off
 * like a toy's). One short, glad line, once per look, after the lid is off: on a visit Mallow is in its room by the
 * shelf; outside, it is on the grass and its room is empty, the bed made. Asleep it says nothing (it sleeps). Never
 * with Calm mode's fewer surprises, and never over another line (the speech lane waits for nobody: the line is let go).
 *
 * In Mallow's voice (docs/design/VOICE.md): literal, glad, never needy; its house is its own, the shelf holds what you
 * kept. Lines take turns in a fixed order. Checked by tests/unit/voice-lint.test.ts (tests/unit/voice/pools.ts).
 */
export const HOUSE_INSIDE_LINES = {
  /** Looked in on a visit: Mallow is in its room, on the rug by the shelf. */
  visit: ['This is my room. The shelf is my favorite.', 'Hello up there. This is my room.', 'My room. I keep the finds on the shelf.'],
  /** Looked in while Mallow is outside: its room is empty, the bed made. */
  outside: ['That is my room. My bed is made.', 'My house. The shelf is my favorite part.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type HouseInsideKind = keyof typeof HOUSE_INSIDE_LINES;

const turns: Partial<Record<HouseInsideKind, number>> = {};

/** The next line of a kind (they take turns). */
export function houseInsideLine(kind: HouseInsideKind): string {
  const pool = HOUSE_INSIDE_LINES[kind];
  const n = turns[kind] ?? 0;
  turns[kind] = n + 1;
  return pool[n % pool.length]!;
}

/** Which line a look inside gets: by where Mallow is drawn (bed: none, it sleeps). */
export function houseInsideKind(mallow: 'bed' | 'shelf' | 'none', asleep: boolean): HouseInsideKind | null {
  if (asleep || mallow === 'bed') return null;
  return mallow === 'shelf' ? 'visit' : 'outside';
}

/** Tests: every kind starts again from its first line. */
export function resetHouseInsideTurns(): void {
  for (const k of Object.keys(turns) as HouseInsideKind[]) delete turns[k];
}
