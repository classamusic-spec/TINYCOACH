/**
 * Pure, gentle habit insights. No breakable streaks: we only ever count
 * the days someone showed up, never the days they didn't.
 */
import { completionKey, isScheduledOn, type Completion, type Habit } from '@/stores/habitStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { addDays, dateKey, weekdayOfKey, type DateKey } from '@/utils/time';

/** Monday-based week start for a day key. */
export function weekStartKey(day: DateKey): DateKey {
  const wd = weekdayOfKey(day); // 0 = Sunday
  return addDays(day, -((wd + 6) % 7));
}

export function completionsForHabit(habitId: string, completions: Record<string, Completion>): Completion[] {
  return Object.values(completions).filter((c) => c.habitId === habitId);
}

export function weeklyCount(habitId: string, completions: Record<string, Completion>, day: DateKey): number {
  const start = weekStartKey(day);
  let n = 0;
  for (let i = 0; i < 7; i += 1) {
    const d = addDays(start, i);
    if (d > day) break;
    if (completions[completionKey(habitId, d)]) n += 1;
  }
  return n;
}

export interface TodayEntry {
  habit: Habit;
  done: boolean;
  completion: Completion | undefined;
  weekly?: { count: number; goal: number; met: boolean };
}

export function todaysEntries(habits: Habit[], completions: Record<string, Completion>, day: DateKey): TodayEntry[] {
  return habits
    .filter((h) => isScheduledOn(h, day))
    .sort((a, b) => a.order - b.order)
    .map((habit) => {
      const completion = completions[completionKey(habit.id, day)];
      const entry: TodayEntry = { habit, done: !!completion, completion };
      if (habit.schedule.kind === 'weekly') {
        const count = weeklyCount(habit.id, completions, day);
        entry.weekly = { count, goal: habit.schedule.timesPerWeek, met: count >= habit.schedule.timesPerWeek };
      }
      return entry;
    });
}

/** Days (out of the last n, including today) with at least one check-in. */
export function showedUpDays(completions: Record<string, Completion>, today: DateKey, n = 7, habitId?: string): number {
  const days = new Set<string>();
  const earliest = addDays(today, -(n - 1));
  for (const c of Object.values(completions)) {
    if (habitId && c.habitId !== habitId) continue;
    if (c.dateKey >= earliest && c.dateKey <= today) days.add(c.dateKey);
  }
  return days.size;
}

export type HeatCell = 'done' | 'tiny' | 'open' | 'off' | 'future' | 'before';

export interface HeatColumn {
  weekStart: DateKey;
  cells: { day: DateKey; state: HeatCell; isToday: boolean }[];
}

export interface LocalDay {
  timeZone: string;
  dayStartHour: number;
}

/**
 * The local (logical) day a habit was made — not the UTC date of `createdAt`, which is already tomorrow for a
 * habit made in the evening west of UTC (data audit 2026-11-30). Null when the date is unreadable.
 */
export function habitStartDay(habit: Pick<Habit, 'createdAt'>, zone: LocalDay): DateKey | null {
  const t = Date.parse(habit.createdAt);
  return Number.isFinite(t) ? dateKey(new Date(t), zone.timeZone, zone.dayStartHour) : null;
}

const settingsZone = (): LocalDay => {
  const s = useSettings.getState();
  return { timeZone: effectiveTimeZone(s), dayStartHour: s.dayStartHour };
};

/** 14-week calendar heat map (columns = weeks, rows = Mon..Sun). `zone` defaults to the person's settings. */
export function heatmap(
  habit: Habit,
  completions: Record<string, Completion>,
  today: DateKey,
  weeks = 14,
  zone: LocalDay = settingsZone(),
): HeatColumn[] {
  const firstWeek = addDays(weekStartKey(today), -(weeks - 1) * 7);
  // Today is never "before it was made", whatever a clock or zone change says.
  const start = habitStartDay(habit, zone);
  const created = start === null ? '' : start < today ? start : today;
  const cols: HeatColumn[] = [];
  for (let w = 0; w < weeks; w += 1) {
    const weekStart = addDays(firstWeek, w * 7);
    const cells = Array.from({ length: 7 }, (_, i) => {
      const day = addDays(weekStart, i);
      const c = completions[completionKey(habit.id, day)];
      let state: HeatCell;
      if (day > today) state = 'future';
      else if (c) state = c.lowEnergy ? 'tiny' : 'done';
      else if (day < created) state = 'before';
      else state = isScheduledOn({ ...habit, archived: false }, day) ? 'open' : 'off';
      return { day, state, isToday: day === today };
    });
    cols.push({ weekStart, cells });
  }
  return cols;
}

export function gentleConsistencyLine(days: number, n = 7): string {
  if (days === 0) return 'A fresh start is always available.';
  if (days === n) return `Showed up all ${n} of the last ${n} days. Lovely rhythm.`;
  return `Showed up ${days} of the last ${n} days.`;
}

export const PART_EMOJI: Record<string, string> = {
  morning: '🌅',
  afternoon: '☀️',
  evening: '🌙',
  anytime: '✨',
};
