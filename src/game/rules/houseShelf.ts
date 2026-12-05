/**
 * b11 (Mallow's house, track "interior"): what Mallow's keepsake shelf shows, from what the person has kept — pure (no
 * stores, no three.js), so the 3D room, the peek's cards and the tests share one answer.
 *
 * The room has a fixed number of places for things (world/houseRoom.ts lays them out):
 * - **the shelf**: trip keepsakes (`tc.expeditions.v1` keepsakes), each kept one once, in the order they first came home;
 *   a keepsake whose story still waits in the mailbox is the story's surprise and isn't shown yet (the journal's rule,
 *   KeepsakeShelf.tsx);
 * - **little frames** on the wall above it: pressed flowers (profileStore `pressedFlowers`), the newest first, each
 *   flower once;
 * - **pinned cards** on the door and the wall: postcards (progressStore `postcards`), the newest first.
 * More than fit: the room shows what fits, never a count ("12 of 18" is out); fewer: empty places are just shelf and
 * wall. Nothing here is locked or counted.
 */

/** How many places the room has for each kind (houseRoom.ts `SHELF_SLOTS`, `FRAME_SLOTS`, `CARD_SLOTS`). */
export const SHELF_PLACES = { keepsake: 4, flower: 3, postcard: 3 } as const;

export type ShelfKind = keyof typeof SHELF_PLACES;

export interface ShelfToken {
  /** Unique on the shelf: `<kind>:<item id>`. */
  key: string;
  kind: ShelfKind;
  /** The kept thing's id (a keepsake, a pressed flower or a postcard). */
  id: string;
  /** Its place among its kind's places (0 … SHELF_PLACES[kind] − 1). */
  slot: number;
  /** The day it was kept (YYYY-MM-DD), when known: its card says it. */
  day: string | null;
}

export interface ShelfSaves {
  /** Keepsakes brought home (expeditionStore `keepsakes`), oldest first. */
  keepsakes: readonly { id: string; expeditionId: string; at?: number; dateKey?: string }[];
  /** Stories still waiting in the mailbox (their keepsakes stay a surprise). */
  waiting: readonly { id: string }[];
  /** Pressed flowers (profileStore `pressedFlowers`), oldest first. */
  flowers: readonly { id: string; day: string }[];
  /** Postcards (progressStore `postcards`), oldest first. */
  postcards: readonly { id: string; dateKey?: string }[];
  /** Known keepsake ids (rules/expeditionStories.ts KEEPSAKES): anything else is skipped. */
  knownKeepsake?: (id: string) => boolean;
}

/** The shelf's tokens, in place order: keepsakes, then flowers, then postcards. */
export function shelfTokens(s: ShelfSaves): ShelfToken[] {
  const out: ShelfToken[] = [];
  const waiting = new Set(s.waiting.map((w) => w.id));
  const seen = new Set<string>();
  for (const k of s.keepsakes) {
    if (out.length >= SHELF_PLACES.keepsake) break;
    if (waiting.has(k.expeditionId) || seen.has(k.id) || (s.knownKeepsake && !s.knownKeepsake(k.id))) continue;
    seen.add(k.id);
    out.push({ key: `keepsake:${k.id}`, kind: 'keepsake', id: k.id, slot: out.length, day: k.dateKey ?? null });
  }
  const flowers = new Set<string>();
  let n = 0;
  for (let i = s.flowers.length - 1; i >= 0 && n < SHELF_PLACES.flower; i -= 1) {
    const f = s.flowers[i]!;
    if (flowers.has(f.id)) continue;
    flowers.add(f.id);
    out.push({ key: `flower:${f.id}`, kind: 'flower', id: f.id, slot: n, day: f.day || null });
    n += 1;
  }
  const cards = new Set<string>();
  n = 0;
  for (let i = s.postcards.length - 1; i >= 0 && n < SHELF_PLACES.postcard; i -= 1) {
    const p = s.postcards[i]!;
    if (cards.has(p.id)) continue;
    cards.add(p.id);
    out.push({ key: `postcard:${p.id}`, kind: 'postcard', id: p.id, slot: n, day: p.dateKey ?? null });
    n += 1;
  }
  return out;
}

/** A short, stable key for a token list (the 3D room rebuilds only when it changes). */
export function shelfKey(tokens: readonly ShelfToken[]): string {
  return tokens.map((t) => `${t.key}@${t.slot}`).join('|');
}
