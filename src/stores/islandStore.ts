/**
 * Islands — what grows around and on the home island (`tc.islands.v1`): the islets that drifted close (by days showed up), the
 * plants rooted habits became, and (plants, v2) every other habit's young plant with the spot it was given. Each
 * islet and rooted record is also its "celebrated" mark: an islet is written when its reveal card opens, a rooted plant
 * when its "took root" card opens and `bloomedOn` when its "in bloom" card opens, so every ceremony happens once
 * (rules: game/rules/islets.ts, game/rules/rooted.ts).
 *
 * Nothing here is ever taken away: islets stay found, rooted plants stay where they stand (also when their habit is
 * archived or deleted; the plant keeps the habit's last title), a young plant keeps its spot, and nothing expires.
 * Where plants stand is worked out by one pure step (`placePlants`), run as this store loads, whenever the habit list
 * changes and after a ceremony, so a new habit has its plant (and a spot, if one is free) the moment it exists.
 *
 * Saved shapes: v1 (D-095) had islets and rooted plants; v2 adds `young` (its migration starts it empty and the first
 * reconcile plants every habit in list order around the rooted plants, which keep their spots).
 *
 * Loaded lazily (Home's moments, the journal, the habit page, the 3D world), never with the first screen.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { isIsletId, type IsletId } from '@/game/rules/islets';
import {
  applyCeremonies,
  daysDoneByHabit,
  placePlants,
  PLANT_SPOTS,
  type Ceremony,
  type PlantHabit,
  type PlantSpecies,
  type RootedPlant,
  type YoungPlant,
} from '@/game/rules/rooted';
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
  /** Rooted plants, in the order they took root. */
  plants: RootedPlant[];
  /** plants (v2): every other habit's plant (seedling, leafy, bud), in planting order, with its spot. */
  young: YoungPlant[];
}

export interface IslandsState extends IslandsData {
  /** These islets' reveal card opened today: keep them, in order (idempotent). */
  addIslets: (ids: readonly IsletId[], day: DateKey) => void;
  /** These ceremonies' cards opened: plant the rooted habits, open the blooms (idempotent). */
  celebrate: (ceremonies: readonly Ceremony[], habits: readonly PlantHabit[]) => void;
  /** Keep each plant's last known name in step with its habit (so a rename before a delete is kept). */
  refreshNames: (habits: readonly Pick<PlantHabit, 'id' | 'title'>[]) => void;
  /** plants: where every plant stands for this habit list (a new habit's plant, archive and restore, deletes). */
  placeAll: () => void;
  reset: () => void;
}

const defaults = (): IslandsData => ({ islets: [], plants: [], young: [] });

const SPECIES: readonly PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];

/**
 * Any saved islands record → a well-formed one: known islets once each, one plant per habit (rooted or young, never
 * both), spots never shared.
 */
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
  // (young plants are checked after the rooted ones: a habit that has rooted is never also young)
  const young = list(s.young, (v) => {
    if (!isRecord(v)) return null;
    const habitId = id(v.habitId);
    if (!habitId || seenHabits.has(habitId)) return null;
    seenHabits.add(habitId);
    let spot = int(v.spot, -1, -1, PLANT_SPOTS - 1);
    if (spot >= 0 && seenSpots.has(spot)) spot = -1;
    if (spot >= 0) seenSpots.add(spot);
    const plant: YoungPlant = { habitId, name: str(v.name, '', 200), species: oneOf(v.species, SPECIES, 'shrub'), spot };
    return plant;
  });
  return { islets, plants, young };
}

/** Saved shapes by version: v1 (islets, rooted plants) gains an empty `young` list; damaged ones are shape-checked. */
export function migrateIslands(persisted: unknown, version: number): IslandsData {
  const s = rec(persisted);
  // v1 → v2 (plants): young plants are worked out from the habit list on the first load
  return normalizeIslands(version < 2 ? { ...s, young: [] } : s);
}

export const ISLANDS_PERSIST: PersistSpec<IslandsData> = {
  name: ISLANDS_STORE_KEY,
  version: 2,
  migrate: migrateIslands,
  normalize: normalizeIslands,
};

/** The reconcile step on live data (habits and their done days from the habit store). */
function placed(rooted: readonly RootedPlant[], young: readonly YoungPlant[]) {
  const h = useHabits.getState();
  return placePlants(h.habits, daysDoneByHabit(h.completions), rooted, young);
}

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
        // (a rooting young plant keeps its spot; the reconcile then drops its young record)
        const after = applyCeremonies(before, ceremonies, habits, get().young);
        const changed = after.length !== before.length || after.some((p, i) => p.bloomedOn !== before[i]?.bloomedOn);
        if (!changed) return;
        const next = placed(after, get().young);
        set({ plants: [...next.rooted], young: [...next.young] });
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

      placeAll: () => {
        const s = get();
        const next = placed(s.plants, s.young);
        if (next.rooted !== s.plants || next.young !== s.young) set({ plants: [...next.rooted], young: [...next.young] });
      },

      reset: () => set(defaults()),
    }),
    {
      name: ISLANDS_PERSIST.name,
      version: ISLANDS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => ISLANDS_PERSIST.migrate(persisted, version) as IslandsState,
      merge: (persisted, current) => ({ ...current, ...normalizeIslands(persisted) }),
      // plants: another tab's save (or a restore) is placed against this tab's habit list as it lands
      onRehydrateStorage: () => (state) => {
        if (state) queueMicrotask(() => useIslands.getState().placeAll());
      },
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useIslands);

// A rename lands on the plant's kept name too, so a habit renamed and then deleted keeps its newest name (and one
// renamed while this module wasn't loaded yet is caught up as it loads). plants: every change to the habit list places
// the plants again (a new habit's plant takes a free spot at once; archive, restore and delete), and so does loading.
useHabits.subscribe((s, prev) => {
  if (s.habits === prev.habits) return;
  if (useIslands.getState().plants.length) useIslands.getState().refreshNames(s.habits);
  useIslands.getState().placeAll();
});
if (useIslands.getState().plants.length) useIslands.getState().refreshNames(useHabits.getState().habits);
useIslands.getState().placeAll();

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
