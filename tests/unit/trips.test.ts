/**
 * Trips batch: any day with a step packs a bag (not the hatch's own ray), undoing the day's only step before it sets
 * off un-packs it, a full Sunbeam's postcard rides along (or shows on the classic card), the return time in words,
 * the first trip's reminder offer, the mailbox (stories wait after the first week; Read later; the Today notice; the
 * island mailbox's flag), repeats shrink to one page, a tuck-in while a trip is out, the night start, v1 saves, and
 * every new line's copy.
 */
import { createElement, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { gameEvents } from '@/game/core/events';
import { TRIP_STORIES } from '@/game/rules/expeditionStories';
import { tripPlaceById } from '@/game/rules/tripPlaces';
import { POSTCARDS } from '@/game/rules/postcards';
import {
  attachPostcard,
  AUTO_OPEN_STORIES,
  comeHome,
  depart,
  HATCH_STEP_KEY,
  installExpeditions,
  isRepeat,
  openMailbox,
  opensByItself,
  packTrip,
  postcardRides,
  readLater,
  RETURN_AFTER_MS,
  returnBand,
  settleStaleTrip,
  startDream,
  tellStory,
  tripSteps,
  unpackTrip,
  type Clock,
} from '@/game/services/expeditions';
import { completeHabit, undoHabit } from '@/game/services/habitService';
import { logMood } from '@/game/services/moodService';
import { grant } from '@/game/services/progression';
import { noteWake } from '@/game/services/presence';
import { useStage } from '@/game/scene/stageStore';
import { buildMailboxFlag3D } from '@/game/world/mailboxFlag';
import { storyTextReady, storyWithText } from '@/game/services/storyText';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { CoachMarks } from '@/features/home/CoachMarks';
import { ExpeditionCard } from '@/features/home/ExpeditionCard';
import { TRIP_COPY } from '@/features/home/lines/trips';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import {
  emptyExpeditions,
  EXPEDITIONS_PERSIST,
  normalizeExpeditions,
  useExpeditions,
  type ExpeditionData,
} from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { __resetDisclosure } from '@/features/disclosure/unlocks';
import { setHost } from '@/features/home/moments/host';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
// moment batch: one celebration at a time
import { GAP_MS } from '@/features/home/moments/sequence';

// motion runs exit animations on jsdom's own animation frames, which don't follow fake timers (see expeditions.test).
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

const SLEEP = { bedtimeHour: 22, wakeHour: 7 };
const DAY = '2026-03-10';

/** A clock in UTC (tests run with timeZone 'UTC'). */
function at(iso: string): Clock {
  const d = new Date(iso);
  return { now: d.getTime(), today: iso.slice(0, 10), hour: d.getUTCHours() + d.getUTCMinutes() / 60, sleep: SLEEP };
}

const pack = (d: ExpeditionData, day = DAY, world = 'env-meadow', postcardId: string | null = null) =>
  packTrip(d, { dateKey: day, world, postcardId }, at(`${day}T09:00:00Z`).now);

/** A trip packed, set off and home (its story waiting in the mailbox). */
function home(d: ExpeditionData, day: string, world = 'env-meadow', postcardId: string | null = 'pc-acorn'): ExpeditionData {
  return comeHome(depart(pack(d, day, world, postcardId), at(`${day}T10:00:00Z`)), at(`${day}T15:00:00Z`));
}

/** `n` stories already told (the first week of stories is over at AUTO_OPEN_STORIES). */
function toldStories(n: number): ExpeditionData {
  let d = emptyExpeditions();
  for (let i = 1; i <= n; i += 1) {
    const day = `2026-02-${String(i).padStart(2, '0')}`;
    d = home(d, day, 'env-meadow', POSTCARDS[i]!.id);
    d = tellStory(d, d.stories.at(-1)!.id, at(`${day}T16:00:00Z`).now);
  }
  return d;
}

/* ------------------------------------------------------------- pure rules */

// Story words load in their own chunk (stories batch): the cards wait for them, so load them once up front.
beforeAll(async () => {
  await storyTextReady();
});

describe('pure rules', () => {
  it('counts every Sunbeam step of the day except the hatch’s head start', () => {
    expect(tripSteps([])).toBe(0);
    expect(tripSteps([HATCH_STEP_KEY])).toBe(0);
    expect(tripSteps([HATCH_STEP_KEY, 'habit:a:2026-03-10'])).toBe(1);
    expect(tripSteps(['mood:2026-03-10', 'focus:f1'])).toBe(2);
  });

  it('packs a bag with no postcard; a full Sunbeam attaches one to that day’s packed or away bag only', () => {
    const packed = pack(emptyExpeditions());
    expect(packed.current).toMatchObject({ kind: 'trip', postcardId: null, tripNumber: 1, dateKey: DAY });
    const withCard = attachPostcard(packed, DAY, 'pc-acorn');
    expect(withCard.current?.postcardId).toBe('pc-acorn');
    expect(postcardRides(withCard, DAY, 'pc-acorn')).toBe(true);
    // Away still counts; another day, a second postcard, or a bag already carrying one (a v1 save) do not.
    const away = depart(packed, at(`${DAY}T10:00:00Z`));
    expect(attachPostcard(away, DAY, 'pc-acorn').current?.postcardId).toBe('pc-acorn');
    expect(attachPostcard(packed, '2026-03-11', 'pc-acorn')).toBe(packed);
    expect(attachPostcard(withCard, DAY, 'pc-snail')).toBe(withCard);
    // Already home: nothing rides (the classic postcard card shows it).
    const back = comeHome(away, at(`${DAY}T15:00:00Z`));
    expect(attachPostcard(back, DAY, 'pc-acorn')).toBe(back);
    expect(postcardRides(back, DAY, 'pc-acorn')).toBe(false);
    // A dream never carries one.
    const dream = startDream(emptyExpeditions(), 'env-meadow', at(`${DAY}T21:00:00Z`));
    expect(attachPostcard(dream, DAY, 'pc-acorn')).toBe(dream);
  });

  it('un-packs quietly before the bag sets off (the same trip and story pack again), never after', () => {
    // Two earlier meadow trips, their stories told (stories are picked untold-first).
    const told = [TRIP_STORIES['env-meadow'][0]!.id, TRIP_STORIES['env-meadow'][1]!.id];
    const before: ExpeditionData = { ...emptyExpeditions(), tripsTaken: 4, tripsByWorld: { 'env-meadow': 2 }, storiesSeen: told };
    const packed = pack(before);
    expect(packed.current).toMatchObject({ tripNumber: 5, storyId: TRIP_STORIES['env-meadow'][2]!.id });
    const undone = unpackTrip(packed, DAY);
    expect(undone).toEqual(before);
    expect(pack(undone)).toEqual(packed);
    expect(unpackTrip(packed, '2026-03-11')).toBe(packed); // another day's step
    const away = depart(packed, at(`${DAY}T10:00:00Z`));
    expect(unpackTrip(away, DAY)).toBe(away); // set off: nothing is taken back
    const first = pack(emptyExpeditions());
    expect(unpackTrip(first, DAY)).toEqual(emptyExpeditions());
  });

  it('a waiting story never blocks the next bag, and never expires', () => {
    let d = home(emptyExpeditions(), '2026-03-09');
    d = readLater(d, d.stories[0]!.id, at('2026-03-09T16:00:00Z').now);
    d = pack(d, DAY);
    expect(d.current?.kind).toBe('trip');
    expect(d.stories).toHaveLength(1);
    // A year later it's still in the mailbox.
    d = comeHome(depart(d, at(`${DAY}T10:00:00Z`)), at('2027-03-10T09:00:00Z'));
    expect(d.stories.map((s) => s.dateKey)).toEqual(['2026-03-09', DAY]);
  });

  it('a bag still packed from an earlier day set off when it packed, so a new day brings it home', () => {
    const packed = pack(emptyExpeditions(), '2026-03-09');
    expect(settleStaleTrip(packed, at(`2026-03-09T23:00:00Z`))).toBe(packed); // same day: still packed
    const settled = settleStaleTrip(packed, at(`${DAY}T00:30:00Z`));
    expect(settled.current?.departedAt).toBe(packed.current!.packedAt);
    const back = comeHome(settled, at(`${DAY}T00:30:00Z`));
    expect(back.current).toBeNull();
    expect(back.stories).toHaveLength(1);
    expect(pack(back).current?.tripNumber).toBe(2); // today's bag packs
  });

  it('Read later keeps a story in the mailbox, untold; the first week of stories opens by itself', () => {
    const d = home(emptyExpeditions(), DAY);
    const id = d.stories[0]!.id;
    expect(opensByItself(d, d.stories[0]!)).toBe(true);
    const later = readLater(d, id, 123);
    expect(later.stories[0]).toMatchObject({ id, readLaterAt: 123, toldAt: null });
    expect(later.history).toEqual([]);
    expect(later.storiesSeen).toEqual([]);
    expect(readLater(later, id, 456)).toBe(later);
    expect(opensByItself(later, later.stories[0]!)).toBe(false);
    // Telling it later works as ever (toldAt goes from null to a time: the "find" moment).
    const told = tellStory(later, id, 789);
    expect(told.history[0]).toMatchObject({ id, toldAt: 789 });
    // After AUTO_OPEN_STORIES told stories, a new one waits.
    const week = toldStories(AUTO_OPEN_STORIES - 1);
    const seventh = home(week, DAY);
    expect(opensByItself(seventh, seventh.stories[0]!)).toBe(true);
    const eighth = home(tellStory(seventh, seventh.stories[0]!.id, 1), '2026-03-11');
    expect(eighth.history).toHaveLength(AUTO_OPEN_STORIES);
    expect(opensByItself(eighth, eighth.stories[0]!)).toBe(false);
  });

  it('a story told before is a repeat', () => {
    const d = home(emptyExpeditions(), DAY);
    expect(isRepeat(d, d.stories[0]!)).toBe(false);
    const told = tellStory(d, d.stories[0]!.id, 1);
    expect(isRepeat(told, { storyId: d.stories[0]!.storyId })).toBe(true);
  });

  it('says when the bag is back from RETURN_AFTER_MS and the local hour', () => {
    expect(RETURN_AFTER_MS).toBe(4 * 3_600_000);
    expect(returnBand(2)).toBe('morning'); // small hours
    expect(returnBand(6)).toBe('lunch');
    expect(returnBand(8)).toBe('lunch');
    expect(returnBand(9)).toBe('afternoon');
    expect(returnBand(13)).toBe('afternoon');
    expect(returnBand(16.5)).toBe('evening');
    expect(returnBand(17)).toBe('evening');
    expect(returnBand(17.5)).toBe('morning');
    expect(returnBand(23)).toBe('morning');
  });
});

/* -------------------------------------------------------------- the store */

describe('saved shape v2', () => {
  it('keeps "Read later" on waiting stories only, and loads a v1 save unchanged', async () => {
    const d = readLater(home(emptyExpeditions(), DAY), home(emptyExpeditions(), DAY).stories[0]!.id, 5);
    const n = normalizeExpeditions(JSON.parse(JSON.stringify(d)));
    expect(n.stories[0]?.readLaterAt).toBe(5);
    expect(normalizeExpeditions({ ...d, history: [{ ...d.stories[0], toldAt: 9 }], stories: [] }).history[0]).not.toHaveProperty('readLaterAt');
    expect(EXPEDITIONS_PERSIST.version).toBe(3); // explore: trips carry their island place (v3)

    // A v1 save (5ce3fec): a trip away with its postcard, and a story waiting.
    const v1 = home(emptyExpeditions(), '2026-03-08', 'env-greenhouse', 'pc-snail');
    const away = depart(packTrip(v1, { dateKey: '2026-03-09', world: 'env-meadow', postcardId: 'pc-acorn' }, at('2026-03-09T09:00:00Z').now), at('2026-03-09T10:00:00Z'));
    const migrated = EXPEDITIONS_PERSIST.migrate(JSON.parse(JSON.stringify(away)), 1);
    expect(migrated).toEqual(normalizeExpeditions(away));
    expect(migrated.current?.postcardId).toBe('pc-acorn');
    // It behaves as before: home on a later day with that postcard; a new full Sunbeam never replaces it.
    expect(attachPostcard(migrated, '2026-03-09', 'pc-bee')).toBe(migrated);
    const back = comeHome(migrated, at('2026-03-10T08:00:00Z'));
    expect(back.stories.map((s) => s.postcardId)).toEqual(['pc-snail', 'pc-acorn']);
  });
});

/* -------------------------------------------------------------- listeners */

function resetWorld() {
  gameEvents.clear();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, motion: 'reduced' });
  useSettings.getState().setNotifications({ calendarReminderAt: undefined, calendarNudgeDismissed: undefined, reminderTime: '09:00' });
  useProgress.getState().reset();
  useHabits.getState().reset();
  useProfile.getState().reset();
  usePet.getState().reset();
  useExpeditions.getState().reset();
  useStage.setState({ view: 'hidden', cinematic: null, queued: [] });
  usePetLineStore.setState({ text: null });
  localStorage.clear();
}

