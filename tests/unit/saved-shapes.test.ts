/**
 * Data audit 2026-11-30 — damaged saves (bug 3) and every existing save still loading.
 *
 * The audit loaded the app with 27 wrong shapes; 13 showed the error card or a blank page on every reload. Each
 * store now shape-checks what it loads (its `normalize…`, run by its persist `merge`). These tests load the same
 * variants into the real stores, and load real saves captured from the app before the change (build 400cd95).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import onboarded from './fixtures/saves/onboarded-400cd95.json';
import demo from './fixtures/saves/demo-400cd95.json';
import { knownStoreKeys, persistSpecFor } from '@/stores/persistRegistry';

type Envelope = { state: Record<string, unknown> | null; version: number };
type Save = Record<string, string>;

function seed(save: Save, key?: string, mutate?: (state: Record<string, unknown>, envelope: Envelope) => void) {
  localStorage.clear();
  for (const [k, v] of Object.entries(save)) {
    if (k === key && mutate) {
      const env = JSON.parse(v) as Envelope;
      mutate(env.state as Record<string, unknown>, env);
      localStorage.setItem(k, JSON.stringify(env));
    } else localStorage.setItem(k, v);
  }
  if (key && mutate && !(key in save)) {
    const env: Envelope = { state: {}, version: 1 };
    mutate(env.state as Record<string, unknown>, env);
    localStorage.setItem(key, JSON.stringify(env));
  }
}

async function loadStores() {
  vi.resetModules();
  return {
    habits: (await import('@/stores/habitStore')).useHabits.getState(),
    progress: (await import('@/stores/progressStore')).useProgress.getState(),
    pet: (await import('@/stores/petStore')).usePet.getState(),
    profile: (await import('@/stores/profileStore')).useProfile.getState(),
    settings: (await import('@/stores/settingsStore')).useSettings.getState(),
    memories: (await import('@/stores/memoryStore')).useMemories.getState(),
    focus: (await import('@/stores/focusStore')).useFocus.getState(),
    mood: (await import('@/stores/moodStore')).useMood.getState(),
    visitors: (await import('@/stores/visitorStore')).useVisitors.getState(),
    bond: (await import('@/stores/bondStore')).useBond.getState(),
    expeditions: (await import('@/stores/expeditionStore')).useExpeditions.getState(),
    safety: (await import('@/features/safety/safetyStore')).useSafety.getState(),
  };
}

type Stores = Awaited<ReturnType<typeof loadStores>>;

/** What the screens that crashed read, checked the way they read it. */
function expectWellFormed(s: Stores) {
  expect(Array.isArray(s.habits.habits)).toBe(true);
  for (const h of s.habits.habits) {
    expect(typeof h.schedule.kind).toBe('string');
    expect(Array.isArray(h.steps)).toBe(true);
    expect(typeof h.title).toBe('string');
  }
  expect(typeof s.habits.completions).toBe('object');
  expect(s.habits.completions).not.toBeNull();
  expect(typeof s.progress.awards).toBe('object');
  expect(s.progress.awards).not.toBeNull();
  expect(typeof s.progress.sunbeam).toBe('object');
  expect(s.progress.sunbeam).not.toBeNull();
  expect(Array.isArray(s.progress.showedUpDays)).toBe(true);
  expect(Array.isArray(s.pet.owned)).toBe(true);
  expect(typeof s.profile.petName).toBe('string');
  expect(typeof s.settings.sound.muted).toBe('boolean');
  for (const v of Object.values(s.settings.sound.categories)) expect(Number.isFinite(v)).toBe(true);
  expect(typeof s.settings.notifications.enabled).toBe('boolean');
  expect(Array.isArray(s.memories.notes)).toBe(true);
  expect(Array.isArray(s.memories.themes)).toBe(true);
  expect(Array.isArray(s.focus.sessions)).toBe(true);
  expect(Array.isArray(s.mood.entries)).toBe(true);
  expect(typeof s.visitors.firstVisits).toBe('object');
  expect(s.visitors.firstVisits).not.toBeNull();
  expect(Number.isFinite(s.bond.points)).toBe(true);
}

