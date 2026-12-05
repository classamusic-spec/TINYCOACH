/**
 * b10 (Mallow's house): what Mallow says around its cottage (features/house). Loaded with the house's lines host on the
 * first knock or visit, never in the first load.
 *
 * - **A knock** (the cue's Knock button, or a tap on the cottage: `house:knock`) gets one line, by where Mallow is
 *   (features/house/rules.ts `knockAnswer`): inside on a short visit it answers and comes out; asleep inside, a sleepy
 *   mumble, and it stays asleep; outside, it says it is out here (mumbled, if it sleeps under its quilt).
 * - **A visit** may bring one quiet line: going in when the island has rain or snow, and coming out again afterwards.
 *   Never with Calm mode's fewer surprises, never over another line, and only when nothing else is showing.
 *
 * In Mallow's voice (docs/design/VOICE.md): literal, glad, never needy; it says what it is doing and where it is. The
 * cottage is its own house: it squishes a little through the round door and looks out of the window. Lines take turns
 * in a fixed order (no randomness). Checked by tests/unit/voice-lint.test.ts (tests/unit/voice/pools.ts).
 */
import type { KnockAnswer } from '@/features/house/rules';

export const HOUSE_LINES = {
  /** A knock while Mallow is inside on a short visit: it answers from inside, then comes out. */
  visit: ['Coming. I was sorting pebbles.', 'Coming. I squish a little at the door.', 'Coming out. I was looking out of the window.', 'Coming. The door is just my size.'],
  /** A knock while it sleeps inside: it mumbles and keeps sleeping (the ajar door swings wider and a few "z"s drift out). */
  asleepInside: ['Mm… asleep in here…', 'Zzz… inside… still sleeping…', 'Mm? …the door… zzz…', 'Sleepy… it is warm in here…'],
  /** A knock on the cottage while Mallow is outside, awake: it says where it is. */
  outside: ['I am out here. The door is fine.', 'I heard the knock. I am out here.', 'Out here. The house is empty right now.', 'I am on the grass. Nobody is in there.'],
  /** A knock on the cottage while Mallow sleeps outside under its quilt. */
  asleepOutside: ['Mm… out here… under the quilt…', 'Zzz… not in there… out here…'],
  /** Going in for a visit while it rains on the island. */
  goInRain: ['Rain. I am going inside for a bit.', 'Rain on the roof. I am going in.'],
  /** Going in for a visit while it snows on the island. */
  goInSnow: ['Snow. I will watch it from inside.'],
  /** Out again after a visit (not after a knock: the knock's answer was its line). */
  comeOut: ['Out again. The grass is still here.', 'Back outside. I like both places.', 'Out again. The door closed behind me.'],
} as const satisfies Readonly<Record<string, readonly string[]>>;

export type HouseLineKind = keyof typeof HOUSE_LINES;

const turns: Partial<Record<HouseLineKind, number>> = {};

/** The next line of a kind (they take turns). */
export function houseLine(kind: HouseLineKind): string {
  const pool = HOUSE_LINES[kind];
  const n = turns[kind] ?? 0;
  turns[kind] = n + 1;
  return pool[n % pool.length]!;
}

/** The line a knock gets (features/house/rules.ts `knockAnswer`). */
export const knockLine = (answer: KnockAnswer): string => houseLine(answer);

/** Tests: every kind starts again from its first line. */
export function resetHouseTurns(): void {
  for (const k of Object.keys(turns) as HouseLineKind[]) delete turns[k];
}
