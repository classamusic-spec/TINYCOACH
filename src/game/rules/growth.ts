/**
 * Daily growth (b8) — every day a habit is done, its plant grows one thing you can see (pure rules: no stores, no
 * three.js). The 3D plant (world/rooted.ts) builds exactly these counts, and a plant's story (features/plants) names
 * them, so what the island shows and what the words say never drift apart.
 *
 * The rule, as a person reads it: every day you do it, its plant grows one new thing. Days can be in any order and
 * with any gaps; a day not done is never counted or shown, and nothing is ever taken away (only Undo takes back the
 * day it undoes).
 * - a seedling (days 1–6): a little taller, then a new leaf, by turns (its third, fourth and fifth leaves come on days
 *   2, 4 and 6);
 * - leafy (day 7, five leaves): a new leaf each day (eleven by day 13);
 * - in bud (day 14): its bud grows bigger each day (days 15–20);
 * - rooted (day 21, its "took root" card): its own kind now, and each day it grows new leaves and new buds by turns,
 *   each kind in its own way: a round shrub's flower buds, a berry bush's green berries, a birch's catkins, lavender's
 *   flower stems; a moonflower's vine grows a leaf most days and a flower bud every fourth day; a reed pond grows reeds,
 *   lily pads, lily buds and cattails;
 * - in bloom (day 66, its "in bloom" card): every bud it grew opens (berries ripen, catkins turn gold, lavender turns
 *   purple, lilies open), and it is fully grown. Days after that still count in its story; it keeps its look.
 *
 * Day numbers here are done days: the n-th day the habit was done (n ≥ 1). Day 0 is the day it was planted.
 */
import { BLOOM_DAYS, BUD_DAYS, LEAFY_DAYS, LEAFY_LEAVES, ROOT_DAYS, SEEDLING_LEAVES, plantStage, type PlantSpecies, type PlantStage, type RootedPlant } from './rooted';

/** One day's growth: what the plant grew on that done day. */
export type GrowthPiece =
  | 'taller'
  | 'leaf'
  | 'leafy'
  | 'bud'
  | 'bigger-bud'
  | 'rooted'
  | 'leaves'
  | 'vine-leaf'
  | 'reed'
  | 'flower-bud'
  | 'berry'
  | 'catkin'
  | 'flower-stem'
  | 'lily-pad'
  | 'lily-bud'
  | 'cattail'
  | 'bloom';

export const GROWTH_PIECES: readonly GrowthPiece[] = ['taller', 'leaf', 'leafy', 'bud', 'bigger-bud', 'rooted', 'leaves', 'vine-leaf', 'reed', 'flower-bud', 'berry', 'catkin', 'flower-stem', 'lily-pad', 'lily-bud', 'cattail', 'bloom'];

/** The last done day that adds anything: the day it blooms. After it the plant is fully grown. */
export const GROWN_DAYS = BLOOM_DAYS;

/** What the plant grew on its n-th done day (1…66), or null for any other n (not done yet, or fully grown). */
export function growthOn(species: PlantSpecies, n: number): GrowthPiece | null {
  if (!Number.isFinite(n)) return null;
  const d = Math.floor(n);
  if (d < 1 || d > GROWN_DAYS) return null;
  if (d === LEAFY_DAYS) return 'leafy';
  if (d === BUD_DAYS) return 'bud';
  if (d === ROOT_DAYS) return 'rooted';
  if (d === BLOOM_DAYS) return 'bloom';
  if (d < LEAFY_DAYS) return d % 2 === 0 ? 'leaf' : 'taller';
  if (d < BUD_DAYS) return 'leaf';
  if (d < ROOT_DAYS) return 'bigger-bud';
  return rootedPiece(species, d - ROOT_DAYS);
}

/** A rooted plant's r-th day after taking root (r = 1…44: done days 22…65), each kind in its own way. */
function rootedPiece(species: PlantSpecies, r: number): GrowthPiece {
  switch (species) {
    case 'moonflower':
      // its vine grows a leaf most days, and a flower bud every fourth (eleven buds)
      return r % 4 === 0 ? 'flower-bud' : 'vine-leaf';
    case 'reeds': {
      // a reed every other day; between them, a lily pad, a cattail, a lily bud, a cattail, by turns
      if (r % 2 === 1) return 'reed';
      const k = r / 2;
      return k % 4 === 1 ? 'lily-pad' : k % 4 === 3 ? 'lily-bud' : 'cattail';
    }
    case 'shrub':
      return r % 2 === 1 ? 'leaves' : 'flower-bud';
    case 'berry':
      return r % 2 === 1 ? 'leaves' : 'berry';
    case 'birch':
      return r % 2 === 1 ? 'leaves' : 'catkin';
    case 'lavender':
      return r % 2 === 1 ? 'leaves' : 'flower-stem';
  }
}

export type GrowthCounts = Record<GrowthPiece, number>;

const zero = (): GrowthCounts => Object.fromEntries(GROWTH_PIECES.map((p) => [p, 0])) as GrowthCounts;

