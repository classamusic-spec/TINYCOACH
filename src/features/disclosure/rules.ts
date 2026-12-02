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
 *
 * No imports at run time (types only), so any chunk can use these without moving shared modules around (the record's
 * saved shape is record.ts; the introductions' queue is intro.ts, loaded with the notes).
 */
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
