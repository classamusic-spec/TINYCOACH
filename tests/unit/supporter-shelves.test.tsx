/**
 * b11, the Supporter pack on the shelves (features/garden/ItemShelf.tsx `useCatalogShop` and `ItemCard`, IslandShelf.tsx,
 * Places.tsx): who has what is the contract's `itemOwned` with `useHasSupporter()`.
 * - lock off (now): a pack item is the person's (worn, placed, chosen; no Dewdrops, not added to what they own), and no
 *   label shows anywhere;
 * - lock on (QA's `gateQa`): a pack item keeps its picture and name, shows the "Supporter pack" label instead of a price,
 *   and pressing it opens the calm card (no Dewdrops spent, nothing worn or placed); one worn or placed before the lock
 *   can always come off; owned pack items stay usable; Dewdrop and free items behave exactly as before.
 * The catalogs hold no pack hat or decor yet (track "collection" adds them), so this file adds one of each for the test.
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSupporter } from '@/stores/supporterStore';
import { gameEvents } from '@/game/core/events';
import { Wardrobe } from '@/features/garden/Wardrobe';
import { Places } from '@/features/garden/Places';
import SupporterScreen from '@/features/supporter/SupporterScreen';

vi.mock('@/features/garden/catalog', async (importOriginal) => {
  const m = await importOriginal<typeof import('@/features/garden/catalog')>();
  const bow = m.CATALOG.find((i) => i.id === 'hat-bow')!;
  const CATALOG = [...m.CATALOG, { ...bow, id: 'hat-testpack', name: 'Test pack hat', price: 0, supporter: true, description: 'A hat made for the tests.' }];
  return { ...m, CATALOG, itemById: (id: string) => CATALOG.find((i) => i.id === id) };
});
vi.mock('@/features/garden/decorCatalog', async (importOriginal) => {
  const m = await importOriginal<typeof import('@/features/garden/decorCatalog')>();
  const log = m.ALL_DECOR.find((i) => i.id === 'bench-log')!;
  const piece = { ...log, id: 'bench-testpack', name: 'Test pack bench', price: 0, supporter: true };
  const ALL_DECOR = [...m.ALL_DECOR, piece];
  return {
    ...m,
    ALL_DECOR,
    DECOR_SECTIONS: m.DECOR_SECTIONS.map((s) => (s.id === 'bench' ? { ...s, items: [...s.items, piece] } : s)),
    decorById: (id: string) => ALL_DECOR.find((i) => i.id === id),
  };
});

const card = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) });
const lockOn = () => useSupporter.setState({ gateQa: true });

beforeAll(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  window.scrollTo = (() => {}) as typeof window.scrollTo;
});
beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  usePet.getState().reset();
  useSupporter.getState().reset();
  useProgress.setState({ hatched: true, stage: 4, dew: 100 });
  usePet.setState({ owned: ['env-meadow', 'decor-lanterns'], equippedHat: null, environment: 'env-meadow', decor: [] });
});
afterEach(cleanup);

const wardrobe = () =>
  render(
    <MemoryRouter>
      <Wardrobe />
    </MemoryRouter>,
  );
const places = () =>
  render(
    <MemoryRouter>
      <Places />
    </MemoryRouter>,
  );
const purchases = () => useProgress.getState().history.filter((h) => h.reason === 'purchase').length;

describe('lock off (the pack open to everyone)', () => {
  it('pack hats and pieces are owned: worn and placed with no Dewdrops, not added to what the person owns, no label', () => {
    wardrobe();
    expect(screen.queryByText('Supporter pack')).toBeNull();
    expect(card('Test pack hat')).toHaveTextContent('Owned');
    fireEvent.click(card('Test pack hat'));
    expect(usePet.getState().equippedHat).toBe('hat-testpack');
    expect(card('Test pack bench')).toHaveTextContent('Owned');
    fireEvent.click(card('Test pack bench'));
    expect(usePet.getState().decor).toEqual(['bench-testpack']);
    expect(usePet.getState().owned).toEqual(['env-meadow', 'decor-lanterns']);
    expect(useProgress.getState().dew).toBe(100);
    expect(purchases()).toBe(0);
  });

  it('the later forms’ worlds are owned in Places and chosen like any place', () => {
    places();
    expect(screen.queryByText('Supporter pack')).toBeNull();
    expect(card('Starlight grove')).toHaveTextContent('Owned');
    fireEvent.click(card('Starlight grove'));
    expect(usePet.getState().environment).toBe('env-starbloom');
    expect(usePet.getState().owned).not.toContain('env-starbloom');
  });

  it('Dewdrop items behave exactly as before (price, confirm, charge once)', () => {
    wardrobe();
    expect(card('Ribbon bow')).toHaveTextContent('25');
    fireEvent.click(card('Ribbon bow'));
    fireEvent.click(screen.getByRole('button', { name: /Unlock for 25/ }));
    expect(useProgress.getState().dew).toBe(75);
    expect(usePet.getState().owned).toContain('hat-bow');
  });
});

describe('lock on, without the pack', () => {
  it('a pack hat keeps its picture and name, shows the label, and opens the calm card; nothing is spent or worn', () => {
    lockOn();
    wardrobe();
    const hat = card('Test pack hat');
    expect(hat).toHaveTextContent('Supporter pack');
    expect(hat).not.toHaveTextContent('Owned');
    expect(hat.querySelector('svg')).not.toBeNull();
    fireEvent.click(hat);
    const dialog = screen.getByRole('alertdialog', { name: 'Test pack hat' });
    expect(dialog).toHaveTextContent('A hat made for the tests.');
    expect(dialog).toHaveTextContent('It comes with the Supporter pack.');
    expect(within(dialog).getByRole('link', { name: 'See the pack' })).toHaveAttribute('href', '/supporter');
    expect(dialog.textContent!.toLowerCase()).not.toMatch(/\$|€|price|unlock for|dewdrop/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
    expect(usePet.getState().equippedHat).toBeNull();
    expect(useProgress.getState().dew).toBe(100);
    expect(purchases()).toBe(0);
    expect(usePet.getState().owned).not.toContain('hat-testpack');
  });

  it('a pack piece on the Island shelf: the label and the card, never placed or bought', () => {
    lockOn();
    wardrobe();
    const bench = card('Test pack bench');
    expect(bench).toHaveTextContent('Supporter pack');
    fireEvent.click(bench);
    expect(screen.getByRole('alertdialog', { name: 'Test pack bench' })).toHaveTextContent('It comes with the Supporter pack.');
    expect(usePet.getState().decor).toEqual([]);
    expect(useProgress.getState().dew).toBe(100);
    expect(screen.queryByRole('button', { name: /Buy for/ })).toBeNull();
  });

  it('a reached world in Places shows the label and says which form it was made for; nothing moves', () => {
    lockOn();
    places();
    expect(card('Honey bloom garden')).toHaveTextContent('Supporter pack');
    expect(card('Sunny meadow')).not.toHaveTextContent('Supporter pack');
    fireEvent.click(card('Honey bloom garden'));
    const dialog = screen.getByRole('alertdialog', { name: 'Honey bloom garden' });
    expect(dialog).toHaveTextContent('Blossom’s own world.');
    expect(usePet.getState().environment).toBe('env-meadow');
    // a form not reached yet still hides its world (no padlocks for what's ahead)
    expect(screen.queryByRole('button', { name: /^Prism isle/ })).toBeNull();
  });

  it('whatever the person owns stays theirs; Dewdrop items still sell as before', () => {
    lockOn();
    usePet.setState({ owned: ['env-meadow', 'decor-lanterns', 'hat-testpack', 'env-blossom'] });
    wardrobe();
    expect(card('Test pack hat')).toHaveTextContent('Owned');
    fireEvent.click(card('Test pack hat'));
    expect(usePet.getState().equippedHat).toBe('hat-testpack');
    expect(card('Ribbon bow')).toHaveTextContent('25');
    fireEvent.click(card('Ribbon bow'));
    expect(screen.getByRole('button', { name: /Unlock for 25/ })).toBeEnabled();
    cleanup();
    places();
    expect(card('Honey bloom garden')).toHaveTextContent('Owned');
    expect(card('Starlight grove')).toHaveTextContent('Supporter pack');
  });

  it('a pack hat worn or a piece placed before the lock can always come off', () => {
    usePet.setState({ equippedHat: 'hat-testpack', decor: ['bench-testpack'] });
    lockOn();
    wardrobe();
    fireEvent.click(card('Test pack hat'));
    expect(usePet.getState().equippedHat).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    fireEvent.click(card('Test pack bench'));
    expect(usePet.getState().decor).toEqual([]);
  });
});

describe('the pack unlocked', () => {
  it('everything in the pack is usable again', () => {
    lockOn();
    useSupporter.getState().setUnlocked(true);
    wardrobe();
    expect(screen.queryByText('Supporter pack')).toBeNull();
    fireEvent.click(card('Test pack hat'));
    expect(usePet.getState().equippedHat).toBe('hat-testpack');
  });
});

it('the pack’s page shows the catalogs’ own pack items by name (hats and decor sets), with their stickers', () => {
  render(
    <MemoryRouter>
      <SupporterScreen />
    </MemoryRouter>,
  );
  expect(screen.getByRole('region', { name: 'Extra hats' })).toHaveTextContent('Test pack hat');
  expect(screen.getByRole('region', { name: 'Decor sets' })).toHaveTextContent('Test pack bench');
  expect(screen.getByRole('region', { name: 'Each later form’s own world' })).toHaveTextContent('Honey bloom gardenStarlight grovePrism isle');
});
