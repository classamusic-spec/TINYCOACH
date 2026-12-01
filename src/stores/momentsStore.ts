/**
 * Once-ever moments (`tc.moments.v1`): which collections have had their "complete" moment and which anniversaries
 * have been celebrated (rules: src/game/rules/moments.ts; cards: features/home/moments). Each list only grows, so a
 * moment never shows twice; a damaged or missing record only means a moment may show (once) again.
 *
 * On-device only, no content: collection keys and day counts.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { COLLECTION_KEYS, ANNIVERSARIES, type CollectionKey } from '@/game/rules/moments';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { list, rec, simpleSpec } from '@/stores/shape';

export const MOMENTS_STORE_KEY = 'tc.moments.v1';

export interface MomentsData {
  /** Collections whose completion was celebrated: a postcard set, the whole album or the keepsake shelf. */
  celebrated: CollectionKey[];
  /** Days-together anniversaries already celebrated (or passed while a later one showed). */
  anniversaries: number[];
}

export interface MomentsState extends MomentsData {
  markCelebrated: (keys: readonly CollectionKey[]) => void;
  /** Celebrate `days` (and quietly every earlier anniversary, so they never stack). */
  markAnniversary: (days: number) => void;
  reset: () => void;
}

/** Any saved record → a well-formed one (known keys only, no repeats). */
export function normalizeMoments(raw: unknown): MomentsData {
  const s = rec(raw);
  return {
    celebrated: [...new Set(list(s.celebrated, (k) => (COLLECTION_KEYS.includes(k as CollectionKey) ? (k as CollectionKey) : null)))],
    anniversaries: [...new Set(list(s.anniversaries, (n) => (ANNIVERSARIES.includes(n as number) ? (n as number) : null)))].sort((a, b) => a - b),
  };
}

export const MOMENTS_PERSIST = simpleSpec(MOMENTS_STORE_KEY, 1, normalizeMoments);

export const useMoments = create<MomentsState>()(
  persist(
    (set, get) => ({
      celebrated: [],
      anniversaries: [],
      markCelebrated: (keys) => {
        const fresh = [...new Set(keys)].filter((k) => !get().celebrated.includes(k));
        if (fresh.length) set({ celebrated: [...get().celebrated, ...fresh] });
      },
      markAnniversary: (days) => {
        const seen = new Set([...get().anniversaries, ...ANNIVERSARIES.filter((a) => a <= days)]);
        if (seen.size !== get().anniversaries.length) set({ anniversaries: [...seen].sort((a, b) => a - b) });
      },
      reset: () => set({ celebrated: [], anniversaries: [] }),
    }),
    {
      name: MOMENTS_PERSIST.name,
      version: MOMENTS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => ({ celebrated: s.celebrated, anniversaries: s.anniversaries }),
      migrate: (persisted, version) => MOMENTS_PERSIST.migrate(persisted, version) as MomentsState,
      merge: (persisted, current) => ({ ...current, ...normalizeMoments(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMoments);
