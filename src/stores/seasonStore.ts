/**
 * Seasons on the island (`tc.seasons.v1`): the "Seasons on the island" setting, which season arrivals and dated
 * moments Mallow has already mentioned (so each is said once), and the year trees by the cottage. On-device only;
 * no habit or mood content. Everything here only grows: a line said is remembered, a tree planted stays.
 *
 * Saves from before seasons (5ce3fec) have no key: they load the defaults (seasons on, nothing said, no trees).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { YearTree } from '@/game/rules/calendarMoments';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, int, isFiniteNumber, list, rec, simpleSpec, strList } from '@/stores/shape';

export const SEASONS_STORE_KEY = 'tc.seasons.v1';

/** How much history is kept (old entries can never come up again, so trimming them changes nothing). */
const KEEP_ARRIVALS = 16;
const KEEP_SOLSTICES = 8;
const KEEP_MOONS = 24;
const KEEP_TREES = 60;

export interface SeasonsData {
  /** Seasons on the island (Settings → 3D world). Off: the plain island, no season lines. Default on. */
  island: boolean;
  /** Season-years whose arrival was said (or quietly passed, for a garden that began in that season): "2026-winter". */
  arrivals: string[];
  /** Solstices whose lantern line was said: "2026-12". */
  solstices: string[];
  /** Full moons (lunation numbers) whose line was said. */
  fullMoons: number[];
  /** A seed for each year, planted by the cottage. */
  trees: YearTree[];
}

export interface SeasonsState extends SeasonsData {
  setIsland: (on: boolean) => void;
  markArrival: (key: string) => void;
  markSolstice: (key: string) => void;
  markFullMoon: (lunation: number) => void;
  /** Plant this year's seed (once per year; returns false if it was already planted). */
  plantYearTree: (year: number, day: string) => boolean;
  /** Forget everything but the setting (a new garden: the demo, or a fresh start). */
  resetGarden: () => void;
  reset: () => void;
}

export const emptySeasons = (): SeasonsData => ({ island: true, arrivals: [], solstices: [], fullMoons: [], trees: [] });

const pick = (s: SeasonsData): SeasonsData => ({ island: s.island, arrivals: s.arrivals, solstices: s.solstices, fullMoons: s.fullMoons, trees: s.trees });

function toTree(v: unknown): YearTree | null {
  const r = rec(v);
  const planted = dayKey(r.planted);
  const year = int(r.year, NaN, 1970, 9999);
  return planted && Number.isFinite(year) ? { year, planted } : null;
}

/** Any saved seasons data → a well-formed one (one tree per year, sorted; lists trimmed to what can still matter). */
export function normalizeSeasons(raw: unknown): SeasonsData {
  const r = rec(raw);
  const trees = new Map<number, YearTree>();
  for (const t of list(r.trees, toTree)) if (!trees.has(t.year)) trees.set(t.year, t);
  const moons = list(r.fullMoons, (v) => (isFiniteNumber(v) && Number.isInteger(v) ? v : null));
  return {
    island: bool(r.island, true),
    arrivals: strList(r.arrivals, Infinity, 40).slice(-KEEP_ARRIVALS),
    solstices: strList(r.solstices, Infinity, 20).slice(-KEEP_SOLSTICES),
    fullMoons: [...new Set(moons)].slice(-KEEP_MOONS),
    trees: [...trees.values()].sort((a, b) => a.year - b.year).slice(0, KEEP_TREES),
  };
}

export const SEASONS_PERSIST = simpleSpec(SEASONS_STORE_KEY, 1, normalizeSeasons);

const remember = <T>(items: readonly T[], item: T, keep: number): T[] => (items.includes(item) ? [...items] : [...items, item].slice(-keep));

export const useSeasons = create<SeasonsState>()(
  persist(
    (set, get) => ({
      ...emptySeasons(),
      setIsland: (island) => set({ island }),
      markArrival: (key) => {
        if (!get().arrivals.includes(key)) set({ arrivals: remember(get().arrivals, key, KEEP_ARRIVALS) });
      },
      markSolstice: (key) => {
        if (!get().solstices.includes(key)) set({ solstices: remember(get().solstices, key, KEEP_SOLSTICES) });
      },
      markFullMoon: (lunation) => {
        if (!get().fullMoons.includes(lunation)) set({ fullMoons: remember(get().fullMoons, lunation, KEEP_MOONS) });
      },
      plantYearTree: (year, day) => {
        if (get().trees.some((t) => t.year === year)) return false;
        set({ trees: [...get().trees, { year, planted: day }].sort((a, b) => a.year - b.year) });
        return true;
      },
      resetGarden: () => set({ ...emptySeasons(), island: get().island }),
      reset: () => set(emptySeasons()),
    }),
    {
      name: SEASONS_STORE_KEY,
      version: 1,
      storage: safeJSONStorage(),
      partialize: (s) => pick(s),
      migrate: (persisted, version) => SEASONS_PERSIST.migrate(persisted, version),
      merge: (persisted, current) => ({ ...current, ...normalizeSeasons(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSeasons);
