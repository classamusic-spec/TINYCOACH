/**
 * The Supporter pack on this device (`tc.supporter.v1`; b11, rules/supporter.ts): whether it is unlocked, and whether
 * this device has already kept the worlds of the forms it reached before the lock (`kept`, run once). On-device only.
 * The purchase itself comes with the App Store unlock (its own batch): until then nothing sets `unlocked` but QA.
 *
 * `useHasSupporter()` is what screens and the world read: true for everyone while the lock is off (`SUPPORTER_GATE`).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { hasSupporter, SUPPORTER_GATE } from '@/game/rules/supporter';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, rec, simpleSpec, time } from '@/stores/shape';

export const SUPPORTER_STORE_KEY = 'tc.supporter.v1';

export interface SupporterData {
  unlocked: boolean;
  /** When it was unlocked (ISO), or '' (never). */
  unlockedAt: string;
  /** This device has kept the worlds of the forms it reached before the lock (rules/supporter.ts `realmsToKeep`). */
  kept: boolean;
}

export interface SupporterState extends SupporterData {
  /** QA only (dev hook): the lock on or off for this session, or null to follow `SUPPORTER_GATE`. Never saved. */
  gateQa: boolean | null;
  /** Set by the purchase (the unlock batch) or QA; a restore of purchases sets it again. */
  setUnlocked: (on: boolean, now?: Date) => void;
  markKept: () => void;
  reset: () => void;
}

export const emptySupporter = (): SupporterData => ({ unlocked: false, unlockedAt: '', kept: false });

export function normalizeSupporter(raw: unknown): SupporterData {
  const s = rec(raw);
  const unlocked = bool(s.unlocked, false);
  return { unlocked, unlockedAt: unlocked ? time(s.unlockedAt, '') : '', kept: bool(s.kept, false) };
}

export const SUPPORTER_PERSIST = simpleSpec<SupporterData>(SUPPORTER_STORE_KEY, 1, normalizeSupporter);

export const useSupporter = create<SupporterState>()(
  persist(
    (set) => ({
      ...emptySupporter(),
      gateQa: null,
      setUnlocked: (on, now = new Date()) => set({ unlocked: on, unlockedAt: on ? now.toISOString() : '' }),
      markKept: () => set({ kept: true }),
      reset: () => set({ ...emptySupporter(), gateQa: null }),
    }),
    {
      name: SUPPORTER_PERSIST.name,
      version: SUPPORTER_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s): SupporterData => ({ unlocked: s.unlocked, unlockedAt: s.unlockedAt, kept: s.kept }),
      migrate: (persisted, version) => SUPPORTER_PERSIST.migrate(persisted, version) as SupporterState,
      merge: (persisted, current) => ({ ...current, ...normalizeSupporter(persisted) }),
    },
  ),
);

/** Is the lock on now (QA's session override, or `SUPPORTER_GATE`)? */
export const gateOn = (s: Pick<SupporterState, 'gateQa'>): boolean => s.gateQa ?? SUPPORTER_GATE;

/** Does this person have the pack's extras now (everyone, while the lock is off)? */
export const selectHasSupporter = (s: SupporterState): boolean => hasSupporter({ unlocked: s.unlocked, gate: gateOn(s) });

export function useHasSupporter(): boolean {
  return useSupporter(selectHasSupporter);
}

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useSupporter);

// QA (dev builds only): turn the lock on for this session, or pretend the pack was bought.
if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as unknown as { __TC_SUPPORTER__: unknown }).__TC_SUPPORTER__ = {
    gate: (on: boolean | null) => useSupporter.setState({ gateQa: on }),
    unlock: (on: boolean) => useSupporter.getState().setUnlocked(on),
    state: () => {
      const s = useSupporter.getState();
      return { unlocked: s.unlocked, kept: s.kept, gate: gateOn(s), has: selectHasSupporter(s) };
    },
  };
}
