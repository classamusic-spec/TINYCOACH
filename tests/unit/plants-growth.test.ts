/**
 * b8, daily growth (rules/growth.ts): every done day grows one thing you can see, up to the day it blooms; the counts
 * the 3D plant builds; the days the island shows (held until a card); the next stage; the words.
 */
import { describe, expect, it } from 'vitest';
import {
  budsWaiting,
  GROWN_DAYS,
  GROWTH_DONE,
  GROWTH_PIECES,
  GROWTH_WORDS,
  growthCounts,
  growthLog,
  growthOn,
  hasText,
  islandDays,
  nextGrowth,
  nextStage,
  plantHas,
  stageDays,
  youngLeaves,
} from '@/game/rules/growth';
import { BLOOM_DAYS, islandStage, LEAFY_LEAVES, plantStage, ROOT_DAYS, type PlantSpecies } from '@/game/rules/rooted';

const SPECIES: readonly PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];

describe('daily growth: every done day grows one thing', () => {
  it('grows something on every done day from the first to the bloom, for every kind; nothing before or after', () => {
    for (const s of SPECIES) {
      for (let n = 1; n <= GROWN_DAYS; n += 1) expect(growthOn(s, n), `${s} day ${n}`).not.toBeNull();
      expect(growthOn(s, 0)).toBeNull();
      expect(growthOn(s, GROWN_DAYS + 1)).toBeNull();
      expect(growthOn(s, Number.NaN)).toBeNull();
    }
    expect(GROWN_DAYS).toBe(BLOOM_DAYS);
  });

  it('a seedling grows a little taller and a new leaf by turns, then a leaf a day while leafy, then a bigger bud', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => growthOn('shrub', n))).toEqual(['taller', 'leaf', 'taller', 'leaf', 'taller', 'leaf']);
    expect(growthOn('shrub', 7)).toBe('leafy');
    for (let n = 8; n <= 13; n += 1) expect(growthOn('birch', n)).toBe('leaf');
    expect(growthOn('birch', 14)).toBe('bud');
    for (let n = 15; n <= 20; n += 1) expect(growthOn('reeds', n)).toBe('bigger-bud');
    expect(growthOn('lavender', ROOT_DAYS)).toBe('rooted');
    expect(growthOn('lavender', BLOOM_DAYS)).toBe('bloom');
  });

  it('young leaves: two at first, five on the leafy day (the stickers’ count), eleven by day 13 and in bud', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(youngLeaves)).toEqual([2, 2, 3, 3, 4, 4, 5]);
    expect(youngLeaves(7)).toBe(LEAFY_LEAVES);
    expect(youngLeaves(13)).toBe(11);
    expect(youngLeaves(20)).toBe(11);
  });

  it('once rooted, each kind grows new leaves and buds in its own way (counts on day 65)', () => {
    const at = (s: PlantSpecies) => growthCounts(s, BLOOM_DAYS - 1);
    expect([at('shrub').leaves, at('shrub')['flower-bud']]).toEqual([22, 22]);
    expect([at('berry').leaves, at('berry').berry]).toEqual([22, 22]);
    expect([at('birch').leaves, at('birch').catkin]).toEqual([22, 22]);
    expect([at('lavender').leaves, at('lavender')['flower-stem']]).toEqual([22, 22]);
    expect([at('moonflower')['vine-leaf'], at('moonflower')['flower-bud']]).toEqual([33, 11]);
    expect([at('reeds').reed, at('reeds')['lily-pad'], at('reeds')['lily-bud'], at('reeds').cattail]).toEqual([22, 6, 5, 11]);
    // one piece a day: the counts add up to the days
    for (const s of SPECIES) for (const d of [0, 6, 13, 20, 21, 40, 65, 66, 200]) expect(Object.values(growthCounts(s, d)).reduce((a, b) => a + b, 0)).toBe(Math.min(d, GROWN_DAYS));
  });

  it('counts only ever grow with the days (nothing moves backwards)', () => {
    for (const s of SPECIES) {
      let prev = growthCounts(s, 0);
      for (let d = 1; d <= 70; d += 1) {
        const c = growthCounts(s, d);
        for (const p of GROWTH_PIECES) expect(c[p]).toBeGreaterThanOrEqual(prev[p]);
        prev = c;
      }
    }
  });

  it('the island shows its days held until a card: 20 until it takes root, 65 until it blooms, never below a milestone', () => {
    expect(islandDays(25, null)).toBe(20);
    expect(islandDays(3, null)).toBe(3);
    expect(islandDays(-2, null)).toBe(0);
    expect(islandDays(12, { bloomedOn: null })).toBe(21);
    expect(islandDays(80, { bloomedOn: null })).toBe(65);
    expect(islandDays(30, { bloomedOn: '2026-01-01' })).toBe(66);
    expect(islandDays(90, { bloomedOn: '2026-01-01' })).toBe(90);
    for (let d = 0; d <= 90; d += 1) {
      for (const r of [null, { bloomedOn: null }, { bloomedOn: '2026-01-01' }]) expect(plantStage(islandDays(d, r))).toBe(islandStage(d, r));
    }
  });

  it('says what the next day grows and how far the next stage is; nothing once in bloom', () => {
    expect(nextGrowth('shrub', 0)).toBe('taller');
    expect(nextGrowth('shrub', 6)).toBe('leafy');
    expect(nextGrowth('moonflower', 24)).toBe('flower-bud');
    expect(nextGrowth('shrub', 65)).toBe('bloom');
    expect(nextGrowth('shrub', 66)).toBeNull();
    expect(nextStage(0)).toEqual({ stage: 'leafy', at: 7, left: 7 });
    expect(nextStage(20)).toEqual({ stage: 'rooted', at: 21, left: 1 });
    expect(nextStage(30)).toEqual({ stage: 'bloom', at: 66, left: 36 });
    expect(nextStage(66)).toBeNull();
  });

  it('counts the buds waiting to open while rooted (none before, none after they open)', () => {
    expect(budsWaiting('berry', 20)).toBe(0);
    expect(budsWaiting('berry', 25)).toBe(2);
    expect(budsWaiting('reeds', 65)).toBe(16);
    expect(budsWaiting('berry', 66)).toBe(0);
  });

  it('logs what each done day grew and the day each stage came, oldest first', () => {
    const days = Array.from({ length: 23 }, (_, i) => `2026-11-${String(i + 1).padStart(2, '0')}`);
    const log = growthLog('berry', days);
    expect(log).toHaveLength(23);
    expect(log[0]).toEqual({ n: 1, day: '2026-11-01', piece: 'taller' });
    expect(log[22]).toEqual({ n: 23, day: '2026-11-23', piece: 'berry' });
    expect(stageDays(days)).toEqual([
      { stage: 'leafy', day: '2026-11-07' },
      { stage: 'bud', day: '2026-11-14' },
      { stage: 'rooted', day: '2026-11-21' },
    ]);
    expect(growthLog('berry', Array.from({ length: 80 }, (_, i) => `d${i}`))).toHaveLength(GROWN_DAYS);
  });

  it('has words for every piece: short names, and sentences in Mallow’s plain style', () => {
    for (const p of GROWTH_PIECES) {
      expect(GROWTH_WORDS[p].length).toBeGreaterThan(2);
      expect(GROWTH_DONE[p]).toMatch(/^It.*\.$/);
      expect(GROWTH_DONE[p]).not.toMatch(/'/);
    }
  });

  it('says what a plant has, counted as the island draws it (the base it took root with included)', () => {
    const say = (s: PlantSpecies, d: number) => plantHas(s, d).map(hasText);
    expect(say('birch', 0)).toEqual(['2 leaves']);
    expect(say('birch', 13)).toEqual(['11 leaves']);
    expect(say('birch', 17)).toEqual(['11 leaves', '1 bud']);
    expect(say('berry', 21)).toEqual(['0 green berries', '0 sprigs of new leaves']);
    expect(say('berry', 25)).toEqual(['2 green berries', '2 sprigs of new leaves']);
    expect(say('berry', 66)).toEqual(['22 ripe berries', '22 sprigs of new leaves']);
    expect(say('lavender', 21)).toEqual(['5 flower stems', '0 new leaves']);
    expect(say('lavender', 66)).toEqual(['27 flower stems in bloom', '22 new leaves']);
    expect(say('moonflower', 65)).toEqual(['12 flower buds', '39 leaves on its vine']);
    expect(say('moonflower', 70)).toEqual(['12 moonflowers', '39 leaves on its vine']);
    expect(say('reeds', 21)).toEqual(['1 lily bud', '4 reeds', '1 lily pad']);
    expect(say('reeds', 66)).toEqual(['6 water lilies', '26 reeds', '7 lily pads', '11 cattails']);
    expect(say('shrub', 66)[0]).toBe('22 flowers');
  });
});

