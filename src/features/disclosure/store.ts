/**
 * The disclosure record in memory and on the device (`tc.disclosure.v1`), and the answers every screen asks for
 * (flavor pass, shell). Kept light on purpose — lazily loaded screens import it (through unlocks.ts), so it pulls in
 * nothing but the saved-store helpers every store already uses. The checks that move it forward live in check.ts.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { DISCLOSURE_PERSIST, normalizeDisclosure } from './record';
import { emptyDisclosure, shownIn, type DisclosureData } from './rules';
import type { UnlockKey } from './unlocks';

export const useDisclosure = create<DisclosureData>()(
  persist(() => emptyDisclosure(), {
    name: DISCLOSURE_PERSIST.name,
    version: DISCLOSURE_PERSIST.version,
    storage: safeJSONStorage(),
    migrate: (persisted, version) => DISCLOSURE_PERSIST.migrate(persisted, version),
    merge: (persisted, current) => ({ ...current, ...normalizeDisclosure(persisted) }),
  }),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useDisclosure);

/** Keys other tracks' code asked about (QA: tells an e2e spec that a part's own gate is in place). */
export const asked = new Set<UnlockKey>();

/** Is this part of the app shown yet? Safe to call anywhere (no React). */
export function isUnlocked(key: UnlockKey): boolean {
  asked.add(key);
  return shownIn(useDisclosure.getState(), key);
}

/** React: the same answer, re-rendering when it changes. */
export function useUnlocked(key: UnlockKey): boolean {
  asked.add(key);
  return useDisclosure((s) => shownIn(s, key));
}

/** The shell's own screens (not counted as another track's gate). */
export const shownNow = (key: UnlockKey): boolean => shownIn(useDisclosure.getState(), key);
export const useShown = (key: UnlockKey): boolean => useDisclosure((s) => shownIn(s, key));

/** The record's own fields (no store functions), for writing back. */
export const pickDisclosure = (d: DisclosureData): DisclosureData => ({ all: d.all, origin: d.origin, unlocked: d.unlocked, introduced: d.introduced, moved: d.moved });

/** Tests only. */
export function __resetDisclosure(data: Partial<DisclosureData> = {}): void {
  asked.clear();
  useDisclosure.setState({ ...emptyDisclosure(), ...data });
}
