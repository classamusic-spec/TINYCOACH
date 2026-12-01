/**
 * "Our year" — a gentle, local-only summary of the time together since the companion hatched (Memories → Our year).
 * Counts of what happened, never of what didn't: a month with no days isn't listed, a zero is left out, and nothing is
 * ever "missed". "Our first weeks" early on, "Our first months" from day 60, "Our first year" from day 365 (the page
 * then keeps the first year: hatch day to day 365). Pure (tests/unit/moments.test.ts).
 */
import type { CareAction } from '@/game/rules/care';
import { stageDef } from '@/game/rules/evolution';
import type { MemoryNote } from '@/stores/memoryStore';
import { addDays, diffDays, type DateKey } from '@/utils/time';
import { monthName, monthOf, monthYear, type BookForm, type MonthKey } from './recap';

export const YEAR_DAYS = 365;
/** From this many days together the page talks about months rather than weeks. */
export const MONTHS_FROM_DAY = 60;

export interface YearInput {
  today: DateKey;
  /** Local day the companion hatched (null before hatching). */
  hatchDay: DateKey | null;
  showedUpDays: readonly DateKey[];
  /** evolutionHistory, each entry with the local day it happened. */
  evolution: readonly { stage: number; day: DateKey }[];
  /** Postcards in the album (the one riding in a packed trip left out). */
  postcards: readonly { id: string; dateKey: DateKey }[];
  /** Keepsakes on the shelf, with the day each was found. */
  keepsakes: readonly { id: string; dateKey: DateKey }[];
  /** Trip and dream stories told, by the day each set off. */
  stories: readonly { dateKey: DateKey }[];
  notes: readonly MemoryNote[];
  favoriteCare: CareAction | null;
  /** First visit day of each visitor met. */
  visitors: readonly DateKey[];
  /** Pressed flowers, by the day each was pressed. */
  flowers: readonly { day: DateKey }[];
}

export interface YearMonth {
  month: MonthKey;
  name: string;
  year: number;
  days: number;
}

export interface YearSummary {
  title: 'Our first weeks' | 'Our first months' | 'Our first year';
  from: DateKey;
  to: DateKey;
  /** Days together up to `to` (the hatch day is day 1). */
  daysTogether: number;
  showedUp: number;
  /** Only months with at least one day showed up, oldest first. */
  months: YearMonth[];
  forms: BookForm[];
  postcards: number;
  keepsakes: number;
  stories: number;
  visitors: number;
  flowers: number;
  firstNote: MemoryNote | null;
  favoriteCare: CareAction | null;
}

export function yearTitle(daysTogether: number): YearSummary['title'] {
  if (daysTogether >= YEAR_DAYS) return 'Our first year';
  return daysTogether >= MONTHS_FROM_DAY ? 'Our first months' : 'Our first weeks';
}

export function yearSummary(i: YearInput): YearSummary {
  const from = i.hatchDay ?? i.today;
  const lastOfYear = addDays(from, YEAR_DAYS - 1);
  const to = i.today < lastOfYear ? i.today : lastOfYear;
  const inRange = (d: DateKey) => d >= from && d <= to;
  const daysTogether = Math.max(1, diffDays(to, from) + 1);

  const days = [...new Set(i.showedUpDays.filter(inRange))].sort();
  const byMonth = new Map<MonthKey, number>();
  for (const d of days) byMonth.set(monthOf(d), (byMonth.get(monthOf(d)) ?? 0) + 1);
  const months = [...byMonth.entries()].map(([month, n]) => ({ month, name: monthName(month), year: monthYear(month), days: n }));

  const firstStage = Math.min(...i.evolution.map((e) => e.stage), Infinity);
  const forms = i.evolution
    .filter((e) => inRange(e.day))
    .map((e) => ({ stage: e.stage, name: stageDef(e.stage).name, day: e.day, hatched: e.stage === firstStage && e.stage <= 1 }));

  const unique = (xs: readonly { id: string; dateKey: DateKey }[]) => new Set(xs.filter((x) => x.dateKey <= to).map((x) => x.id)).size;
  const notes = i.notes.filter((n) => inRange(n.day)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

  return {
    title: yearTitle(daysTogether),
    from,
    to,
    daysTogether,
    showedUp: days.length,
    months,
    forms,
    postcards: unique(i.postcards),
    keepsakes: unique(i.keepsakes),
    stories: i.stories.filter((s) => s.dateKey <= to).length,
    visitors: i.visitors.filter(inRange).length,
    flowers: i.flowers.filter((f) => inRange(f.day)).length,
    firstNote: notes[0] ?? null,
    favoriteCare: i.favoriteCare,
  };
}
