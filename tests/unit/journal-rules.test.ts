/**
 * The Island journal's pure rules (flavor pass, journal track): where every address goes (old Garden links too),
 * which pages show (only pages with something in them; a fresh save shows Plants only), the tiles' plain lines, the
 * Firsts and their one "next" line, and what the Wardrobe and Places show (hidden until earned).
 */
import { describe, expect, it } from 'vitest';
import {
  FIRSTS,
  firstsDone,
  gardenRedirect,
  islandPath,
  JOURNAL_PAGE_IDS,
  journalMore,
  journalTiles,
  nextFirst,
  pageHasItems,
  pageLine,
  parseIslandPath,
  placeShows,
  wardrobeShows,
  type FirstsInput,
  type JournalCounts,
} from '@/features/garden/journal/pages';
import { CATALOG, onShelf } from '@/features/garden/catalog';
import { ALL_DECOR } from '@/features/garden/decorCatalog';

/** A brand-new garden: hatched today with its first habits, nothing else yet. */
const FRESH: JournalCounts = {
  plants: 3,
  finds: 0,
  keepsakes: 0,
  stories: 0,
  postcards: 0,
  flowers: 0,
  visitors: 0,
  snacks: 0,
  ways: 0,
  careMoments: 0,
  stage: 1,
  islets: 0,
  bondMilestones: 0,
  bondName: 'New friends',
  firsts: 1,
  firstsBeyondHatch: 0,
  notes: 0,
};

describe('addresses', () => {
  it('names every place on the Island screen', () => {
    expect(islandPath('journal')).toBe('/island');
    expect(islandPath('wardrobe')).toBe('/island/wardrobe');
    expect(islandPath('places')).toBe('/island/places');
    expect(islandPath('visitors')).toBe('/island/journal/visitors');
    expect(islandPath('memories')).toBe('/memories');
  });

  it('reads every Island address, forgiving a trailing slash and letter case', () => {
    expect(parseIslandPath('/island', true)).toEqual({ tab: 'journal', page: null });
    expect(parseIslandPath('/island/', true)).toEqual({ tab: 'journal', page: null });
    expect(parseIslandPath('/island/places', true)).toEqual({ tab: 'places' });
    expect(parseIslandPath('/island/wardrobe', true)).toEqual({ tab: 'wardrobe' });
    expect(parseIslandPath('/Island/Journal/Finds/', true)).toEqual({ tab: 'journal', page: 'finds' });
    for (const id of JOURNAL_PAGE_IDS.filter((p) => p !== 'memories')) expect(parseIslandPath(`/island/journal/${id}`, true)).toEqual({ tab: 'journal', page: id });
  });

  it('sends anything else to the landing, and Memories to its own screen', () => {
    expect(parseIslandPath('/island/journal', true)).toEqual({ redirect: '/island' });
    expect(parseIslandPath('/island/journal/nope', true)).toEqual({ redirect: '/island' });
    expect(parseIslandPath('/island/shop', true)).toEqual({ redirect: '/island' });
    expect(parseIslandPath('/island/places/more', true)).toEqual({ redirect: '/island' });
    expect(parseIslandPath('/island/journal/memories', true)).toEqual({ redirect: '/memories' });
  });

  it('keeps the wardrobe’s address on the journal until the wardrobe is shown', () => {
    expect(parseIslandPath('/island/wardrobe', false)).toEqual({ redirect: '/island' });
    expect(parseIslandPath('/island/places', false)).toEqual({ tab: 'places' });
  });

  it('sends old Garden links to the right place', () => {
    expect(gardenRedirect('', true)).toBe('/island/wardrobe');
    expect(gardenRedirect('', false)).toBe('/island');
    expect(gardenRedirect('?tab=shop', true)).toBe('/island/wardrobe');
    expect(gardenRedirect('?tab=keepsakes', true)).toBe('/island');
    expect(gardenRedirect('?tab=keepsakes', false)).toBe('/island');
    expect(gardenRedirect('?tab=places', true)).toBe('/island/places');
    expect(gardenRedirect('?tab=places', false)).toBe('/island/places');
    expect(gardenRedirect('?tab=evolutions', true)).toBe('/island/journal/forms');
    expect(gardenRedirect('?tab=evolutions&x=1', false)).toBe('/island/journal/forms');
    // an unknown tab was the Wardrobe (the Garden's default)
    expect(gardenRedirect('?tab=whatever', true)).toBe('/island/wardrobe');
  });
});

