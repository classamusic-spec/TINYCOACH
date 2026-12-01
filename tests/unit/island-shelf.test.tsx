/**
 * Garden → Island shelf (island decor, 2026-12): buying charges the price once and places the piece; an unaffordable
 * piece never charges; owned pieces place and come off; a slot's free default always comes back; form gates explain
 * themselves; a completed postcard set offers its frame free — but not while its last card is still riding home.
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

it('never charges for a piece you can’t afford yet, and says how many more it needs', () => {
  useProgress.setState({ dew: 50 });
  render(<IslandShelf />);
  fireEvent.click(card(/^Tulip bed/));
  const need = screen.getByRole('button', { name: /Need 60 more/ });
  expect(need).toBeDisabled();
  fireEvent.click(need);
  fireEvent.click(screen.getByRole('button', { name: 'Maybe later' }));
  expect(useProgress.getState().dew).toBe(50);
  expect(usePet.getState().decor).toEqual([]);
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

it('explains a form gate instead of selling it early', () => {
  useProgress.setState({ dew: 999, stage: 3 });
  render(<IslandShelf />);
  expect(card(/^Star lamp/)).toHaveTextContent('Starbloom');
  fireEvent.click(card(/^Star lamp/));
  expect(screen.queryByRole('alertdialog')).toBeNull();
  expect(useProgress.getState().dew).toBe(999);
});

it('offers a free frame for a completed set, not while its last card is still riding home', () => {
  const at = '2026-12-01T09:00:00.000Z';
  useProgress.setState({ postcards: MEADOW.map((id) => ({ id, at, dateKey: '2026-12-01' })) });
  useExpeditions.setState({ current: { id: 'e1', kind: 'trip', world: 'env-meadow', storyId: 's', postcardId: MEADOW.at(-1)!, keepsakeId: null, tripNumber: 1, dateKey: '2026-12-01', packedAt: 1, departedAt: null, departedDay: null, returnedAt: null, toldAt: null } });
  render(<IslandShelf />);
  expect(card(/^Meadow finds, framed/)).toHaveTextContent(`${MEADOW.length - 1}/${MEADOW.length} found`);
  fireEvent.click(card(/^Meadow finds, framed/));
  expect(usePet.getState().decor).toEqual([]);
  // the trip comes home and its story is told: the set is complete
  act(() => useExpeditions.setState({ current: null }));
  expect(card(/^Meadow finds, framed/)).toHaveTextContent('Free');
  fireEvent.click(card(/^Meadow finds, framed/));
  expect(usePet.getState().decor).toEqual(['frame-meadow']);
  expect(usePet.getState().owned).toContain('frame-meadow');
  expect(useProgress.getState().history.filter((h) => h.reason === 'purchase')).toHaveLength(0);
  // other sets show how far along they are
  expect(card(/^Pond friends, framed/)).toHaveTextContent('0/9 found');
});

it('says where cottage pieces wait in a place without the cottage', () => {
  usePet.setState({ environment: 'env-starbloom' });
  render(<IslandShelf />);
  expect(screen.getByText(/Starlight grove stands something else where the cottage is/)).toBeInTheDocument();
});
