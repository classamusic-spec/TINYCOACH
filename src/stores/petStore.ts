import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { applyCare, CARE_ACTIONS, decayedJoy, JOY_FLOOR, type CareAction } from '@/game/rules/care';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dict, id, int, num, oneOf, rec, strList, type PersistSpec } from '@/stores/shape';
import { migrateDecorV1, normalizeDecor, placeDecor, removeDecor, isPlaced } from '@/game/rules/decor';
import { LOOK_CHOICES, type LookChoice } from '@/game/rules/looks';

export interface PetData {
  joy: number;
  joyUpdatedAt: number;
  /** When each kind of care last grew joy (v3: may hold 'feed', a snack from the tray). */
  lastCare: Partial<Record<CareAction, number>>;
  careCount: number;
  asleep: boolean;
  /** Last time the companion was woken (tap, "Wake", care) — it stays up for a while after. */
  wokeAt: number;
  /** Owned + equipped cosmetics (catalog in features/garden/catalog.ts). */
  owned: string[];
  equippedHat: string | null;
  environment: string;
  /** Island decor on the island, at most one piece per slot (game/rules/decor.ts; v2 — v1 held 'decor-lanterns'). */
  decor: string[];
  /** (v4, b11) The form's look: classic, follow the seasons, or one season (game/rules/looks.ts; a Supporter pack extra). */
  look: LookChoice;
  /** (v4, b11) Also glow softly at night (game/rules/looks.ts). */
  nightLook: boolean;
  /** (v4, b11) The room style inside Mallow's house ('room-classic' is the free default; the others are pack items). */
  room: string;
}

export interface PetState extends PetData {
  care: (action: CareAction, now?: number) => { rewarded: boolean; joy: number };
  currentJoy: (now?: number) => number;
  setAsleep: (asleep: boolean) => void;
  grant: (itemId: string) => void;
  equipHat: (itemId: string | null) => void;
  setEnvironment: (envId: string) => void;
  /** Put an island piece in its slot (whatever was there goes back on the shelf); a slot's default clears it. */
  placeDecor: (itemId: string) => void;
  setLook: (look: LookChoice) => void;
  setNightLook: (on: boolean) => void;
  setRoom: (roomId: string) => void;
  /** Take an island piece off (its slot shows its free default, or plain lawn). */
  removeDecor: (itemId: string) => void;
  /** Place it, or take it off if it is already on the island. */
  toggleDecor: (itemId: string) => void;
  reset: () => void;
}

const defaults = (): PetData => ({
  joy: 3,
  joyUpdatedAt: Date.now(),
  lastCare: {} as Partial<Record<CareAction, number>>,
  careCount: 0,
  asleep: false,
  wokeAt: 0,
  owned: ['env-meadow'],
  equippedHat: null as string | null,
  environment: 'env-meadow',
  decor: [] as string[],
  look: 'classic' as LookChoice,
  nightLook: false,
  room: 'room-classic',
});

/** Any saved companion care state → a well-formed one (data audit 2026-11-30: `owned: null` crashed Garden). */
export function normalizePet(raw: unknown): PetData {
  const d = defaults();
  const s = rec(raw);
  return {
    joy: num(s.joy, d.joy, 0, 5),
    joyUpdatedAt: num(s.joyUpdatedAt, d.joyUpdatedAt, 0),
    lastCare: dict(s.lastCare, (v, key) => (CARE_ACTIONS.includes(key as CareAction) && typeof v === 'number' && Number.isFinite(v) ? v : null)),
    careCount: int(s.careCount, 0, 0),
    asleep: bool(s.asleep, d.asleep),
    wokeAt: num(s.wokeAt, 0, 0),
    owned: Array.isArray(s.owned) ? strList(s.owned) : d.owned,
    equippedHat: id(s.equippedHat),
    environment: id(s.environment) ?? d.environment,
    decor: normalizeDecor(s.decor),
    look: oneOf(s.look, LOOK_CHOICES, d.look),
    nightLook: bool(s.nightLook, d.nightLook),
    room: id(s.room) ?? d.room,
  };
}

/**
 * v2 (island decor): `decor` lists the pieces placed on the island. v1 saves held 'decor-lanterns' there (the
 * lanterns that were always on), which is now the lantern slot's free default, so it leaves the list; `owned` is
 * kept as it was.
 * v3 (care: feed): `lastCare` may hold 'feed', the last snack that grew joy. Older saves have simply never had a
 * snack, so nothing moves; the version tells an older build (another tab, a restored backup) that this save holds a
 * kind of care it doesn't know.
 * v4 (b11, the Supporter pack's extras): `look`, `nightLook` and `room`. Older saves have none: classic, no night
 * look, the classic room — exactly how they looked before.
 */
export function migratePet(state: unknown, version: number): PetData {
  let s = normalizePet(state);
  if (version < 2) s = { ...s, decor: migrateDecorV1(rec(state).decor) };
  // v2 → v3: no field changes; an absent `lastCare.feed` means "never fed", which is right for every older save.
  // v3 → v4: the new fields' defaults (normalizePet) are the old look.
  return s;
}

export const PET_PERSIST: PersistSpec<PetData> = {
  name: 'tc.pet.v1',
  version: 4,
  normalize: normalizePet,
  migrate: migratePet,
};

export const usePet = create<PetState>()(
  persist(
    (set, get) => ({
      ...defaults(),
      care: (action, now = Date.now()) => {
        const s = get();
        const result = applyCare(s.joy, s.joyUpdatedAt, s.lastCare[action], action, now);
        set({
          joy: result.joy,
          joyUpdatedAt: now,
          lastCare: result.rewarded ? { ...s.lastCare, [action]: now } : s.lastCare,
          careCount: s.careCount + 1,
          asleep: action === 'tuck' ? true : s.asleep,
        });
        return result;
      },
      currentJoy: (now = Date.now()) => {
        const s = get();
        return Math.max(JOY_FLOOR, decayedJoy(s.joy, s.joyUpdatedAt, now));
      },
      setAsleep: (asleep) => set(asleep ? { asleep } : { asleep, wokeAt: Date.now() }),
      grant: (itemId) => set((s) => (s.owned.includes(itemId) ? s : { owned: [...s.owned, itemId] })),
      equipHat: (itemId) => set({ equippedHat: itemId }),
      setEnvironment: (envId) => set({ environment: envId }),
      setLook: (look) => set({ look }),
      setNightLook: (on) => set({ nightLook: on }),
      setRoom: (roomId) => set({ room: roomId }),
      placeDecor: (itemId) => set((s) => ({ decor: placeDecor(s.decor, itemId) })),
      removeDecor: (itemId) => set((s) => ({ decor: removeDecor(s.decor, itemId) })),
      toggleDecor: (itemId) => set((s) => ({ decor: isPlaced(s.decor, itemId) ? removeDecor(s.decor, itemId) : placeDecor(s.decor, itemId) })),
      reset: () => set(defaults()),
    }),
    {
      name: PET_PERSIST.name,
      version: PET_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => PET_PERSIST.migrate(persisted, version) as PetState,
      merge: (persisted, current) => ({ ...current, ...normalizePet(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(usePet);
