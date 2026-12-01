/**
 * Studio → Health, trips (trips batch): any day with a step should pack a bag, so the share of step days in the
 * window that packed one should sit at (nearly) 100% — a gap means a dream or an earlier bag was still out (one at a
 * time). Facts only: day keys from the device's own stores, nothing is sent anywhere.
 */
import { addDays, type DateKey } from '@/utils/time';

export interface TripDays {
  /** Days with at least one step (D-048's "showed up") in the window. */
  stepDays: number;
  /** …of which a trip packed. */
  withBag: number;
  /** withBag / stepDays, or null without step days. */
  share: number | null;
}

/** Of the last `n` days (today included), how many step days packed a bag. */
export function tripDays(showedUpDays: readonly DateKey[], tripDateKeys: readonly DateKey[], today: DateKey, n = 28): TripDays {
  const from = addDays(today, -(n - 1));
  const inWindow = (d: DateKey) => d >= from && d <= today;
  const trips = new Set(tripDateKeys.filter(inWindow));
  const steps = [...new Set(showedUpDays.filter(inWindow))];
  const withBag = steps.filter((d) => trips.has(d)).length;
  return { stepDays: steps.length, withBag, share: steps.length ? withBag / steps.length : null };
}
