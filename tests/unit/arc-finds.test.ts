/**
 * Arc batch: finds that keep coming. After the first 36 (one per told trip, in this person's fixed order — unchanged),
 * each season brings four finds of its own: a told trip brings the season's next one when the last seasonal find
 * came at least three weeks before; leftovers from a season that has started come in a later season, after that
 * season's own. Never two at once, however long someone was away. They stand at their own measured spots on the
 * island, in the same one merged mesh (explore-finds.test.ts measures every spot and model).
 */
import { describe, expect, it } from 'vitest';
import {
  awardFinds,
  BASE_FIND_IDS,
  cabinetComplete,
  emptyFinds,
  everyFindHere,
  FIND_AREA,
  FIND_IDS,
  findById,
  findOrder,
  nextSeasonalFind,
  openCabinet,
  SEASONAL_FIND_GAP_DAYS,
  SEASONAL_FINDS,
  seasonalFindOrder,
  allFindOrder,
  type FindsData,
  type TripRecord,
} from '@/game/rules/finds';
import { FIND_SPOTS } from '@/game/world/findSpots';
import { FIND_STICKERS } from '@/design-system/stickers/finds';
import type { Season } from '@/game/world/seasons';
import { addDays } from '@/utils/time';

const SEED = 'finds-arc';
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const north = (day: string): Season => {
  const m = Number(day.slice(5, 7));
  return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter';
};
const trip = (n: number, day: string): TripRecord => ({ id: `trip-${n}`, kind: 'trip', tripNumber: n, toldAt: Date.parse(`${day}T18:00:00Z`) });

/** A cabinet with the first 36, the last one on `day`. */
function full36(day: string): { d: FindsData; trips: TripRecord[] } {
  const trips = Array.from({ length: 36 }, (_, i) => trip(i + 1, addDays(day, -35 + i)));
  const d = awardFinds(openCabinet(emptyFinds(), 0, 0), trips, SEED, dayOf, north);
  return { d, trips };
}

describe('finds that keep coming: the seasons’ own', () => {
  it('are four a season, each drawn, placed in an area and given a spot', () => {
    expect(Object.values(SEASONAL_FINDS).flat()).toHaveLength(16);
    for (const [season, ids] of Object.entries(SEASONAL_FINDS)) {
      for (const id of ids) {
        expect(findById(id)!.season, id).toBe(season);
        expect(FIND_AREA[id], id).toBeTruthy();
        expect(FIND_SPOTS[id], id).toBeTruthy();
        expect(FIND_STICKERS[id], id).toBeTruthy();
      }
    }
    // off the rim's edge on the front lawn and by the pond and the lantern, so "Show me where" never sits in the rim
    // grass (the fence and the far side are rim areas by name)
    for (const id of Object.values(SEASONAL_FINDS).flat()) {
      if (FIND_AREA[id] === 'fence' || FIND_AREA[id] === 'far-side') continue;
      expect(Math.hypot(FIND_SPOTS[id].x, FIND_SPOTS[id].z), id).toBeLessThanOrEqual(3.0);
    }
    expect(FIND_IDS).toHaveLength(52);
    expect(allFindOrder(SEED)).toHaveLength(52);
    expect(allFindOrder(SEED).slice(0, 36)).toEqual(findOrder(SEED));
  });

  it('never change the order of the first 36, and come only after them', () => {
    expect([...findOrder(SEED)].sort()).toEqual([...BASE_FIND_IDS].sort());
    const trips = Array.from({ length: 30 }, (_, i) => trip(i + 1, addDays('2026-12-01', i)));
    const d = awardFinds(openCabinet(emptyFinds(), 0, 0), trips, SEED, dayOf, north);
    expect(d.found.map((f) => f.id)).toEqual(findOrder(SEED).slice(0, 30));
    expect(d.found.some((f) => findById(f.id)!.season)).toBe(false);
  });

  it('after the 36th: this season’s next one, then one every three weeks at most', () => {
    expect(SEASONAL_FIND_GAP_DAYS).toBe(21);
    const { d, trips } = full36('2027-01-10');
    expect(cabinetComplete(d)).toBe(true);
    expect(everyFindHere(d)).toBe(false);
    // the next trips, one a day for 50 days in winter
    const more = Array.from({ length: 50 }, (_, i) => trip(37 + i, addDays('2027-01-11', i)));
    const after = awardFinds(d, [...trips, ...more], SEED, dayOf, north);
    const seasonal = after.found.slice(36);
    expect(seasonal.map((f) => f.dateKey)).toEqual(['2027-01-11', '2027-02-01', '2027-02-22']);
    expect(seasonal.map((f) => f.id)).toEqual(seasonalFindOrder(SEED, 'winter').slice(0, 3));
    expect(after.unseen.slice(-3)).toEqual(seasonal.map((f) => f.id));
  });

  it('never more than one at a time after time away, and nothing without a season to go by', () => {
    const { d, trips } = full36('2027-01-10');
    const back = awardFinds(d, [...trips, trip(37, '2027-06-20'), trip(38, '2027-06-21')], SEED, dayOf, north);
    expect(back.found.slice(36).map((f) => [f.id, f.dateKey])).toEqual([[seasonalFindOrder(SEED, 'summer')[0], '2027-06-20']]);
    // without a season (older callers), no seasonal finds at all
    expect(awardFinds(d, [...trips, trip(37, '2027-06-20')], SEED, dayOf).found).toHaveLength(36);
  });

  it('a season’s leftovers come in a later season, after that season’s own; a season nobody saw waits for its own season', () => {
    const found = [
      { id: seasonalFindOrder(SEED, 'winter')[0]!, dateKey: '2027-02-20' },
      { id: 'blue-marble' as const, dateKey: '2027-01-01' },
    ];
    // spring: spring's own first
    expect(nextSeasonalFind(found, SEED, '2027-03-20', 'spring')).toBe(seasonalFindOrder(SEED, 'spring')[0]);
    // spring with all four of spring's: winter's leftovers (winter had started), never autumn's (it hadn't)
    const springDone = [...found, ...seasonalFindOrder(SEED, 'spring').map((id, i) => ({ id, dateKey: addDays('2027-03-01', i * 21) }))];
    expect(nextSeasonalFind(springDone, SEED, '2027-06-01', 'spring')).toBe(seasonalFindOrder(SEED, 'winter')[1]);
    // too soon after the last one: nothing
    expect(nextSeasonalFind(found, SEED, '2027-03-05', 'spring')).toBeNull();
  });

  it('all 52 here: the cabinet is complete', () => {
    const found = FIND_IDS.map((id, i) => ({ id, expeditionId: `t${i}`, at: i, dateKey: '2027-01-01' }));
    expect(everyFindHere({ found })).toBe(true);
    expect(nextSeasonalFind(found, SEED, '2027-12-01', 'winter')).toBeNull();
  });
});
