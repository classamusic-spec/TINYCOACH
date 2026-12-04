/**
 * Fewer surprises (Calm mode), through the real moment systems with seeded state: each one-time moment waits (it is
 * listed for the Today note and never opens by itself), and opens on "Show me": the find card, an islet, a rooted
 * habit, a season's arrival, a set complete, an anniversary, a visitor's first hello, a trip story (it waits in the
 * mailbox, even in the first week) and an evolution ("Watch now"). Then the Today note itself.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts } from '@/design-system';
import { CalmNotes } from '@/features/calm/CalmNotes';
import { __resetMomentGate, canSurprise, showNext, useMomentGate } from '@/features/calm/momentGate';
import { FindCard } from '@/features/finds/FindCard';
import { CelebrationLayer } from '@/features/home/CelebrationLayer';
import { ExpeditionCard } from '@/features/home/ExpeditionCard';
import { IslandMomentsBody } from '@/features/home/islandMomentsBody';
import { HomeMoments } from '@/features/home/moments/HomeMoments';
import { MOMENTS_HOST } from '@/features/home/momentsHost';
import { SeasonMoment } from '@/features/home/SeasonMoment';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { gameEvents } from '@/game/core/events';
import { awardFinds, openCabinet } from '@/game/rules/finds';
import { isletDef, isletOrder } from '@/game/rules/islets';
import { POSTCARDS } from '@/game/rules/postcards';
import { useStage } from '@/game/scene/stageStore';
import { todayKey } from '@/game/services/progression';
import { storyTextReady } from '@/game/services/storyText';
import { emptyExpeditions, useExpeditions, type Expedition } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useMoments } from '@/stores/momentsStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSeasons } from '@/stores/seasonStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { addDays } from '@/utils/time';

// motion runs exit animations on jsdom's own frames; a closed card simply leaves the DOM here.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const NOW = new Date('2026-12-09T15:00:00Z');
const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));
/** Advance the clock in small steps, so React renders (and runs effects) between timers, as in the app. */
const wait = (ms: number) => {
  for (let t = 0; t < ms; t += 250) act(() => vi.advanceTimersByTime(Math.min(250, ms - t)));
};
const waitAsync = async (ms: number) => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
};
const routed = (...children: ReactNode[]) => render(createElement(MemoryRouter, null, ...children));

/** Hatched `daysAgo` days before today (12:00 UTC), as Sprout → Budling. */
function hatch(daysAgo: number) {
  const at = new Date(NOW.getTime() - daysAgo * 86_400_000);
  at.setUTCHours(12, 0, 0, 0);
  useProgress.setState({ hatched: true, stage: 2, evolutionHistory: [{ stage: 1, at: at.toISOString(), xp: 0 }], showedUpDays: [addDays(todayKey(), -daysAgo)] });
  // (b7 morning: these tests are about other moments: today's morning reveal has already shown)
  useMoments.setState({ morningOn: todayKey() });
}

const trip = (n: number, toldAt: number | null): Expedition => ({
  id: `trip-2026-12-0${n}-${n}`,
  kind: 'trip',
  world: 'env-meadow',
  storyId: 'trip-meadow-kite',
  postcardId: null,
  keepsakeId: null,
  tripNumber: n,
  dateKey: `2026-12-0${n}`,
  packedAt: NOW.getTime() - 86_400_000,
  departedAt: NOW.getTime() - 86_000_000,
  departedDay: `2026-12-0${n}`,
  returnedAt: NOW.getTime() - 3_600_000,
  toldAt,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(NOW);
  localStorage.clear();
  gameEvents.clear();
  __resetLayers();
  __resetMomentGate();
  useSettings.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced' });
  useSettings.getState().setCalm({ fewerSurprises: true });
  useProgress.getState().reset();
  useProgress.setState({ deckSeed: 'calm-seed' });
  useHabits.getState().reset();
  useProfile.getState().reset();
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  usePet.getState().reset();
  useMoments.getState().reset();
  useVisitors.getState().reset();
  useExpeditions.getState().reset();
  useFinds.getState().reset();
  useIslands.setState({ islets: [], plants: [] });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
  useStage.setState({ view: 'home', ready: true, splashUp: false, cinematic: null, queued: [], petScreen: { x: 0.5, y: 0.4, visible: true }, band: null });
});
afterEach(() => {
  cleanup();
  __resetMomentGate();
  vi.useRealTimers();
});

