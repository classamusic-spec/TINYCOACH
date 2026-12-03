/**
 * Home's island moments: an islet's reveal card on the open after its threshold (any form since the arc batch; after
 * any evolution, never over the tour or a dialog), and a habit's "took root" card after the step's own feedback. Each
 * happens once.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { IslandMomentsBody } from '@/features/home/islandMomentsBody';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { todayKey } from '@/game/services/progression';
import { prefersReducedMotion } from '@/stores/settingsStore';
import { isletDef, isletOrder } from '@/game/rules/islets';
import { gameEvents } from '@/game/core/events';
import { __resetLayers, toast, useToasts } from '@/design-system';
import { useHabits } from '@/stores/habitStore';
import { useIslandMoments, useIslands } from '@/stores/islandStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useStage } from '@/game/scene/stageStore';
import { addDays } from '@/utils/time';

const days = (n: number, last: string) => Array.from({ length: n }, (_, i) => addDays(last, -(n - 1 - i)));

function mount() {
  return render(
    <MemoryRouter>
      <IslandMomentsBody
        say={(t) => usePetLineStore.getState().say(t)}
        reduce={prefersReducedMotion(useSettings.getState().motion)}
        today={() => todayKey()}
        childMode={() => false}
      />
    </MemoryRouter>,
  );
}

async function wait(ms: number) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('island moments', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    useSettings.setState({ dayStartHour: 0, motion: 'reduced' });
    useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Mallow' });
    useProgress.setState({ hatched: true, stage: 5, pendingEvolution: null, showedUpDays: days(60, '2026-12-02'), deckSeed: 'moments-seed' });
    useHabits.setState({ habits: [], completions: {} });
    useIslands.setState({ islets: [], plants: [] });
    useStage.setState({ cinematic: null });
    useToasts.getState().clear();
    __resetLayers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('reveals the islet on the open after its threshold, keeps it, and never shows it twice', async () => {
    mount();
    // (reduced motion here: no camera move, the islet fades in)
    await wait(1600);
    const first = isletDef(isletOrder('moments-seed')[0]!);
    const dialog = screen.getByRole('dialog', { name: first.name });
    expect(dialog).toHaveTextContent('A little islet drifted close in the night — and someone built a bridge!');
    expect(useIslands.getState().islets).toEqual([{ id: first.id, day: '2026-12-03' }]);
    // while it shows, Home's camera looks at the new islet (slot 0)… unless motion is reduced
    expect(useIslandMoments.getState().focus).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Lovely!' }));
    await wait(1500);
    // (the card fades out; its exit runs on animation frames, not on these timers)
    expect(useIslandMoments.getState().focus).toBeNull();
    // Mallow goes to have a look
    expect(useIslandMoments.getState().lookout).toBeGreaterThan(0);
    cleanup();
    mount();
    await wait(3000);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('waits for the first-run tour, an evolution and another dialog', async () => {
    useProfile.setState({ tutorialDone: false });
    useProgress.setState({ pendingEvolution: 5 });
    mount();
    await wait(3000);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useProfile.setState({ tutorialDone: true }));
    await wait(3000);
    expect(screen.queryByRole('dialog')).toBeNull(); // the evolution comes first
    act(() => useProgress.setState({ pendingEvolution: null }));
    await wait(1600);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  // arc batch: islets keep their own schedule in days showed up, at any form (they used to wait for Prism Guardian)
  it('does nothing before the threshold or on the day it is reached, and arrives at any form', async () => {
    useProgress.setState({ stage: 3, showedUpDays: days(59, '2026-12-02') });
    mount();
    await wait(3000);
    expect(screen.queryByRole('dialog')).toBeNull();
    act(() => useProgress.setState({ stage: 3, showedUpDays: days(60, '2026-12-03') }));
    await wait(3000);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useIslands.getState().islets).toEqual([]);
    // a Blossom with 60 days reached yesterday: the islet drifts close
    act(() => useProgress.setState({ stage: 3, showedUpDays: days(60, '2026-12-02') }));
    await wait(1600);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useIslands.getState().islets).toHaveLength(1);
  });

  it('looks at the new islet while its card is up (full motion)', async () => {
    useSettings.setState({ motion: 'full' });
    mount();
    await wait(1600);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(useIslandMoments.getState().focus).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Lovely!' }));
    expect(useIslandMoments.getState().focus).toBeNull();
  });

  it('celebrates a habit taking root after the step’s own feedback, once', async () => {
    useProgress.setState({ showedUpDays: days(30, '2026-12-03') });
    const h = useHabits.getState().addHabit({ title: 'Drink water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    for (const d of days(20, '2026-12-02')) useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: d.endsWith('5') });
    mount();
    await wait(2000);
    expect(screen.queryByRole('dialog')).toBeNull();
    // the 21st day is done: its toast and Mallow's line come first
    act(() => {
      useHabits.getState().setCompletion(`habit:${h.id}:2026-12-03`, { key: `habit:${h.id}:2026-12-03`, habitId: h.id, dateKey: '2026-12-03', at: '', xp: 5, lowEnergy: false });
      gameEvents.emit('habit:completed', { habitId: h.id, title: 'Drink water', xp: 5, dew: 1, key: `habit:${h.id}:2026-12-03` });
      toast({ title: '+5 XP', actionLabel: 'Undo', onAction: () => undefined });
    });
    await wait(2500);
    expect(screen.queryByRole('dialog')).toBeNull();
    await wait(3000);
    expect(screen.getByRole('dialog', { name: '“Drink water” took root!' })).toHaveTextContent('21 days, in your own time.');
    expect(useIslands.getState().plants).toEqual([expect.objectContaining({ habitId: h.id, species: 'reeds', spot: 0, rootedOn: '2026-12-03' })]);
    fireEvent.click(screen.getByRole('button', { name: 'Wonderful' }));
    await wait(3000);
    cleanup();
    mount();
    await wait(6000);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useIslands.getState().plants).toHaveLength(1);
  });

  it('an Undo of the 21st check before the card opens means no card', async () => {
    useProgress.setState({ showedUpDays: days(30, '2026-12-03') });
    const h = useHabits.getState().addHabit({ title: 'Read', emoji: '📖', category: 'learning', size: 'small', timeOfDay: 'evening', schedule: { kind: 'daily' } });
    for (const d of days(21, '2026-12-03')) useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
    act(() => gameEvents.emit('habit:completed', { habitId: h.id, title: 'Read', xp: 5, dew: 1, key: 'k' }));
    mount();
    await wait(1000);
    act(() => useHabits.getState().setCompletion(`habit:${h.id}:2026-12-03`, null));
    await wait(6000);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useIslands.getState().plants).toEqual([]);
  });

  it('roots an 11th habit all the same; with every spot taken its card says it waits for one', async () => {
    useProgress.setState({ showedUpDays: days(30, '2026-12-03') });
    useIslands.setState({
      plants: Array.from({ length: 10 }, (_, i) => ({ habitId: `old-${i}`, name: `Old ${i}`, species: 'shrub' as const, spot: i, rootedOn: '2026-11-01', bloomedOn: null })),
    });
    const h = useHabits.getState().addHabit({ title: 'Stretch', emoji: '🧘', category: 'mindfulness', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    for (const d of days(21, '2026-12-03')) useHabits.getState().setCompletion(`habit:${h.id}:${d}`, { key: `habit:${h.id}:${d}`, habitId: h.id, dateKey: d, at: '', xp: 5, lowEnergy: false });
    mount();
    await wait(2500);
    // (plants batch: it now waits for a spot and is placed when one frees up)
    expect(screen.getByRole('dialog', { name: '“Stretch” took root!' })).toHaveTextContent('It is waiting for a spot on the island.');
    expect(useIslands.getState().plants.find((p) => p.habitId === h.id)).toMatchObject({ spot: -1, species: 'lavender' });
    expect(useIslands.getState().plants).toHaveLength(11);
  });
});
