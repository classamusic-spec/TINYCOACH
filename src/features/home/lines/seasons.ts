/**
 * Mallow's seasonal lines (seasons engineer), in their own lazy chunk with Home's season moments: a season's arrival
 * (said once per season and year), the dated moments (the longest night, a seed for the year, a full moon) and a
 * small pool of in-season thoughts that come up now and then among the idle ones (ThoughtBubble via seasonHook.ts).
 * Mallow's lines follow docs/design/VOICE.md: one thing that changed on the island, counted or named; never guilt,
 * nothing missed, no countdowns. The toasts' titles and bodies are interface copy (literal).
 */
import type { Season } from '@/game/world/seasons';
import type { StorySticker } from '@/design-system/stickers/story';

export interface Arrival {
  /** What Mallow says (once per season and year). */
  line: string;
  /** The gentle toast with the season's sticker. */
  title: string;
  body: string;
  sticker: StorySticker;
}

export const ARRIVALS: Record<Season, Arrival> = {
  spring: {
    line: 'The first blossoms are out. I counted three.',
    title: 'Spring on the island',
    body: 'Blossoms on the trees, tulips by the door, petals on the breeze.',
    sticker: 'tulip',
  },
  summer: {
    line: 'It is summer. The fireflies come out after sunset.',
    title: 'Summer on the island',
    body: 'Sunflowers by the cottage and fireflies after sunset.',
    sticker: 'sun',
  },
  autumn: {
    line: 'The leaves are turning gold. One fell on me.',
    title: 'Autumn on the island',
    body: 'Golden trees, a few pumpkins and leaves drifting down.',
    sticker: 'leaf-autumn',
  },
  winter: {
    line: 'Snow! The island is white and very quiet.',
    title: 'Winter on the island',
    body: 'Snowflakes, frosty grass and a snowman by the door.',
    sticker: 'snowflake',
  },
};

/** In-season thoughts (a few each; the shared recent-line ring keeps them from repeating). */
export const SEASON_AMBIENT: Record<Season, readonly string[]> = {
  spring: [
    'Petals keep landing on my leaves.',
    'The tulips by the door opened. Red ones first.',
    'The grass smells new. I sniffed it.',
    'A blossom just floated by. Hello, blossom.',
    'It is spring. I grew a tiny bit. I measured.',
  ],
  summer: [
    'The sunflowers turn to watch the sun. So do I.',
    'Warm grass, warm toes.',
    'Fireflies come out after sunset. I stay up for them.',
    'The days are long. The sun stays up late.',
    'I found shade under the tree. It is cooler there.',
  ],
  autumn: [
    'The leaves crunch when I walk. I walk a lot now.',
    'The trees are orange, red and gold now.',
    'I counted three pumpkins. Maybe four.',
    'A leaf took a long time to fall. I watched all of it.',
    'Autumn smells like apples and woodsmoke.',
  ],
  winter: [
    'My breath makes little clouds.',
    'The snowman has not moved. I checked twice.',
    'Every snowflake is different. I checked nine.',
    'The pond is ice now. I can see myself in it.',
    'Snow on my leaves. I am leaving it there.',
  ],
};

export const SOLSTICE_LINE = 'The longest night of the year. I lit some lanterns.';
export const FULL_MOON_LINE = 'Full moon. The pond has the whole moon in it.';

export interface SeedMoment {
  line: string;
  title: string;
  body: string;
}

/** A seed for the year: planted in New Year's week, later in the year, or (once the grove is full) a ribbon. */
export function seedMoment(o: { newYear: boolean; ribbon: boolean }): SeedMoment {
  if (o.ribbon) {
    return {
      line: 'A new year. I tied a new ribbon in the grove.',
      title: 'A ribbon for the year',
      body: 'Every year’s tree stays in the grove by the cottage.',
    };
  }
  return {
    line: o.newYear ? 'A new year. I planted a tree for it by the cottage.' : 'I planted a little tree for this year. By the cottage.',
    title: 'A seed for the year',
    body: 'It grows a little every month, all year long.',
  };
}

/** Every line here, for copy checks. */
export const ALL_SEASON_LINES: readonly string[] = [
  ...Object.values(ARRIVALS).flatMap((a) => [a.line, a.title, a.body]),
  ...Object.values(SEASON_AMBIENT).flat(),
  SOLSTICE_LINE,
  FULL_MOON_LINE,
  ...[true, false].flatMap((ribbon) => [true, false].map((newYear) => seedMoment({ newYear, ribbon }))).flatMap((m) => [m.line, m.title, m.body]),
];
