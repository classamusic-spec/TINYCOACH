/**
 * Daily finds: one small find per told trip, in a fixed per-user order (seeded like the postcard deck), idempotent by
 * expedition id, nothing for dreams or for trips told before the cabinet existed, a complete cabinet brings nothing
 * more; the `tc.finds.v1` store (shape checks, registry, cross-tab); the award listener (Little Sprouts, reloads).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  awardFinds,
  bringsFind,
  cabinetComplete,
  emptyFinds,
  FIND_COPY,
  FIND_IDS,
  findById,
  findOrder,
  FINDS,
  markShown,
  openCabinet,
  pendingMoment,
  type FindsData,
  type TripRecord,
} from '@/game/rules/finds';
import { tellStory } from '@/game/services/expeditions';
import { installFinds } from '@/game/services/finds';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { syncedStoreKeys } from '@/stores/crossTab';
import { emptyExpeditions, useExpeditions, type Expedition } from '@/stores/expeditionStore';
import { FINDS_PERSIST, FINDS_STORE_KEY, normalizeFinds, pickFindsData, useFinds } from '@/stores/findsStore';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

const DAY = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const T0 = Date.parse('2026-12-01T09:00:00Z');
const trip = (n: number, toldAt: number | null, kind = 'trip'): TripRecord => ({ id: `trip-2026-12-${String(n).padStart(2, '0')}-${n}`, kind, tripNumber: kind === 'trip' ? n : null, toldAt });
const opened = (since = T0, baseTrips = 0): FindsData => openCabinet(emptyFinds(), since, baseTrips);

/* ------------------------------------------------------------------ the set */

