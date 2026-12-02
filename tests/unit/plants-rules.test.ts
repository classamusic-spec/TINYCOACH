/**
 * Habit plants (plants batch, pure rules): every habit is a plant from its first day — seedling 0–6, leafy 7–13, bud
 * 14–20, rooted 21–65, in bloom 66+ — counted from its own done days; never backwards except the person's own Undo,
 * a rooted plant never below its milestone; spots kept once given, waiting when full, placed when one frees up;
 * archive, delete and restore; the journal's rows.
 */
import { describe, expect, it } from 'vitest';
import {
  applyCeremonies,
  BLOOM_DAYS,
  BUD_DAYS,
  daysDoneByHabit,
  daysDoneText,
  islandStage,
  LEAFY_DAYS,
  placePlants,
  plantLabel,
  plantRows,
  plantSpoken,
  plantStage,
  PLANT_SPOTS,
  ROOT_DAYS,
  shownDays,
  shownStage,
  type DoneRecord,
  type PlantHabit,
  type RootedPlant,
  type YoungPlant,
} from '@/game/rules/rooted';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
const done = (habitId: string, ds: readonly string[]): Record<string, DoneRecord> => Object.fromEntries(ds.map((d) => [`habit:${habitId}:${d}`, { habitId, dateKey: d }]));
const habit = (id: string, over: Partial<PlantHabit> = {}): PlantHabit => ({ id, title: id.toUpperCase(), emoji: '🌱', category: 'other', ...over });
const rootedAt = (habitId: string, spot: number, over: Partial<RootedPlant> = {}): RootedPlant => ({ habitId, name: habitId, species: 'shrub', spot, rootedOn: '2026-11-01', bloomedOn: null, ...over });
const NO_DAYS = new Map<string, number>();
const place = (habits: PlantHabit[], rooted: RootedPlant[] = [], young: readonly YoungPlant[] = [], d: ReadonlyMap<string, number> = NO_DAYS) => placePlants(habits, d, rooted, young);
const spots = (young: readonly YoungPlant[]) => Object.fromEntries(young.map((y) => [y.habitId, y.spot]));

describe('plant stages', () => {
  it('are a seedling 0–6, leafy 7–13, in bud 14–20, rooted 21–65 and in bloom from 66', () => {
    expect([LEAFY_DAYS, BUD_DAYS, ROOT_DAYS, BLOOM_DAYS]).toEqual([7, 14, 21, 66]);
    const at = (d: number) => plantStage(d);
    expect([0, 6, 7, 13, 14, 20, 21, 65, 66, 400].map(at)).toEqual(['seedling', 'seedling', 'leafy', 'leafy', 'bud', 'bud', 'rooted', 'rooted', 'bloom', 'bloom']);
  });

  it('count the habit’s own done days in any order, tiny versions included, never days missed', () => {
    const scattered = ['2026-10-03', '2026-11-30', '2026-11-01', '2026-10-20', '2026-11-15', '2026-09-01', '2026-12-01'];
    expect(plantStage(daysDoneByHabit(done('h', scattered)).get('h')!)).toBe('leafy');
  });

  it('never go back, except that the person’s own Undo takes back the day it gave (young plants)', () => {
    // 7 days: leafy; the 7th check undone: 6 days, a seedling again (the only way back)
    expect(shownStage(7)).toBe('leafy');
    expect(shownStage(6)).toBe('seedling');
    // a rooted plant never shows fewer days than its milestone, and keeps its stage
    expect(shownDays(20, { bloomedOn: null })).toBe(21);
    expect(shownStage(20, { bloomedOn: null })).toBe('rooted');
    expect(shownStage(64, { bloomedOn: '2027-02-01' })).toBe('bloom');
  });

  it('on the island, wait for their card to take root or bloom (a 21-day habit stays a bud until its card)', () => {
    expect(islandStage(25)).toBe('bud');
    expect(islandStage(80)).toBe('bud');
    expect(islandStage(25, { bloomedOn: null })).toBe('rooted');
    expect(islandStage(70, { bloomedOn: null })).toBe('rooted'); // its "in bloom" card still to come
    expect(islandStage(70, { bloomedOn: '2027-02-01' })).toBe('bloom');
    expect(islandStage(9)).toBe('leafy');
  });

  it('read plainly: “young birch · leafy”, “young birch, leafy”, “9 days done”', () => {
    expect(plantLabel('birch', 'leafy')).toBe('young birch · leafy');
    expect(plantLabel('reeds', 'bud')).toBe('reed pond · in bud');
    expect(plantSpoken('lavender', 'bloom')).toBe('lavender patch, in bloom');
    expect([daysDoneText(9), daysDoneText(1), daysDoneText(0)]).toEqual(['9 days done', '1 day done', null]);
  });
});

