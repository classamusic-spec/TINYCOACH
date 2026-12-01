/**
 * Little Expeditions — time away brings a gift, never a loss.
 * State machine (pack → away → home → told), return thresholds (4h / new day), dreams vs trips, one at a time,
 * nothing expires, a keepsake every third trip, persistence, Little Sprouts, copy, and the three UI pieces.
 * (The trips batch — a bag on any step day, the postcard riding along, the mailbox, Read later, repeats, the night
 * start — is covered in tests/unit/trips.test.ts.)
 */
import { createElement, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameEvents } from '@/game/core/events';
import {
  allStories,
  DREAM_STORIES,
  dreamStoryFor,
  earnsKeepsake,
  EXPEDITION_COPY,
  fillName,
  KEEPSAKE_EVERY,
  KEEPSAKES,
  nextKeepsakeId,
  normalizeWorld,
  PANEL_MAX_CHARS,
  storyById,
  TRIP_STORIES,
  tripStoryFor,
  WORLD_IDS,
} from '@/game/rules/expeditionStories';
import { withText } from '@/game/rules/expeditionStoryText';
import { POSTCARDS } from '@/game/rules/postcards';
import { storyTextReady } from '@/game/services/storyText';
import {
  comeHome,
  depart,
  departLeftover,
  installExpeditions,
  isDueHome,
  isNight,
  packTrip,
  phaseOf,
  retargetTrip,
  RETURN_AFTER_MS,
  startDream,
  sunbeamTripStatus,
  tellStory,
  type Clock,
} from '@/game/services/expeditions';
import { completeHabit } from '@/game/services/habitService';
import { useStage } from '@/game/scene/stageStore';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { MemoryRouter } from 'react-router';
import { ExpeditionCard } from '@/features/home/ExpeditionCard';
import { KeepsakeShelf } from '@/features/garden/KeepsakeShelf';
import {
  emptyExpeditions,
  EXPEDITIONS_STORE_KEY,
  normalizeExpeditions,
  useExpeditions,
  type ExpeditionData,
} from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

// motion runs exit animations on jsdom's own animation frames, which don't follow fake timers. Exits are
// presentation only, so here a closed card leaves the DOM at once.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

/** Past a card's arrival delay, then let its lazily fetched chunk (TripCards) land and render. */
async function advanceAndSettle(ms: number) {
  act(() => vi.advanceTimersByTime(ms));
  await act(async () => {
    await vi.dynamicImportSettled();
  });
}

const HOUR = 3_600_000;
const SLEEP = { bedtimeHour: 22, wakeHour: 7 };

/** A clock in UTC (tests run with timeZone 'UTC'): ISO time → { now, today, hour }. */
function at(iso: string, sleep = SLEEP): Clock {
  const d = new Date(iso);
  return { now: d.getTime(), today: iso.slice(0, 10), hour: d.getUTCHours() + d.getUTCMinutes() / 60, sleep };
}

const TRIP = { postcardId: 'pc-acorn', dateKey: '2026-03-10', world: 'env-meadow' };

/** Pack, set off, and come home: one full trip (returns the data with the story waiting). */
function tripHome(d: ExpeditionData, day: string, world = 'env-meadow', postcardId = 'pc-acorn'): ExpeditionData {
  const packed = packTrip(d, { postcardId, dateKey: day, world }, at(`${day}T09:00:00Z`).now);
  const away = depart(packed, at(`${day}T10:00:00Z`));
  return comeHome(away, at(`${day}T15:00:00Z`));
}

/* ---------------------------------------------------------------- content */

