/**
 * Mallow's seasonal lines (seasons engineer), in their own lazy chunk with Home's season moments: a season's arrival
 * (said once per season and year), the dated moments (the longest night, a seed for the year, a full moon) and a
 * small pool of in-season thoughts that come up now and then among the idle ones (ThoughtBubble via seasonHook.ts).
 * Rules as petLines.ts: warm, short, second person, never guilt, nothing missed, no countdowns.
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
    line: 'The first blossoms are out!',
    title: 'Spring on the island',
    body: 'Blossoms on the trees, tulips by the door, petals on the breeze.',
    sticker: 'tulip',
  },
  summer: {
    line: 'Summer’s here. The fireflies come out at dusk now.',
    title: 'Summer on the island',
    body: 'Sunflowers by the cottage and fireflies after sunset.',
    sticker: 'sun',
  },
  autumn: {
    line: 'The leaves are turning gold and amber. So cozy.',
    title: 'Autumn on the island',
    body: 'Golden trees, a few pumpkins and leaves drifting down.',
    sticker: 'leaf-autumn',
  },
  winter: {
    line: 'Snow! The whole island’s gone quiet and sparkly.',
    title: 'Winter on the island',
    body: 'Snowflakes, frosty grass and a snowman by the door.',
    sticker: 'snowflake',
  },
};

/** In-season thoughts (a few each; the shared recent-line ring keeps them from repeating). */
export const SEASON_AMBIENT: Record<Season, readonly string[]> = {
  spring: [
    'Petals keep landing on my leaves.',
    'The tulips by the door are showing off.',
    'Everything smells green and new.',
    'A blossom just floated by. Hello, blossom.',
    'Spring makes me want to grow a tiny bit taller.',
  ],
  summer: [
    'The sunflowers turn to watch the sun. So do I.',
    'Warm grass, warm toes.',
    'The fireflies said they’d come back tonight.',
    'Long golden days are my favorite kind.',
    'I found the comfiest shady spot.',
  ],
  autumn: [
    'Listen… crunchy leaves.',
    'The trees are wearing their coziest colors.',
    'I counted three pumpkins. Maybe four.',
    'A leaf twirled all the way down. So graceful.',
    'Autumn smells like apples and woodsmoke.',
  ],
  winter: [
    'My breath makes little clouds.',
    'The snowman and I are good friends now.',
    'Every snowflake is different. Like every tiny step.',
    'The pond turned into a mirror.',
    'Snowy days are cozy days.',
  ],
};

export const SOLSTICE_LINE = 'The longest night. I lit a few lanterns for us.';
export const FULL_MOON_LINE = 'Full moon tonight. Everything looks silver.';

export interface SeedMoment {
  line: string;
  title: string;
  body: string;
}

/** A seed for the year: planted in New Year's week, later in the year, or (once the grove is full) a ribbon. */
export function seedMoment(o: { newYear: boolean; ribbon: boolean }): SeedMoment {
  if (o.ribbon) {
    return {
      line: 'A new year! I tied a fresh ribbon in our little grove.',
      title: 'A ribbon for the year',
      body: 'Every year’s tree stays in the grove by the cottage.',
    };
  }
  return {
    line: o.newYear ? 'A new year! I planted a little tree for it by the cottage.' : 'I planted a little tree for this year by the cottage.',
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
