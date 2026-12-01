/**
 * Daily finds — the Curiosity cabinet's shelves (`tc.finds.v1`).
 *
 * A plain container: the rules live in `src/game/rules/finds.ts` and `src/game/services/finds.ts` hands `apply`
 * pure transitions. Nothing here ever expires or is taken away. It loads with the find card and the cabinet (both
 * lazy), never in the first load; Little Sprouts never reads or writes it.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyFinds, isFindId, type FindId, type FindsData, type FoundItem } from '@/game/rules/finds';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, int, isFiniteNumber, list, optNum, rec, simpleSpec } from '@/stores/shape';

export const FINDS_STORE_KEY = 'tc.finds.v1';

export interface FindsState extends FindsData {
  /** Apply a pure transition; returning the same object means "nothing changed". */
  apply: (fn: (data: FindsData) => FindsData) => void;
  reset: () => void;
}

export function pickFindsData(s: FindsData): FindsData {
  return { found: s.found, unseen: s.unseen, since: s.since, baseTrips: s.baseTrips, completeShownOn: s.completeShownOn };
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
  };
}

export const FINDS_PERSIST = simpleSpec(FINDS_STORE_KEY, 1, normalizeFinds);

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
