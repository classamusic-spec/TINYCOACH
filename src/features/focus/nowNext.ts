/**
 * Now / Next / Later (focus batch): the shape of the day, from the part of the day it is now. Now is this part of the
 * day, Next the one after it, Later anything after that, and Anytime the habits without a part. Parts that are over
 * belong to none of them (they still show under All, never as "missed").
 */
import type { Habit, TimeOfDay } from '@/stores/habitStore';

export type DayPart = 'morning' | 'afternoon' | 'evening';
export type DayBucket = 'now' | 'next' | 'later' | 'anytime';
export type DayFilter = 'all' | DayBucket;

const PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];

/** Where a habit's part of the day sits, seen from `current`; null for a part that is over. */
export function bucketOf(part: TimeOfDay, current: DayPart): DayBucket | null {
  if (part === 'anytime') return 'anytime';
  const d = PARTS.indexOf(part) - PARTS.indexOf(current);
  return d === 0 ? 'now' : d === 1 ? 'next' : d > 1 ? 'later' : null;
}

export const inFilter = (part: TimeOfDay, current: DayPart, filter: DayFilter) => filter === 'all' || bucketOf(part, current) === filter;

/** How many habits are still to do in each bucket (done ones don't count). */
export function bucketCounts(habits: readonly Habit[], isDone: (h: Habit) => boolean, current: DayPart): Record<DayBucket, number> {
  const n: Record<DayBucket, number> = { now: 0, next: 0, later: 0, anytime: 0 };
  for (const h of habits) {
    const b = bucketOf(h.timeOfDay, current);
    if (b && !isDone(h)) n[b] += 1;
  }
  return n;
}