describe('which journal pages show', () => {
  it('a fresh save shows Plants only, with the line about more pages', () => {
    expect(journalTiles(FRESH).map((t) => t.id)).toEqual(['plants']);
    expect(journalTiles(FRESH)[0]).toEqual({ id: 'plants', title: 'Plants', line: '3 plants' });
    expect(journalMore('Mallow')).toBe('More pages appear as you and Mallow spend days together.');
    expect(journalMore('Mochi')).toBe('More pages appear as you and Mochi spend days together.');
  });

  it('a fresh save with a note in the jar shows Memories too', () => {
    expect(journalTiles({ ...FRESH, notes: 1 }).map((t) => t.id)).toEqual(['plants', 'memories']);
  });

  it('shows nothing at all for a garden with nothing in it (the landing then shows only its line)', () => {
    expect(journalTiles({ ...FRESH, plants: 0 })).toEqual([]);
  });

  it('a page with nothing in it is hidden; one thing shows it', () => {
    const one: Partial<Record<(typeof JOURNAL_PAGE_IDS)[number], Partial<JournalCounts>>> = {
      finds: { finds: 1 },
      keepsakes: { stories: 1 },
      postcards: { postcards: 1 },
      flowers: { flowers: 1 },
      visitors: { visitors: 1 },
      snacks: { snacks: 1 },
      play: { ways: 1 },
      forms: { stage: 2 },
      friendship: { bondMilestones: 1, bondName: 'Good friends' },
      firsts: { firsts: 2, firstsBeyondHatch: 1 },
      memories: { notes: 1 },
    };
    for (const [id, more] of Object.entries(one) as [(typeof JOURNAL_PAGE_IDS)[number], Partial<JournalCounts>][]) {
      expect(pageHasItems(id, FRESH), id).toBe(false);
      expect(pageHasItems(id, { ...FRESH, ...more }), id).toBe(true);
    }
    expect(pageHasItems('keepsakes', { ...FRESH, keepsakes: 1 })).toBe(true);
    expect(pageHasItems('forms', { ...FRESH, islets: 1 })).toBe(true);
  });

  it('Ways to play also shows after the first care, so its buttons stand in for every gesture', () => {
    expect(pageHasItems('play', { ...FRESH, careMoments: 1 })).toBe(true);
    expect(pageLine('play', { ...FRESH, careMoments: 1 })).toBe('Ways to try');
    expect(pageLine('play', { ...FRESH, ways: 4 })).toBe('4 found');
  });

  it('everyone has the hatch, so Firsts waits for a first of your own', () => {
    expect(pageHasItems('firsts', { ...FRESH, firsts: 1, firstsBeyondHatch: 0 })).toBe(false);
  });

  it('every tile says what is kept in one plain line: no totals, percentages or "complete"', () => {
    const all: JournalCounts = {
      plants: 12,
      finds: 36,
      keepsakes: 18,
      stories: 140,
      postcards: 54,
      flowers: 16,
      visitors: 7,
      snacks: 24,
      ways: 9,
      careMoments: 400,
      stage: 5,
      islets: 6,
      bondMilestones: 5,
      bondName: 'Best friends',
      firsts: 11,
      firstsBeyondHatch: 10,
      notes: 1,
    };
    const tiles = journalTiles(all);
    expect(tiles.map((t) => t.id)).toEqual([...JOURNAL_PAGE_IDS]);
    for (const t of tiles) {
      expect(t.line).not.toMatch(/\bof\b|%|complete|collect|\/|missed|left/i);
      expect(t.line.length).toBeLessThanOrEqual(28);
    }
    expect(Object.fromEntries(tiles.map((t) => [t.id, t.line]))).toEqual({
      plants: '12 plants',
      finds: '36 finds',
      keepsakes: '18 keepsakes, 140 stories',
      postcards: '54 postcards',
      flowers: '16 flowers',
      visitors: '7 visitors',
      snacks: '24 tried',
      play: '9 found',
      forms: '6 forms, 6 islets',
      friendship: 'Best friends',
      firsts: '11 firsts',
      memories: '1 note',
    });
    expect(pageLine('keepsakes', { ...all, keepsakes: 0, stories: 1 })).toBe('1 story');
    expect(pageLine('forms', { ...all, stage: 2, islets: 0 })).toBe('3 forms');
  });
});

