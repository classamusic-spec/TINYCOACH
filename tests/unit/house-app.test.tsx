/**
 * b10 (Mallow's house), track "app", the interface, part 1: where Mallow sleeps, asked once at a tuck-in (CareDock
 * `useCare` and features/house/SleepPlaceCard.tsx; "Not now" keeps outside; never asked again either way), changed in
 * Settings (SleepPlaceSetting) and from the bedtime note ("Sleeping outside · Change"). Part 2 (the "inside" cue, care
 * while Mallow is inside, the knock's answer) is tests/unit/house-cue.test.tsx; the rules, the saved field and the lines
 * are tests/unit/house-settings.test.ts.
 *
 * Timers advance with real time here (lazy chunks and waitFor run as usual), and a test's leftover timers (a tuck-in's
 * delayed sleep, 1.6 s) are dropped when it ends instead of putting Mallow to sleep in the next test. (Faked timers
 * leave motion's shared frame loop waiting afterwards, so the cue's tests, which wait for cards to leave, have a file
 * of their own.)
 */
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { CareDock } from '@/features/home/CareDock';
import { CareFan } from '@/features/home/CareFan';
import { SleepPlaceSetting } from '@/features/house/SleepPlaceSetting';
import { TuckNoteOffer } from '@/features/memories/TuckNoteOffer';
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
  useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, sleepPlace: undefined, calm: { lowStim: false, fewerSurprises: false } } as never);
  useStage.setState({ cinematic: null, queued: [], view: 'home', inside: false });
  useToasts.getState().clear();
  // the bedtime note was offered today already: these tests are about the house, not the note
  useMemories.getState().markNoteOffered('2026-12-03');
}

const dock = () => render(createElement(MemoryRouter, null, createElement(CareDock)));
const card = () => screen.findByRole('alertdialog', { name: 'Where should Mallow sleep?' }, { timeout: 5000 });
const queued = () => useStage.getState().queued;

