/**
 * Mallow's line at the top of a plant's story (b8 stories: features/plants/story). One short line about this plant,
 * written by docs/design/VOICE.md: literal, small and concrete, glad but never needy; no hype, no guilt, no
 * instructions, no "!"; typographic quotes; never its own name. A plant is named after its habit, in “quotes”, and by
 * its kind ("the birch") when the name would make the line longer than the speech chip's cap.
 *
 * What it says, in this order: what the plant grew today (when its latest done day is today); where it is, if it isn't
 * on the island (waiting for a spot, resting); otherwise one of its stage's lines. Counts are the real ones the island
 * draws (rules/growth.ts `plantHas` at the island's days), in words up to twelve and in digits above (VOICE.md). The
 * line is chosen by `pick` (the story passes one that stays the same for a plant all day), so opening the story again
 * says the same thing: no surprises.
 *
 * Loaded with the story sheet, never in the first load. Pool for the voice lint: `storyLine` over every input
 * (tests/unit/voice/pools.ts).
 */
import type { GrowthPiece, PlantHas } from '@/game/rules/growth';
import { LEAFY_LEAVES, type PlantPlace, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';

/** The speech chip's two lines at 390×664 (VOICE.md): every line stays within this, for any habit name. */
export const STORY_LINE_CAP = 56;

/** A plant by its kind, when its habit's name is too long for the line. */
const THE: Readonly<Record<PlantSpecies, string>> = {
  // (one pond, so “has” reads right, as in lines/islands.ts: “The reed pond has a new reed today.”)
  reeds: 'the reed pond',
  birch: 'the birch',
  lavender: 'the lavender',
  moonflower: 'the moonflower',
  berry: 'the berry bush',
  shrub: 'the shrub',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Small counts in words, big ones in digits (VOICE.md). */
const word = (n: number) => WORDS[n] ?? String(n);

type Make = (who: string, Who: string) => string;

/** Fill a template with the habit's name in “quotes”; if that runs past the cap, with the plant's kind instead. */
function named(name: string, species: PlantSpecies, make: Make): string {
  const clean = name.replace(/\s+/g, ' ').trim().replace(/'/g, '’').replace(/"/g, '”');
  if (clean) {
    const quoted = `“${clean}”`;
    const line = make(quoted, quoted);
    if (line.length <= STORY_LINE_CAP) return line;
  }
  return make(THE[species], cap(THE[species]));
}

/** What it grew today, said as Mallow saw it (the bloom by kind: berries ripen, catkins turn gold…). */
const GREW_TODAY: Readonly<Record<Exclude<GrowthPiece, 'bloom'>, Make>> = {
  taller: (_w, Who) => `${Who} is a little taller today. I measured.`,
  leaf: (_w, Who) => `${Who} has a new leaf today. I counted it.`,
  leafy: (_w, Who) => `${Who} has ${word(LEAFY_LEAVES)} leaves now. I counted twice.`,
  bud: (_w, Who) => `${Who} has a bud today. It is closed.`,
  'bigger-bud': (who) => `The bud on ${who} is bigger today.`,
  rooted: (_w, Who) => `${Who} took root today. I checked the soil.`,
  leaves: (_w, Who) => `${Who} has new leaves today. Soft ones.`,
  'vine-leaf': (who) => `The vine on ${who} has a new leaf today.`,
  reed: (_w, Who) => `${Who} has a new reed today. It is thin.`,
  'flower-bud': (who) => `I found a new flower bud on ${who}.`,
  berry: (who) => `I found a new green berry on ${who}.`,
  catkin: (who) => `I found a new catkin on ${who}.`,
  'flower-stem': (who) => `I found a new flower stem on ${who}.`,
  'lily-pad': (who) => `There is a new lily pad on ${who}.`,
  'lily-bud': (who) => `I found a new lily bud on ${who}.`,
  cattail: (who) => `I found a new cattail on ${who}. Fuzzy.`,
};
const BLOOMED_TODAY: Readonly<Record<PlantSpecies, Make>> = {
  shrub: (who) => `Every flower bud on ${who} opened today.`,
  berry: (who) => `Every berry on ${who} is ripe today.`,
  birch: (who) => `Every catkin on ${who} turned gold today.`,
  lavender: (_w, Who) => `${Who} turned purple today. I smelled it.`,
  moonflower: (who) => `Every flower bud on ${who} opened today.`,
  reeds: (who) => `The lilies on ${who} opened today.`,
};

/** “I counted six flower buds on “Read”.” — the most telling thing it has (plantHas' first entry), when there is one. */
const counted = (h: PlantHas | undefined): Make | null =>
  h && h.n > 0 ? (who) => `I counted ${word(h.n)} ${h.n === 1 ? h.one : h.many} on ${who}.` : null;

export interface StoryLineInput {
  /** The plant's name (its habit's title). */
  name: string;
  species: PlantSpecies;
  /** The stage in words (rules `shownStage`). */
  stage: PlantStage;
  place: PlantPlace;
  /** What its done day today grew (its latest done day is today), or null. */
  grewToday: GrowthPiece | null;
  /** What it has (rules `plantHas` at the island's days), most telling first. */
  has: readonly PlantHas[];
  /** Any integer: which of the pool's lines (the story passes one that stays the same all day). */
  pick: number;
}

/** One small, true thing Mallow says about this plant, at the top of its story. */
export function storyLine(o: StoryLineInput): string {
  if (o.grewToday) return named(o.name, o.species, o.grewToday === 'bloom' ? BLOOMED_TODAY[o.species] : GREW_TODAY[o.grewToday]);
  if (o.place === 'waiting') return named(o.name, o.species, (_w, Who) => `${Who} is waiting for a spot. I check on it.`);
  if (o.place === 'resting') return named(o.name, o.species, (_w, Who) => `${Who} is resting. I said hello to it.`);
  const count = counted(o.has[0]);
  const leaves = (who: string) => `I counted the leaves on ${who}. ${cap(word(o.has[0]?.n ?? 0))}.`;
  const pools: Record<PlantStage, (Make | null)[]> = {
    seedling: [leaves, (_w, Who) => `${Who} is small. I sat next to it.`],
    leafy: [leaves, (_w, Who) => `${Who} is leafy. The leaves are soft.`],
    bud: [(who) => `The bud on ${who} is closed. I checked.`, (_w, Who) => `${Who} has one bud. I did not touch it.`],
    rooted: [(_w, Who) => `${Who} has roots now. They hold the soil.`, count],
    bloom: [(_w, Who) => `${Who} is in bloom. I sat with it a while.`, count],
  };
  const pool = pools[o.stage].filter((m): m is Make => !!m);
  return named(o.name, o.species, pool[((o.pick % pool.length) + pool.length) % pool.length]!);
}
