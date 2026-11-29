import { useEffect, useMemo, useState } from 'react';
import { completionKey, isExpectedOn, TIME_OF_DAY_ORDER, useHabits, type Habit, type TimeOfDay } from '@/stores/habitStore';
import { useSettings } from '@/stores/settingsStore';
import { dateKey, dayPartForHour, localHour, type DateKey } from '@/utils/time';

export interface TodayGroup {
  part: TimeOfDay;
  items: Habit[];
  done: number;
}

export function useNow(intervalMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}

function currentPart(hour: number): TimeOfDay {
  const p = dayPartForHour(hour);
  if (p === 'dawn' || p === 'morning') return 'morning';
  if (p === 'afternoon') return 'afternoon';
  return 'evening';
}

export function useToday() {
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const restDays = useHabits((s) => s.restDays);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const now = useNow();

  return useMemo(() => {
    const day: DateKey = dateKey(now, timeZone, dayStartHour);
    const hour = localHour(now, timeZone);
    // Weekly habits whose goal is met this week aren't due today (they stay on the Habits tab).
    const scheduled = habits.filter((h) => isExpectedOn(h, day, completions)).sort((a, b) => a.order - b.order);
    const isDone = (h: Habit) => !!completions[completionKey(h.id, day)];
    const groups: TodayGroup[] = TIME_OF_DAY_ORDER.map((part) => {
      const items = scheduled.filter((h) => h.timeOfDay === part);
      return { part, items, done: items.filter(isDone).length };
    }).filter((g) => g.items.length > 0);
    const part = currentPart(hour);
    const open = scheduled.filter((h) => !isDone(h));
    const recommended =
      open.find((h) => h.timeOfDay === part) ?? open.find((h) => h.timeOfDay === 'anytime') ?? open[0] ?? null;
    const doneCount = scheduled.filter(isDone).length;
    return {
      day,
      hour,
      part,
      groups,
      scheduled,
      isDone,
      doneCount,
      total: scheduled.length,
      recommended,
      isRestDay: restDays.includes(day),
      allDone: scheduled.length > 0 && doneCount === scheduled.length,
    };
  }, [habits, completions, restDays, timeZone, dayStartHour, now]);
}
