/**
 * Daily finds — every find so far (`tc.finds.v1`, saved shape v2).
 *
 * A plain container: the rules live in `src/game/rules/finds.ts` and `src/game/services/finds.ts` hands `apply`
 * pure transitions. Nothing here ever expires or is taken away. It loads with the find card, the Finds page and the
 * 3D world (all lazy), never in the first load; Little Sprouts never reads or writes it.
 *
 * Explore (flavor pass): where a find sits on the island is derived from the find itself (rules/finds.ts
 * `FIND_AREA`, world/findSpots.ts), so placing is idempotent across tabs and sessions by construction. Shape v2 adds
 * `islandNote`: a v1 save that already had finds gets Mallow's one quiet line about putting them on the island.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyFinds, isFindId, type FindId, type FindsData, type FoundItem } from '@/game/rules/finds';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, int, isFiniteNumber, list, optNum, rec, type PersistSpec } from '@/stores/shape';

export const FINDS_STORE_KEY = 'tc.finds.v1';

export interface FindsState extends FindsData {
  /** Apply a pure transition; returning the same object means "nothing changed". */
  apply: (fn: (data: FindsData) => FindsData) => void;
  reset: () => void;
}

export function pickFindsData(s: FindsData): FindsData {
  return { found: s.found, unseen: s.unseen, since: s.since, baseTrips: s.baseTrips, completeShownOn: s.completeShownOn, islandNote: s.islandNote };
}

/**
 * Whatever is in storage (or a restored backup) → a well-formed cabinet: known finds only, each find and each trip
 * at most once (the first arrival wins), `unseen` only for finds on the shelves. Unknown fields are dropped.
 */
export function normalizeFinds(raw: unknown): FindsData {
  const r = rec(raw);
  const finds = new Set<string>();
  const trips = new Set<string>();
  const found = list(r.found, (v): FoundItem | null => {
    const f = rec(v);
    const expeditionId = id(f.expeditionId);
    if (!isFindId(f.id) || !expeditionId || !isFiniteNumber(f.at) || finds.has(f.id) || trips.has(expeditionId)) return null;
    finds.add(f.id);
    trips.add(expeditionId);
    return { id: f.id, expeditionId, at: f.at, dateKey: dayKey(f.dateKey) ?? '' };
  });
  const unseen = [...new Set(list(r.unseen, (v): FindId | null => (isFindId(v) && finds.has(v) ? v : null)))];
  return {
    found,
    unseen,
    since: optNum(r.since),
    baseTrips: int(r.baseTrips, 0, 0),
    completeShownOn: dayKey(r.completeShownOn),
    islandNote: r.islandNote === 'due' ? 'due' : null,
  };
}

/** Saved shape v2 (explore): finds stand on the island. */
export const FINDS_VERSION = 2;

/**
 * v1 → v2: nothing is lost or moved; every find already found stands at its spot on the island from now on, and a
 * save that had any the person had already seen in the cabinet gets Mallow's one quiet line about it
 * (`islandNote: 'due'`). Finds still waiting for their card don't count: that card says where each one went
 * (lead, at merge: otherwise the line followed a brand-new find's card as one more waiting moment).
 */
export function migrateFinds(state: unknown, version: number): FindsData {
  const d = normalizeFinds(state);
  const seen = d.found.some((f) => !d.unseen.includes(f.id));
  return version < 2 ? { ...d, islandNote: seen ? 'due' : null } : d;
}

export const FINDS_PERSIST: PersistSpec<FindsData> = { name: FINDS_STORE_KEY, version: FINDS_VERSION, normalize: normalizeFinds, migrate: migrateFinds };

export const useFinds = create<FindsState>()(
  persist(
    (set, get) => ({
      ...emptyFinds(),
      apply: (fn) => {
        const before = pickFindsData(get());
        const after = fn(before);
        if (after !== before) set(pickFindsData(after));
      },
      reset: () => set(emptyFinds()),
    }),
    {
      name: FINDS_PERSIST.name,
      version: FINDS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => pickFindsData(s),
      migrate: (persisted, version) => FINDS_PERSIST.migrate(persisted, version) as FindsState,
      merge: (persisted, current) => ({ ...current, ...normalizeFinds(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useFinds);
