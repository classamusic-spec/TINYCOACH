import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { applyCare, CARE_ACTIONS, decayedJoy, JOY_FLOOR, type CareAction } from '@/game/rules/care';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dict, id, int, num, rec, simpleSpec, strList } from '@/stores/shape';

export interface PetData {
  joy: number;
  joyUpdatedAt: number;
  lastCare: Partial<Record<CareAction, number>>;
  careCount: number;
  asleep: boolean;
  /** Last time the companion was woken (tap, "Wake", care) — it stays up for a while after. */
  wokeAt: number;
  /** Owned + equipped cosmetics (catalog in features/garden/catalog.ts). */
  owned: string[];
  equippedHat: string | null;
  environment: string;
  decor: string[];
}

export interface PetState extends PetData {
  care: (action: CareAction, now?: number) => { rewarded: boolean; joy: number };
  currentJoy: (now?: number) => number;
  setAsleep: (asleep: boolean) => void;
  grant: (itemId: string) => void;
  equipHat: (itemId: string | null) => void;
  setEnvironment: (envId: string) => void;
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
  owned: ['env-meadow', 'decor-lanterns'],
  equippedHat: null as string | null,
  environment: 'env-meadow',
  decor: ['decor-lanterns'],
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
    decor: Array.isArray(s.decor) ? strList(s.decor) : d.decor,
  };
}

export const PET_PERSIST = simpleSpec('tc.pet.v1', 1, normalizePet);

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
      toggleDecor: (itemId) =>
        set((s) => ({ decor: s.decor.includes(itemId) ? s.decor.filter((d) => d !== itemId) : [...s.decor, itemId] })),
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
