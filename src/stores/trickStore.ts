/**
 * The trick book — ways to play with the companion that someone has found (`tc.tricks.v1`).
 *
 * A plain container: the rules live in `src/game/rules/touch.ts`. Each trick is kept once, with the day it was first
 * found; nothing is ever taken away. It loads with the 3D world, the no-WebGL companion's gestures and the Garden's
 * "Ways to play" card (all lazy), never in the first load. Little Sprouts never reads or writes it.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { discoverTrick, emptyTricks, isTrickId, type FoundTrick, type TrickId, type TricksData } from '@/game/rules/touch';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, isFiniteNumber, list, rec, simpleSpec } from '@/stores/shape';

export const TRICKS_STORE_KEY = 'tc.tricks.v1';

export interface TricksState extends TricksData {
  /** Found for the first time? Recorded with its day (true); already in the book (false). */
  discover: (id: TrickId, day: string, at?: number) => boolean;
  reset: () => void;
}

export function pickTricksData(s: TricksData): TricksData {
  return { found: s.found };
}

/** Whatever is in storage (or a restored backup) → a well-formed book: known tricks only, each once (the first wins). */
export function normalizeTricks(raw: unknown): TricksData {
  const seen = new Set<string>();
  const found = list(rec(raw).found, (v): FoundTrick | null => {
    const f = rec(v);
    const day = dayKey(f.day);
    if (!isTrickId(f.id) || !day || seen.has(f.id)) return null;
    seen.add(f.id);
    return { id: f.id, day, at: isFiniteNumber(f.at) && f.at >= 0 ? f.at : 0 };
  });
  return { found };
}

export const TRICKS_PERSIST = simpleSpec(TRICKS_STORE_KEY, 1, normalizeTricks);

export const useTricks = create<TricksState>()(
  persist(
    (set, get) => ({
      ...emptyTricks(),
      discover: (id, day, at = Date.now()) => {
        const before = pickTricksData(get());
        const key = dayKey(day);
        if (!key) return false;
        const after = discoverTrick(before, id, key, at);
        if (after === before) return false;
        set(after);
        return true;
      },
      reset: () => set(emptyTricks()),
    }),
    {
      name: TRICKS_PERSIST.name,
      version: TRICKS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => pickTricksData(s),
      migrate: (persisted, version) => TRICKS_PERSIST.migrate(persisted, version) as TricksState,
      merge: (persisted, current) => ({ ...current, ...normalizeTricks(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useTricks);
