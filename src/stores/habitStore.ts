import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HabitSize } from '@/game/rules/economy';
import type { DateKey } from '@/utils/time';
import { addDays, weekdayOfKey } from '@/utils/time';
import { uid } from '@/utils/id';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, dayList, dict, hhmm, id, int, isRecord, list, num, oneOf, rec, simpleSpec, str, strList, time } from '@/stores/shape';

export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | 'anytime';

export type HabitCategory =
  | 'hydration'
  | 'organization'
  | 'movement'
  | 'mindfulness'
  | 'household'
  | 'learning'
  | 'personal-care'
  | 'other'
  // tasks batch (2026-12-01): the task library's new shelves
  | 'sensory'
  | 'nourish'
  | 'connection'
  | 'creative'
  | 'rest'
  // more tasks (2026-12-03, D-169): shelves for lives that differ
  | 'work'
  | 'admin'
  | 'pets';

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

export interface HabitData {
  habits: Habit[];
  completions: Record<string, Completion>;
  stepChecks: Record<string, string[]>;
  restDays: DateKey[];
}

export interface HabitState extends HabitData {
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

/* ------------------------------------------------------------ saved shape */

/** Every category a saved habit may carry (anything else loads as 'other'). */
export const HABIT_CATEGORIES: readonly HabitCategory[] = [
  'hydration',
  'organization',
  'movement',
  'mindfulness',
  'household',
  'learning',
  'personal-care',
  'other',
  'sensory',
  'nourish',
  'connection',
  'creative',
  'rest',
  'work',
  'admin',
  'pets',
];
const SIZES: readonly HabitSize[] = ['tiny', 'small', 'big'];
const PARTS: readonly TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];
const COMPLETION_KEY = /^habit:(.+):(\d{4}-\d{2}-\d{2})$/;

function toSchedule(v: unknown): Schedule {
  const s = rec(v);
  if (s.kind === 'days') {
    const days = [...new Set(list(s.days, (d) => (typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6 ? d : null)))].sort();
    return days.length ? { kind: 'days', days } : { kind: 'daily' };
  }
  if (s.kind === 'weekly') return { kind: 'weekly', timesPerWeek: int(s.timesPerWeek, 3, 1, 7) };
  return { kind: 'daily' };
}

function toStep(v: unknown, i: number): HabitStep | null {
  if (typeof v === 'string') return v.trim() ? { id: `step_saved_${i}`, title: v.slice(0, 200) } : null;
  if (!isRecord(v)) return null;
  return { id: id(v.id) ?? `step_saved_${i}`, title: str(v.title, '', 200) };
}

/** A damaged habit keeps its id (completions and XP point at it) and gets defaults for what broke. */
function toHabit(v: unknown, i: number): Habit | null {
  if (!isRecord(v)) return null;
  const title = str(v.title, '', 200);
  const habit: Habit = {
    id: id(v.id) ?? `habit_saved_${i}`,
    title: title.trim() ? title : 'Tiny habit',
    emoji: str(v.emoji, '🌱', 32) || '🌱',
    category: oneOf(v.category, HABIT_CATEGORIES, 'other'),
    size: oneOf(v.size, SIZES, 'small'),
    timeOfDay: oneOf(v.timeOfDay, PARTS, 'anytime'),
    schedule: toSchedule(v.schedule),
    steps: list(v.steps, toStep),
    archived: bool(v.archived, false),
    createdAt: time(v.createdAt, new Date().toISOString()),
    order: num(v.order, i),
  };
  if (typeof v.lowEnergy === 'string') habit.lowEnergy = v.lowEnergy.slice(0, 200);
  const reminder = hhmm(v.reminder, undefined);
  if (reminder !== undefined) habit.reminder = reminder;
  return habit;
}

function toCompletion(v: unknown, key: string): Completion | null {
  const c = rec(v);
  const m = COMPLETION_KEY.exec(key);
  const habitId = id(c.habitId) ?? m?.[1] ?? null;
  const day = dayKey(c.dateKey) ?? (m ? dayKey(m[2]) : null);
  if (!habitId || !day) return null;
  return { key, habitId, dateKey: day, at: time(c.at, ''), xp: num(c.xp, 0, 0), lowEnergy: bool(c.lowEnergy, false) };
}

/**
 * Any saved habits → well-formed ones (data audit 2026-11-30: `habits: null`, a habit without `schedule` or
 * `steps`, or `completions: null` showed the error card on every load).
 */
export function normalizeHabits(raw: unknown): HabitData {
  const s = rec(raw);
  const seen = new Set<string>();
  const habits = list(s.habits, toHabit).filter((h) => (seen.has(h.id) ? false : (seen.add(h.id), true)));
  return {
    habits,
    completions: dict(s.completions, toCompletion),
    stepChecks: dict(s.stepChecks, (v) => (Array.isArray(v) ? strList(v) : null)),
    restDays: dayList(s.restDays),
  };
}

export const HABITS_PERSIST = simpleSpec('tc.habits.v1', 1, normalizeHabits);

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
    {
      name: HABITS_PERSIST.name,
      version: HABITS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => HABITS_PERSIST.migrate(persisted, version) as HabitState,
      merge: (persisted, current) => ({ ...current, ...normalizeHabits(persisted) }),
    },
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

/** Check-ins for a habit in the Monday-based week of `dateKey`, up to and including that day. */
export function weekCheckIns(habitId: string, dateKey: DateKey, completions: Record<string, Completion>): number {
  const start = addDays(dateKey, -((weekdayOfKey(dateKey) + 6) % 7));
  let n = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(start, i);
    if (d > dateKey) break;
    if (completions[completionKey(habitId, d)]) n += 1;
  }
  return n;
}

/**
 * Is the habit still *expected* on this day? Same as isScheduledOn, except a weekly habit whose goal is
 * already met this week stops counting as due (unless it was done today, so it still shows as done).
 * Use this for "today" totals, routine bonuses, suggestions and the Sunbeam goal.
 */
export function isExpectedOn(habit: Habit, dateKey: DateKey, completions: Record<string, Completion>): boolean {
  if (!isScheduledOn(habit, dateKey)) return false;
  if (habit.schedule.kind !== 'weekly') return true;
  if (completions[completionKey(habit.id, dateKey)]) return true;
  return weekCheckIns(habit.id, dateKey, completions) < habit.schedule.timesPerWeek;
}

export const TIME_OF_DAY_ORDER: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  morning: 'Morning',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Anytime',
};

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useHabits);
