/**
 * When new parts may appear (flavor pass, shell): the app opened or came back into view, or a new day began (lifecycle.ts
 * bumps presence `wake`, at start too), onboarding finished, or the demo loaded. Never in the middle of something:
 * today's number of days showed up can't change during the day (rules.ts).
 *
 * Imported once, for its effects, by Home (features/home/HomeScreen.tsx), which loads with the app on every route and
 * which no lazy screen imports: this reads the saved stores, so lazily loaded screens never reach it (they ask
 * unlocks.ts), and the shared stores stay in the chunks they were in.
 *
 * QA (`window.__TC_DISCLOSURE__`, production builds too): `set('all' | 'none' | 'day:<n>' | 'kept')` (a promise; it
 * changes the saved record), `state()`, `asked()` (keys other tracks' code asked about), `check()`.
 */
import { usePresence } from '@/game/services/presence';
import { useExpeditions } from '@/stores/expeditionStore';
import { useMemories } from '@/stores/memoryStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { dateKey, type DateKey } from '@/utils/time';
import { nextDisclosure, type DisclosureHistory } from './rules';
import { asked, pickDisclosure, useDisclosure } from './store';

/** The logical day now (the same as `todayKey()`, without importing the progression service). */
export function disclosureToday(): DateKey {
  const s = useSettings.getState();
  return dateKey(new Date(), effectiveTimeZone(s), s.dayStartHour);
}

/** What this person already did, from the saved stores (a part they used needs no introduction). */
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

/** Look again: new parts may show (and a garden from before this version is kept as it was). */
export function checkUnlocks(): void {
  const d = useDisclosure.getState();
  const next = nextDisclosure(d, {
    onboarded: useProfile.getState().onboarded,
    today: disclosureToday(),
    showedUpDays: useProgress.getState().showedUpDays,
    history: readHistory(),
  });
  if (next !== d) useDisclosure.setState(pickDisclosure(next));
}

// The app opened, came back into view or a new day began.
usePresence.subscribe((s, prev) => {
  if (s.wake !== prev.wake) checkUnlocks();
});
// Onboarding finished, or the demo loaded: look again (once this device has had its first check).
useProfile.subscribe((s, prev) => {
  if (useDisclosure.getState().origin !== null && (s.onboarded !== prev.onboarded || s.demo !== prev.demo)) checkUnlocks();
});

if (typeof window !== 'undefined') {
  (window as unknown as Record<string, unknown>).__TC_DISCLOSURE__ = {
    /** `all` | `none` | `day:<n>` | `kept` (also `unlock=…`); resolves true once applied. */
    set: async (spec: string): Promise<boolean> => {
      const { qaRecord } = await import('./intro');
      const d = qaRecord(String(spec), disclosureToday());
      if (d) useDisclosure.setState(d);
      return !!d;
    },
    state: () => pickDisclosure(useDisclosure.getState()),
    asked: () => [...asked],
    check: () => checkUnlocks(),
  };
}
