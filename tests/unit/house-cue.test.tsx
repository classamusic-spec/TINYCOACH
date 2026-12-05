/**
 * b10 (Mallow's house), track "app", the interface, part 2: the "inside" cue and its Knock button (HouseSlot.tsx,
 * HouseCue.tsx); care while Mallow is inside (a visit: one plain note with the Knock button, for every care button;
 * asleep inside: as asleep outside); and Mallow's answer to a knock on Home (HouseLines). Part 1 (where Mallow sleeps,
 * asked once, and changing it) is tests/unit/house-app.test.tsx. Real timers here (only the date is pinned), so the
 * lazy chunks, the cards' exits and waitFor run as usual; a care line a test starts is waited for in that test.
 */
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { CareDock } from '@/features/home/CareDock';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { HOUSE_LINES, resetHouseTurns } from '@/features/home/lines/house';
import { HouseCueSlot, HouseLines } from '@/features/house/HouseSlot';
import { KNOCK_LINE_MS, resetHouseLines } from '@/features/house/houseLines';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';

const NOW = new Date('2026-12-03T10:00:00Z');

function fresh() {
  localStorage.clear();
  usePet.getState().reset();
  usePet.setState({ joy: 3, joyUpdatedAt: NOW.getTime(), asleep: false, wokeAt: 0 });
  useProgress.setState({ hatched: true, stage: 3 });
  useProfile.setState({ petName: 'Mallow', tutorialDone: true });
  useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, sleepPlace: 'outside', calm: { lowStim: false, fewerSurprises: false } } as never);
  useStage.setState({ cinematic: null, queued: [], view: 'home', inside: false });
  useToasts.getState().clear();
  usePetLineStore.setState({ text: null, ambient: false, sleepTalk: false, waiting: false });
  useMemories.getState().markNoteOffered('2026-12-03');
}

const dock = () => render(createElement(MemoryRouter, null, createElement(CareDock)));
const queued = () => useStage.getState().queued;

// the cue's chunk, the house cards' and the lines', warmed once (the slot and the care buttons fetch the same modules)
beforeAll(async () => {
  await import('@/features/house/cards');
  await import('@/features/house/HouseCue');
  await import('@/features/house/houseLines');
}, 20_000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  __resetLayers();
  fresh();
});
afterEach(() => {
  cleanup();
  resetHouseLines();
  vi.useRealTimers();
});

/* ------------------------------------------------------------------ the "inside" cue */

