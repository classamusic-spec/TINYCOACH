import { completeHabit, undoHabit } from '@/game/services/habitService';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { haptic, toast } from '@/design-system';
import { habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { useHabits, type Habit } from '@/stores/habitStore';
import type { DateKey } from '@/utils/time';
import { isUnlocked } from '@/features/disclosure/unlocks';

/**
 * Check / uncheck a habit for today with the full feedback stack. `day` is the day the row shows: unchecking
 * undoes that day's step even if the day has just rolled over (like the toast's Undo), so a tap never misses.
 */
export function toggleHabitToday(habit: Habit, done: boolean, opts: { lowEnergy?: boolean; day?: DateKey } = {}): void {
  if (done) {
    if (undoHabit(habit.id, { day: opts.day })) {
      sound.play('habit_undo');
      haptic('light');
    }
    return;
  }
  // The toast's Undo must undo this day's step even if it's pressed just after the day rolls over.
  const day = todayKey();
  const res = completeHabit(habit.id, { lowEnergy: !!opts.lowEnergy });
  if (res.status !== 'completed') return;
  sound.play('habit_complete');
  haptic('success');
  // (Dewdrops appear with the wardrobe, as on Today's chips)
  const extras = isUnlocked('wardrobe') ? [`+${res.xp} XP`, `+${res.dew} Dewdrops`] : [`+${res.xp} XP`];
  if (res.routineBonus) extras.push('Routine bonus!');
  toast({
    title: opts.lowEnergy ? 'The tiny version counts!' : pickPraise(habit.title),
    body: extras.join(' · '),
    icon: habitToastIcon(habit.emoji),
    actionLabel: 'Undo',
    onAction: () => {
      if (undoHabit(habit.id, { day })) sound.play('habit_undo');
    },
  });
}

/** Toggle a breakdown step; finishing every step completes the habit. */
export function toggleStepToday(habit: Habit, day: DateKey, stepId: string, alreadyDone: boolean): void {
  const checked = useHabits.getState().toggleStep(habit.id, day, stepId);
  sound.play(checked.includes(stepId) ? 'ui_toggle_on' : 'ui_toggle_off');
  if (!alreadyDone && habit.steps.length > 0 && habit.steps.every((s) => checked.includes(s.id))) {
    toggleHabitToday(habit, false);
  }
}

const PRAISE = ['Nice — that counts!', 'Lovely. One step done.', 'You did it!', 'That’s a tiny win.', 'Your garden felt that.'];

function pickPraise(seed: string): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (h + seed.charCodeAt(i) * (i + 3)) % 997;
  return PRAISE[(h + new Date().getMinutes()) % PRAISE.length]!;
}
