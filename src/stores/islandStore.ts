/**
 * Islands — what has grown around the home island (`tc.islands.v1`): the islets that drifted close after Prism and the
 * plants rooted habits became. Each record is also its "celebrated" mark: an islet is written when its reveal card
 * opens, a plant when its "took root" card opens and `bloomedOn` when its "in bloom" card opens, so every ceremony
 * happens once (rules: game/rules/islets.ts, game/rules/rooted.ts).
 *
 * Nothing here is ever taken away: islets stay found, plants stay rooted (also when their habit is archived or deleted;
 * the plant keeps the habit's last title), and nothing expires. Saves made before this store existed simply start
 * empty: Home works out what is waiting from progress and the habit ledger, and shows it once.
 *
 * Loaded lazily (Home's moments, the Garden, the 3D world), never with the first screen. Nothing is read or written in
 * Little Sprouts.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isIsletId, type IsletId } from '@/game/rules/islets';
import { applyCeremonies, PLANT_SPOTS, type Ceremony, type PlantHabit, type PlantSpecies, type RootedPlant } from '@/game/rules/rooted';
import type { DateKey } from '@/utils/time';
import { useHabits } from '@/stores/habitStore';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, id, int, isRecord, list, oneOf, rec, str, type PersistSpec } from '@/stores/shape';

export const ISLANDS_STORE_KEY = 'tc.islands.v1';

export interface IsletRecord {
  id: IsletId;
  /** The day it arrived (the open after its threshold day, when its reveal card showed). */
  day: DateKey;
}

export interface IslandsData {
  /** Islets in the order they arrived (slot 0 first). */
  islets: IsletRecord[];
  /** Plants on the island, in the order they took root. */
  plants: RootedPlant[];
}

export interface IslandsState extends IslandsData {
  /** These islets' reveal card opened today: keep them, in order (idempotent). */
  addIslets: (ids: readonly IsletId[], day: DateKey) => void;
  /** These ceremonies' cards opened: plant the rooted habits, open the blooms (idempotent). */
  celebrate: (ceremonies: readonly Ceremony[], habits: readonly PlantHabit[]) => void;
  /** Keep each plant's last known name in step with its habit (so a rename before a delete is kept). */
  refreshNames: (habits: readonly Pick<PlantHabit, 'id' | 'title'>[]) => void;
  reset: () => void;
}

const defaults = (): IslandsData => ({ islets: [], plants: [] });

const SPECIES: readonly PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];

/** Any saved islands record → a well-formed one: known islets once each, one plant per habit, spots never shared. */
export function normalizeIslands(raw: unknown): IslandsData {
  const s = rec(raw);
  const seenIslets = new Set<string>();
  const islets = list(s.islets, (v) => {
    if (!isRecord(v) || !isIsletId(v.id) || seenIslets.has(v.id)) return null;
    const day = dayKey(v.day);
    if (!day) return null;
    seenIslets.add(v.id);
    return { id: v.id, day };
  });
  const seenHabits = new Set<string>();
  const seenSpots = new Set<number>();
  const plants = list(s.plants, (v) => {
    if (!isRecord(v)) return null;
    const habitId = id(v.habitId);
    if (!habitId || seenHabits.has(habitId)) return null;
    seenHabits.add(habitId);
    let spot = int(v.spot, -1, -1, PLANT_SPOTS - 1);
    if (spot >= 0 && seenSpots.has(spot)) spot = -1; // (a damaged save never stacks two plants on one spot)
    if (spot >= 0) seenSpots.add(spot);
    const rootedOn = dayKey(v.rootedOn) ?? '';
    const plant: RootedPlant = {
      habitId,
      name: str(v.name, '', 200),
      species: oneOf(v.species, SPECIES, 'shrub'),
      spot,
      rootedOn,
      bloomedOn: dayKey(v.bloomedOn),
    };
    return plant;
  });
  return { islets, plants };
}

/** Saved shapes by version. v1 is the first: anything older or damaged is shape-checked into it. */
export function migrateIslands(persisted: unknown, _version: number): IslandsData {
  void _version;
  return normalizeIslands(persisted);
}

export const ISLANDS_PERSIST: PersistSpec<IslandsData> = {
  name: ISLANDS_STORE_KEY,
  version: 1,
  migrate: migrateIslands,
  normalize: normalizeIslands,
};

export const useIslands = create<IslandsState>()(
  persist(
    (set, get) => ({
      ...defaults(),

      addIslets: (ids, day) => {
        const have = new Set(get().islets.map((i) => i.id));
        const fresh = ids.filter((x, i) => !have.has(x) && ids.indexOf(x) === i);
        if (fresh.length) set({ islets: [...get().islets, ...fresh.map((x) => ({ id: x, day }))] });
      },

      celebrate: (ceremonies, habits) => {
        const before = get().plants;
        const after = applyCeremonies(before, ceremonies, habits);
        const changed = after.length !== before.length || after.some((p, i) => p.bloomedOn !== before[i]?.bloomedOn);
        if (changed) set({ plants: after });
      },

      refreshNames: (habits) => {
        const plants = get().plants;
        let changed = false;
        const next = plants.map((p) => {
          const title = habits.find((h) => h.id === p.habitId)?.title?.trim();
          if (!title || title === p.name) return p;
          changed = true;
          return { ...p, name: title.slice(0, 200) };
        });
        if (changed) set({ plants: next });
      },

      reset: () => set(defaults()),
    }),
    {
      name: ISLANDS_PERSIST.name,
      version: ISLANDS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => ISLANDS_PERSIST.migrate(persisted, version) as IslandsState,
      merge: (persisted, current) => ({ ...current, ...normalizeIslands(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useIslands);

// A rename lands on the plant's kept name too, so a habit renamed and then deleted keeps its newest name (and one
// renamed while this module wasn't loaded yet is caught up as it loads).
useHabits.subscribe((s, prev) => {
  if (s.habits !== prev.habits && useIslands.getState().plants.length) useIslands.getState().refreshNames(s.habits);
});
if (useIslands.getState().plants.length) useIslands.getState().refreshNames(useHabits.getState().habits);

/**
 * Moments the 3D world acts on (not saved): while an islet's reveal card is up, Home's camera looks at that islet
 * (`focus`, a slot); after it closes, the companion strolls to the newest islet's look-out spot (WorldCanvas → the
 * wander brain's `walkTo('islet')`).
 */
export const useIslandMoments = create<{ lookout: number; focus: number | null; requestLookout: () => void; setFocus: (slot: number | null) => void }>(
  (set, get) => ({
    lookout: 0,
    focus: null,
    requestLookout: () => set({ lookout: get().lookout + 1 }),
    setFocus: (focus) => {
      if (get().focus !== focus) set({ focus });
    },
  }),
);
