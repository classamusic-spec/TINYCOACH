/**
 * Where a trip goes (flavor pass, explore): Mallow explores a named place on or around its own island, never a far-off
 * land. Every place is something you can see in the 3D world (the pond's reeds, the toadstool ring, the hanging roots
 * under the island…), so the words are literal.
 *
 * - A fixed order per person: a shuffle seeded from the postcard deck seed (`deckSeed`, salt `:places`), the same
 *   scheme as the finds (FNV-1a → mulberry32 → Fisher–Yates). Trip n goes to the n-th place of that order that this
 *   world has, so nothing is random when a bag packs, and an undone bag packs again for the same place.
 * - Some places need something to stand there: the meadow's two trees (not in the realms), the cottage (not in the
 *   greenhouse, Starlight grove or Prism isle) and the islets (once one has arrived). A world without it skips it.
 * - Trips saved before places existed have none; they keep their world's name (`placeOf`).
 *
 * First load (the packing listener and the mailbox use it): ids and a few words only. Copy rules: literal, no
 * "adventure", "journey" or far-off framing (tests/unit/explore-places.test.ts).
 */
import type { StorySticker } from '@/design-system/stickers/story';

export type TripPlaceId =
  | 'reeds'
  | 'lily-pads'
  | 'toadstools'
  | 'bench'
  | 'big-tree'
  | 'blossom-tree'
  | 'cottage'
  | 'fence'
  | 'stones'
  | 'far-side'
  | 'roots'
  | 'rocks'
  | 'islets';

export interface TripPlace {
  id: TripPlaceId;
  /** After "Off ": "to the reeds", "under the island". */
  to: string;
  /** After "Back from ": "the reeds", "under the island". */
  from: string;
  /** On its own (lists, chips): "The reeds", "Under the island". */
  label: string;
  /** Its drawn badge (STORY_STICKERS). */
  sticker: StorySticker;
  /** What must stand on the island for this place to exist there. */
  needs?: 'trees' | 'cottage' | 'islets';
}

/** [id, `to` phrase, badge, needs]: "from" drops the leading "to ", the label capitalizes it (first load: kept small). */
const P: readonly (readonly [TripPlaceId, string, StorySticker, TripPlace['needs']?])[] = [
  ['reeds', 'to the reeds', 'fern'],
  ['lily-pads', 'to the lily pads', 'frog'],
  ['toadstools', 'to the toadstool ring', 'mushroom'],
  ['bench', 'under the bench', 'bird'],
  ['big-tree', 'to the big tree', 'round-tree', 'trees'],
  ['blossom-tree', 'to the blossom tree', 'petal', 'trees'],
  ['cottage', 'behind the cottage', 'watering-can', 'cottage'],
  ['fence', 'to the old fence', 'log'],
  ['stones', 'to the stepping stones', 'footprints'],
  ['far-side', 'to the far side', 'compass'],
  ['roots', 'under the island', 'sprout-soil'],
  ['rocks', 'to the floating rocks', 'pebble'],
  ['islets', 'to the islets', 'map', 'islets'],
];

export const TRIP_PLACES: readonly TripPlace[] = P.map(([id, to, sticker, needs]) => {
  const from = to.replace(/^to /, '');
  return { id, to, from, label: from[0]!.toUpperCase() + from.slice(1), sticker, ...(needs ? { needs } : {}) };
});

export const TRIP_PLACE_IDS: readonly TripPlaceId[] = TRIP_PLACES.map((p) => p.id);
const PLACE_BY_ID = new Map<string, TripPlace>(TRIP_PLACES.map((p) => [p.id, p]));

export const isTripPlaceId = (v: unknown): v is TripPlaceId => typeof v === 'string' && PLACE_BY_ID.has(v);

export function tripPlaceById(id: unknown): TripPlace | undefined {
  return typeof id === 'string' ? PLACE_BY_ID.get(id) : undefined;
}

/**
 * Has the first islet arrived? rules/islets.ts `isletsArrived(…) > 0` in two lines (Prism Guardian, and the 60th day
 * showed up was an earlier day): the packing listener is in the first load, which rules/islets' copy should not join.
 * tests/unit/explore-places.test.ts keeps the two in step.
 */
export function firstIsletArrived(stage: number, showedUpDays: readonly string[], today: string): boolean {
  const reachedOn = showedUpDays[59];
  return stage >= 5 && !!reachedOn && reachedOn < today;
}

/** What stands on the island in a world (walkMap.ts `isRealm` / `cottageShown`, kept here so the first load stays small). */
export interface PlaceWorld {
  trees: boolean;
  cottage: boolean;
  islets: boolean;
}

const REALMS = ['env-blossom', 'env-starbloom', 'env-prism'];

/** The places a world has: the meadow's trees outside the realms, the cottage where it stands, islets once one arrived. */
export function placeWorld(env: string, isletsArrived = 0): PlaceWorld {
  return {
    trees: !REALMS.includes(env),
    cottage: env !== 'env-greenhouse' && env !== 'env-starbloom' && env !== 'env-prism',
    islets: isletsArrived > 0,
  };
}

const has = (p: TripPlace, w: PlaceWorld) => !p.needs || w[p.needs];

/* The seeded shuffle (the finds' scheme, its own salt). */
function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** This person's order of places: every place once, shuffled with the deck seed. */
export function placeOrder(seed: string): TripPlaceId[] {
  const out = [...TRIP_PLACE_IDS];
  const rand = mulberry32(hashSeed(`${String(seed ?? '')}:places`));
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/**
 * Where trip number `tripNumber` (1 for the first trip ever) goes: the next place in this person's order that this
 * world has. In one world the places come round in turn, none twice before the rest.
 */
export function tripPlaceFor(seed: string, tripNumber: number, world: PlaceWorld): TripPlaceId {
  const order = placeOrder(seed).filter((id) => has(PLACE_BY_ID.get(id)!, world));
  const n = Number.isFinite(tripNumber) ? Math.max(1, Math.floor(tripNumber)) : 1;
  return order[(n - 1) % order.length] ?? 'reeds';
}

/** Is this place on the island in this world? (A trip moving to a new world keeps its place when it still is.) */
export function placeExists(id: TripPlaceId, world: PlaceWorld): boolean {
  const p = PLACE_BY_ID.get(id);
  return !!p && has(p, world);
}
