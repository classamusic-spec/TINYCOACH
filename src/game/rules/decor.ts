/**
 * Island decor rules (pure: no three.js, no catalog text). Saved as `pet.decor` (stores/petStore.ts, v2): the pieces
 * placed on the island, at most one per slot.
 *
 * - Style slots (`bench`, `lantern`, `bed`, `paint`) hold one of several styles. Their free default
 *   (`<slot>-classic`: the garden bench, the glass lantern, the classic cottage) is simply "nothing placed" and is
 *   never saved; the flower bed has no default (plain lawn).
 * - Every other piece is its own slot: the little extras (`decor-*`) and one framed postcard set per completed set
 *   (`frame-<set>`), placed or not.
 *
 * Names, prices and art live in features/garden/decorCatalog.ts; the 3D pieces in game/world/decor.ts.
 */
import { isSeasonalSet, setProgress, type PostcardSetId } from './postcards';

/** Slots with several styles and a free default. */
export const STYLE_SLOTS = ['bench', 'lantern', 'bed', 'paint'] as const;
export type StyleSlot = (typeof STYLE_SLOTS)[number];

/** Before v2 every garden "owned" lanterns that were always on: today's glass lantern, the lantern slot's default. */
export const LEGACY_LANTERNS = 'decor-lanterns';

const ID = /^(bench|lantern|bed|paint|decor|frame)-[a-z]+$/;
/** At most this many pieces are kept (there are far fewer slots). */
const MAX_PLACED = 40;

/** The slot a piece fills: its style slot, or itself (extras and framed sets). */
export function slotOf(id: string): string {
  const prefix = id.slice(0, id.indexOf('-'));
  return (STYLE_SLOTS as readonly string[]).includes(prefix) ? prefix : id;
}

/** A style slot's free default ("bench-classic"…); the bed has none. */
export function isDefaultDecor(id: string): boolean {
  return id.endsWith('-classic') && slotOf(id) !== id && slotOf(id) !== 'bed';
}

/** What stands in a slot: the placed piece, else the slot's free default (null for the bed and the extras). */
export function inSlot(placed: readonly string[], slot: string): string | null {
  const hit = placed.find((id) => slotOf(id) === slot);
  if (hit) return hit;
  return (STYLE_SLOTS as readonly string[]).includes(slot) && slot !== 'bed' ? `${slot}-classic` : null;
}

/** Is this piece on the island? (A default counts while its slot holds nothing else.) */
export function isPlaced(placed: readonly string[], id: string): boolean {
  return inSlot(placed, slotOf(id)) === id;
}

/** Put a piece in its slot (whatever was there goes back on the shelf). Placing a default clears the slot. */
export function placeDecor(placed: readonly string[], id: string): string[] {
  const slot = slotOf(id);
  const rest = placed.filter((p) => slotOf(p) !== slot);
  return isDefaultDecor(id) ? rest : [...rest, id];
}

/** Take a piece off the island (its slot goes back to its default, or to plain lawn). */
export function removeDecor(placed: readonly string[], id: string): string[] {
  return placed.filter((p) => p !== id);
}

/**
 * Any saved value → a well-formed list: known shapes only, no defaults, one piece per slot (the last one wins). A shape
 * check only: the v1 → v2 meaning change is `migrateDecorV1`'s.
 */
export function normalizeDecor(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const bySlot = new Map<string, string>();
  for (const x of v) {
    if (typeof x !== 'string' || !ID.test(x) || isDefaultDecor(x)) continue;
    const slot = slotOf(x);
    bySlot.delete(slot);
    bySlot.set(slot, x);
  }
  return [...bySlot.values()].slice(-MAX_PLACED);
}

/** pet v1 → v2: the always-on lanterns became the lantern slot's free default, so they leave the placed list. */
export function migrateDecorV1(v: unknown): string[] {
  return normalizeDecor(Array.isArray(v) ? v.filter((x) => x !== LEGACY_LANTERNS) : v);
}

/** The framed-set piece for a postcard set. */
export const frameFor = (set: PostcardSetId) => `frame-${set}`;

/**
 * Framed sets on offer: one free frame for every completed postcard set, from the cards in the album (pass the
 * album's ids: a postcard still riding home in a packed bag doesn't count until it has been revealed).
 */
export function framedSetsUnlocked(collected: readonly string[]): string[] {
  return setProgress(collected)
    .filter((p) => p.complete && !isSeasonalSet(p.id)) // (arc: the seasons' sets have no frame on the cottage wall)
    .map((p) => frameFor(p.id));
}
