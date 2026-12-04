/**
 * Mallow's lines for the island: an islet drifting close, a habit taking root or blooming, and (plants) Mallow tending
 * a habit's plant. Written by docs/design/VOICE.md: literal, small and concrete, a little odd, glad but never needy,
 * no hype, no guilt; typographic quotes; never its own name. A plant is named after its habit, in “quotes”.
 *
 * Length: every line is at most SPOKEN_CAP characters (the speech chip's two lines at 390×664) for ANY habit name: a
 * template that would run past it with a long name names the plant by its kind instead ("the birch"). Most lines are
 * 45 or fewer. Numbers are the real ones: a young plant's leaves and what each plant in bloom carries are exactly what
 * the island draws on that day (b8, daily growth: rules/growth.ts `youngLeaves`, `plantHas`). Spoken through the usual
 * `say()` (ThoughtBubble), so bubbles, sleep and cinematics are respected.
 *
 * b8 (daily growth): after a tend, Mallow names the one thing the plant grew that day (“New leaf on “Read”. The
 * fourth one.”), when it grew one; else a line about its stage, as before.
 *
 * Pools and templates (for the voice lint): ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, rootedLine(name, species),
 * bloomLine(name, species), stageUpLine(name, species, stage), tendLine(name, species, stage, pick, days),
 * grewLine(name, species, days).
 */
