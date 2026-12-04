/**
 * The monthly recap (arc batch, retention 7): on the first calm Home visit of a new month, one small card looks back
 * at the month before — "Your November on the island" — with 3 to 5 plain observations from what is on this device
 * and one line from the companion. Pure rules, no stores (tests/unit/arc-recap.test.ts); the card is
 * features/home/moments/MonthRecapMoment.tsx, its line pool features/home/lines/recap.ts.
 *
 * - Only what happened: days showed up and tiny steps, a form, an islet, a plant that took root or bloomed, the
 *   season arriving, postcards, finds, first-time visitors, notes in the jar, the step done most often, and (b7
 *   energy) the days answered "Low" for energy, with the ones showed up on among them. A zero is
 *   left out; there is never a score, a comparison with another month, a total to reach, a missed day or anything
 *   about time away.
 * - It comes on the first open of a new month (the last day you were here moves into a later month: `tc.memories.v1`
 *   `recapDue`, set by the memories store) and waits until it can show; at most one a month and never one twice
 *   (`recapMonth`). A month with no day showed up has no recap (nothing is said about it), nor does a month with fewer
 *   than 3 things to say, nor the month the companion hatched in when the recap would come within two days of the
 *   hatch (calm first days).
 * - Interface copy (third person, literal). The companion's own line follows docs/design/VOICE.md.
 */
import type { DateKey } from '@/utils/time';
import { diffDays } from '@/utils/time';

export type MonthKey = string; // YYYY-MM

/** The month a day falls in. */
export const monthOfDay = (day: DateKey): MonthKey => day.slice(0, 7);

/** The month before the one `day` falls in (the month a recap looks back on). */
export function monthBeforeDay(day: DateKey): MonthKey {
  const y = Number(day.slice(0, 4));
  const m = Number(day.slice(5, 7));
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

/** "November" (English, like the rest of the app's copy). */
export function monthLabel(month: MonthKey): string {
  return new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(new Date(`${month}-15T12:00:00Z`));
}

/** "14 November" for a day key (already the person's local day). */
export function dayLabel(day: DateKey): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (!Number.isFinite(d.getTime())) return day;
  return `${d.getUTCDate()} ${monthLabel(day.slice(0, 7))}`;
}

/** The fewest observations worth a card, and the most it shows. */
export const RECAP_MIN = 3;
export const RECAP_MAX = 5;

/* ------------------------------------------------------------------ when */

export interface RecapWhen {
  today: DateKey;
  /** The latest month whose recap was shown or set aside (`tc.memories.v1`), or null. */
  recapMonth: MonthKey | null;
  /** The month a recap is waiting to look back on (set on the first open of a new month), or null. */
  recapDue: MonthKey | null;
  /** The local day the companion hatched, or null before hatching. */
  hatchDay: DateKey | null;
  /** Days showed up in the month the recap looks back on (`recapDue`). */
  daysInMonth: number;
}

/**
 * - 'show': look back on last month now (if the card finds at least `RECAP_MIN` things to say; otherwise it is set
 *   aside quietly).
 * - 'skip': not this month (it hatched this month, or last month has no day showed up): remember it as handled.
 * - 'wait': not on this visit (within two days of the hatch).
 * - 'none': already handled, or nothing to look back on yet.
 */
export type RecapDecision = 'show' | 'skip' | 'wait' | 'none';

export function recapDecision(i: RecapWhen): RecapDecision {
  const month = i.recapDue;
  if (!month || month >= monthOfDay(i.today)) return 'none';
  if (i.recapMonth && i.recapMonth >= month) return 'none';
  if (!i.hatchDay) return 'none';
  if (monthOfDay(i.hatchDay) > month) return 'skip';
  if (diffDays(i.today, i.hatchDay) < 2) return 'wait';
  if (i.daysInMonth < 1) return 'skip';
  return 'show';
}

/* ------------------------------------------------------------------ what */

export type RecapKind = 'days' | 'energy' | 'form' | 'islet' | 'rooted' | 'bloomed' | 'season' | 'habit' | 'postcards' | 'finds' | 'visitors' | 'notes';

export interface RecapLine {
  kind: RecapKind;
  text: string;
}

