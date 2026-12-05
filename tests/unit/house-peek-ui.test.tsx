/**
 * b11 (Mallow's house, track "interior"): a peek inside, the interface (the rules and the 3D are
 * house-interior.test.ts):
 * - "Look inside" beside Knock on the "inside" cue while it's offered (never during a focus session), and the Island
 *   journal's "Mallow's house" card where the cottage stands; a press opens the peek;
 * - the peek's controls: the title and where Mallow is, Close (focus back to the button that opened it), Escape;
 * - the room row: one tap changes the room (saved on the pet); with the pack's lock on, a pack style keeps its picture,
 *   says it comes with the Supporter pack (the label links to the pack) and changes nothing;
 * - the kept things: a button over each, a tap shows its card (name and note), "Back to the room";
 * - it closes by itself when it stops being offered;
 * - Mallow's line once the roof is off: on a visit, not asleep, not with fewer surprises.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetLayers, useToasts } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { HOUSE_INSIDE_LINES, resetHouseInsideTurns } from '@/features/home/lines/houseInside';
import { HouseCueSlot, houseHost } from '@/features/house/HouseSlot';
import { HouseEntry } from '@/features/house/HouseEntry';
import { PeekLayer } from '@/features/house/PeekLayer';
import { peekInfo } from '@/features/house/PeekHost';
import { closePeek, NO_WORLD, openPeek, usePeek } from '@/features/house/peekStore';
import { useFocus } from '@/stores/focusStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useSupporter } from '@/stores/supporterStore';

const NOW = new Date('2026-12-03T10:00:00Z');

function fresh() {
  localStorage.clear();
  usePet.getState().reset();
  usePet.setState({ asleep: false, wokeAt: 0, environment: 'env-meadow', room: 'room-classic' });
  useProgress.setState({ hatched: true, stage: 3 });
  useProfile.setState({ petName: 'Mallow', tutorialDone: true, onboarded: true });
  useSettings.setState({ motion: 'full', timeZone: 'UTC', dayStartHour: 0, bedtimeHour: 22, wakeHour: 7, sleepPlace: 'inside', calm: { lowStim: false, fewerSurprises: false } } as never);
  useStage.setState({ cinematic: null, queued: [], view: 'home', inside: false, stepping: false });
  useFocus.setState({ active: null });
  useSupporter.setState({ gateQa: null, unlocked: false });
  usePetLineStore.setState({ text: null, ambient: false, sleepTalk: false, waiting: false });
  useToasts.getState().clear();
  closePeek();
  usePeek.setState({ world: NO_WORLD, band: null, token: null });
}

beforeAll(async () => {
  await import('@/features/house/HouseCue');
}, 20_000);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  __resetLayers();
  fresh();
});
afterEach(() => {
  cleanup();
  closePeek();
  resetHouseInsideTurns();
  vi.useRealTimers();
});

const inRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('the way in', () => {
  it('the "inside" cue: Look inside beside Knock while it’s offered; a press opens the peek', async () => {
    useStage.setState({ inside: true });
    inRouter(<HouseCueSlot where="home" />);
    const look = await screen.findByRole('button', { name: 'Look inside Mallow’s house' });
    expect(screen.getByRole('button', { name: 'Knock on Mallow’s door' })).toBeTruthy();
    fireEvent.click(look);
    expect(usePeek.getState().open).toBe(true);
    expect(usePeek.getState().from).toBe('cue');
  });

  it('not during a focus session (Knock stays)', async () => {
    useStage.setState({ inside: true });
    useFocus.setState({ active: { kind: 'focus' } as never });
    inRouter(<HouseCueSlot where="home" />);
    await screen.findByRole('button', { name: 'Knock on Mallow’s door' });
    expect(screen.queryByRole('button', { name: 'Look inside Mallow’s house' })).toBeNull();
  });

  it('the Island journal’s card: where the cottage stands, never where it doesn’t', () => {
    useStage.setState({ view: 'garden' });
    const { unmount } = inRouter(<HouseEntry />);
    const card = screen.getByTestId('house-entry');
    expect(within(card).getByRole('heading', { name: 'Mallow’s house' })).toBeTruthy();
    fireEvent.click(within(card).getByRole('button', { name: 'Look inside Mallow’s house' }));
    expect(usePeek.getState().from).toBe('island');
    unmount();
    closePeek();
    usePet.setState({ environment: 'env-starbloom' });
    inRouter(<HouseEntry />);
    expect(screen.queryByTestId('house-entry')).toBeNull();
  });
});

describe('the peek’s controls (PeekLayer)', () => {
  function openWith(world: Partial<typeof NO_WORLD> = {}) {
    const opener = document.createElement('button');
    opener.textContent = 'Look inside';
    document.body.appendChild(opener);
    openPeek('cue', opener);
    usePeek.setState({ world: { ...NO_WORLD, ...world } });
    const view = inRouter(<PeekLayer host={houseHost} info={peekInfo} />);
    return { opener, view };
  }

  it('says whose house and where Mallow is; Close settles it and gives focus back to its button', async () => {
    const { opener } = openWith({ mallow: 'shelf', ready: true });
    const dialog = screen.getByRole('dialog', { name: 'Mallow’s house' });
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(within(dialog).getByText('Mallow is on its rug, by the shelf.')).toBeTruthy();
    const close = within(dialog).getByRole('button', { name: 'Close' });
    await waitFor(() => expect(document.activeElement).toBe(close));
    fireEvent.click(close);
    expect(usePeek.getState().open).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(opener));
    opener.remove();
  });

  it('Escape closes it too', () => {
    const { opener } = openWith();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(usePeek.getState().open).toBe(false);
    opener.remove();
  });

  it('the room row: one tap changes the room (saved on the pet); every style open while the lock is off', () => {
    const { opener } = openWith({ room: 'room-classic' });
    const rooms = screen.getByTestId('peek-rooms');
    expect(within(rooms).getByRole('button', { name: 'Classic' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(within(rooms).getByRole('button', { name: 'Starry night' }));
    expect(usePet.getState().room).toBe('room-starry');
    expect(screen.queryByTestId('peek-room-locked')).toBeNull();
    opener.remove();
  });

  it('with the pack’s lock on, a pack style keeps its picture, says it comes with the pack (one link to it) and changes nothing', () => {
    useSupporter.setState({ gateQa: true });
    const { opener } = openWith({ room: 'room-classic' });
    const rooms = screen.getByTestId('peek-rooms');
    const starry = within(rooms).getByRole('button', { name: 'Starry night, comes with the Supporter pack' });
    expect(starry.querySelector('svg')).toBeTruthy();
    fireEvent.click(starry);
    expect(usePet.getState().room).toBe('room-classic');
    const note = screen.getByTestId('peek-room-locked');
    expect(note.textContent).toContain('Starry night comes with the Supporter pack.');
    expect(within(note).getByRole('link', { name: 'Supporter pack' }).getAttribute('href')).toBe('/supporter');
    // no price, no countdown
    expect(note.textContent).not.toMatch(/\$|\d+ ?(days?|hours?)|limited/i);
    // the classic room still changes freely
    fireEvent.click(within(rooms).getByRole('button', { name: 'Classic' }));
    expect(usePet.getState().room).toBe('room-classic');
    opener.remove();
  });

  it('the kept things: a button over each; a tap shows its card, "Back to the room" returns', async () => {
    const { opener } = openWith({
      ready: true,
      tokens: [
        { key: 'keepsake:ks-clover-button', kind: 'keepsake', id: 'ks-clover-button', day: '2026-11-02', x: 0.4, y: 0.3, shown: true },
        { key: 'flower:daisy', kind: 'flower', id: 'daisy', day: null, x: 0.6, y: 0.3, shown: true },
        { key: 'postcard:pc-acorn', kind: 'postcard', id: 'pc-acorn', day: null, x: 0.5, y: 0.5, shown: false },
      ],
    });
    const clover = screen.getByRole('button', { name: 'Clover button, a keepsake on the shelf' });
    expect(screen.getByRole('button', { name: 'Meadow daisy, a pressed flower in a frame' })).toBeTruthy();
    // (one out of view has no button)
    expect(screen.queryByRole('button', { name: /Acorn hat/ })).toBeNull();
    fireEvent.click(clover);
    const card = await screen.findByTestId('peek-token-card');
    expect(card.textContent).toContain('Clover button');
    expect(card.textContent).toContain('A button that grew in the grass. Somehow.');
    expect(card.textContent).not.toMatch(/\d+ of \d+/);
    // the room row waits under the card
    expect(screen.queryByTestId('peek-rooms')).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Back to the room' }));
    expect(screen.getByTestId('peek-rooms')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clover button, a keepsake on the shelf' })));
    opener.remove();
  });

  it('closes by itself when it stops being offered (a cinematic starts)', () => {
    const { opener } = openWith();
    act(() => useStage.setState({ cinematic: { kind: 'evolve', from: 2, to: 3, startedAt: 0, phase: 'charging' } }));
    expect(usePeek.getState().open).toBe(false);
    opener.remove();
  });

  it('a toast showing as it opens waits until it closes', () => {
    useToasts.getState().push({ title: 'A bunny came by' } as never);
    expect(useToasts.getState().toasts).toHaveLength(1);
    const { opener, view } = openWith();
    expect(useToasts.getState().toasts).toHaveLength(0);
    act(() => void closePeek());
    view.unmount();
    expect(useToasts.getState().toasts).toHaveLength(1);
    opener.remove();
  });
});

describe('Mallow’s line as you look in', () => {
  it('on a visit: one glad line once the roof is off', async () => {
    usePet.setState({ asleep: false });
    useSettings.setState({ sleepPlace: 'outside' } as never);
    openPeek('cue');
    usePeek.setState({ world: { ...NO_WORLD, mallow: 'shelf', ready: false } });
    inRouter(<PeekLayer host={houseHost} info={peekInfo} />);
    act(() => usePeek.setState({ world: { ...NO_WORLD, mallow: 'shelf', ready: true } }));
    await waitFor(() => expect(usePetLineStore.getState().text).toBe(HOUSE_INSIDE_LINES.visit[0]));
  });

  it('asleep in its bed: nothing (it sleeps); with fewer surprises: nothing', async () => {
    openPeek('cue');
    usePeek.setState({ world: { ...NO_WORLD, mallow: 'bed', ready: true } });
    const a = inRouter(<PeekLayer host={houseHost} info={peekInfo} />);
    await new Promise((r) => setTimeout(r, 700));
    expect(usePetLineStore.getState().text).toBeNull();
    a.unmount();
    closePeek();
    useSettings.setState({ calm: { lowStim: false, fewerSurprises: true } } as never);
    openPeek('cue');
    usePeek.setState({ world: { ...NO_WORLD, mallow: 'shelf', ready: true } });
    inRouter(<PeekLayer host={houseHost} info={peekInfo} />);
    await new Promise((r) => setTimeout(r, 700));
    expect(usePetLineStore.getState().text).toBeNull();
  });
});
