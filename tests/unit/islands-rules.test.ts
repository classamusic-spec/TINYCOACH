/**
 * Islands (pure rules): islets by days showed up at any form (arc batch: 60/90/155/190/225/255, arriving on a later
 * day; the HUD's growth bar follows them only after the last form) and rooted habits (21 days done → a plant, 66 → in
 * bloom; any order, tiny versions count, never lost).
 */
import { describe, expect, it } from 'vitest';
import {
  ISLET_DAYS,
  ISLET_IDS,
  isletGoal,
  isletGoalLabel,
  nextIsletGoal,
  isletGoalText,
  isletOrder,
  isletsArrived,
} from '@/game/rules/islets';
import {
  applyCeremonies,
  BLOOM_DAYS,
  daysDoneByHabit,
  freeSpot,
  pendingCeremonies,
  PLANT_SPOTS,
  plantName,
  plantSpecies,
  ROOT_DAYS,
  plantRows,
  rootStage,
  shownDays,
  type DoneRecord,
  type PlantHabit,
  type RootedPlant,
} from '@/game/rules/rooted';
import { addDays } from '@/utils/time';

/** n consecutive day keys ending on `last`. */
const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

describe('islets: island expansions by days showed up (arc batch)', () => {
  it('come at 60, 90, 155, 190, 225 and 255 days showed up — six in all, between the forms', () => {
    expect(ISLET_DAYS).toEqual([60, 90, 155, 190, 225, 255]);
    expect(ISLET_IDS).toHaveLength(6);
    // two between Blossom (30) and Starbloom (120), four between Starbloom and Prism Guardian (300)
    expect(ISLET_DAYS.filter((d) => d > 30 && d < 120)).toHaveLength(2);
    expect(ISLET_DAYS.filter((d) => d > 120 && d < 300)).toHaveLength(4);
  });

  it('arrive at any form, on a later day than the one that reached the threshold', () => {
    const today = '2026-12-03';
    const reachedYesterday = days(60, '2026-12-02');
    expect(isletsArrived(reachedYesterday, today)).toBe(1);
    const reachedToday = days(60, today);
    expect(isletsArrived(reachedToday, today)).toBe(0); // it drifts close tonight
    expect(isletsArrived(days(59, '2026-12-02'), today)).toBe(0);
    expect(isletsArrived(days(260, '2026-12-02'), today)).toBe(6);
    expect(isletsArrived(days(154, '2026-12-02'), today)).toBe(2);
    expect(isletsArrived(days(155, '2026-12-02'), today)).toBe(3);
  });

  it('count days showed up, never calendar days: gaps change nothing', () => {
    // 60 days spread over five months, with long gaps
    const spread = Array.from({ length: 60 }, (_, i) => addDays('2026-07-01', i * 2 + (i > 30 ? 20 : 0)));
    expect(isletsArrived(spread, '2027-01-01')).toBe(1);
  });

  it('show the next islet at any form; the HUD’s growth bar follows them only after the last form', () => {
    const today = '2026-12-03';
    // the HUD keeps the next form before Prism Guardian
    expect(isletGoal(4, days(150, '2026-12-02'), today)).toBeNull();
    expect(isletGoal(3, days(51, '2026-12-02'), today)).toBeNull();
    // the details sheet and the journal see the next islet from the start
    const first = nextIsletGoal(days(51, '2026-12-02'), today);
    expect(first).toMatchObject({ kind: 'next', index: 0, days: 51, need: 60, left: 9 });
    expect(first.kind === 'next' && first.ratio).toBeCloseTo((51 - 30) / 30);
    expect(isletGoalText(first)).toBe('Next islet in 9 days');
    expect(isletGoalLabel(first)).toBe('Growth: 51 of 60 days showed up toward the next islet');
    expect(isletGoalText(nextIsletGoal(days(59, '2026-12-02'), today))).toBe('Next islet in 1 day');
    expect(nextIsletGoal(days(5, '2026-12-02'), today)).toMatchObject({ kind: 'next', index: 0, left: 55, ratio: 0 });
    // the day it's reached: on its way, no number
    const tonight = nextIsletGoal(days(60, today), today);
    expect(tonight).toEqual({ kind: 'tonight', index: 0 });
    expect(isletGoalText(tonight)).toBe('An islet drifts close tonight');
    // the next day: the next one, counted from 60
    const second = nextIsletGoal(days(61, '2026-12-02'), today);
    expect(second).toMatchObject({ kind: 'next', index: 1, need: 90, left: 29 });
    // after the last one: a calm line with no number
    const all = nextIsletGoal(days(260, '2026-12-02'), today);
    expect(all).toEqual({ kind: 'all' });
    expect(isletGoalText(all)).toBe('Every islet found');
    expect(isletGoalText(all)).not.toMatch(/\d/);
    // Prism Guardian (300 days): every islet is there, and the HUD says so
    expect(isletGoal(5, days(301, '2026-12-02'), today)).toEqual({ kind: 'all' });
  });

  it('never goes backwards past an islet already found (an undone step can un-count a day)', () => {
    const today = '2026-12-03';
    // 59 days now, but the islet at 60 already arrived (kept in the islands store)
    expect(nextIsletGoal(days(59, '2026-12-02'), today, 1)).toMatchObject({ kind: 'next', index: 1, need: 90 });
    // a garden that found four islets under the older, faster schedule keeps them; the fifth waits for 225
    expect(nextIsletGoal(days(110, '2026-12-02'), today, 4)).toMatchObject({ kind: 'next', index: 4, need: 225 });
    expect(isletGoal(5, days(110, '2026-12-02'), today, 4)).toMatchObject({ kind: 'next', index: 4, need: 225 });
  });

  it('come in a fixed order per person (seeded), every islet once, no randomness at arrival', () => {
    const a = isletOrder('seed-a');
    expect(isletOrder('seed-a')).toEqual(a);
    expect([...a].sort()).toEqual([...ISLET_IDS].sort());
    const orders = new Set(['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'].map((s) => isletOrder(s).join(',')));
    expect(orders.size).toBeGreaterThan(1);
  });
});

