/**
 * What helps you (calm batch, `tc.prefs.v1`): preferences the person chose in onboarding's "What helps you?" step or
 * in Settings, for any feature to read (`usePrefs((s) => s.shortSteps)`); and the reset ideas they added to today
 * from the sensory check-in. Preferences, never labels: nothing here names a diagnosis. On this device only.
 *
 * Loaded with the screens that use it (onboarding, Settings, the mood check-in, Home's Today notes), never in the
 * first load. Little Sprouts never reads or writes it.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, isRecord, list, oneOf, rec, simpleSpec } from '@/stores/shape';

export const PREFS_STORE_KEY = 'tc.prefs.v1';

/** The calming resets the sensory check-in can suggest (features/calm/senses.ts has their words). */
export const RESET_IDS = ['ears', 'dim', 'quiet', 'water', 'breathe'] as const;
export type ResetId = (typeof RESET_IDS)[number];

export interface PrefsData {
  /** "Short steps": the person likes to start with the smallest version of a step. */
  shortSteps: boolean;
  /** "Timers help me": the person likes a timer next to a step. */
  timers: boolean;
  /** Reset ideas added to today from the sensory check-in. Only that day's show; nothing is ever "missed". */
  today: { day: DateKey; ideas: ResetId[] } | null;
}

export const emptyPrefs = (): PrefsData => ({ shortSteps: false, timers: false, today: null });

/** Anything saved → a well-formed save (unknown ideas and fields are dropped). */
export function normalizePrefs(raw: unknown): PrefsData {
  const r = rec(raw);
  const t = isRecord(r.today) ? r.today : null;
  const day = t ? dayKey(t.day) : null;
  const ideas = t ? [...new Set(list(t.ideas, (v) => oneOf<ResetId | ''>(v, RESET_IDS, '') || null))] : [];
  return {
    shortSteps: bool(r.shortSteps, false),
    timers: bool(r.timers, false),
    today: day && ideas.length ? { day, ideas } : null,
  };
}

export const PREFS_PERSIST = simpleSpec(PREFS_STORE_KEY, 1, normalizePrefs);

export interface PrefsState extends PrefsData {
  setPrefs: (patch: Partial<Pick<PrefsData, 'shortSteps' | 'timers'>>) => void;
  /** Add a reset idea to `day` (a new day starts a new list). */
  addToToday: (idea: ResetId, day: DateKey) => void;
  removeFromToday: (idea: ResetId, day: DateKey) => void;
  reset: () => void;
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      ...emptyPrefs(),
      setPrefs: (patch) => set(patch),
      addToToday: (idea, day) =>
        set((s) => {
          const ideas = s.today?.day === day ? s.today.ideas : [];
          return ideas.includes(idea) ? {} : { today: { day, ideas: [...ideas, idea] } };
        }),
      removeFromToday: (idea, day) =>
        set((s) => {
          if (s.today?.day !== day || !s.today.ideas.includes(idea)) return {};
          const ideas = s.today.ideas.filter((i) => i !== idea);
          return { today: ideas.length ? { day, ideas } : null };
        }),
      reset: () => set(emptyPrefs()),
    }),
    {
      name: PREFS_PERSIST.name,
      version: PREFS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s): PrefsData => ({ shortSteps: s.shortSteps, timers: s.timers, today: s.today }),
      migrate: (persisted, version) => PREFS_PERSIST.migrate(persisted, version) as PrefsState,
      merge: (persisted, current) => ({ ...current, ...normalizePrefs(persisted) }),
    },
  ),
);

const NO_IDEAS: readonly ResetId[] = Object.freeze([]);

/** The reset ideas added to `day` (none on any other day). Stable references, so it's safe as a store selector. */
export function ideasFor(s: Pick<PrefsData, 'today'>, day: DateKey): readonly ResetId[] {
  return s.today?.day === day ? s.today.ideas : NO_IDEAS;
}

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(usePrefs);