describe('expedition stories — content', () => {
  it('has at least 6 trip stories for each of the 7 worlds, 8+ dreams and about 18 keepsakes', () => {
    expect(WORLD_IDS).toEqual([
      'env-meadow',
      'env-moonlight',
      'env-greenhouse',
      'env-woodland',
      'env-blossom',
      'env-starbloom',
      'env-prism',
    ]);
    for (const w of WORLD_IDS) {
      expect(TRIP_STORIES[w].length).toBeGreaterThanOrEqual(6);
      for (const s of TRIP_STORIES[w]) expect(s).toMatchObject({ kind: 'trip', world: w });
    }
    expect(DREAM_STORIES.length).toBeGreaterThanOrEqual(8);
    for (const s of DREAM_STORIES) expect(s).toMatchObject({ kind: 'dream', world: null });
    expect(KEEPSAKES.length).toBeGreaterThanOrEqual(16);
    expect(KEEPSAKES.length).toBeLessThanOrEqual(20);
  });

  it(`gives every story 3 short panels (≤ ${PANEL_MAX_CHARS} chars) with one emoji each, and unique ids`, () => {
    const ids = new Set<string>();
    // Stories batch: the words live in their own chunk (expeditionStoryText.ts); `withText` adds them to the ids.
    for (const meta of allStories()) {
      const s = withText(meta)!;
      expect(ids.has(s.id)).toBe(false);
      ids.add(s.id);
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.panels).toHaveLength(3);
      for (const p of s.panels) {
        expect(p.text.length).toBeGreaterThan(10);
        expect(p.text.length).toBeLessThanOrEqual(PANEL_MAX_CHARS);
        expect(fillName(p.text, 'Mallow').length).toBeLessThanOrEqual(PANEL_MAX_CHARS);
        expect(p.emoji).toMatch(/\p{Extended_Pictographic}/u);
        // Only the {name} placeholder exists, and it's always filled before showing.
        expect(p.text.replaceAll('{name}', '')).not.toMatch(/[{}]/);
        expect(fillName(p.text, 'Mallow')).not.toContain('{');
      }
      expect(storyById(s.id)).toBe(meta);
    }
    const keepsakeIds = new Set(KEEPSAKES.map((k) => k.id));
    expect(keepsakeIds.size).toBe(KEEPSAKES.length);
    for (const k of KEEPSAKES) {
      expect(k.emoji).toMatch(/\p{Extended_Pictographic}/u);
      expect(k.world === null || WORLD_IDS.includes(k.world)).toBe(true);
    }
  });

  it('picks stories in a fixed rotation per world (no dice) and maps unknown places to the meadow', () => {
    const meadow = TRIP_STORIES['env-meadow'];
    expect(tripStoryFor('env-meadow', 0)).toBe(meadow[0]);
    expect(tripStoryFor('env-meadow', 1)).toBe(meadow[1]);
    expect(tripStoryFor('env-meadow', meadow.length)).toBe(meadow[0]);
    expect(dreamStoryFor(0)).toBe(DREAM_STORIES[0]);
    expect(dreamStoryFor(DREAM_STORIES.length + 2)).toBe(DREAM_STORIES[2]);
    expect(normalizeWorld('env-prism')).toBe('env-prism');
    expect(normalizeWorld('env-somewhere-new')).toBe('env-meadow');
    expect(normalizeWorld(undefined)).toBe('env-meadow');
  });

  it('brings keepsakes in a fixed order: the world’s own first, nothing repeats until the shelf is full', () => {
    const first = nextKeepsakeId([], 'env-moonlight');
    expect(KEEPSAKES.find((k) => k.id === first)?.world).toBe('env-moonlight');
    const owned: string[] = [];
    for (let i = 0; i < KEEPSAKES.length; i += 1) owned.push(nextKeepsakeId(owned, 'env-moonlight'));
    expect(new Set(owned).size).toBe(KEEPSAKES.length); // every keepsake once before any repeat
    expect(owned.slice(0, 2).every((id) => KEEPSAKES.find((k) => k.id === id)?.world === 'env-moonlight')).toBe(true);
    expect(KEEPSAKES.find((k) => k.id === owned[2])?.world).toBeNull(); // then the "anywhere" ones
    const again = nextKeepsakeId(owned, 'env-moonlight');
    expect(KEEPSAKES.find((k) => k.id === again)?.world).toBe('env-moonlight'); // full shelf: fewest copies, own world first
    expect(earnsKeepsake(1)).toBe(false);
    expect(earnsKeepsake(KEEPSAKE_EVERY)).toBe(true);
    expect(earnsKeepsake(KEEPSAKE_EVERY * 2)).toBe(true);
    expect(earnsKeepsake(KEEPSAKE_EVERY + 1)).toBe(false);
  });
});

/* ------------------------------------------------------------------- copy */

describe('copy check', () => {
  // No guilt, no loss, no streaks, no urgency — ever. (The packing card says when the companion is back instead of
  // "Come back later": tests/unit/trips.test.ts checks those lines.)
  const BANNED = [
    'miss',
    'fail',
    'streak',
    'lost',
    'sad',
    'lonely',
    'come back soon or',
    'in a row',
    'where were you',
    'without you',
    'alone',
    'hurry',
    'expire',
    'last chance',
    'too late',
    'sorry',
    'abandon',
    'guilt',
    'disappoint',
    'don’t forget',
    "don't forget",
  ];
  const LOSS = /\blos(e|es|ing)\b/i;
  const copyLines = Object.values(EXPEDITION_COPY).flatMap((v) =>
    typeof v === 'function'
      ? [(v as (...a: unknown[]) => string)('Mallow', 'Sunny meadow'), (v as (...a: unknown[]) => string)(1, 3), (v as (...a: unknown[]) => string)(2, 0)]
      : [v],
  );
  const everything = [
    ...allStories().map((m) => withText(m)!).flatMap((s) => [s.title, ...s.panels.map((p) => fillName(p.text, 'Mallow'))]),
    ...KEEPSAKES.flatMap((k) => [k.name, k.note]),
    ...copyLines,
  ];

  it.each(BANNED)('no story, keepsake or card line contains “%s”', (word) => {
    expect(everything.filter((l) => l.toLowerCase().includes(word))).toEqual([]);
  });

  it('never talks about losing anything', () => {
    expect(everything.filter((l) => LOSS.test(l))).toEqual([]);
  });

  it('uses the exact packing card lines, and never a vague "come back later"', () => {
    expect(EXPEDITION_COPY.packTitle('Mallow')).toBe('Mallow packed a little bag!');
    expect(EXPEDITION_COPY.packButton).toBe('Have a lovely trip');
    expect(everything.filter((l) => /come back later/i.test(l))).toEqual([]);
  });
});

