/**
 * Islets — a calm "what's next" after Prism Guardian (pure rules; no stores, no three.js).
 *
 * After the last form (Prism, 45 days showed up, D-048) a new little islet drifts close to the home island every
 * 15 days you show up: at 60, 75, 90, 105, 120 and 135. Each one floats past the island's edge with its own landmark
 * and a rope-and-plank bridge. After the sixth the goal is a calm line with no number.
 *
 * - Counted in days you showed up (`progress.showedUpDays`), never days missed; nothing is lost on a quiet day.
 * - Only once the companion is Prism Guardian: before that, players keep seeing their next form.
 * - An islet arrives on the first open on a later day than the one that reached its threshold ("it drifted close
 *   in the night"); the day it reached it, the HUD says it is on its way. Once arrived it stays forever (the islands
 *   store keeps it, even if an undone step later un-counts a day).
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

/** The form islets follow (Prism Guardian). */
export const ISLET_STAGE = 5;
/** Days showed up for the first islet, and between islets. */
export const ISLET_FIRST_DAYS = 60;
export const ISLET_EVERY_DAYS = 15;
/** Days showed up when each islet (in arrival order) drifts close: 60, 75, 90, 105, 120, 135. */
export const ISLET_DAYS: readonly number[] = [60, 75, 90, 105, 120, 135];
/** Prism's own threshold (evolution.ts), where the first islet's progress bar starts. */
export const ISLET_BAR_START = 45;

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
 * How many islets have arrived by `today`: the companion is Prism Guardian, the threshold was reached, and that
 * happened on an earlier logical day. `showedUpDays` is sorted (progressStore), so the Nth day is the day the count
 * reached N.
 */
export function isletsArrived(stage: number, showedUpDays: readonly string[], today: string): number {
  if (stage < ISLET_STAGE) return 0;
  let n = 0;
  for (const need of ISLET_DAYS) {
    const reachedOn = showedUpDays[need - 1];
    if (!reachedOn || reachedOn >= today) break;
    n += 1;
  }
  return n;
}

/** The HUD's growth line after Prism (before Prism the next form keeps it: `null`). */
export type IsletGoal =
  /** Working toward the next islet: `days` of `need` days showed up; `ratio` from the previous milestone. */
  | { kind: 'next'; index: number; days: number; need: number; left: number; ratio: number }
  /** Today reached the threshold: it drifts close tonight (arrives on the next day's open). */
  | { kind: 'tonight'; index: number }
  /** Every islet found: a calm line, no number. */
  | { kind: 'all' };

/**
 * After Prism: the next islet and how far along it is, in days showed up. `found` is how many islets the person has
 * (the store's high-water mark, so an islet never "un-arrives"); the goal never goes backwards past it.
 */
export function isletGoal(stage: number, showedUpDays: readonly string[], today: string, found = 0): IsletGoal | null {
  if (stage < ISLET_STAGE) return null;
  const days = showedUpDays.length;
  const arrived = Math.max(found, isletsArrived(stage, showedUpDays, today));
  if (arrived >= ISLET_DAYS.length) return { kind: 'all' };
  const need = ISLET_DAYS[arrived]!;
  if (days >= need) return { kind: 'tonight', index: arrived };
  const from = arrived === 0 ? ISLET_BAR_START : ISLET_DAYS[arrived - 1]!;
  const span = Math.max(1, need - from);
  return { kind: 'next', index: arrived, days, need, left: need - days, ratio: Math.min(1, Math.max(0, (days - from) / span)) };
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
