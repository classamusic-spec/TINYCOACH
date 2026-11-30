import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';

export type GoalId = 'routines' | 'organized' | 'focus' | 'selfcare' | 'easier';

export const GOALS: { id: GoalId; label: string; emoji: string; blurb: string }[] = [
  { id: 'routines', label: 'Build healthy routines', emoji: '🌅', blurb: 'Gentle rhythms for mornings and evenings' },
  { id: 'organized', label: 'Stay organized', emoji: '🧺', blurb: 'One tidy step at a time' },
  { id: 'focus', label: 'Improve focus', emoji: '🎯', blurb: 'Short, kind focus sessions' },
  { id: 'selfcare', label: 'Practice self-care', emoji: '🛁', blurb: 'Water, rest, breathe, stretch' },
  { id: 'easier', label: 'Make daily tasks easier', emoji: '🪜', blurb: 'Break big things into tiny ones' },
];

export const PET_NAME_IDEAS = ['Mallow', 'Mochi', 'Clover', 'Lumi', 'Bean', 'Juniper', 'Sprig', 'Dew'];

export const LEGAL_VERSION = '2026-11-draft-1';

export interface ConsentRecord {
  key: 'terms' | 'privacy' | 'analytics' | 'notifications';
  granted: boolean;
  version: string;
  at: string;
}

export interface ProfileState {
  onboarded: boolean;
  demo: boolean;
  displayName: string;
  petName: string;
  goals: GoalId[];
  wantsLittleSprouts: boolean;
  /** First-run Home coach marks were finished or skipped. */
  tutorialDone: boolean;
  createdAt: string;
  consents: ConsentRecord[];
  /** Last day the app was opened to Home (drives the gentle welcome-back moment). */
  lastActiveDay: string | null;
  /** Day the last welcome-back gift was given (at most one a week). */
  welcomedOn: string | null;
  /** A chosen "gentle week" runs through this day: tiny versions first, a one-step Sunbeam. */
  gentleUntil: string | null;
  set: (
    patch: Partial<
      Pick<
        ProfileState,
        'displayName' | 'petName' | 'goals' | 'wantsLittleSprouts' | 'demo' | 'tutorialDone' | 'lastActiveDay' | 'welcomedOn' | 'gentleUntil'
      >
    >,
  ) => void;
  recordConsent: (key: ConsentRecord['key'], granted: boolean) => void;
  completeOnboarding: () => void;
  reset: () => void;
}

const defaults = () => ({
  onboarded: false,
  demo: false,
  displayName: '',
  petName: '',
  goals: [] as GoalId[],
  wantsLittleSprouts: false,
  tutorialDone: false,
  createdAt: new Date().toISOString(),
  consents: [] as ConsentRecord[],
  lastActiveDay: null as string | null,
  welcomedOn: null as string | null,
  gentleUntil: null as string | null,
});

export const useProfile = create<ProfileState>()(
  persist(
    (set) => ({
      ...defaults(),
      set: (patch) => set(patch),
      recordConsent: (key, granted) =>
        set((s) => ({
          consents: [
            ...s.consents.filter((c) => c.key !== key),
            { key, granted, version: LEGAL_VERSION, at: new Date().toISOString() },
          ],
        })),
      completeOnboarding: () => set({ onboarded: true }),
      reset: () => set(defaults()),
    }),
    { name: 'tc.profile.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useProfile);
