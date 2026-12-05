/**
 * Memory Book + "Week in bloom" math. Counts only: what happened, never what didn't. A zero is simply left
 * out, and a month with nothing in it isn't a page at all. Pure functions (tests/unit/bond-memories.test.ts).
 */
import type { StorySticker } from '@/design-system/stickers/story';
import { stageDef } from '@/game/rules/evolution';
import { postcardById } from '@/game/rules/postcards';
import type { Completion } from '@/stores/habitStore';
import { weekStartOf, type MemoryNote, type WeekTheme } from '@/stores/memoryStore';
import { addDays, diffDays, type DateKey } from '@/utils/time';

export type MonthKey = string; // YYYY-MM

export const monthOf = (day: DateKey): MonthKey => day.slice(0, 7);

export function isMonthKey(v: string | null | undefined): v is MonthKey {
  return !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
}

export function addMonths(month: MonthKey, n: number): MonthKey {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** "November" (English, like the rest of the copy it sits in). */
export function monthName(month: MonthKey): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));
}

export const monthYear = (month: MonthKey): number => Number(month.slice(0, 4));

// ------------------------------------------------------------------ the monthly memory book

export interface BookInput {
  month: MonthKey;
  today: DateKey;
  showedUpDays: readonly DateKey[];
  /** evolutionHistory, each entry with the local day it happened. */
  evolution: readonly { stage: number; day: DateKey }[];
  postcards: readonly { id: string; dateKey: DateKey }[];
  notes: readonly MemoryNote[];
  themes: readonly WeekTheme[];
  /** The form right now (the current month's portrait). */
  currentStage: number;
}

export interface BookForm {
  stage: number;
  name: string;
  day: DateKey;
  /** The first form (hatching), told as "hatched as a Sprout". */
  hatched: boolean;
}

export interface MonthBook {
  month: MonthKey;
  name: string;
  year: number;
  current: boolean;
  /** Days showed up in the month (a count, nothing else). */
  days: number;
  forms: BookForm[];
  postcards: { id: string; day: DateKey; title: string; emoji: string }[];
  notes: MemoryNote[];
  themes: string[];
  /** The companion's form at the end of the month (or now, for this month). */
  stage: number;
}

export function monthBook(i: BookInput): MonthBook {
  const inMonth = (d: string) => monthOf(d) === i.month;
  const current = monthOf(i.today) === i.month;
  const firstStage = Math.min(...i.evolution.map((e) => e.stage), Infinity);
  const forms = i.evolution
    .filter((e) => inMonth(e.day))
    .map((e) => ({ stage: e.stage, name: stageDef(e.stage).name, day: e.day, hatched: e.stage === firstStage && e.stage <= 1 }));
  const postcards = i.postcards
    .filter((p) => inMonth(p.dateKey))
    .flatMap((p) => {
      const card = postcardById(p.id);
      return card ? [{ id: p.id, day: p.dateKey, title: card.title, emoji: card.emoji }] : [];
    });
  // Form at the end of that month: the last one reached on or before its last day.
  const monthEnd = addDays(`${addMonths(i.month, 1)}-01`, -1);
  let stage = 0;
  for (const e of i.evolution) if (e.day <= monthEnd) stage = Math.max(stage, e.stage);
  return {
    month: i.month,
    name: monthName(i.month),
    year: monthYear(i.month),
    current,
    days: new Set(i.showedUpDays.filter(inMonth)).size,
    forms,
    postcards,
    notes: i.notes.filter((n) => inMonth(n.day)),
    themes: [...new Set(i.themes.filter((t) => inMonth(t.week) || inMonth(addDays(t.week, 6))).map((t) => t.label))],
    stage: current ? Math.max(stage, i.currentStage) : stage,
  };
}

/** Months that have a page: any month with something in it, plus this month. Oldest first. */
export function bookMonths(i: Pick<BookInput, 'today' | 'showedUpDays' | 'evolution' | 'postcards' | 'notes'>): MonthKey[] {
  const set = new Set<MonthKey>([monthOf(i.today)]);
  for (const d of i.showedUpDays) set.add(monthOf(d));
  for (const e of i.evolution) set.add(monthOf(e.day));
  for (const p of i.postcards) set.add(monthOf(p.dateKey));
  for (const n of i.notes) set.add(monthOf(n.day));
  const latest = monthOf(i.today);
  return [...set].filter((m) => m <= latest).sort();
}

/** "In November you showed up 19 days." (null when there's no count to tell). */
export function showedUpLine(book: Pick<MonthBook, 'name' | 'days'>): string | null {
  if (book.days < 1) return null;
  return `In ${book.name} you showed up ${book.days} ${book.days === 1 ? 'day' : 'days'}.`;
}

/** A few notes for the page: all of them when there are only a few, else the start, middle and end of the month. */
export function fewNotes<T>(notes: readonly T[], max = 3): T[] {
  if (notes.length <= max) return [...notes];
  const picks = new Set<number>();
  for (let i = 0; i < max; i += 1) picks.add(Math.round((i * (notes.length - 1)) / (max - 1)));
  return [...picks].sort((a, b) => a - b).map((i) => notes[i]!);
}

