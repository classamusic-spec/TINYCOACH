/**
 * Progressive disclosure (flavor pass, shell): which parts of the app are shown yet. Day one shows Mallow, care and
 * Today; the rest appears as the person keeps showing up, each part with one quiet introduction (rules.ts).
 *
 * Shared contract 1 — other tracks call `isUnlocked(key)` / `useUnlocked(key)` only (names and signatures are fixed;
 * new keys may be added here).
 *
 * The saved record (`tc.disclosure.v1`) says when each part was first shown and when its introduction was answered.
 * It is checked only when the app opens or comes back into view, when a new day begins (presence `wake`, which
 * lifecycle.ts bumps at start), when onboarding finishes and when the demo loads — never in the middle of something.
 * Test override: `{"state":{"all":true},"version":1}` shows everything, with no introductions.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { usePresence } from '@/game/services/presence';
import { useExpeditions } from '@/stores/expeditionStore';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dateKey, type DateKey } from '@/utils/time';
import {
  DISCLOSURE_PERSIST,
  emptyDisclosure,
  introduce,
  nextDisclosure,
  normalizeDisclosure,
  qaRecord,
  shownIn,
  type DisclosureData,
  type DisclosureHistory,
} from './rules';

export { DISCLOSURE_STORE_KEY } from './rules';

export type UnlockKey =
  /** the Island tab: the journal, the wardrobe and places */
  | 'island'
  /** trips: the day's first step packs Mallow's bag to explore the island */
  | 'trips'
  /** Watch mode's button on Home */
  | 'watch'
  /** the week card (and Week in bloom's strip beside Today) */
  | 'week'
  /** bonus quests on Today */
  | 'quests'
  /** Dewdrops and the wardrobe shop */
  | 'wardrobe';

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
const asked = new Set<UnlockKey>();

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

/** The logical day now (the same as `todayKey()`, without importing the progression service). */
function today(): DateKey {
  const s = useSettings.getState();
  return dateKey(new Date(), effectiveTimeZone(s), s.dayStartHour);
}

/** What this person already did, from the saved stores. */
export function readHistory(): DisclosureHistory {
  const progress = useProgress.getState();
  const trips = useExpeditions.getState();
  const pet = usePet.getState();
  return {
    days: progress.showedUpDays.length,
    trips: trips.current !== null || trips.stories.length > 0 || trips.history.length > 0,
    wardrobe: pet.equippedHat !== null || pet.decor.length > 0 || pet.owned.some((id) => id !== 'env-meadow' && id !== 'decor-lanterns'),
    quests: Object.keys(progress.awards).some((k) => k.startsWith('quest:')),
    week: useMemories.getState().weekCardWeek !== null,
  };
}

const pick = (d: DisclosureData): DisclosureData => ({ all: d.all, origin: d.origin, unlocked: d.unlocked, introduced: d.introduced, moved: d.moved });

/** Look again (the app opened or came back, a new day, onboarding finished, the demo loaded): new parts may show. */
export function checkUnlocks(): void {
  const d = useDisclosure.getState();
  const p = useProfile.getState();
  const next = nextDisclosure(d, { onboarded: p.onboarded, today: today(), showedUpDays: useProgress.getState().showedUpDays, history: readHistory() });
  if (next !== d) useDisclosure.setState(pick(next));
}

/** These parts' introduction was answered (Show me or OK): their note doesn't come back. */
export function markIntroduced(keys: readonly UnlockKey[]): void {
  useDisclosure.setState(pick(introduce(useDisclosure.getState(), keys, today())));
}

/** The "what moved" note was answered. */
export function markMovedSeen(): void {
  if (useDisclosure.getState().moved === 'due') useDisclosure.setState({ moved: 'seen' });
}

/** QA: `all`, `none`, `day:<n>` or `kept` (rules.ts `qaRecord`); changes the saved record. */
export function setDisclosureQa(spec: string): boolean {
  const d = qaRecord(String(spec), today());
  if (!d) return false;
  useDisclosure.setState(d);
  return true;
}

/** Tests only. */
export function __resetDisclosure(data: Partial<DisclosureData> = {}): void {
  asked.clear();
  useDisclosure.setState({ ...emptyDisclosure(), ...data });
}

// The app opened, came back into view or a new day began (lifecycle.ts → presence `wake`).
usePresence.subscribe((s, prev) => {
  if (s.wake !== prev.wake) checkUnlocks();
});
// Onboarding finished, or the demo loaded: look again (only once this device has had its first check).
useProfile.subscribe((s, prev) => {
  if (useDisclosure.getState().origin !== null && (s.onboarded !== prev.onboarded || s.demo !== prev.demo)) checkUnlocks();
});

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__TC_DISCLOSURE__ = {
    /** `all` | `none` | `day:<n>` | `kept` (also accepts `unlock=…`). */
    set: setDisclosureQa,
    state: () => pick(useDisclosure.getState()),
    /** Keys other tracks' code has asked about since start. */
    asked: () => [...asked],
    check: () => checkUnlocks(),
  };
}