/** Completions for a habit on these days (key format as habitStore's completionKey). */
const done = (habitId: string, ds: readonly string[], lowEnergy = false): Record<string, DoneRecord & { lowEnergy: boolean }> =>
  Object.fromEntries(ds.map((d) => [`habit:${habitId}:${d}`, { habitId, dateKey: d, lowEnergy }]));

const habit = (id: string, over: Partial<PlantHabit> = {}): PlantHabit => ({ id, title: id, emoji: '🌱', category: 'other', ...over });

describe('rooted habits', () => {
  it('take root at 21 days done and bloom at 66', () => {
    expect([ROOT_DAYS, BLOOM_DAYS]).toEqual([21, 66]);
    expect(rootStage(20)).toBe('growing');
    expect(rootStage(21)).toBe('rooted');
    expect(rootStage(65)).toBe('rooted');
    expect(rootStage(66)).toBe('bloom');
  });

  it('count days done in any order, with gaps, tiny versions included — one per day', () => {
    const scattered = ['2026-11-01', '2026-10-03', '2026-12-01', '2026-11-15'];
    const c = { ...done('h', scattered), ...done('h', ['2026-10-20'], true), ...done('other', ['2026-11-01']) };
    // a damaged duplicate under another key still counts the day once
    c['dup'] = { habitId: 'h', dateKey: '2026-11-01', lowEnergy: false };
    expect(daysDoneByHabit(c).get('h')).toBe(5);
    expect(daysDoneByHabit(c).get('other')).toBe(1);
  });

  it('pick a plant per kind of habit, from its category and its icon', () => {
    expect(plantSpecies({ emoji: '💧', category: 'hydration' })).toBe('reeds');
    expect(plantSpecies({ emoji: '🍵', category: 'hydration' })).toBe('reeds');
    expect(plantSpecies({ emoji: '🤸', category: 'movement' })).toBe('birch');
    expect(plantSpecies({ emoji: '🚶', category: 'other' })).toBe('birch');
    expect(plantSpecies({ emoji: '🫧', category: 'mindfulness' })).toBe('lavender');
    expect(plantSpecies({ emoji: '🧘', category: 'personal-care' })).toBe('lavender');
    expect(plantSpecies({ emoji: '😴', category: 'personal-care' })).toBe('moonflower');
    expect(plantSpecies({ emoji: '🛏️', category: 'personal-care' })).toBe('moonflower');
    expect(plantSpecies({ emoji: '🛏️', category: 'household' })).toBe('shrub'); // making the bed isn't sleep
    expect(plantSpecies({ emoji: '🍎', category: 'personal-care' })).toBe('berry');
    expect(plantSpecies({ emoji: '🥗', category: 'other' })).toBe('berry');
    expect(plantSpecies({ emoji: '📖', category: 'learning' })).toBe('shrub');
  });

  it('wait for their ceremony: one per habit, then one bloom; applying is idempotent', () => {
    const habits = [habit('water', { emoji: '💧', category: 'hydration', title: 'Drink water' }), habit('read')];
    const c = { ...done('water', days(21, '2026-12-01')), ...done('read', days(20, '2026-12-01')) };
    const pending = pendingCeremonies(habits, c, []);
    expect(pending).toEqual([{ kind: 'root', habitId: 'water', day: '2026-12-01' }]);
    const once = applyCeremonies([], pending, habits);
    expect(once).toEqual([{ habitId: 'water', name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-12-01', bloomedOn: null }]);
    expect(applyCeremonies(once, pending, habits)).toEqual(once); // shown twice → still one plant
    expect(pendingCeremonies(habits, c, once)).toEqual([]);
    // 66 days: the bloom, once
    const more = { ...c, ...done('water', days(66, '2026-12-20')) };
    const bloom = pendingCeremonies(habits, more, once);
    expect(bloom).toEqual([{ kind: 'bloom', habitId: 'water', day: '2026-12-20' }]);
    const bloomed = applyCeremonies(once, bloom, habits);
    expect(bloomed[0]!.bloomedOn).toBe('2026-12-20');
    expect(applyCeremonies(bloomed, bloom, habits)).toEqual(bloomed);
    expect(pendingCeremonies(habits, more, bloomed)).toEqual([]);
  });

  it('an undone 21st check before the card shows means no ceremony yet', () => {
    const habits = [habit('h')];
    const c = done('h', days(21, '2026-12-01'));
    expect(pendingCeremonies(habits, c, [])).toHaveLength(1);
    delete c['habit:h:2026-12-01'];
    expect(pendingCeremonies(habits, c, [])).toHaveLength(0);
  });

  it('are never lost: archived or deleted habits keep their plant and its last name; renames rename it', () => {
    const plants: RootedPlant[] = [{ habitId: 'h', name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-12-01', bloomedOn: null }];
    expect(plantName(plants[0]!, [habit('h', { title: 'Drink a glass of water' })])).toBe('Drink a glass of water');
    expect(plantName(plants[0]!, [])).toBe('Drink water'); // deleted: the kept name
    const c = done('h', days(30, '2026-12-01'));
    // archived: still on the island, rooted; deleted: still there too (its completions are kept)
    expect(plantRows([habit('h', { archived: true })], c, plants, []).map((r) => [r.habitId, r.stage, r.days, r.place])).toEqual([['h', 'rooted', 30, 'island']]);
    expect(plantRows([], c, plants, []).map((r) => [r.name, r.stage, r.habitGone])).toEqual([['Drink water', 'rooted', 'deleted']]);
    // a deleted habit's plant still blooms once its (kept) days reach 66
    expect(pendingCeremonies([], done('h', days(66, '2026-12-01')), plants)).toEqual([{ kind: 'bloom', habitId: 'h', day: '2026-12-01' }]);
  });

  it('never show fewer days than the milestone they celebrated (an undone check)', () => {
    expect(shownDays(20, { bloomedOn: null })).toBe(21);
    expect(shownDays(64, { bloomedOn: '2026-12-01' })).toBe(66);
    expect(shownDays(30, { bloomedOn: null })).toBe(30);
    expect(shownDays(5, null)).toBe(5);
  });

  it('list every plant (plants batch): rooted first, then young ones by stage and days done; an archived young one rests', () => {
    const habits = [habit('a', { title: 'A' }), habit('b', { title: 'B' }), habit('z', { title: 'Z', archived: true })];
    const plants: RootedPlant[] = [{ habitId: 'a', name: 'A', species: 'shrub', spot: 0, rootedOn: '2026-11-01', bloomedOn: null }];
    const young = [
      { habitId: 'b', name: 'B', species: 'shrub' as const, spot: 1 },
      { habitId: 'z', name: 'Z', species: 'shrub' as const, spot: -1 },
    ];
    const c = { ...done('a', days(40, '2026-12-01')), ...done('b', days(12, '2026-12-01')), ...done('z', days(3, '2026-12-01')) };
    const rows = plantRows(habits, c, plants, young);
    expect(rows.map((r) => [r.habitId, r.stage, r.days, r.place])).toEqual([
      ['a', 'rooted', 40, 'island'],
      ['b', 'leafy', 12, 'island'],
      ['z', 'seedling', 3, 'resting'],
    ]);
  });

  it('give each new plant the next free spot, most visible first; after the last spot, list only', () => {
    expect(freeSpot([])).toBe(0);
    expect(freeSpot([{ spot: 0 }, { spot: 2 }])).toBe(1);
    expect(freeSpot(Array.from({ length: PLANT_SPOTS }, (_, i) => ({ spot: i })))).toBe(-1);
  });
});