/** How many of each piece the plant has grown by `days` done days (counted up to the day it blooms). */
export function growthCounts(species: PlantSpecies, days: number): GrowthCounts {
  const out = zero();
  const top = Math.min(GROWN_DAYS, Math.max(0, Math.floor(Number.isFinite(days) ? days : 0)));
  for (let n = 1; n <= top; n += 1) out[growthOn(species, n)!] += 1;
  return out;
}

/**
 * A young plant's leaves (seedling, leafy, in bud): its first two, plus one on each leaf day: 5 on day 7 (LEAFY_LEAVES,
 * the count the stickers and Mallow's lines quote; tests/unit/plants-growth.test.ts keeps them in step), 11 by day 13.
 * (Young days grow the same for every kind.)
 */
export function youngLeaves(days: number): number {
  return SEEDLING_LEAVES + growthCounts('shrub', Math.min(days, ROOT_DAYS - 1)).leaf;
}

/** The leaves a leafy plant starts with (day 7). */
export const LEAFY_START_LEAVES = LEAFY_LEAVES;

/**
 * The days of growth a plant wears on the island: its live days, held on the last day of a stage whose card is still
 * to come (20 until its "took root" card; 65 until its "in bloom" card), and never below the milestone a rooted plant
 * celebrated. `plantStage(islandDays(…))` is always rules `islandStage(…)`.
 */
export function islandDays(live: number, rooted?: Pick<RootedPlant, 'bloomedOn'> | null): number {
  const d = Math.max(0, Math.floor(Number.isFinite(live) ? live : 0));
  if (rooted) return rooted.bloomedOn ? Math.max(d, BLOOM_DAYS) : Math.min(Math.max(d, ROOT_DAYS), BLOOM_DAYS - 1);
  return Math.min(d, ROOT_DAYS - 1);
}

/** The piece's name after “Next time:” or in a list (“a new leaf”). */
export const GROWTH_WORDS: Readonly<Record<GrowthPiece, string>> = {
  taller: 'a little taller',
  leaf: 'a new leaf',
  leafy: 'leafy, with five leaves',
  bud: 'a bud',
  'bigger-bud': 'a bigger bud',
  rooted: 'it takes root',
  leaves: 'new leaves',
  'vine-leaf': 'a new leaf on its vine',
  reed: 'a new reed',
  'flower-bud': 'a flower bud',
  berry: 'a green berry',
  catkin: 'a catkin',
  'flower-stem': 'a flower stem',
  'lily-pad': 'a lily pad',
  'lily-bud': 'a lily bud',
  cattail: 'a cattail',
  bloom: 'it blooms',
};

/** What the day did, as a sentence (“It grew a new leaf.”), for a plant's story and Mallow's lines. */
export const GROWTH_DONE: Readonly<Record<GrowthPiece, string>> = {
  taller: 'It grew a little taller.',
  leaf: 'It grew a new leaf.',
  leafy: 'It’s leafy now, with five leaves.',
  bud: 'It has a bud.',
  'bigger-bud': 'Its bud grew bigger.',
  rooted: 'It took root.',
  leaves: 'It grew new leaves.',
  'vine-leaf': 'Its vine grew a new leaf.',
  reed: 'It grew a new reed.',
  'flower-bud': 'It grew a flower bud.',
  berry: 'It grew a green berry.',
  catkin: 'It grew a catkin.',
  'flower-stem': 'It grew a flower stem.',
  'lily-pad': 'It grew a lily pad.',
  'lily-bud': 'It grew a lily bud.',
  cattail: 'It grew a cattail.',
  bloom: 'It’s in bloom.',
};

/** What the next done day will grow, or null when it's fully grown (66 days or more). */
export function nextGrowth(species: PlantSpecies, days: number): GrowthPiece | null {
  return growthOn(species, Math.max(0, Math.floor(days)) + 1);
}

/** The next stage and how many more done days it takes (null once in bloom). */
export function nextStage(days: number): { stage: PlantStage; at: number; left: number } | null {
  const d = Math.max(0, Math.floor(days));
  const steps: readonly [PlantStage, number][] = [
    ['leafy', LEAFY_DAYS],
    ['bud', BUD_DAYS],
    ['rooted', ROOT_DAYS],
    ['bloom', BLOOM_DAYS],
  ];
  for (const [stage, at] of steps) if (d < at) return { stage, at, left: at - d };
  return null;
}

/** A plant's buds still to open (the rooted stage's flower buds, berries, catkins, flower stems, lily buds and cattails). */
export function budsWaiting(species: PlantSpecies, days: number): number {
  if (plantStage(days) !== 'rooted') return 0;
  const c = growthCounts(species, days);
  return c['flower-bud'] + c.berry + c.catkin + c['flower-stem'] + c['lily-bud'] + c.cattail;
}

/**
 * What some kinds already have on the day they take root, before any rooted day's piece (the 3D plant builds exactly
 * these): lavender's first flower stems, a moonflower's first leaves on its vine and its first bud, a reed pond's first
 * reeds, its first lily pad and the lily bud on it.
 */
