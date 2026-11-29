/**
 * Week in bloom, the plain rules (no three.js, so the Today sheet can use them): weeks start on Monday,
 * a day blooms when you showed up on it, and each weekday has its own soft colour. The 3D bed by the cottage
 * (game/world/weeklyBed.ts) and the Today strip (features/home/WeekStrip.tsx) both draw from here.
 */
import { addDays, weekdayOfKey, type DateKey } from '@/utils/time';

/** Monday of the week that contains `day` (weeks start on Monday). */
export function weekStartOf(day: DateKey): DateKey {
  return addDays(day, -((weekdayOfKey(day) + 6) % 7));
}

/** Position of `day` in its week, Monday = 0 … Sunday = 6. */
export const weekIndexOf = (day: DateKey): number => (weekdayOfKey(day) + 6) % 7;

/** The seven spots of this week, Monday first: true where you showed up that day (never in the future). */
export function weekBloom(today: DateKey, showedUpDays: readonly DateKey[]): boolean[] {
  const start = weekStartOf(today);
  const days = new Set(showedUpDays);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    return d <= today && days.has(d);
  });
}

/** One cozy colour per weekday (Mon → Sun reads as a soft rainbow when the week is full). */
export const WEEK_COLORS = ['#ff9fb6', '#ffb98a', '#ffe07a', '#9fe6c8', '#8fd3f4', '#b9a3ee', '#fff4e2'] as const;