const VARIANTS: Record<string, [string, (s: Record<string, unknown>, e: Envelope) => void]> = {
  'habits-null': ['tc.habits.v1', (s) => (s.habits = null)],
  'habit-no-schedule': ['tc.habits.v1', (s) => delete (s.habits as Record<string, unknown>[])[0]!.schedule],
  'habit-no-steps': ['tc.habits.v1', (s) => delete (s.habits as Record<string, unknown>[])[0]!.steps],
  'completions-null': ['tc.habits.v1', (s) => (s.completions = null)],
  'progress-awards-null': ['tc.progress.v1', (s) => (s.awards = null)],
  'progress-sunbeam-null': ['tc.progress.v1', (s) => (s.sunbeam = null)],
  'progress-showed-null': ['tc.progress.v1', (s) => (s.showedUpDays = null)],
  'pet-owned-null': ['tc.pet.v1', (s) => (s.owned = null)],
  'pet-env-unknown': ['tc.pet.v1', (s) => (s.environment = 'env-from-the-future')],
  'profile-petname-null': ['tc.profile.v1', (s) => (s.petName = null)],
  'profile-consents-null': ['tc.profile.v1', (s) => (s.consents = null)],
  'settings-categories-partial': ['tc.settings.v1', (s) => (s.sound = { muted: false, master: 0.8, categories: { ui: 0.5 }, ambient: true, voice: false })],
  'settings-sound-null': ['tc.settings.v1', (s) => (s.sound = null)],
  'settings-notifications-null': ['tc.settings.v1', (s) => (s.notifications = null)],
  'settings-tz-invalid': ['tc.settings.v1', (s) => (s.timeZone = 'Mars/Olympus_Mons')],
  'memories-notes-string': ['tc.memories.v1', (s) => (s.notes = 'oops')],
  'memories-themes-null': ['tc.memories.v1', (s) => ((s.themes = null), (s.notes = []))],
  'focus-active-empty': ['tc.focus.v1', (s) => ((s.active = {}), (s.sessions = []))],
  'focus-sessions-null': ['tc.focus.v1', (s) => (s.sessions = null)],
  'expeditions-garbage': ['tc.expeditions.v1', (s) => Object.assign(s, { current: 'x', stories: [1, null, { id: 5 }], history: 'h', keepsakes: {}, tripsTaken: -4, tripsByWorld: [] })],
  // Little Sprouts was retired (D-098): no store reads its key any more, and a damaged copy still breaks nothing.
  'toddler-session-null': ['tc.littleSprouts.v1', (s) => Object.assign(s, { parent: null, progress: null, session: null })],
  'toddler-parent-partial': ['tc.littleSprouts.v1', (s) => Object.assign(s, { parent: { sessionLimitMin: 10 } })],
  'bond-garbage': ['tc.bond.v1', (s) => Object.assign(s, { points: 'many', counts: null, milestones: 'x', tricks: 5 })],
  'visitors-null': ['tc.visitors.v1', (s) => (s.firstVisits = null)],
  'mood-entries-null': ['tc.mood.v1', (s) => (s.entries = null)],
  'safety-null': ['tc.safety.v1', (_s, e) => (e.state = null)],
};

beforeEach(() => localStorage.clear());

describe('27 damaged shapes from the audit all load into well-formed stores (bug 3)', () => {
  for (const [name, [key, mutate]] of Object.entries(VARIANTS)) {
    it(name, async () => {
      seed(demo as Save, key, mutate);
      const stores = await loadStores();
      expectWellFormed(stores);
      // Untouched stores keep their data.
      if (key !== 'tc.habits.v1') expect(stores.habits.habits.length).toBe(JSON.parse((demo as Save)['tc.habits.v1']!).state.habits.length);
      if (key !== 'tc.profile.v1') expect(stores.profile.petName).toBe('Mallow');
    });
  }

  it('keeps what it can: the good habits, notes and sessions next to a broken one', async () => {
    seed(demo as Save, 'tc.habits.v1', (s) => {
      const habits = s.habits as Record<string, unknown>[];
      habits.push({ id: 'bad', title: 42 }, null as unknown as Record<string, unknown>, 'nope' as unknown as Record<string, unknown>);
      delete habits[0]!.schedule;
    });
    const before = JSON.parse((demo as Save)['tc.habits.v1']!).state;
    const { habits, profile } = await loadStores();
    expect(habits.habits.map((h) => h.id)).toEqual([...before.habits.map((h: { id: string }) => h.id), 'bad']);
    expect(habits.habits[0]!.schedule).toEqual({ kind: 'daily' });
    expect(habits.habits.find((h) => h.id === 'bad')).toMatchObject({ title: 'Tiny habit', steps: [], schedule: { kind: 'daily' } });
    expect(Object.keys(habits.completions)).toEqual(Object.keys(before.completions));
    expect(profile.onboarded).toBe(true);
  });

  it('an onboarded profile whose name was lost is Mallow again (not a blank name)', async () => {
    seed(onboarded as Save, 'tc.profile.v1', (s) => (s.petName = null));
    expect((await loadStores()).profile.petName).toBe('Mallow');
  });
});

