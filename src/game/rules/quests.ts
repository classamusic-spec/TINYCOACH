/**
 * Bonus quests (tasks batch, 2026-12-01): three optional micro-quests a day, pure rules.
 *
 * - Order: fixed per person and day. The pool is shuffled with the person's deck seed, once per ten-day cycle, and
 *   each day takes the next six (three to show, three to swap in), so nothing repeats within a cycle. No odds, no
 *   rarity: every quest is equal, and the same day always brings the same quests.
 * - Swap: up to three a day; a swap brings in the day's next quest. Swaps reset with the day.
 * - Nothing expires and nothing is "missed": a new day simply brings new quests; a done quest stays in the ledger.
 * - Done: a tiny step through the progress ledger (`quest:<day>:<id>`, services/quests.ts), once per quest.
 */
import { addDays, diffDays, type DateKey } from '@/utils/time';
import { hashString, seededRandom } from '@/utils/id';
import { QUEST_IDS } from './questPool';

export const QUESTS_PER_DAY = 3;
export const QUEST_SWAPS_PER_DAY = 3;
/** Quests a day can use: three shown plus one for each swap. */
const PER_DAY = QUESTS_PER_DAY + QUEST_SWAPS_PER_DAY;
/** Any fixed day: day numbers (and so cycles) count from it. */
const EPOCH: DateKey = '2026-01-05';

export interface QuestsData {
  /** "Hide bonus quests" (Today card, Settings → Experience). */
  hidden: boolean;
  /** The Today card is open (remembered on this device). */
  open: boolean;
  /** The day `slots` and `swaps` belong to; another day starts fresh. */
  day: DateKey | null;
  /** That day's three quests, after any swaps. */
  slots: string[];
  /** Swaps used that day (0–3). */
  swaps: number;
}

export const emptyQuests = (): QuestsData => ({ hidden: false, open: false, day: null, slots: [], swaps: 0 });

/** The progress-ledger key of a done quest. */
export const questKey = (day: DateKey, id: string) => `quest:${day}:${id}`;

/** The pool, shuffled for one person and one ten-day cycle (FNV-1a seed → mulberry32 → Fisher–Yates). */
export function questOrder(seed: string, cycle: number): string[] {
  const out = [...QUEST_IDS];
  const rand = seededRandom(hashString(`${String(seed ?? '')}:quests:${cycle}`));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** A day's six quests, in order: the first three are shown, the rest come in by swaps. */
export function questBlock(seed: string, day: DateKey): string[] {
  const perCycle = Math.floor(QUEST_IDS.length / PER_DAY);
  const n = diffDays(day, EPOCH);
  const cycle = Math.floor(n / perCycle);
  const pos = n - cycle * perCycle;
  return questOrder(seed, cycle).slice(pos * PER_DAY, pos * PER_DAY + PER_DAY);
}

/** The three quests shown on `day` (after that day's swaps). */
export function questsFor(d: Pick<QuestsData, 'day' | 'slots'>, seed: string, day: DateKey): string[] {
  if (d.day === day && d.slots.length === QUESTS_PER_DAY) return d.slots;
  return questBlock(seed, day).slice(0, QUESTS_PER_DAY);
}

export function swapsLeft(d: Pick<QuestsData, 'day' | 'swaps'>, day: DateKey): number {
  return Math.max(0, QUEST_SWAPS_PER_DAY - (d.day === day ? d.swaps : 0));
}

/** Swap the quest in `slot` for the day's next one (no-op once the day's three swaps are used). */
export function swapQuest(d: QuestsData, seed: string, day: DateKey, slot: number): QuestsData {
  const used = d.day === day ? d.swaps : 0;
  if (used >= QUEST_SWAPS_PER_DAY || slot < 0 || slot >= QUESTS_PER_DAY) return d;
  const slots = [...questsFor(d, seed, day)];
  // The block minus what's showing = the quests swapped out so far (one per swap), then the ones still to come.
  const rest = questBlock(seed, day).filter((id) => !slots.includes(id));
  const next = rest[used] ?? rest[rest.length - 1];
  if (!next) return d;
  slots[slot] = next;
  return { ...d, day, slots, swaps: used + 1 };
}

/** How many days a cycle lasts: within one, no quest comes twice. */
export function cycleDays(): number {
  return Math.floor(QUEST_IDS.length / PER_DAY);
}

/** The first day of the cycle `day` is in (for tests and the Studio). */
export function cycleStart(day: DateKey): DateKey {
  const per = cycleDays();
  const n = diffDays(day, EPOCH);
  return addDays(EPOCH, Math.floor(n / per) * per);
}
