/**
 * Demo mode — clearly labeled sample data so the experience can be explored
 * without an account or any paid API. A Budling that showed up on 29 earlier
 * days, so a tester's first check-in (the 30th day showed up) brings the Blossom
 * cinematic (arc batch: Blossom comes at 30 days; it was 7). Each demo habit
 * was done on about 11 of those days, so its plant is leafy, never yet rooted
 * (21), and no ceremony card stands between the tester and the evolution.
 */
import { templateToInput } from '@/features/habits/catalog';
import { HABIT_TEMPLATES } from '@/features/habits/library';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useSeasons } from '@/stores/seasonStore';
import { useFinds } from '@/stores/findsStore';
import { useSnackBook } from '@/stores/snackStore';
import { monthBefore, useMemories, weekStartOf } from '@/stores/memoryStore';
import { addDays } from '@/utils/time';
import { todayKey } from './progression';

const DEMO_HABITS = ['t-water', 't-bed', 't-stretch', 't-outside', 't-tidy', 't-read', 't-breathe'];
/** Days showed up before today: Blossom's 30 (evolution.ts) minus today's first tiny step. */
export const DEMO_DAYS = 29;

export function seedDemo(): void {
  const habits = useHabits.getState();
  habits.reset();
  useProgress.getState().reset();
  usePet.getState().reset();
  // A trip packed before the demo would point at a postcard the demo never earned.
  useExpeditions.getState().reset();
  // A new garden: no year trees yet and nothing seasonal said (the "Seasons on the island" setting is kept).
  useSeasons.getState().resetGarden();
  // Daily finds point at those trips: the cabinet starts over with them (stories batch).
  useFinds.getState().reset();
  // A new seed means new tastes: the Snack book starts over with it (care batch).
  useSnackBook.getState().reset();
  for (const id of DEMO_HABITS) {
    const t = HABIT_TEMPLATES.find((x) => x.id === id);
    if (t) habits.addHabit(templateToInput(t));
  }
  const progress = useProgress.getState();
  progress.hatch();
  // A little history so calendars and insights have something to show.
  const today = todayKey();
  const created = useHabits.getState().habits;
  // 29 earlier days of history (days you showed up), 2–4 habits a day in turn. The demo companion grew into a
  // Budling on its third day, so today's first tiny step is day 30 — and Blossom arrives. Only the last six days
  // earned XP and Dewdrops (as the six-day demo did), so the shop and the level stay where they were: the older days
  // are history and days showed up, not a pile of Dewdrops.
  for (let d = DEMO_DAYS; d >= 1; d -= 1) {
    const day = addDays(today, -d);
    const paid = d <= 6;
    const n = 2 + (d % 2) + (d % 5 === 0 ? 1 : 0);
    const picks = [...new Set(Array.from({ length: n }, (_, k) => (d * 3 + k * 2) % created.length))].sort((a, b) => a - b);
    for (const i of picks) {
      const h = created[i];
      if (!h) continue;
      const key = `habit:${h.id}:${day}`;
      useHabits.getState().setCompletion(key, {
        key,
        habitId: h.id,
        dateKey: day,
        at: new Date(Date.now() - d * 86_400_000).toISOString(),
        xp: paid ? 10 : 0,
        lowEnergy: false,
      });
      useProgress.getState().award(key, { amount: paid ? 10 : 0, dew: paid ? 2 : 0, reason: 'demo', dateKey: day });
      useProgress.getState().markShowedUp(day);
    }
  }
  useProgress.setState((s) => ({
    stage: 2,
    pendingEvolution: null,
    // The demo companion hatched 29 days ago (its first history entry), so it never says "our very first day", and
    // grew into a Budling on its third day showed up.
    evolutionHistory: [
      ...s.evolutionHistory.map((e, i) => (i === 0 ? { ...e, at: new Date(Date.now() - DEMO_DAYS * 86_400_000).toISOString() } : e)),
      { stage: 2, at: new Date(Date.now() - (DEMO_DAYS - 2) * 86_400_000).toISOString(), xp: s.xpTotal },
    ],
  }));
  useProfile.getState().set({ demo: true, petName: useProfile.getState().petName || 'Mallow' });
  // The demo opens on its own moment (the first tiny step brings Blossom), not on "Week in bloom" or last month's
  // recap for made-up history: this week's card and last month's recap count as seen; a demo kept going sees next
  // week's card and next month's recap.
  useMemories.getState().markWeekCard(weekStartOf(today));
  useMemories.getState().markRecap(monthBefore(today));
}
