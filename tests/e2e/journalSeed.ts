/**
 * Saves for the journal specs (flavor pass, journal track), on the islands specs' clock (Thu 3 Dec 2026, 10:00 UTC;
 * the specs pin the time zone to UTC). Every save unlocks everything with no introductions (`tc.disclosure.v1`, the
 * shared test override) and has the once-ever moments, the week card and this season's arrival already behind it.
 */
import { addDays, daysEnding, NOW, seedEntries, TODAY } from './islands-seed';

export { NOW, TODAY };

/** The shared test override: everything shown, no introductions (shell honours it). */
export const DISCLOSURE_ALL = JSON.stringify({ state: { all: true }, version: 1 });

const env = (state: unknown, version = 1) => JSON.stringify({ state, version });
const SEASONS = env({ island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: ['2026-12'], fullMoons: [], trees: [] });
const VISITOR_IDS = ['frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug', 'snail'];

const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration' };
const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning' };
const WALK = { id: 'h-walk', title: 'Short walk', emoji: '🚶', category: 'movement' };

/**
 * A brand-new garden: onboarded and hatched today, three first habits, nothing done, no care yet, no notes. The
 * journal shows Plants only.
 */
export function freshGarden(): Record<string, string> {
  const e = seedEntries({ days: 1, lastDay: TODAY, stage: 1, env: 'env-meadow', habits: [{ ...WATER, done: 0 }, { ...READ, done: 0 }, { ...WALK, done: 0 }] });
  const at = `${TODAY}T09:00:00.000Z`;
  e['tc.profile.v1'] = env(
    { onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: [], wantsLittleSprouts: false, tutorialDone: true, createdAt: at, consents: [], lastActiveDay: TODAY, welcomedOn: null, gentleUntil: null, pressedFlowers: [] },
    2,
  );
  e['tc.progress.v1'] = env(
    {
      hatched: true,
      stage: 1,
      xpTotal: 5,
      dew: 1,
      awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: TODAY, at } },
      claimedLevel: 0,
      pendingEvolution: null,
      evolutionHistory: [{ stage: 1, at, xp: 0 }],
      sunbeam: {},
      postcards: [],
      history: [],
      deckSeed: 'journal-e2e',
      showedUpDays: [TODAY],
    },
    3,
  );
  e['tc.pet.v1'] = env({ joy: 3, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 0, asleep: false, wokeAt: 0, owned: ['env-meadow'], equippedHat: null, environment: 'env-meadow', decor: [] }, 3);
  e['tc.seasons.v1'] = SEASONS;
  e['tc.disclosure.v1'] = DISCLOSURE_ALL;
  return e;
}

