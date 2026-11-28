/**
 * Demo mode — clearly labeled sample data so the experience can be explored
 * without an account or any paid API. Starts close to the first evolution
 * so a tester sees the Blossom cinematic within two check-ins.
 */
import { HABIT_TEMPLATES, templateToInput } from '@/features/habits/catalog';
import { useHabits } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { addDays } from '@/utils/time';
import { todayKey } from './progression';

const DEMO_HABITS = ['t-water', 't-bed', 't-stretch', 't-outside', 't-tidy', 't-read', 't-breathe'];

export function seedDemo(): void {
  const habits = useHabits.getState();
  habits.reset();
  useProgress.getState().reset();
  usePet.getState().reset();
  for (const id of DEMO_HABITS) {
    const t = HABIT_TEMPLATES.find((x) => x.id === id);
    if (t) habits.addHabit(templateToInput(t));
  }
  const progress = useProgress.getState();
  progress.hatch();
  // A little history so calendars and insights have something to show.
  const today = todayKey();
  const created = useHabits.getState().habits;
  let xp = 0;
  for (let d = 6; d >= 1; d -= 1) {
    const day = addDays(today, -d);
    created.slice(0, 3 + (d % 3)).forEach((h, i) => {
      if ((d + i) % 4 === 0) return;
      const key = `habit:${h.id}:${day}`;
      if (xp >= 80) return;
      useHabits.getState().setCompletion(key, {
        key,
        habitId: h.id,
        dateKey: day,
        at: new Date(Date.now() - d * 86_400_000).toISOString(),
        xp: 10,
        lowEnergy: false,
      });
      useProgress.getState().award(key, { amount: 10, dew: 2, reason: 'demo', dateKey: day });
      xp += 10;
    });
  }
  useProfile.getState().set({ demo: true, petName: useProfile.getState().petName || 'Pip' });
}
