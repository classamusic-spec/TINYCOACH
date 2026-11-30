import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, isRecord, list, rec, simpleSpec, str, time } from '@/stores/shape';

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

/** What the profile saves. */
export interface ProfileData {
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
  /**
   * Last day the app was in use (drives the gentle welcome-back moment). Written only through
   * `game/services/presence.ts`: continuous use moves it day by day; a return after 2+ days is Home's to notice.
   */
  lastActiveDay: string | null;
  /** Day the last welcome-back gift was given (at most one a week). */
  welcomedOn: string | null;
  /** A chosen "gentle week" runs through this day: tiny versions first, a one-step Sunbeam. */
  gentleUntil: string | null;
}

export interface ProfileState extends ProfileData {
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

const defaults = (): ProfileData => ({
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

const GOAL_IDS: readonly GoalId[] = GOALS.map((g) => g.id);
const CONSENT_KEYS: readonly ConsentRecord['key'][] = ['terms', 'privacy', 'analytics', 'notifications'];

function toConsent(v: unknown): ConsentRecord | null {
  if (!isRecord(v) || !CONSENT_KEYS.includes(v.key as ConsentRecord['key']) || typeof v.granted !== 'boolean') return null;
  return { key: v.key as ConsentRecord['key'], granted: v.granted, version: str(v.version, '', 60), at: time(v.at, '') };
}

/** Any saved profile → a well-formed one (data audit 2026-11-30: a `petName: null` blanked every screen). */
export function normalizeProfile(raw: unknown): ProfileData {
  const d = defaults();
  const s = rec(raw);
  const onboarded = bool(s.onboarded, d.onboarded);
  const name = str(s.petName, '', 40);
  return {
    onboarded,
    demo: bool(s.demo, d.demo),
    displayName: str(s.displayName, '', 60),
    // Onboarding always names the companion; an onboarded profile without a usable name gets the default one.
    petName: name.trim() || !onboarded ? name : PET_NAME_IDEAS[0]!,
    goals: [...new Set(list(s.goals, (g) => (GOAL_IDS.includes(g as GoalId) ? (g as GoalId) : null)))],
    wantsLittleSprouts: bool(s.wantsLittleSprouts, d.wantsLittleSprouts),
    tutorialDone: bool(s.tutorialDone, d.tutorialDone),
    createdAt: time(s.createdAt, d.createdAt),
    consents: list(s.consents, toConsent),
    lastActiveDay: dayKey(s.lastActiveDay),
    welcomedOn: dayKey(s.welcomedOn),
    gentleUntil: dayKey(s.gentleUntil),
  };
}

export const PROFILE_PERSIST = simpleSpec('tc.profile.v1', 1, normalizeProfile);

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
    {
      name: PROFILE_PERSIST.name,
      version: PROFILE_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => PROFILE_PERSIST.migrate(persisted, version) as ProfileState,
      merge: (persisted, current) => ({ ...current, ...normalizeProfile(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useProfile);