/** A garden with something on every journal page (a Prism Guardian on day 70, an islet, a rooted habit…). */
export function fullGarden(o: { dew?: number } = {}): Record<string, string> {
  const e = seedEntries({ days: 70, stage: 5, env: 'env-meadow', habits: [{ ...WATER, done: 30 }, { ...READ, done: 9 }, { ...WALK, done: 4 }] });
  const yesterday = addDays(TODAY, -1);
  const showed = daysEnding(70, yesterday);
  const at = (day: string) => `${day}T12:00:00.000Z`;
  const t = (day: string) => Date.parse(at(day));
  const meadow = ['pc-acorn', 'pc-snail', 'pc-clover', 'pc-mushroom', 'pc-leaf', 'pc-bee', 'pc-ladybug', 'pc-meadow-butterfly', 'pc-meadow-strawberry', 'pc-meadow-sunflower'];
  const cards = [...meadow, 'pc-pebble', 'pc-shell'];
  e['tc.profile.v1'] = env(
    {
      onboarded: true,
      demo: false,
      displayName: 'Sam',
      petName: 'Mallow',
      goals: [],
      wantsLittleSprouts: false,
      tutorialDone: true,
      createdAt: at(showed[0]!),
      consents: [],
      lastActiveDay: yesterday,
      welcomedOn: null,
      gentleUntil: null,
      pressedFlowers: [
        { id: 'forget-me-not', day: addDays(TODAY, -40) },
        { id: 'daisy', day: addDays(TODAY, -12) },
      ],
    },
    2,
  );
  e['tc.progress.v1'] = env(
    {
      hatched: true,
      stage: 5,
      xpTotal: 1800,
      dew: o.dew ?? 120,
      awards: {},
      claimedLevel: 10,
      pendingEvolution: null,
      evolutionHistory: [1, 2, 3, 4, 5].map((s, i) => ({ stage: s, at: at(showed[[0, 1, 6, 19, 44][i]!]!), xp: i * 200 })),
      sunbeam: {},
      postcards: cards.map((id, i) => ({ id, at: at(showed[3 + i * 4]!), dateKey: showed[3 + i * 4]! })),
      history: [],
      deckSeed: 'journal-e2e',
      showedUpDays: showed,
    },
    3,
  );
  e['tc.pet.v1'] = env(
    { joy: 4, joyUpdatedAt: NOW.getTime(), lastCare: {}, careCount: 30, asleep: false, wokeAt: 0, owned: ['env-meadow', 'hat-bow', 'env-moonlight'], equippedHat: 'hat-bow', environment: 'env-meadow', decor: [] },
    3,
  );
  e['tc.islands.v1'] = env({ islets: [{ id: 'tea-islet', day: addDays(TODAY, -10) }], plants: [{ habitId: 'h-water', name: 'Drink water', species: 'reeds', spot: 0, rootedOn: addDays(TODAY, -9), bloomedOn: null }] });
  const trip = (n: number, day: string, storyId: string, keepsakeId: string | null) => ({
    id: `trip-${day}-${n}`,
    kind: 'trip',
    world: 'env-meadow',
    storyId,
    postcardId: null,
    keepsakeId,
    tripNumber: n,
    dateKey: day,
    packedAt: t(day),
    departedAt: t(day) + 600_000,
    departedDay: day,
    returnedAt: t(day) + 6 * 3_600_000,
    toldAt: t(day) + 7 * 3_600_000,
  });
  const told = [trip(1, addDays(TODAY, -6), 'trip-meadow-kite', null), trip(2, addDays(TODAY, -4), 'trip-meadow-bee-choir', null), trip(3, addDays(TODAY, -2), 'trip-meadow-strawberry', 'ks-clover-button')];
  e['tc.expeditions.v1'] = env(
    {
      current: null,
      stories: [],
      history: told,
      keepsakes: [{ id: 'ks-clover-button', expeditionId: told[2]!.id, world: 'env-meadow', at: t(addDays(TODAY, -2)), dateKey: addDays(TODAY, -2) }],
      tripsTaken: 3,
      tripsByWorld: { 'env-meadow': 3 },
      dreamsDreamt: 0,
      storiesSeen: told.map((s) => s.storyId),
    },
    2,
  );
  e['tc.finds.v1'] = env({
    found: told.map((s, i) => ({ id: ['blue-marble', 'acorn-cap', 'tiny-key'][i], expeditionId: s.id, at: s.toldAt, dateKey: s.dateKey })),
    unseen: [],
    since: t(addDays(TODAY, -7)),
    baseTrips: 0,
    completeShownOn: null,
  });
  e['tc.visitors.v1'] = env({ firstVisits: { snail: addDays(TODAY, -60), frog: addDays(TODAY, -30), owl: addDays(TODAY, -8) }, greeted: VISITOR_IDS }, 2);
  e['tc.snacks.v1'] = env({ tried: [{ id: 'berry', day: addDays(TODAY, -5) }, { id: 'honey-drop', day: addDays(TODAY, -3) }], favorites: [] });
  e['tc.tricks.v1'] = env({ found: [{ id: 'spin', day: addDays(TODAY, -9) }, { id: 'jump', day: addDays(TODAY, -2) }] });
  e['tc.bond.v1'] = env({ points: 30, counts: { water: 12, sun: 8, play: 4, tuck: 3, pat: 3, feed: 0 }, lastAt: {}, milestones: [10, 25], tricks: ['twirl'], favorite: 'water' });
  e['tc.memories.v1'] = env({
    notes: [
      { id: 'n1', day: addDays(TODAY, -20), text: 'A slow walk by the pond.', at: at(addDays(TODAY, -20)) },
      { id: 'n2', day: addDays(TODAY, -3), text: 'Tea and a good book.', at: at(addDays(TODAY, -3)) },
    ],
    themes: [],
    weekCardWeek: JSON.parse(e['tc.memories.v1']!).state.weekCardWeek,
  });
  e['tc.seasons.v1'] = SEASONS;
  e['tc.disclosure.v1'] = DISCLOSURE_ALL;
  return e;
}
