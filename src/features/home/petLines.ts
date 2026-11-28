/**
 * The companion's little thoughts. Rules: warm, curious, never guilt,
 * never "I missed you" pressure, never mentions failure or loss.
 */
import type { DayPart } from '@/utils/time';

const IDLE = [
  'I wonder what clouds taste like.',
  'The grass is extra soft today.',
  'Did you see that butterfly?',
  'I’m practicing my happiest wiggle.',
  'Tiny steps still count as steps!',
  'I like it here with you.',
  'Somewhere, a snail is also taking it slow.',
  'Hmm… a good day for a sip of water?',
  'I counted the flowers. Lost count. Started over.',
];

const BY_PART: Record<DayPart, string[]> = {
  dawn: ['The dew is all sparkly!', 'Early birds are singing. So am I. Quietly.'],
  morning: ['Good morning! Ready for one small step?', 'Morning sun feels like a hug.'],
  afternoon: ['Afternoon breeze! Wheee.', 'A stretch break sounds nice right now.'],
  evening: ['The sky is turning peachy.', 'Cozy hours are coming.'],
  night: ['The stars came out to say hi.', 'Fireflies are my night-lights.'],
};

export const AFTER_STEP = [
  'That was a good one!',
  'Look at us go!',
  'I felt that one in my leaves!',
  'Small step, big sparkle.',
  'Yay! The garden says thanks.',
];

export const ALL_DONE = ['Rest counts too. See you tomorrow, sunshine.', 'What a lovely day we grew together.'];

export const CARE_LINES: Record<string, string[]> = {
  water: ['Ahh, refreshing!', 'Splish splash!'],
  sunlight: ['So warm and toasty…', 'Sun-soaked and happy.'],
  play: ['Again! Again!', 'Best. Game. Ever.'],
  tuck: ['Sweet dreams…', 'Night night…'],
  pat: ['Hehe, that tickles!', 'Pat pat pat!'],
};

export function idleLine(part: DayPart, seed: number): string {
  const pool = [...BY_PART[part], ...IDLE];
  return pool[seed % pool.length]!;
}

export function pick<T>(arr: readonly T[], seed = Math.floor(Math.random() * 1000)): T {
  return arr[seed % arr.length]!;
}
