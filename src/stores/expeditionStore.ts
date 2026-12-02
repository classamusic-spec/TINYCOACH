/**
 * Little Expeditions — persisted record of every trip and dream (`tc.expeditions.v1`, saved shape v3).
 *
 * A plain container: the state machine lives in `src/game/services/expeditions.ts`, which hands `apply` pure
 * transitions. Nothing here ever expires or is taken away; old told stories beyond HISTORY_LIMIT are trimmed
 * from the readable list only (counts, keepsakes and stories seen are kept forever).
 *
 * `stories` is the mailbox: every trip or dream that is home with its story not told yet. A waiting story never
 * blocks the next bag (`current` is a separate slot) and never expires; "Read later" only marks it (`readLaterAt`).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { simpleSpec } from '@/stores/shape';
import { isTripPlaceId, type TripPlaceId } from '@/game/rules/tripPlaces';

export const EXPEDITIONS_STORE_KEY = 'tc.expeditions.v1';

/** The postcard riding in a packed (or away) trip, revealed when the trip is home; null otherwise. */
export const ridingPostcardId = (d: { current: { kind: string; postcardId: string | null } | null }): string | null =>
  d.current?.kind === 'trip' ? d.current.postcardId : null;

/** Most told stories kept readable on the shelf (about three years of daily trips). */
export const HISTORY_LIMIT = 1000;

export type ExpeditionKind = 'trip' | 'dream';

export interface Expedition {
  id: string;
  kind: ExpeditionKind;
  /** Environment id of the world it went to (the companion's world when it packed). */
  world: string;
  /**
   * Trips (explore, saved shape v3): the place on the island it explores (rules/tripPlaces.ts). Absent on trips
   * packed before places existed (they keep their world's name) and on dreams.
   */
  place?: TripPlaceId | null;
  storyId: string;
  /**
   * Trips: the postcard from that day's Sunbeam (already in the album), revealed when the story is told. Null until
   * a full Sunbeam attaches one (a bag packs on the day's first step); trips saved before v2 always carry one.
   */
  postcardId: string | null;
  /** Every KEEPSAKE_EVERY-th trip: the keepsake it brings home. */
  keepsakeId: string | null;
  /** Trips only: 1 for the first trip ever, 2 for the next… */
  tripNumber: number | null;
  /** The Sunbeam day (trip) or the tuck-in day (dream). */
  dateKey: string;
  packedAt: number;
  /** When it set off (app hidden or Home left); dreams set off at the tuck-in. */
  departedAt: number | null;
  departedDay: string | null;
  /** When it came home: its story is ready to tell. */
  returnedAt: number | null;
  /** When its story was told (seen or closed). */
  toldAt: number | null;
  /** Dreams: the first day it may come home, in the morning (the day after an evening tuck-in). */
  wakeDay?: string | null;
  /** Home and waiting: "Read later" was pressed (it stays in the mailbox and stops opening by itself). */
  readLaterAt?: number | null;
}

export interface KeepsakeFind {
  id: string;
  expeditionId: string;
  world: string;
  at: number;
  dateKey: string;
}

export interface ExpeditionData {
  /** The one trip or dream that is packed or away (never more than one). */
  current: Expedition | null;
  /** The mailbox: home again, story not told yet (oldest first). */
  stories: Expedition[];
  /** Told stories, oldest first. */
  history: Expedition[];
  keepsakes: KeepsakeFind[];
  /** Trips ever packed (drives "a keepsake every third trip"). */
  tripsTaken: number;
  /** Trips ever packed per world (drives each world's story rotation). */
  tripsByWorld: Record<string, number>;
  dreamsDreamt: number;
  /** Story ids told at least once. */
  storiesSeen: string[];
}

export interface ExpeditionState extends ExpeditionData {
  /** Apply a pure transition; returning the same object means "nothing changed". */
  apply: (fn: (data: ExpeditionData) => ExpeditionData) => void;
  reset: () => void;
}

export const emptyExpeditions = (): ExpeditionData => ({
  current: null,
  stories: [],
  history: [],
  keepsakes: [],
  tripsTaken: 0,
  tripsByWorld: {},
  dreamsDreamt: 0,
  storiesSeen: [],
});

export function pickExpeditionData(s: ExpeditionData): ExpeditionData {
  return {
    current: s.current,
    stories: s.stories,
    history: s.history,
    keepsakes: s.keepsakes,
    tripsTaken: s.tripsTaken,
    tripsByWorld: s.tripsByWorld,
    dreamsDreamt: s.dreamsDreamt,
    storiesSeen: s.storiesSeen,
  };
}