export const ROOTED_BASE = { lavenderStems: 5, vineLeaves: 6, moonflowerBuds: 1, reeds: 4, lilyPads: 1, lilyBuds: 1 } as const;

/** One thing a plant has, counted (“11 leaves”, “1 bud”). */
export interface PlantHas {
  n: number;
  one: string;
  many: string;
}

/** “11 leaves”, “1 bud”. */
export function hasText(h: PlantHas): string {
  return `${h.n} ${h.n === 1 ? h.one : h.many}`;
}

/**
 * What a plant has on a given day (its island days: rules `islandDays`), counted exactly as the island draws it, most
 * telling first: a young plant's leaves (and its bud); a rooted plant's leaves and its buds still to open; a plant in
 * bloom, what opened. Nothing about days missed: only what is there.
 */
export function plantHas(species: PlantSpecies, days: number): PlantHas[] {
  const d = Math.max(0, Math.floor(Number.isFinite(days) ? days : 0));
  const stage = plantStage(d);
  if (stage === 'seedling' || stage === 'leafy') return [{ n: youngLeaves(d), one: 'leaf', many: 'leaves' }];
  if (stage === 'bud') return [{ n: youngLeaves(d), one: 'leaf', many: 'leaves' }, { n: 1, one: 'bud', many: 'buds' }];
  const bloom = stage === 'bloom';
  const c = growthCounts(species, bloom ? BLOOM_DAYS - 1 : d);
  const sprigs: PlantHas = { n: c.leaves, one: 'sprig of new leaves', many: 'sprigs of new leaves' };
  switch (species) {
    case 'shrub':
      return bloom ? [{ n: c['flower-bud'], one: 'flower', many: 'flowers' }, sprigs] : [{ n: c['flower-bud'], one: 'flower bud', many: 'flower buds' }, sprigs];
    case 'berry':
      return bloom ? [{ n: c.berry, one: 'ripe berry', many: 'ripe berries' }, sprigs] : [{ n: c.berry, one: 'green berry', many: 'green berries' }, sprigs];
    case 'birch':
      return [{ n: c.catkin, one: bloom ? 'golden catkin' : 'catkin', many: bloom ? 'golden catkins' : 'catkins' }, sprigs];
    case 'lavender':
      return [
        { n: ROOTED_BASE.lavenderStems + c['flower-stem'], one: bloom ? 'flower stem in bloom' : 'flower stem', many: bloom ? 'flower stems in bloom' : 'flower stems' },
        { n: c.leaves, one: 'new leaf', many: 'new leaves' },
      ];
    case 'moonflower':
      return [
        { n: ROOTED_BASE.moonflowerBuds + c['flower-bud'], one: bloom ? 'moonflower' : 'flower bud', many: bloom ? 'moonflowers' : 'flower buds' },
        { n: ROOTED_BASE.vineLeaves + c['vine-leaf'], one: 'leaf on its vine', many: 'leaves on its vine' },
      ];
    case 'reeds': {
      const pads = ROOTED_BASE.lilyPads + c['lily-pad'];
      const lilies = Math.min(pads, ROOTED_BASE.lilyBuds + c['lily-bud']);
      return [
        { n: lilies, one: bloom ? 'water lily' : 'lily bud', many: bloom ? 'water lilies' : 'lily buds' },
        { n: ROOTED_BASE.reeds + c.reed, one: 'reed', many: 'reeds' },
        { n: pads, one: 'lily pad', many: 'lily pads' },
        { n: c.cattail, one: 'cattail', many: 'cattails' },
      ].filter((h) => h.n > 0);
    }
  }
}

/** One done day of a plant's growth: the n-th day, its date, and what it grew. */
export interface GrowthDay {
  n: number;
  day: string;
  piece: GrowthPiece;
}

/** What each done day grew, oldest first (`doneDays` sorted, one per day: rules `doneDaysByHabit`); up to the bloom. */
export function growthLog(species: PlantSpecies, doneDays: readonly string[]): GrowthDay[] {
  const out: GrowthDay[] = [];
  const top = Math.min(doneDays.length, GROWN_DAYS);
  for (let i = 0; i < top; i += 1) out.push({ n: i + 1, day: doneDays[i]!, piece: growthOn(species, i + 1)! });
  return out;
}

/** The stages it reached and the day of each (its 7th, 14th, 21st and 66th done days), oldest first. */
export function stageDays(doneDays: readonly string[]): { stage: PlantStage; day: string }[] {
  const out: { stage: PlantStage; day: string }[] = [];
  for (const [stage, at] of [
    ['leafy', LEAFY_DAYS],
    ['bud', BUD_DAYS],
    ['rooted', ROOT_DAYS],
    ['bloom', BLOOM_DAYS],
  ] as const) {
    const day = doneDays[at - 1];
    if (day) out.push({ stage, day });
  }
  return out;
}
