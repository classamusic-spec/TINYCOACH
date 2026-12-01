/**
 * Home's season moments, decided (pure; SeasonMoment.tsx shows them): what is due today, in order, and what passes
 * quietly. One line each, remembered in stores/seasonStore.ts so nothing is said twice:
 *  - a season's arrival, once per season and year (its line and a toast) — unless the garden began in this season:
 *    then it was already this season when you arrived, and it passes quietly (the next one is announced);
 *  - a seed for the year (rules/calendarMoments.ts `yearSeedDecision`: a line and a toast; the tree appears);
 *  - the longest night, from dusk (a line once, the lanterns are in the 3D world);
 *  - a full moon, at night (one line per full moon).
 * With "Seasons on the island" off, season arrivals pass quietly; the dated moments still come.
 */
import { GROVE_SIZE, fullMoonAt, solsticeKey, yearSeedDecision, type YearTree } from '@/game/rules/calendarMoments';
import { hemisphereForTimeZone, seasonFor, seasonKey, seasonStart, type Season } from '@/game/world/seasons';
import type { DateKey } from '@/utils/time';

export type SeasonMomentPlan =
  | { kind: 'arrival'; key: string; season: Season }
  | { kind: 'seed'; year: number; ribbon: boolean }
  | { kind: 'solstice'; key: string }
  | { kind: 'fullmoon'; lunation: number };

export interface SeasonMomentInput {
  today: DateKey;
  timeZone: string;
  /** Epoch ms (the moon's phase is the same everywhere at an instant). */
  now: number;
  /** Local hour 0..24 (lanterns from dusk, the moon at night). */
  hour: number;
  /** The logical day the companion hatched (null if unknown). */
  hatchDay: DateKey | null;
  /** "Seasons on the island". */
  island: boolean;
  seen: { arrivals: readonly string[]; solstices: readonly string[]; fullMoons: readonly number[]; trees: readonly YearTree[] };
}

export interface SeasonMomentDecision {
  /** Due now, in the order they should be said. */
  due: SeasonMomentPlan[];
  /** Season-years to remember as passed without a word (a garden that began in that season, or seasons off). */
  quiet: string[];
}

/** Lanterns are lit from dusk; the solstice's line waits for them. */
export const DUSK_HOUR = 16.5;
/** The full moon's line waits for the night sky. */
export const NIGHT_HOUR = 19;
const isEvening = (hour: number, from: number) => hour >= from || hour < 5;

export function seasonMomentsDue(i: SeasonMomentInput): SeasonMomentDecision {
  const due: SeasonMomentPlan[] = [];
  const quiet: string[] = [];
  const season = seasonFor(i.today, i.timeZone);
  const key = seasonKey(i.today, i.timeZone);
  if (!i.seen.arrivals.includes(key)) {
    const beganThisSeason = i.hatchDay === null || i.hatchDay >= seasonStart(i.today);
    if (i.island && !beganThisSeason) due.push({ kind: 'arrival', key, season });
    else quiet.push(key);
  }
  if (yearSeedDecision(i.today, i.seen.trees, i.hatchDay) === 'plant') {
    due.push({ kind: 'seed', year: Number(i.today.slice(0, 4)), ribbon: i.seen.trees.length >= GROVE_SIZE });
  }
  const solstice = solsticeKey(i.today, hemisphereForTimeZone(i.timeZone));
  if (solstice && !i.seen.solstices.includes(solstice) && isEvening(i.hour, DUSK_HOUR)) due.push({ kind: 'solstice', key: solstice });
  const lunation = fullMoonAt(i.now);
  if (lunation !== null && !i.seen.fullMoons.includes(lunation) && isEvening(i.hour, NIGHT_HOUR)) due.push({ kind: 'fullmoon', lunation });
  return { due, quiet };
}
