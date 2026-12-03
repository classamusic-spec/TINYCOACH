import { beforeEach, describe, expect, it } from 'vitest';
import { useProgress } from '@/stores/progressStore';
import { useHabits, completionKey } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { completeHabit, undoHabit, syncRoutineBonus } from '@/game/services/habitService';
import { grant, plannedSteps, sunbeamGoalToday, todayKey, ungrant } from '@/game/services/progression';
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

  // (arc batch: Budling comes on the 3rd day showed up; it was the 2nd)
  it('three days showed up queue Budling; the evolution pays Dewdrops once and XP is untouched', () => {
    grant('a', { xp: 130, dew: 0, reason: 'bonus', dateKey: '2026-06-01' });
    expect(useProgress.getState().pendingEvolution).toBeNull(); // XP alone never grows the companion now
    grant('b', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-02' });
    expect(useProgress.getState().pendingEvolution).toBeNull();
    grant('c', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-03' });
    expect(useProgress.getState().showedUpDays).toEqual(['2026-06-01', '2026-06-02', '2026-06-03']);
    expect(useProgress.getState().pendingEvolution).toBe(2);
    const dewBefore = useProgress.getState().dew;
    expect(useProgress.getState().completeEvolution()).toBe(2);
    const s = useProgress.getState();
    expect(s.stage).toBe(2);
    expect(s.xpTotal).toBe(140);
    expect(s.dew).toBe(dewBefore + EVOLUTION_DEW);
    expect(s.pendingEvolution).toBeNull();
  });

  it('undoing the only step of the day that would have grown the companion un-queues it (audit F1)', () => {
    grant('a', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-01' });
    grant('b', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-02' });
    grant('c', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-03' });
    expect(useProgress.getState().pendingEvolution).toBe(2);
    ungrant('c', '2026-06-03');
    expect(useProgress.getState().showedUpDays).toEqual(['2026-06-01', '2026-06-02']);
    expect(useProgress.getState().pendingEvolution).toBeNull();
    expect(useProgress.getState().completeEvolution()).toBeNull();
    expect(useProgress.getState().stage).toBe(1);
  });

  it('never regresses a form when steps are undone later', () => {
    grant('a', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-01' });
    grant('b', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-02' });
    grant('c', { xp: 5, dew: 0, reason: 'habit', dateKey: '2026-06-03' });
    useProgress.getState().completeEvolution();
    ungrant('c', '2026-06-03');
    ungrant('b', '2026-06-02');
    ungrant('a', '2026-06-01');
    expect(useProgress.getState().stage).toBe(2);
    expect(useProgress.getState().showedUpDays).toEqual([]);
  });

  it('migrates v1 saves: Budling was inserted, so later forms shift up and keep their paid Dewdrops', async () => {
    const at = '2026-11-01T10:00:00.000Z';
    localStorage.setItem(
      'tc.progress.v1',
      JSON.stringify({
        version: 1,
        state: {
          hatched: true,
          stage: 3, // v1 Starbloom
          xpTotal: 420,
          dew: 77,
          pendingEvolution: 4, // v1 Prism Guardian
          evolutionHistory: [
            { stage: 1, at, xp: 0 },
            { stage: 2, at, xp: 100 },
            { stage: 3, at, xp: 300 },
          ],
          history: [
            { at, key: 'evolution:2', xp: 0, dew: EVOLUTION_DEW, reason: 'evolution' },
            { at, key: 'evolution:3', xp: 0, dew: EVOLUTION_DEW, reason: 'evolution' },
            { at, key: 'habit:a:2026-11-01', xp: 10, dew: 2, reason: 'habit' },
          ],
        },
      }),
    );
    await useProgress.persist.rehydrate();
    const s = useProgress.getState();
    expect(s.stage).toBe(4); // still Starbloom
    expect(s.pendingEvolution).toBeNull(); // 420 XP is short of the new Prism threshold (900)
    expect(s.evolutionHistory.map((e) => e.stage)).toEqual([1, 3, 4]);
    expect(s.history.map((h) => h.key)).toEqual(['evolution:3', 'evolution:4', 'habit:a:2026-11-01']);
    expect(s.xpTotal).toBe(420);
    expect(s.dew).toBe(77);
  });

  it('migrating a v1 save with Blossom queued goes through Budling first (audit F2)', async () => {
    localStorage.setItem(
      'tc.progress.v1',
      JSON.stringify({
        version: 1,
        state: {
          hatched: true,
          stage: 1,
          xpTotal: 120,
          dew: 0,
          pendingEvolution: 2,
          evolutionHistory: [],
          history: [],
          awards: {
            'habit:a:2026-06-01': { amount: 40, dew: 0, reason: 'habit', dateKey: '2026-06-01', at: '2026-06-01T08:00:00Z' },
            'habit:a:2026-06-02': { amount: 40, dew: 0, reason: 'habit', dateKey: '2026-06-02', at: '2026-06-02T08:00:00Z' },
            'habit:a:2026-06-03': { amount: 40, dew: 0, reason: 'habit', dateKey: '2026-06-03', at: '2026-06-03T08:00:00Z' },
          },
        },
      }),
    );
    await useProgress.persist.rehydrate();
    // (arc batch: Budling needs 3 days showed up now)
    expect(useProgress.getState().showedUpDays).toEqual(['2026-06-01', '2026-06-02', '2026-06-03']);
    expect(useProgress.getState().pendingEvolution).toBe(2);
    expect(useProgress.getState().completeEvolution()).toBe(2); // Budling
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
    for (let i = 0; i < 7; i += 1) addHabit(`Habit ${i}`);
    for (let i = 0; i < SUNBEAM_GOAL + 2; i += 1) {
      grant(`step-${i}`, { xp: 1, dew: 0, reason: 'bonus', dateKey: day });
    }
    const s = useProgress.getState();
    expect(s.sunbeam[day]?.goal).toBe(SUNBEAM_GOAL); // seven planned habits cap at five
    expect(s.sunbeam[day]?.claimed).toBe(true);
    expect(s.postcards).toHaveLength(1);
  });

  it('a one-habit plan fills the Sunbeam with one step; the goal is fixed at the first step (QW1)', () => {
    const day = todayKey();
    addHabit('Drink water');
    grant('step-a', { xp: 1, dew: 0, reason: 'bonus', dateKey: day });
    expect(useProgress.getState().sunbeam[day]).toMatchObject({ goal: 1, claimed: true });
    expect(useProgress.getState().postcards).toHaveLength(1);
    // adding habits later the same day doesn't move the finish line
    addHabit('Stretch');
    addHabit('Read');
    expect(sunbeamGoalToday(day)).toBe(1);
  });

  it('the hatch is a head start: with one habit planned, the first real step earns the first postcard (QW4)', () => {
    const day = todayKey();
    addHabit('Drink water');
    grant('hatch:first-step', { xp: 5, dew: 1, reason: 'bonus', dateKey: day, sunbeamGoalExtra: 1 });
    expect(useProgress.getState().sunbeam[day]).toMatchObject({ goal: 2, claimed: false, keys: ['hatch:first-step'] });
    grant('habit:first', { xp: 5, dew: 1, reason: 'habit', dateKey: day });
    expect(useProgress.getState().sunbeam[day]?.claimed).toBe(true);
    expect(useProgress.getState().postcards).toHaveLength(1);
  });

  it('nothing planned (or a rest day) still lets one gentle step fill the Sunbeam', () => {
    const day = todayKey();
    expect(plannedSteps(day)).toBe(0);
    expect(sunbeamGoalToday(day)).toBe(1);
    grant('mood:x', { xp: 3, dew: 0, reason: 'mood', dateKey: day });
    expect(useProgress.getState().sunbeam[day]?.claimed).toBe(true);
  });

  it('emits presentation events for the 3D companion', () => {
    const seen: string[] = [];
    gameEvents.on('habit:completed', () => seen.push('completed'));
    gameEvents.on('pet:react', (p) => seen.push(`pet:${p.action}`));
    const h = addHabit();
    addHabit('Stretch');
    completeHabit(h.id);
    // moment batch: every check is the tiny-step moment (a glad beat, the plant grows), whatever else it brings
    expect(seen).toEqual(['completed', 'pet:step']);
  });
});
