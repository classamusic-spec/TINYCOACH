/**
 * "Do it together" (batch b7): the HUD's pill while a session runs, and the watcher that keeps it going on Home.
 *
 * - The pill shows Mallow's little portrait, "Together" (with the minutes left while the gentle timer runs) and the
 *   task; a tap opens the session's sheet. It stays while the sheet is closed, until the session ends. (b9 time) With
 *   "Picture only" the minutes give way to a small disc; its name always says the minutes.
 * - The watcher (actions.ts `tickTogether`, once a second and when the app comes back): the timer's end, Mallow's rare
 *   lines, a stale or finished session let go, and Mallow kept awake through a bedtime nap while you work.
 */
import { useEffect } from 'react';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useTogether } from '@/stores/togetherStore';
import { showTimeAsOf, useFocus } from '@/stores/focusStore';
import { CATEGORY_META } from '@/features/habits/catalog';
import { shade, wedgePath } from '@/features/focus/TimerDisc';
import { showsMinutes } from '@/features/focus/faceRules';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useClock } from '@/features/focus/TimerSheet';
import { openTool } from '@/features/focus/todayTools';
import { HUD_PILL, HUD_PILL_TASK, HUD_PILL_TEXT } from '@/features/focus/TimerPill';
import { tickTogether } from './actions';
import { minutesLeft, phaseOf } from './session';

export function TogetherPill() {
  const now = useClock(1000);
  const session = useTogether((s) => s.session);
  const habit = useHabits((s) => (session ? s.habits.find((h) => h.id === session.habitId) : undefined));
  const stage = useProgress((s) => (s.hatched ? s.stage : 0));
  const petName = useProfile((s) => s.petName) || 'your companion';
  const as = useFocus(showTimeAsOf);
  if (!session || !habit) return null;
  const phase = phaseOf(session, now);
  const m = phase.kind === 'timing' ? minutesLeft(phase.remaining) : 0;
  const digits = showsMinutes(as);
  const label = phase.kind === 'timing' && digits ? `Together · ${m} min` : 'Together';
  const color = CATEGORY_META[habit.category].color;
  const name =
    phase.kind === 'timing'
      ? `Doing ${habit.title} together with ${petName}: ${m} minute${m === 1 ? '' : 's'} left. Open`
      : phase.kind === 'timer-done'
        ? `Doing ${habit.title} together with ${petName}. The timer is done. Open`
        : `Doing ${habit.title} together with ${petName}. Open`;
  // (b7 fix-layout: the HUD's whole width (as wide as its card on larger screens); the task goes under the label when it
  // doesn't fit beside it, and only a task too long for a line of its own is cut short: TimerPill.tsx HUD_PILL)
  return (
    <button type="button" aria-label={name} onClick={() => openTool({ kind: 'together', habitId: null })} className={`${HUD_PILL} pl-1.5`}>
      <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
        <StagePortrait stage={Math.max(1, stage)} size={28} />
      </span>
      <span className={HUD_PILL_TEXT}>
        <span className="tabular whitespace-nowrap">
          {label}
          {phase.kind === 'timing' && !digits && (
            <svg width={18} height={18} viewBox="-1 -1 18 18" aria-hidden className="ml-1.5 inline-block align-[-0.15em]" data-time-disc="">
              <circle cx={8} cy={8} r={8} className="fill-surface-2" stroke={shade(color)} strokeWidth={1.4} />
              <path d={wedgePath(phase.fraction, 6.6, 8, 8)} fill={color} />
            </svg>
          )}
        </span>
        <span className={HUD_PILL_TASK}>{habit.title}</span>
      </span>
    </button>
  );
}

/** On Home, while a session runs: the watcher's tick (actions.ts). */
export function TogetherWatch() {
  const live = useTogether((s) => (s.session ? s.session.startedAt : null));
  useEffect(() => {
    if (live === null) return;
    const tick = () => tickTogether();
    tick();
    const t = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [live]);
  return null;
}