describe('real saves from before this change still load, unchanged (build 400cd95)', () => {
  it('a demo garden with one of everything', async () => {
    seed(demo as Save);
    const s = await loadStores();
    const saved = (k: string) => JSON.parse((demo as Save)[k]!).state;
    expect(s.habits.habits).toEqual(saved('tc.habits.v1').habits);
    expect(s.habits.completions).toEqual(saved('tc.habits.v1').completions);
    const progress = saved('tc.progress.v1');
    for (const k of ['hatched', 'stage', 'xpTotal', 'dew', 'awards', 'claimedLevel', 'evolutionHistory', 'sunbeam', 'postcards', 'history', 'deckSeed', 'showedUpDays']) {
      expect(s.progress[k as keyof typeof s.progress]).toEqual(progress[k]);
    }
    expect({ ...s.profile }).toMatchObject(saved('tc.profile.v1'));
    // pet v2 (island decor): the old always-on 'decor-lanterns' is now the lantern slot's free default, so it leaves
    // the placed list; everything else, `owned` included, loads as saved
    expect({ ...s.pet }).toMatchObject({ ...saved('tc.pet.v1'), decor: [] });
    expect(s.mood.entries).toEqual(saved('tc.mood.v1').entries);
    expect(s.memories.notes).toEqual(saved('tc.memories.v1').notes);
    expect(s.focus.sessions).toEqual(saved('tc.focus.v1').sessions);
    expect(s.visitors.firstVisits).toEqual(saved('tc.visitors.v1').firstVisits);
    // Little Sprouts was retired (D-098): its save stays on the device exactly as it was (never deleted by itself).
    expect(localStorage.getItem('tc.littleSprouts.v1')).toBe((demo as Save)['tc.littleSprouts.v1']);
    // so was the demo coach (D-192): its old chat stays as it was until the person erases their data
    expect(localStorage.getItem('tc.coach.v1')).toBe((demo as Save)['tc.coach.v1']);
    expect(s.bond.points).toBe(saved('tc.bond.v1').points);
    expect({ ...s.safety }).toMatchObject(saved('tc.safety.v1'));
    expect(s.settings.theme).toBe('dark');
  });

  it('an onboarded garden straight after the hatch', async () => {
    seed(onboarded as Save);
    const s = await loadStores();
    const saved = (k: string) => JSON.parse((onboarded as Save)[k]!).state;
    expect(s.habits.habits).toEqual(saved('tc.habits.v1').habits);
    expect(s.progress).toMatchObject({ hatched: true, stage: 1, xpTotal: 5, dew: 1, showedUpDays: ['2026-11-30'] });
    expect({ ...s.profile }).toMatchObject(saved('tc.profile.v1'));
  });

  it('every shape check gives back exactly what a well-formed save holds (and is stable)', () => {
    for (const save of [demo, onboarded] as Save[]) {
      for (const [key, raw] of Object.entries(save)) {
        const spec = persistSpecFor(key);
        if (!spec || key === 'tc.settings.v1') continue; // settings v1 → v2 is a real migration (time-zone.test.ts)
        const env = JSON.parse(raw) as Envelope;
        const once = spec.normalize(env.state);
        expect(spec.normalize(JSON.parse(JSON.stringify(once)))).toEqual(once);
        // Shapes that grew since then (moments, 2026-12-01) add their new fields, empty: nothing else changes. The bond
        // counts a new kind of care since the care batch (snacks), at 0; the profile remembers the Little Sprouts note.
        const grown: Record<string, Record<string, unknown>> = {
          'tc.profile.v1': { freshStartOn: null, pressedFlowers: [], sproutsRetiredNoteSeen: false },
          'tc.visitors.v1': { greeted: [] },
          'tc.bond.v1': { counts: { ...((env.state as { counts?: object }).counts ?? {}), feed: 0 } },
          // arc batch: the memories record remembers the last monthly recap and one waiting (none yet)
          'tc.memories.v1': { recapMonth: null, recapDue: null },
          // b11: the pet's look, night look and room style, at the classic defaults (how it looked before)
          'tc.pet.v1': { look: 'classic', nightLook: false, room: 'room-classic' },
        };
        if (key !== 'tc.metrics.v1' && key !== 'tc.expeditions.v1') expect(once).toEqual({ ...env.state, ...grown[key] });
      }
    }
    expect(knownStoreKeys()).toEqual(
      expect.arrayContaining(['tc.profile.v1', 'tc.progress.v1', 'tc.habits.v1', 'tc.settings.v1', 'tc.support.v1']),
    );
    expect(knownStoreKeys()).not.toContain('tc.littleSprouts.v1'); // retired (D-098): a legacy key, not a store
    expect(knownStoreKeys()).not.toContain('tc.coach.v1'); // retired (D-192), the same
  });
});

