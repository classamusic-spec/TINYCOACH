/**
 * Stories batch UI: a waiting story on a cold start (its words load in their own chunk; the card opens only once
 * they're here), the find card ("Mallow found something": waits its turn, lists several finds in one card, the
 * complete moment once), the Curiosity cabinet, and the find art.
 */
import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIND_STICKERS, FindArt } from '@/design-system/stickers/finds';
import { __resetLayers } from '@/design-system';
import { CuriosityCabinet } from '@/features/finds/CuriosityCabinet';
import { FIND_AFTER_MS, FindCard } from '@/features/finds/FindCard';
import { ExpeditionCard } from '@/features/home/ExpeditionCard';
import { withText } from '@/game/rules/expeditionStoryText';
import { storyById } from '@/game/rules/expeditionStories';
import { awardFinds, emptyFinds, FIND_IDS, findById, findOrder, findWhere, openCabinet, type FindId, BASE_FIND_IDS } from '@/game/rules/finds';
import { useIslandFocus } from '@/game/scene/islandFocus';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { useStage } from '@/game/scene/stageStore';
import { emptyExpeditions, useExpeditions, type Expedition } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

// motion runs exit animations on jsdom's own frames; a closed card simply leaves the DOM here.
vi.mock('motion/react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('motion/react')>();
  return { ...actual, AnimatePresence: ({ children }: { children?: ReactNode }) => children };
});

const T0 = Date.parse('2026-12-01T10:00:00Z');
const SEED = 'card-seed';

const homeTrip = (n: number, toldAt: number | null, storyId = 'trip-meadow-kite'): Expedition => ({
  id: `trip-2026-12-0${n}-${n}`,
  kind: 'trip',
  world: 'env-meadow',
  storyId,
  postcardId: null,
  keepsakeId: null,
  tripNumber: n,
  dateKey: `2026-12-0${n}`,
  packedAt: T0 - 86_400_000,
  departedAt: T0 - 86_000_000,
  departedDay: `2026-12-0${n}`,
  returnedAt: T0 - 3_600_000,
  toldAt,
});

function resetAll() {
  __resetLayers();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0, motion: 'reduced' });
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
  useProgress.setState({ deckSeed: SEED, pendingEvolution: null });
  useStage.setState({ view: 'home', cinematic: null, queued: [] });
  useExpeditions.getState().reset();
  useFinds.getState().reset();
  localStorage.clear();
}

/**
 * Give `n` finds as if `n` trips had been told (the cabinet opened before them). The award listener a card installed
 * in an earlier test is still listening (a module-wide singleton, as in the app), so the cabinet opens first.
 */
function giveFinds(n: number, from = 1) {
  useFinds.getState().apply((d) => openCabinet(d, T0 - 1, 0));
  const trips = Array.from({ length: n }, (_, i) => homeTrip(from + i, T0 + i));
  useExpeditions.setState({ ...emptyExpeditions(), history: trips, tripsTaken: from + n - 1 });
  useFinds.getState().apply((d) => awardFinds(d, trips, SEED, () => '2026-12-01'));
}

/* ------------------------------------------------- a cold start into a story */

describe('a waiting story on a cold start', () => {
  beforeEach(resetAll);
  afterEach(cleanup);

  it('fetches the words, then opens straight into the first page (never blank, never a stand-in)', async () => {
    useExpeditions.setState({ ...emptyExpeditions(), stories: [homeTrip(1, null, 'trip-meadow-bench-club')], tripsTaken: 1 });
    render(createElement(ExpeditionCard));
    expect(screen.queryByRole('dialog')).toBeNull();
    const dialog = await screen.findByRole('dialog', { name: 'Mallow is home!' }, { timeout: 5000 });
    const story = withText(storyById('trip-meadow-bench-club')!)!;
    expect(dialog).toHaveTextContent(story.title);
    expect(dialog).toHaveTextContent(story.panels[0].text);
    expect(dialog).not.toHaveTextContent('Unpacking the story');
  });
});

/* ------------------------------------------------------------- the find card */

