/**
 * Garden visitors' first visits (Visitor book). Only the day each visitor first came to the island is
 * kept — on-device, no habit or mood content. Visits themselves are recomputed from the user's own data
 * by `src/game/rules/visitors.ts`.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VISITOR_IDS, type VisitorId } from '@/game/rules/visitors';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, dict, rec, simpleSpec } from '@/stores/shape';

export interface VisitorState {
  /** First day each visitor came by (never overwritten). */
  firstVisits: Partial<Record<VisitorId, DateKey>>;
  /** Note today's visitors; only the first visit of each is kept. Returns the newcomers. */
  recordVisits: (ids: readonly VisitorId[], day: DateKey) => VisitorId[];
  reset: () => void;
}

/** Any saved Visitor book → a well-formed one (known visitors, real days). */
export function normalizeVisitors(raw: unknown): Pick<VisitorState, 'firstVisits'> {
  return {
    firstVisits: dict(rec(raw).firstVisits, (v, key) => (VISITOR_IDS.includes(key as VisitorId) ? dayKey(v) : null)) as Partial<Record<VisitorId, DateKey>>,
  };
}

export const VISITORS_PERSIST = simpleSpec('tc.visitors.v1', 1, normalizeVisitors);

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
    {
      name: VISITORS_PERSIST.name,
      version: VISITORS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => VISITORS_PERSIST.migrate(persisted, version) as VisitorState,
      merge: (persisted, current) => ({ ...current, ...normalizeVisitors(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useVisitors);
