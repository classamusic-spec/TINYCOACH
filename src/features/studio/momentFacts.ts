/**
 * Studio → Health: the moments in the loop-health ledger (recorded by game/services/loopMetrics.ts `recordMoment`).
 * Facts only, on this device: how many of the last 28 days had a story waiting at open, the week card, a welcome back
 * or a fresh start; first-time finds; the calendar reminder's first day (as "day N" from day 0) and how many visits
 * showed the Today reminder card. Kept here, with the Studio, so none of it rides in the first load.
 */
import { lastDays, WINDOW_DAYS } from '@/game/services/loopMetrics';
import type { MetricsLedger } from '@/stores/metricsStore';
import { diffDays, type DateKey } from '@/utils/time';

export interface MomentFacts {
  storyAtOpenDays: number;
  weekCardDays: number;
  welcomeBackDays: number;
  freshStartDays: number;
  firstTimes: number;
  /** Day N (from day 0, the hatch) the first calendar reminder was added; null if never (or no day 0). */
  reminderAddedOnDay: number | null;
  todayCardShows: number;
}

export function momentFacts(ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): MomentFacts {
  const recs = lastDays(today, n).flatMap((d) => (ledger.days[d] ? [ledger.days[d]] : []));
  const days = (f: 'storyAtOpen' | 'weekCard' | 'welcomeBack' | 'freshStart') => recs.filter((d) => d[f]).length;
  const anchor = ledger.install?.hatchDay ?? null;
  const added = ledger.milestones.reminderAddedDay;
  return {
    storyAtOpenDays: days('storyAtOpen'),
    weekCardDays: days('weekCard'),
    welcomeBackDays: days('welcomeBack'),
    freshStartDays: days('freshStart'),
    firstTimes: recs.reduce((t, d) => t + d.firstTimes, 0),
    reminderAddedOnDay: added && anchor ? diffDays(added, anchor) : null,
    todayCardShows: ledger.milestones.reminderCardShows,
  };
}
