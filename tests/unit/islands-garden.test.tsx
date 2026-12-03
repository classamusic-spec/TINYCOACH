/**
 * Garden: the islets found (name and arrival day) with the next one as a soft silhouette, only after Prism; and the
 * Plants page (plants batch: every habit's plant — on the island, waiting for a spot, resting; days done, never missed).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { IsletShelf } from '@/features/garden/IsletShelf';
import { RootedHabits } from '@/features/garden/RootedHabits';
import { isletDef, isletOrder } from '@/game/rules/islets';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

describe('Garden islands sections', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T10:00:00Z'));
    useSettings.setState({ dayStartHour: 0 });
    useIslands.setState({ islets: [], plants: [], young: [] });
    useHabits.setState({ habits: [], completions: {} });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  // arc batch: islets keep their own schedule in days showed up, at any form; before the first, one plain line
  it('before the first islet: one plain line about it, at any form, and nothing else', () => {
    useProgress.setState({ stage: 3, showedUpDays: days(40, '2026-12-19'), deckSeed: 'g' });
    useIslands.setState({ islets: [] });
    render(<IsletShelf />);
    const section = screen.getByRole('region', { name: 'Islets' });
    expect(within(section).getByText('A little islet drifts close to the island after 20 more days you show up.')).toBeInTheDocument();
    expect(within(section).queryByRole('list')).toBeNull();
    expect(section).not.toHaveTextContent(/of 6/);
  });

  // journal track (flavor pass): only the islets found (no "1 of 6", no silhouette); the next one is one plain line
  it('list the islets found with the day each arrived, and the next one as one plain line', () => {
    useProgress.setState({ stage: 3, showedUpDays: days(81, '2026-12-19'), deckSeed: 'g' });
    const [first, second] = isletOrder('g');
    useIslands.setState({ islets: [{ id: first!, day: '2026-12-03' }] });
    render(<IsletShelf />);
    const section = screen.getByRole('region', { name: 'Islets' });
    expect(section).not.toHaveTextContent(/of 6/);
    expect(within(section).getByText(isletDef(first!).name)).toBeInTheDocument();
    expect(within(section).getByText('Arrived Dec 3')).toBeInTheDocument();
    expect(within(section).getByText('Next islet: after 9 more days you show up.')).toBeInTheDocument();
    expect(within(section).queryByText(isletDef(second!).name)).toBeNull(); // no spoiler
  });

  it('list every plant: rooted first, then young ones by stage and days done (never days missed)', () => {
    const habits = useHabits.getState();
    const water = habits.addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const walk = habits.addHabit({ title: 'Walk', emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const d of days(34, '2026-12-19')) habits.setCompletion(`habit:${water.id}:${d}`, { key: `habit:${water.id}:${d}`, habitId: water.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
    for (const d of days(12, '2026-12-19')) habits.setCompletion(`habit:${walk.id}:${d}`, { key: `habit:${walk.id}:${d}`, habitId: walk.id, dateKey: d, at: '', xp: 5, lowEnergy: true });
    useIslands.setState({ plants: [{ habitId: water.id, name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-12-06', bloomedOn: null }] });
    useIslands.getState().placeAll();
    render(
      <MemoryRouter>
        <RootedHabits />
      </MemoryRouter>,
    );
    const items = within(screen.getByRole('region', { name: 'On the island' })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Drink water');
    expect(items[0]).toHaveTextContent('Rooted');
    expect(items[0]).toHaveTextContent('reed pond · rooted · 34 days done');
    expect(items[1]).toHaveTextContent('Walk');
    expect(items[1]).toHaveTextContent('young birch · leafy · 12 days done');
    expect(screen.getByRole('button', { name: 'Show me “Walk” on the island' })).toBeInTheDocument();
    expect(screen.queryByText(/missed/i)).toBeNull();
  });
});