/* ------------------------------------------------------- defensive loading */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 200;
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const count = (v: unknown): number => (num(v) && v >= 0 ? Math.floor(v) : 0);
const optNum = (v: unknown): number | null => (num(v) ? v : null);
const optStr = (v: unknown): string | null => (str(v) ? v : null);

function toExpedition(v: unknown): Expedition | null {
  if (!isRecord(v)) return null;
  if (!str(v.id) || (v.kind !== 'trip' && v.kind !== 'dream') || !str(v.world) || !str(v.storyId) || !str(v.dateKey)) return null;
  if (!num(v.packedAt)) return null;
  return {
    id: v.id,
    kind: v.kind,
    world: v.world,
    ...(v.kind === 'trip' && isTripPlaceId(v.place) ? { place: v.place } : {}),
    storyId: v.storyId,
    postcardId: v.kind === 'trip' ? optStr(v.postcardId) : null,
    keepsakeId: v.kind === 'trip' ? optStr(v.keepsakeId) : null,
    tripNumber: v.kind === 'trip' && num(v.tripNumber) ? Math.floor(v.tripNumber) : null,
    dateKey: v.dateKey,
    packedAt: v.packedAt,
    departedAt: optNum(v.departedAt),
    departedDay: optStr(v.departedDay),
    returnedAt: optNum(v.returnedAt),
    toldAt: optNum(v.toldAt),
    ...(v.kind === 'dream' ? { wakeDay: optStr(v.wakeDay) } : {}),
    ...(num(v.readLaterAt) && v.toldAt == null ? { readLaterAt: v.readLaterAt } : {}),
  };
}

function toFind(v: unknown): KeepsakeFind | null {
  if (!isRecord(v) || !str(v.id) || !str(v.expeditionId) || !num(v.at)) return null;
  return { id: v.id, expeditionId: v.expeditionId, world: str(v.world) ? v.world : 'env-meadow', at: v.at, dateKey: str(v.dateKey) ? v.dateKey : '' };
}

const list = <T,>(v: unknown, fn: (x: unknown) => T | null): T[] =>
  Array.isArray(v) ? v.map(fn).filter((x): x is T => x !== null) : [];

/** Whatever is in storage (or a restored backup) → a well-formed record. Unknown fields are dropped. */
export function normalizeExpeditions(raw: unknown): ExpeditionData {
  const base = emptyExpeditions();
  if (!isRecord(raw)) return base;
  const current = toExpedition(raw.current);
  const tripsByWorld: Record<string, number> = {};
  if (isRecord(raw.tripsByWorld)) {
    for (const [k, v] of Object.entries(raw.tripsByWorld)) if (str(k) && count(v) > 0) tripsByWorld[k] = count(v);
  }
  return {
    // A "current" that already came home belongs in the story list, not the slot.
    current: current && current.returnedAt === null ? current : null,
    stories: [...list(raw.stories, toExpedition), ...(current && current.returnedAt !== null && current.toldAt === null ? [current] : [])],
    history: list(raw.history, toExpedition).slice(-HISTORY_LIMIT),
    keepsakes: list(raw.keepsakes, toFind),
    tripsTaken: count(raw.tripsTaken),
    tripsByWorld,
    dreamsDreamt: count(raw.dreamsDreamt),
    storiesSeen: Array.isArray(raw.storiesSeen) ? [...new Set(raw.storiesSeen.filter(str))] : [],
  };
}

/**
 * Saved shape v2 (trips batch): a waiting story may carry `readLaterAt`, and a trip's `postcardId` is null until its
 * Sunbeam fills. A v1 save needs no change: its packed or away trip still carries its postcard and comes home with
 * it, and its waiting stories simply have no "Read later" mark.
 * Saved shape v3 (explore): a trip may carry the island place it explores (`place`). v1 and v2 saves need no change:
 * their trips have no place and keep their world's name; the next bag packs with a place.
 */
export const EXPEDITIONS_VERSION = 3;

export const EXPEDITIONS_PERSIST = simpleSpec(EXPEDITIONS_STORE_KEY, EXPEDITIONS_VERSION, normalizeExpeditions);

export const useExpeditions = create<ExpeditionState>()(
  persist(
    (set, get) => ({
      ...emptyExpeditions(),
      apply: (fn) => {
        const before = pickExpeditionData(get());
        const after = fn(before);
        if (after !== before) set(pickExpeditionData(after));
      },
      reset: () => set(emptyExpeditions()),
    }),
    {
      name: EXPEDITIONS_STORE_KEY,
      version: EXPEDITIONS_VERSION,
      storage: safeJSONStorage(),
      partialize: (s) => pickExpeditionData(s),
      migrate: (persisted, version) => EXPEDITIONS_PERSIST.migrate(persisted, version),
      merge: (persisted, current) => ({ ...current, ...normalizeExpeditions(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useExpeditions);
