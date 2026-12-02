/**
 * Seasons on the island (seasons engineer, 2026-12-01): four seasons by hemisphere, season keys, the island's season
 * (setting and QA), the moon's phase, the longest night, a seed for the year and its grove, the seasons store, Home's
 * season moments, the seasonal shelf and hats, the season looks in the palette, the walk map with each season's props,
 * the season dressing and the dated moments' meshes, and the copy rules for every new line.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  hemisphereForTimeZone,
  islandSeason,
  parseSeasonOverride,
  returnsLabel,
  seasonFor,
  seasonKey,
  seasonOfMonth,
  seasonStart,
  seasonalDay,
  setSeasonDayOverride,
  setSeasonOverride,
  SEASONS,
} from '@/game/world/seasons';
import {
  FULL_MOON_WINDOW,
  fullMoonAt,
  GROVE_SIZE,
  groveFor,
  moonPhase,
  nearestFullMoon,
  newYearWeek,
  solsticeKey,
  TREE_STEPS,
  treeStep,
  yearSeedDecision,
  type YearTree,
} from '@/game/rules/calendarMoments';
import { normalizeSeasons, SEASONS_PERSIST, SEASONS_STORE_KEY, useSeasons } from '@/stores/seasonStore';
import { knownStoreKeys, trialLoad } from '@/stores/persistRegistry';
import { seasonMomentsDue, type SeasonMomentInput } from '@/features/home/seasonMoments';
import { ALL_SEASON_LINES, ARRIVALS, SEASON_AMBIENT, seedMoment } from '@/features/home/lines/seasons';
import { seasonIdleLine, setSeasonLineProvider } from '@/features/home/lines/seasonHook';
import { CATALOG, onShelf, restingLabel } from '@/features/garden/catalog';
import { ITEM_STICKERS } from '@/design-system/stickers';
import { buildHat, HAT_IDS } from '@/game/pet/hats';
import { applyFullMoon, createPalette, paletteAt, SEASON_UNIFORMS } from '@/game/world/palette';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { buildCottage } from '@/game/world/props';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { baseObstacles, buildWalkMap, cottageShown, HOME, isRealm, MAX_FRONT, MAX_RADIUS, planPath, walkable, type Piece } from '@/game/world/walkMap';
import { visitorPlaces } from '@/game/world/visitors';
import { gaitFor } from '@/game/pet/gait';
import { GROVE, SEASON_NOOK, SNOWMAN, inPond, pathDistance } from '@/game/world/layout';
import { SeasonalWorld, seasonSetForTests } from '@/game/world/seasonDressing';
import { buildGrove, buildLanterns, DatedMoments, LANTERNS, onGroveSpot, treeHeight, yearTreeGeometry } from '@/game/world/datedMoments';
import type { VisitorId } from '@/game/rules/visitors';

const NORTH = 'Europe/Madrid';
const SOUTH = 'Australia/Sydney';

afterEach(() => {
  setSeasonOverride(null);
  setSeasonDayOverride(null);
});

// ------------------------------------------------------------------ the calendar

describe('four seasons', () => {
  it('follow the months: spring Mar–May, summer Jun–Aug, autumn Sep–Nov, winter Dec–Feb in the north', () => {
    const north = [12, 1, 2].map((m) => seasonOfMonth(m, 'north'));
    expect(north).toEqual(['winter', 'winter', 'winter']);
    expect([3, 4, 5].map((m) => seasonOfMonth(m, 'north'))).toEqual(['spring', 'spring', 'spring']);
    expect([6, 7, 8].map((m) => seasonOfMonth(m, 'north'))).toEqual(['summer', 'summer', 'summer']);
    expect([9, 10, 11].map((m) => seasonOfMonth(m, 'north'))).toEqual(['autumn', 'autumn', 'autumn']);
  });

  it('are six months on in the south', () => {
    for (let m = 1; m <= 12; m += 1) {
      const opposite = { spring: 'autumn', autumn: 'spring', summer: 'winter', winter: 'summer' } as const;
      expect(seasonOfMonth(m, 'south'), `month ${m}`).toBe(opposite[seasonOfMonth(m, 'north')]);
    }
    expect(seasonFor('2026-06-15', SOUTH)).toBe('winter');
    expect(seasonFor('2026-12-25', SOUTH)).toBe('summer');
    expect(seasonFor('2026-10-01', SOUTH)).toBe('spring');
    expect(seasonFor('2027-04-01', SOUTH)).toBe('autumn');
    expect(hemisphereForTimeZone('Asia/Singapore')).toBe('north');
  });

  it('start on the 1st of Mar, Jun, Sep and Dec; January and February belong to the winter (or summer) that began in December', () => {
    expect(seasonStart('2027-01-15')).toBe('2026-12-01');
    expect(seasonStart('2027-02-28')).toBe('2026-12-01');
    expect(seasonStart('2027-03-01')).toBe('2027-03-01');
    expect(seasonStart('2026-11-30')).toBe('2026-09-01');
    expect(seasonStart('2026-12-31')).toBe('2026-12-01');
  });

  it('have one key per season and year, the same all through a winter that crosses New Year', () => {
    expect(seasonKey('2026-12-01', NORTH)).toBe('2026-winter');
    expect(seasonKey('2027-02-10', NORTH)).toBe('2026-winter');
    expect(seasonKey('2027-03-01', NORTH)).toBe('2027-spring');
    expect(seasonKey('2027-12-05', NORTH)).toBe('2027-winter');
    expect(seasonKey('2027-01-10', SOUTH)).toBe('2026-summer');
    expect(seasonKey('2027-06-01', SOUTH)).toBe('2027-winter');
  });

  it('rest gently out of season ("Returns next …")', () => {
    for (const s of SEASONS) expect(returnsLabel(s)).toBe(`Returns next ${s}`);
  });
});

describe('the season the island wears', () => {
  it('follows the calendar, unless seasons are off on the island; QA can force a season or the plain island', () => {
    expect(islandSeason('spring', true, null)).toBe('spring');
    expect(islandSeason('spring', false, null)).toBeNull();
    expect(islandSeason('spring', true, 'autumn')).toBe('autumn');
    expect(islandSeason('spring', false, 'autumn')).toBe('autumn');
    expect(islandSeason('spring', true, 'off')).toBeNull();
  });

  it('reads QA values: a season, off / none for the plain island, anything else follows the calendar', () => {
    expect(parseSeasonOverride('summer')).toBe('summer');
    expect(parseSeasonOverride('off')).toBe('off');
    expect(parseSeasonOverride('none')).toBe('off');
    expect(parseSeasonOverride('auto')).toBeNull();
    expect(parseSeasonOverride(undefined)).toBeNull();
  });

  it('can be given a QA day for everything seasonal', () => {
    setSeasonDayOverride('2027-07-04');
    expect(seasonalDay(new Date('2026-12-01T12:00:00Z'))).toBe('2027-07-04');
    setSeasonDayOverride(null);
    expect(seasonalDay(new Date('2026-12-01T12:00:00Z'))).not.toBe('2027-07-04');
  });
});

// ------------------------------------------------------------------ dated moments

describe('the moon', () => {
  // full moons we know to the minute: every total or partial lunar eclipse falls on one
  const FULL = ['2018-07-27T20:22Z', '2019-01-21T05:16Z', '2021-05-26T11:14Z', '2022-05-16T04:11Z', '2022-11-08T10:59Z', '2025-03-14T06:55Z', '2025-09-07T18:09Z', '2026-03-03T11:38Z', '2026-08-28T04:18Z'];
  // …and every solar eclipse on a new moon
  const NEW = ['2017-08-21T18:30Z', '2024-04-08T18:21Z', '2026-08-12T17:37Z', '2027-08-02T10:05Z'];

  it('is full within a day of every lunar eclipse, and new at every solar eclipse (mean phase, computed locally)', () => {
    for (const iso of FULL) {
      const t = Date.parse(iso);
      expect(Math.abs(nearestFullMoon(t).days), iso).toBeLessThan(FULL_MOON_WINDOW);
      expect(fullMoonAt(t), iso).not.toBeNull();
      expect(Math.abs(moonPhase(t) - 0.5), iso).toBeLessThan(0.03);
    }
    for (const iso of NEW) {
      const p = moonPhase(Date.parse(iso));
      expect(Math.min(p, 1 - p), iso).toBeLessThan(0.03);
      expect(fullMoonAt(Date.parse(iso)), iso).toBeNull();
    }
  });

  it('gives each full moon its own number, and a full-moon night lasts about three days', () => {
    const a = fullMoonAt(Date.parse('2026-12-24T01:28Z'))!;
    const b = fullMoonAt(Date.parse('2027-01-22T20:17Z'))!;
    expect(b).toBe(a + 1);
    let nights = 0;
    for (let h = -72; h <= 72; h += 1) if (fullMoonAt(Date.parse('2026-12-24T01:28Z') + h * 3_600_000) === a) nights += 1;
    expect(nights).toBeGreaterThanOrEqual(46);
    expect(nights).toBeLessThanOrEqual(50);
    expect(fullMoonAt(Date.parse('2026-12-31T12:00Z'))).toBeNull();
  });
});

describe('the longest night', () => {
  it('is Dec 20–22 in the north and Jun 20–22 in the south, once a year', () => {
    expect(solsticeKey('2026-12-21', 'north')).toBe('2026-12');
    expect(solsticeKey('2026-12-20', 'north')).toBe('2026-12');
    expect(solsticeKey('2026-12-22', 'north')).toBe('2026-12');
    expect(solsticeKey('2026-12-23', 'north')).toBeNull();
    expect(solsticeKey('2026-12-19', 'north')).toBeNull();
    expect(solsticeKey('2026-06-21', 'north')).toBeNull();
    expect(solsticeKey('2026-06-21', 'south')).toBe('2026-06');
    expect(solsticeKey('2026-12-21', 'south')).toBeNull();
  });
});

describe('a seed for the year', () => {
  const tree = (year: number, planted: string): YearTree => ({ year, planted });

  it('grows a step each calendar month: planted in January, a small tree by December', () => {
    const t = tree(2027, '2027-01-03');
    expect(treeStep(t, '2027-01-31')).toBe(1);
    expect(treeStep(t, '2027-02-01')).toBe(2);
    expect(treeStep(t, '2027-06-15')).toBe(6);
    expect(treeStep(t, '2027-12-31')).toBe(TREE_STEPS);
    expect(treeStep(t, '2029-05-01')).toBe(TREE_STEPS); // grown: it stays grown
    // planted in March, it keeps growing into next year until it's grown
    expect(treeStep(tree(2027, '2027-03-10'), '2027-12-01')).toBe(10);
    expect(treeStep(tree(2027, '2027-03-10'), '2028-02-01')).toBe(12);
  });

  it('is planted on the first calm visit of a new year — New Year’s week or later (first open in March) — never twice', () => {
    expect(yearSeedDecision('2027-01-01', [], '2026-10-01')).toBe('plant');
    expect(yearSeedDecision('2027-03-14', [], '2026-10-01')).toBe('plant');
    expect(yearSeedDecision('2027-03-14', [tree(2027, '2027-01-02')], '2026-10-01')).toBe('done');
    expect(yearSeedDecision('2028-01-05', [tree(2027, '2027-01-02')], '2026-10-01')).toBe('plant');
    expect(newYearWeek('2027-01-07')).toBe(true);
    expect(newYearWeek('2027-01-08')).toBe(false);
  });

  it('waits on the day the companion hatched (one thing at a time) and in December (it’s next year’s soon)', () => {
    expect(yearSeedDecision('2027-03-14', [], '2027-03-14')).toBe('wait');
    expect(yearSeedDecision('2027-03-15', [], '2027-03-14')).toBe('plant');
    expect(yearSeedDecision('2026-12-05', [], '2026-10-01')).toBe('wait');
  });

  it('keeps every year: last year’s tree stays, grown, with a ribbon; this year’s grows beside it', () => {
    const trees = [tree(2027, '2027-01-02'), tree(2028, '2028-01-04')];
    const g = groveFor(trees, '2028-04-10');
    expect(g).toEqual([
      { spot: 0, year: 2027, step: 12, ribbons: 1 },
      { spot: 1, year: 2028, step: 4, ribbons: 0 },
    ]);
    // a tree planted for a year that hasn't come yet (a clock set back) waits
    expect(groveFor([tree(2028, '2028-01-04')], '2027-06-01')).toEqual([]);
  });

  it('once the grove is full, a new year ties one more ribbon on every tree (nothing is moved or taken away)', () => {
    const trees = [2027, 2028, 2029, 2030, 2031].map((y) => tree(y, `${y}-01-02`));
    const g = groveFor(trees, '2031-02-01');
    expect(g).toHaveLength(GROVE_SIZE);
    expect(g.map((t) => t.year)).toEqual([2027, 2028, 2029]);
    expect(g.every((t) => t.ribbons === 3)).toBe(true);
    // the plan says so (a ribbon, not a sapling)
    const due = seasonMomentsDue(input({ today: '2031-01-03', seen: { arrivals: ['2030-winter'], solstices: [], fullMoons: [], trees: trees.slice(0, 4) } }));
    expect(due.due).toContainEqual({ kind: 'seed', year: 2031, ribbon: true });
  });
});

// ------------------------------------------------------------------ the store

describe('seasons store', () => {
  it('starts with seasons on and nothing said; saves made before seasons (no key) load the same', () => {
    expect(normalizeSeasons(undefined)).toEqual({ island: true, arrivals: [], solstices: [], fullMoons: [], trees: [] });
    expect(SEASONS_STORE_KEY).toBe('tc.seasons.v1');
    expect(knownStoreKeys()).toContain(SEASONS_STORE_KEY);
  });

  it('cleans damaged saves: wrong types, duplicates, one tree per year, sorted', () => {
    const n = normalizeSeasons({
      island: 'yes',
      arrivals: ['2026-winter', 3, '2026-winter', ''],
      solstices: null,
      fullMoons: [333, 333, 1.5, 'x', 334],
      trees: [{ year: 2028, planted: '2028-01-02' }, { year: 2027, planted: '2027-13-40' }, { year: 2027, planted: '2027-01-05' }, { year: 2028, planted: '2028-02-01' }, 'tree'],
    });
    expect(n).toEqual({
      island: true,
      arrivals: ['2026-winter'],
      solstices: [],
      fullMoons: [333, 334],
      trees: [
        { year: 2027, planted: '2027-01-05' },
        { year: 2028, planted: '2028-01-02' },
      ],
    });
  });

  it('trial-loads in a backup like every other store', () => {
    const raw = JSON.stringify({ state: { island: false, trees: [{ year: 2027, planted: '2027-01-02' }] }, version: 1 });
    expect(trialLoad(SEASONS_STORE_KEY, raw)).toMatchObject({ island: false, trees: [{ year: 2027, planted: '2027-01-02' }] });
    expect(() => trialLoad(SEASONS_STORE_KEY, JSON.stringify({ state: {}, version: 2 }))).toThrow();
    expect(SEASONS_PERSIST.version).toBe(1);
  });

  it('remembers each line once and plants one tree a year; a new garden keeps the setting', () => {
    const s = useSeasons.getState();
    s.reset();
    s.markArrival('2027-spring');
    s.markArrival('2027-spring');
    s.markSolstice('2026-12');
    s.markFullMoon(333);
    expect(s.plantYearTree(2027, '2027-01-02')).toBe(true);
    expect(useSeasons.getState().plantYearTree(2027, '2027-05-02')).toBe(false);
    const now = useSeasons.getState();
    expect(now.arrivals).toEqual(['2027-spring']);
    expect(now.trees).toEqual([{ year: 2027, planted: '2027-01-02' }]);
    now.setIsland(false);
    useSeasons.getState().resetGarden();
    expect(useSeasons.getState()).toMatchObject({ island: false, arrivals: [], solstices: [], fullMoons: [], trees: [] });
    useSeasons.getState().reset();
    expect(useSeasons.getState().island).toBe(true);
  });
});

// ------------------------------------------------------------------ Home's moments

function input(over: Partial<SeasonMomentInput> = {}): SeasonMomentInput {
  return {
    today: '2027-03-03',
    timeZone: NORTH,
    now: Date.parse('2027-03-03T12:00:00Z'),
    hour: 12,
    hatchDay: '2026-11-20',
    island: true,
    seen: { arrivals: [], solstices: [], fullMoons: [], trees: [{ year: 2027, planted: '2027-01-02' }] },
    ...over,
  };
}

describe('season moments on Home', () => {
  it('say a new season’s arrival once, for a garden that was already growing before it began', () => {
    expect(seasonMomentsDue(input()).due).toEqual([{ kind: 'arrival', key: '2027-spring', season: 'spring' }]);
    expect(seasonMomentsDue(input({ seen: { arrivals: ['2027-spring'], solstices: [], fullMoons: [], trees: [{ year: 2027, planted: '2027-01-02' }] } })).due).toEqual([]);
  });

  it('let the season you arrived in pass quietly (the next one is announced)', () => {
    const d = seasonMomentsDue(input({ hatchDay: '2027-03-02' }));
    expect(d.due).toEqual([]);
    expect(d.quiet).toEqual(['2027-spring']);
  });

  it('keep season arrivals quiet with seasons off on the island, but the dated moments still come', () => {
    const d = seasonMomentsDue(input({ island: false, today: '2026-12-21', now: Date.parse('2026-12-22T00:00:00Z'), hour: 19, seen: { arrivals: [], solstices: [], fullMoons: [], trees: [] } }));
    expect(d.quiet).toEqual(['2026-winter']);
    expect(d.due).toEqual([{ kind: 'solstice', key: '2026-12' }]);
  });

  it('light the solstice’s line from dusk, and the full moon’s at night, once each', () => {
    const solstice = (hour: number) => seasonMomentsDue(input({ today: '2026-12-21', now: Date.parse('2026-12-21T15:00:00Z'), hour, seen: { arrivals: ['2026-winter'], solstices: [], fullMoons: [], trees: [] } })).due;
    expect(solstice(11)).toEqual([]);
    expect(solstice(17)).toEqual([{ kind: 'solstice', key: '2026-12' }]);
    expect(solstice(1)).toEqual([{ kind: 'solstice', key: '2026-12' }]);
    const moon = (hour: number, fullMoons: number[] = []) =>
      seasonMomentsDue(input({ today: '2026-12-23', now: Date.parse('2026-12-24T01:28:00Z'), hour, seen: { arrivals: ['2026-winter'], solstices: [], fullMoons, trees: [] } })).due;
    expect(moon(14)).toEqual([]);
    const lunation = fullMoonAt(Date.parse('2026-12-24T01:28:00Z'))!;
    expect(moon(20.5)).toEqual([{ kind: 'fullmoon', lunation }]);
    expect(moon(20.5, [lunation])).toEqual([]);
  });

  it('plant the year’s seed on the first calm visit of the year, after the season’s arrival', () => {
    const d = seasonMomentsDue(input({ today: '2027-01-02', now: Date.parse('2027-01-02T17:00:00Z'), seen: { arrivals: [], solstices: [], fullMoons: [], trees: [] } }));
    expect(d.due).toEqual([
      { kind: 'arrival', key: '2026-winter', season: 'winter' },
      { kind: 'seed', year: 2027, ribbon: false },
    ]);
  });
});

describe('seasonal lines', () => {
  it('are warm and kind: typographic apostrophes, no countdowns, nothing missed or lost, few exclamation marks', () => {
    for (const line of ALL_SEASON_LINES) {
      expect(line, line).not.toMatch(/'/);
      expect(line, line).not.toMatch(/\bmiss|\bhurry|last chance|\blimited|\bonly \d|\bleft\b|\bexpire|\bends\b|countdown|\bdon.t\b|\d+\s*(day|hour|min)/i);
      expect((line.match(/!/g) ?? []).length, line).toBeLessThanOrEqual(1);
      expect(line.length, line).toBeLessThanOrEqual(90);
    }
    expect(ARRIVALS.spring.line).toBe('The first blossoms are out. I counted three.');
    expect(ARRIVALS.winter.line).toBe('Snow! The island is white and very quiet.');
    for (const s of SEASONS) expect(SEASON_AMBIENT[s].length).toBeGreaterThanOrEqual(4);
    expect(seedMoment({ newYear: true, ribbon: false }).line).toMatch(/new year/i);
  });

  it('reach the idle thoughts only through the provider the season moments register (never throws)', () => {
    setSeasonLineProvider(null);
    expect(seasonIdleLine()).toBeNull();
    setSeasonLineProvider(() => 'Warm grass, warm toes.');
    expect(seasonIdleLine()).toBe('Warm grass, warm toes.');
    setSeasonLineProvider(() => {
      throw new Error('boom');
    });
    expect(seasonIdleLine()).toBeNull();
    setSeasonLineProvider(null);
  });
});

// ------------------------------------------------------------------ the shelf and the hats

describe('seasonal shelf', () => {
  const spring = CATALOG.find((i) => i.season === 'spring');
  const summer = CATALOG.find((i) => i.season === 'summer');
  const autumn = CATALOG.find((i) => i.season === 'autumn');

  it('offers one new hat for each of spring, summer and autumn, priced 40–60, with a drawn sticker', () => {
    for (const item of [spring, summer, autumn]) {
      expect(item).toBeDefined();
      expect(item!.kind).toBe('hat');
      expect(item!.price).toBeGreaterThanOrEqual(40);
      expect(item!.price).toBeLessThanOrEqual(60);
      expect(ITEM_STICKERS[item!.sticker]).toBeTypeOf('function');
      expect(HAT_IDS).toContain(item!.id);
    }
    expect([spring!.id, summer!.id, autumn!.id]).toEqual(['hat-blossom', 'hat-visor', 'hat-acorn']);
  });

  it('puts each on the shelf only in its season, and rests it gently otherwise', () => {
    for (const item of CATALOG.filter((i) => i.season)) {
      for (const s of SEASONS) expect(onShelf(item, s), `${item.id} ${s}`).toBe(s === item.season);
      const label = restingLabel(item)!;
      expect(label).toBe(`Returns next ${item.season}`);
      for (const text of [label, item.name, item.description]) expect(text).not.toMatch(/limited|hurry|last chance|only \d|left|ends|\d+\s*(day|hour|min)/i);
    }
  });

  it('builds each new hat for every hatched form, inked', () => {
    for (const id of ['hat-blossom', 'hat-visor', 'hat-acorn']) {
      for (let stage = 1; stage <= 5; stage += 1) {
        const hat = buildHat(id, stage);
        expect(hat, `${id} ${stage}`).not.toBeNull();
        let meshes = 0;
        let ink = 0;
        hat!.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) meshes += 1;
          if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).parent && ((o as THREE.Mesh).parent as THREE.Mesh).isMesh) ink += 1;
        });
        expect(meshes, `${id} ${stage}`).toBeGreaterThan(2);
        expect(ink, `${id} ${stage}`).toBeGreaterThan(0);
      }
    }
  });

  it('sits the visor level round the head, above the eyes (head units on the uncrowned forms; crowned forms undo their tilted seat)', () => {
    for (let stage = 1; stage <= 2; stage += 1) {
      const hat = buildHat('hat-visor', stage)!;
      hat.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(hat);
      // (the hat's anchor is at the top of the head; the eyes sit well below the band)
      expect(box.max.y, `stage ${stage}`).toBeLessThan(0.1);
      expect(box.min.y, `stage ${stage}`).toBeGreaterThan(-0.35);
    }
    for (let stage = 3; stage <= 5; stage += 1) {
      const frame = buildHat('hat-visor', stage)!.children[0]!;
      expect(frame.matrixAutoUpdate, `stage ${stage}`).toBe(false);
    }
  });
});

// ------------------------------------------------------------------ the world

describe('season looks', () => {
  it('lean each garden season’s light and set its uniform; realms keep their own look', () => {
    const plain = paletteAt(12, 'env-meadow', createPalette());
    const autumn = paletteAt(12, 'env-meadow', createPalette(), 0, { autumn: 1 });
    expect(SEASON_UNIFORMS.uAutumn.value).toBe(1);
    // amber: the horizon warms (more red than blue)
    expect(autumn.skyHorizon.r - autumn.skyHorizon.b).toBeGreaterThan(plain.skyHorizon.r - plain.skyHorizon.b);
    const summer = paletteAt(12, 'env-meadow', createPalette(), 0, { summer: 1 });
    expect(summer.sunIntensity).toBeGreaterThan(plain.sunIntensity);
    const realm = paletteAt(12, 'env-prism', createPalette(), 0, { autumn: 1 });
    expect(SEASON_UNIFORMS.uAutumn.value).toBe(0);
    expect(realm.skyHorizon.getHex()).toBe(paletteAt(12, 'env-prism', createPalette()).skyHorizon.getHex());
    paletteAt(12, 'env-meadow', createPalette());
  });

  it('keep night dark and coloured in every season (no day colours mixed into navy)', () => {
    for (const env of ['env-meadow', 'env-woodland', 'env-greenhouse']) {
      for (const s of ['spring', 'summer', 'autumn'] as const) {
        const p = paletteAt(22.5, env, createPalette(), 0, { [s]: 1 });
        const hsl = { h: 0, s: 0, l: 0 };
        p.skyTop.getHSL(hsl);
        expect(hsl.l, `${env} ${s}`).toBeLessThan(0.3);
        expect(hsl.s, `${env} ${s}`).toBeGreaterThan(0.3);
      }
    }
  });

  it('brighten a full-moon night a little, silver, and never the day', () => {
    const night = paletteAt(23, 'env-meadow', createPalette());
    const moonlit = applyFullMoon(paletteAt(23, 'env-meadow', createPalette()), 1);
    expect(moonlit.sunIntensity).toBeGreaterThan(night.sunIntensity * 1.15);
    expect(moonlit.sunIntensity).toBeLessThan(night.sunIntensity * 1.4);
    const day = paletteAt(12, 'env-meadow', createPalette());
    expect(applyFullMoon(paletteAt(12, 'env-meadow', createPalette()), 1).sunIntensity).toBe(day.sunIntensity);
    paletteAt(12, 'env-meadow', createPalette());
  });
});

// the same scenery the director measures
const PIECES: Record<string, Piece[]> = {};
for (const [id, g] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(g, id);
for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);
const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;

describe('season props in the walk map', () => {
  it('stand at the snowman’s spot and in the bench nook in every season, and the year trees where they grow', () => {
    for (const s of SEASONS) {
      const tags = baseObstacles(false, s).map((o) => o.tag);
      expect(tags.some((t) => t === 'snowman' || t === `season-${s}`), s).toBe(true);
      if (s !== 'winter') expect(tags, s).toContain(`season-${s}-nook`);
    }
    expect(baseObstacles(true).map((o) => o.tag)).toContain('snowman'); // older callers: winter = true
    expect(baseObstacles(false, null, 2).filter((o) => o.tag === 'year-tree')).toHaveLength(2);
  });

  it('never sit on the path, in the pond or on the companion’s spot', () => {
    for (const p of [SNOWMAN, SEASON_NOOK, ...GROVE]) {
      expect(pathDistance(p.x, p.z), `${p.x},${p.z}`).toBeGreaterThan(0.45);
      expect(inPond(p.x, p.z, 0.2)).toBe(false);
      expect(Math.hypot(p.x - HOME.x, p.z - HOME.z)).toBeGreaterThan(1.5);
    }
  });

  it('keep every spot walkable, reachable and in view — every place, season, year trees and form', () => {
    const envs = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom'];
    const visitorSets: VisitorId[][] = [[], ['frog', 'owl', 'bunny'], ['hedgehog', 'snail']];
    for (const env of envs) {
      for (const season of SEASONS) {
        for (const grove of [0, 3]) {
          for (const visitors of visitorSets) {
            for (let stage = 1; stage <= 5; stage += 1) {
              const g = gaitFor(stage);
              const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
              const map = buildWalkMap({ env, season, grove, visitors: visitorPlaces(visitors), pieces, bedBlooms: 3, body: g.body, crown: g.crown });
              const where = `${env} ${season} grove=${grove} ${visitors.join('+')} stage ${stage}`;
              expect(walkable(map, HOME.x, HOME.z), where).toBe(true);
              expect(map.spots.length, where).toBeGreaterThanOrEqual(4);
              for (const s of map.spots) {
                expect(walkable(map, s.x, s.z), `${where} ${s.id}`).toBe(true);
                expect(Math.hypot(s.x - HOME.x, s.z - HOME.z), s.id).toBeLessThanOrEqual(MAX_RADIUS);
                expect(s.z, s.id).toBeLessThanOrEqual(MAX_FRONT);
                expect(planPath(map, HOME, s), `${where} ${s.id} reachable`).not.toBeNull();
              }
            }
          }
        }
      }
    }
  }, 60_000);
});

describe('season dressing and dated moments (meshes)', () => {
  it('builds a set for spring, summer and autumn (winter keeps its own), with a trees slice the realms can skip', () => {
    for (const s of ['spring', 'summer', 'autumn'] as const) {
      const set = seasonSetForTests(s);
      expect(set, s).not.toBeNull();
      expect(set!.total, s).toBeGreaterThan(1000);
      expect(set!.trees, s).toBeLessThanOrEqual(set!.total);
      // modest: a few thousand triangles (the phone budget has room for ~45k more)
      expect(set!.total / 3, s).toBeLessThan(30_000);
    }
    expect(seasonSetForTests('winter')).toBeNull();
  });

  it('floats the lanterns around and behind the island, never between the Home camera and the companion', () => {
    for (const [x, z, h] of LANTERNS) {
      expect(z < 1.2 || Math.abs(x) > 2.5, `${x},${z}`).toBe(true);
      expect(Math.hypot(x, z), `${x},${z}`).toBeGreaterThan(2.4);
      expect(h).toBeGreaterThan(1.2);
    }
    const l = buildLanterns();
    // one instanced draw + one Points draw, no shadows
    expect(l.mesh.count).toBe(LANTERNS.length);
    expect(l.mesh.castShadow).toBe(false);
    expect(l.glow.isPoints).toBe(true);
    l.set(0, false);
    expect(l.mesh.visible).toBe(false);
    l.set(1, false);
    expect(l.mesh.visible && l.glow.visible).toBe(true);
  });

  it('grows a year tree taller each month, ties its ribbons, and shows a newly planted one with a sparkle', () => {
    let last = 0;
    for (let step = 1; step <= 12; step += 1) {
      expect(treeHeight(step)).toBeGreaterThan(last);
      last = treeHeight(step);
      const geo = yearTreeGeometry(step, step % 3, 2027, 'summer');
      expect(geo.getAttribute('position').count, `step ${step}`).toBeGreaterThan(100);
      geo.dispose();
    }
    expect(treeHeight(1)).toBeGreaterThanOrEqual(0.2); // clear of the lawn's blades
    expect(treeHeight(12)).toBeLessThanOrEqual(0.82);
    const grove = buildGrove();
    expect(grove.set([], null)).toEqual({ geo: null, changed: true, born: null });
    const t1 = [{ spot: 0, year: 2027, step: 1, ribbons: 0 }];
    const first = grove.set(t1, 'winter');
    expect(first.changed).toBe(true);
    expect(first.geo).not.toBeNull();
    expect(first.geo!.getAttribute('aSway')).toBeDefined(); // it shares the dressing's mesh and material
    expect(first.born!.distanceTo(new THREE.Vector3(GROVE[0].x, first.born!.y, GROVE[0].z))).toBeLessThan(1e-6);
    // growing a step rebuilds it but is not a new planting; nothing new, nothing rebuilt
    const t2 = [{ spot: 0, year: 2027, step: 2, ribbons: 0 }];
    const grown = grove.set(t2, 'winter');
    expect(grown.changed).toBe(true);
    expect(grown.born).toBeNull();
    expect(grove.set(t2, 'winter').changed).toBe(false);
  });

  it('draws the year grove in the season dressing’s one mesh (merged when both show; the grove alone in a realm)', () => {
    const calls: [boolean, boolean][] = [];
    const dated = new DatedMoments({ setGrove: (g, v) => calls.push([!!g, v]) });
    const input = { solstice: false, fullMoon: false, grove: [{ spot: 0, year: 2027, step: 6, ribbons: 0 }] };
    dated.update(0.016, input, { night: 0, reduced: false, season: 'spring', grove: true });
    dated.update(0.016, input, { night: 0, reduced: false, season: 'spring', grove: true });
    dated.update(0.016, input, { night: 0, reduced: false, season: 'spring', grove: false });
    expect(calls).toEqual([
      [true, true],
      [true, false],
    ]);
    const world = new SeasonalWorld({ puffCrown: null, blossomCrown: null });
    const fall = { setFall: () => undefined };
    world.update(0.016, 'summer', { reduced: false, fall: true, atmosphere: fall });
    const dressing = world.mesh.geometry.getAttribute('position').count;
    expect(world.mesh.visible).toBe(true);
    const tree = buildGrove().set(input.grove, 'summer').geo!;
    world.setGrove(tree, true);
    expect(world.mesh.geometry.getAttribute('position').count).toBe(dressing + tree.getAttribute('position').count);
    world.setScene({ realm: true });
    expect(world.mesh.geometry).toBe(tree);
    world.setGrove(tree, false);
    expect(world.mesh.visible).toBe(false);
    world.dispose();
  });

  it('knows the year trees’ patches of soil', () => {
    expect(onGroveSpot(GROVE[0].x + 0.05, GROVE[0].z)).toBe(true);
    expect(onGroveSpot(0, 0)).toBe(false);
  });
});

// ------------------------------------------------------------------ screens

// journal track (flavor pass): the Island screen's Wardrobe leaves a seasonal hat you don't have off the shelf out of
// its season (hidden until earned) and sells it in its season.
describe('the Wardrobe (screen)', () => {
  it('leaves the blossom wreath out of spring and sells it in spring', async () => {
    const { createElement } = await import('react');
    const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
    const { MemoryRouter } = await import('react-router');
    const { default: GardenScreen } = await import('@/features/garden/GardenScreen');
    const { useProgress } = await import('@/stores/progressStore');
    const { usePet } = await import('@/stores/petStore');
    (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
    useProgress.setState({ dew: 100 });
    usePet.setState({ owned: ['env-meadow', 'decor-lanterns'], equippedHat: null });
    const garden = async () => {
      render(createElement(MemoryRouter, { initialEntries: ['/island/wardrobe'] }, createElement(GardenScreen)));
      await screen.findByRole('heading', { name: 'Hats' }, { timeout: 5000 });
    };
    setSeasonOverride('autumn');
    await garden();
    expect(screen.queryByRole('button', { name: /Blossom wreath/ })).toBeNull();
    // the acorn cap is on the shelf in autumn
    expect(screen.getByRole('button', { name: /Acorn cap/ })).toHaveTextContent('40');
    cleanup();
    setSeasonOverride('spring');
    await garden();
    const open = screen.getByRole('button', { name: /Blossom wreath/ });
    expect(open).not.toHaveTextContent('Returns next');
    fireEvent.click(open);
    expect(screen.getByRole('button', { name: /Unlock for 45/ })).toBeInTheDocument();
    cleanup();
  });
});

describe('Settings → "Seasons on the island"', () => {
  it('is on by default and turns the island’s seasons off (and back on)', async () => {
    const { createElement } = await import('react');
    const { cleanup, fireEvent, render, screen } = await import('@testing-library/react');
    const { MemoryRouter } = await import('react-router');
    const { default: SettingsScreen } = await import('@/features/settings/SettingsScreen');
    useSeasons.getState().reset();
    render(createElement(MemoryRouter, null, createElement(SettingsScreen)));
    const toggle = screen.getByRole('switch', { name: /Seasons on the island/ });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(toggle);
    expect(useSeasons.getState().island).toBe(false);
    expect(islandSeason('autumn', useSeasons.getState().island, null)).toBeNull();
    expect(screen.getByRole('switch', { name: /Seasons on the island/ })).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(screen.getByRole('switch', { name: /Seasons on the island/ }));
    expect(useSeasons.getState().island).toBe(true);
    cleanup();
  });
});
