/**
 * The islands store (`tc.islands.v1`): islets found and plants rooted are its "celebrated" marks (each ceremony once),
 * nothing is ever taken away, damaged saves load as well-formed ones, and saves from before it existed (5ce3fec) load
 * sensibly: empty, with what is waiting worked out from progress and the habit ledger.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import onboarded from './fixtures/saves/onboarded-400cd95.json';
import { migrateIslands, normalizeIslands, ISLANDS_PERSIST } from '@/stores/islandStore';
import { isletOrder, isletsArrived } from '@/game/rules/islets';
import { pendingCeremonies } from '@/game/rules/rooted';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

async function freshStores() {
  vi.resetModules();
  const habits = (await import('@/stores/habitStore')).useHabits;
  const islands = (await import('@/stores/islandStore')).useIslands;
  return { habits, islands };
}

describe('islands store', () => {
  beforeEach(() => localStorage.clear());

  it('keeps islets once each, in arrival order, with the day they arrived', async () => {
    const { islands } = await freshStores();
    islands.getState().addIslets(['tea-islet'], '2026-12-03');
    islands.getState().addIslets(['tea-islet', 'star-well', 'star-well'], '2026-12-18');
    expect(islands.getState().islets).toEqual([
      { id: 'tea-islet', day: '2026-12-03' },
      { id: 'star-well', day: '2026-12-18' },
    ]);
    const saved = JSON.parse(localStorage.getItem('tc.islands.v1')!);
    expect(saved.version).toBe(2); // plants batch: v2 adds every habit's young plant
    expect(saved.state.islets).toHaveLength(2);
  });

  it('plants a rooted habit once (the card can never show twice) and opens its bloom once', async () => {
    const { habits, islands } = await freshStores();
    const h = habits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const root = [{ kind: 'root' as const, habitId: h.id, day: '2026-12-01' }];
    islands.getState().celebrate(root, habits.getState().habits);
    islands.getState().celebrate(root, habits.getState().habits);
    expect(islands.getState().plants).toEqual([{ habitId: h.id, name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-12-01', bloomedOn: null }]);
    const bloom = [{ kind: 'bloom' as const, habitId: h.id, day: '2027-02-04' }];
    islands.getState().celebrate(bloom, habits.getState().habits);
    islands.getState().celebrate(bloom, habits.getState().habits);
    expect(islands.getState().plants[0]!.bloomedOn).toBe('2027-02-04');
  });

  it('follows renames and keeps the newest name when the habit is archived or deleted', async () => {
    const { habits, islands } = await freshStores();
    const h = habits.getState().addHabit({ title: 'Walk', emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    islands.getState().celebrate([{ kind: 'root', habitId: h.id, day: '2026-12-01' }], habits.getState().habits);
    habits.getState().updateHabit(h.id, { title: 'Evening walk' });
    expect(islands.getState().plants[0]!.name).toBe('Evening walk');
    habits.getState().archiveHabit(h.id);
    expect(islands.getState().plants).toHaveLength(1);
    habits.getState().deleteHabit(h.id);
    expect(islands.getState().plants).toEqual([expect.objectContaining({ habitId: h.id, name: 'Evening walk', species: 'birch' })]);
  });

  it('turns any damaged save into a well-formed one without losing good records', () => {
    expect(normalizeIslands(null)).toEqual({ islets: [], plants: [], young: [] });
    expect(normalizeIslands({ islets: 'many', plants: 5 })).toEqual({ islets: [], plants: [], young: [] });
    const out = normalizeIslands({
      islets: [{ id: 'star-well', day: '2026-12-03' }, { id: 'star-well', day: '2026-12-04' }, { id: 'castle', day: '2026-12-03' }, { id: 'tea-islet', day: 'soon' }, null],
      plants: [
        { habitId: 'a', name: 'A', species: 'birch', spot: 0, rootedOn: '2026-11-01', bloomedOn: null },
        { habitId: 'a', name: 'dup', species: 'birch', spot: 1, rootedOn: '2026-11-01', bloomedOn: null },
        { habitId: 'b', name: 'B', species: 'cactus', spot: 0, rootedOn: 'x', bloomedOn: '2026-13-40' },
        { habitId: 'c', name: 7, species: 'reeds', spot: 99, rootedOn: '2026-11-02', bloomedOn: '2027-01-01' },
        { name: 'no id' },
      ],
    });
    expect(out.islets).toEqual([{ id: 'star-well', day: '2026-12-03' }]);
    expect(out.plants).toEqual([
      { habitId: 'a', name: 'A', species: 'birch', spot: 0, rootedOn: '2026-11-01', bloomedOn: null },
      // a damaged save never stacks two plants on one spot
      { habitId: 'b', name: 'B', species: 'shrub', spot: -1, rootedOn: '', bloomedOn: null },
      { habitId: 'c', name: '', species: 'reeds', spot: 9, rootedOn: '2026-11-02', bloomedOn: '2027-01-01' },
    ]);
    expect(normalizeIslands(JSON.parse(JSON.stringify(out)))).toEqual(out);
    expect(migrateIslands({ islets: [{ id: 'tea-islet', day: '2026-12-03' }] }, 0)).toEqual({ islets: [{ id: 'tea-islet', day: '2026-12-03' }], plants: [], young: [] });
    expect(ISLANDS_PERSIST).toMatchObject({ name: 'tc.islands.v1', version: 2 });
  });

  it('is registered like every saved store: backups trial-load it, other tabs sync it', async () => {
    const { knownStoreKeys, trialLoad } = await import('@/stores/persistRegistry');
    expect(knownStoreKeys()).toContain('tc.islands.v1');
    expect(trialLoad('tc.islands.v1', JSON.stringify({ state: { islets: [{ id: 'star-well', day: '2026-12-03' }] }, version: 1 }))).toEqual({
      islets: [{ id: 'star-well', day: '2026-12-03' }],
      plants: [],
      young: [],
    });
    await freshStores();
    const { syncedStoreKeys } = await import('@/stores/crossTab');
    expect(syncedStoreKeys()).toContain('tc.islands.v1');
  });

  it('loads a save from before islands sensibly: empty, with what is waiting worked out once', async () => {
    // an older garden (shape of the saves captured before this store existed), grown to Prism with 70 days
    for (const [k, v] of Object.entries(onboarded as Record<string, string>)) localStorage.setItem(k, v);
    const progress = JSON.parse(localStorage.getItem('tc.progress.v1')!);
    progress.state = { ...progress.state, stage: 5, showedUpDays: days(70, '2026-12-02') };
    localStorage.setItem('tc.progress.v1', JSON.stringify(progress));
    const { habits, islands } = await freshStores();
    // plants batch: no islets or rooted plants yet; the habit's young plant is planted (and saved) as the store loads
    expect(islands.getState()).toMatchObject({ islets: [], plants: [] });
    expect(islands.getState().young).toEqual([expect.objectContaining({ habitId: habits.getState().habits[0]!.id, spot: 0 })]);
    const p = (await import('@/stores/progressStore')).useProgress.getState();
    // one islet waits for its card (the one at 60), the next counts from there
    expect(isletsArrived(p.showedUpDays, '2026-12-03')).toBe(1); // (arc: any form)
    expect(isletOrder(p.deckSeed)[0]).toBeTruthy();
    // a habit with 30 days done waits for its "took root" card, once
    const h = habits.getState().habits[0]!;
    for (const d of days(30, '2026-12-02')) habits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
    expect(pendingCeremonies(habits.getState().habits, habits.getState().completions, islands.getState().plants)).toHaveLength(1);
  });
});
