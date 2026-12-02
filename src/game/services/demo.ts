/**
 * Demo mode — clearly labeled sample data so the experience can be explored
 * without an account or any paid API. A Budling that showed up on six earlier
 * days, so a tester's first check-in (day seven) brings the Blossom cinematic.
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
import { useMemories, weekStartOf } from '@/stores/memoryStore';
import { addDays } from '@/utils/time';
import { todayKey } from './progression';

const DEMO_HABITS = ['t-water', 't-bed', 't-stretch', 't-outside', 't-tidy', 't-read', 't-breathe'];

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
  // Six earlier days of history (days you showed up). The demo companion grew into a Budling earlier this
  // week, so today's first tiny step is day 7 — and Blossom arrives.
  for (let d = 6; d >= 1; d -= 1) {
    const day = addDays(today, -d);
    created.slice(0, 3 + (d % 3)).forEach((h, i) => {
      if ((d + i) % 4 === 0) return;
      const key = `habit:${h.id}:${day}`;
      useHabits.getState().setCompletion(key, {
        key,
        habitId: h.id,
        dateKey: day,
        at: new Date(Date.now() - d * 86_400_000).toISOString(),
        xp: 10,
        lowEnergy: false,
      });
      useProgress.getState().award(key, { amount: 10, dew: 2, reason: 'demo', dateKey: day });
      useProgress.getState().markShowedUp(day);
    });
  }
  useProgress.setState((s) => ({
    stage: 2,
    pendingEvolution: null,
    // The demo companion hatched six days ago (its first history entry), so it never says "our very first day".
    evolutionHistory: [
      ...s.evolutionHistory.map((e, i) => (i === 0 ? { ...e, at: new Date(Date.now() - 6 * 86_400_000).toISOString() } : e)),
      { stage: 2, at: new Date(Date.now() - 4 * 86_400_000).toISOString(), xp: s.xpTotal },
    ],
  }));
  useProfile.getState().set({ demo: true, petName: useProfile.getState().petName || 'Mallow' });
  // The demo opens on its own moment (the first tiny step brings Blossom), not on "Week in bloom" for made-up
  // history. The six backdated days fall in last week on every weekday but Sunday, so this week's card counts as
  // seen; a demo kept going sees next week's.
  useMemories.getState().markWeekCard(weekStartOf(today));
}