// explore (flavor pass): trips gained an island place (tc.expeditions v3) and finds stand on the island (tc.finds v2).
// A save from 6699d8a — expeditions v2, finds v1 — loads unchanged: its trips keep their world's name, every find it
// had is placed, and Mallow's one line about it is due.
describe('explore: a save from 6699d8a with trips and finds', () => {
  it('loads expeditions v2 and finds v1 unchanged', async () => {
    const trip = { id: 'trip-2026-12-01-4', kind: 'trip', world: 'env-woodland', storyId: 'trip-woodland-echo', postcardId: 'pc-acorn', keepsakeId: null, tripNumber: 4, dateKey: '2026-12-01', packedAt: 1, departedAt: 2, departedDay: '2026-12-01', returnedAt: 3, toldAt: 4 };
    const expeditions = { current: null, stories: [], history: [trip], keepsakes: [], tripsTaken: 4, tripsByWorld: { 'env-woodland': 4 }, dreamsDreamt: 1, storiesSeen: ['trip-woodland-echo'] };
    const finds = { found: [{ id: 'conker', expeditionId: trip.id, at: 4, dateKey: '2026-12-01' }], unseen: [], since: 1, baseTrips: 3, completeShownOn: null };
    seed({ ...(onboarded as Save), 'tc.expeditions.v1': JSON.stringify({ state: expeditions, version: 2 }), 'tc.finds.v1': JSON.stringify({ state: finds, version: 1 }) });
    const s = await loadStores();
    expect(s.expeditions.history).toEqual([trip]);
    expect(s.expeditions.history[0]).not.toHaveProperty('place');
    const f = (await import('@/stores/findsStore')).useFinds.getState();
    expect(f.found).toEqual(finds.found);
    expect(f.islandNote).toBe('due');
  });
});

