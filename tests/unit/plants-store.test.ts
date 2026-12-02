/**
 * The islands store v2 (plants batch): a habit has its plant (and a spot) the moment it is created — from onboarding,
 * the library or the editor (they all go through `addHabit`); archive, restore and delete move only that plant;
 * taking root keeps the spot; a 6699d8a save (islands v1 with rooted plants) loads with every rooted plant where it
 * stood and the other habits planted around them, in list order; damaged young records are shape-checked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { normalizeIslands, migrateIslands } from '@/stores/islandStore';
import type { HabitInput } from '@/stores/habitStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
const input = (title: string, over: Partial<HabitInput> = {}): HabitInput => ({ title, emoji: '🌱', category: 'other', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' }, ...over });

async function freshStores() {
  vi.resetModules();
  const habits = (await import('@/stores/habitStore')).useHabits;
  const islands = (await import('@/stores/islandStore')).useIslands;
  return { habits, islands };
}

describe('habit plants in the islands store', () => {
  beforeEach(() => localStorage.clear());

  it('plant a new habit at once, on the most visible free spot, and save it', async () => {
    const { habits, islands } = await freshStores();
    const a = habits.getState().addHabit(input('Drink water', { emoji: '💧', category: 'hydration' }));
    const b = habits.getState().addHabit(input('Walk', { emoji: '🚶', category: 'movement' }));
    expect(islands.getState().young).toEqual([
      { habitId: a.id, name: 'Drink water', species: 'reeds', spot: 0 },
      { habitId: b.id, name: 'Walk', species: 'birch', spot: 1 },
    ]);
    const saved = JSON.parse(localStorage.getItem('tc.islands.v1')!);
    expect(saved.version).toBe(2);
    expect(saved.state.young.map((y: { spot: number }) => y.spot)).toEqual([0, 1]);
  });

  it('let an archived habit’s plant rest and bring it back to its spot on restore; a delete keeps a done one', async () => {
    const { habits, islands } = await freshStores();
    const [a, b, c] = ['A', 'B', 'C'].map((t) => habits.getState().addHabit(input(t)));
    habits.getState().archiveHabit(b!.id);
    const spotOf = (id: string) => islands.getState().young.find((y) => y.habitId === id)?.spot;
    expect(islands.getState().young.map((y) => y.habitId)).toEqual([a!.id, b!.id, c!.id]); // nothing destroyed
    habits.getState().restoreHabit(b!.id);
    expect(spotOf(b!.id)).toBe(1);
    // a habit done once and then deleted rests under its last name; one never done goes with it (an Undo of an add)
    habits.getState().setCompletion(`habit:${c!.id}:2026-12-01`, { key: `habit:${c!.id}:2026-12-01`, habitId: c!.id, dateKey: '2026-12-01', at: '', xp: 5, lowEnergy: false });
    habits.getState().deleteHabit(c!.id);
    habits.getState().deleteHabit(a!.id);
    expect(islands.getState().young.map((y) => [y.name])).toEqual([['B'], ['C']]);
  });

  it('keep a young plant’s spot when it takes root (the ceremony), and drop its young record', async () => {
    const { habits, islands } = await freshStores();
    const [, b] = ['A', 'B'].map((t) => habits.getState().addHabit(input(t)));
    islands.getState().celebrate([{ kind: 'root', habitId: b!.id, day: '2026-12-03' }], habits.getState().habits);
    expect(islands.getState().plants).toEqual([expect.objectContaining({ habitId: b!.id, spot: 1, rootedOn: '2026-12-03' })]);
    expect(islands.getState().young.map((y) => y.name)).toEqual(['A']);
  });

  it('load a 6699d8a save (islands v1, rooted plants): rooted plants keep their spots, other habits are planted around them', async () => {
    // build 6699d8a: tc.islands.v1 at version 1, two rooted plants on spots 0 and 2, three habits not rooted yet
    const habitsSaved = ['h-water', 'h-read', 'h-walk', 'h-tea', 'h-bed'].map((id, i) => ({ id, title: id.slice(2), emoji: '🌱', category: 'other', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-08-01T09:00:00.000Z', order: i }));
    localStorage.setItem('tc.habits.v1', JSON.stringify({ state: { habits: habitsSaved, completions: {}, stepChecks: {}, restDays: [] }, version: 1 }));
    localStorage.setItem(
      'tc.islands.v1',
      JSON.stringify({
        state: {
          islets: [{ id: 'tea-islet', day: '2026-11-25' }],
          plants: [
            { habitId: 'h-water', name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-11-20', bloomedOn: null },
            { habitId: 'h-walk', name: 'Walk', species: 'birch', spot: 2, rootedOn: '2026-11-22', bloomedOn: '2026-12-01' },
          ],
        },
        version: 1,
      }),
    );
    const { islands } = await freshStores();
    const s = islands.getState();
    expect(s.islets).toEqual([{ id: 'tea-islet', day: '2026-11-25' }]);
    expect(s.plants.map((p) => [p.habitId, p.spot, p.bloomedOn])).toEqual([
      ['h-water', 0, null],
      ['h-walk', 2, '2026-12-01'],
    ]);
    expect(s.young.map((y) => [y.habitId, y.spot])).toEqual([
      ['h-read', 1],
      ['h-tea', 3],
      ['h-bed', 4],
    ]);
    expect(JSON.parse(localStorage.getItem('tc.islands.v1')!).version).toBe(2);
  });

  it('shape-check damaged young records: one plant per habit, never also rooted, spots never shared', () => {
    const out = normalizeIslands({
      plants: [{ habitId: 'r', name: 'R', species: 'shrub', spot: 3, rootedOn: '2026-11-01', bloomedOn: null }],
      young: [
        { habitId: 'r', name: 'dup of rooted', species: 'shrub', spot: 4 },
        { habitId: 'a', name: 'A', species: 'birch', spot: 3 },
        { habitId: 'a', name: 'dup', species: 'birch', spot: 5 },
        { habitId: 'b', name: 9, species: 'cactus', spot: 42 },
        { name: 'no id' },
        'junk',
      ],
    });
    expect(out.young).toEqual([
      { habitId: 'a', name: 'A', species: 'birch', spot: -1 },
      { habitId: 'b', name: '', species: 'shrub', spot: 9 },
    ]);
    expect(normalizeIslands(JSON.parse(JSON.stringify(out)))).toEqual(out);
    expect(migrateIslands({ islets: [], plants: [], young: [{ habitId: 'x', name: 'X', species: 'reeds', spot: 1 }] }, 2).young).toHaveLength(1);
    // a v1 save never had young plants: anything there is ignored, the reconcile plants them
    expect(migrateIslands({ young: [{ habitId: 'x', name: 'X', species: 'reeds', spot: 1 }] }, 1).young).toEqual([]);
  });

  it('a habit created anywhere has its plant at once — the library, onboarding and the editor all add through the store', async () => {
    const { habits, islands } = await freshStores();
    const { addTasks } = await import('@/features/habits/taskLibrary/addTasks');
    const { plantFirstHabits } = await import('@/features/onboarding/plant');
    const added = addTasks([input('Stretch', { emoji: '🤸', category: 'movement' })]);
    expect(islands.getState().young.find((y) => y.habitId === added[0]!.id)).toMatchObject({ species: 'birch', spot: 0 });
    const planted = plantFirstHabits({ picks: [], custom: 'Water the plants', replace: [] });
    expect(islands.getState().young.find((y) => y.habitId === planted[0])).toMatchObject({ name: 'Water the plants', spot: 1 });
    // onboarding's Back replaces what it planted (never done): its seedling goes with it, the spot frees
    plantFirstHabits({ picks: [], custom: 'Something else', replace: planted });
    expect(islands.getState().young.map((y) => y.name)).toEqual(['Stretch', 'Something else']);
    expect(islands.getState().young[1]!.spot).toBe(1);
    void habits;
  });

  it('give the journal every plant’s days done (any order, tiny versions too)', async () => {
    const { habits, islands } = await freshStores();
    const h = habits.getState().addHabit(input('Read'));
    for (const d of days(9, '2026-12-01')) habits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: d.endsWith('5') });
    const { plantRows } = await import('@/game/rules/rooted');
    const rows = plantRows(habits.getState().habits, habits.getState().completions, islands.getState().plants, islands.getState().young);
    expect(rows).toEqual([expect.objectContaining({ habitId: h.id, stage: 'leafy', days: 9, place: 'island', spot: 0 })]);
  });
});