const addHabits = (n: number, lowEnergy?: string) =>
  Array.from({ length: n }, (_, i) =>
    useHabits.getState().addHabit({
      title: `Step ${i}`,
      emoji: '💧',
      category: 'hydration',
      size: 'small',
      timeOfDay: 'anytime',
      schedule: { kind: 'daily' },
      ...(lowEnergy ? { lowEnergy } : {}),
    }),
  );

describe('listeners: any day with a step packs a bag', () => {
  let clock = new Date(`${DAY}T09:00:00Z`);
  let visible = true;
  let uninstall: (() => void) | null = null;
  const install = () => {
    uninstall = installExpeditions({ now: () => clock, pathname: () => '/', visible: () => visible, leaveHomeSettleMs: 400 });
  };
  const setVisible = (v: boolean) => {
    visible = v;
    document.dispatchEvent(new Event('visibilitychange'));
  };
  const x = () => useExpeditions.getState();

  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    clock = new Date(`${DAY}T09:00:00Z`);
    visible = true;
    useProgress.getState().hatch();
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    vi.useRealTimers();
  });

  it('a partial day (1 of 3) packs a bag; the full Sunbeam later puts its postcard in it', () => {
    install();
    const [a, b, c] = addHabits(3);
    completeHabit(a!.id, { now: clock });
    expect(x().current).toMatchObject({ kind: 'trip', dateKey: DAY, postcardId: null, tripNumber: 1 });
    completeHabit(b!.id, { now: clock });
    expect(x().tripsTaken).toBe(1); // one bag a day
    completeHabit(c!.id, { now: clock });
    const postcard = useProgress.getState().postcards.at(-1)!;
    expect(x().current?.postcardId).toBe(postcard.id);
  });

  it('on the hatch day the hatch alone packs nothing; the first step after it does', () => {
    install();
    const [a] = addHabits(2);
    grant(HATCH_STEP_KEY, { xp: 5, dew: 1, reason: 'bonus', dateKey: DAY, sunbeamGoalExtra: 1 });
    useProgress.getState().hatch();
    expect(x().current).toBeNull();
    completeHabit(a!.id, { now: clock });
    expect(x().current).toMatchObject({ kind: 'trip', postcardId: null });
  });

  it('a tiny version counts as a step', () => {
    install();
    const [a] = addHabits(1, 'One sip');
    completeHabit(a!.id, { lowEnergy: true, now: clock });
    expect(x().current?.kind).toBe('trip');
  });

  it('a mood check-in counts as a step', () => {
    install();
    addHabits(2);
    logMood({ mood: 'calm', now: clock });
    expect(x().current?.kind).toBe('trip');
  });

  it('undoing the day’s only step before the bag sets off un-packs it; doing it again packs the same bag', () => {
    install();
    const [a] = addHabits(1);
    completeHabit(a!.id, { now: clock });
    const packed = x().current!;
    expect(packed.postcardId).not.toBeNull(); // one planned step: it filled the Sunbeam too
    undoHabit(a!.id, { now: clock });
    expect(x().current).toBeNull();
    expect(x().tripsTaken).toBe(0);
    completeHabit(a!.id, { now: clock });
    expect(x().current).toEqual({ ...packed, packedAt: x().current!.packedAt }); // same trip, story and postcard
  });

  it('once the bag has set off, an undo takes nothing back', () => {
    install();
    const [a] = addHabits(2);
    completeHabit(a!.id, { now: clock });
    setVisible(false);
    setVisible(true);
    undoHabit(a!.id, { now: clock });
    expect(x().current).toMatchObject({ kind: 'trip' });
    expect(x().current?.departedAt).not.toBeNull();
  });

  it('a step on another day (a focus session that ended yesterday) never packs today’s bag', () => {
    install();
    useProgress.getState().addSunbeamStep('2026-03-09', 'focus:f1', 2);
    gameEvents.emit('sunbeam:progress', { count: 1, goal: 2, dateKey: '2026-03-09' });
    expect(x().current).toBeNull();
  });

  it('a bag left packed across midnight comes home when the new day begins, and today’s step packs a new one', () => {
    install();
    clock = new Date('2026-03-09T21:00:00Z');
    const [a] = addHabits(2);
    completeHabit(a!.id, { now: clock });
    expect(x().current?.dateKey).toBe('2026-03-09');
    clock = new Date(`${DAY}T07:30:00Z`);
    act(() => noteWake()); // lifecycle.ts: a new day while the app is open
    expect(x().current).toBeNull();
    expect(x().stories).toHaveLength(1);
    completeHabit(a!.id, { now: clock });
    expect(x().current).toMatchObject({ dateKey: DAY, tripNumber: 2 });
  });

  it('a step never brings today’s own bag home mid-visit; a bag still out from yesterday comes home first', () => {
    install();
    const [a, b] = addHabits(2);
    completeHabit(a!.id, { now: clock });
    setVisible(false); // sets off at 09:00
    setVisible(true);
    clock = new Date(`${DAY}T14:00:00Z`); // due, but this visit began before it was
    completeHabit(b!.id, { now: clock });
    expect(x().current?.dateKey).toBe(DAY); // still out: it comes home on the next open
    // Yesterday's bag, still out at today's first step (no open since midnight): home first, then today's packs.
    clock = new Date('2026-03-11T00:05:00Z');
    completeHabit(a!.id, { now: clock });
    expect(x().stories.map((s) => s.dateKey)).toEqual([DAY]);
    expect(x().current).toMatchObject({ dateKey: '2026-03-11', tripNumber: 2 });
  });

  it('one at a time: with a dream out, a step packs nothing and the full Sunbeam keeps its classic card', () => {
    install();
    clock = new Date(`${DAY}T22:30:00Z`);
    gameEvents.emit('care:done', { action: 'tuck', rewarded: true });
    expect(x().current?.kind).toBe('dream');
    const [a] = addHabits(1);
    completeHabit(a!.id, { now: clock });
    expect(x().current?.kind).toBe('dream');
    const postcard = useProgress.getState().postcards.at(-1)!;
    expect(postcardRides(x(), DAY, postcard.id)).toBe(false);
  });

});

