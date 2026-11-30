/**
 * The last day you were here (`profile.lastActiveDay`), kept fresh while the app is in use (data audit 2026-11-30).
 *
 * It used to be written only when Home mounted, so with Home kept mounted (an installed app resumed from the
 * background) a daily user's day stayed a week old: "A fresh start?" appeared, its gift was paid, and that week's
 * Week in bloom was skipped.
 *
 * - `touchActiveDay()` runs when you do something (a step, a mood check-in, a focus session — via `grant`), when the
 *   app comes back into view and when a new day starts while it's open (`lifecycle.ts`). It moves the day forward
 *   only across continuous use (unset, or yesterday → today).
 * - A gap of 2+ days is a real return and is never touched here: Home's Welcome back reads the day *before* the
 *   return (Week in bloom reads it at mount too), and moves it once its gift or fresh start is answered.
 * - `usePresence().wake` changes when the app comes back into view or a new day begins, so a Home that stayed
 *   mounted checks again.
 */
import { create } from 'zustand';
import { useProfile } from '@/stores/profileStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { dateKey, diffDays } from '@/utils/time';

interface PresenceState {
  /** Bumped when the app comes back into view or a new day begins while it's open. */
  wake: number;
}

export const usePresence = create<PresenceState>(() => ({ wake: 0 }));

/** Tell a mounted Home to look again (lifecycle.ts). */
export function noteWake(): void {
  usePresence.setState((s) => ({ wake: s.wake + 1 }));
}

/**
 * You're here today. Moves `lastActiveDay` to today when it's unset or yesterday; leaves a real return (2+ days) for
 * Home's Welcome back, and never moves it backwards (a clock or time zone change). Returns true if it moved.
 */
export function touchActiveDay(now: Date = new Date()): boolean {
  const p = useProfile.getState();
  if (!p.onboarded) return false;
  const s = useSettings.getState();
  const day = dateKey(now, effectiveTimeZone(s), s.dayStartHour);
  const last = p.lastActiveDay;
  if (last === day) return false;
  if (last !== null && diffDays(day, last) !== 1) return false;
  p.set({ lastActiveDay: day });
  return true;
}