// the house cards' chunk, warmed once (the care buttons fetch the same module)
beforeAll(async () => {
  await import('@/features/house/cards');
}, 20_000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'], shouldAdvanceTime: true });
  vi.setSystemTime(NOW);
  __resetLayers();
  fresh();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/* ------------------------------------------------------------------ asked once, at a tuck-in */

describe('where Mallow sleeps: asked once, at a tuck-in', () => {
  it('the first tuck-in asks first, with two drawn choices; Inside saves it and the tuck-in goes ahead', async () => {
    const seen: string[] = [];
    const off = gameEvents.on('care:done', (e) => seen.push(e.action));
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    const dialog = await card();
    // nothing happened yet: the tuck-in waits for the answer, with no time limit
    expect(usePet.getState().asleep).toBe(false);
    expect(queued()).toEqual([]);
    const choices = within(dialog).getByRole('group', { name: 'Where should Mallow sleep?' });
    const buttons = within(choices).getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual(['Outside, under its quilt', 'Inside the house']);
    for (const b of buttons) {
      expect(b.querySelector('svg')).not.toBeNull(); // a drawn picture with its words
      expect(b).not.toHaveAttribute('aria-pressed'); // nothing marked: nothing was chosen
    }
    expect(within(dialog).getByText('You can change this any time in Settings.')).toBeInTheDocument();
    expect(within(dialog).queryByRole('textbox')).toBeNull(); // one tap, no text
    fireEvent.click(within(dialog).getByRole('button', { name: 'Inside the house' }));
    expect(useSettings.getState().sleepPlace).toBe('inside');
    expect(usePet.getState().asleep).toBe(true);
    expect(queued()).toEqual(['yawn']);
    expect(seen).toEqual(['tuck']);
    off();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('never asks again: the next tuck-in goes ahead at once', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    fireEvent.click(within(await card()).getByRole('button', { name: 'Outside, under its quilt' }));
    expect(useSettings.getState().sleepPlace).toBe('outside');
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Wake Mallow' }));
    expect(usePet.getState().asleep).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    expect(usePet.getState().asleep).toBe(true);
    await act(async () => void (await Promise.resolve()));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  it('“Not now” keeps outside, saves it (the card never comes back) and tucks in', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    fireEvent.click(within(await card()).getByRole('button', { name: 'Not now' }));
    expect(useSettings.getState().sleepPlace).toBe('outside');
    expect(usePet.getState().asleep).toBe(true);
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    act(() => usePet.getState().setAsleep(false));
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    await act(async () => void (await Promise.resolve()));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(usePet.getState().asleep).toBe(true);
  });

  it('Escape is “Not now”', async () => {
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    await card();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useSettings.getState().sleepPlace).toBe('outside');
    expect(usePet.getState().asleep).toBe(true);
  });

  it('isn’t asked once a place is chosen in Settings, or during the first-run tour (it asks after)', async () => {
    useSettings.setState({ sleepPlace: 'inside' });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    expect(usePet.getState().asleep).toBe(true);
    cleanup();
    fresh();
    useProfile.setState({ tutorialDone: false });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    expect(usePet.getState().asleep).toBe(true);
    await act(async () => void (await Promise.resolve()));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(useSettings.getState().sleepPlace).toBeUndefined(); // still to ask
  });

  it('a wake right after a tuck-in keeps Mallow awake (the tuck-in’s delayed sleep is let go)', () => {
    useSettings.setState({ sleepPlace: 'inside' });
    dock();
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    expect(usePet.getState().asleep).toBe(true);
    act(() => vi.advanceTimersByTime(400));
    fireEvent.click(screen.getByRole('button', { name: 'Wake Mallow' }));
    expect(usePet.getState().asleep).toBe(false);
    act(() => vi.advanceTimersByTime(2000));
    expect(usePet.getState().asleep).toBe(false); // (it fell asleep again 1.6 s after the tuck-in, and went back inside)
    expect(screen.getByRole('button', { name: 'Tuck in Mallow' })).toBeInTheDocument();
  });

  it('on phones too: the fan’s Tuck in asks, and the fan folds away', async () => {
    render(createElement(MemoryRouter, null, createElement(CareFan)));
    fireEvent.click(screen.getByRole('button', { name: 'Care for Mallow' }));
    fireEvent.click(screen.getByRole('button', { name: 'Tuck in Mallow' }));
    await card();
    expect(screen.getByRole('button', { name: 'Care for Mallow' })).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Inside the house' }));
    expect(usePet.getState().asleep).toBe(true);
  });
});

/* ------------------------------------------------------------------ changeable */

describe('where Mallow sleeps: changeable', () => {
  it('Settings: two picture options as a radio group, Outside marked until chosen; a tap or the arrows change it', () => {
    render(createElement(SleepPlaceSetting));
    const group = screen.getByRole('radiogroup', { name: 'Where Mallow sleeps' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((r) => r.textContent)).toEqual(['Outside, under its quilt', 'Inside the house']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1]); // one Tab stop
    for (const r of radios) expect(r.querySelector('svg')).not.toBeNull();
    fireEvent.click(radios[1]!);
    expect(useSettings.getState().sleepPlace).toBe('inside');
    expect(screen.getByRole('radio', { name: 'Inside the house' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Inside the house' }), { key: 'ArrowLeft' });
    expect(useSettings.getState().sleepPlace).toBe('outside');
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Outside, under its quilt' }));
  });

  it('the bedtime note says where it sleeps, and Change opens the same card with the place marked', async () => {
    useSettings.setState({ sleepPlace: 'outside' });
    render(createElement(MemoryRouter, null, createElement(TuckNoteOffer, { open: true, onClose: () => undefined })));
    const note = screen.getByRole('region', { name: 'A tiny note about today' });
    expect(within(note).getByText('Sleeping outside')).toBeInTheDocument();
    fireEvent.click(within(note).getByRole('button', { name: 'Change where Mallow sleeps' }));
    const dialog = await card();
    expect(within(dialog).getByRole('button', { name: 'Outside, under its quilt' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByRole('button', { name: 'Inside the house' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Inside the house' }));
    expect(useSettings.getState().sleepPlace).toBe('inside');
    await waitFor(() => expect(within(note).getByText('Sleeping inside')).toBeInTheDocument());
  });

  it('Close changes nothing', async () => {
    useSettings.setState({ sleepPlace: 'inside' });
    render(createElement(MemoryRouter, null, createElement(TuckNoteOffer, { open: true, onClose: () => undefined })));
    fireEvent.click(screen.getByRole('button', { name: 'Change where Mallow sleeps' }));
    fireEvent.click(within(await card()).getByRole('button', { name: 'Close' }));
    expect(useSettings.getState().sleepPlace).toBe('inside');
  });
});
