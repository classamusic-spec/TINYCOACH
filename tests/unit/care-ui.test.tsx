/**
 * Care batch: the feeding flow and its UI. `feedSnack` (wakes a napping companion, the care, the book, the cue, the
 * eat clip or the calm nibble, care:done, the line after the meal, a favorite found once); the five-button dock (names,
 * the crafted Play icon, the Feed popup button, its layouts); the snack tray (a labelled non-modal dialog, today's
 * three snacks and Mallow's choice, Escape and focus, the plain note when asleep); the Snack book card.
 */
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { gameEvents } from '@/game/core/events';
import { favoriteSnacks, isFavoriteSnack, todaysSnacks, type SnackId } from '@/game/rules/snacks';
import { useStage } from '@/game/scene/stageStore';
import { snackCue } from '@/game/world/careCue';
import { __resetLayers, useToasts } from '@/design-system';
import { CareDock } from '@/features/home/CareDock';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { FAVORITE_AGAIN_LINES, FAVORITE_FOUND_LINE, SNACK_LINES } from '@/features/home/lines/care';
import { CARE_LINES } from '@/features/home/petLines';
import { cancelFeedTimers, feedSnack, LINE_AFTER_MS, lowStimFrom } from '@/features/care/feed';
import { SnackBook } from '@/features/care/SnackBook';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useSnackBook } from '@/stores/snackStore';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';

const SEED = 'care-e2e-2';
const NOW = new Date('2026-12-03T10:00:00Z');

function fresh() {
  localStorage.clear();
  usePet.getState().reset();
  usePet.setState({ joy: 3, joyUpdatedAt: NOW.getTime(), asleep: false, wokeAt: 0 });
  useSnackBook.getState().reset();
  useProgress.setState({ deckSeed: SEED, hatched: true, stage: 3 });
  useProfile.setState({ petName: 'Mallow', tutorialDone: true });
  useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, calm: undefined } as never);
  useStage.setState({ cinematic: null, queued: [], view: 'home' });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false });
}

/* ------------------------------------------------------------------ the flow */