describe('the find card', () => {
  beforeEach(() => {
    resetAll();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(T0 + 60_000);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  const settle = (ms = FIND_AFTER_MS + 400) => act(() => vi.advanceTimersByTime(ms));

  it('shows a new find after a calm moment, then it is seen and Escape-able', () => {
    giveFinds(1);
    const first = findById(findOrder(SEED)[0]!)!;
    render(createElement(FindCard));
    settle(FIND_AFTER_MS - 400);
    expect(screen.queryByRole('dialog')).toBeNull(); // waits for a calm moment
    settle(800);
    const dialog = screen.getByRole('dialog', { name: 'Mallow found something' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveTextContent(first.name);
    expect(dialog).toHaveTextContent(first.note);
    // explore: it says plainly where the find went on the island
    expect(dialog).toHaveTextContent(`It’s ${findWhere(first.id).where} now.`);
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Show me where' }));
    act(() => {
      fireEvent.keyDown(window, { key: 'Escape' });
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useFinds.getState().unseen).toEqual([]);
    expect(useStage.getState().queued).toContain('happy');
    settle(5000);
    expect(screen.queryByRole('dialog')).toBeNull(); // shown once
  });

  it('lists several waiting finds in one card (not a chain)', () => {
    giveFinds(3);
    render(createElement(FindCard));
    settle();
    const dialog = screen.getByRole('dialog', { name: 'Mallow found a few things' });
    for (const id of findOrder(SEED).slice(0, 3)) {
      expect(dialog).toHaveTextContent(findById(id)!.name);
      expect(dialog).toHaveTextContent(`It’s ${findWhere(id).where} now.`);
    }
    expect(dialog).toHaveTextContent('Each one has its own spot on the island now.');
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    });
    expect(screen.queryAllByRole('dialog')).toHaveLength(0);
    expect(useFinds.getState().unseen).toEqual([]);
  });

  it('waits its turn: not over another dialog, a cinematic, an evolution about to play or the first-run tour', () => {
    giveFinds(1);
    useProfile.setState({ tutorialDone: false });
    render(createElement(FindCard));
    settle(4000);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useProfile.setState({ tutorialDone: true }));
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } }));
    settle(4000);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useStage.setState({ cinematic: null }));
    act(() => useProgress.setState({ pendingEvolution: 3 }));
    settle(4000);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useProgress.setState({ pendingEvolution: null }));
    const other = document.createElement('div');
    other.setAttribute('aria-modal', 'true');
    document.body.appendChild(other); // e.g. the trip story or the week card
    settle(4000);
    expect(screen.queryByRole('dialog', { name: /found/ })).toBeNull();
    other.remove();
    settle();
    expect(screen.getByRole('dialog', { name: 'Mallow found something' })).toBeInTheDocument();
  });

  it('awards the find for a trip told before the card loaded (the listener catches up on mount)', () => {
    useFinds.getState().apply((d) => openCabinet(d, T0 - 10, 0));
    useExpeditions.setState({ ...emptyExpeditions(), history: [homeTrip(1, T0)], tripsTaken: 1 });
    render(createElement(FindCard));
    expect(useFinds.getState().found).toHaveLength(1);
    settle();
    expect(screen.getByRole('dialog', { name: 'Mallow found something' })).toBeInTheDocument();
  });

  // (arc batch: the moment comes with the 36th find, the last of the first shelves; the seasons' finds follow)
  it('carries the “every shelf is full” moment with the last find, once', () => {
    giveFinds(BASE_FIND_IDS.length - 1);
    useFinds.getState().apply((d) => ({ ...d, unseen: [] }));
    const trips = [...useExpeditions.getState().history, homeTrip(99, T0 + 999)]; // the last shelf's trip
    useExpeditions.setState({ history: trips });
    useFinds.getState().apply((d) => awardFinds(d, trips, SEED, () => '2026-12-09'));
    render(createElement(FindCard));
    settle();
    const dialog = screen.getByRole('dialog', { name: 'Mallow found something' });
    expect(dialog).toHaveTextContent('Every shelf is full');
    expect(dialog).toHaveTextContent('The first 36 finds have a spot on the island now. From now on, each season brings four finds of its own, one every three weeks.');
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    });
    expect(useFinds.getState().completeShownOn).toBe('2026-12-01');
    settle(5000);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('Show me where closes the card, shows the find on the island and asks the camera to frame it', () => {
    giveFinds(1);
    const first = findOrder(SEED)[0]!;
    useIslandFocus.setState({ focus: null, n: 0 });
    render(createElement(FindCard));
    settle();
    const dialog = screen.getByRole('dialog', { name: 'Mallow found something' });
    act(() => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Show me where' }));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useFinds.getState().unseen).toEqual([]); // (seen: it stands on the island now)
    expect(useIslandFocus.getState().focus).toEqual({ kind: 'find', id: first });
    act(() => vi.advanceTimersByTime(8000));
    expect(useIslandFocus.getState().focus).toBeNull(); // the request ends after the camera's hold
  });

  it('a save whose finds were in the cabinet: Mallow says once, quietly, that it put them around the island', () => {
    giveFinds(2);
    useFinds.getState().apply((d) => ({ ...d, unseen: [], islandNote: 'due' }));
    usePetLineStore.setState({ text: null });
    render(createElement(FindCard));
    settle(3200);
    expect(usePetLineStore.getState().text).toBe('I put my finds around the island.');
    expect(useFinds.getState().islandNote).toBeNull();
    act(() => usePetLineStore.setState({ text: null }));
    settle(6000);
    expect(usePetLineStore.getState().text).toBeNull(); // once
  });
});

/* -------------------------------------------------------- the cabinet */

