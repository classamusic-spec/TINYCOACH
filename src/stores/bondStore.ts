/**
 * Bond with the companion (rules: src/game/rules/bond.ts). Points, per-care counts, the favorite kind of care,
 * milestones reached and tricks unlocked — every one of them only grows. Rehydrating (e.g. after another tab
 * wrote) merges by "larger wins", so reading storage back can never shrink the bond either.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { emptyBond, mergeBond, recordCare, type BondSnapshot, type BondStep } from '@/game/rules/bond';
import type { CareAction } from '@/game/rules/care';
import { syncAcrossTabs } from '@/stores/crossTab';

export const BOND_STORE_KEY = 'tc.bond.v1';

export interface BondState extends BondSnapshot {
  /** One care moment (services/bond.ts calls this from 'care:done'). */
  record: (action: CareAction, rewarded: boolean, now?: number) => BondStep;
  /** Tests / erase-everything only. */
  reset: () => void;
}

export function bondSnapshot(s: BondSnapshot): BondSnapshot {
  return { points: s.points, counts: s.counts, lastAt: s.lastAt, milestones: s.milestones, tricks: s.tricks, favorite: s.favorite };
}

export const useBond = create<BondState>()(
  persist(
    (set, get) => ({
      ...emptyBond(),
      record: (action, rewarded, now = Date.now()) => {
        const step = recordCare(bondSnapshot(get()), action, rewarded, now);
        set(step.next);
        return step;
      },
      reset: () => set(emptyBond()),
    }),
    {
      name: BOND_STORE_KEY,
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => bondSnapshot(s),
      merge: (persisted, current) => ({ ...current, ...mergeBond(bondSnapshot(current), persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useBond);
