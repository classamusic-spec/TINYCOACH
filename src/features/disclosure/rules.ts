/**
 * Progressive disclosure, the pure rules (flavor pass, shell): which parts of the app are shown yet, counted in days
 * showed up — never calendar days, so nothing is ever "late" — and which ones get a quiet introduction.
 *
 * - Today's number is every earlier day with a tiny step, plus today. It can't change in the middle of a day (a step
 *   today only counts tomorrow), so a part never appears while something is being used: it appears when the app
 *   opens or a new day begins.
 * - Day 1 shows Mallow, care, Today and the habit plants. From the 2nd day: the Island tab, exploring (trips) and
 *   Watch. From the 3rd: Week in bloom, bonus quests and the wardrobe.
 * - A part someone already used (trips taken, hats or decor owned, quests done, the week card seen, 3+ days showed up)
 *   is shown without an introduction.
 * - A garden from before this version (no record yet, already onboarded) keeps everything it had: every part shown,
 *   no introductions, and one "what moved" note.
 * - Nothing is ever taken away again: a shown part stays shown.
 */
import { bool, dayKey, isRecord, oneOf, rec, simpleSpec } from '@/stores/shape';
import type { DateKey } from '@/utils/time';
import type { UnlockKey } from './unlocks';

export const UNLOCK_KEYS: readonly UnlockKey[] = ['island', 'trips', 'watch', 'week', 'quests', 'wardrobe'];

/** The day showed up from which each part is shown (1 = the first day). */
export const UNLOCK_DAY: Readonly<Record<UnlockKey, number>> = { island: 2, trips: 2, watch: 2, week: 3, quests: 3, wardrobe: 3 };

/** `introduced` for a part that was shown without an introduction. */
export const QUIET = 'quiet';

export interface DisclosureData {
  /** Everything shown, no introductions (the e2e override `{"state":{"all":true},"version":1}`, QA `all`). */
  all: boolean;
  /**
   * How this record began: `new` (a garden started with this version: the schedule) or `kept` (a garden from before:
   * everything it had). Null until this device was first checked; until then nothing is hidden.
   */
  origin: 'new' | 'kept' | null;
  /** The logical day each part was first shown. */
  unlocked: Partial<Record<UnlockKey, DateKey>>;
  /** The day its introduction was answered (Show me or OK), or `quiet` (shown without one). */
  introduced: Partial<Record<UnlockKey, DateKey | typeof QUIET>>;
  /** The one "what moved" note for a garden from before this version: due, then seen. */
  moved: 'due' | 'seen' | null;
}

export const emptyDisclosure = (): DisclosureData => ({ all: false, origin: null, unlocked: {}, introduced: {}, moved: null });

/** What this person already did, read from the saved stores (so a part they used needs no introduction). */
export interface DisclosureHistory {
  /** Days showed up in all. */
  days: number;
  /** A trip or a dream packed, away or told. */
  trips: boolean;
  /** A hat or a decor piece owned, worn or placed. */
  wardrobe: boolean;
  /** Any bonus quest done. */
  quests: boolean;
  /** A Week in bloom card seen. */
  week: boolean;
}

export const NO_HISTORY: DisclosureHistory = { days: 0, trips: false, wardrobe: false, quests: false, week: false };

export interface DisclosureContext {
  onboarded: boolean;
  today: DateKey;
  showedUpDays: readonly DateKey[];
  history: DisclosureHistory;
}

/** Which day showed up today is: every earlier day with a tiny step, plus today (1 on the first day). */
export function dayNumber(showedUpDays: readonly DateKey[], today: DateKey): number {
  let earlier = 0;
  for (const d of showedUpDays) if (d < today) earlier += 1;
  return earlier + 1;
}

/** Has this person already used this part (it is then shown without an introduction)? */
export function hasHistory(key: UnlockKey, h: DisclosureHistory): boolean {
  if (h.days >= 3) return true;
  switch (key) {
    case 'trips':
      return h.trips;
    case 'island':
      // (not postcards: a full Sunbeam on day one still sends one, and the Island tab is new to that person)
      return h.trips || h.wardrobe;
    case 'wardrobe':
      return h.wardrobe;
    case 'week':
      return h.week;
    case 'quests':
      return h.quests;
    case 'watch':
      return false;
  }
}

/** A garden from before this version: everything shown, no introductions, one "what moved" note. */
export function keptRecord(d: DisclosureData, today: DateKey): DisclosureData {
  const unlocked: DisclosureData['unlocked'] = {};
  const introduced: DisclosureData['introduced'] = {};
  for (const key of UNLOCK_KEYS) {
    unlocked[key] = d.unlocked[key] ?? today;
    introduced[key] = d.introduced[key] ?? QUIET;
  }
  return { ...d, origin: 'kept', unlocked, introduced, moved: d.moved ?? 'due' };
}

