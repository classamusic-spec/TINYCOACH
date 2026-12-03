/**
 * Progression service — the ONLY way features grant or revoke rewards.
 * Habits, routines, focus, and mood all call `grant`/`ungrant`; nobody
 * mutates XP directly. Presentation reacts through `gameEvents`.
 */
import { gameEvents } from '@/game/core/events';
import { useProgress, type AwardResult, type XpReason } from '@/stores/progressStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { sunbeamGoalFor } from '@/game/rules/economy';
import { isExpectedOn, useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { dateKey, type DateKey } from '@/utils/time';
import { touchActiveDay } from './presence';
import { seasonFor, useSeasonOverride, type Season } from '@/game/world/seasons';
// arc: the seasons' postcard words load in their own chunk, warmed at idle (services/seasonalPostcards.ts)
import '@/game/services/seasonalPostcards';

/** The logical day (`YYYY-MM-DD`) at `now`, in the zone in effect right now (the picked one, or this device's). */
export function todayKey(now: Date = new Date()): DateKey {
  const s = useSettings.getState();
  return dateKey(now, effectiveTimeZone(s), s.dayStartHour);
}

export interface GrantInput {
  xp: number;
  dew: number;
  reason: XpReason;
  dateKey: DateKey;
  /** Counts as a "tiny step" toward today's Sunbeam (default true). */
  sunbeam?: boolean;
  /**
   * Extra planned steps when this grant starts the day's Sunbeam. The hatch is a head start ("1 of 2"), not
   * the finish line: the first real tiny step after it is what earns the first postcard.
   */
  sunbeamGoalExtra?: number;
}

export interface GrantResult extends AwardResult {
  sunbeamCount: number;
  sunbeamFull: boolean;
  postcardId: string | null;
}

/**
 * How many tiny steps are planned for a day: habits still expected that day (weekly goals already met don't
 * count). A rest day or a gentle week plans just one gentle step.
 */
export function plannedSteps(day: DateKey): number {
  const hs = useHabits.getState();
  if (hs.restDays.includes(day)) return 1;
  const gentle = useProfile.getState().gentleUntil;
  if (gentle && gentle >= day) return 1;
  return hs.habits.filter((h) => isExpectedOn(h, day, hs.completions)).length;
}

/** The Sunbeam goal for a day: the stored one once the day has started, otherwise today's plan (1–5). */
export function sunbeamGoalToday(day: DateKey): number {
  return useProgress.getState().sunbeam[day]?.goal ?? sunbeamGoalFor(plannedSteps(day));
}

/**
 * arc: the calendar season of a step's day for the postcard deck (a season's set opens in its season), or a season
 * forced by the QA hooks (`season=…`). The deck follows the calendar even when the island's seasonal dressing is off.
 */
export function deckSeason(day: DateKey): Season {
  const forced = useSeasonOverride.getState().season;
  if (forced && forced !== 'off') return forced;
  return seasonFor(day, effectiveTimeZone(useSettings.getState()));
}

export function grant(key: string, input: GrantInput): GrantResult {
  const store = useProgress.getState();
  const res = store.award(key, { amount: input.xp, dew: input.dew, reason: input.reason, dateKey: input.dateKey });
  let sunbeamCount = store.sunbeam[input.dateKey]?.keys.length ?? 0;
  let sunbeamFull = false;
  let postcardId: string | null = null;
  if (res.awarded) {
    gameEvents.emit('xp:changed', { delta: input.xp, total: useProgress.getState().xpTotal, reason: input.reason });
    for (const level of res.levelsGained) gameEvents.emit('level:up', { level, dew: 10 });
    if (input.sunbeam !== false) {
      const started = useProgress.getState().sunbeam[input.dateKey]?.goal !== undefined;
      const goal = started ? sunbeamGoalToday(input.dateKey) : sunbeamGoalFor(plannedSteps(input.dateKey) + (input.sunbeamGoalExtra ?? 0));
      const sb = useProgress.getState().addSunbeamStep(input.dateKey, key, goal, deckSeason(input.dateKey));
      sunbeamCount = sb.count;
      sunbeamFull = sb.becameFull;
      postcardId = sb.postcardId;
      gameEvents.emit('sunbeam:progress', { count: sb.count, goal: sb.goal, dateKey: input.dateKey });
      if (sb.becameFull && sb.postcardId) {
        gameEvents.emit('sunbeam:full', { dateKey: input.dateKey, postcardId: sb.postcardId });
      }
      // Any tiny step makes this a day you showed up — the count that grows the companion.
      useProgress.getState().markShowedUp(input.dateKey);
    }
    const pending = useProgress.getState().pendingEvolution;
    if (pending !== null) {
      gameEvents.emit('evolution:ready', { from: useProgress.getState().stage, to: pending });
    }
    // Doing something (a step, a check-in, a focus session) means you're here today (presence.ts).
    touchActiveDay();
  }
  return { ...res, sunbeamCount, sunbeamFull, postcardId };
}

export function ungrant(key: string, day: DateKey): boolean {
  const store = useProgress.getState();
  const award = store.awards[key];
  const ok = store.revoke(key);
  if (ok) {
    store.removeSunbeamStep(day, key);
    const sb = useProgress.getState().sunbeam[day];
    // Undoing the only step of a day means you didn't show up that day after all.
    if (!sb || sb.keys.length === 0) useProgress.getState().unmarkShowedUp(day);
    gameEvents.emit('sunbeam:progress', { count: sb?.keys.length ?? 0, goal: sunbeamGoalToday(day), dateKey: day });
    gameEvents.emit('xp:changed', {
      delta: -(award?.amount ?? 0),
      total: useProgress.getState().xpTotal,
      reason: 'undo',
    });
  }
  return ok;
}