/** Long enough for any moment to have popped up by itself. */
const LONG = 30_000;
const waitingIds = () => useMomentGate.getState().waiting;

describe('with fewer surprises, each one-time moment waits for "Show me"', () => {
  it('the find card', () => {
    hatch(10);
    useFinds.getState().apply((d) => openCabinet(d, NOW.getTime() - 1, 0));
    const told = [trip(1, NOW.getTime())];
    useExpeditions.setState({ ...emptyExpeditions(), history: told, tripsTaken: 1 });
    useFinds.getState().apply((d) => awardFinds(d, told, 'calm-seed', () => todayKey()));
    render(createElement(FindCard));
    wait(LONG);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(waitingIds()).toEqual(['find']);
    act(() => void showNext());
    wait(2500);
    expect(screen.getByRole('dialog', { name: 'Mallow found something' })).toBeInTheDocument();
  });

  it('an islet drifting close', async () => {
    useProgress.setState({ hatched: true, stage: 5, showedUpDays: days(60, addDays(todayKey(), -1)) });
    routed(createElement(IslandMomentsBody, { say: () => {}, reduce: true, today: () => todayKey(), childMode: () => false }));
    await waitAsync(LONG);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useIslands.getState().islets).toEqual([]);
    expect(waitingIds()).toEqual(['islet']);
    act(() => void showNext());
    await waitAsync(2000);
    expect(screen.getByRole('dialog', { name: isletDef(isletOrder('calm-seed')[0]!).name })).toBeInTheDocument();
  });

  it('a habit taking root', async () => {
    hatch(30);
    const h = useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const day of days(21, todayKey())) {
      useHabits.getState().setCompletion(`habit:${h.id}:${day}`, { key: `habit:${h.id}:${day}`, habitId: h.id, dateKey: day, at: `${day}T10:00:00.000Z`, xp: 5, lowEnergy: false });
    }
    routed(createElement(IslandMomentsBody, { say: () => {}, reduce: true, today: () => todayKey(), childMode: () => false }));
    await waitAsync(LONG);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(waitingIds()).toEqual(['rooted']);
    act(() => void showNext());
    await waitAsync(2000);
    expect(screen.getByRole('dialog', { name: '“Drink water” took root!' })).toBeInTheDocument();
  });

  it('a season’s arrival (a line and a toast)', () => {
    hatch(20); // the garden began in autumn: winter is announced
    useSeasons.setState({ island: true, arrivals: [], solstices: [], fullMoons: [], trees: [] });
    render(createElement(SeasonMoment));
    wait(LONG);
    expect(useToasts.getState().toasts).toHaveLength(0);
    expect(useSeasons.getState().arrivals).toEqual([]);
    expect(waitingIds()).toEqual(['season:arrival']);
    act(() => void showNext());
    wait(2000);
    expect(useToasts.getState().toasts.at(-1)).toMatchObject({ title: 'Winter on the island' });
    expect(useSeasons.getState().arrivals).toEqual(['2026-winter']);
  });

  it('a set complete, an anniversary and a visitor’s first hello (Home’s moments), one per "Show me"', () => {
    hatch(49);
    const pond = POSTCARDS.filter((p) => p.set === 'pond');
    useProgress.setState({ postcards: pond.map((p, i) => ({ id: p.id, at: `2026-12-0${(i % 8) + 1}T12:00:00Z`, dateKey: `2026-12-0${(i % 8) + 1}` })) });
    const water = useHabits.getState().addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const d of [0, 1]) {
      const day = addDays(todayKey(), -d);
      useHabits.getState().setCompletion(`habit:${water.id}:${day}`, { key: `habit:${water.id}:${day}`, habitId: water.id, dateKey: day, at: `${day}T10:00:00.000Z`, xp: 5, lowEnergy: false });
    }
    useVisitors.setState({ firstVisits: { frog: todayKey() }, greeted: [] });
    routed(createElement(HomeMoments, { host: MOMENTS_HOST }));
    wait(LONG);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useToasts.getState().toasts).toHaveLength(0);
    expect([...waitingIds()].sort()).toEqual(['anniversary', 'collection', 'visitor']);

    // one "Show me", one moment; the next waits for another tap, however long
    act(() => void showNext((id) => id === 'anniversary'));
    wait(3000);
    expect(screen.getByRole('alertdialog', { name: '50 days together' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thank you, Mallow' }));
    wait(LONG);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useMomentGate.getState().turn).toBeNull();
    expect([...waitingIds()].sort()).toEqual(['collection', 'visitor']);

    act(() => void showNext((id) => id === 'collection'));
    wait(3000);
    expect(screen.getByRole('alertdialog', { name: 'Pond friends complete!' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Lovely' }));
    wait(LONG);
    expect(useToasts.getState().toasts).toHaveLength(0);

    act(() => void showNext());
    wait(3000);
    expect(useToasts.getState().toasts.at(-1)).toMatchObject({ title: 'A frog came by' });
    expect(useVisitors.getState().greeted).toEqual(['frog']);
  });

  it('a trip story waits in the mailbox, even in the first week', async () => {
    await storyTextReady(); // (the words' chunk, as on a warm start)
    hatch(3);
    useExpeditions.setState({ ...emptyExpeditions(), stories: [trip(8, null)], tripsTaken: 1 });
    render(createElement('div', null, createElement('div', { id: 'tc-today-notice', 'data-testid': 'slot' }), createElement(ExpeditionCard)));
    wait(LONG);
    expect(screen.queryByRole('dialog')).toBeNull();
    // (explore reworded the notice: "… Its story is in the mailbox.", naming the place when the trip has one)
    expect(within(screen.getByTestId('slot')).getByTestId('mailbox-notice')).toHaveTextContent('Its story is in the mailbox');
    // fewer surprises off: the first week's story opens by itself again
    act(() => useSettings.getState().setCalm({ fewerSurprises: false }));
    await waitAsync(3000);
    expect(screen.getByRole('dialog', { name: 'Mallow is home!' })).toBeInTheDocument();
  });

  it('an evolution waits for "Watch now"', () => {
    useProgress.getState().hatch();
    useProgress.setState({ stage: 1, pendingEvolution: 2 });
    routed(createElement(CelebrationLayer));
    wait(LONG);
    expect(useStage.getState().cinematic).toBeNull();
    act(() => useMomentGate.setState({ watch: true }));
    wait(2500);
    expect(useStage.getState().cinematic?.kind).toBe('evolve');
  });

  it('with fewer surprises off, nothing waits (the moments behave as before)', () => {
    useSettings.getState().setCalm({ fewerSurprises: false });
    hatch(49);
    routed(createElement(HomeMoments, { host: MOMENTS_HOST }));
    wait(4000);
    expect(screen.getByRole('alertdialog', { name: '50 days together' })).toBeInTheDocument();
    expect(waitingIds()).toEqual([]);
  });
});

describe('the Today note', () => {
  /** Home's Today slot plus the notes (as CalmNotesSlot hands them over). */
  const notes = (props: Partial<{ asleep: boolean; world: boolean; wake: number }> = {}) =>
    render(
      createElement(
        'div',
        null,
        createElement('div', { id: 'tc-today-notice', 'data-testid': 'slot' }),
        createElement(CalmNotes, { asleep: false, world: true, wake: 0, ...props }),
      ),
    );
  /** Moment systems polling the gate while due. */
  const polling = (ids: string[]) => {
    const t = window.setInterval(() => ids.forEach((id) => canSurprise(id)), 250);
    return () => window.clearInterval(t);
  };

  it('"Mallow has 2 things to show you": Show me gives one moment its turn, and the note steps aside meanwhile', () => {
    hatch(10);
    const stop = polling(['find', 'anniversary']);
    notes();
    wait(2000);
    const note = within(screen.getByTestId('slot')).getByTestId('calm-note');
    expect(note).toHaveTextContent('Mallow has 2 things to show you.');
    act(() => {
      fireEvent.click(within(note).getByRole('button', { name: 'Show me' }));
    });
    expect(useMomentGate.getState().turn).toBe('find');
    expect(screen.queryByTestId('calm-note')).toBeNull();
    stop();
    polling(['anniversary']); // the find card showed: it stops asking
    wait(3000);
    expect(useMomentGate.getState().turn).toBeNull();
    expect(screen.getByTestId('calm-note')).toHaveTextContent('Mallow has 1 thing to show you.');
  });

  it('"Later" rests the note until the next visit; nothing is lost', () => {
    hatch(10);
    polling(['find']);
    const view = notes({ wake: 4 });
    wait(2000);
    act(() => {
      fireEvent.click(within(screen.getByTestId('calm-note')).getByRole('button', { name: 'Later' }));
    });
    expect(screen.queryByTestId('calm-note')).toBeNull();
    view.rerender(
      createElement('div', null, createElement('div', { id: 'tc-today-notice', 'data-testid': 'slot' }), createElement(CalmNotes, { asleep: false, world: true, wake: 5 })),
    );
    wait(2000);
    expect(screen.getByTestId('calm-note')).toHaveTextContent('Mallow has 1 thing to show you.');
  });

  it('while Mallow sleeps, moments with a line and a reaction aren’t offered', () => {
    hatch(10);
    polling(['season:arrival', 'visitor']);
    notes({ asleep: true });
    wait(3000);
    expect(screen.queryByTestId('calm-note')).toBeNull();
    cleanup();
    polling(['season:arrival', 'visitor', 'find']);
    notes({ asleep: true });
    wait(3000);
    expect(screen.getByTestId('calm-note')).toHaveTextContent('Mallow has 1 thing to show you.');
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Show me' }));
    });
    expect(useMomentGate.getState().turn).toBe('find');
  });

  it('an evolution: "Mallow is ready to grow. Watch now?", and nothing else is offered before it', () => {
    useProgress.getState().hatch();
    useProgress.setState({ stage: 1, pendingEvolution: 2 });
    polling(['find']);
    notes();
    wait(2000);
    expect(screen.queryByTestId('calm-note')).toBeNull();
    const grow = screen.getByTestId('calm-grow-note');
    expect(grow).toHaveTextContent('Mallow is ready to grow. Watch now?');
    act(() => {
      fireEvent.click(within(grow).getByRole('button', { name: 'Watch now' }));
    });
    expect(useMomentGate.getState().watch).toBe(true);
    expect(screen.getByTestId('calm-grow-note')).toHaveTextContent('Starting now…');
  });

  it('shows nothing with fewer surprises off, during the first-run tour or a cinematic', () => {
    hatch(10);
    polling(['find']);
    useProfile.setState({ tutorialDone: false });
    notes();
    wait(3000);
    expect(screen.queryByTestId('calm-note')).toBeNull();
    act(() => useProfile.setState({ tutorialDone: true }));
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } }));
    wait(3000);
    expect(screen.queryByTestId('calm-note')).toBeNull();
    act(() => useStage.setState({ cinematic: null }));
    wait(3000);
    expect(screen.getByTestId('calm-note')).toBeInTheDocument();
    act(() => useSettings.getState().setCalm({ fewerSurprises: false }));
    expect(screen.queryByTestId('calm-note')).toBeNull();
  });
});
