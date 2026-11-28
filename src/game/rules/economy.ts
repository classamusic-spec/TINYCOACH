/**
 * Reward economy — every XP / Dewdrop number in the app comes from here.
 * Deterministic, no randomness, no paid currency. See docs/game-design/ECONOMY.md.
 */

export type HabitSize = 'tiny' | 'small' | 'big';

export const XP_PER_LEVEL = 50;

export const HABIT_XP: Record<HabitSize, number> = {
  tiny: 5,
  small: 10,
  big: 15,
};

export const HABIT_DEW: Record<HabitSize, number> = {
  tiny: 1,
  small: 2,
  big: 3,
};

/** A low-energy alternative still counts — it just earns the tiny amount. */
export const LOW_ENERGY_XP = HABIT_XP.tiny;

export const ROUTINE_BONUS_XP = 10;
export const MOOD_CHECKIN_XP = 5; // once per local day
export const MOOD_CHECKIN_DEW = 1;

export const FOCUS_XP_PER_MINUTE = 1;
export const FOCUS_XP_SESSION_CAP = 25;
export const FOCUS_XP_DAILY_CAP = 50;
export const FOCUS_DEW = 3;
export const FOCUS_MIN_MINUTES_FOR_REWARD = 2;

export const LEVEL_UP_DEW = 10;
export const EVOLUTION_DEW = 30;

/** Sunbeam: the daily "tiny steps" meter. */
export const SUNBEAM_GOAL = 5;
export const SUNBEAM_DEW = 15;

export function levelForXp(xp: number): number {
  return 1 + Math.floor(Math.max(0, xp) / XP_PER_LEVEL);
}

export function levelProgress(xp: number) {
  const safe = Math.max(0, xp);
  const level = levelForXp(safe);
  const into = safe % XP_PER_LEVEL;
  return { level, into, needed: XP_PER_LEVEL, ratio: into / XP_PER_LEVEL };
}

export function focusXp(minutesCompleted: number, alreadyEarnedToday: number): number {
  if (minutesCompleted < FOCUS_MIN_MINUTES_FOR_REWARD) return 0;
  const raw = Math.min(FOCUS_XP_SESSION_CAP, Math.floor(minutesCompleted) * FOCUS_XP_PER_MINUTE);
  const room = Math.max(0, FOCUS_XP_DAILY_CAP - alreadyEarnedToday);
  return Math.min(raw, room);
}