describe('the Curiosity cabinet', () => {
  beforeEach(resetAll);
  afterEach(cleanup);

  it('lists the finds you have — no empty outlines — with where each sits and Show me where', () => {
    giveFinds(2);
    useFinds.getState().apply((d) => ({ ...d, unseen: [] }));
    useIslandFocus.setState({ focus: null, n: 0 });
    const { container, unmount } = render(createElement(CuriosityCabinet));
    expect(screen.getByRole('heading', { name: 'Finds' })).toBeInTheDocument();
    expect(screen.getByText('2 finds on the island')).toBeInTheDocument();
    expect(screen.getByText(/Every trip that comes home brings Mallow one small find\./)).toBeInTheDocument();
    const [a, b] = findOrder(SEED).map((id) => findById(id)!);
    expect(screen.getByRole('button', { name: `${a!.name}, look closer` })).toHaveTextContent(a!.name);
    expect(screen.getByRole('button', { name: `${b!.name}, look closer` })).toBeInTheDocument();
    // grouped by where they sit on the island
    expect(screen.getByRole('region', { name: findWhere(a!.id).label })).toHaveTextContent(a!.name);
    expect(container.querySelectorAll('[aria-hidden="true"] li, li[aria-hidden="true"]')).toHaveLength(0);
    expect(container.textContent).not.toContain('?');
    expect(container.textContent).not.toMatch(/of 36/);
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: `Show me where the ${a!.name.toLowerCase()} is` }));
    });
    expect(useIslandFocus.getState().focus).toEqual({ kind: 'find', id: a!.id });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: `${a!.name}, look closer` }));
    });
    const dialog = screen.getByRole('alertdialog', { name: a!.name });
    expect(dialog).toHaveTextContent(a!.note);
    expect(dialog).toHaveTextContent(`It’s ${findWhere(a!.id).where}.`);
    expect(dialog).toHaveTextContent(/Found on the trip to the Sunny meadow · Dec 1/);
    expect(within(dialog).getByRole('button', { name: 'Show me where' })).toBeInTheDocument();
    unmount();
    expect(useIslandFocus.getState().focus).toBeNull(); // leaving the page ends its request
  });

  it('a find whose card hasn’t been shown yet joins the page with its card', () => {
    giveFinds(2);
    const [, b] = findOrder(SEED);
    useFinds.getState().apply((d) => ({ ...d, unseen: [b!] }));
    render(createElement(CuriosityCabinet));
    expect(screen.getByText('1 find on the island')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: `${findById(b!)!.name}, look closer` })).toBeNull();
  });

  it('starts empty with a gentle line, and says when it is complete', () => {
    const { unmount } = render(createElement(CuriosityCabinet));
    expect(screen.getByText('No finds yet. When Mallow’s next trip comes home, its find gets a spot on the island.')).toBeInTheDocument();
    unmount();
    // (arc batch: the first 36 aren't "complete" any more — the seasons' finds keep coming; all 52 are)
    giveFinds(BASE_FIND_IDS.length);
    useFinds.getState().apply((d) => ({ ...d, unseen: [] }));
    const first = render(createElement(CuriosityCabinet));
    expect(screen.queryByText('Complete')).toBeNull();
    first.unmount();
    useFinds.getState().apply((d) => ({
      ...d,
      found: [...d.found, ...FIND_IDS.filter((id) => !BASE_FIND_IDS.includes(id)).map((id, i) => ({ id, expeditionId: `s-${i}`, at: T0 + 5000 + i, dateKey: '2026-12-01' }))],
    }));
    render(createElement(CuriosityCabinet));
    expect(screen.getByText('Complete')).toBeInTheDocument();
    expect(screen.getByText(/All 52 finds are on the island · Dec 1/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /look closer/ })).toHaveLength(FIND_IDS.length);
    expect(screen.getAllByRole('button', { name: /^Show me where the / })).toHaveLength(FIND_IDS.length);
  });
});

/* -------------------------------------------------------------- find art */

describe('find art', () => {
  it('draws every find as one die-cut 64-unit svg: no text, no emoji, nothing fetched', () => {
    expect(Object.keys(FIND_STICKERS).sort()).toEqual([...FIND_IDS].sort());
    for (const id of FIND_IDS) {
      const html = renderToStaticMarkup(createElement(FindArt, { find: id as FindId, size: 32 }));
      expect(html.startsWith('<svg'), id).toBe(true);
      expect(html).toContain('viewBox="0 0 64 64"');
      expect(html).toContain('aria-hidden="true"');
      expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
      expect(html, id).not.toMatch(/<text|<image|<foreignObject|https?:|url\((?!#)/);
      const named = renderToStaticMarkup(createElement(FindArt, { find: id as FindId, size: 32, title: 'A find' }));
      expect(named).toContain('role="img"');
      expect(named).toContain('aria-label="A find"');
    }
    expect(emptyFinds().found).toEqual([]);
  });
});
