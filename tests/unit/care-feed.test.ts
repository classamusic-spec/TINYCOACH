/**
 * Care batch: Feed. The care rules and cooldown; the pet store v3 migration; today's snacks (fixed per person and day,
 * the season's special once a week, never out of season); the hidden favorites (fixed, found once, nothing disliked);
 * the bond counting snacks; the Snack book store (`tc.snacks.v1`: shape checks, registry, cross-tab, never shrinks);
 * the copy (literal, no guilt, odds or urgency).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyCare, CARE, CARE_ACTIONS, careAvailable } from '@/game/rules/care';
import {
  BLOCK_DAYS,
  dayNumber,
  emptySnackBook,
  EVERYDAY_SNACKS,
  FAVORITE_COUNT,
  favoriteSnacks,
  isFavoriteSnack,
  isSnackId,
  mallowsChoice,
  recordSnack,
  seasonalSnack,
  snackById,
  snackPool,
  SNACK_IDS,
  SNACKS,
  todaysSnacks,
  TRAY_SIZE,
} from '@/game/rules/snacks';
import { CARE_CLIP_MS, careLabel, emptyBond, emptyCounts, FAVORITE_LINES, fillBondCopy, mergeBond, recordCare, BOND_MILESTONES } from '@/game/rules/bond';
import { SEASONS, type Season } from '@/game/world/seasons';
import { CARE_LINES, careLine } from '@/features/home/petLines';
import { allCareCopy, FAVORITE_FOUND_LINE, SNACK_LINES } from '@/features/home/lines/care';
import { SNACK_STICKERS } from '@/design-system/stickers/snacks';
import { migratePet, normalizePet, PET_PERSIST, usePet } from '@/stores/petStore';
import { mergeSnackBooks, normalizeSnackBook, SNACKS_PERSIST, SNACKS_STORE_KEY, useSnackBook } from '@/stores/snackStore';
import { knownStoreKeys, persistSpecFor, trialLoad, TrialLoadError } from '@/stores/persistRegistry';
import { syncedStoreKeys } from '@/stores/crossTab';
import { addDays } from '@/utils/time';

const MIN = 60_000;
const T0 = Date.parse('2026-12-03T10:00:00Z');

/* ------------------------------------------------------------------ the care rule */

describe('feed: the care rule', () => {
  it('is a kind of care with a label, a verb, joy 1 and a two-hour cooldown between the others', () => {
    expect(CARE.feed).toMatchObject({ id: 'feed', label: 'Feed', verb: 'Feeding', joy: 1, cooldownMinutes: 120, noun: 'Snacks' });
    expect(CARE.feed.cooldownMinutes).toBeGreaterThan(CARE.water.cooldownMinutes);
    expect(CARE.feed.cooldownMinutes).toBeLessThan(CARE.tuck.cooldownMinutes);
    // last in the tie-break order: older saves' favorite care resolves as before
    expect(CARE_ACTIONS.at(-1)).toBe('feed');
    expect(CARE_ACTIONS.slice(0, 5)).toEqual(['water', 'sunlight', 'play', 'tuck', 'pat']);
  });

  it('grows joy once per cooldown, and a snack inside it still never lowers joy', () => {
    const first = applyCare(3, T0, undefined, 'feed', T0);
    expect(first).toEqual({ joy: 4, rewarded: true });
    const soon = applyCare(first.joy, T0, T0, 'feed', T0 + 119 * MIN);
    expect(soon.rewarded).toBe(false);
    expect(soon.joy).toBeGreaterThanOrEqual(2);
    expect(soon.joy).toBeLessThanOrEqual(first.joy);
    expect(careAvailable(T0, 'feed', T0 + 119 * MIN)).toBe(false);
    expect(careAvailable(T0, 'feed', T0 + 120 * MIN)).toBe(true);
    expect(applyCare(first.joy, T0, T0, 'feed', T0 + 120 * MIN).rewarded).toBe(true);
  });

  it('records the last snack that grew joy in the pet store, and a repeat inside the cooldown keeps it', () => {
    usePet.getState().reset();
    usePet.setState({ joy: 3, joyUpdatedAt: T0 });
    expect(usePet.getState().care('feed', T0).rewarded).toBe(true);
    expect(usePet.getState().lastCare.feed).toBe(T0);
    expect(usePet.getState().care('feed', T0 + 30 * MIN).rewarded).toBe(false);
    expect(usePet.getState().lastCare.feed).toBe(T0);
    expect(usePet.getState().careCount).toBe(2);
    expect(usePet.getState().asleep).toBe(false);
  });
});

