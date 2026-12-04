/**
 * Permanent marks (batch b7, marks track): every tiny step leaves one small mark on the island, and it stays. A pebble
 * beside the path, a petal or a tiny flower in the meadow, clover, a firefly's glow bud (the firefly itself shows only
 * at night), a mushroom by the rim; the look follows the habit's category (`MARK_KIND_OF`).
 *
 * Pure and deterministic from the completions alone (nothing new is saved, so a backup, a restore and an old save all
 * carry their marks, and the island looks the same after a reload, in every tab):
 * - **Where.** Each place has a fixed table of lawn spots (world/markSpots.ts), split among the five looks. The n-th
 *   step of a look (oldest first) lies on that look's n-th spot, most visible first, so the island fills outward from
 *   the companion and a mark never moves when later steps come.
 * - **Fuller, not cluttered.** Once a look's spots are all taken, its next step joins the oldest mark of that look, and
 *   then the next oldest, round and round: one mark stands for several. A mark grows fuller as steps join it (`LEVELS`:
 *   a second step, a fourth, an eighth). The table's size caps what is drawn, so a year of steps (or ten) costs the
 *   same as a full island: at most `MARKS_MAX` quads (`MARK_TRIANGLES` each), whatever the history.
 * - **When.** Each mark keeps every day a step landed on it, so the monthly time-lapse can lay the island as it was on
 *   any day (`dayNumber`), and a month's own steps can be found (`monthsWithMarks`, `stepsInMonth`).
 * A step taken back (Undo) takes its mark with it; a habit deleted later keeps its marks (its steps stay in the
 * history), drawn as clover once its category is gone.
 */
import type { HabitCategory } from '@/stores/habitStore';
import type { DateKey } from '@/utils/time';
import { spotsByKind, type MarkKind, type MarkSpot } from '@/game/world/markSpots';

export type { MarkKind, MarkSpot } from '@/game/world/markSpots';

export const MARK_KINDS: readonly MarkKind[] = ['pebble', 'petal', 'clover', 'firefly', 'mushroom'];

/**
 * The look each kind of step leaves: steady, practical steps are pebbles along the way; care and making things bloom
 * as petals; home and company as clover; calm and rest glow at night as fireflies; learning and work grow quietly by
 * the rim as mushrooms.
 */
export const MARK_KIND_OF: Readonly<Record<HabitCategory, MarkKind>> = {
  movement: 'pebble',
  organization: 'pebble',
  admin: 'pebble',
  hydration: 'petal',
  nourish: 'petal',
  'personal-care': 'petal',
  creative: 'petal',
  household: 'clover',
  pets: 'clover',
  connection: 'clover',
  other: 'clover',
  mindfulness: 'firefly',
  rest: 'firefly',
  sensory: 'firefly',
  learning: 'mushroom',
  work: 'mushroom',
};

export function markKindFor(category: string | null | undefined): MarkKind {
  return (category && (MARK_KIND_OF as Record<string, MarkKind | undefined>)[category]) || 'clover';
}

/** How full a mark looks by how many steps it stands for: 1 a single mark, then from its 2nd, 4th and 8th step. */
export const LEVELS: readonly number[] = [1, 2, 4, 8];
export type MarkLevel = 1 | 2 | 3 | 4;

export function markLevel(weight: number): MarkLevel {
  let level = 0;
  for (const at of LEVELS) if (weight >= at) level += 1;
  return Math.max(1, level) as MarkLevel;
}

/** The most marks any place's table can draw, and what each one costs (a two-triangle quad). */
export const MARKS_MAX = 160;
export const MARK_TRIANGLES = 2;

/* ------------------------------------------------------------------ the steps */

export interface MarkStep {
  key: string;
  habitId: string;
  day: DateKey;
  at: string;
  kind: MarkKind;
}