describe('feeding: the flow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(NOW);
    fresh();
  });
  afterEach(() => {
    cancelFeedTimers();
    vi.useRealTimers();
  });

  it('is the care: joy, the book, the cue, the eat clip and care:done, then a line about that snack', () => {
    const seen: string[] = [];
    const off = gameEvents.on('care:done', (e) => seen.push(`${e.action}:${e.rewarded}`));
    const today = todaysSnacks(SEED, '2026-12-03', 'winter');
    const liked = today.find((id) => !isFavoriteSnack(SEED, id))!;
    const r = feedSnack(liked)!;
    off();
    expect(r).toMatchObject({ snack: liked, rewarded: true, favorite: false, found: false, firstTry: true, calm: false });
    expect(seen).toEqual(['feed:true']);
    expect(usePet.getState().lastCare.feed).toBe(NOW.getTime());
    expect(usePet.getState().joy).toBe(4);
    expect(useSnackBook.getState().tried).toEqual([{ id: liked, day: '2026-12-03' }]);
    expect(snackCue).toMatchObject({ snack: liked, favorite: false, found: false, calm: false });
    expect(useStage.getState().queued).toEqual(['eat']);
    expect(usePetLineStore.getState().text).toBeNull();
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat));
    expect(usePetLineStore.getState().text).toBe(SNACK_LINES[liked]);
    expect(useToasts.getState().toasts).toEqual([]);
  });

  it('wakes a napping companion gently first, like every other care', () => {
    usePet.setState({ asleep: true });
    feedSnack('berry');
    expect(usePet.getState().asleep).toBe(false);
    expect(useStage.getState().queued).toEqual(['wake', 'eat']);
  });

  it('is calm with reduced motion or low stimulation: the nibble clip, no burst', () => {
    useSettings.setState({ motion: 'reduced' });
    expect(feedSnack('berry')!.calm).toBe(true);
    expect(useStage.getState().queued).toEqual(['nibble']);
    expect(snackCue.calm).toBe(true);
    useSettings.setState({ motion: 'full', calm: { lowStim: true, fewerSurprises: false } } as never);
    useStage.setState({ queued: [] });
    expect(feedSnack('berry')!.calm).toBe(true);
    expect(useStage.getState().queued).toEqual(['nibble']);
    expect(lowStimFrom({ calm: { lowStim: true } })).toBe(true);
    expect(lowStimFrom({})).toBe(false);
    expect(lowStimFrom(null)).toBe(false);
  });

  it('a favorite found says so once, with a toast to the Snack book; the next time is just a happy line', () => {
    const fav = todaysSnacks(SEED, '2026-12-03', 'winter').find((id) => isFavoriteSnack(SEED, id))!;
    expect(fav).toBeDefined();
    const nav = vi.fn();
    expect(feedSnack(fav, { navigate: nav })).toMatchObject({ favorite: true, found: true });
    expect(snackCue).toMatchObject({ snack: fav, favorite: true, found: true });
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat + 600));
    expect(usePetLineStore.getState().text).toBe(FAVORITE_FOUND_LINE);
    const toast = useToasts.getState().toasts.at(-1)!;
    expect(toast.title).toBe('Mallow’s favorite: Honey drop');
    expect(toast.body).toBe('Saved in the Snack book, in Garden.');
    toast.onAction?.();
    expect(nav).toHaveBeenCalledWith('/garden?tab=keepsakes');
    expect(useSnackBook.getState().favorites.map((f) => f.id)).toEqual([fav]);

    useToasts.getState().clear();
    usePetLineStore.setState({ text: null, ambient: false });
    vi.setSystemTime(NOW.getTime() + 10 * 60_000);
    expect(feedSnack(fav)).toMatchObject({ favorite: true, found: false, rewarded: false });
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat + 600));
    expect(FAVORITE_AGAIN_LINES).toContain(usePetLineStore.getState().text);
    expect(useToasts.getState().toasts).toEqual([]);
    expect(useSnackBook.getState().favorites).toHaveLength(1);
  });

  it('names a snack the first time, then varies the words', () => {
    feedSnack('berry');
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat));
    expect(usePetLineStore.getState().text).toBe(SNACK_LINES.berry);
    usePetLineStore.setState({ text: null, ambient: false });
    feedSnack('berry');
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat));
    expect([SNACK_LINES.berry, ...CARE_LINES.feed]).toContain(usePetLineStore.getState().text);
  });

  it('waits for a reply that is still showing before it speaks', () => {
    feedSnack('berry');
    usePetLineStore.getState().say('A visitor is here!', 8000);
    act(() => vi.advanceTimersByTime(LINE_AFTER_MS.eat + 200));
    expect(usePetLineStore.getState().text).toBe('A visitor is here!');
    act(() => vi.advanceTimersByTime(5000));
    expect(usePetLineStore.getState().text).toBe(SNACK_LINES.berry);
  });

  it('does nothing in Little Sprouts', () => {
    const was = useLittleSprouts.getState().session;
    useLittleSprouts.setState({ session: { ...was, active: true } });
    expect(feedSnack('berry')).toBeNull();
    expect(useSnackBook.getState().tried).toEqual([]);
    useLittleSprouts.setState({ session: was });
  });

  it('does nothing while a cinematic holds the stage', () => {
    useStage.setState({ cinematic: { kind: 'evolve', from: 2, to: 3, startedAt: 0, phase: 'charging' } });
    expect(feedSnack('berry')).toBeNull();
    expect(useSnackBook.getState().tried).toEqual([]);
    expect(usePet.getState().lastCare.feed).toBeUndefined();
    expect(useStage.getState().queued).toEqual([]);
  });
});

/* ------------------------------------------------------------------ the dock and the tray */

const dock = (props: { compact?: boolean; orientation?: 'vertical' | 'horizontal' } = {}) =>
  render(createElement(MemoryRouter, null, createElement(CareDock, props)));