/* -------------------------------------------------------- state machine */

describe('state machine (pure)', () => {
  it('packs on a full Sunbeam, sets off when hidden, and is home 4+ hours later with that postcard', () => {
    let d = packTrip(emptyExpeditions(), TRIP, at('2026-03-10T09:00:00Z').now);
    expect(d.current).toMatchObject({ kind: 'trip', postcardId: 'pc-acorn', world: 'env-meadow', tripNumber: 1, keepsakeId: null });
    expect(phaseOf(d.current!)).toBe('packed');
    expect(storyById(d.current!.storyId)?.world).toBe('env-meadow');
    expect(sunbeamTripStatus(d, '2026-03-10')).toBe('packed');

    // A packed bag waits however long the app stays open: only a departure starts the trip.
    expect(comeHome(d, at('2026-03-12T10:00:00Z'))).toBe(d);

    d = depart(d, at('2026-03-10T10:00:00Z'));
    expect(phaseOf(d.current!)).toBe('away');
    expect(depart(d, at('2026-03-10T11:00:00Z'))).toBe(d); // sets off once

    expect(comeHome(d, at('2026-03-10T13:59:59Z'))).toBe(d); // 3h59 on the same day: still on its trip
    const home = comeHome(d, at('2026-03-10T14:00:00Z'));
    expect(home.current).toBeNull();
    expect(home.stories).toHaveLength(1);
    expect(phaseOf(home.stories[0]!)).toBe('home');
    expect(home.stories[0]!.postcardId).toBe('pc-acorn');
    expect(sunbeamTripStatus(home, '2026-03-10')).toBe('home');
  });

  it('is home on any later day, even when fewer than 4 hours have passed', () => {
    const d = depart(packTrip(emptyExpeditions(), TRIP, at('2026-03-10T23:20:00Z').now), at('2026-03-10T23:30:00Z'));
    expect(isDueHome(d.current!, at('2026-03-10T23:59:00Z'))).toBe(false);
    expect(isDueHome(d.current!, at('2026-03-11T00:15:00Z'))).toBe(true);
    // A clock that jumped far backwards can't strand a trip either.
    expect(isDueHome(d.current!, at('2026-03-10T18:00:00Z'))).toBe(true);
    expect(RETURN_AFTER_MS).toBe(4 * HOUR);
  });

  it('starts a dream only at night; it comes home the next morning with a dream story and no postcard', () => {
    expect(startDream(emptyExpeditions(), 'env-meadow', at('2026-03-10T13:00:00Z'))).toEqual(emptyExpeditions());
    expect(isNight(13, SLEEP)).toBe(false);
    expect(isNight(19, SLEEP)).toBe(true);
    expect(isNight(2, SLEEP)).toBe(true);

    const d = startDream(emptyExpeditions(), 'env-moonlight', at('2026-03-10T22:30:00Z'));
    expect(d.current).toMatchObject({ kind: 'dream', postcardId: null, keepsakeId: null, tripNumber: null });
    expect(phaseOf(d.current!)).toBe('away'); // a dream sets off at the tuck-in
    expect(storyById(d.current!.storyId)?.kind).toBe('dream');
    expect(d.dreamsDreamt).toBe(1);
    expect(d.tripsTaken).toBe(0); // dreams never count as trips

    expect(comeHome(d, at('2026-03-11T01:00:00Z'))).toBe(d); // a new day, but still the middle of the night
    expect(comeHome(d, at('2026-03-11T06:30:00Z'))).toBe(d); // before the wake-up hour
    const home = comeHome(d, at('2026-03-11T07:30:00Z'));
    expect(home.stories[0]).toMatchObject({ kind: 'dream', postcardId: null });
    expect(home.keepsakes).toEqual([]);

    // A tuck-in after midnight is home that same morning (4+ hours later).
    const late = startDream(emptyExpeditions(), 'env-meadow', at('2026-03-11T01:00:00Z'));
    expect(comeHome(late, at('2026-03-11T04:30:00Z'))).toBe(late);
    expect(comeHome(late, at('2026-03-11T07:05:00Z')).stories).toHaveLength(1);
  });

  it('one at a time: while a trip or dream is packed or away, nothing new starts', () => {
    const packed = packTrip(emptyExpeditions(), TRIP, at('2026-03-10T09:00:00Z').now);
    expect(packTrip(packed, { ...TRIP, dateKey: '2026-03-11', postcardId: 'pc-snail' }, at('2026-03-11T09:00:00Z').now)).toBe(packed);
    expect(startDream(packed, 'env-meadow', at('2026-03-10T22:00:00Z'))).toBe(packed);

    const away = depart(packed, at('2026-03-10T10:00:00Z'));
    expect(packTrip(away, { ...TRIP, dateKey: '2026-03-11' }, at('2026-03-10T12:00:00Z').now)).toBe(away);
    expect(startDream(away, 'env-meadow', at('2026-03-10T22:00:00Z'))).toBe(away);

    const dreaming = startDream(emptyExpeditions(), 'env-meadow', at('2026-03-10T21:00:00Z'));
    expect(packTrip(dreaming, TRIP, at('2026-03-10T21:30:00Z').now)).toBe(dreaming);
    expect(sunbeamTripStatus(dreaming, TRIP.dateKey)).toBeNull(); // → the classic postcard shows right away

    // A story waiting to be told doesn't block the next trip; one trip per Sunbeam day still holds.
    const home = tripHome(emptyExpeditions(), '2026-03-10');
    expect(packTrip(home, { ...TRIP, postcardId: 'pc-snail' }, at('2026-03-10T18:00:00Z').now)).toBe(home);
    const next = packTrip(home, { ...TRIP, dateKey: '2026-03-11', postcardId: 'pc-snail' }, at('2026-03-11T09:00:00Z').now);
    expect(next.current?.tripNumber).toBe(2);
    expect(next.stories).toHaveLength(1);
  });

  it('never expires: a trip away for over a year still comes home with its postcard and keepsake', () => {
    let d: ExpeditionData = { ...emptyExpeditions(), tripsTaken: 2 };
    d = packTrip(d, TRIP, at('2026-03-10T09:00:00Z').now);
    expect(d.current?.keepsakeId).not.toBeNull();
    d = depart(d, at('2026-03-10T10:00:00Z'));
    d = comeHome(d, at('2027-05-01T08:00:00Z'));
    expect(d.stories[0]).toMatchObject({ postcardId: 'pc-acorn', tripNumber: 3 });
    expect(d.keepsakes.map((k) => k.id)).toEqual([d.stories[0]!.keepsakeId]);
    // A waiting story is never cleared by time: only telling it moves it along.
    expect(comeHome(d, at('2028-01-01T08:00:00Z'))).toBe(d);
    expect(d.stories).toHaveLength(1);
  });

  it('brings a keepsake home with every third trip (dreams never count)', () => {
    let d = emptyExpeditions();
    const withKeepsake: number[] = [];
    for (let i = 1; i <= 9; i += 1) {
      const day = `2026-04-${String(i).padStart(2, '0')}`;
      d = tripHome(d, day, WORLD_IDS[i % WORLD_IDS.length]!, POSTCARDS[i]!.id);
      if (d.stories.at(-1)!.keepsakeId) withKeepsake.push(i);
      d = tellStory(d, d.stories.at(-1)!.id, at(`${day}T16:00:00Z`).now);
      // a dream between trips doesn't move the count
      d = comeHome(startDream(d, 'env-meadow', at(`${day}T22:00:00Z`)), at(`${day}T23:59:00Z`));
      d = comeHome(d, at(`2026-04-${String(i + 1).padStart(2, '0')}T08:00:00Z`));
      d = tellStory(d, d.stories.at(-1)!.id, at(`2026-04-${String(i + 1).padStart(2, '0')}T08:01:00Z`).now);
    }
    expect(withKeepsake).toEqual([3, 6, 9]);
    expect(d.keepsakes).toHaveLength(3);
    expect(new Set(d.keepsakes.map((k) => k.id)).size).toBe(3);
    expect(d.tripsTaken).toBe(9);
    expect(d.dreamsDreamt).toBe(9);
  });

  it('tells a story once: it moves to history and is remembered as seen', () => {
    const home = tripHome(emptyExpeditions(), '2026-03-10');
    const id = home.stories[0]!.id;
    const told = tellStory(home, id, at('2026-03-10T16:00:00Z').now);
    expect(told.stories).toEqual([]);
    expect(told.history).toHaveLength(1);
    expect(phaseOf(told.history[0]!)).toBe('told');
    expect(told.storiesSeen).toEqual([home.stories[0]!.storyId]);
    expect(tellStory(told, id, at('2026-03-10T17:00:00Z').now)).toBe(told);
  });

  it('rotates each world’s stories in a fixed order across trips', () => {
    let d = emptyExpeditions();
    const seen: string[] = [];
    for (let i = 1; i <= 7; i += 1) {
      d = tripHome(d, `2026-05-${String(i).padStart(2, '0')}`, 'env-woodland');
      seen.push(d.stories.at(-1)!.storyId);
      d = tellStory(d, d.stories.at(-1)!.id, at('2026-05-20T10:00:00Z').now);
    }
    const woodland = TRIP_STORIES['env-woodland'].map((s) => s.id);
    expect(seen.slice(0, 6)).toEqual(woodland.slice(0, 6));
    expect(seen[6]).toBe(woodland[6 % woodland.length]);
    expect(d.tripsByWorld['env-woodland']).toBe(7);
  });

  it('a packed trip follows the companion to a new world (an evolution’s new home), never after it set off', () => {
    let d: ExpeditionData = { ...emptyExpeditions(), tripsTaken: 2, tripsByWorld: { 'env-meadow': 1 } };
    d = packTrip(d, TRIP, at('2026-03-10T09:00:00Z').now);
    expect(d.tripsByWorld).toEqual({ 'env-meadow': 2 });
    const moved = retargetTrip(d, 'env-blossom');
    expect(moved.current).toMatchObject({ world: 'env-blossom', storyId: TRIP_STORIES['env-blossom'][0]!.id, tripNumber: 3 });
    expect(KEEPSAKES.find((k) => k.id === moved.current!.keepsakeId)?.world).toBe('env-blossom');
    expect(moved.tripsByWorld).toEqual({ 'env-meadow': 1, 'env-blossom': 1 });
    expect(retargetTrip(moved, 'env-blossom')).toBe(moved);
    const away = depart(moved, at('2026-03-10T10:00:00Z'));
    expect(retargetTrip(away, 'env-prism')).toBe(away);
  });

  it('counts a bag left packed by an earlier session from when it was packed', () => {
    const packed = packTrip(emptyExpeditions(), TRIP, at('2026-03-10T09:00:00Z').now);
    const left = departLeftover(packed);
    expect(left.current).toMatchObject({ departedAt: at('2026-03-10T09:00:00Z').now, departedDay: '2026-03-10' });
    expect(comeHome(left, at('2026-03-10T13:00:00Z')).stories).toHaveLength(1);
  });

  it('loads defensively: bad entries are dropped and a stray "home" current moves to the story list', () => {
    const home = tripHome(emptyExpeditions(), '2026-03-10').stories[0]!;
    const n = normalizeExpeditions({
      current: home,
      stories: [{ id: 3 }, null],
      history: 'nope',
      keepsakes: [{ id: 'ks-fox-map', expeditionId: 'x', at: 1 }, { id: 5 }],
      tripsTaken: -4,
      tripsByWorld: { 'env-meadow': 2, bad: 'x' },
      storiesSeen: ['a', 'a', 7],
      extra: true,
    });
    expect(n.current).toBeNull();
    expect(n.stories.map((s) => s.id)).toEqual([home.id]);
    expect(n.history).toEqual([]);
    expect(n.keepsakes).toHaveLength(1);
    expect(n.tripsTaken).toBe(0);
    expect(n.tripsByWorld).toEqual({ 'env-meadow': 2 });
    expect(n.storiesSeen).toEqual(['a']);
    expect(normalizeExpeditions('garbage')).toEqual(emptyExpeditions());
  });
});