/* ------------------------------------------------------------------ cards */

describe('cards', () => {
  let uninstall: (() => void) | null = null;
  let clock = new Date(`${DAY}T09:00:00Z`);

  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date(`${DAY}T09:00:00Z`));
    clock = new Date(`${DAY}T09:00:00Z`);
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    useProgress.getState().hatch();
    uninstall = installExpeditions({ now: () => clock, pathname: () => '/', visible: () => true });
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    cleanup();
    vi.useRealTimers();
  });

  const BANNED_VISIBLE = /\b(miss|missed|fail|failed|streak|lost|sad|lonely|alone|hurry|sorry|later today)\b/i;
  const celebrations = () => render(createElement(MemoryRouter, null, createElement(CelebrationLayer)));
  const step = (id: string) =>
    act(() => {
      completeHabit(id, { now: clock });
    });

  it('a partial day: the packing card says when Mallow is back, with no postcard and no Dewdrops yet', async () => {
    celebrations();
    const [a, b, c] = addHabits(3);
    step(a!.id);
    await advanceAndSettle(2400);
    const dialog = screen.getByRole('dialog', { name: 'Mallow packed a little bag!' });
    expect(dialog).toHaveTextContent('Your first tiny step today');
    expect(dialog).toHaveTextContent('Back this afternoon with a story for you.');
    expect(dialog).not.toHaveTextContent('postcard');
    expect(dialog).not.toHaveTextContent('+15');
    expect(dialog).not.toHaveTextContent(/come back later/i);
    expect(BANNED_VISIBLE.test(dialog.textContent ?? '')).toBe(false);
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Have a lovely trip' }));
    });
    // The later steps: no second packing card; the one that fills the Sunbeam brings the ride-along card.
    step(b!.id);
    await advanceAndSettle(2400);
    expect(screen.queryByRole('dialog')).toBeNull();
    step(c!.id);
    await advanceAndSettle(2400);
    const ride = screen.getByRole('dialog', { name: 'The postcard is in the bag' });
    expect(ride).toHaveTextContent('Today’s Sunbeam is full!');
    expect(ride).toHaveTextContent('Mallow put it in the little bag. It comes home with the story.');
    expect(ride).toHaveTextContent('+15');
    const postcard = POSTCARDS.find((p) => p.id === useProgress.getState().postcards.at(-1)!.id)!;
    expect(ride).not.toHaveTextContent(postcard.title); // still a surprise
    act(() => {
      fireEvent.click(within(ride).getByRole('button', { name: 'Close' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('today’s bag already home: the full Sunbeam shows the classic postcard card', async () => {
    celebrations();
    const [a, b] = addHabits(2);
    step(a!.id);
    await advanceAndSettle(2400);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Have a lovely trip' }));
    });
    // Away, then home 5 hours later (its story in the mailbox).
    act(() => useExpeditions.getState().apply((d) => comeHome(depart(d, at(`${DAY}T09:10:00Z`)), at(`${DAY}T14:30:00Z`))));
    clock = new Date(`${DAY}T14:30:00Z`);
    step(b!.id);
    // moment batch: this step also levels up: the level-up banner takes its turn first (2.7 s), then a calm gap
    await advanceAndSettle(2400 + 2700 + GAP_MS + 400);
    const postcard = POSTCARDS.find((p) => p.id === useProgress.getState().postcards.at(-1)!.id)!;
    const card = screen.getByRole('dialog', { name: postcard.title });
    expect(within(card).getByRole('button', { name: 'Keep it' })).toBeInTheDocument();
    expect(useExpeditions.getState().stories[0]?.postcardId).toBeNull();
  });

  it('an undo before the card shows: the bag un-packs quietly and no card comes up', () => {
    celebrations();
    const [a] = addHabits(2);
    step(a!.id);
    act(() => {
      undoHabit(a!.id, { now: clock });
    });
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useExpeditions.getState().current).toBeNull();
  });

  it('the first packing card ever offers a hello tomorrow (the calendar flow, no "Not now"); never on trip 2', async () => {
    celebrations();
    const [a] = addHabits(2);
    step(a!.id);
    await advanceAndSettle(2400);
    const dialog = screen.getByRole('dialog', { name: 'Mallow packed a little bag!' });
    const offer = within(dialog).getByTestId('trip-reminder-offer');
    expect(offer).toHaveTextContent('Want a hello from Mallow tomorrow morning?');
    expect(within(dialog).queryByRole('button', { name: /not now/i })).toBeNull();
    await act(async () => {
      fireEvent.click(within(offer).getByRole('button', { name: 'Set it up' }));
    });
    await act(async () => {
      await vi.dynamicImportSettled();
    });
    const file = within(offer).getByRole('link', { name: /Add to my calendar/ });
    expect(file).toHaveAttribute('href', '/reminders/daily-0900.ics');
    file.addEventListener('click', (e) => e.preventDefault()); // (jsdom can't follow it; the handler is what counts)
    act(() => {
      fireEvent.click(file);
    });
    expect(useSettings.getState().notifications.calendarReminderAt).toBe('09:00');
    expect(offer).toHaveTextContent(/Sent to your calendar/); // the card keeps its confirmation in view
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Have a lovely trip' }));
    });
    expect(useSettings.getState().notifications.calendarNudgeDismissed).toBeUndefined(); // closing just skips
  });

  it('no reminder offer once one was added, after the Today nudge was dismissed, or on later trips', async () => {
    useSettings.getState().setNotifications({ calendarNudgeDismissed: true });
    celebrations();
    const [a] = addHabits(2);
    step(a!.id);
    await advanceAndSettle(2400);
    expect(screen.queryByTestId('trip-reminder-offer')).toBeNull();
  });

  it('at night the bag is back by morning; a tuck-in while it’s packed says its story comes in the morning', async () => {
    clock = new Date(`${DAY}T21:00:00Z`);
    vi.setSystemTime(clock);
    useExpeditions.getState().apply((d) => ({ ...d, tripsTaken: 3 }));
    celebrations();
    const [a] = addHabits(2);
    step(a!.id);
    await advanceAndSettle(2400);
    expect(screen.getByRole('dialog', { name: 'Mallow packed a little bag!' })).toHaveTextContent('Back by morning with a story for you.');
    expect(screen.queryByTestId('trip-reminder-offer')).toBeNull(); // trip 4
  });
});

