/**
 * Tamagotchi-style care — without punishment.
 *
 * Joy is a decorative 0..5 heart meter. Care raises it; it drifts back to
 * a "content" floor over time and NEVER drops below it. The companion is
 * never hungry, sick, sad, or in danger because the user was away.
 */

export type CareAction = 'water' | 'sunlight' | 'pat' | 'play' | 'tuck' | 'feed';

/** Every kind of care, in the bond's tie-break order (bond.ts re-exports it). Lives here, not in bond.ts, so the
 * pet store can check saved care without pulling the bond rules into the first load. Feed comes last, so a tie
 * between the older kinds of care still resolves as it did before snacks existed. */
export const CARE_ACTIONS: readonly CareAction[] = ['water', 'sunlight', 'play', 'tuck', 'pat', 'feed'];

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
  /** How the bond and the year page name it in a sentence ("Snacks"), when that differs from the button's label. */
  noun?: string;
}

export const CARE: Record<CareAction, CareDef> = {
  water: { id: 'water', label: 'Water', verb: 'Watering', joy: 1, cooldownMinutes: 90 },
  sunlight: { id: 'sunlight', label: 'Sunshine', verb: 'Sunbathing', joy: 1, cooldownMinutes: 90 },
  pat: { id: 'pat', label: 'Pat', verb: 'Patting', joy: 0.5, cooldownMinutes: 10 },
  play: { id: 'play', label: 'Play', verb: 'Playing', joy: 1, cooldownMinutes: 45 },
  tuck: { id: 'tuck', label: 'Tuck in', verb: 'Tucking in', joy: 0.5, cooldownMinutes: 240 },
  // A snack from the tray (features/care): about a meal's spacing, longer than water and sunshine (90), shorter than
  // a tuck-in (240), so a few snacks a day grow joy and the bond; more still play the whole little meal.
  feed: { id: 'feed', label: 'Feed', verb: 'Feeding', joy: 1, cooldownMinutes: 120, noun: 'Snacks' },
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

/** After any wake (a tap, "Wake", a care action) the companion stays up this long, even at bedtime. */
export const WAKE_GRACE_MS = 20 * 60 * 1000;

/** Inside the user's bedtime window (Settings → Bedtime / Wake up), which may wrap past midnight. */
export function isBedtime(hour: number, bedtimeHour: number, wakeHour: number): boolean {
  if (bedtimeHour === wakeHour) return false;
  return bedtimeHour > wakeHour ? hour >= bedtimeHour || hour < wakeHour : hour >= bedtimeHour && hour < wakeHour;
}

/**
 * The one answer to "is the companion asleep?" — tucked in, or napping through the user's bedtime
 * unless it was woken in the last WAKE_GRACE_MS. The 3D scene, care dock, bubbles and screen-reader
 * text all read this, so what you see and what the app says always agree.
 */
export function companionAsleep(
  pet: { asleep: boolean; wokeAt?: number },
  sleep: { bedtimeHour: number; wakeHour: number },
  hour: number,
  nowMs: number,
): boolean {
  if (pet.asleep) return true;
  return isBedtime(hour, sleep.bedtimeHour, sleep.wakeHour) && nowMs - (pet.wokeAt ?? 0) > WAKE_GRACE_MS;
}
