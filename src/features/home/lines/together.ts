/**
 * "Do it together" (batch b7): what Mallow says while it does a small version of your task beside you. Rare and calm:
 * one as the session starts, then about one every 2–3 minutes (features/together/session.ts `LINE_GAPS_MS`), never
 * over another line, and none while the idle chatter rests (ThoughtBubble.tsx skips its turns during a session).
 *
 * In Mallow's voice (docs/design/VOICE.md): it says what it is doing, literally ("I am sweeping my doorstep."), never
 * what you should do, never a time pressure, never a "missed". A line about its own task is only said while it is
 * really doing it (reduced motion plays no clip, so it says the plain company lines). Lines take turns in a fixed
 * order (no randomness). Checked by tests/unit/voice-lint.test.ts (tests/unit/voice/pools.ts).
 */
import type { MimicVariant } from '@/game/rules/together';

export const TOGETHER_LINES = {
  /** The session starts (and no clip plays: reduced motion, or the seed). */
  start: ['I will sit here with you while you do it.', 'I am here. We can do it at the same time.', 'Doing it together. I am right here.'],
  /** Now and then while you work (taking turns with its own task's lines). */
  company: [
    'Still here, doing mine.',
    'I am still here. This is a good quiet.',
    'Two of us, doing things.',
    'I like doing things next to you.',
    'The snail is doing its thing too. Slowly.',
    'I counted three clouds while we worked.',
  ],
  /** The gentle timer's end (the session goes on until you choose). */
  timerEnd: ['The timer is done. I am still here.', 'Timer done. I am not finished with mine yet.'],
  /** "Not now": nothing is checked off, and that is fine. */
  notNow: ['Okay. That was nice company.', 'Okay. Some other time.'],
  /** Back in the app with the session still going (after a minute or more away). */
  back: ['Hello again. I am still at it.', 'I kept doing mine while you were out.'],
} as const;

export type TogetherLineKind = keyof typeof TOGETHER_LINES;

/** What Mallow says about its own small version of your task (said only while its clip plays). */
export const MIMIC_LINES: Readonly<Record<MimicVariant, readonly string[]>> = {
  cup: ['I have a dewdrop in a cup. One sip.', 'Sip. The dew is cold.'],
  berry: ['I have a berry. I am eating it slowly.', 'Nibble. This berry is very round.'],
  stretch: ['I am stretching my leaves.', 'I stretched up as far as I go. Then a hop.'],
  glow: ['I am breathing slowly. In, then out.', 'Slow breaths. My leaves glow a little.'],
  sway: ['I am swaying a little. Side to side.', 'Slow sway. The breeze is helping.'],
  hum: ['I am humming a small song.', 'The song has four notes. I am humming it.'],
  rest: ['I am lying in the grass. It is soft.', 'The grass is warm on this side.'],
  broom: ['I am sweeping my doorstep.', 'My broom is made of twigs. It works.'],
  pebbles: ['I am stacking pebbles. The flat one first.', 'Three pebbles high. That is a good stack.'],
  letters: ['I am sorting my leaf letters.', 'This leaf goes on that pile.'],
  snail: ['I am patting the snail. It does not mind.', 'The snail is very still. I think it likes it.'],
  read: ['I am reading a leaf. It is a short one.', 'This leaf has eleven veins. I counted.'],
  write: ['I am writing on a leaf.', 'I wrote one word. It is “pebble.”'],
  letter: ['I am writing a little letter.', 'My letter says hello. That is all.'],
  paint: ['I am painting with a petal.', 'I painted a dot. It is a sun now.'],
  wash: ['I am washing my leaves with dew.', 'Dew on every leaf. Very clean.'],
};

const turns = new Map<string, number>();

function next(key: string, pool: readonly string[]): string {
  const n = turns.get(key) ?? 0;
  turns.set(key, n + 1);
  return pool[n % pool.length]!;
}

/** The next line of a kind (they take turns). */
export const togetherLine = (kind: TogetherLineKind): string => next(kind, TOGETHER_LINES[kind]);

/** The next line about its own small task. */
export const mimicLine = (variant: MimicVariant): string => next(`mimic:${variant}`, MIMIC_LINES[variant]);

/** Every line (tests). */
export const allTogetherLines = (): string[] => [...Object.values(TOGETHER_LINES).flat(), ...Object.values(MIMIC_LINES).flat()];
