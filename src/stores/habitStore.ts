import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { HabitSize } from '@/game/rules/economy';
import type { DateKey } from '@/utils/time';
import { weekdayOfKey } from '@/utils/time';
import { uid } from '@/utils/id';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export type HabitCategory =
  | 'hydration'
  | 'organization'
  | 'movement'
  | 'mindfulness'
  | 'household'
  | 'learning'
  | 'personal-care'
  | 'other';

export type Schedule =
  | { kind: 'daily' }
  | { kind: 'days'; days: number[] } // 0 = Sunday
  | { kind: 'weekly'; timesPerWeek: number };

export interface HabitStep {
  id: string;
  title: string;
}

export interface Habit {
  id: string;
  title: string;
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  schedule: Schedule;
  lowEnergy?: string;
  steps: HabitStep[];
  reminder?: string; // HH:MM (local preference only until notifications ship)
  archived: boolean;
  createdAt: string;
  order: number;
}

export interface Completion {
  key: string;
  habitId: string;
  dateKey: DateKey;
  at: string;
  xp: number;
  lowEnergy: boolean;
}

export type HabitInput = Omit<Habit, 'id' | 'createdAt' | 'order' | 'archived' | 'steps'> & {
  steps?: string[] | HabitStep[];
};

export interface HabitState {
  habits: Habit[];
  completions: Record<string, Completion>;
  stepChecks: Record<string, string[]>;
  restDays: DateKey[];
  addHabit: (input: HabitInput) => Habit;
  updateHabit: (id: string, patch: Partial<Omit<Habit, 'id' | 'createdAt'>>) => void;
  archiveHabit: (id: string) => void;
  restoreHabit: (id: string) => void;
  deleteHabit: (id: string) => void;
  reorder: (ids: string[]) => void;
  setCompletion: (key: string, completion: Completion | null) => void;
  toggleStep: (habitId: string, dateKey: DateKey, stepId: string) => string[];
  toggleRestDay: (dateKey: DateKey) => void;
  reset: () => void;
}

export const completionKey = (habitId: string, dateKey: DateKey) => `habit:${habitId}:${dateKey}`;

const normalizeSteps = (steps: HabitInput['steps']): HabitStep[] =>
  (steps ?? []).map((s) => (typeof s === 'string' ? { id: uid('step'), title: s } : s));

export const useHabits = create<HabitState>()(
  persist(
    (set, get) => ({
      habits: [],
      completions: {},
      stepChecks: {},
      restDays: [],

      addHabit: (input) => {
        const habit: Habit = {
          ...input,
          steps: normalizeSteps(input.steps),
          id: uid('habit'),
          createdAt: new Date().toISOString(),
          archived: false,
          order: get().habits.length,
        };
        set((s) => ({ habits: [...s.habits, habit] }));
        return habit;
      },

      updateHabit: (id, patch) =>
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) })),

      archiveHabit: (id) => set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, archived: true } : h)) })),

      restoreHabit: (id) =>
        set((s) => ({ habits: s.habits.map((h) => (h.id === id ? { ...h, archived: false } : h)) })),

      deleteHabit: (id) =>
        set((s) => ({
          habits: s.habits.filter((h) => h.id !== id),
          // Completion history is kept so earned XP stays consistent with the ledger.
        })),

      reorder: (ids) =>
        set((s) => ({
          habits: s.habits
            .map((h) => ({ ...h, order: ids.indexOf(h.id) === -1 ? h.order + ids.length : ids.indexOf(h.id) }))
            .sort((a, b) => a.order - b.order),
        })),

      setCompletion: (key, completion) =>
        set((s) => {
          const next = { ...s.completions };
          if (completion) next[key] = completion;
          else delete next[key];
          return { completions: next };
        }),

      toggleStep: (habitId, dateKey, stepId) => {
        const k = `${habitId}:${dateKey}`;
        const current = get().stepChecks[k] ?? [];
        const next = current.includes(stepId) ? current.filter((x) => x !== stepId) : [...current, stepId];
        set((s) => ({ stepChecks: { ...s.stepChecks, [k]: next } }));
        return next;
      },

      toggleRestDay: (dateKey) =>
        set((s) => ({
          restDays: s.restDays.includes(dateKey) ? s.restDays.filter((d) => d !== dateKey) : [...s.restDays, dateKey],
        })),

      reset: () => set({ habits: [], completions: {}, stepChecks: {}, restDays: [] }),
    }),
    { name: 'tc.habits.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

/** Is the habit expected on this logical day? */
export function isScheduledOn(habit: Habit, dateKey: DateKey): boolean {
  if (habit.archived) return false;
  switch (habit.schedule.kind) {
    case 'daily':
      return true;
    case 'days':
      return habit.schedule.days.includes(weekdayOfKey(dateKey));
    case 'weekly':
      return true; // offered every day until the weekly goal is met
  }
}

export const TIME_OF_DAY_ORDER: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};
