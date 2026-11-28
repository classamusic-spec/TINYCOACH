/**
 * Tamagotchi-style care — without punishment.
 *
 * Joy is a decorative 0..5 heart meter. Care raises it; it drifts back to
 * a "content" floor over time and NEVER drops below it. The companion is
 * never hungry, sick, sad, or in danger because the user was away.
 */

export type CareAction = 'water' | 'sunlight' | 'pat' | 'play' | 'tuck';

export const JOY_MAX = 5;
export const JOY_FLOOR = 2; // "content" — still smiling
export const JOY_DECAY_PER_HOUR = 0.25;

export interface CareDef {
  id: CareAction;
  label: string;
  verb: string;
  joy: number;
  /** Repeats inside this window still animate but don't add joy. */
  cooldownMinutes: number;
}

export const CARE: Record<CareAction, CareDef> = {
  water: { id: 'water', label: 'Water', verb: 'Watering', joy: 1, cooldownMinutes: 90 },
  sunlight: { id: 'sunlight', label: 'Sunshine', verb: 'Sunbathing', joy: 1, cooldownMinutes: 90 },
  pat: { id: 'pat', label: 'Pat', verb: 'Patting', joy: 0.5, cooldownMinutes: 10 },
  play: { id: 'play', label: 'Play', verb: 'Playing', joy: 1, cooldownMinutes: 45 },
  tuck: { id: 'tuck', label: 'Tuck in', verb: 'Tucking in', joy: 0.5, cooldownMinutes: 240 },
};

export function decayedJoy(joy: number, lastUpdatedMs: number, nowMs: number): number {
  const hours = Math.max(0, (nowMs - lastUpdatedMs) / 3_600_000);
  if (joy <= JOY_FLOOR) return joy < JOY_FLOOR ? JOY_FLOOR : joy;
  return Math.max(JOY_FLOOR, joy - hours * JOY_DECAY_PER_HOUR);
}

export function careAvailable(lastAtMs: number | undefined, action: CareAction, nowMs: number): boolean {
  if (!lastAtMs) return true;
  return nowMs - lastAtMs >= CARE[action].cooldownMinutes * 60_000;
}

export function applyCare(
  joy: number,
  lastUpdatedMs: number,
  lastActionMs: number | undefined,
  action: CareAction,
  nowMs: number,
): { joy: number; rewarded: boolean } {
  const base = decayedJoy(joy, lastUpdatedMs, nowMs);
  if (!careAvailable(lastActionMs, action, nowMs)) return { joy: base, rewarded: false };
  return { joy: Math.min(JOY_MAX, base + CARE[action].joy), rewarded: true };
}
