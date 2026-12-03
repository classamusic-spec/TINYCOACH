import { gameEvents } from '@/game/core/events';
import { HABIT_DEW, HABIT_XP, LOW_ENERGY_XP, ROUTINE_BONUS_XP } from '@/game/rules/economy';
import { completionKey, useHabits, type TimeOfDay, isExpectedOn } from '@/stores/habitStore';
import { grant, todayKey, ungrant, type GrantResult } from './progression';
import type { DateKey } from '@/utils/time';
import { useProgress } from '@/stores/progressStore';
import { persistTogether } from '@/stores/safeStorage';

export type CompleteResult =
  | { status: 'missing' }
  | { status: 'already' }
  | ({ status: 'completed'; xp: number; dew: number; routineBonus: boolean } & GrantResult);

/**
 * Check a habit off for today: the check, its XP and Dewdrops, the Sunbeam step and any routine bonus are saved
 * together or not at all (`persistTogether`; a full storage never leaves a check without its XP), and a save that
 * doesn't fit never stops the action part-way (data audit 2026-11-30).
 */
export function completeHabit(
  habitId: string,
  opts: { lowEnergy?: boolean; now?: Date } = {},
): CompleteResult {
  return persistTogether(() => completeHabitNow(habitId, opts));
}

function completeHabitNow(habitId: string, { lowEnergy = false, now = new Date() }: { lowEnergy?: boolean; now?: Date }): CompleteResult {
  const hs = useHabits.getState();
  const habit = hs.habits.find((h) => h.id === habitId);
  if (!habit) return { status: 'missing' };
  const dk = todayKey(now);
  const key = completionKey(habitId, dk);
  if (hs.completions[key]) return { status: 'already' };

  const xp = lowEnergy ? LOW_ENERGY_XP : HABIT_XP[habit.size];
  const dew = lowEnergy ? HABIT_DEW.tiny : HABIT_DEW[habit.size];
  hs.setCompletion(key, { key, habitId, dateKey: dk, at: now.toISOString(), xp, lowEnergy });
  const res = grant(key, { xp, dew, reason: 'habit', dateKey: dk });

  gameEvents.emit('habit:completed', { habitId, title: habit.title, xp, dew, key });
  const routineBonus = syncRoutineBonus(habit.timeOfDay, dk);
  // moment batch: the tiny-step moment (scene/stepMoment.ts): Mallow faces you for a glad beat and the habit's plant
  // grows. (No spin and confetti for a full Sunbeam or a level-up any more: those celebrate on their own turn.)
  gameEvents.emit('pet:react', { action: 'step' });
  return { status: 'completed', xp, dew, routineBonus, ...res };
}

/** Undo a check (today's, or `day`'s): the check, its XP and its Sunbeam step go together. */
export function undoHabit(habitId: string, opts: { now?: Date; day?: DateKey } = {}): boolean {
  return persistTogether(() => undoHabitNow(habitId, opts));
}

function undoHabitNow(habitId: string, { now = new Date(), day }: { now?: Date; day?: DateKey }): boolean {
  const hs = useHabits.getState();
  const dk = day ?? todayKey(now);
  const key = completionKey(habitId, dk);
  if (!hs.completions[key]) return false;
  hs.setCompletion(key, null);
  ungrant(key, dk);
  const habit = hs.habits.find((h) => h.id === habitId);
  if (habit) syncRoutineBonus(habit.timeOfDay, dk);
  gameEvents.emit('habit:undone', { habitId, key });
  return true;
}

export function isCompleted(habitId: string, day: DateKey): boolean {
  return !!useHabits.getState().completions[completionKey(habitId, day)];
}

/**
 * A routine = every habit scheduled in one part of the day (2+ habits).
 * Completing all of them earns a one-time bonus for that day; undoing one
 * revokes it, so the bonus can never be farmed.
 */
export function syncRoutineBonus(part: TimeOfDay, day: DateKey): boolean {
  if (part === 'anytime') return false;
  const hs = useHabits.getState();
  const members = hs.habits.filter((h) => h.timeOfDay === part && isExpectedOn(h, day, hs.completions));
  const key = `routine:${part}:${day}`;
  const done = members.length >= 2 && members.every((h) => hs.completions[completionKey(h.id, day)]);
  const has = useProgress.getState().hasAward(key);
  if (done && !has) {
    grant(key, { xp: ROUTINE_BONUS_XP, dew: 2, reason: 'routine', dateKey: day, sunbeam: false });
    return true;
  }
  if (!done && has) ungrant(key, day);
  return false;
}
