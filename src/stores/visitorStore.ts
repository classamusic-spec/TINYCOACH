/**
 * Garden visitors' first visits (Visitor book). Only the day each visitor first came to the island is
 * kept — on-device, no habit or mood content. Visits themselves are recomputed from the user's own data
 * by `src/game/rules/visitors.ts`.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { VisitorId } from '@/game/rules/visitors';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';

export interface VisitorState {
  /** First day each visitor came by (never overwritten). */
  firstVisits: Partial<Record<VisitorId, DateKey>>;
  /** Note today's visitors; only the first visit of each is kept. Returns the newcomers. */
  recordVisits: (ids: readonly VisitorId[], day: DateKey) => VisitorId[];
  reset: () => void;
}

export const useVisitors = create<VisitorState>()(
  persist(
    (set, get) => ({
      firstVisits: {},
      recordVisits: (ids, day) => {
        const known = get().firstVisits;
        const fresh = ids.filter((id) => !known[id]);
        if (fresh.length) set({ firstVisits: { ...known, ...Object.fromEntries(fresh.map((id) => [id, day])) } });
        return fresh;
      },
      reset: () => set({ firstVisits: {} }),
    }),
    { name: 'tc.visitors.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useVisitors);
