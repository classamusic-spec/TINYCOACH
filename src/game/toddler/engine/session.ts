/**
 * Session limits (parent-configured). Pure helpers so the rules are testable.
 * When the limit is reached the child finishes the current interaction, then
 * sees a gentle rest screen. There is never a countdown shown to the child.
 */
export const SESSION_PRESETS = [0, 5, 10, 15] as const;
export type SessionPreset = (typeof SESSION_PRESETS)[number];

/** If a child is still mid-activity this long after the limit, rest anyway. */
export const SESSION_GRACE_MS = 3 * 60_000;

export function limitReached(elapsedMs: number, limitMin: number): boolean {
  if (!limitMin || limitMin <= 0) return false;
  return elapsedMs >= limitMin * 60_000;
}

export function remainingMs(elapsedMs: number, limitMin: number): number | null {
  if (!limitMin || limitMin <= 0) return null;
  return Math.max(0, limitMin * 60_000 - elapsedMs);
}

/**
 * Should the rest screen appear right now?
 * - Outside an activity: as soon as the limit is reached.
 * - Inside an activity: only after the grace window (normally the activity's
 *   own completion triggers the rest screen first).
 */
export function mustRestNow(elapsedMs: number, limitMin: number, inActivity: boolean): boolean {
  if (!limitReached(elapsedMs, limitMin)) return false;
  if (!inActivity) return true;
  return elapsedMs >= limitMin * 60_000 + SESSION_GRACE_MS;
}

/** "Five more minutes" extends from now, it never resets the whole session. */
export function extendedLimit(elapsedMs: number, extraMin: number): number {
  return Math.ceil(elapsedMs / 60_000) + extraMin;
}
