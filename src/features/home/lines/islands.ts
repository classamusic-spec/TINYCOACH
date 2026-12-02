/**
 * Mallow's lines for the island: an islet drifting close, a habit taking root or blooming, and (plants) Mallow tending
 * a habit's plant. Written by docs/design/VOICE.md: literal, small and concrete, a little odd, glad but never needy,
 * no hype, no guilt. Numbers are the real ones: a seedling's two leaves, a leafy plant's five and what each plant in
 * bloom carries are exactly what the island and the stickers draw (rules/rooted.ts SEEDLING_LEAVES, LEAFY_LEAVES,
 * BLOOM_PARTS). Spoken through the usual `say()` (ThoughtBubble), so bubbles, sleep and cinematics are respected.
 */
import type { IsletId } from '@/game/rules/islets';
import { BLOOM_PARTS, LEAFY_LEAVES, SEEDLING_LEAVES, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';

export const ISLET_LINES: Readonly<Record<IsletId, string>> = {
  'lantern-rock': 'A new islet came. It has a small lighthouse on it.',
  'tea-islet': 'The new islet has a house shaped like a teapot.',
  'chime-arch': 'The new islet has chimes on an arch. I like the arch.',
  'cloud-orchard': 'The trees on the new islet grow little round fruit.',
  'bell-meadow': 'The new islet is covered in bell flowers.',
  'star-well': 'There is a well on the new islet. It has stars in it.',
};

/** Several at once (a long time since the last open, or an older garden): one line for all. */
export const ISLETS_LINE = 'More islets came. Each one has a bridge to us.';

/** How Mallow names a plant in a line: by its kind (it knows what each one will be, even as a seedling). */
const THE: Readonly<Record<PlantSpecies, string>> = {
  reeds: 'the reeds',
  birch: 'the birch',
  lavender: 'the lavender',
  moonflower: 'the moonflower',
  berry: 'the berry bush',
  shrub: 'the shrub',
};
const NOUN: Readonly<Record<PlantSpecies, string>> = {
  reeds: 'reed pond',
  birch: 'birch',
  lavender: 'lavender',
  moonflower: 'moonflower',
  berry: 'berry bush',
  shrub: 'shrub',
};
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const word = (n: number) => WORDS[n] ?? String(n);

export function rootedLine(name: string, species: PlantSpecies): string {
  return `The ${NOUN[species]} for “${name}” has roots now.`;
}

export function bloomLine(name: string): string {
  return `“${name}” is in bloom. I looked at it twice.`;
}

export const ROOTED_MANY_LINE = 'Some plants have roots now. I checked each one.';

/** plants: a check brought a young plant to a new stage, and Mallow is there to see it. */
export function stageUpLine(species: PlantSpecies, stage: PlantStage): string | null {
  const it = THE[species];
  if (stage === 'leafy') return `${cap(it)} has ${word(LEAFY_LEAVES)} leaves now. I counted.`;
  if (stage === 'bud') return `There is a bud on ${it}. It is still closed.`;
  return null; // (rooting and blooming have their own cards and lines)
}

/** What each plant in bloom carries, said exactly. */
const BLOOM_LINES: Readonly<Record<PlantSpecies, string>> = {
  reeds: 'The lily on the reed pond is open. There is one.',
  birch: `The birch has ${word(BLOOM_PARTS.birch)} catkins. I counted twice.`,
  lavender: `The lavender has ${word(BLOOM_PARTS.lavender)} stems. They smell the same.`,
  moonflower: `The moonflower has ${word(BLOOM_PARTS.moonflower)} flowers. They glow at night.`,
  berry: `The berry bush has ${word(BLOOM_PARTS.berry)} berries. I did not eat any.`,
  shrub: `The shrub has ${word(BLOOM_PARTS.shrub)} flowers on it. I counted.`,
};

/** plants: one small, true thing Mallow says after tending a plant, now and then (`pick` chooses, any integer). */
export function tendLine(species: PlantSpecies, stage: PlantStage, pick: number): string {
  const it = THE[species];
  const It = cap(it);
  const pools: Record<PlantStage, string[]> = {
    seedling: [`${It} has ${word(SEEDLING_LEAVES)} leaves. Seedlings start with two.`, `I checked ${it}. Both leaves are still there.`, `Done. I told ${it}.`],
    leafy: [`I counted the leaves on ${it}. ${cap(word(LEAFY_LEAVES))}.`, `I smelled ${it}. It smells green.`, `Done. I told ${it}.`],
    bud: [`The bud on ${it} is still closed. I checked.`, `${It} has one bud. I did not touch it.`, `Done. I told ${it}.`],
    rooted: [`The roots of ${it} are under the island. I can't see them.`, `I said hello to ${it}. It did not say anything.`, `Done. I told ${it}.`],
    bloom: [BLOOM_LINES[species], `Done. I told ${it}.`],
  };
  const pool = pools[stage];
  return pool[((pick % pool.length) + pool.length) % pool.length]!;
}
