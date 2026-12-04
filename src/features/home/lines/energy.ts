/**
 * Batch b7 (energy): what Mallow says about the day's energy, in its own voice (docs/design/VOICE.md). One line when
 * the person answers "How’s your energy today?" (or changes it from Today's chip), and on a low day, now and then, one
 * of its idle thoughts (petLines.ts `idleLine`). Mallow takes the day at the same pace: it never names the person's
 * body or mood, never advises and never asks for more. Checked by tests/unit/voice-lint.test.ts.
 */
import type { Energy } from '@/stores/energyStore';

/**
 * Said once, as the answer is given. (b7 audit: a low day's first line was "Small is enough today.", which judges how
 * much is enough (VOICE.md rule 4); Mallow says what it is doing instead.)
 */
export const ENERGY_LINES: Readonly<Record<Energy, readonly string[]>> = {
  low: ['I am slow today too. I am sorting pebbles.', 'A slow day. The snail is having one too.', 'Small steps today. My steps are small too.'],
  okay: ['Okay. A usual day. I like usual days.', 'An ordinary day. The pond is ordinary too.'],
  good: ['Good. My leaves are standing up straight.', 'A bright day. I turned to face the sun.'],
};

/** A low day's idle thoughts (among the usual ones): Mallow is slow today too. */
export const LOW_DAY_LINES: readonly string[] = [
  'I am sitting more today. The grass is soft.',
  'One thing at a time today. I like that pace.',
  'The snail and I are going the same speed today.',
  'I watched one cloud cross the sky. Slowly.',
];

let turn = 0;

/** The line for an answer, in turn (never the same one twice in a row). */
export function energyLine(energy: Energy): string {
  const pool = ENERGY_LINES[energy];
  const line = pool[turn % pool.length]!;
  turn += 1;
  return line;
}