describe('finds: the set', () => {
  it('has about 36 finds, each with a name and a one-line note in the house voice', () => {
    expect(FINDS.length).toBe(36);
    expect(new Set(FIND_IDS).size).toBe(36);
    for (const f of FINDS) {
      expect(f.name.length, f.id).toBeGreaterThan(2);
      expect(f.name.length, f.id).toBeLessThanOrEqual(20);
      expect(f.note.length, f.id).toBeGreaterThan(15);
      expect(f.note.length, f.id).toBeLessThanOrEqual(52);
      expect(`${f.name} ${f.note}`, f.id).not.toMatch(/['"]/);
      expect(findById(f.id)).toBe(f);
    }
  });

  it('never talks about loss, rarity, odds, missing out or hurry', () => {
    const lines = [
      ...FINDS.flatMap((f) => [f.name, f.note]),
      ...Object.values(FIND_COPY).flatMap((v) => (typeof v === 'function' ? [(v as (...a: unknown[]) => string)('Mallow', 3), (v as (...a: unknown[]) => string)('Dec 1', 'Sunny meadow')] : [v])),
    ];
    const NEVER = /\b(miss(ed|ing)?|lost|los(e|es|ing)|rare|rarity|odds|chance|luck|limited|hurry|expire[sd]?|only today|sad|sorry|streak|\?\?\?)\b/i;
    expect(lines.filter((l) => NEVER.test(l))).toEqual([]);
    expect(lines.filter((l) => l.includes('???'))).toEqual([]);
  });
});

/* ------------------------------------------------------------------ order */

describe('finds: a fixed order per person', () => {
  it('is every find once, the same every time for a seed, and different between people', () => {
    const a = findOrder('seed-a');
    expect([...a].sort()).toEqual([...FIND_IDS].sort());
    expect(findOrder('seed-a')).toEqual(a);
    const others = ['seed-b', 'seed-c', 'k3j2h1'].map(findOrder);
    expect(others.some((o) => o.join() !== a.join())).toBe(true);
    expect(a.join()).not.toBe(FIND_IDS.join()); // not simply the catalogue
  });

  it('awards finds in that order, one per told trip, oldest told first', () => {
    const seed = 'abc123';
    const d = awardFinds(opened(), [trip(2, T0 + 2000), trip(1, T0 + 1000), trip(3, T0 + 3000)], seed, DAY);
    expect(d.found.map((f) => f.id)).toEqual(findOrder(seed).slice(0, 3));
    expect(d.found.map((f) => f.expeditionId)).toEqual([trip(1, 0).id, trip(2, 0).id, trip(3, 0).id]);
    expect(d.found[0]).toMatchObject({ at: T0 + 1000, dateKey: '2026-12-01' });
    expect(d.unseen).toEqual(findOrder(seed).slice(0, 3));
  });
});

/* -------------------------------------------------------------- the award */

describe('finds: the award', () => {
  it('is idempotent by expedition id: the same trips never bring a second find', () => {
    const trips = [trip(1, T0 + 10), trip(2, T0 + 20)];
    const once = awardFinds(opened(), trips, 's', DAY);
    expect(once.found).toHaveLength(2);
    expect(awardFinds(once, trips, 's', DAY)).toBe(once);
    const more = awardFinds(once, [...trips, trip(3, T0 + 30)], 's', DAY);
    expect(more.found).toHaveLength(3);
    expect(more.found.slice(0, 2)).toEqual(once.found);
  });

  it('brings nothing for dreams, untold or "read later" stories, or trips told before the cabinet opened', () => {
    const d = opened(T0, 5);
    expect(bringsFind(d, trip(9, T0 + 1, 'dream'))).toBe(false);
    expect(bringsFind(d, trip(9, null))).toBe(false); // read later: toldAt stays null
    expect(bringsFind(d, trip(4, T0 - 1))).toBe(false); // told before finds existed
    expect(bringsFind(d, trip(4, T0))).toBe(true); // packed before, told after: counts
    expect(bringsFind(d, trip(6, T0 - 99_000))).toBe(true); // packed after (a clock that jumped back still counts)
    expect(bringsFind(emptyFinds(), trip(9, T0))).toBe(false); // not opened yet
    expect(awardFinds(emptyFinds(), [trip(9, T0)], 's', DAY)).toEqual(emptyFinds());
  });

  it('opens once: the first run remembers when, and how many trips were already packed', () => {
    const d = openCabinet(emptyFinds(), T0, 7);
    expect(d).toMatchObject({ since: T0, baseTrips: 7 });
    expect(openCabinet(d, T0 + 5000, 99)).toBe(d);
    expect(openCabinet(emptyFinds(), T0, Number.NaN).baseTrips).toBe(0);
  });

  it('fills every shelf, then the cabinet is complete and later trips bring nothing', () => {
    const trips = Array.from({ length: 40 }, (_, i) => trip(i + 1, T0 + i * 60_000));
    const d = awardFinds(opened(), trips, 'seed', DAY);
    expect(d.found).toHaveLength(36);
    expect(new Set(d.found.map((f) => f.id)).size).toBe(36);
    expect(cabinetComplete(d)).toBe(true);
    expect(awardFinds(d, [...trips, trip(41, T0 + 99_999_999)], 'seed', DAY)).toBe(d);
  });

  it('shows waiting finds together once, and the complete moment once', () => {
    let d = awardFinds(opened(), [trip(1, T0 + 1), trip(2, T0 + 2)], 's', DAY);
    expect(pendingMoment(d)).toEqual({ finds: d.unseen, complete: false });
    d = markShown(d, d.unseen, false, '2026-12-01');
    expect(d.unseen).toEqual([]);
    expect(pendingMoment(d)).toEqual({ finds: [], complete: false });
    expect(markShown(d, [], false, '2026-12-01')).toBe(d);
    const all = awardFinds(d, Array.from({ length: 34 }, (_, i) => trip(i + 3, T0 + 100 + i)), 's', DAY);
    const m = pendingMoment(all);
    expect(m.finds).toHaveLength(34);
    expect(m.complete).toBe(true);
    const shown = markShown(all, m.finds, true, '2026-12-03');
    expect(shown.completeShownOn).toBe('2026-12-03');
    expect(pendingMoment(shown)).toEqual({ finds: [], complete: false });
  });
});

/* ------------------------------------------------------------------ store */

describe('finds: the saved cabinet (tc.finds.v1)', () => {
  it('loads defensively: unknown finds, duplicates and stray unseen ids are dropped', () => {
    const n = normalizeFinds({
      found: [
        { id: 'blue-marble', expeditionId: 'trip-a', at: 1, dateKey: '2026-12-01' },
        { id: 'blue-marble', expeditionId: 'trip-b', at: 2, dateKey: '2026-12-01' }, // the same find twice
        { id: 'thimble', expeditionId: 'trip-a', at: 3, dateKey: '2026-12-02' }, // the same trip twice
        { id: 'not-a-find', expeditionId: 'trip-c', at: 4 },
        { id: 'tiny-key', expeditionId: 'trip-d', at: 'soon' },
        { id: 'button', expeditionId: 'trip-e', at: 5, dateKey: 'yesterday' },
        null,
      ],
      unseen: ['blue-marble', 'thimble', 'blue-marble', 7],
      since: 'never',
      baseTrips: -3,
      completeShownOn: '2026-13-40',
      extra: true,
    });
    expect(n.found.map((f) => f.id)).toEqual(['blue-marble', 'button']);
    expect(n.found[1]!.dateKey).toBe('');
    expect(n.unseen).toEqual(['blue-marble']);
    expect(n).toMatchObject({ since: null, baseTrips: 0, completeShownOn: null });
    expect(normalizeFinds('garbage')).toEqual(emptyFinds());
    expect(normalizeFinds(undefined)).toEqual(emptyFinds());
  });

  it('is registered for backups (trial-load) and synced across tabs', () => {
    expect(knownStoreKeys()).toContain(FINDS_STORE_KEY);
    expect(persistSpecFor(FINDS_STORE_KEY)).toBe(FINDS_PERSIST);
    expect(syncedStoreKeys()).toContain(FINDS_STORE_KEY);
    const saved = { found: [{ id: 'conker', expeditionId: 'trip-x', at: 9, dateKey: '2026-12-01' }], unseen: [], since: 1, baseTrips: 2, completeShownOn: null };
    expect(trialLoad(FINDS_STORE_KEY, JSON.stringify({ state: saved, version: 1 }))).toEqual(saved);
    expect(() => trialLoad(FINDS_STORE_KEY, JSON.stringify({ state: saved, version: 2 }))).toThrow(TrialLoadError);
    expect(() => trialLoad(FINDS_STORE_KEY, '{nope')).toThrow(TrialLoadError);
    expect(FINDS_PERSIST.migrate({ found: 'x' }, 0)).toEqual(emptyFinds());
  });

  it('persists and reloads, and reset empties it', async () => {
    useFinds.getState().apply(() => awardFinds(opened(), [trip(1, T0 + 1)], 's', DAY));
    const raw = localStorage.getItem(FINDS_STORE_KEY);
    expect(raw).toContain('"expeditionId"');
    const before = pickFindsData(useFinds.getState());
    useFinds.setState(emptyFinds());
    localStorage.setItem(FINDS_STORE_KEY, raw!);
    await useFinds.persist.rehydrate();
    expect(pickFindsData(useFinds.getState())).toEqual(before);
    useFinds.getState().reset();
    expect(pickFindsData(useFinds.getState())).toEqual(emptyFinds());
  });
});

/* --------------------------------------------------------------- listener */

const told = (n: number, at: number | null, kind: 'trip' | 'dream' = 'trip'): Expedition => ({
  id: `${kind}-2026-12-0${n}-${n}`,
  kind,
  world: 'env-meadow',
  storyId: kind === 'trip' ? 'trip-meadow-kite' : 'dream-moon-swing',
  postcardId: null,
  keepsakeId: null,
  tripNumber: kind === 'trip' ? n : null,
  dateKey: `2026-12-0${n}`,
  packedAt: T0 - 86_400_000,
  departedAt: T0 - 86_000_000,
  departedDay: `2026-12-0${n}`,
  returnedAt: T0 - 3_600_000,
  toldAt: at,
});

describe('finds: the award listener', () => {
  let uninstall: (() => void) | null = null;
  let path = '/';
  const install = (sessionStart = T0) => {
    uninstall = installFinds({ now: () => T0 + 60_000, pathname: () => path, sessionStart });
    return uninstall;
  };

  beforeEach(() => {
    path = '/';
    useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
    useProgress.setState({ deckSeed: 'listener-seed' });
    useExpeditions.getState().reset();
    useFinds.getState().reset();
    useLittleSprouts.getState().endSession();
    localStorage.clear();
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
  });

  it('awards a find when a trip’s story is told (toldAt goes from null to a time), and nothing for a dream', () => {
    useExpeditions.setState({ ...emptyExpeditions(), stories: [told(1, null), told(2, null, 'dream')], tripsTaken: 1 });
    install();
    expect(useFinds.getState().found).toEqual([]); // waiting stories bring nothing yet
    expect(useFinds.getState().since).toBe(T0);
    useExpeditions.getState().apply((d) => tellStory(d, told(2, null, 'dream').id, T0 + 1000));
    expect(useFinds.getState().found).toEqual([]);
    useExpeditions.getState().apply((d) => tellStory(d, told(1, null).id, T0 + 2000));
    const found = useFinds.getState().found;
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ id: findOrder('listener-seed')[0], expeditionId: told(1, null).id, dateKey: '2026-12-01' });
    expect(useFinds.getState().unseen).toEqual([found[0]!.id]);
  });

  it('catches up a trip told in an earlier session, and a reload never awards twice', async () => {
    // The cabinet opened yesterday; a trip was told after that while the award wasn't running.
    useFinds.getState().apply(() => openCabinet(emptyFinds(), T0 - 86_400_000, 0));
    useExpeditions.setState({ ...emptyExpeditions(), history: [told(1, T0 - 3_600_000)], tripsTaken: 1 });
    install();
    expect(useFinds.getState().found).toHaveLength(1);
    const raw = localStorage.getItem(FINDS_STORE_KEY)!;
    uninstall!();
    // "Reload": memory wiped, storage kept, store rehydrated, listener installed again.
    useFinds.setState(emptyFinds());
    localStorage.setItem(FINDS_STORE_KEY, raw);
    await useFinds.persist.rehydrate();
    install();
    expect(useFinds.getState().found).toHaveLength(1);
    expect(localStorage.getItem(FINDS_STORE_KEY)).toBe(raw);
  });

  it('an older save: trips told before the cabinet existed bring nothing; one told this session does', () => {
    useExpeditions.setState({ ...emptyExpeditions(), history: [told(1, T0 - 5 * 86_400_000), told(2, T0 - 86_400_000)], stories: [told(3, null)], tripsTaken: 3 });
    install(T0); // this page opened at T0
    expect(useFinds.getState()).toMatchObject({ since: T0, baseTrips: 3, found: [] });
    useExpeditions.getState().apply((d) => tellStory(d, told(3, null).id, T0 + 5000));
    expect(useFinds.getState().found.map((f) => f.expeditionId)).toEqual([told(3, null).id]);
  });

  it('never writes in Little Sprouts (session or route)', () => {
    useExpeditions.setState({ ...emptyExpeditions(), history: [told(1, T0 + 10)], tripsTaken: 1 });
    useLittleSprouts.getState().startSession();
    install();
    expect(localStorage.getItem(FINDS_STORE_KEY)).toBeNull();
    useLittleSprouts.getState().endSession();
    uninstall!();
    path = '/little-sprouts/garden';
    install();
    expect(useFinds.getState().found).toEqual([]);
    expect(localStorage.getItem(FINDS_STORE_KEY)).toBeNull();
  });

  it('is installed once and stops listening after uninstall', () => {
    const off = install();
    expect(installFinds()).toBe(off);
    off();
    uninstall = null;
    useExpeditions.setState({ ...emptyExpeditions(), history: [told(1, T0 + 10)], tripsTaken: 1 });
    expect(useFinds.getState().found).toEqual([]);
  });
});