/** What the marks read from a completion and a habit (the habit store's shapes, structurally). */
export interface StepLike {
  habitId: string;
  dateKey: string;
  at?: string;
}
export interface HabitLike {
  id: string;
  category?: string | null;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Every tiny step with its look, oldest first (by day, then the time it was checked, then its key: a fixed order). */
export function markSteps(completions: Readonly<Record<string, StepLike>>, habits: readonly HabitLike[]): MarkStep[] {
  const cat = new Map<string, string | null | undefined>();
  for (const h of habits) cat.set(h.id, h.category);
  const out: MarkStep[] = [];
  for (const [key, c] of Object.entries(completions)) {
    if (!c || typeof c.dateKey !== 'string' || !DAY.test(c.dateKey)) continue;
    out.push({ key, habitId: c.habitId, day: c.dateKey, at: typeof c.at === 'string' ? c.at : '', kind: markKindFor(cat.get(c.habitId)) });
  }
  out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.at < b.at ? -1 : a.at > b.at ? 1 : a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return out;
}

/* ------------------------------------------------------------------ laying them */

export interface LaidMark {
  spot: MarkSpot;
  kind: MarkKind;
  /** Every day a step landed here, oldest first: the first laid it, the later ones made it fuller. */
  days: DateKey[];
}

export interface MarkField {
  env: string;
  /** One per spot in use, in the order they were first laid. */
  marks: LaidMark[];
  /** Steps laid (every one is somewhere). */
  steps: number;
}

/** Lay every step on this place's island (see the module note). The same steps always lie the same way. */
export function layMarks(steps: readonly MarkStep[], env = 'env-meadow'): MarkField {
  const by = spotsByKind(env);
  const fallback = MARK_KINDS.map((k) => by[k]).find((l) => l.length > 0) ?? [];
  const seen: Record<MarkKind, number> = { pebble: 0, petal: 0, clover: 0, firefly: 0, mushroom: 0 };
  const at = new Map<number, LaidMark>();
  const marks: LaidMark[] = [];
  for (const s of steps) {
    const own = by[s.kind].length > 0 ? by[s.kind] : fallback;
    if (!own.length) break;
    const list = own.length > MARKS_MAX ? own.slice(0, MARKS_MAX) : own;
    const spot = list[seen[s.kind] % list.length]!;
    seen[s.kind] += 1;
    const m = at.get(spot.i);
    if (m) m.days.push(s.day);
    else {
      const laid: LaidMark = { spot, kind: by[s.kind].length > 0 ? s.kind : spot.kind, days: [s.day] };
      at.set(spot.i, laid);
      marks.push(laid);
    }
  }
  return { env, marks, steps: steps.length };
}

/** The day a mark reached each level (null: not yet), from its days. */
export function levelDays(days: readonly DateKey[]): (DateKey | null)[] {
  return LEVELS.map((n) => days[n - 1] ?? null);
}

/** How a mark looked on `day` (null: not laid yet). */
export function markOn(m: Pick<LaidMark, 'days'>, day: DateKey): { level: MarkLevel; weight: number } | null {
  let weight = 0;
  for (const d of m.days) if (d <= day) weight += 1;
  return weight > 0 ? { level: markLevel(weight), weight } : null;
}

/** Quads drawn for a field (every mark in use, one quad each) and their triangles. */
export function marksCost(f: Pick<MarkField, 'marks'>): { drawn: number; triangles: number } {
  return { drawn: f.marks.length, triangles: f.marks.length * MARK_TRIANGLES };
}

/* ------------------------------------------------------------------ months and days */

export type MonthKey = string;

/** Whole days since 1970-01-01 (a day key is already the person's local day): the time-lapse's clock. */
export function dayNumber(day: DateKey): number {
  const t = Date.parse(`${day}T00:00:00Z`);
  return Number.isFinite(t) ? Math.round(t / 864e5) : 0;
}

/** The day key for a day number. */
export function dayOfNumber(n: number): DateKey {
  return new Date(Math.round(n) * 864e5).toISOString().slice(0, 10);
}

/** The first and last day of a month ("2026-11" → 2026-11-01, 2026-11-30). */
export function monthDays(month: MonthKey): { first: DateKey; last: DateKey; count: number } {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: `${month}-01`, last: `${month}-${String(count).padStart(2, '0')}`, count };
}

/** Months with at least one step, oldest first. */
export function monthsWithMarks(steps: readonly Pick<MarkStep, 'day'>[]): MonthKey[] {
  const set = new Set<string>();
  for (const s of steps) set.add(s.day.slice(0, 7));
  return [...set].sort();
}

/** Steps in a month. */
export function stepsInMonth(steps: readonly Pick<MarkStep, 'day'>[], month: MonthKey): number {
  let n = 0;
  for (const s of steps) if (s.day.startsWith(month)) n += 1;
  return n;
}

/** Days of a month on which a step landed (sorted), for the time-lapse's beats. */
export function stepDaysInMonth(steps: readonly Pick<MarkStep, 'day'>[], month: MonthKey): DateKey[] {
  const set = new Set<string>();
  for (const s of steps) if (s.day.startsWith(month)) set.add(s.day);
  return [...set].sort();
}