/* ---------------------------------------------------------- the mailbox */

describe('the mailbox', () => {
  let uninstall: (() => void) | null = null;

  beforeEach(() => {
    resetWorld();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date(`${DAY}T16:00:00Z`));
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    uninstall = installExpeditions({ now: () => new Date(`${DAY}T16:00:00Z`), pathname: () => '/', visible: () => true });
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    cleanup();
    vi.useRealTimers();
  });

  /** Home's Today sheet slot plus the story card. */
  const homeCards = () =>
    render(createElement('div', null, createElement('div', { id: 'tc-today-notice', 'data-testid': 'slot' }), createElement(ExpeditionCard)));
  const waiting = (d: ExpeditionData) => act(() => useExpeditions.getState().apply(() => d));

  it('the first week of stories opens by itself; Read later keeps it waiting behind a Today notice', () => {
    waiting(home(emptyExpeditions(), DAY));
    homeCards();
    act(() => vi.advanceTimersByTime(1200));
    const dialog = screen.getByRole('dialog', { name: 'Mallow is home!' });
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Read later' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    const story = useExpeditions.getState().stories[0]!;
    expect(story).toMatchObject({ toldAt: null });
    expect(story.readLaterAt).toEqual(expect.any(Number));
    expect(useExpeditions.getState().history).toEqual([]);
    // It doesn't open by itself again; the notice waits in the Today sheet.
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();
    const notice = within(screen.getByTestId('slot')).getByTestId('mailbox-notice');
    // explore: the notice names where the trip went
    expect(notice).toHaveTextContent(`Mallow is back from ${tripPlaceById(story.place)!.from}. Its story is in the mailbox.`);
    act(() => {
      fireEvent.click(within(notice).getByRole('button', { name: 'Read it' }));
    });
    const again = screen.getByRole('dialog', { name: 'Mallow is home!' });
    expect(within(again).getByText('Page 1 of 4')).toBeInTheDocument(); // three panels and the postcard
    for (let i = 0; i < 4; i += 1) {
      act(() => {
        fireEvent.click(within(again).getByRole('button', { name: /^(Next|Thank you, Mallow!)$/ }));
      });
      act(() => vi.advanceTimersByTime(600));
    }
    expect(useExpeditions.getState().stories).toEqual([]);
    expect(useExpeditions.getState().history[0]?.toldAt).toEqual(expect.any(Number));
  });

  it('after the first week a home story waits: no modal on Home, the notice and the island mailbox open it', () => {
    let d = toldStories(AUTO_OPEN_STORIES);
    d = home(d, DAY, 'env-woodland', null);
    waiting(d);
    homeCards();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByTestId('mailbox-notice')).toBeInTheDocument();
    // A tap on the island's mailbox (WorldCanvas → openMailbox) opens it too.
    act(() => {
      expect(openMailbox()).toBe(true);
    });
    const dialog = screen.getByRole('dialog', { name: 'Mallow is home!' });
    // No postcard rode along (its Sunbeam never filled): three panels and done.
    expect(within(dialog).getByText('Page 1 of 3')).toBeInTheDocument();
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' }); // closed = told
    });
    expect(useExpeditions.getState().stories).toEqual([]);
    expect(openMailbox()).toBe(false); // nothing waiting: the 3D mailbox just wiggles
  });

  it('two waiting stories: the notice counts them, and the oldest opens first', () => {
    let d = toldStories(AUTO_OPEN_STORIES);
    d = home(d, '2026-03-08');
    d = home(d, '2026-03-09');
    waiting(d);
    homeCards();
    const first = useExpeditions.getState().stories[0]!;
    expect(screen.getByTestId('mailbox-notice')).toHaveTextContent(`Mallow has 2 stories in the mailbox, the first from ${tripPlaceById(first.place)!.from}.`);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Read it' }));
    });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close the story' }));
    });
    expect(useExpeditions.getState().history.at(-1)?.dateKey).toBe('2026-03-08');
    expect(screen.getByTestId('mailbox-notice')).toHaveTextContent('Its story is in the mailbox.');
  });

  it('a repeat story is one short page (plus its postcard): two taps instead of five', () => {
    let d = toldStories(AUTO_OPEN_STORIES);
    const meadow = TRIP_STORIES['env-meadow'];
    // Every meadow story told once: the next meadow trip repeats the first.
    d = { ...d, tripsByWorld: { 'env-meadow': meadow.length }, storiesSeen: [...new Set([...d.storiesSeen, ...meadow.map((s) => s.id)])] };
    d = home(d, DAY, 'env-meadow', 'pc-acorn');
    const e = d.stories[0]!;
    expect(isRepeat(d, e)).toBe(true);
    const story = storyWithText(e)!; // the words load in their own chunk (stories batch)
    waiting(d);
    homeCards();
    act(() => {
      openMailbox();
    });
    const dialog = screen.getByRole('dialog', { name: 'Mallow is home!' });
    expect(within(dialog).getByText('Page 1 of 2')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(`${story.title}: it happened again. I didn’t mind.`);
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Next' }));
    });
    act(() => vi.advanceTimersByTime(600));
    expect(dialog).toHaveTextContent('A postcard for you');
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Thank you, Mallow!' }));
    });
    expect(useExpeditions.getState().stories).toEqual([]);
  });

  it('dreams follow the same rules: a waiting dream, Read later, and a repeat dream on one page', () => {
    let d = toldStories(AUTO_OPEN_STORIES);
    d = startDream(d, 'env-meadow', at('2026-03-09T22:00:00Z'));
    d = comeHome(d, at(`${DAY}T08:00:00Z`));
    const dream = d.stories[0]!;
    d = { ...d, storiesSeen: [...d.storiesSeen, dream.storyId] };
    waiting(d);
    homeCards();
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Read it' }));
    });
    const dialog = screen.getByRole('dialog', { name: 'Mallow had a dream' });
    expect(within(dialog).getByText('Page 1 of 1')).toBeInTheDocument();
    expect(dialog).toHaveTextContent(`${storyWithText(dream)!.title}: I dreamed it again. Same dream, same ending.`);
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Read later' }));
    });
    expect(useExpeditions.getState().stories[0]?.readLaterAt).toEqual(expect.any(Number));
  });

  it('no notice during the first-run tour', () => {
    waiting(home(toldStories(AUTO_OPEN_STORIES), DAY, 'env-woodland'));
    useProfile.setState({ tutorialDone: false });
    homeCards();
    expect(screen.queryByTestId('mailbox-notice')).toBeNull();
    act(() => useProfile.setState({ tutorialDone: true }));
    expect(screen.getByTestId('mailbox-notice')).toBeInTheDocument();
  });
});

