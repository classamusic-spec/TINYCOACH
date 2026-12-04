/**
 * Once-ever moments (`tc.moments.v1`): which collections have had their "complete" moment, which anniversaries
 * have been celebrated and whether day one's plan for tomorrow was said (rules: src/game/rules/moments.ts; cards: features/home/moments). Each list only grows, so a
 * moment never shows twice; a damaged or missing record only means a moment may show (once) again.
 * (b7 morning) …and the day the morning reveal last showed (or was set aside on a return day), so it comes once a day.
 *
 * On-device only, no content: collection keys, day counts and a day.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { COLLECTION_KEYS, ANNIVERSARIES, type CollectionKey } from '@/game/rules/moments';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, list, rec, simpleSpec } from '@/stores/shape';

export const MOMENTS_STORE_KEY = 'tc.moments.v1';

export interface MomentsData {
  /** Collections whose completion was celebrated: a postcard set, the whole album or the keepsake shelf. */
  celebrated: CollectionKey[];
  /** Days-together anniversaries already celebrated (or passed while a later one showed). */
  anniversaries: number[];
  /** Day one's plan for tomorrow was said (features/home/moments/tomorrow.ts): once ever. */
  tomorrowSaid: boolean;
  /** (b7 morning) The day the morning reveal last showed, or was set aside (a return day), or null. */
  morningOn: string | null;
}

export interface MomentsState extends MomentsData {
  markCelebrated: (keys: readonly CollectionKey[]) => void;
  /** Celebrate `days` (and quietly every earlier anniversary, so they never stack). */
  markAnniversary: (days: number) => void;
  markTomorrowSaid: () => void;
  /** (b7 morning) The morning reveal showed today, or was set aside (once a day). */
  markMorning: (day: string) => void;
  reset: () => void;
}

/** Any saved record → a well-formed one (known keys only, no repeats). */
export function normalizeMoments(raw: unknown): MomentsData {
  const s = rec(raw);
  return {
    celebrated: [...new Set(list(s.celebrated, (k) => (COLLECTION_KEYS.includes(k as CollectionKey) ? (k as CollectionKey) : null)))],
    anniversaries: [...new Set(list(s.anniversaries, (n) => (ANNIVERSARIES.includes(n as number) ? (n as number) : null)))].sort((a, b) => a - b),
    tomorrowSaid: s.tomorrowSaid === true,
    // (b7 morning) saves from before have none: the reveal simply comes on the next first open of a day
    morningOn: dayKey(s.morningOn),
  };
}

export const MOMENTS_PERSIST = simpleSpec(MOMENTS_STORE_KEY, 1, normalizeMoments);

export const useMoments = create<MomentsState>()(
  persist(
    (set, get) => ({
      celebrated: [],
      anniversaries: [],
      tomorrowSaid: false,
      morningOn: null,
      markCelebrated: (keys) => {
        const fresh = [...new Set(keys)].filter((k) => !get().celebrated.includes(k));
        if (fresh.length) set({ celebrated: [...get().celebrated, ...fresh] });
      },
      markAnniversary: (days) => {
        const seen = new Set([...get().anniversaries, ...ANNIVERSARIES.filter((a) => a <= days)]);
        if (seen.size !== get().anniversaries.length) set({ anniversaries: [...seen].sort((a, b) => a - b) });
      },
      markTomorrowSaid: () => {
        if (!get().tomorrowSaid) set({ tomorrowSaid: true });
      },
      markMorning: (day) => {
        if (get().morningOn !== day) set({ morningOn: day });
      },
      reset: () => set({ celebrated: [], anniversaries: [], tomorrowSaid: false, morningOn: null }),
    }),
    {
      name: MOMENTS_PERSIST.name,
      version: MOMENTS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => ({ celebrated: s.celebrated, anniversaries: s.anniversaries, tomorrowSaid: s.tomorrowSaid, morningOn: s.morningOn }),
      migrate: (persisted, version) => MOMENTS_PERSIST.migrate(persisted, version) as MomentsState,
      merge: (persisted, current) => ({ ...current, ...normalizeMoments(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMoments);