describe('the “inside” cue', () => {
  const cue = () => render(createElement(MemoryRouter, null, createElement(HouseCueSlot, { where: 'home' })));
  const said = () => document.querySelector('[data-house-said]')!.textContent;

  it('shows nothing while Mallow is outside', () => {
    cue();
    expect(document.querySelector('[data-house-cue]')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Knock/ })).toBeNull();
    expect(said()).toBe('');
  });

  it('on a visit: “Mallow is inside the house.” with a little drawn house and a Knock button that knocks', async () => {
    const knocks: boolean[] = [];
    const off = gameEvents.on('house:knock', (e) => knocks.push(e.inside));
    cue();
    act(() => useStage.setState({ inside: true }));
    const box = await waitFor(() => {
      const el = document.querySelector('[data-house-cue]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(box.getAttribute('data-house-cue')).toBe('visit');
    expect(box).toHaveTextContent('Mallow is inside the house.');
    expect(box.querySelector('svg')).not.toBeNull();
    await waitFor(() => expect(said()).toBe('Mallow is inside the house.'));
    const knock = within(box).getByRole('button', { name: 'Knock on Mallow’s door' });
    expect(knock).toHaveTextContent('Knock');
    expect(knock).toHaveAccessibleDescription('Mallow is inside the house.');
    fireEvent.click(knock);
    expect(knocks).toEqual([true]);
    expect(knock).toHaveTextContent('Knocked'); // the tap's own answer, in words
    off();
  });

  it('asleep inside: “Mallow is asleep inside.”; out again, it goes and screen readers hear where Mallow is', async () => {
    usePet.setState({ asleep: true });
    cue();
    act(() => useStage.setState({ inside: true }));
    await waitFor(() => expect(document.querySelector('[data-house-cue="asleep"]')).toHaveTextContent('Mallow is asleep inside.'));
    await waitFor(() => expect(said()).toBe('Mallow is asleep inside.'));
    act(() => useStage.setState({ inside: false }));
    expect(document.querySelector('[data-house-cue]')).toBeNull();
    await waitFor(() => expect(said()).toBe('Mallow is outside.'));
  });

  it('a hidden slot (the Island screen’s form preview) shows no cue but still says where Mallow is', async () => {
    render(createElement(MemoryRouter, null, createElement(HouseCueSlot, { where: 'island', hidden: true })));
    act(() => useStage.setState({ inside: true }));
    expect(document.querySelector('[data-house-cue]')).toBeNull();
    await waitFor(() => expect(said()).toBe('Mallow is inside the house.'));
  });
});

/* ------------------------------------------------------------------ care while Mallow is inside */

describe('care while Mallow is inside', () => {
  it('on a visit, every care button says the same plain thing, with the Knock button, and acts on nothing', async () => {
    const cares: string[] = [];
    const knocks: boolean[] = [];
    const offCare = gameEvents.on('care:done', (e) => cares.push(e.action));
    const offKnock = gameEvents.on('house:knock', (e) => knocks.push(e.inside));
    useStage.setState({ inside: true });
    dock();
    for (const name of ['Water Mallow', 'Sunshine Mallow', 'Feed Mallow', 'Play Mallow', 'Tuck in Mallow']) {
      fireEvent.click(screen.getByRole('button', { name }));
      const note = await screen.findByTestId('inside-care-note', {}, { timeout: 5000 });
      expect(note).toHaveTextContent('Mallow is inside. Knock to call it out.');
      expect(within(note).getByRole('button', { name: 'Knock on Mallow’s door' })).toHaveAccessibleDescription('Mallow is inside. Knock to call it out.');
      fireEvent.click(within(note).getByRole('button', { name: 'Close' }));
      await waitFor(() => expect(screen.queryByTestId('inside-care-note')).toBeNull());
    }
    expect(cares).toEqual([]);
    expect(queued()).toEqual([]);
    expect(usePet.getState().lastCare).toEqual({});
    expect(usePet.getState().asleep).toBe(false);
    expect(screen.queryByRole('dialog', { name: 'A snack for Mallow' })).toBeNull();
    // Knock knocks, and the note goes
    fireEvent.click(screen.getByRole('button', { name: 'Water Mallow' }));
    const note = await screen.findByTestId('inside-care-note', {}, { timeout: 5000 });
    fireEvent.click(within(note).getByRole('button', { name: 'Knock on Mallow’s door' }));
    expect(knocks).toEqual([true]);
    await waitFor(() => expect(screen.queryByTestId('inside-care-note')).toBeNull());
    offCare();
    offKnock();
  });

  it('the note goes by itself once Mallow is out; then care works again', async () => {
    useStage.setState({ inside: true });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Water Mallow' }));
    await screen.findByTestId('inside-care-note', {}, { timeout: 5000 });
    act(() => useStage.setState({ inside: false }));
    await waitFor(() => expect(screen.queryByTestId('inside-care-note')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Water Mallow' }));
    expect(queued()).toEqual(['water']);
    expect(usePet.getState().lastCare.water).toBe(NOW.getTime());
    // (its care line comes 0.7 s later: said here, not in the next test)
    await waitFor(() => expect(usePetLineStore.getState().text).not.toBeNull());
  });

  it('asleep inside, care is the same as asleep outside: Wake wakes it, a care wakes it first', async () => {
    useSettings.setState({ sleepPlace: 'inside' });
    usePet.setState({ asleep: true });
    useStage.setState({ inside: true });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Water Mallow' }));
    expect(queued()).toEqual(['wake', 'water']);
    expect(usePet.getState().asleep).toBe(false);
    expect(screen.queryByTestId('inside-care-note')).toBeNull();
    await waitFor(() => expect(usePetLineStore.getState().text).not.toBeNull()); // (its care line, said here)
    cleanup();
    usePet.setState({ asleep: true });
    useStage.setState({ queued: [] });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Wake Mallow' }));
    expect(queued()).toEqual(['wake']);
    expect(usePet.getState().asleep).toBe(false);
  });

  it('a visit that begins while the snack tray is open: the tray goes and the note says why', async () => {
    await import('@/features/care');
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Feed Mallow' }));
    await screen.findByRole('dialog', { name: 'A snack for Mallow' }, { timeout: 5000 });
    act(() => useStage.setState({ inside: true }));
    await screen.findByTestId('inside-care-note', {}, { timeout: 5000 });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'A snack for Mallow' })).toBeNull());
  });
});

/* ------------------------------------------------------------------ the knock's answer on Home */

describe('Mallow answers a knock (HouseLines on Home)', () => {
  beforeEach(() => resetHouseTurns());

  it('from the cue’s Knock or a tap on the cottage: a line for where it is', async () => {
    render(createElement(HouseLines));
    gameEvents.emit('house:knock', { inside: true });
    await waitFor(() => expect(usePetLineStore.getState().text).toBe(HOUSE_LINES.visit[0]), { timeout: KNOCK_LINE_MS + 3000 });
    usePetLineStore.setState({ text: null });
    gameEvents.emit('house:knock', { inside: false });
    await waitFor(() => expect(usePetLineStore.getState().text).toBe(HOUSE_LINES.outside[0]), { timeout: KNOCK_LINE_MS + 3000 });
  });
});
