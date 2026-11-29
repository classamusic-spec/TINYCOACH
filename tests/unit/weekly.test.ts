/**
 * Regression (audit F3): a weekly habit ("Run 3× a week") stopped counting as due once its weekly goal
 * was met — it no longer blocks the routine bonus, "everything bloomed", or the next-step suggestion.
 */
import { describe, expect, it, beforeEach } from 'vitest';
import { completionKey, isExpectedOn, useHabits, weekCheckIns, type Completion } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { syncRoutineBonus } from '@/game/services/habitService';
import { gameEvents } from '@/game/core/events';

const done = (habitId: string, dateKey: string): [string, Completion] => [
  completionKey(habitId, dateKey),
  { key: completionKey(habitId, dateKey), habitId, dateKey, at: `${dateKey}T08:00:00.000Z`, xp: 10, lowEnergy: false },
];

beforeEach(() => {
  localStorage.clear();
  gameEvents.clear();
  useHabits.getState().reset();
  useProgress.getState().reset();
  useProgress.getState().hatch();
});

describe('weekly habits', () => {
  it('stop being due once the weekly goal is met, but stay listed on a day they were done', () => {
    const run = useHabits.getState().addHabit({
      title: 'Run',
      emoji: '🏃',
      category: 'movement',
      size: 'small',
      timeOfDay: 'morning',
      schedule: { kind: 'weekly', timesPerWeek: 2 },
    });
    // 2026-06-01 is a Monday
    const completions = Object.fromEntries([done(run.id, '2026-06-01'), done(run.id, '2026-06-02')]);
    expect(weekCheckIns(run.id, '2026-06-03', completions)).toBe(2);
    expect(isExpectedOn(run, '2026-06-02', completions)).toBe(true); // done that day
    expect(isExpectedOn(run, '2026-06-03', completions)).toBe(false); // goal met: not due Wednesday
    expect(isExpectedOn(run, '2026-06-08', completions)).toBe(true); // new week
  });

  it('a met weekly habit no longer blocks the morning routine bonus', () => {
    const hs = useHabits.getState();
    const run = hs.addHabit({ title: 'Run', emoji: '🏃', category: 'movement', size: 'small', timeOfDay: 'morning', schedule: { kind: 'weekly', timesPerWeek: 1 } });
    const water = hs.addHabit({ title: 'Water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    const bed = hs.addHabit({ title: 'Bed', emoji: '🛏️', category: 'organization', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' } });
    useHabits.setState({
      completions: Object.fromEntries([done(run.id, '2026-06-01'), done(water.id, '2026-06-02'), done(bed.id, '2026-06-02')]),
    });
    expect(syncRoutineBonus('morning', '2026-06-02')).toBe(true);
    expect(useProgress.getState().hasAward('routine:morning:2026-06-02')).toBe(true);
  });
});