describe('Firsts', () => {
  const none: FirstsInput = { hatched: false, steps: 0, stage: 0, postcards: 0, careMoments: 0, level: 0 };
  it('lists only the firsts done, and the next one as a plain instruction', () => {
    expect(firstsDone(none)).toEqual([]);
    const fresh = { ...none, hatched: true, stage: 1 };
    expect(firstsDone(fresh).map((f) => f.id)).toEqual(['hatch']);
    expect(nextFirst(fresh)?.how).toBe('Do one tiny step.');
    const later = { hatched: true, steps: 12, stage: 3, postcards: 2, careMoments: 11, level: 4 };
    expect(firstsDone(later).map((f) => f.id)).toEqual(['hatch', 'first', 'post', 'budling', 'care', 'ten', 'blossom']);
    expect(nextFirst(later)?.id).toBe('lvl5');
  });
  it('says nothing more once every first is done', () => {
    expect(nextFirst({ hatched: true, steps: 50, stage: 5, postcards: 1, careMoments: 10, level: 5 })).toBeNull();
    expect(firstsDone({ hatched: true, steps: 50, stage: 5, postcards: 1, careMoments: 10, level: 5 })).toHaveLength(FIRSTS.length);
  });
  it('keeps every line literal, with no pressure words', () => {
    for (const f of FIRSTS) expect(`${f.title} ${f.body} ${f.how}`).not.toMatch(/streak|don’t|don't|only|left|hurry|missed/i);
  });
});

describe('hidden until earned', () => {
  const hat = (id: string) => CATALOG.find((i) => i.id === id)!;
  const shelfOf = (id: string, season: 'winter' | 'spring' | 'summer' | 'autumn') => {
    const h = hat(id);
    return { id: h.id, price: h.price, minStage: h.minStage, inSeason: onShelf(h, season) };
  };

  it('the Wardrobe shows what you own and what you can get now, nothing else', () => {
    const ctx = { owned: [] as string[], stage: 2, budget: 40 };
    expect(wardrobeShows(shelfOf('hat-flower-crown', 'winter'), ctx)).toBe(true); // 20
    expect(wardrobeShows(shelfOf('hat-party', 'winter'), ctx)).toBe(true); // 40: just enough
    expect(wardrobeShows(shelfOf('hat-straw', 'winter'), ctx)).toBe(false); // 50: not yet
    expect(wardrobeShows(shelfOf('hat-crown', 'winter'), { ...ctx, budget: 999 })).toBe(false); // waits for Blossom
    expect(wardrobeShows(shelfOf('hat-crown', 'winter'), { ...ctx, budget: 999, stage: 3 })).toBe(true);
    expect(wardrobeShows(shelfOf('hat-bobble', 'winter'), ctx)).toBe(false); // 45 > 40
    expect(wardrobeShows(shelfOf('hat-earmuffs', 'winter'), ctx)).toBe(true); // 40, in its season
    expect(wardrobeShows(shelfOf('hat-earmuffs', 'summer'), ctx)).toBe(false); // resting out of season
    // what you own always shows: out of season, before its form, whatever your Dewdrops
    expect(wardrobeShows(shelfOf('hat-earmuffs', 'summer'), { ...ctx, owned: ['hat-earmuffs'], budget: 0 })).toBe(true);
    expect(wardrobeShows(shelfOf('hat-wizard', 'winter'), { ...ctx, owned: ['hat-wizard'], budget: 0, stage: 1 })).toBe(true);
  });

  it('island pieces: defaults always, a frame once its set is done, form gates and Dewdrops like the hats', () => {
    const piece = (id: string) => {
      const d = ALL_DECOR.find((i) => i.id === id)!;
      return { id: d.id, price: d.price, minStage: d.minStage, isDefault: d.isDefault, set: d.set };
    };
    const ctx = { owned: [] as string[], stage: 3, budget: 100, framesOffered: new Set<string>() };
    expect(wardrobeShows(piece('bench-classic'), { ...ctx, budget: 0 })).toBe(true);
    expect(wardrobeShows(piece('bench-log'), ctx)).toBe(true); // 80
    expect(wardrobeShows(piece('bench-painted'), ctx)).toBe(false); // 130
    expect(wardrobeShows(piece('lantern-star'), { ...ctx, budget: 999 })).toBe(false); // Starbloom
    expect(wardrobeShows(piece('frame-meadow'), { ...ctx, budget: 999 })).toBe(false); // set not finished
    expect(wardrobeShows(piece('frame-meadow'), { ...ctx, framesOffered: new Set(['frame-meadow']) })).toBe(true);
    expect(wardrobeShows(piece('bench-painted'), { ...ctx, owned: ['bench-painted'] })).toBe(true);
  });

  it('Places keep their rules, without padlocked worlds or prices before Dewdrops are shown', () => {
    const place = (id: string) => {
      const p = hat(id);
      return { id: p.id, price: p.price, minStage: p.minStage };
    };
    const ctx = { owned: ['env-meadow'], stage: 2, wardrobeOpen: true };
    expect(placeShows(place('env-meadow'), ctx)).toBe(true);
    expect(placeShows(place('env-woodland'), ctx)).toBe(true); // priced, shown with its price (even when unaffordable)
    expect(placeShows(place('env-blossom'), ctx)).toBe(false); // opens with Blossom
    expect(placeShows(place('env-blossom'), { ...ctx, stage: 3 })).toBe(true);
    expect(placeShows(place('env-woodland'), { ...ctx, wardrobeOpen: false })).toBe(false);
    expect(placeShows(place('env-moonlight'), { ...ctx, owned: ['env-moonlight'], wardrobeOpen: false })).toBe(true);
  });
});
