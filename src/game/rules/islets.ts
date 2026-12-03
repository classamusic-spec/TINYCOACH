/**
 * Islets — island expansions, earned by days you show up (pure rules; no stores, no three.js).
 *
 * Six little islets drift close to the home island, each with its own landmark and a rope-and-plank bridge. Since the
 * arc batch (2026-12-02) they keep their own schedule in days showed up — 60, 90, 155, 190, 225 and 255 — instead of
 * waiting for Prism Guardian (now 300 days): they fill the long stretches between forms (Blossom 30, Starbloom 120,
 * Prism 300). For someone who shows up about five days a week that is one in months 3, 5, 8, 9, 11 and 12, leaving
 * months 4, 7 and 10 to the seasons' postcard sets. After the sixth the goal is a calm line with no number.
 *
 * - Counted in days you showed up (`progress.showedUpDays`), never days missed; nothing is lost on a quiet day.
 * - Any form: the forms and the islets are two separate lines of growth. The HUD's growth bar stays with the next
 *   form until the last one (`isletGoal`); the HUD's details, the Forms page and the journal show the next islet
 *   from the start (`nextIsletGoal`).
 * - An islet arrives on the first open on a later day than the one that reached its threshold ("it drifted close
 *   in the night"); the day it reached it, the HUD says it is on its way. Once arrived it stays forever (the islands
 *   store keeps it, even if an undone step later un-counts a day, and saves that found islets under the older
 *   schedule keep every one; the next one waits for its number here).
 * - Which islet comes in which order is fixed per person (seeded from `deckSeed`, like the postcard deck); every
 *   islet is equal, there are no odds and no rarity.
 */
import { hashString, seededRandom } from '@/utils/id';

export type IsletId = 'lantern-rock' | 'tea-islet' | 'chime-arch' | 'cloud-orchard' | 'bell-meadow' | 'star-well';

export interface IsletDef {
  id: IsletId;
  name: string;
  /** Its landmark, in a few words (Garden, screen readers). */
  landmark: string;
  /** One warm line for the reveal card and the Garden. */
  line: string;
}

export const ISLETS: readonly IsletDef[] = [
  { id: 'lantern-rock', name: 'Lantern rock', landmark: 'a tiny lighthouse', line: 'A tiny lighthouse keeps a soft light on for you.' },
  { id: 'tea-islet', name: 'Tea islet', landmark: 'a teapot cottage', line: 'Someone lives in a teapot here. The kettle’s always warm.' },
  { id: 'chime-arch', name: 'Wind-chime arch', landmark: 'an arch of wind chimes', line: 'Every breeze plays a little tune through the arch.' },
  { id: 'cloud-orchard', name: 'Cloud orchard', landmark: 'puffy fruit trees', line: 'The trees grow puffy fruit that tastes a bit like clouds.' },
  { id: 'bell-meadow', name: 'Bell meadow', landmark: 'a meadow of bell flowers', line: 'Bell flowers nod and ring when you walk past.' },
  { id: 'star-well', name: 'Star well', landmark: 'a wishing well full of stars', line: 'At night the well fills with little stars.' },
] as const;

// (pure: screens that only show the HUD's goal never pull the islet copy into their chunk)
export const ISLET_IDS: readonly IsletId[] = /* @__PURE__ */ ISLETS.map((i) => i.id);

/** The last form (Prism Guardian): only from it on does the HUD's growth bar follow the islets (`isletGoal`). */
export const ISLET_STAGE = 5;
/**
 * Days showed up when each islet (in arrival order) drifts close: 60, 90, 155, 190, 225, 255 (arc batch). Spaced to
 * fill the gaps between the forms (Blossom 30, Starbloom 120, Prism 300): two before Starbloom, four after it.
 */
export const ISLET_DAYS: readonly number[] = [60, 90, 155, 190, 225, 255];
/** Days showed up for the first islet. */
export const ISLET_FIRST_DAYS = ISLET_DAYS[0]!;
/** Where the first islet's progress bar starts: Blossom's own threshold (evolution.ts), the form before it. */
export const ISLET_BAR_START = 30;

