/**
 * Island → Wardrobe → Island pieces (island decor, 2026-12): buying charges the price once and places the piece; a
 * piece you can no longer afford never charges; owned pieces place and come off; a slot's free default always comes
 * back; a completed postcard set offers its frame free — but not while its last card is still riding home.
 * Hidden until earned (journal track, flavor pass): pieces waiting for a form, frames for unfinished sets and pieces
 * beyond the Dewdrops the shelf opened with don't appear at all.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { useProgress } from '@/stores/progressStore';
import { usePet } from '@/stores/petStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useDecorFocus } from '@/game/scene/decorFocus';
import { POSTCARD_SETS } from '@/game/rules/postcards';
import { gameEvents } from '@/game/core/events';
import { IslandShelf } from '@/features/garden/IslandShelf';

const MEADOW = POSTCARD_SETS.find((s) => s.id === 'meadow')!.cardIds;
const card = (name: RegExp) => screen.getByRole('button', { name });

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  usePet.getState().reset();
  useExpeditions.setState({ current: null });
  useProgress.setState({ hatched: true, stage: 3 });
});
afterEach(cleanup);

it('buys a piece once, places it, and shows the balance like the hats', () => {
  useProgress.setState({ dew: 300 });
  render(<IslandShelf />);
  fireEvent.click(card(/^Swing seat/));
  expect(screen.getByRole('alertdialog', { name: 'Swing seat' })).toHaveTextContent('You have 300 Dewdrops');
  const buy = screen.getByRole('button', { name: /Buy for 180/ });
  fireEvent.click(buy);
  for (const b of screen.queryAllByRole('button', { name: /Buy for 180/ })) fireEvent.click(b);
  fireEvent.click(buy);
  expect(useProgress.getState().dew).toBe(120);
  expect(useProgress.getState().history.filter((h) => h.reason === 'purchase' && h.key === 'purchase:bench-swing')).toHaveLength(1);
  expect(usePet.getState().owned).toContain('bench-swing');
  expect(usePet.getState().decor).toEqual(['bench-swing']);
  expect(card(/^Swing seat/)).toHaveAttribute('aria-pressed', 'true');
  expect(card(/^Garden bench/)).toHaveAttribute('aria-pressed', 'false');
  // the camera frames the bench while the shelf is in view (no IntersectionObserver in jsdom: nothing to frame)
  expect(useDecorFocus.getState().focus).toBeNull();
});

it('shows only what the Dewdrops reach; after a purchase the rest stays for the visit and never charges', () => {
  useProgress.setState({ dew: 50 });
  const first = render(<IslandShelf />);
  expect(screen.queryByRole('button', { name: /^Tulip bed/ })).toBeNull(); // 110: not yet
  expect(screen.queryByRole('button', { name: /^Wildflower patch/ })).toBeNull(); // 70
  first.unmount();
  useProgress.setState({ dew: 120 });
  render(<IslandShelf />);
  fireEvent.click(card(/^Wildflower patch/));
  fireEvent.click(screen.getByRole('button', { name: /Buy for 70/ }));
  expect(useProgress.getState().dew).toBe(50);
  // the tulip bed was in reach when the shelf opened: it stays on it, says how many more it needs, and never charges
  fireEvent.click(card(/^Tulip bed/));
  const need = screen.getByRole('button', { name: /Need 60 more/ });
  expect(need).toBeDisabled();
  fireEvent.click(need);
  fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }));
  expect(useProgress.getState().dew).toBe(50);
  expect(usePet.getState().decor).toEqual(['bed-wildflower']);
});

it('places and takes off owned pieces; the free default always comes back', () => {
  usePet.setState({ owned: ['env-meadow', 'lantern-paper', 'bench-log'] });
  render(<IslandShelf />);
  expect(card(/^Glass lantern/)).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(card(/^Paper lantern/));
  expect(usePet.getState().decor).toEqual(['lantern-paper']);
  expect(card(/^Glass lantern/)).toHaveAttribute('aria-pressed', 'false');
  expect(card(/^Paper lantern/)).toHaveTextContent('Placed');
  // tapping it again takes it off: the glass lantern is back
  fireEvent.click(card(/^Paper lantern/));
  expect(usePet.getState().decor).toEqual([]);
  expect(card(/^Glass lantern/)).toHaveAttribute('aria-pressed', 'true');
  // the default puts itself back over another style, and can't be "taken off"
  fireEvent.click(card(/^Log bench/));
  fireEvent.click(card(/^Garden bench/));
  expect(usePet.getState().decor).toEqual([]);
  fireEvent.click(card(/^Garden bench/));
  expect(usePet.getState().decor).toEqual([]);
  // nothing was charged
  expect(useProgress.getState().history.filter((h) => h.reason === 'purchase')).toHaveLength(0);
});

it('leaves a piece that waits for a form off the shelf until that form (no padlock)', () => {
  useProgress.setState({ dew: 999, stage: 3 });
  const before = render(<IslandShelf />);
  expect(screen.queryByRole('button', { name: /^Star lamp/ })).toBeNull();
  expect(document.body.textContent).not.toMatch(/Starbloom|Unlocks at/);
  before.unmount();
  useProgress.setState({ stage: 4 });
  render(<IslandShelf />);
  expect(card(/^Star lamp/)).toHaveTextContent('220');
});

it('offers a free frame for a completed set, not while its last card is still riding home', () => {
  const at = '2026-12-01T09:00:00.000Z';
  useProgress.setState({ postcards: MEADOW.map((id) => ({ id, at, dateKey: '2026-12-01' })) });
  useExpeditions.setState({ current: { id: 'e1', kind: 'trip', world: 'env-meadow', storyId: 's', postcardId: MEADOW.at(-1)!, keepsakeId: null, tripNumber: 1, dateKey: '2026-12-01', packedAt: 1, departedAt: null, departedDay: null, returnedAt: null, toldAt: null } });
  render(<IslandShelf />);
  // not offered yet (no "8/9 found", no padlock): the last card is still riding home
  expect(screen.queryByRole('button', { name: /^Meadow finds, framed/ })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Framed sets' })).toBeNull();
  // the trip comes home and its story is told: the set is complete
  act(() => useExpeditions.setState({ current: null }));
  expect(card(/^Meadow finds, framed/)).toHaveTextContent('Free');
  fireEvent.click(card(/^Meadow finds, framed/));
  expect(usePet.getState().decor).toEqual(['frame-meadow']);
  expect(usePet.getState().owned).toContain('frame-meadow');
  expect(useProgress.getState().history.filter((h) => h.reason === 'purchase')).toHaveLength(0);
  // other sets' frames wait quietly until their set is finished
  expect(screen.queryByRole('button', { name: /^Pond friends, framed/ })).toBeNull();
});

it('says where cottage pieces wait in a place without the cottage', () => {
  usePet.setState({ environment: 'env-starbloom' });
  render(<IslandShelf />);
  expect(screen.getByText(/Starlight grove stands something else where the cottage is/)).toBeInTheDocument();
});