/**
 * The record after a check (the app opened, came back into view, a new day began, onboarding finished, the demo
 * loaded). Returns the same object when nothing changed.
 */
export function nextDisclosure(d: DisclosureData, c: DisclosureContext): DisclosureData {
  let next = d;
  if (d.origin === null) next = c.onboarded ? keptRecord(d, c.today) : { ...d, origin: 'new' };
  if (!c.onboarded) return next;
  const n = dayNumber(c.showedUpDays, c.today);
  let unlocked = next.unlocked;
  let introduced = next.introduced;
  for (const key of UNLOCK_KEYS) {
    if (unlocked[key] || n < UNLOCK_DAY[key]) continue;
    unlocked = { ...unlocked, [key]: c.today };
    if (hasHistory(key, c.history) && !introduced[key]) introduced = { ...introduced, [key]: QUIET };
  }
  return unlocked === next.unlocked ? next : { ...next, unlocked, introduced };
}

/** Is this part shown? (Before this device's first check nothing is hidden: tests and the instant before start.) */
export function shownIn(d: DisclosureData, key: UnlockKey): boolean {
  return d.all || d.origin === null || !!d.unlocked[key];
}

/**
 * Parts shown but not yet introduced, grouped by the day they appeared (oldest first): one quiet note per group,
 * one note at a time.
 */
export function pendingGroups(d: DisclosureData): UnlockKey[][] {
  if (d.all) return [];
  const byDay = new Map<string, UnlockKey[]>();
  for (const key of UNLOCK_KEYS) {
    const day = d.unlocked[key];
    if (!day || d.introduced[key]) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), key]);
  }
  return [...byDay.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([, keys]) => keys);
}

/** The note that is due now: the "what moved" note first, then the oldest group of new parts, or nothing. */
export function dueNote(d: DisclosureData): { kind: 'moved' } | { kind: 'new'; keys: UnlockKey[] } | null {
  if (d.all) return null;
  if (d.moved === 'due') return { kind: 'moved' };
  const first = pendingGroups(d)[0];
  return first ? { kind: 'new', keys: first } : null;
}

/** These parts' introduction was answered today. */
export function introduce(d: DisclosureData, keys: readonly UnlockKey[], today: DateKey): DisclosureData {
  const introduced = { ...d.introduced };
  for (const key of keys) if (d.unlocked[key] && !introduced[key]) introduced[key] = today;
  return { ...d, introduced };
}

/**
 * QA (`window.__TC_DISCLOSURE__.set(…)`): `all` (everything, no notes), `none` (a brand-new garden's day one),
 * `day:<n>` (as if today were the n-th day showed up: earlier days' parts already introduced, today's waiting for
 * their note), `kept` (a garden from before this version, with its "what moved" note). Null for anything else.
 */
export function qaRecord(spec: string, today: DateKey): DisclosureData | null {
  const v = spec.trim().replace(/^unlock\s*=\s*/, '');
  if (v === 'all') return { ...emptyDisclosure(), all: true, origin: 'new' };
  if (v === 'none') return { ...emptyDisclosure(), origin: 'new' };
  if (v === 'kept') return keptRecord({ ...emptyDisclosure(), moved: 'due' }, today);
  const m = /^day:(\d+)$/.exec(v);
  if (!m) return null;
  const n = Number(m[1]);
  const unlocked: DisclosureData['unlocked'] = {};
  const introduced: DisclosureData['introduced'] = {};
  for (const key of UNLOCK_KEYS) {
    if (n < UNLOCK_DAY[key]) continue;
    unlocked[key] = today;
    if (UNLOCK_DAY[key] < n) introduced[key] = QUIET;
  }
  return { ...emptyDisclosure(), origin: 'new', unlocked, introduced };
}

/* ------------------------------------------------------------ saved shape */

export const DISCLOSURE_STORE_KEY = 'tc.disclosure.v1';

/** Any saved record → a well-formed one (unknown parts dropped; the override's `{ all: true }` alone is enough). */
export function normalizeDisclosure(raw: unknown): DisclosureData {
  const s = rec(raw);
  const days = (v: unknown, quiet: boolean) => {
    const out: Partial<Record<UnlockKey, string>> = {};
    if (!isRecord(v)) return out;
    for (const key of UNLOCK_KEYS) {
      const x = v[key];
      const day = quiet && x === QUIET ? QUIET : dayKey(x);
      if (day) out[key] = day;
    }
    return out;
  };
  const origin = s.origin === 'new' || s.origin === 'kept' ? s.origin : null;
  return {
    all: bool(s.all, false),
    origin,
    unlocked: days(s.unlocked, false),
    introduced: days(s.introduced, true),
    moved: s.moved === null || s.moved === undefined ? null : oneOf(s.moved, ['due', 'seen'] as const, 'seen'),
  };
}

export const DISCLOSURE_PERSIST = simpleSpec(DISCLOSURE_STORE_KEY, 1, normalizeDisclosure);