export interface RecapInput {
  month: MonthKey;
  petName: string;
  showedUpDays: readonly DateKey[];
  /** Habit completions (a tiny step each). */
  steps: readonly { habitId: string; dateKey: DateKey }[];
  habits: readonly { id: string; title: string }[];
  /** Forms reached, with the local day (the first one is the hatch). */
  forms: readonly { stage: number; name: string; day: DateKey; hatched: boolean }[];
  postcards: readonly { title: string; dateKey: DateKey }[];
  finds: readonly { name: string; dateKey: DateKey }[];
  islets: readonly { name: string; day: DateKey }[];
  plants: readonly { name: string; rootedOn: DateKey; bloomedOn: DateKey | null }[];
  /** First visits: visitor's name ("frog") → the day it first came. */
  visitors: readonly { name: string; day: DateKey }[];
  notes: readonly { day: DateKey }[];
  /** The season that began on the 1st of this month on this person's island (`Winter`), or null. */
  seasonBegan: string | null;
  /** b7 energy: the days whose energy was answered "Low" (stores/energyStore.ts). */
  lowDays?: readonly DateKey[];
}

export interface MonthRecap {
  month: MonthKey;
  /** "November" */
  name: string;
  /** "Your November on the island" */
  title: string;
  lines: RecapLine[];
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const quote = (s: string) => `“${s.trim()}”`;
/** "A and B", "A, B and C". */
function andList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/**
 * The observations, most telling first: what changed on the island (a form, an islet, plants, the season), then the
 * month's own counts, the step done most, the collections, the visitors and the jar. At most `RECAP_MAX`; the days
 * line always leads when there is one, as the plain base of the month.
 */
export function monthRecap(i: RecapInput): MonthRecap {
  const inMonth = (d: string | null | undefined) => !!d && d.slice(0, 7) === i.month;
  const name = monthLabel(i.month);
  const pet = i.petName.trim() || 'Mallow';
  const out: RecapLine[] = [];

  // the base: days showed up, and the tiny steps in them
  const days = new Set(i.showedUpDays.filter(inMonth)).size;
  const steps = i.steps.filter((s) => inMonth(s.dateKey));
  if (days > 0) {
    out.push({
      kind: 'days',
      text: steps.length > 0 ? `You showed up on ${plural(days, 'day', 'days')} and did ${plural(steps.length, 'tiny step', 'tiny steps')}.` : `You showed up on ${plural(days, 'day', 'days')}.`,
    });
  }
  // b7 energy: the low-energy days, plainly, and how many of them you showed up on (never "0 of them")
  const energy = lowDaysLine([...new Set((i.lowDays ?? []).filter(inMonth))], new Set(i.showedUpDays));
  if (energy) out.push({ kind: 'energy', text: energy });

  // what changed on the island
  // (the hatch, if it was this month, and the last form grown: two at most, so the line stays short)
  const forms = i.forms.filter((f) => inMonth(f.day));
  if (forms.length) {
    const hatch = forms.find((f) => f.hatched);
    const grew = [...forms].reverse().find((f) => !f.hatched);
    const parts = [hatch && `hatched on ${dayLabel(hatch.day)}`, grew && `grew into a ${grew.name} on ${dayLabel(grew.day)}`].filter((x): x is string => !!x);
    out.push({ kind: 'form', text: `${pet} ${andList(parts)}.` });
  }
  const islets = i.islets.filter((x) => inMonth(x.day));
  if (islets.length === 1) out.push({ kind: 'islet', text: `${islets[0]!.name} drifted close on ${dayLabel(islets[0]!.day)}.` });
  else if (islets.length > 1) out.push({ kind: 'islet', text: `${plural(islets.length, 'islet', 'islets')} drifted close: ${andList(islets.map((x) => x.name))}.` });
  const rooted = i.plants.filter((p) => inMonth(p.rootedOn)).map((p) => quote(p.name));
  if (rooted.length) out.push({ kind: 'rooted', text: rooted.length <= 2 ? `${andList(rooted)} took root.` : `${rooted.length} plants took root, like ${rooted[0]}.` });
  const bloomed = i.plants.filter((p) => inMonth(p.bloomedOn)).map((p) => quote(p.name));
  if (bloomed.length) {
    out.push({ kind: 'bloomed', text: bloomed.length === 1 ? `${bloomed[0]} came into bloom.` : bloomed.length === 2 ? `${andList(bloomed)} came into bloom.` : `${bloomed.length} plants came into bloom, like ${bloomed[0]}.` });
  }
  if (i.seasonBegan && days > 0) out.push({ kind: 'season', text: `${i.seasonBegan} came to the island on 1 ${name}.` });

  // the step done on the most days (ties: the habit's order in the list)
  const byHabit = new Map<string, Set<string>>();
  for (const s of steps) {
    const set = byHabit.get(s.habitId) ?? new Set<string>();
    set.add(s.dateKey);
    byHabit.set(s.habitId, set);
  }
  let top: { title: string; n: number } | null = null;
  for (const h of i.habits) {
    const n = byHabit.get(h.id)?.size ?? 0;
    if (n >= 2 && h.title.trim() && (!top || n > top.n)) top = { title: h.title, n };
  }
  if (top) out.push({ kind: 'habit', text: `The step you did most often: ${quote(top.title)}, on ${top.n} days.` });

  // the collections
  const cards = i.postcards.filter((p) => inMonth(p.dateKey));
  if (cards.length === 1) out.push({ kind: 'postcards', text: `A postcard came home: ${quote(cards[0]!.title)}.` });
  else if (cards.length > 1) out.push({ kind: 'postcards', text: `${cards.length} postcards came home. The last one was ${quote(cards[cards.length - 1]!.title)}.` });
  const finds = i.finds.filter((f) => inMonth(f.dateKey));
  if (finds.length === 1) out.push({ kind: 'finds', text: `${pet} brought home one find: the ${finds[0]!.name.toLowerCase()}.` });
  else if (finds.length > 1) out.push({ kind: 'finds', text: `${pet} brought home ${finds.length} finds, like the ${finds[finds.length - 1]!.name.toLowerCase()}.` });
  const visitors = i.visitors.filter((v) => inMonth(v.day)).map((v) => `the ${v.name}`);
  if (visitors.length === 1) out.push({ kind: 'visitors', text: `${cap(visitors[0]!)} came to the island for the first time.` });
  else if (visitors.length === 2) out.push({ kind: 'visitors', text: `${cap(andList(visitors))} came to the island for the first time.` });
  else if (visitors.length > 2) out.push({ kind: 'visitors', text: `${visitors.length} visitors came for the first time, like ${visitors[0]}.` });
  const notes = i.notes.filter((n) => inMonth(n.day)).length;
  if (notes > 0) out.push({ kind: 'notes', text: `You wrote ${plural(notes, 'note', 'notes')} in the jar.` });

  return { month: i.month, name, title: `Your ${name} on the island`, lines: out.slice(0, RECAP_MAX) };
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * b7 energy: "You had 6 low-energy days and showed up on 5 of them." — a plain fact: no score, no comparison, and a
 * month with none says nothing.
 */
export function lowDaysLine(lowDays: readonly DateKey[], showedUp: ReadonlySet<DateKey>): string | null {
  const n = lowDays.length;
  if (n === 0) return null;
  const on = lowDays.filter((d) => showedUp.has(d)).length;
  const had = `You had ${plural(n, 'low-energy day', 'low-energy days')}`;
  if (on === 0) return `${had}.`;
  if (on === n) return n === 1 ? `${had} and showed up on it.` : `${had} and showed up on all ${n}.`;
  return `${had} and showed up on ${on} of them.`;
}

/** Enough to say for a card? */
export const recapWorthShowing = (r: Pick<MonthRecap, 'lines'>): boolean => r.lines.length >= RECAP_MIN;

/**
 * The season that began on the 1st of `month` on the island (seasons start on Mar 1, Jun 1, Sep 1 and Dec 1; the name
 * depends on the hemisphere), or null. `seasonOf` is world/seasons.ts `seasonFor` bound to the person's time zone.
 */
export function seasonBeganIn(month: MonthKey, seasonOf: (day: DateKey) => string): string | null {
  const m = Number(month.slice(5, 7));
  if (![3, 6, 9, 12].includes(m)) return null;
  const s = seasonOf(`${month}-01`);
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : null;
}
