/**
 * Quiet milestones, as pure rules (tests/unit/moments.test.ts). The cards and lines that present them live in
 * features/home/moments; what has been celebrated is kept in stores/momentsStore.ts.
 *
 * - Collections: a postcard set, the whole album (54/54) and the keepsake shelf (18/18) each get one moment, the
 *   first time they are complete. A postcard riding in a packed trip, or a keepsake in a story not told yet, isn't
 *   in the collection until it is revealed (the album and shelf wait the same way, D-051).
 * - Anniversaries: 50, 100, 200 and 365 days together (hatch day = day 1, the count `MEMORY_MILESTONES` uses). Each
 *   once; a return past several shows only the latest.
 * - The morning: a companion tucked in for the night wakes by itself on the first visit after the user's wake-up
 *   hour, never inside the bedtime window.
 * Kept light on purpose (postcards and time only): the moments chunk and the backup registry load it, and neither
 * should pull more of the first load in (features/home/moments/host.ts).
 */
import { POSTCARD_SETS, setProgress, type PostcardSetId } from './postcards';
import { addDays, dateKey, diffDays, localHour, type DateKey } from '@/utils/time';

/* ------------------------------------------------------------------ collections */

export type CollectionKey = PostcardSetId | 'album' | 'shelf';

export const COLLECTION_KEYS: readonly CollectionKey[] = [...POSTCARD_SETS.map((s) => s.id), 'album', 'shelf'];

/** Every collection that is complete with what has been revealed so far (`keepsakes`: every keepsake there is). */
export function completeCollections(
  postcardIds: readonly string[],
  keepsakeIds: readonly string[],
  keepsakes: readonly { id: string }[],
): CollectionKey[] {
  const sets = setProgress(postcardIds);
  const out: CollectionKey[] = sets.filter((s) => s.complete).map((s) => s.id);
  if (sets.every((s) => s.complete)) out.push('album');
  const have = new Set(keepsakeIds);
  if (keepsakes.length > 0 && keepsakes.every((k) => have.has(k.id))) out.push('shelf');
  return out;
}

/**
 * The collection moment to show now, or null. Postcards first: the album leads when it just completed (its last set
 * comes along in the same moment), otherwise the newly complete set(s). The keepsake shelf has its own moment.
 */
export function collectionMoment(
  complete: readonly CollectionKey[],
  celebrated: readonly CollectionKey[],
): { lead: CollectionKey; keys: CollectionKey[] } | null {
  const fresh = complete.filter((k) => !celebrated.includes(k));
  const cards = fresh.filter((k) => k !== 'shelf');
  if (cards.length) return { lead: cards.includes('album') ? 'album' : cards[0]!, keys: cards };
  return fresh.includes('shelf') ? { lead: 'shelf', keys: ['shelf'] } : null;
}

/** Keepsakes that have been revealed: found on a trip whose story isn't still waiting to be told. */
export function revealedKeepsakes(
  finds: readonly { id: string; expeditionId: string }[],
  waitingStories: readonly { id: string }[],
): string[] {
  const waiting = new Set(waitingStories.map((s) => s.id));
  return finds.filter((f) => !waiting.has(f.expeditionId)).map((f) => f.id);
}

/* ------------------------------------------------------------------ anniversaries */

export const ANNIVERSARIES: readonly number[] = [50, 100, 200, 365];

/** Days together, the hatch day being day 1 (the same count as the companion's memory lines). */
export function daysTogether(today: DateKey, hatchDay: DateKey | null): number | null {
  return hatchDay ? diffDays(today, hatchDay) + 1 : null;
}

/** The anniversary to celebrate now: the latest one reached that is newer than any already celebrated. */
export function dueAnniversary(days: number | null, seen: readonly number[]): number | null {
  if (days === null) return null;
  const top = Math.max(0, ...seen);
  let due: number | null = null;
  for (const a of ANNIVERSARIES) if (a <= days && a > top) due = a;
  return due;
}

/* ------------------------------------------------------------------ the morning */

export interface MorningInput {
  asleep: boolean;
  /** When it was tucked in (the pet's last tuck-in), or null if unknown. */
  tuckedAt: number | null;
  now: number;
  timeZone: string;
  wakeHour: number;
  /** Is `now` inside the bedtime window? (rules/care.ts `isBedtime`) */
  bedtime: boolean;
}

/**
 * Wake the companion now? It was tucked in, the user's wake-up hour has come since (the next morning, or this
 * morning after a small-hours tuck-in), and it isn't bedtime. A nap in the afternoon lasts until it's woken.
 */
export function morningWakeDue(i: MorningInput): boolean {
  if (!i.asleep || i.bedtime) return false;
  if (i.tuckedAt === null || !Number.isFinite(i.tuckedAt)) return true;
  const tuckDay = dateKey(new Date(i.tuckedAt), i.timeZone);
  const wakeDay = localHour(new Date(i.tuckedAt), i.timeZone) < i.wakeHour ? tuckDay : addDays(tuckDay, 1);
  const today = dateKey(new Date(i.now), i.timeZone);
  return today > wakeDay || (today === wakeDay && localHour(new Date(i.now), i.timeZone) >= i.wakeHour);
}