describe('the care dock and the snack tray', () => {
  // the tray's lazy chunk, warmed once (the dock fetches the same module)
  beforeAll(async () => {
    await import('@/features/care');
  }, 20_000);
  beforeEach(() => {
    // a pinned morning (real timers, so the lazy tray and waitFor run as usual)
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    __resetLayers();
    fresh();
  });
  afterEach(() => {
    cleanup();
    cancelFeedTimers();
    vi.useRealTimers();
  });

  it('has five buttons with full names and hover tips, in order', () => {
    dock();
    const bar = screen.getByRole('toolbar', { name: 'Care for Mallow' });
    const buttons = [...bar.querySelectorAll('button')];
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual(['Water Mallow', 'Sunshine Mallow', 'Feed Mallow', 'Play Mallow', 'Tuck in Mallow']);
    expect(buttons.map((b) => b.getAttribute('title'))).toEqual(['Water', 'Sunshine', 'Feed', 'Play', 'Tuck in']);
    const feed = screen.getByRole('button', { name: 'Feed Mallow' });
    expect(feed).toHaveAttribute('aria-haspopup', 'dialog');
    expect(feed).toHaveAttribute('aria-expanded', 'false');
    // the crafted Play icon: a striped toy ball, tilted −20°
    expect(screen.getByRole('button', { name: 'Play Mallow' }).querySelector('g[transform="rotate(-20 12 12)"]')).not.toBeNull();
    expect(bar).toHaveAttribute('data-layout', 'column');
  });

  it('lays out as a row in landscape and as the tidy five when folded', () => {
    dock({ orientation: 'horizontal' });
    expect(screen.getByRole('toolbar')).toHaveAttribute('data-layout', 'row');
    cleanup();
    dock({ compact: true });
    const bar = screen.getByRole('toolbar');
    expect(bar).toHaveAttribute('data-layout', 'five');
    expect(bar.className).toContain('tc-dock-five');
  });

  it('Feed opens the tray: a labelled dialog with today’s three snacks and Mallow’s choice; Escape closes it', async () => {
    dock();
    const feed = screen.getByRole('button', { name: 'Feed Mallow' });
    fireEvent.click(feed);
    const tray = await screen.findByRole('dialog', { name: 'A snack for Mallow' }, { timeout: 5000 });
    expect(feed).toHaveAttribute('aria-expanded', 'true');
    expect(tray).toHaveAttribute('aria-modal', 'false');
    const today = todaysSnacks(SEED, '2026-12-03', 'winter');
    void today;
    const tiles = [...tray.querySelectorAll('[data-snack]')].map((b) => b.getAttribute('data-snack'));
    expect(tiles).toHaveLength(4);
    expect(tiles.at(-1)).toBe('choice');
    expect(screen.getByRole('button', { name: 'Let Mallow choose a snack' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close snacks' })).toBeInTheDocument();
    expect(screen.queryByText(/is asleep/)).toBeNull();
    fireEvent.keyDown(window, { key: 'Escape' });
    await waitFor(() => expect(feed).toHaveAttribute('aria-expanded', 'false'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'A snack for Mallow' })).toBeNull());
    expect(document.activeElement).toBe(feed);
  });

  it('a snack picked from the tray is given and the tray closes', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Feed Mallow' }));
    const tray = await screen.findByRole('dialog', { name: 'A snack for Mallow' }, { timeout: 5000 });
    const first = tray.querySelector('[data-snack]') as HTMLButtonElement;
    const id = first.getAttribute('data-snack') as SnackId;
    expect(first.getAttribute('aria-label')).toMatch(/^Give Mallow /);
    fireEvent.click(first);
    expect(useSnackBook.getState().tried.map((e) => e.id)).toEqual([id]);
    expect(usePet.getState().lastCare.feed).toBeDefined();
    expect(useStage.getState().queued).toContain('eat');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'A snack for Mallow' })).toBeNull());
  });

  it('Mallow’s choice gives a favorite on today’s tray', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Feed Mallow' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Let Mallow choose a snack' }, { timeout: 5000 }));
    const fav = todaysSnacks(SEED, '2026-12-03', 'winter').find((id) => favoriteSnacks(SEED).includes(id));
    expect(useSnackBook.getState().tried.map((e) => e.id)).toEqual([fav]);
    expect(useSnackBook.getState().favorites.map((e) => e.id)).toEqual([fav]);
  });

  it('says plainly when the companion is asleep, and marks a favorite already found', async () => {
    const fav = todaysSnacks(SEED, '2026-12-03', 'winter').find((id) => isFavoriteSnack(SEED, id))!;
    useSnackBook.getState().record(fav, '2026-12-01', true);
    usePet.setState({ asleep: true });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Feed Mallow' }));
    const tray = await screen.findByRole('dialog', { name: 'A snack for Mallow' }, { timeout: 5000 });
    expect(tray).toHaveTextContent('Mallow is asleep. A snack wakes Mallow up gently.');
    expect(tray.querySelector(`[data-snack="${fav}"]`)?.getAttribute('aria-label')).toMatch(/one of the favorites$/);
  });
});

/* ------------------------------------------------------------------ the Snack book */

describe('the Snack book card', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    fresh();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('starts empty and says how to give a snack, with soft outlines and no pressure', () => {
    render(createElement(SnackBook));
    const book = screen.getByRole('region', { name: 'Snack book' });
    expect(book).toHaveTextContent('Snacks Mallow tries show up here. Tap Feed on Home to give Mallow one.');
    expect(book).toHaveTextContent('0 of 24 snacks tried');
    expect(book.querySelectorAll('li[aria-hidden]').length).toBe(24);
    expect(book).not.toHaveTextContent('???');
  });

  it('lists the snacks tried with their day, favorites as hearts, outlines for the rest', () => {
    useSnackBook.getState().record('honey-drop', '2026-12-01', true);
    useSnackBook.getState().record('berry', '2026-12-02', false);
    render(createElement(SnackBook));
    const book = screen.getByRole('region', { name: 'Snack book' });
    expect(book).toHaveTextContent('2 of 24 snacks tried');
    expect(book).toHaveTextContent('1 favorite found');
    expect(book).toHaveTextContent(/Honey drop, First tried Dec 1, one of the favorites/);
    expect(book).toHaveTextContent(/Berry, First tried Dec 2/);
    expect(book.querySelectorAll('li[aria-hidden]').length).toBe(22);
    expect(book).toHaveTextContent('Seasonal snacks show up in their own season.');
  });
});