describe('plant spots', () => {
  it('a new habit gets its plant and the most visible free spot at once, in planting order', () => {
    const habits = [habit('a'), habit('b'), habit('c')];
    const { young } = place(habits);
    expect(young.map((y) => [y.habitId, y.name, y.species, y.spot])).toEqual([
      ['a', 'A', 'shrub', 0],
      ['b', 'B', 'shrub', 1],
      ['c', 'C', 'shrub', 2],
    ]);
  });

  it('keep their spot once given, whatever happens to the other plants (saved assignments)', () => {
    const first = place([habit('a'), habit('b'), habit('c')]).young;
    // b is deleted before it was ever done (an Undo of an add), a new habit d arrives: a and c stay put
    const next = place([habit('a'), habit('c'), habit('d')], [], first).young;
    expect(spots(next)).toEqual({ a: 0, c: 2, d: 1 });
    // and loading the same thing again changes nothing (same arrays back)
    const again = place([habit('a'), habit('c'), habit('d')], [], next);
    expect(again.young).toBe(next);
  });

  it('wait for a spot when every spot is taken, and the first waiting one is placed when a spot frees up', () => {
    const habits = Array.from({ length: PLANT_SPOTS + 2 }, (_, i) => habit(`h${i}`));
    const full = place(habits).young;
    expect(full.filter((y) => y.spot >= 0)).toHaveLength(PLANT_SPOTS);
    expect(spots(full)).toMatchObject({ h10: -1, h11: -1 });
    // h3 is archived: it rests, and h10 (waiting longest) takes its spot
    habits[3] = habit('h3', { archived: true });
    const freed = place(habits, [], full).young;
    expect(spots(freed)).toMatchObject({ h3: -1, h10: 3, h11: -1 });
  });

  it('never move a rooted plant; a waiting rooted plant is placed before a waiting young one', () => {
    // the island is full: a rooted plant on spot 0 and nine young ones on 1…9
    const habits = [habit('r0'), ...Array.from({ length: PLANT_SPOTS - 1 }, (_, i) => habit(`y${i}`))];
    const a = place(habits, [rootedAt('r0', 0)]);
    expect(spots(a.young)).toMatchObject({ y0: 1, y8: 9 });
    // an 11th habit roots while it is full (D-095: it waits), and a new habit arrives: both wait
    const rooted = [...a.rooted, rootedAt('r1', -1)];
    const more = [...habits, habit('r1'), habit('late')];
    const b = place(more, rooted, a.young);
    expect(b.rooted.map((p) => p.spot)).toEqual([0, -1]);
    expect(spots(b.young)).toMatchObject({ late: -1 });
    // y0 is archived: the rooted plant that waited takes its spot first; the young one keeps waiting
    more[1] = habit('y0', { archived: true });
    const c = place(more, [...b.rooted], b.young);
    expect(c.rooted.map((p) => p.spot)).toEqual([0, 1]);
    expect(spots(c.young)).toMatchObject({ y0: -1, late: -1 });
  });

  it('give a damaged save’s clash to the rooted plant, and a young duplicate a new spot', () => {
    const young: YoungPlant[] = [
      { habitId: 'a', name: 'A', species: 'shrub', spot: 0 },
      { habitId: 'b', name: 'B', species: 'shrub', spot: 2 },
      { habitId: 'c', name: 'C', species: 'shrub', spot: 2 },
    ];
    const out = place([habit('r'), habit('a'), habit('b'), habit('c')], [rootedAt('r', 0)], young);
    expect(out.rooted[0]!.spot).toBe(0);
    expect(spots(out.young)).toEqual({ a: 1, b: 2, c: 3 });
  });

  it('follow renames and kind changes while the habit lives', () => {
    const young = place([habit('a', { title: 'Walk' })]).young;
    const out = place([habit('a', { title: 'Evening walk', emoji: '🚶', category: 'movement' })], [], young).young;
    expect(out[0]).toEqual({ habitId: 'a', name: 'Evening walk', species: 'birch', spot: 0 });
  });
});

