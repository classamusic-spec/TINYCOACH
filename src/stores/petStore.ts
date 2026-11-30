import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { applyCare, decayedJoy, JOY_FLOOR, type CareAction } from '@/game/rules/care';
import { syncAcrossTabs } from '@/stores/crossTab';

export interface PetState {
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
  care: (action: CareAction, now?: number) => { rewarded: boolean; joy: number };
  currentJoy: (now?: number) => number;
  setAsleep: (asleep: boolean) => void;
  grant: (itemId: string) => void;
  equipHat: (itemId: string | null) => void;
  setEnvironment: (envId: string) => void;
  toggleDecor: (itemId: string) => void;
  reset: () => void;
}

const defaults = () => ({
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
    { name: 'tc.pet.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(usePet);
