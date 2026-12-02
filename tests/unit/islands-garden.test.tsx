/**
 * Garden: the islets found (name and arrival day) with the next one as a soft silhouette, only after Prism; and the
 * rooted habits list (every rooted habit, then gentle progress for the others: days done, never days missed).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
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
    useIslands.setState({ islets: [], plants: [] });
    useHabits.setState({ habits: [], completions: {} });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('show nothing about islets before Prism', () => {
    useProgress.setState({ stage: 4, showedUpDays: days(40, '2026-12-19'), deckSeed: 'g' });
    const { container } = render(<IsletShelf />);
    expect(container).toBeEmptyDOMElement();
  });

  // journal track (flavor pass): only the islets found (no "1 of 6", no silhouette); the next one is one plain line
  it('list the islets found with the day each arrived, and the next one as one plain line', () => {
    useProgress.setState({ stage: 5, showedUpDays: days(66, '2026-12-19'), deckSeed: 'g' });
    const [first, second] = isletOrder('g');
    useIslands.setState({ islets: [{ id: first!, day: '2026-12-03' }] });
    render(<IsletShelf />);
    const section = screen.getByRole('region', { name: 'Islets' });
    expect(section).not.toHaveTextContent(/of 6/);
    expect(within(section).getByText(isletDef(first!).name)).toBeInTheDocument();
    expect(within(section).getByText('Arrived Dec 3')).toBeInTheDocument();
    expect(within(section).getByText('Next islet: in 9 days you show up.')).toBeInTheDocument();
    expect(within(section).queryByText(isletDef(second!).name)).toBeNull(); // no spoiler
  });

  it('list rooted habits first, then gentle progress for the others', () => {
    const habits = useHabits.getState();
    const water = habits.addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const walk = habits.addHabit({ title: 'Walk', emoji: '🚶', category: 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } });
    for (const d of days(34, '2026-12-19')) habits.setCompletion(`habit:${water.id}:${d}`, { key: `habit:${water.id}:${d}`, habitId: water.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
    for (const d of days(12, '2026-12-19')) habits.setCompletion(`habit:${walk.id}:${d}`, { key: `habit:${walk.id}:${d}`, habitId: walk.id, dateKey: d, at: '', xp: 5, lowEnergy: true });
    useIslands.setState({ plants: [{ habitId: water.id, name: 'Drink water', species: 'reeds', spot: 0, rootedOn: '2026-12-06', bloomedOn: null }] });
    render(<RootedHabits />);
    const items = within(screen.getByRole('region', { name: 'Rooted habits' })).getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Drink water');
    expect(items[0]).toHaveTextContent('Rooted');
    expect(items[0]).toHaveTextContent('34 of 66 days');
    expect(items[1]).toHaveTextContent('Walk');
    expect(items[1]).toHaveTextContent('12 of 21 days');
    expect(screen.getByRole('progressbar', { name: 'Walk: 12 of 21 days done' })).toBeInTheDocument();
    expect(screen.queryByText(/missed/i)).toBeNull();
  });
});