describe('archive, delete and restore', () => {
  it('an archived habit’s young plant rests off the island; restoring brings it back to its own spot', () => {
    const habits = [habit('a'), habit('b'), habit('c')];
    const start = place(habits).young;
    const archived = place([habits[0]!, habit('b', { archived: true }), habits[2]!], [], start).young;
    expect(archived.find((y) => y.habitId === 'b')).toBeTruthy(); // never destroyed
    expect(plantRows([habits[0]!, habit('b', { archived: true }), habits[2]!], {}, [], archived).find((r) => r.habitId === 'b')).toMatchObject({ place: 'resting', habitGone: 'archived' });
    // a new habit meanwhile takes another free spot (a resting plant's old spot is given out last)
    const withNew = place([habits[0]!, habit('b', { archived: true }), habits[2]!, habit('d')], [], archived).young;
    expect(spots(withNew)).toEqual({ a: 0, b: 1, c: 2, d: 3 });
    const restored = place([habits[0]!, habits[1]!, habits[2]!, habit('d')], [], withNew).young;
    expect(spots(restored)).toEqual({ a: 0, b: 1, c: 2, d: 3 });
  });

  it('a resting plant whose spot another plant needed comes back to a free one (or waits)', () => {
    const habits = Array.from({ length: PLANT_SPOTS }, (_, i) => habit(`h${i}`));
    const full = place(habits).young;
    habits[0] = habit('h0', { archived: true });
    const later = [...habits, habit('new')];
    const rest = place(later, [], full).young;
    expect(spots(rest)).toMatchObject({ h0: -1, new: 0 });
    later[0] = habit('h0');
    expect(spots(place(later, [], rest).young)).toMatchObject({ h0: -1, new: 0 }); // waits: the island is full
  });

  it('a deleted habit’s young plant rests under its last name if it was ever done, and simply goes if not', () => {
    const habits = [habit('kept', { title: 'Stretch' }), habit('undone', { title: 'Tried once' })];
    const start = place(habits).young;
    const d = new Map([['kept', 5]]);
    const out = place([], [], start, d).young;
    // (its old spot stays a soft claim until another plant needs it; it isn't on the island)
    expect(out).toEqual([{ habitId: 'kept', name: 'Stretch', species: 'shrub', spot: 0 }]);
    const rows = plantRows([], done('kept', days(5, '2026-12-01')), [], out);
    expect(rows).toEqual([expect.objectContaining({ habitId: 'kept', name: 'Stretch', place: 'resting', habitGone: 'deleted', days: 5, stage: 'seedling' })]);
  });

  it('a rooted plant stays on the island when its habit is archived or deleted (D-095), under its last name', () => {
    const rooted = [rootedAt('r', 4, { name: 'Drink water', species: 'reeds' })];
    for (const habits of [[habit('r', { archived: true })], []]) {
      const out = place(habits, rooted);
      expect(out.rooted[0]!.spot).toBe(4);
      expect(plantRows(habits, done('r', days(30, '2026-12-01')), [...out.rooted], out.young)[0]).toMatchObject({ name: habits.length ? 'R' : 'Drink water', place: 'island', stage: 'rooted' });
    }
  });
});

describe('taking root', () => {
  it('keeps the spot the young plant had since its first day', () => {
    const habits = [habit('a'), habit('b'), habit('c')];
    const young = place(habits).young;
    const out = applyCeremonies([], [{ kind: 'root', habitId: 'c', day: '2026-12-03' }], habits, young);
    expect(out).toEqual([{ habitId: 'c', name: 'C', species: 'shrub', spot: 2, rootedOn: '2026-12-03', bloomedOn: null }]);
    // and the reconcile then drops its young record
    expect(place(habits, out, young).young.map((y) => y.habitId)).toEqual(['a', 'b']);
  });

  it('a waiting young plant that roots takes a free spot, never one a young plant stands on', () => {
    const habits = Array.from({ length: PLANT_SPOTS + 1 }, (_, i) => habit(`h${i}`));
    const young = place(habits).young;
    const out = applyCeremonies([], [{ kind: 'root', habitId: 'h10', day: '2026-12-03' }], habits, young);
    expect(out[0]!.spot).toBe(-1);
  });
});

describe('the journal’s rows', () => {
  it('list the island first (rooted in the order they took root, then young ones), then waiting, then resting', () => {
    const habits = [habit('w'), habit('a'), habit('z', { archived: true }), ...Array.from({ length: PLANT_SPOTS - 1 }, (_, i) => habit(`f${i}`)), habit('late')];
    const rooted = [rootedAt('a', 0, { bloomedOn: '2027-02-01' })];
    const { young } = place(habits, rooted);
    const c = { ...done('a', days(70, '2026-12-01')), ...done('w', days(15, '2026-12-01')), ...done('z', days(2, '2026-12-01')) };
    const rows = plantRows(habits, c, rooted, young);
    expect(rows[0]).toMatchObject({ habitId: 'a', stage: 'bloom', days: 70, place: 'island', rooted: true });
    expect(rows[1]).toMatchObject({ habitId: 'w', stage: 'bud', days: 15, place: 'island' });
    expect(rows.at(-2)).toMatchObject({ habitId: 'late', place: 'waiting', spot: -1 });
    expect(rows.at(-1)).toMatchObject({ habitId: 'z', place: 'resting', days: 2 });
  });
});
