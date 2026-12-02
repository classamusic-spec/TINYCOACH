import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, isRecord, list, rec, simpleSpec, str, time } from '@/stores/shape';
import { isPressedFlowerId, nextPressedFlower, type PressedFlowerId } from '@/game/rules/pressedFlowers';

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
  /** Little Sprouts was retired (D-098): kept in the saved shape so older saves load unchanged; nothing reads it. */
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
  /** Day the last "A fresh start?" was answered: it comes at most once every 30 days (recap.ts `returnKind`). */
  freshStartOn: string | null;
  /** Welcome-back gifts: one pressed flower each, oldest first (rules/pressedFlowers.ts). */
  pressedFlowers: { id: PressedFlowerId; day: string }[];
  /**
   * The one-time "Little Sprouts has been retired" note was shown (app/SproutsRetired.tsx). Added without a version
   * bump: a save without it reads false.
   */
  sproutsRetiredNoteSeen: boolean;
}

export interface ProfileState extends ProfileData {
  set: (
    patch: Partial<
      Pick<
        ProfileState,
        | 'displayName'
        | 'petName'
        | 'goals'
        | 'demo'
        | 'tutorialDone'
        | 'lastActiveDay'
        | 'welcomedOn'
        | 'gentleUntil'
        | 'freshStartOn'
        | 'sproutsRetiredNoteSeen'
      >
    >,
  ) => void;
  /** Press the next flower for `day` (once per day). Returns the flower pressed that day. */
  pressFlower: (day: string) => PressedFlowerId;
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
  freshStartOn: null as string | null,
  pressedFlowers: [] as { id: PressedFlowerId; day: string }[],
  sproutsRetiredNoteSeen: false,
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
    freshStartOn: dayKey(s.freshStartOn),
    pressedFlowers: list(s.pressedFlowers, (f) => {
      const r = rec(f);
      const day = dayKey(r.day);
      return day && isPressedFlowerId(r.id) ? { id: r.id, day } : null;
    }),
    sproutsRetiredNoteSeen: bool(s.sproutsRetiredNoteSeen, d.sproutsRetiredNoteSeen),
  };
}

/**
 * v1 → v2 (2026-12-01) adds the fresh start's 30-day memory and the pressed flowers. A v1 save never had either (its
 * welcome gifts were Dewdrops, already paid): the shape check starts both empty, so nothing is taken away or owed.
 */
export const PROFILE_PERSIST = simpleSpec('tc.profile.v1', 2, normalizeProfile);

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      ...defaults(),
      set: (patch) => set(patch),
      pressFlower: (day) => {
        const pressed = get().pressedFlowers;
        const already = pressed.find((f) => f.day === day);
        if (already) return already.id;
        const id = nextPressedFlower(pressed.length);
        set({ pressedFlowers: [...pressed, { id, day }] });
        return id;
      },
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