export function isletDef(id: IsletId): IsletDef {
  return ISLETS.find((i) => i.id === id) ?? ISLETS[0]!;
}

export const isIsletId = (v: unknown): v is IsletId => typeof v === 'string' && (ISLET_IDS as readonly string[]).includes(v);

/**
 * This person's islet order: fixed for good, seeded from their `deckSeed` (a Fisher–Yates shuffle). Everyone's order
 * differs; nothing is random when an islet arrives.
 */
export function isletOrder(deckSeed: string): IsletId[] {
  const rand = seededRandom(hashString(`${deckSeed ?? ''}:islets`));
  const out = [...ISLET_IDS];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * How many islets have arrived by `today`: each threshold was reached on an earlier logical day. `showedUpDays` is
 * sorted (progressStore), so the Nth day is the day the count reached N. Any form (arc batch): islets no longer wait
 * for Prism Guardian.
 */
export function isletsArrived(showedUpDays: readonly string[], today: string): number {
  let n = 0;
  for (const need of ISLET_DAYS) {
    const reachedOn = showedUpDays[need - 1];
    if (!reachedOn || reachedOn >= today) break;
    n += 1;
  }
  return n;
}

/** The growth line toward the islets. */
export type IsletGoal =
  /** Working toward the next islet: `days` of `need` days showed up; `ratio` from the previous milestone. */
  | { kind: 'next'; index: number; days: number; need: number; left: number; ratio: number }
  /** Today reached the threshold: it drifts close tonight (arrives on the next day's open). */
  | { kind: 'tonight'; index: number }
  /** Every islet found: a calm line, no number. */
  | { kind: 'all' };

/**
 * The next islet and how far along it is, in days showed up, at any form. `found` is how many islets the person has
 * (the store's high-water mark, so an islet never "un-arrives", and a save that found more under the older schedule
 * keeps them); the goal never goes backwards past it.
 */
export function nextIsletGoal(showedUpDays: readonly string[], today: string, found = 0): IsletGoal {
  const days = showedUpDays.length;
  const arrived = Math.max(found, isletsArrived(showedUpDays, today));
  if (arrived >= ISLET_DAYS.length) return { kind: 'all' };
  const need = ISLET_DAYS[arrived]!;
  if (days >= need) return { kind: 'tonight', index: arrived };
  const from = arrived === 0 ? ISLET_BAR_START : ISLET_DAYS[arrived - 1]!;
  const span = Math.max(1, need - from);
  return { kind: 'next', index: arrived, days, need, left: need - days, ratio: Math.min(1, Math.max(0, (days - from) / span)) };
}

/**
 * The HUD's growth line: the next form until the last one (null), then the next islet (`nextIsletGoal`). The forms
 * are the HUD's goal; the islets show in its details sheet and the journal from the start.
 */
export function isletGoal(stage: number, showedUpDays: readonly string[], today: string, found = 0): IsletGoal | null {
  if (stage < ISLET_STAGE) return null;
  return nextIsletGoal(showedUpDays, today, found);
}

/** The HUD's words for a goal (short: it shares a line with the level on a phone-width card). */
export function isletGoalText(goal: IsletGoal): string {
  switch (goal.kind) {
    case 'next':
      return `Next islet in ${goal.left} ${goal.left === 1 ? 'day' : 'days'}`;
    case 'tonight':
      return 'An islet drifts close tonight';
    case 'all':
      return 'Every islet found';
  }
}

/** The growth bar's accessible label for a goal. */
export function isletGoalLabel(goal: IsletGoal): string {
  switch (goal.kind) {
    case 'next':
      return `Growth: ${goal.days} of ${goal.need} days showed up toward the next islet`;
    case 'tonight':
      return 'A new islet drifts close tonight';
    case 'all':
      return 'Every islet found';
  }
}