import type { IsletId } from '@/game/rules/islets';
import { BLOOM_DAYS, LEAFY_DAYS, LEAFY_LEAVES, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
import { growthCounts, growthOn, plantHas, ROOTED_BASE, youngLeaves, type GrowthPiece } from '@/game/rules/growth';

/** The speech chip holds two lines of 62 characters at 390×664; every spoken line stays within this. */
export const SPOKEN_CAP = 56;

export const ISLET_LINES: Readonly<Record<IsletId, string>> = {
  'lantern-rock': 'The new islet has a small lighthouse.',
  'tea-islet': 'The new islet has a teapot house.',
  'chime-arch': 'The new islet has chimes on an arch.',
  'cloud-orchard': 'The new islet has trees with round fruit.',
  'bell-meadow': 'The new islet is full of bell flowers.',
  'star-well': 'The new islet has a well with stars in it.',
};

/** Several at once (a long time since the last open, or an older garden): one line for all. */
export const ISLETS_LINE = 'More islets came. Each has a bridge.';

export const ROOTED_MANY_LINE = 'Some plants have roots now. I checked.';

/** A plant by its kind, when its habit's name is too long for the line. */
const THE: Readonly<Record<PlantSpecies, string>> = {
  // (b8: one pond, so “has” reads right: “The reed pond has roots now.”)
  reeds: 'the reed pond',
  birch: 'the birch',
  lavender: 'the lavender',
  moonflower: 'the moonflower',
  berry: 'the berry bush',
  shrub: 'the shrub',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n: number) => WORDS[n] ?? String(n);

/**
 * Fill a template with the habit's name in “quotes” (typographic apostrophes); if that runs past SPOKEN_CAP, with the
 * plant's kind instead. `make(who, Who)`: `Who` starts a sentence.
 */
function named(name: string, species: PlantSpecies, make: (who: string, Who: string) => string): string {
  const clean = name.replace(/\s+/g, ' ').trim().replace(/'/g, '’').replace(/"/g, '”');
  if (clean) {
    const quoted = `“${clean}”`;
    const line = make(quoted, quoted);
    if (line.length <= SPOKEN_CAP) return line;
  }
  return make(THE[species], cap(THE[species]));
}

export function rootedLine(name: string, species: PlantSpecies): string {
  return named(name, species, (_w, Who) => `${Who} has roots now.`);
}

export function bloomLine(name: string, species: PlantSpecies = 'shrub'): string {
  return named(name, species, (_w, Who) => `${Who} is in bloom. I looked twice.`);
}

/** plants: a check brought a young plant to a new stage, and Mallow is there to see it. */
export function stageUpLine(name: string, species: PlantSpecies, stage: PlantStage): string | null {
  if (stage === 'leafy') return named(name, species, (_w, Who) => `${Who} has ${word(LEAFY_LEAVES)} leaves now.`);
  if (stage === 'bud') return named(name, species, (_w, Who) => `${Who} has a bud now. It is closed.`);
  return null; // (rooting and blooming have their own cards and lines)
}

/** What each plant in bloom carries (the island's own count: every bud it grew opened), said exactly. */
const opened = (species: PlantSpecies) => plantHas(species, BLOOM_DAYS)[0]!.n;
const BLOOM_COUNT: Readonly<Record<PlantSpecies, (who: string, Who: string) => string>> = {
  reeds: (_w, Who) => `${Who} has ${word(opened('reeds'))} lilies open.`,
  birch: (who) => `I counted ${word(opened('birch'))} catkins on ${who}.`,
  lavender: (who) => `I counted ${word(opened('lavender'))} stems on ${who}.`,
  moonflower: (who) => `I counted ${word(opened('moonflower'))} flowers on ${who}.`,
  berry: (who) => `I counted ${word(opened('berry'))} berries on ${who}.`,
  shrub: (who) => `I counted ${word(opened('shrub'))} flowers on ${who}.`,
};

const ORDINAL = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

/** b8: the one thing a plant grew today, by piece (`n`: how many of it there are now, where the line counts). */
const GREW: Readonly<Partial<Record<GrowthPiece, (who: string, Who: string, n: number) => string>>> = {
  taller: (_w, Who) => `${Who} is a little taller today.`,
  leaf: (who, _W, n) => `New leaf on ${who}. The ${ORDINAL[n] ?? `${n}th`} one.`,
  'bigger-bud': (who) => `The bud on ${who} is bigger today.`,
  leaves: (who) => `New leaves on ${who}. Very small.`,
  'vine-leaf': (who) => `The vine on ${who} grew a leaf.`,
  reed: (who, _W, n) => `A new reed on ${who}. ${cap(word(n))} now.`,
  'flower-bud': (who) => `A new flower bud on ${who}. Closed.`,
  berry: (who) => `One more green berry on ${who}.`,
  catkin: (who) => `A new catkin on ${who}. It hangs down.`,
  'flower-stem': (who, _W, n) => `A new stem on ${who}. ${cap(word(n))} now.`,
  'lily-pad': (who) => `A new lily pad on ${who}. It floats.`,
  'lily-bud': (who) => `A lily bud on ${who}. Pink at the tip.`,
  cattail: (who) => `A cattail on ${who}. Like a sausage.`,
};

/**
 * b8: what a plant grew on its `days`-th done day, as Mallow says it, or null (a stage's first day has its own line or
 * card; nothing grows after the bloom).
 */
export function grewLine(name: string, species: PlantSpecies, days: number): string | null {
  const piece = growthOn(species, days);
  const make = piece ? GREW[piece] : undefined;
  if (!piece || !make) return null;
  const c = growthCounts(species, days);
  const n = piece === 'leaf' ? youngLeaves(days) : piece === 'reed' ? ROOTED_BASE.reeds + c.reed : piece === 'flower-stem' ? ROOTED_BASE.lavenderStems + c['flower-stem'] : 0;
  return named(name, species, (who, Who) => make(who, Who, n));
}

/**
 * plants: one small, true thing Mallow says after tending a plant, now and then (`pick` chooses, any integer). b8: given
 * the plant's `days`, its real counts and — when this check `grew` it (a plant waiting for its card doesn't) — the thing
 * it grew that day (`grewLine`).
 */
export function tendLine(name: string, species: PlantSpecies, stage: PlantStage, pick: number, days?: number, grew = days !== undefined): string {
  if (days !== undefined && grew) {
    const grew = grewLine(name, species, days);
    if (grew) return grew;
  }
  const leaves = youngLeaves(days ?? (stage === 'leafy' ? LEAFY_DAYS : 0));
  const told = (who: string) => `Done. I told ${who}.`;
  const pools: Record<PlantStage, ((who: string, Who: string) => string)[]> = {
    seedling: [(_w, Who) => `${Who} has ${word(leaves)} leaves. ${leaves === 2 ? 'Both are' : 'All are'} fine.`, (who) => `I checked ${who}. ${cap(word(leaves))} leaves.`, told],
    leafy: [(who) => `I counted the leaves on ${who}. ${cap(word(leaves))}.`, (who) => `I smelled ${who}. It smells green.`, told],
    bud: [(who) => `The bud on ${who} is still closed.`, (who) => `I did not touch the bud on ${who}.`, told],
    rooted: [(_w, Who) => `${Who} has roots under the island.`, (who) => `I said hello to ${who}. No answer.`, told],
    bloom: [BLOOM_COUNT[species], told],
  };
  const pool = pools[stage];
  return named(name, species, pool[((pick % pool.length) + pool.length) % pool.length]!);
}