// plants (flavor pass): islands v2 adds every habit's young plant. A 6699d8a save (islands v1: islets and rooted
// plants) loads with every islet and rooted plant exactly where it was, and the other habits planted around them.
describe('a 6699d8a islands save (v1, rooted plants) still loads (plants batch, islands v2)', () => {
  it('keeps islets and rooted plants as saved and plants the other habits on the free spots, in list order', async () => {
    const habits = JSON.parse((demo as Save)['tc.habits.v1']!).state.habits as { id: string }[];
    const v1 = {
      islets: [{ id: 'tea-islet', day: '2026-11-25' }],
      plants: [
        { habitId: habits[1]!.id, name: 'Make the bed', species: 'shrub', spot: 0, rootedOn: '2026-11-20', bloomedOn: null },
        { habitId: habits[3]!.id, name: 'Step outside', species: 'birch', spot: 1, rootedOn: '2026-11-21', bloomedOn: '2026-12-01' },
      ],
    };
    seed({ ...(demo as Save), 'tc.islands.v1': JSON.stringify({ state: v1, version: 1 }) });
    await loadStores();
    const islands = (await import('@/stores/islandStore')).useIslands.getState();
    expect(islands.islets).toEqual(v1.islets);
    expect(islands.plants).toEqual(v1.plants);
    expect(islands.young.map((y) => [y.habitId, y.spot])).toEqual([0, 2, 4, 5, 6].map((i, k) => [habits[i]!.id, k + 2]));
    expect(JSON.parse(localStorage.getItem('tc.islands.v1')!).version).toBe(2);
    // and its shape check is stable
    const spec = persistSpecFor('tc.islands.v1')!;
    const once = spec.normalize({ ...islands });
    expect(spec.normalize(JSON.parse(JSON.stringify(once)))).toEqual(once);
  });
});

describe('sound volumes (bug 10)', () => {
  it('a saved sound setting missing a category gets its default volume', async () => {
    seed(onboarded as Save, 'tc.settings.v1', (s) => (s.sound = { muted: false, master: 0.8, categories: { ui: 0.5, pet: 0.9, reward: 0.9, ambient: 0.45, voice: 1, toddler: 0.6 }, ambient: true, voice: false }));
    const { settings } = await loadStores();
    const { DEFAULT_CATEGORY_VOLUME } = await import('@/sound/soundEngine');
    expect(settings.sound.categories).toEqual({ ...DEFAULT_CATEGORY_VOLUME, ui: 0.5 });
  });

  it('the engine ignores volumes that are not numbers instead of throwing', async () => {
    const { sound } = await import('@/sound/soundEngine');
    const before = sound.getCategoryVolume('notification');
    expect(() => sound.setCategoryVolume('notification', undefined as unknown as number)).not.toThrow();
    expect(() => sound.setCategoryVolume('notification', Number.NaN)).not.toThrow();
    expect(() => sound.setMasterVolume(Number.POSITIVE_INFINITY)).not.toThrow();
    expect(sound.getCategoryVolume('notification')).toBe(before);
    sound.setCategoryVolume('notification', 0.4);
    expect(sound.getCategoryVolume('notification')).toBe(0.4);
  });
});

// flavor pass (shell): the disclosure record (`tc.disclosure.v1`). Saves from 6699d8a have none: they load as a garden
// kept from before (everything shown), and the record loads from any shape (features/disclosure/rules.ts).
describe('flavor pass (shell): what is shown yet', () => {
  it('a 6699d8a save (no record) loads with everything shown; damaged records load well-formed', async () => {
    const { default: dayone } = await import('./fixtures/saves/dayone-6699d8a.json');
    seed(dayone as Save);
    const { isUnlocked, useDisclosure } = await (async () => {
      await loadStores();
      await import('@/features/disclosure/check'); // Home loads it with the app
      return import('@/features/disclosure/unlocks');
    })();
    (await import('@/game/services/presence')).noteWake();
    expect(useDisclosure.getState().origin).toBe('kept');
    expect(['island', 'trips', 'watch', 'week', 'quests', 'wardrobe'].every((k) => isUnlocked(k as 'island'))).toBe(true);
    const spec = persistSpecFor('tc.disclosure.v1')!;
    for (const bad of [null, 'x', [], { unlocked: null, introduced: 5, moved: {} }]) {
      const d = spec.normalize(bad) as { unlocked: object; introduced: object; all: boolean };
      expect(d).toMatchObject({ all: false, unlocked: {}, introduced: {} });
    }
    expect(knownStoreKeys()).toContain('tc.disclosure.v1');
  });
});

