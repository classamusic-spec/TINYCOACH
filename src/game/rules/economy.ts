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
/** Focus Dewdrops per day (two-minute sessions used to farm up to 75 a day). */
export const FOCUS_DEW_DAILY_CAP = 6;

/** Dewdrops for one focus session: 1 (under 10 min), 2 (10–24), 3 (25+), within the daily cap. */
export function focusDew(minutesCompleted: number, dewAlreadyToday: number): number {
  if (minutesCompleted < FOCUS_MIN_MINUTES_FOR_REWARD) return 0;
  const base = minutesCompleted >= 25 ? FOCUS_DEW : minutesCompleted >= 10 ? 2 : 1;
  return Math.max(0, Math.min(base, FOCUS_DEW_DAILY_CAP - dewAlreadyToday));
}
export const FOCUS_MIN_MINUTES_FOR_REWARD = 2;

export const LEVEL_UP_DEW = 10;
export const EVOLUTION_DEW = 30;

/** Sunbeam: the daily "tiny steps" meter. */
export const SUNBEAM_GOAL = 5;
/**
 * The day's Sunbeam fits your plan: as many steps as you planned (1–5). A one-habit plan fills it with one
 * step, so everyone can reach the daily postcard; bigger plans cap at five.
 */
export function sunbeamGoalFor(plannedSteps: number): number {
  return Math.max(1, Math.min(SUNBEAM_GOAL, Math.floor(plannedSteps)));
}
/** Hatching counts as the first tiny step (onboarding). */
export const HATCH_XP = 5;
export const HATCH_DEW = 1;
/*
 * The welcome-back gift after 2+ days away is no longer currency (it was 5 Dewdrops): a pressed flower you can see,
 * in a fixed order, at most once a week, never growing with absence (rules/pressedFlowers.ts, WelcomeBack.tsx).
 */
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

/*
 * Bonus quests (tasks batch, 2026-12-01): an optional micro-quest is a tiny step worth a little XP, once per quest
 * (`quest:<day>:<id>`), no Dewdrops; at most one Sunbeam ray a day comes from quests (like focus), so they can help
 * the day along but never stand in for its plan.
 */
export const QUEST_XP = 2;
export const QUEST_DEW = 0;