/* ------------------------------------------------------------ island mailbox */

describe('the island mailbox flag', () => {
  it('stands up while a story waits, folds back otherwise; reduced motion snaps; a tap wiggles', () => {
    const m = buildMailboxFlag3D();
    expect(m.group.userData.dynamic).toBe(true); // kept out of static batching (it moves)
    const meshes: string[] = [];
    m.group.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes.push(o.name);
    });
    expect(meshes.sort()).toEqual(['mailbox', 'mailbox-flag']); // two kit draws: the box and its flag
    expect(m.state.up).toBe(false);
    for (let i = 0; i < 120; i += 1) m.update(1 / 60, true, false);
    expect(m.state.up).toBe(true);
    expect(Math.abs(m.state.angle)).toBeLessThan(0.05);
    m.update(1 / 60, false, true); // reduced motion: down at once
    expect(m.state.angle).toBeCloseTo(-1.38, 5);
    m.wiggle(false);
    m.update(0.1, false, false);
    const pivot = m.group.children[0]!;
    expect(pivot.rotation.z).not.toBe(0);
    for (let i = 0; i < 60; i += 1) m.update(1 / 60, false, false);
    expect(pivot.rotation.z).toBe(0);
    // The tap target is invisible (no draw call) and generous.
    expect((m.hit.material as { visible: boolean }).visible).toBe(false);
  });
});