/** What the Share button sends. Notes stay out unless the person turns them on. */
export function bookShareText(book: MonthBook, pet: string, includeNotes: boolean): string {
  const lines = [`My ${book.name} with ${pet} 🌱`];
  if (book.days > 0) lines.push(`I showed up ${book.days} ${book.days === 1 ? 'day' : 'days'}.`);
  for (const f of book.forms) lines.push(f.hatched ? `${pet} hatched as a ${f.name}.` : `${pet} grew into a ${f.name}.`);
  if (book.postcards.length) {
    lines.push(`${book.postcards.length} Sunbeam ${book.postcards.length === 1 ? 'postcard' : 'postcards'} arrived ${book.postcards.map((p) => p.emoji).join('')}`);
  }
  if (book.themes.length) lines.push(`Little themes: ${book.themes.join(', ')}.`);
  if (includeNotes && book.notes.length) {
    lines.push('');
    for (const n of fewNotes(book.notes)) lines.push(`“${n.text}”`);
  }
  lines.push('', 'Small steps. Big growth. — Mallow Days');
  return lines.join('\n');
}

// ------------------------------------------------------------------ Week in bloom

export interface WeekRecap {
  /** Monday and Sunday of last week. */
  from: DateKey;
  to: DateKey;
  days: number;
  postcards: number;
  steps: number;
}

export function weekRecap(
  thisWeek: DateKey,
  i: { showedUpDays: readonly DateKey[]; postcards: readonly { dateKey: DateKey }[]; completions: Record<string, Pick<Completion, 'dateKey'>> },
): WeekRecap {
  const from = addDays(thisWeek, -7);
  const to = addDays(thisWeek, -1);
  const inWeek = (d: string) => d >= from && d <= to;
  return {
    from,
    to,
    days: new Set(i.showedUpDays.filter(inWeek)).size,
    postcards: i.postcards.filter((p) => inWeek(p.dateKey)).length,
    steps: Object.values(i.completions).filter((c) => inWeek(c.dateKey)).length,
  };
}

/**
 * Coming back, on any rhythm (WelcomeBack.tsx), by days since you were last here:
 * - 2–6: a wave, a warm line, and the welcome gift (a pressed flower) at most once a week;
 * - 7–13: a weekly rhythm, not a lapse: the same hello and gift, and Week in bloom celebrates the days you did come;
 * - 14+: "A fresh start?", at most once every 30 days; otherwise the gentle path above.
 */
export const WELCOME_BACK_GAP = 2;
export const WELCOME_GIFT_EVERY = 7;
export const WEEKLY_RHYTHM_GAP = 7;
export const FRESH_START_GAP = 14;
export const FRESH_START_EVERY = 30;

/** 'fresh': the fresh-start card; 'hello': the wave and line (with the gift card when it's due); 'none': no return. */
export type ReturnKind = 'none' | 'hello' | 'fresh';

export function returnKind(gap: number, today: DateKey, freshStartOn: DateKey | null): ReturnKind {
  if (gap < WELCOME_BACK_GAP) return 'none';
  return gap >= FRESH_START_GAP && (!freshStartOn || diffDays(today, freshStartOn) >= FRESH_START_EVERY) ? 'fresh' : 'hello';
}

/** The welcome gift: after 2+ days away, at most once a week (it never grows with time away). */
export const welcomeGiftDue = (gap: number, today: DateKey, welcomedOn: DateKey | null): boolean =>
  gap >= WELCOME_BACK_GAP && (!welcomedOn || diffDays(today, welcomedOn) >= WELCOME_GIFT_EVERY);

export interface WeekCardInput {
  today: DateKey;
  /** Monday of the last week the card was shown or set aside. */
  seenWeek: DateKey | null;
  /** Local day the companion hatched (null before hatching). */
  hatchDay: DateKey | null;
  /** `lastActiveDay` as it was when Home opened (WelcomeBack moves it to today on mount). */
  lastActiveDay: DateKey | null;
  welcomedOn: DateKey | null;
  /** Day the last "A fresh start?" was answered (null: never). */
  freshStartOn?: DateKey | null;
}

/**
 * - 'show': show it now (and remember the week).
 * - 'skip': not this week, remember the week (hatched this week: nothing to look back on yet; or the fresh-start
 *   welcome back shows instead, with the same gentle choices).
 * - 'wait': not on this visit (the day after hatching, or a short break's gift card is up — never stacked).
 * - 'none': already handled this week, or nothing to do.
 * A 7–13 day break is a weekly rhythm: the card shows (it celebrates the days you did come), beside the gift.
 */
export type WeekCardDecision = 'show' | 'skip' | 'wait' | 'none';

export function weekCardDecision(i: WeekCardInput): WeekCardDecision {
  const week = weekStartOf(i.today);
  if (i.seenWeek && i.seenWeek >= week) return 'none';
  if (!i.hatchDay) return 'none';
  if (i.hatchDay >= week) return 'skip';
  if (diffDays(i.today, i.hatchDay) < 2) return 'wait';
  const gap = i.lastActiveDay ? diffDays(i.today, i.lastActiveDay) : 0;
  if (returnKind(gap, i.today, i.freshStartOn ?? null) === 'fresh') return 'skip';
  if (gap < WEEKLY_RHYTHM_GAP && welcomeGiftDue(gap, i.today, i.welcomedOn)) return 'wait';
  return 'show';
}

/** "Pick a little theme": a friendly label for the week, kept on this device. Drawn art: `sticker` (story.tsx). */
export const WEEK_THEMES: readonly { label: string; emoji: string; sticker: StorySticker }[] = [
  { label: 'Cozy', emoji: '🧣', sticker: 'cozy-beanie' },
  { label: 'Curious', emoji: '🔍', sticker: 'peek' },
  { label: 'Kind to me', emoji: '💛', sticker: 'heart-gold' },
  { label: 'Fresh air', emoji: '🍃', sticker: 'leaves' },
  { label: 'Slow & steady', emoji: '🐢', sticker: 'turtle' },
  { label: 'Little joys', emoji: '✨', sticker: 'sparkles' },
];
