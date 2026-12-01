/**
 * Dated moments — small nights and days the island notices, worked out on the device (pure, no three.js):
 *  - the winter solstice: the longest night (Dec 21 north, Jun 21 south, a day either side) brings paper lanterns;
 *  - a seed for the year: the first open of a new year, Mallow plants a sapling by the cottage; it grows a step each
 *    calendar month (12 steps) and stays, with a ribbon, once its year is over;
 *  - full-moon nights: within a day of a full moon (mean lunar phase from the synodic month and a known new moon).
 * None of these counts down, can be missed in a way that loses anything, or expires. See seasonStore.ts for what is
 * remembered (so each line is said once).
 */
import type { Hemisphere } from '@/game/world/seasons';
import type { DateKey } from '@/utils/time';

// ------------------------------------------------------------------ the moon

/** Mean length of a lunar month (new moon to new moon), in days. */
export const SYNODIC_MONTH = 29.530588853;
/** A known new moon: 2000-01-06 18:14 UTC (Meeus, Astronomical Algorithms). */
export const NEW_MOON_EPOCH = Date.UTC(2000, 0, 6, 18, 14);
/** A full-moon night is within this many days of the (mean) full moon. */
export const FULL_MOON_WINDOW = 1;
const DAY_MS = 86_400_000;

const daysSinceEpoch = (t: number) => (t - NEW_MOON_EPOCH) / DAY_MS;

/** The moon's age: days since the last new moon (0 … 29.53). */
export function moonAge(t: number): number {
  const d = daysSinceEpoch(t) % SYNODIC_MONTH;
  return d < 0 ? d + SYNODIC_MONTH : d;
}

/** 0 new → 0.5 full → 1 new again. */
export function moonPhase(t: number): number {
  return moonAge(t) / SYNODIC_MONTH;
}

/**
 * The nearest full moon: its lunation number (full moon n falls at (n + ½) synodic months after the epoch) and how
 * far `t` is from it, in days (negative before it). The mean phase is within about 0.7 days of the true full moon.
 */
export function nearestFullMoon(t: number): { lunation: number; days: number } {
  const d = daysSinceEpoch(t);
  const lunation = Math.round(d / SYNODIC_MONTH - 0.5);
  return { lunation, days: d - (lunation + 0.5) * SYNODIC_MONTH };
}

/** Is it a full-moon night (within a day of the full moon)? Returns its lunation number, or null. */
export function fullMoonAt(t: number): number | null {
  const f = nearestFullMoon(t);
  return Math.abs(f.days) <= FULL_MOON_WINDOW ? f.lunation : null;
}

// ------------------------------------------------------------------ the longest night

/**
 * The winter solstice window for a logical day: Dec 20–22 in the north, Jun 20–22 in the south (the solstice itself
 * falls on the 20th–22nd). Returns a key for that solstice ("2026-12"), or null on any other day.
 */
export function solsticeKey(day: DateKey, hemisphere: Hemisphere): string | null {
  const month = hemisphere === 'south' ? 6 : 12;
  const m = Number(day.slice(5, 7));
  const d = Number(day.slice(8, 10));
  return m === month && d >= 20 && d <= 22 ? `${day.slice(0, 4)}-${String(month).padStart(2, '0')}` : null;
}

// ------------------------------------------------------------------ a seed for the year

export interface YearTree {
  /** The year it was planted for. */
  year: number;
  /** The logical day it was planted. */
  planted: DateKey;
}

/** Growth steps: the sapling grows one a calendar month, from its planting month (step 1) to a small tree (12). */
export const TREE_STEPS = 12;
/** Year trees the cottage pad has room for; later years tie a ribbon on the grove instead (nothing is moved). */
export const GROVE_SIZE = 3;

/** How grown a year tree is on `today`: 1 in the month it was planted, +1 each calendar month, at most 12. */
export function treeStep(tree: Pick<YearTree, 'planted'>, today: DateKey): number {
  const months = (Number(today.slice(0, 4)) - Number(tree.planted.slice(0, 4))) * 12 + Number(today.slice(5, 7)) - Number(tree.planted.slice(5, 7));
  return Math.max(1, Math.min(TREE_STEPS, months + 1));
}

export type SeedDecision =
  /** Plant this year's seed now (a line and a toast). */
  | 'plant'
  /** Not today: the companion hatched today (one thing at a time on the first day), or it's December. */
  | 'wait'
  /** This year's seed is already in the ground. */
  | 'done';

/**
 * A seed for the year: the first calm Home visit of a new year plants it (from Jan 1 — someone who first opens the app
 * in March plants it then). Never on the day the companion hatched (it comes on the next visit), and never in
 * December (a seed planted then would be "last year's" a few weeks later: it waits for January).
 */
export function yearSeedDecision(today: DateKey, trees: readonly YearTree[], hatchDay: DateKey | null): SeedDecision {
  const year = Number(today.slice(0, 4));
  if (trees.some((t) => t.year === year)) return 'done';
  if (today.slice(5, 7) === '12') return 'wait';
  if (hatchDay !== null && hatchDay >= today) return 'wait';
  return 'plant';
}

/** What the 3D grove shows on `today`: each tree's spot, growth step and ribbons (one per year it has finished). */
export interface GroveTree {
  spot: number;
  step: number;
  ribbons: number;
  year: number;
}

/**
 * The grove for `today`: the first GROVE_SIZE years each have a spot by the cottage. A tree gets a ribbon once its
 * year is over; years beyond the grove's room add one more ribbon to every tree (so a new year still shows on the
 * island and nothing is ever taken away), up to three ribbons a tree.
 */
export function groveFor(trees: readonly YearTree[], today: DateKey): GroveTree[] {
  const year = Number(today.slice(0, 4));
  const sorted = [...trees].sort((a, b) => a.year - b.year);
  const extra = Math.max(0, sorted.filter((t) => t.year <= year).length - GROVE_SIZE);
  return sorted
    .slice(0, GROVE_SIZE)
    .filter((t) => t.year <= year)
    .map((t, spot) => ({
      spot,
      year: t.year,
      step: treeStep(t, today),
      ribbons: Math.min(3, (t.year < year ? 1 : 0) + extra),
    }));
}

/** New Year's week (Jan 1–7): the seed's line welcomes the new year; later in the year it simply plants this year's. */
export function newYearWeek(day: DateKey): boolean {
  return day.slice(5, 7) === '01' && Number(day.slice(8, 10)) <= 7;
}