/* ------------------------------------------------------------ night start */

describe('night start (first-run tour)', () => {
  let uninstall: (() => void) | null = null;

  const targets = () => {
    for (const id of ['tc-next-step', 'tc-care-dock', 'tc-sunbeam']) {
      const el = document.createElement('div');
      el.id = id;
      document.body.appendChild(el);
    }
  };

  beforeEach(() => {
    resetWorld();
    // flavor pass (shell): trips are shown for this garden (a dream is a trip; day one's tour has no night tip), and the
    // tour rides in Home's moments chunk, which lends it what Home's first load has
    __resetDisclosure({ all: true });
    setHost(MOMENTS_HOST);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    useProfile.setState({ onboarded: true, tutorialDone: false, petName: 'Mallow' });
    useProgress.getState().hatch();
    targets();
    // (jsdom has no layout: the tour's scrolling is a no-op here)
    Element.prototype.scrollIntoView ??= () => undefined;
  });
  afterEach(() => {
    uninstall?.();
    uninstall = null;
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  const startTour = (iso: string, before?: () => void) => {
    vi.setSystemTime(new Date(iso));
    uninstall = installExpeditions({ now: () => new Date(iso), pathname: () => '/', visible: () => true });
    before?.();
    render(createElement(CoachMarks));
    act(() => vi.advanceTimersByTime(4600));
    return screen.getByRole('dialog');
  };
  const next = (tour: HTMLElement) =>
    act(() => {
      fireEvent.click(within(tour).getByRole('button', { name: 'Next' }));
    });

  it('in the evening the tour ends with a tuck-in tip; its button starts a dream for the morning', () => {
    const tour = startTour(`${DAY}T20:30:00Z`);
    expect(tour).toHaveTextContent('Quick tour · 1 of 4');
    next(tour);
    next(tour);
    next(tour);
    expect(tour).toHaveTextContent('It’s late');
    expect(tour).toHaveTextContent('Tuck Mallow in, and there’ll be a dream to tell you in the morning.');
    act(() => {
      fireEvent.click(within(tour).getByRole('button', { name: 'Tuck Mallow in' }));
    });
    expect(useProfile.getState().tutorialDone).toBe(true);
    expect(useExpeditions.getState().current).toMatchObject({ kind: 'dream', wakeDay: '2026-03-11' });
    expect(usePet.getState().asleep).toBe(true);
  });

  it('inside the bedtime window too; "Not tonight" just ends the tour', () => {
    const tour = startTour('2026-03-11T02:00:00Z');
    next(tour);
    next(tour);
    next(tour);
    act(() => {
      fireEvent.click(within(tour).getByRole('button', { name: 'Not tonight' }));
    });
    expect(useExpeditions.getState().current).toBeNull();
    expect(useProfile.getState().tutorialDone).toBe(true);
  });

  it('by day the tour has its three tips; a skipped night tour gets Mallow’s own line', () => {
    const day = startTour(`${DAY}T11:00:00Z`);
    expect(day).toHaveTextContent('Quick tour · 1 of 3');
    cleanup();
    uninstall?.();
    useProfile.setState({ tutorialDone: false });
    const night = startTour(`${DAY}T21:00:00Z`);
    act(() => {
      fireEvent.click(within(night).getByRole('button', { name: 'Skip tour' }));
    });
    act(() => vi.advanceTimersByTime(1000));
    expect(usePetLineStore.getState().text).toBe(TRIP_COPY.nightLine);
  });

  it('no tuck-in tip when a bag is already out (one at a time)', () => {
    const tour = startTour(`${DAY}T21:00:00Z`, () => useExpeditions.getState().apply((d) => pack(d, DAY)));
    expect(tour).toHaveTextContent('Quick tour · 1 of 3');
  });
});

/* ------------------------------------------------------------------- copy */

describe('trip copy', () => {
  const lines: string[] = [];
  const add = (v: unknown) => {
    if (typeof v === 'string') lines.push(v);
  };
  for (const v of Object.values(TRIP_COPY)) {
    if (typeof v !== 'function') add(v);
  }
  for (const band of ['lunch', 'afternoon', 'evening', 'morning'] as const) add(TRIP_COPY.packReturn(band));
  for (const name of ['Mallow', 'Juniper']) {
    add(TRIP_COPY.rideBody(name));
    add(TRIP_COPY.offer(name, true));
    add(TRIP_COPY.offer(name, false));
    add(TRIP_COPY.mailbox(name, 1));
    add(TRIP_COPY.mailbox(name, 3));
    add(TRIP_COPY.tuckTripTitle(name));
    add(TRIP_COPY.nightBody(name));
    add(TRIP_COPY.nightTuck(name));
  }
  // explore: the repeat page is in Mallow's words (a trip or a dream); the mailbox names the oldest trip's place
  for (const kind of ['trip', 'dream'] as const) add(TRIP_COPY.repeatLine('Mushroom stepping stones', kind));
  for (const from of ['the reeds', 'under the island', 'the toadstool ring', null]) {
    add(TRIP_COPY.mailbox('Mallow', 1, from));
    add(TRIP_COPY.mailbox('Mallow', 2, from));
  }
  add(TRIP_COPY.mailbox('Mallow', 1, null, true));

  const BANNED = ['miss', 'fail', 'streak', 'lost', 'sad', 'lonely', 'hurry', 'expire', 'last chance', 'too late', 'sorry', 'guilt', 'don’t forget', 'come back later', 'waiting for you', 'left'];

  it.each(BANNED)('no trip line contains “%s”', (word) => {
    expect(lines.filter((l) => l.toLowerCase().includes(word))).toEqual([]);
  });

  it('uses typographic apostrophes, few exclamation marks, and stays short', () => {
    expect(lines.filter((l) => l.includes("'"))).toEqual([]);
    expect(lines.filter((l) => (l.match(/!/g) ?? []).length > 1)).toEqual([]);
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(72);
    expect(TRIP_COPY.mailbox('Mallow', 1)).toBe('Mallow is home. Its story is in the mailbox.');
    expect(TRIP_COPY.mailbox('Mallow', 1, 'the reeds')).toBe('Mallow is back from the reeds. Its story is in the mailbox.');
    expect(TRIP_COPY.offer('Mallow', true)).toBe('Want a hello from Mallow tomorrow morning?');
  });

  it('names the return time, never a countdown', () => {
    for (const band of ['lunch', 'afternoon', 'evening', 'morning'] as const) {
      expect(TRIP_COPY.packReturn(band)).toMatch(/^Back (by|this) /);
      expect(TRIP_COPY.packReturn(band)).not.toMatch(/\d/);
    }
  });
});


/* ------------------------------------------------------------ Studio → Health */

describe('Studio → Health: trip days', () => {
  it('counts the step days in the window that packed a bag', async () => {
    const { tripDays } = await import('@/features/studio/tripHealth');
    expect(tripDays([], [], DAY)).toEqual({ stepDays: 0, withBag: 0, share: null });
    const r = tripDays(['2026-02-01', '2026-03-08', '2026-03-09', DAY], ['2026-03-08', DAY, '2026-03-11'], DAY);
    expect(r).toEqual({ stepDays: 3, withBag: 2, share: 2 / 3 }); // Feb 1 is outside the 28 days
  });
});
