/**
 * Garden visitors' first visits (Visitor book). Only the day each visitor first came to the island is
 * kept — on-device, no habit or mood content. Visits themselves are recomputed from the user's own data
 * by `src/game/rules/visitors.ts`.
 *
 * `greeted` (v2): visitors whose first arrival had its hello on Home (a line from the companion and a toast with a
 * pointer to the Visitor book). A first visit that isn't greeted yet is waiting for a calm moment (features/home/
 * moments/VisitorArrivals.tsx); later visits stay quiet.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { VISITOR_IDS, type VisitorId } from '@/game/rules/visitors';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, dict, list, rec, type PersistSpec } from '@/stores/shape';

export interface VisitorData {
  /** First day each visitor came by (never overwritten). */
  firstVisits: Partial<Record<VisitorId, DateKey>>;
  /** Visitors whose first arrival has been greeted (or passed quietly). Only ever grows. */
  greeted: VisitorId[];
}

export interface VisitorState extends VisitorData {
  /** Note today's visitors; only the first visit of each is kept. Returns the newcomers. */
  recordVisits: (ids: readonly VisitorId[], day: DateKey) => VisitorId[];
  /** This visitor's first arrival had its moment (or was let go quietly). */
  markGreeted: (id: VisitorId) => void;
  reset: () => void;
}

const isVisitor = (v: unknown): v is VisitorId => VISITOR_IDS.includes(v as VisitorId);

/** Any saved Visitor book → a well-formed one (known visitors, real days). */
export function normalizeVisitors(raw: unknown): VisitorData {
  const s = rec(raw);
  return {
    firstVisits: dict(s.firstVisits, (v, key) => (isVisitor(key) ? dayKey(v) : null)) as Partial<Record<VisitorId, DateKey>>,
    greeted: [...new Set(list(s.greeted, (v) => (isVisitor(v) ? v : null)))],
  };
}

/**
 * v1 → v2 (2026-12-01): first arrivals get a hello now. Every visitor a v1 save had already met arrived before
 * that existed, so it counts as greeted: nobody is welcomed twice.
 */
export function migrateVisitors(raw: unknown, version: number): VisitorData {
  const v = normalizeVisitors(raw);
  return version < 2 ? { ...v, greeted: (Object.keys(v.firstVisits) as VisitorId[]).filter(isVisitor) } : v;
}

export const VISITORS_PERSIST: PersistSpec<VisitorData> = { name: 'tc.visitors.v1', version: 2, migrate: migrateVisitors, normalize: normalizeVisitors };

export const useVisitors = create<VisitorState>()(
  persist(
    (set, get) => ({
      firstVisits: {},
      greeted: [],
      recordVisits: (ids, day) => {
        const known = get().firstVisits;
        const fresh = ids.filter((id) => !known[id]);
        if (fresh.length) set({ firstVisits: { ...known, ...Object.fromEntries(fresh.map((id) => [id, day])) } });
        return fresh;
      },
      markGreeted: (id) => {
        if (!get().greeted.includes(id)) set({ greeted: [...get().greeted, id] });
      },
      reset: () => set({ firstVisits: {}, greeted: [] }),
    }),
    {
      name: VISITORS_PERSIST.name,
      version: VISITORS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => ({ firstVisits: s.firstVisits, greeted: s.greeted }),
      migrate: (persisted, version) => VISITORS_PERSIST.migrate(persisted, version) as VisitorState,
      merge: (persisted, current) => ({ ...current, ...normalizeVisitors(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useVisitors);
