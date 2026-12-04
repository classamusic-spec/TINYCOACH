/**
 * The Island screen (flavor pass, journal track) rendered with its routes: a fresh save's journal shows Plants only;
 * old Garden links land in the right place; while the wardrobe isn't shown its tab and address fall back to the
 * journal; a page opens from its tile and Back returns to where you were; the Wardrobe shows the Dewdrops.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const unlocked = vi.hoisted(() => ({ wardrobe: true }));
vi.mock('@/features/disclosure/unlocks', () => ({
  isUnlocked: (k: string) => (k === 'wardrobe' ? unlocked.wardrobe : true),
  useUnlocked: (k: string) => (k === 'wardrobe' ? unlocked.wardrobe : true),
}));

import IslandScreen from '@/features/garden/IslandScreen';
import { gameEvents } from '@/game/core/events';
import { useBond } from '@/stores/bondStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useTricks } from '@/stores/trickStore';
import { useVisitors } from '@/stores/visitorStore';

function Where() {
  const loc = useLocation();
  return createElement('output', { 'data-testid': 'where' }, `${loc.pathname}${loc.search}`);
}

function at(path: string | string[]) {
  const entries = Array.isArray(path) ? path : [path];
  return render(
    createElement(
      MemoryRouter,
      { initialEntries: entries, initialIndex: entries.length - 1 },
      createElement(Where),
      createElement(
        Routes,
        null,
        createElement(Route, { path: '/garden/*', element: createElement(IslandScreen) }),
        createElement(Route, { path: '/island/*', element: createElement(IslandScreen) }),
        createElement(Route, { path: '*', element: createElement('p', null, 'Somewhere else') }),
      ),
    ),
  );
}
const where = () => screen.getByTestId('where').textContent;

/** A brand-new garden: hatched, its first habits, nothing else. */
function freshSave() {
  useProgress.getState().reset();
  useProgress.getState().hatch();
  useHabits.getState().reset();
  for (const title of ['Drink water', 'Short walk']) {
    useHabits.getState().addHabit({ title, emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
  }
  usePet.getState().reset();
  useVisitors.getState().reset();
  useTricks.getState().reset();
  useIslands.setState({ islets: [], plants: [] });
  useMemories.setState({ notes: [] });
  useBond.setState({ points: 0, milestones: [], tricks: [], favorite: null });
  useExpeditions.setState({ current: null, stories: [], history: [], keepsakes: [], tripsTaken: 0, dreamsDreamt: 0 });
  useProfile.setState({ petName: 'Mallow', pressedFlowers: [] });
}

beforeEach(() => {
  (Element.prototype as unknown as { scrollTo: () => void }).scrollTo = () => {};
  localStorage.clear();
  gameEvents.clear();
  unlocked.wardrobe = true;
  freshSave();
});
afterEach(cleanup);

describe('the journal landing', () => {
  it('a fresh save shows Plants only, and the line about more pages', () => {
    at('/island');
    const landing = screen.getByTestId('journal-landing');
    const tiles = within(landing).getAllByRole('link');
    expect(tiles.map((t) => t.textContent)).toEqual(['Plants2 plants']);
    expect(tiles[0]).toHaveAttribute('href', '/island/journal/plants');
    expect(landing).toHaveTextContent('More pages appear as you and Mallow spend days together.');
    expect(document.body.textContent).not.toMatch(/locked|of \d|\?\?\?/i);
  });

  it('pages appear as they get something: a note, a care moment, a form', () => {
    useMemories.setState({ notes: [{ id: 'n', day: '2026-12-01', text: 'Tea.', at: '' }] });
    usePet.setState({ careCount: 1 });
    useProgress.setState({ stage: 2 });
    at('/island');
    const names = within(screen.getByTestId('journal-landing'))
      .getAllByRole('link')
      .map((t) => t.getAttribute('href'));
    // (growing into a Budling is also a first: "Budding")
    expect(names).toEqual(['/island/journal/plants', '/island/journal/play', '/island/journal/forms', '/island/journal/firsts', '/memories']);
  });
});

describe('addresses', () => {
  it('old Garden links land on the right place, replacing the old address', () => {
    at('/garden?tab=keepsakes');
    expect(where()).toBe('/island');
    cleanup();
    at('/garden?tab=places');
    expect(where()).toBe('/island/places');
    cleanup();
    at('/garden?tab=evolutions');
    expect(where()).toBe('/island/journal/forms');
    cleanup();
    at('/garden');
    expect(where()).toBe('/island/wardrobe');
  });

  it('while the wardrobe isn’t shown: no Wardrobe tab, and its links open the journal', () => {
    unlocked.wardrobe = false;
    at('/garden');
    expect(where()).toBe('/island');
    expect(screen.getByRole('radiogroup', { name: 'Island section' })).toHaveTextContent('JournalPlaces');
    expect(screen.queryByRole('radio', { name: 'Wardrobe' })).toBeNull();
    cleanup();
    at('/island/wardrobe');
    expect(where()).toBe('/island');
  });

  it('the sub-tabs switch in place (Back still leaves the screen)', async () => {
    at(['/', '/island']);
    fireEvent.click(screen.getByRole('radio', { name: 'Places' }));
    expect(where()).toBe('/island/places');
    expect(await screen.findByRole('button', { name: /Sunny meadow/ }, { timeout: 5000 })).toBeInTheDocument();
  });
});

describe('pages', () => {
  it('a tile opens its page; Back returns to where you were', async () => {
    useProfile.setState({ pressedFlowers: [{ id: 'daisy', day: '2026-12-01' }] });
    at(['/', '/island']);
    fireEvent.click(screen.getByRole('link', { name: /Pressed flowers/ }));
    expect(where()).toBe('/island/journal/flowers');
    const page = await screen.findByRole('region', { name: 'Pressed flowers' }, { timeout: 5000 });
    expect(page).toHaveTextContent('A flower for every welcome back');
    expect(screen.queryByRole('radiogroup', { name: 'Island section' })).toBeNull(); // one thing at a time
    fireEvent.click(within(page).getByRole('button', { name: 'Back' }));
    expect(where()).toBe('/island');
    // opened straight from an address, Back opens the landing
    cleanup();
    at('/island/journal/flowers');
    fireEvent.click(within(await screen.findByRole('region', { name: 'Pressed flowers' }, { timeout: 5000 })).getByRole('button', { name: 'Back' }));
    expect(where()).toBe('/island');
  });

  it('a page reached before it has anything says so plainly', async () => {
    at('/island/journal/finds');
    const page = await screen.findByRole('region', { name: 'Finds' }, { timeout: 5000 });
    expect(page).toHaveTextContent('Nothing here yet. This page fills in as you and Mallow spend days together.');
  });

  it('Firsts: only the firsts done, then the next one as one line', async () => {
    usePet.setState({ careCount: 10 });
    at('/island/journal/firsts');
    const page = await screen.findByRole('region', { name: 'Firsts' }, { timeout: 5000 });
    const done = within(within(page).getByRole('list', { name: 'Firsts done' })).getAllByRole('listitem');
    expect(done).toHaveLength(2);
    expect(page).toHaveTextContent('Hello, world');
    expect(page).toHaveTextContent('Gentle caretaker');
    expect(page).toHaveTextContent('Next: Do one tiny step.');
    expect(page).not.toHaveTextContent('Ten tiny steps');
  });
});

describe('the Wardrobe', () => {
  it('shows the Dewdrops and only what you own or can get now', async () => {
    useProgress.setState({ dew: 30 });
    usePet.setState({ owned: ['env-meadow', 'hat-wizard'] });
    at('/island/wardrobe');
    await screen.findByRole('heading', { name: 'Hats' }, { timeout: 5000 });
    expect(screen.getByRole('img', { name: '30 Dewdrops' })).toBeInTheDocument();
    expect(screen.getByText(/New pieces arrive as you keep showing up\./)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Daisy crown/ })).toHaveTextContent('20');
    expect(screen.getByRole('button', { name: /Ribbon bow/ })).toHaveTextContent('25');
    expect(screen.queryByRole('button', { name: /Cozy beanie/ })).toBeNull(); // 35
    expect(screen.getByRole('button', { name: /Star wizard hat/ })).toHaveTextContent('Owned'); // owned: always shown
    expect(screen.queryByRole('button', { name: /Little crown/ })).toBeNull(); // waits for Blossom
    expect(document.body.querySelector('.lucide-lock')).toBeNull();
    // buying never makes the rest of the shelf vanish mid-visit
    fireEvent.click(screen.getByRole('button', { name: /Daisy crown/ }));
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: /Unlock for 20/ }));
    });
    expect(useProgress.getState().dew).toBe(10);
    expect(screen.getByRole('button', { name: /Ribbon bow/ })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '10 Dewdrops' })).toBeInTheDocument();
  });
});