// arc batch (year-long forms): saves from 8594f08 / 2d7a547 — progress v3 at each old threshold (Budling 2, Blossom 7,
// Starbloom 20, Prism 45), islets found under the old schedule, memories without a recap record — load with every
// form, islet and find kept; an evolution queued under the old numbers waits for the new one (progress v4).
describe('arc: saves from before the year-long forms (progress v3) load at every old threshold', () => {
  const day = (i: number) => new Date(Date.UTC(2026, 9, 1 + i)).toISOString().slice(0, 10);
  const days = (n: number) => Array.from({ length: n }, (_, i) => day(i));
  const progressV3 = (stage: number, n: number, pending: number | null) =>
    JSON.stringify({
      version: 3,
      state: {
        ...JSON.parse((onboarded as Save)['tc.progress.v1']!).state,
        hatched: true,
        stage,
        pendingEvolution: pending,
        evolutionHistory: Array.from({ length: stage }, (_, i) => ({ stage: i + 1, at: `${day(i)}T10:00:00.000Z`, xp: 0 })),
        showedUpDays: days(n),
      },
    });

  for (const [n, stage, pending] of [
    [2, 2, null],
    [7, 2, 3],
    [7, 3, null],
    [20, 4, null],
    [45, 4, 5],
    [45, 5, null],
    [62, 5, null],
  ] as const) {
    it(`stage ${stage} with ${n} days showed up${pending ? ` (form ${pending} queued)` : ''}`, async () => {
      seed({ ...(onboarded as Save), 'tc.progress.v1': progressV3(stage, n, pending) });
      const s = await loadStores();
      expectWellFormed(s);
      expect(s.progress.stage).toBe(stage); // never regresses
      expect(s.progress.showedUpDays).toHaveLength(n);
      expect(s.progress.pendingEvolution).toBeNull(); // the next form waits for 3 / 30 / 120 / 300
      expect(s.progress.evolutionHistory.map((e) => e.stage)).toEqual(Array.from({ length: stage }, (_, i) => i + 1));
    });
  }

  it('keeps islets found under the old schedule, and the memories record gains an empty recap mark', async () => {
    const islands = { islets: [{ id: 'tea-islet', day: day(61) }, { id: 'star-well', day: day(76) }], plants: [], young: [] };
    seed({
      ...(onboarded as Save),
      'tc.progress.v1': progressV3(5, 80, null),
      'tc.islands.v1': JSON.stringify({ state: islands, version: 2 }),
      'tc.memories.v1': JSON.stringify({ state: { notes: [], noteOfferedOn: null, happyOfferedOn: null, weekCardWeek: null, themes: [] }, version: 1 }),
    });
    const s = await loadStores();
    const isl = (await import('@/stores/islandStore')).useIslands.getState();
    expect(isl.islets).toEqual(islands.islets); // two islets (old 60 and 75), though the new schedule gives one by 80 days
    expect(s.memories.recapMonth).toBeNull();
    expect(s.memories.recapDue).toBeNull();
    const { nextIsletGoal } = await import('@/game/rules/islets');
    expect(nextIsletGoal(s.progress.showedUpDays, day(81), isl.islets.length)).toMatchObject({ kind: 'next', index: 2, need: 155 });
  });
});

// native (b4): settings' optional `notifications.mailbox` (the phone app's Mailbox hello). Saves from before it (the
// 6699d8a garden, 400cd95's demo) load exactly as they were, with no `mailbox` (the phone app reads absent as on); a
// saved choice comes back; anything that isn't a yes/no is dropped.
describe('native (b4): the Mailbox hello switch in settings', () => {
  it('older saves load unchanged; a saved choice stays; a damaged value is dropped', async () => {
    const { default: dayone } = await import('./fixtures/saves/dayone-6699d8a.json');
    for (const save of [dayone as Save, demo as Save]) {
      seed(save);
      const { settings } = await loadStores();
      expect('mailbox' in settings.notifications).toBe(false);
      expectWellFormed((await loadStores()) as Stores);
    }
    seed(onboarded as Save, 'tc.settings.v1', (s) => (s.notifications = { ...(s.notifications as object), mailbox: false }));
    expect((await loadStores()).settings.notifications.mailbox).toBe(false);
    seed(onboarded as Save, 'tc.settings.v1', (s) => (s.notifications = { ...(s.notifications as object), mailbox: 'sometimes' }));
    const { settings } = await loadStores();
    expect('mailbox' in settings.notifications).toBe(false);
    expect(typeof settings.notifications.enabled).toBe('boolean'); // the rest of the save is untouched
  });
});
