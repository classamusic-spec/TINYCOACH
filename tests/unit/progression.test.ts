import { beforeEach, describe, expect, it } from 'vitest';
import { useProgress } from '@/stores/progressStore';
import { useHabits, completionKey } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { completeHabit, undoHabit, syncRoutineBonus } from '@/game/services/habitService';
import { grant, todayKey } from '@/game/services/progression';
import { gameEvents } from '@/game/core/events';
import { EVOLUTION_DEW, HABIT_XP, LEVEL_UP_DEW, ROUTINE_BONUS_XP, SUNBEAM_GOAL } from '@/game/rules/economy';

function freshState() {
  localStorage.clear();
  gameEvents.clear();
  useProgress.getState().reset();
  useHabits.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC', dayStartHour: 0 });
  useProgress.getState().hatch();
}

function addHabit(title = 'Drink water', timeOfDay: 'morning' | 'evening' | 'anytime' = 'morning') {
  return useHabits.getState().addHabit({
    title,
    emoji: '💧',
    category: 'hydration',
    size: 'small',
    timeOfDay,
    schedule: { kind: 'daily' },
  });
}

describe('progress ledger', () => {
  beforeEach(freshState);

  it('awards an idempotency key exactly once', () => {
    const p = useProgress.getState();
    expect(p.award('k1', { amount: 10, dew: 2, reason: 'habit', dateKey: '2026-01-01' }).awarded).toBe(true);
    expect(useProgress.getState().award('k1', { amount: 10, dew: 2, reason: 'habit', dateKey: '2026-01-01' }).awarded).toBe(false);
    expect(useProgress.getState().xpTotal).toBe(10);
  });

  it('pays level-up Dewdrops once even if XP dips and returns', () => {
    const p = useProgress.getState();
    p.award('a', { amount: 50, dew: 0, reason: 'habit', dateKey: 'd' });
    expect(useProgress.getState().dew).toBe(LEVEL_UP_DEW);
    useProgress.getState().revoke('a');
    useProgress.getState().award('b', { amount: 50, dew: 0, reason: 'habit', dateKey: 'd' });
    expect(useProgress.getState().dew).toBe(LEVEL_UP_DEW);
  });

  it('queues evolution, preserves XP overflow, and pays evolution Dewdrops once', () => {
    useProgress.getState().award('big', { amount: 130, dew: 0, reason: 'bonus', dateKey: 'd' });
    expect(useProgress.getState().pendingEvolution).toBe(2);
    const dewBefore = useProgress.getState().dew;
    expect(useProgress.getState().completeEvolution()).toBe(2);
    const s = useProgress.getState();
    expect(s.stage).toBe(2);
    expect(s.xpTotal).toBe(130); // overflow kept
    expect(s.dew).toBe(dewBefore + EVOLUTION_DEW);
    expect(s.pendingEvolution).toBeNull();
  });

  it('never regresses a stage when XP is revoked', () => {
    useProgress.getState().award('big', { amount: 120, dew: 0, reason: 'bonus', dateKey: 'd' });
    useProgress.getState().completeEvolution();
    useProgress.getState().revoke('big');
    expect(useProgress.getState().stage).toBe(2);
    expect(useProgress.getState().xpTotal).toBe(0);
  });

  it('refuses to spend more Dewdrops than owned', () => {
    useProgress.getState().award('x', { amount: 0, dew: 5, reason: 'bonus', dateKey: 'd' });
    expect(useProgress.getState().spendDew(10, 'buy')).toBe(false);
    expect(useProgress.getState().spendDew(5, 'buy')).toBe(true);
    expect(useProgress.getState().dew).toBe(0);
  });
});

describe('habit completion service', () => {
  beforeEach(freshState);

  it('awards XP exactly once per habit per local day', () => {
    const h = addHabit();
    const first = completeHabit(h.id);
    expect(first.status).toBe('completed');
    expect(completeHabit(h.id).status).toBe('already');
    expect(useProgress.getState().xpTotal).toBe(HABIT_XP.small);
  });

  it('check → undo → check cannot farm XP', () => {
    const h = addHabit();
    for (let i = 0; i < 5; i += 1) {
      completeHabit(h.id);
      undoHabit(h.id);
    }
    expect(useProgress.getState().xpTotal).toBe(0);
    completeHabit(h.id);
    expect(useProgress.getState().xpTotal).toBe(HABIT_XP.small);
    expect(Object.keys(useHabits.getState().completions)).toEqual([completionKey(h.id, todayKey())]);
  });

  it('low-energy alternative still counts, for the tiny amount', () => {
    const h = addHabit();
    const res = completeHabit(h.id, { lowEnergy: true });
    expect(res.status === 'completed' && res.xp).toBe(HABIT_XP.tiny);
  });

  it('grants a routine bonus when a part of day is complete and revokes it on undo', () => {
    const a = addHabit('Water', 'morning');
    const b = addHabit('Stretch', 'morning');
    completeHabit(a.id);
    expect(useProgress.getState().xpTotal).toBe(HABIT_XP.small);
    const res = completeHabit(b.id);
    expect(res.status === 'completed' && res.routineBonus).toBe(true);
    expect(useProgress.getState().xpTotal).toBe(HABIT_XP.small * 2 + ROUTINE_BONUS_XP);
    undoHabit(b.id);
    expect(useProgress.getState().xpTotal).toBe(HABIT_XP.small);
    expect(syncRoutineBonus('morning', todayKey())).toBe(false);
  });

  it('fills the Sunbeam after the daily goal and awards one postcard', () => {
    const day = todayKey();
    for (let i = 0; i < SUNBEAM_GOAL + 2; i += 1) {
      grant(`step-${i}`, { xp: 1, dew: 0, reason: 'bonus', dateKey: day });
    }
    const s = useProgress.getState();
    expect(s.sunbeam[day]?.claimed).toBe(true);
    expect(s.postcards).toHaveLength(1);
  });

  it('emits presentation events for the 3D companion', () => {
    const seen: string[] = [];
    gameEvents.on('habit:completed', () => seen.push('completed'));
    gameEvents.on('pet:react', (p) => seen.push(`pet:${p.action}`));
    const h = addHabit();
    completeHabit(h.id);
    expect(seen).toEqual(['completed', 'pet:happy']);
  });
});
