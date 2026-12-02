/**
 * Mallow's lines in Watch mode (flavor pass, watch track), in the voice of docs/design/VOICE.md (its Watch mode row:
 * Mallow talks to itself about what it sees; no "you", no questions): literal, small and concrete, glad but never
 * needy, at most 56 characters (most under 45), and each one different from every other pool's lines. They are rare
 * (one every few minutes at most, features/watch/watchRules.ts) and ambient (screen readers aren't interrupted), and
 * they match what Mallow is doing: by the pond, watching the snail, looking at the sky, sitting, or just being about.
 * Nothing while it walks or sleeps. No exclamation marks, so the same lines suit Calm mode. Loaded with the Watch
 * chunk, never with Home's first load.
 */
import type { WatchDoing } from '@/features/watch/watchStore';

export interface WatchLineContext {
  /** What Mallow is doing (the 3D world says; features/watch/watchStore.ts). */
  doing: WatchDoing;
  /** Dark out (the island's own hour). */
  night: boolean;
}

export const WATCH_LINES = {
  day: [
    'A leaf went past. It was very slow.',
    'I sorted three pebbles. Big, middle, small.',
    'This grey pebble is my favourite today.',
    'The flowers are all facing the same way.',
    'I can hear the wind in the bushes.',
    'I counted the flowers by the path. Eleven.',
    'I counted the leaves on one plant. Nine.',
    'Everything is slow here today. I like it.',
  ],
  night: [
    'The lantern is on. It makes a round light.',
    'It is very quiet tonight. I like it.',
    'The fireflies are out. I counted six.',
    'The grass is dark now. It is still grass.',
  ],
  pond: [
    'There is a ripple on the pond. Now two.',
    'The lily moved a little. No one touched it.',
    'I can see a cloud in the pond.',
    'The water is cold at the edge. I checked.',
  ],
  pondNight: ['I can see the moon twice. Once in the pond.', 'The pond is very dark and very still.'],
  snail: [
    'The snail moved. About one pebble.',
    'The snail is slow. I admire that.',
    'The snail and I are both sitting.',
    'The snail has a spiral on its back.',
  ],
  sky: [
    'That cloud is a sock. A long sock.',
    'That cloud is a boot. Then a smaller boot.',
    'I counted the clouds. Four and a half.',
    'One cloud is going faster than the others.',
  ],
  skyNight: ['I can see nine stars. Ten now.', 'The stars are out. I am counting them.', 'One star is brighter than the rest.'],
  sit: ['I am sitting. It is going well.', 'Sitting here is a good thing to do.', 'I sat down. The grass is soft.'],
} as const;

/** The lines that fit right now (none while it walks or naps). */
export function watchPool(c: WatchLineContext): readonly string[] {
  switch (c.doing) {
    case 'nap':
    case 'walk':
      return [];
    case 'pond':
      return c.night ? [...WATCH_LINES.pondNight, ...WATCH_LINES.pond.slice(0, 2)] : WATCH_LINES.pond;
    case 'snail':
      return WATCH_LINES.snail;
    case 'sky':
      return c.night ? WATCH_LINES.skyNight : WATCH_LINES.sky;
    case 'sit':
      return c.night ? [...WATCH_LINES.sit.slice(0, 2), ...WATCH_LINES.night] : WATCH_LINES.sit;
    default:
      return c.night ? WATCH_LINES.night : WATCH_LINES.day;
  }
}

/** One line for now, never one of the `recent` ones while another is left; null when it's quiet (walking, napping). */
export function watchLine(c: WatchLineContext, rng: () => number, recent: readonly string[] = []): string | null {
  const pool = watchPool(c);
  if (!pool.length) return null;
  const fresh = pool.filter((l) => !recent.includes(l));
  const from = fresh.length ? fresh : pool;
  return from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
}