/* ------------------------------------------------------------------ pet store v3 */

describe('pet store v3', () => {
  const v1 = { joy: 3, joyUpdatedAt: 1, lastCare: { water: 5 }, careCount: 4, asleep: false, wokeAt: 0, owned: ['env-meadow', 'decor-lanterns'], equippedHat: null, environment: 'env-meadow', decor: ['decor-lanterns'] };

  it('bumps the version; older saves load with nothing lost (decor still moves from v1)', () => {
    // (b11: v4 adds the Supporter pack's look, night look and room, defaults = the old look; nothing else moves)
    expect(PET_PERSIST.version).toBe(4);
    const fromV1 = PET_PERSIST.migrate(v1, 1);
    expect(fromV1.lastCare).toEqual({ water: 5 });
    expect(fromV1.decor).toEqual([]);
    expect(fromV1.owned).toEqual(v1.owned);
    const v2 = { ...v1, decor: ['bench-swing'], lastCare: { water: 5, tuck: 9 } };
    const fromV2 = migratePet(v2, 2);
    expect(fromV2).toEqual(normalizePet(v2));
    expect(fromV2.lastCare).toEqual({ water: 5, tuck: 9 });
    expect(fromV2.lastCare.feed).toBeUndefined();
  });

  it('keeps a saved snack time, drops kinds of care it does not know, and is stable', () => {
    const v3 = { ...v1, decor: [], lastCare: { feed: 1234, water: 5, munch: 7, play: 'soon' } };
    const s = normalizePet(v3);
    expect(s.lastCare).toEqual({ feed: 1234, water: 5 });
    expect(normalizePet(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(trialLoad('tc.pet.v1', JSON.stringify({ state: v3, version: 3 }))).toMatchObject({ lastCare: { feed: 1234, water: 5 } });
    expect(() => trialLoad('tc.pet.v1', JSON.stringify({ state: v3, version: 5 }))).toThrow(TrialLoadError);
  });
});

/* ------------------------------------------------------------------ the snacks */

describe('snacks: the pool', () => {
  it('has 24 snacks (20 everyday, one special per season), each with a name, words, art and a 3D look', () => {
    expect(SNACKS.length).toBe(24);
    expect(new Set(SNACK_IDS).size).toBe(24);
    expect(EVERYDAY_SNACKS.length).toBe(20);
    for (const season of SEASONS) expect(SNACKS.filter((s) => s.season === season).length, season).toBe(1);
    expect(seasonalSnack('spring').id).toBe('strawberry');
    expect(seasonalSnack('summer').id).toBe('melon-slice');
    expect(seasonalSnack('autumn').id).toBe('acorn-cookie');
    expect(seasonalSnack('winter').id).toBe('warm-cocoa');
    for (const s of SNACKS) {
      expect(snackById(s.id)).toBe(s);
      expect(isSnackId(s.id)).toBe(true);
      expect(s.name.length, s.id).toBeGreaterThan(2);
      expect(s.name.length, s.id).toBeLessThanOrEqual(14);
      expect(s.give.length, s.id).toBeGreaterThan(2);
      expect(SNACK_LINES[s.id], s.id).toBeTruthy();
      expect(SNACK_STICKERS[s.id], s.id).toBeTypeOf('function');
      expect(s.look.main).toMatch(/^#[0-9a-f]{6}$/i);
    }
    expect(isSnackId('cake')).toBe(false);
  });
});

describe('snacks: today’s tray', () => {
  const days = (start: string, n: number) => Array.from({ length: n }, (_, i) => addDays(start, i));

  it('is fixed for a person and a day, three different snacks, and differs between people and days', () => {
    const a = todaysSnacks('seed-a', '2026-12-03', 'winter');
    expect(a).toHaveLength(TRAY_SIZE);
    expect(new Set(a).size).toBe(3);
    expect(todaysSnacks('seed-a', '2026-12-03', 'winter')).toEqual(a);
    const otherPeople = ['seed-b', 'seed-c', 'seed-d', 'seed-e'].map((s) => todaysSnacks(s, '2026-12-03', 'winter').join());
    expect(otherPeople.some((t) => t !== a.join())).toBe(true);
    const otherDays = days('2026-12-04', 6).map((d) => todaysSnacks('seed-a', d, 'winter').join());
    expect(otherDays.every((t) => t !== a.join())).toBe(true);
  });

  it('shows every snack of the season exactly once in each block of 7 days, the special included', () => {
    for (const season of SEASONS) {
      const pool = snackPool(season).map((s) => s.id);
      expect(pool.length).toBe(BLOCK_DAYS * TRAY_SIZE);
      // a block starts where the day number is a multiple of 7
      let start = '2026-03-02';
      while (dayNumber(start) % BLOCK_DAYS !== 0) start = addDays(start, 1);
      for (const seed of ['seed-a', 'care-e2e', '']) {
        const shown = days(start, BLOCK_DAYS).flatMap((d) => todaysSnacks(seed, d, season));
        expect([...shown].sort(), `${season} ${seed}`).toEqual([...pool].sort());
      }
    }
  });

  it('never shows a season’s special out of its season', () => {
    const specials = new Set(SEASONS.map((s) => seasonalSnack(s).id));
    for (const season of SEASONS) {
      for (const d of days('2026-01-01', 60)) {
        for (const id of todaysSnacks('seed-a', d, season)) {
          if (specials.has(id)) expect(id).toBe(seasonalSnack(season).id);
        }
      }
    }
  });

  it('reads the season from the calendar (the tray asks world/seasons.ts)', async () => {
    const { seasonFor } = await import('@/game/world/seasons');
    const special = (day: string, tz: string): string => seasonalSnack(seasonFor(day, tz) as Season).id;
    expect(special('2026-04-10', 'Europe/London')).toBe('strawberry');
    expect(special('2026-07-10', 'Europe/London')).toBe('melon-slice');
    expect(special('2026-10-10', 'Europe/London')).toBe('acorn-cookie');
    expect(special('2026-12-10', 'Europe/London')).toBe('warm-cocoa');
    expect(special('2026-12-10', 'Australia/Sydney')).toBe('melon-slice');
  });
});

describe('snacks: hidden tastes', () => {
  it('gives each companion three everyday favorites, fixed by the seed, and likes everything else', () => {
    const fav = favoriteSnacks('seed-a');
    expect(fav).toHaveLength(FAVORITE_COUNT);
    expect(new Set(fav).size).toBe(3);
    expect(favoriteSnacks('seed-a')).toEqual(fav);
    for (const id of fav) expect(snackById(id)?.season).toBeNull();
    const others = ['seed-b', 'seed-c', 'seed-d'].map((s) => favoriteSnacks(s).join());
    expect(others.some((o) => o !== fav.join())).toBe(true);
    expect(SNACK_IDS.filter((id) => isFavoriteSnack('seed-a', id))).toHaveLength(3);
  });

  it('finds a favorite the first time it is eaten, and only once; any snack is tried once with its first day', () => {
    const fav = favoriteSnacks('seed-a')[0]!;
    const other = SNACK_IDS.find((id) => !isFavoriteSnack('seed-a', id))!;
    let step = recordSnack(emptySnackBook(), fav, '2026-12-03', true);
    expect(step).toMatchObject({ firstTry: true, foundFavorite: true });
    const again = recordSnack(step.book, fav, '2026-12-04', true);
    expect(again).toMatchObject({ firstTry: false, foundFavorite: false });
    expect(again.book).toBe(step.book);
    step = recordSnack(step.book, other, '2026-12-04', false);
    expect(step).toMatchObject({ firstTry: true, foundFavorite: false });
    expect(step.book.tried).toEqual([
      { id: fav, day: '2026-12-03' },
      { id: other, day: '2026-12-04' },
    ]);
    expect(step.book.favorites).toEqual([{ id: fav, day: '2026-12-03' }]);
  });

  it('Mallow’s choice is a favorite on today’s tray, else one not tried yet, else the first', () => {
    const seed = 'care-e2e-2';
    const today = todaysSnacks(seed, '2026-12-03', 'winter');
    const fav = today.find((id) => isFavoriteSnack(seed, id));
    expect(fav).toBeDefined();
    expect(mallowsChoice(today, seed, { tried: [] })).toBe(fav);
    const noFav = todaysSnacks(seed, '2026-12-04', 'winter');
    expect(noFav.some((id) => isFavoriteSnack(seed, id))).toBe(false);
    expect(mallowsChoice(noFav, seed, { tried: [{ id: noFav[0]!, day: '2026-12-01' }] })).toBe(noFav[1]);
    expect(mallowsChoice(noFav, seed, { tried: noFav.map((id) => ({ id, day: '2026-12-01' })) })).toBe(noFav[0]);
  });
});

/* ------------------------------------------------------------------ the bond */

describe('bond: snacks count', () => {
  it('counts a snack, paces its point by the feed cooldown, and can make snacks the favorite care', () => {
    expect(emptyCounts()).toMatchObject({ feed: 0 });
    let s = emptyBond();
    let step = recordCare(s, 'feed', true, T0);
    expect(step.gained).toBe(1);
    s = step.next;
    step = recordCare(s, 'feed', true, T0 + 60 * MIN);
    expect(step.gained).toBe(0);
    s = step.next;
    step = recordCare(s, 'feed', true, T0 + 121 * MIN);
    expect(step.gained).toBe(1);
    expect(step.next.counts.feed).toBe(3);
    expect(step.next.favorite).toBe('feed');
    expect(careLabel('feed')).toBe('Snacks');
    expect(fillBondCopy(BOND_MILESTONES[0]!.body, 'Mallow', 'feed')).toContain('snacks');
    expect(FAVORITE_LINES.feed.length).toBeGreaterThanOrEqual(2);
  });

  it('waits for the whole little meal before a heart hug (the toss, the 3.2 s eat clip and its line)', () => {
    expect(CARE_CLIP_MS.feed).toBeGreaterThanOrEqual(3200 + 2000);
  });

  it('merges another tab’s copy without losing snacks, and older saves gain a snack count of 0', () => {
    const older = { points: 4, counts: { water: 3, sunlight: 1, play: 0, tuck: 0, pat: 0 }, lastAt: { water: 1 }, milestones: [], tricks: [], favorite: 'water' };
    const loaded = mergeBond(emptyBond(), older);
    expect(loaded.counts).toEqual({ water: 3, sunlight: 1, play: 0, tuck: 0, pat: 0, feed: 0 });
    expect(loaded.favorite).toBe('water');
    const mine = recordCare(loaded, 'feed', true, T0).next;
    const merged = mergeBond(mine, older);
    expect(merged.counts.feed).toBe(1);
    expect(merged.points).toBe(5);
  });
});

/* ------------------------------------------------------------------ the Snack book store */

describe('the Snack book store (tc.snacks.v1)', () => {
  beforeEach(() => {
    localStorage.clear();
    useSnackBook.getState().reset();
  });
  afterEach(() => useSnackBook.getState().reset());

  it('records tries and favorites, saves them, and only ever grows', () => {
    const first = useSnackBook.getState().record('berry', '2026-12-03', true);
    expect(first).toMatchObject({ firstTry: true, foundFavorite: true });
    useSnackBook.getState().record('dew-drops', '2026-12-03', false);
    useSnackBook.getState().record('berry', '2026-12-05', true);
    const s = useSnackBook.getState();
    expect(s.tried.map((e) => e.id)).toEqual(['berry', 'dew-drops']);
    expect(s.favorites).toEqual([{ id: 'berry', day: '2026-12-03' }]);
    expect(JSON.parse(localStorage.getItem(SNACKS_STORE_KEY)!).state.tried).toHaveLength(2);
  });

  it('turns any saved book into a well-formed one (known snacks, real days, each once; a favorite was tried)', () => {
    const raw = {
      tried: [
        { id: 'berry', day: '2026-12-03' },
        { id: 'berry', day: '2026-12-04' },
        { id: 'cake', day: '2026-12-03' },
        { id: 'mint-leaf', day: 'yesterday' },
        'dew-drops',
        { id: 'oat-cookie', day: '2026-02-30' },
      ],
      favorites: [{ id: 'pea-pod', day: '2026-12-02' }, { id: 'nope', day: '2026-12-02' }],
      extra: 1,
    };
    const book = normalizeSnackBook(raw);
    expect(book).toEqual({
      tried: [
        { id: 'berry', day: '2026-12-03' },
        { id: 'pea-pod', day: '2026-12-02' },
      ],
      favorites: [{ id: 'pea-pod', day: '2026-12-02' }],
    });
    expect(normalizeSnackBook(JSON.parse(JSON.stringify(book)))).toEqual(book);
    expect(normalizeSnackBook(null)).toEqual(emptySnackBook());
  });

  it('merges another tab’s book as a union (the earliest day wins), never shrinking', () => {
    const a = { tried: [{ id: 'berry' as const, day: '2026-12-04' }], favorites: [] };
    const b = { tried: [{ id: 'berry' as const, day: '2026-12-02' }, { id: 'pea-pod' as const, day: '2026-12-03' }], favorites: [{ id: 'pea-pod' as const, day: '2026-12-03' }] };
    const m = mergeSnackBooks(a, b);
    expect(m.tried).toEqual([
      { id: 'berry', day: '2026-12-02' },
      { id: 'pea-pod', day: '2026-12-03' },
    ]);
    expect(m.favorites).toEqual(b.favorites);
    expect(mergeSnackBooks(m, emptySnackBook())).toEqual(m);
  });

  it('is a registered, cross-tab, trial-loadable store', () => {
    expect(knownStoreKeys()).toContain(SNACKS_STORE_KEY);
    expect(persistSpecFor(SNACKS_STORE_KEY)).toBe(SNACKS_PERSIST);
    expect(syncedStoreKeys()).toContain(SNACKS_STORE_KEY);
    const saved = { tried: [{ id: 'berry', day: '2026-12-03' }], favorites: [] };
    expect(trialLoad(SNACKS_STORE_KEY, JSON.stringify({ state: saved, version: 1 }))).toEqual(saved);
    expect(() => trialLoad(SNACKS_STORE_KEY, JSON.stringify({ state: saved, version: 2 }))).toThrow(TrialLoadError);
  });

  it('starts over with the demo (a new seed means new tastes)', async () => {
    useSnackBook.getState().record('berry', '2026-12-03', true);
    const { seedDemo } = await import('@/game/services/demo');
    seedDemo();
    expect(useSnackBook.getState().tried).toEqual([]);
    expect(useSnackBook.getState().favorites).toEqual([]);
  });
});

/* ------------------------------------------------------------------ the words */

describe('feed: the words', () => {
  it('has a line for any snack and the exact discovery line', () => {
    expect(CARE_LINES.feed.length).toBeGreaterThanOrEqual(4);
    expect(CARE_LINES.feed).toContain(careLine('feed'));
    expect(FAVORITE_FOUND_LINE).toBe('This is one of my favorites!');
  });

  it('never talks about loss, dislike, odds, rarity, hurry or guilt, and the tray’s buttons say what they do', () => {
    const NEVER = /\b(miss(ed|ing)?|lost|los(e|es|ing)|rare|rarity|odds|chance|luck(y)?|limited|hurry|expire[sd]?|only today|sad|sorry|streak|hungry|starv\w*|dislike[sd]?|yuck|gross|bad|\?\?\?|collect them all)\b/i;
    const lines = allCareCopy('Mallow');
    expect(lines.filter((l) => NEVER.test(l))).toEqual([]);
    for (const l of lines) expect(l, l).not.toMatch(/['"]/);
    const copy = allCareCopy('Mallow');
    expect(copy).toContain('Give Mallow dew drops');
    expect(copy).toContain('Let Mallow choose a snack');
    expect(copy).toContain('Close snacks');
  });
});
