/**
 * Progression service — the ONLY way features grant or revoke rewards.
 * Habits, routines, focus, and mood all call `grant`/`ungrant`; nobody
 * mutates XP directly. Presentation reacts through `gameEvents`.
 */
import { gameEvents } from '@/game/core/events';
import { useProgress, type AwardResult, type XpReason } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { SUNBEAM_GOAL } from '@/game/rules/economy';
import { dateKey, type DateKey } from '@/utils/time';

export function todayKey(now: Date = new Date()): DateKey {
  const s = useSettings.getState();
  return dateKey(now, s.timeZone, s.dayStartHour);
}

export interface GrantInput {
  xp: number;
  dew: number;
  reason: XpReason;
  dateKey: DateKey;
  /** Counts as a "tiny step" toward today's Sunbeam (default true). */
  sunbeam?: boolean;
}

export interface GrantResult extends AwardResult {
  sunbeamCount: number;
  sunbeamFull: boolean;
  postcardId: string | null;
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
      const sb = useProgress.getState().addSunbeamStep(input.dateKey, key);
      sunbeamCount = sb.count;
      sunbeamFull = sb.becameFull;
      postcardId = sb.postcardId;
      gameEvents.emit('sunbeam:progress', { count: sb.count, goal: SUNBEAM_GOAL });
      if (sb.becameFull && sb.postcardId) {
        gameEvents.emit('sunbeam:full', { dateKey: input.dateKey, postcardId: sb.postcardId });
      }
    }
    const pending = useProgress.getState().pendingEvolution;
    if (pending !== null) {
      gameEvents.emit('evolution:ready', { from: useProgress.getState().stage, to: pending });
    }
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
    gameEvents.emit('sunbeam:progress', { count: sb?.keys.length ?? 0, goal: SUNBEAM_GOAL });
    gameEvents.emit('xp:changed', {
      delta: -(award?.amount ?? 0),
      total: useProgress.getState().xpTotal,
      reason: 'undo',
    });
  }
  return ok;
}
