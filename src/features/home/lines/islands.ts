/**
 * Mallow's lines for the island: an islet drifting close, a habit taking root or blooming, and (plants) Mallow tending
 * a habit's plant. Written by docs/design/VOICE.md: literal, small and concrete, a little odd, glad but never needy,
 * no hype, no guilt; typographic quotes; never its own name. A plant is named after its habit, in “quotes”.
 *
 * Length: every line is at most SPOKEN_CAP characters (the speech chip's two lines at 390×664) for ANY habit name: a
 * template that would run past it with a long name names the plant by its kind instead ("the birch"). Most lines are
 * 45 or fewer. Numbers are the real ones: a seedling's two leaves, a leafy plant's five and what each plant in bloom
 * carries are exactly what the island and the stickers draw (rules/rooted.ts SEEDLING_LEAVES, LEAFY_LEAVES,
 * BLOOM_PARTS). Spoken through the usual `say()` (ThoughtBubble), so bubbles, sleep and cinematics are respected.
 *
 * Pools and templates (for the voice lint): ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, rootedLine(name, species),
 * bloomLine(name, species), stageUpLine(name, species, stage), tendLine(name, species, stage, pick).
 */
import type { IsletId } from '@/game/rules/islets';
import { BLOOM_PARTS, LEAFY_LEAVES, SEEDLING_LEAVES, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';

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
  reeds: 'the reeds',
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

/** What each plant in bloom carries, said exactly. */
const BLOOM_COUNT: Readonly<Record<PlantSpecies, (who: string, Who: string) => string>> = {
  reeds: (_w, Who) => `${Who} has ${word(BLOOM_PARTS.reeds)} lily open.`,
  birch: (who) => `I counted ${word(BLOOM_PARTS.birch)} catkins on ${who}.`,
  lavender: (who) => `I counted ${word(BLOOM_PARTS.lavender)} stems on ${who}.`,
  moonflower: (who) => `I counted ${word(BLOOM_PARTS.moonflower)} flowers on ${who}.`,
  berry: (who) => `I counted ${word(BLOOM_PARTS.berry)} berries on ${who}.`,
  shrub: (who) => `I counted ${word(BLOOM_PARTS.shrub)} flowers on ${who}.`,
};

/** plants: one small, true thing Mallow says after tending a plant, now and then (`pick` chooses, any integer). */
export function tendLine(name: string, species: PlantSpecies, stage: PlantStage, pick: number): string {
  const told = (who: string) => `Done. I told ${who}.`;
  const pools: Record<PlantStage, ((who: string, Who: string) => string)[]> = {
    seedling: [(_w, Who) => `${Who} has ${word(SEEDLING_LEAVES)} leaves. Both are fine.`, (who) => `I checked ${who}. Two leaves.`, told],
    leafy: [(who) => `I counted the leaves on ${who}. ${cap(word(LEAFY_LEAVES))}.`, (who) => `I smelled ${who}. It smells green.`, told],
    bud: [(who) => `The bud on ${who} is still closed.`, (who) => `I did not touch the bud on ${who}.`, told],
    rooted: [(_w, Who) => `${Who} has roots under the island.`, (who) => `I said hello to ${who}. No answer.`, told],
    bloom: [BLOOM_COUNT[species], told],
  };
  const pool = pools[stage];
  return named(name, species, pool[((pick % pool.length) + pool.length) % pool.length]!);
}