/* ------------------------------------------------------------ listeners */

function resetWorld() {
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, motion: 'reduced' });
  useProgress.getState().reset();
  useHabits.getState().reset();
  useProfile.getState().reset();
  usePet.getState().reset();
  useLittleSprouts.getState().endSession();
  useExpeditions.getState().reset();
  useStage.setState({ view: 'hidden', cinematic: null, queued: [] });
  localStorage.clear(); // after the resets, so nothing is persisted yet
}

const addHabits = (n: number) =>
  Array.from({ length: n }, (_, i) =>
    useHabits.getState().addHabit({
      title: `Step ${i}`,
      emoji: '💧',
      category: 'hydration',
      size: 'small',
      timeOfDay: 'anytime',
      schedule: { kind: 'daily' },
    }),
  );

describe('listeners (installExpeditions)', () => {
  let clock = new Date('2026-03-10T09:00:00Z');
  let path = '/';
  let visible = true;
  let uninstall: (() => void) | null = null;
  const install = () => {
    uninstall = installExpeditions({ now: () => clock, pathname: () => path, visible: () => visible, leaveHomeSettleMs: 400 });
  };
  const setVisible = (v: boolean) => {
    visible = v;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const fillSunbeam = () => {
    useProgress.getState().hatch();
    for (const h of addHabits(5)) completeHabit(h.id, { now: clock });
  };
  const x = () => useExpeditions.getState();
  const stored = () => localStorage.getItem(EXPEDITIONS_STORE_KEY);

  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    clock = new Date('2026-03-10T09:00:00Z');
    path = '/';
    visible = true;
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    vi.useRealTimers();
  });

  it('a real day: the first step packs a trip for the current world, and the full Sunbeam’s postcard rides along', () => {
    install();
    usePet.getState().setEnvironment('env-moonlight');
    fillSunbeam();
    const postcard = useProgress.getState().postcards.at(-1)!;
    expect(x().current).toMatchObject({ kind: 'trip', world: 'env-moonlight', postcardId: postcard.id, dateKey: '2026-03-10' });
    expect(phaseOf(x().current!)).toBe('packed');
    // The evolution's new home arrives before the bag sets off: the trip goes there.
    usePet.getState().setEnvironment('env-blossom');
    expect(x().current?.world).toBe('env-blossom');
  });

  it('sets off when the app is hidden and is home on an open 4+ hours later', () => {
    install();
    fillSunbeam();
    clock = new Date('2026-03-10T09:30:00Z');
    setVisible(false);
    expect(x().current?.departedAt).toBe(clock.getTime());
    clock = new Date('2026-03-10T13:00:00Z');
    setVisible(true);
    expect(x().current).not.toBeNull(); // 3.5h: still on its trip (and nothing on screen says so)
    setVisible(false);
    clock = new Date('2026-03-10T13:31:00Z');
    setVisible(true);
    expect(x().current).toBeNull();
    expect(x().stories).toHaveLength(1);
  });

  it('sets off when Home is left (after it settles); a quick remount of Home does not count', () => {
    install();
    useStage.getState().setView('home');
    fillSunbeam();
    // StrictMode-style remount: home → hidden → home within a tick.
    useStage.getState().setView('hidden');
    useStage.getState().setView('home');
    vi.advanceTimersByTime(1000);
    expect(x().current?.departedAt).toBeNull();
    // A real visit to Garden: home → hidden → garden.
    useStage.getState().setView('hidden');
    useStage.getState().setView('garden');
    vi.advanceTimersByTime(399);
    expect(x().current?.departedAt).toBeNull();
    vi.advanceTimersByTime(1);
    expect(x().current?.departedAt).toBe(clock.getTime());
    // Reaching Home again on a later day counts as an open.
    clock = new Date('2026-03-11T08:00:00Z');
    useStage.getState().setView('home');
    expect(x().stories).toHaveLength(1);
  });

  it('a tuck-in at night starts a dream; a daytime tuck-in does not', () => {
    install();
    clock = new Date('2026-03-10T13:00:00Z');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    expect(x().current).toBeNull();
    gameEvents.emit('care:done', { action: 'water', rewarded: true });
    expect(x().current).toBeNull();
    clock = new Date('2026-03-10T22:15:00Z');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    expect(x().current).toMatchObject({ kind: 'dream', postcardId: null });
    // Next morning: the dream is home.
    setVisible(false);
    clock = new Date('2026-03-11T07:45:00Z');
    setVisible(true);
    expect(x().stories[0]).toMatchObject({ kind: 'dream' });
  });

  it('persists across reloads', async () => {
    install();
    fillSunbeam();
    setVisible(false);
    const raw = stored();
    expect(raw).toContain('"kind":"trip"');
    const before = x().current;
    // "Reload": memory wiped, storage kept, store rehydrated.
    useExpeditions.setState(emptyExpeditions());
    localStorage.setItem(EXPEDITIONS_STORE_KEY, raw!);
    await useExpeditions.persist.rehydrate();
    expect(x().current).toEqual(before);
    expect(x().tripsTaken).toBe(1);
  });

  it('a page load sets a leftover packed bag off from when it packed and brings it home if due', () => {
    useExpeditions.getState().apply((d) => packTrip(d, TRIP, new Date('2026-03-10T08:00:00Z').getTime()));
    clock = new Date('2026-03-10T12:30:00Z');
    install();
    expect(x().current).toBeNull();
    expect(x().stories[0]).toMatchObject({ postcardId: 'pc-acorn' });
  });

  /** A step heard for today (the listener reads the day's Sunbeam ledger). */
  const step = (key = 'habit:x:2026-03-10') => {
    useProgress.getState().addSunbeamStep('2026-03-10', key, 3);
    gameEvents.emit('sunbeam:progress', { count: 1, goal: 3, dateKey: '2026-03-10' });
  };

  it('records nothing in Little Sprouts (session flag or route)', () => {
    install();
    useLittleSprouts.getState().startSession();
    step();
    gameEvents.emit('sunbeam:full', { dateKey: '2026-03-10', postcardId: 'pc-acorn' });
    clock = new Date('2026-03-10T22:30:00Z');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    setVisible(false);
    setVisible(true);
    expect(x().current).toBeNull();
    expect(stored()).toBeNull();
    useLittleSprouts.getState().endSession();

    path = '/little-sprouts/garden';
    step('habit:y:2026-03-10');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    expect(x().current).toBeNull();
    expect(stored()).toBeNull();

    // A trip that is away stays away while a child plays (no departures, no returns recorded).
    path = '/';
    clock = new Date('2026-03-10T09:00:00Z');
    step('habit:z:2026-03-10');
    expect(x().current?.kind).toBe('trip');
    setVisible(false);
    const away = stored();
    path = '/little-sprouts';
    clock = new Date('2026-03-12T09:00:00Z');
    setVisible(true);
    expect(stored()).toBe(away);
    expect(x().stories).toEqual([]);
  });

  it('is installed once and stops listening after uninstall', () => {
    install();
    expect(installExpeditions()).toBe(uninstall);
    uninstall!();
    uninstall = null;
    step();
    expect(x().current).toBeNull();
  });
});

/* ------------------------------------------------------------------ cards */

describe('cards', () => {
  // Stories batch: the return card opens once the story text (its own chunk) is here; load it up front.
  beforeAll(async () => {
    expect(await storyTextReady()).toBe(true);
  });
  let uninstall: (() => void) | null = null;
  let clock = new Date('2026-03-10T09:00:00Z');

  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-03-10T09:00:00Z'));
    clock = new Date('2026-03-10T09:00:00Z');
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    uninstall = installExpeditions({ now: () => clock, pathname: () => '/', visible: () => true });
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    cleanup();
    vi.useRealTimers();
  });

  const BANNED_VISIBLE = /\b(miss|missed|fail|failed|streak|lost|sad|lonely|alone|hurry|sorry)\b/i;
  const visibleText = () => document.body.textContent ?? '';

  /** Today's first (and only planned) step: it packs the bag and fills the Sunbeam at once. */
  const firstStep = () => {
    useProgress.getState().hatch();
    const [h] = addHabits(1);
    act(() => {
      completeHabit(h!.id, { now: clock });
    });
    return useProgress.getState().postcards.at(-1)!;
  };

  it('the day’s first step packs the bag: the packing card (its postcard rides along), and Escape closes it', async () => {
    render(createElement(MemoryRouter, null, createElement(CelebrationLayer)));
    const postcard = firstStep();
    expect(useExpeditions.getState().current?.postcardId).toBe(postcard.id);
    await advanceAndSettle(2400);
    const dialog = screen.getByRole('dialog', { name: 'Mallow packed a little bag!' });
    expect(dialog).toHaveTextContent('Back this afternoon with a story for you.'); // 09:00 + 4 h
    expect(dialog).toHaveTextContent('There’s a postcard in the bag, just for you.');
    expect(within(dialog).getByRole('button', { name: 'Have a lovely trip' })).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Keep it' })).toBeNull();
    expect(dialog).not.toHaveTextContent(POSTCARDS.find((p) => p.id === postcard.id)!.title); // still in the bag
    expect(dialog.className).toContain('z-[85]'); // above the step's toasts
    expect(BANNED_VISIBLE.test(visibleText())).toBe(false);
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(useStage.getState().queued).not.toContain('wave'); // Escape just closes
    expect(screen.queryByRole('dialog', { name: 'Mallow packed a little bag!' })).toBeNull();
  });

  it('the packing card waits for an evolution cinematic to finish', async () => {
    render(createElement(MemoryRouter, null, createElement(CelebrationLayer)));
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } }));
    firstStep();
    await advanceAndSettle(3000);
    expect(screen.queryByRole('dialog', { name: 'Mallow packed a little bag!' })).toBeNull();
    act(() => useStage.setState({ cinematic: null }));
    const button = screen.getByRole('button', { name: 'Have a lovely trip' });
    act(() => {
      fireEvent.click(button);
    });
    expect(useStage.getState().queued).toContain('wave'); // the companion waves goodbye
    expect(screen.queryByRole('button', { name: 'Have a lovely trip' })).toBeNull();
  });

  it('when a trip or dream is already away, the postcard shows right away (never held back)', async () => {
    clock = new Date('2026-03-10T21:00:00Z');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true }); // a dream is away
    render(createElement(MemoryRouter, null, createElement(CelebrationLayer)));
    act(() => gameEvents.emit('sunbeam:full', { dateKey: '2026-03-10', postcardId: 'pc-acorn' }));
    await advanceAndSettle(2400);
    const dialog = screen.getByRole('dialog', { name: 'Acorn hat' });
    expect(within(dialog).getByRole('button', { name: 'Keep it' })).toBeInTheDocument();
    expect(useExpeditions.getState().current?.kind).toBe('dream');
  });

  it('the return card: three panels (Next / Back / swipe / arrows), the postcard, then the keepsake', () => {
    // The third trip (keepsake), already home.
    useExpeditions.getState().apply((d) => tripHome({ ...d, tripsTaken: 2 }, '2026-03-10', 'env-greenhouse', 'pc-snail'));
    const exp = useExpeditions.getState().stories[0]!;
    const story = withText(storyById(exp.storyId)!)!;
    const keepsake = KEEPSAKES.find((k) => k.id === exp.keepsakeId)!;
    expect(keepsake.world).toBe('env-greenhouse');

    render(createElement(ExpeditionCard));
    expect(screen.queryByRole('dialog')).toBeNull(); // waits for a calm moment
    act(() => vi.advanceTimersByTime(1200));
    const dialog = screen.getByRole('dialog', { name: 'Mallow is home!' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Next' })); // focus moves into the card
    expect(dialog).toHaveTextContent('Back from the Rainy greenhouse');
    expect(dialog).toHaveTextContent(fillName(story.panels[0].text, 'Mallow'));

    const next = () =>
      act(() => {
        fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
      });
    const settle = () => act(() => vi.advanceTimersByTime(600));
    next();
    settle();
    expect(dialog).toHaveTextContent(fillName(story.panels[1].text, 'Mallow'));
    expect(dialog).not.toHaveTextContent(fillName(story.panels[0].text, 'Mallow'));
    expect(dialog.querySelectorAll('#xp-step')).toHaveLength(1); // the dialog's description is the page on screen
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Back' }));
    });
    settle();
    expect(dialog).toHaveTextContent(fillName(story.panels[0].text, 'Mallow'));
    act(() => {
      fireEvent.keyDown(window, { key: 'ArrowRight' });
    });
    settle();
    expect(dialog).toHaveTextContent(fillName(story.panels[1].text, 'Mallow'));
    // Swipe left on the story → the next panel.
    const region = dialog.querySelector('[aria-live="polite"]')!;
    act(() => {
      fireEvent.pointerDown(region, { clientX: 300, clientY: 200 });
      fireEvent.pointerUp(region, { clientX: 180, clientY: 210 });
    });
    settle();
    expect(dialog).toHaveTextContent(fillName(story.panels[2].text, 'Mallow'));
    next();
    settle();
    expect(dialog).toHaveTextContent('A postcard for you');
    expect(dialog).toHaveTextContent('A slow friend'); // pc-snail
    next();
    settle();
    expect(dialog).toHaveTextContent('A keepsake for the shelf');
    expect(dialog).toHaveTextContent(keepsake.name);
    expect(BANNED_VISIBLE.test(visibleText())).toBe(false);
    // The keepsake was on the shelf from the moment the trip came home.
    expect(useExpeditions.getState().keepsakes.map((k) => k.id)).toEqual([keepsake.id]);

    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Thank you, Mallow!' }));
    });
    expect(useExpeditions.getState().stories).toEqual([]);
    expect(useExpeditions.getState().history[0]).toMatchObject({ id: exp.id });
    expect(useExpeditions.getState().storiesSeen).toEqual([exp.storyId]);
    expect(useStage.getState().queued).toContain('happy'); // the companion is pleased you listened
    expect(screen.queryByRole('dialog', { name: 'Mallow is home!' })).toBeNull();
  });

  it('a dream story has no postcard; Escape closes it and keeps it in history', () => {
    clock = new Date('2026-03-10T22:00:00Z');
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    clock = new Date('2026-03-11T08:00:00Z');
    useExpeditions.getState().apply((d) => comeHome(d, at('2026-03-11T08:00:00Z')));
    render(createElement(ExpeditionCard));
    act(() => vi.advanceTimersByTime(1200));
    const dialog = screen.getByRole('dialog', { name: 'Mallow had a dream' });
    expect(dialog).toHaveTextContent('Good morning!');
    for (let i = 0; i < 2; i += 1) {
      act(() => {
        fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
      });
      act(() => vi.advanceTimersByTime(600));
    }
    // Panel 3 is the last step: no postcard for dreams.
    expect(within(dialog).getByRole('button', { name: 'Thank you, Mallow!' })).toBeInTheDocument();
    expect(dialog).not.toHaveTextContent('A postcard for you');
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(useExpeditions.getState().stories).toEqual([]);
    expect(useExpeditions.getState().history[0]?.kind).toBe('dream');
  });

  it('the return card never shows during the first-run tour, over another dialog, or while a trip is only away', () => {
    // Away (not home yet): nothing on screen at all — no countdown, no empty island.
    useExpeditions.getState().apply((d) => depart(packTrip(d, TRIP, at('2026-03-10T08:00:00Z').now), at('2026-03-10T08:30:00Z')));
    const { unmount } = render(createElement(ExpeditionCard));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();
    unmount();

    useExpeditions.getState().apply((d) => comeHome(d, at('2026-03-10T13:00:00Z')));
    useProfile.setState({ tutorialDone: false });
    render(createElement(ExpeditionCard));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();

    // Another modal (e.g. the fresh-start dialog) is open: wait for it.
    const other = document.createElement('div');
    other.setAttribute('aria-modal', 'true');
    document.body.appendChild(other);
    act(() => useProfile.setState({ tutorialDone: true }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog', { name: 'Mallow is home!' })).toBeNull();
    other.remove();
    act(() => vi.advanceTimersByTime(1200));
    expect(screen.getByRole('dialog', { name: 'Mallow is home!' })).toBeInTheDocument();
  });

  it('never shows the return card in Little Sprouts', () => {
    useExpeditions.getState().apply((d) => tripHome(d, '2026-03-10'));
    useLittleSprouts.getState().startSession();
    render(createElement(ExpeditionCard));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the keepsake shelf lists keepsakes and past trips (read again), and stays out of Little Sprouts', () => {
    useExpeditions.getState().apply((d) => {
      let next = tripHome({ ...d, tripsTaken: 2 }, '2026-03-10', 'env-blossom', 'pc-bee');
      next = tellStory(next, next.stories[0]!.id, at('2026-03-10T16:00:00Z').now);
      return next;
    });
    const told = useExpeditions.getState().history[0]!;
    const story = withText(storyById(told.storyId)!)!;
    const keepsake = KEEPSAKES.find((k) => k.id === told.keepsakeId)!;
    const { unmount } = render(createElement(KeepsakeShelf));
    expect(screen.getByRole('heading', { name: 'Keepsake shelf' })).toBeInTheDocument();
    expect(screen.getByText(`1 of ${KEEPSAKES.length} keepsakes found`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `${keepsake.name}, look closer` })).toBeInTheDocument();
    expect(screen.getAllByText('Still out there')).toHaveLength(KEEPSAKES.length - 1);
    expect(screen.getByText('3 trips · 0 dreams')).toBeInTheDocument();
    const row = screen.getByRole('button', { name: new RegExp(story.title) });
    expect(row).toHaveAttribute('aria-expanded', 'false');
    act(() => {
      fireEvent.click(row);
    });
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(fillName(story.panels[2].text, 'Mallow'))).toBeInTheDocument();
    expect(BANNED_VISIBLE.test(visibleText())).toBe(false);
    unmount();

    useLittleSprouts.getState().startSession();
    const { container } = render(createElement(KeepsakeShelf));
    expect(container).toBeEmptyDOMElement();
  });
});
