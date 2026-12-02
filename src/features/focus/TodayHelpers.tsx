/**
 * Today's helpers (focus batch), the lazy chunk: the pick card, the steps editor, the timer pill, and the host that
 * draws whichever sheet is open (Step by step, the timer, the brain dump) and watches a quick timer on Home.
 * Loaded on first use (todayTools.ts), or as soon as a timer is running.
 */
import { useRef } from 'react';
import { useTodayTools, type TodayTool } from './todayTools';
import { StepsSheet } from './StepsSheet';
import { TimerSheet } from './TimerSheet';
import { TimerWatch } from './TimerPill';
import { BrainDumpSheet } from './BrainDumpSheet';
import { startQuickTimer } from './quickTimer';
import { sayFocusLine, startVolume } from './toolsShared';

export { PickCard } from './PickCard';
export { StepsEditor } from './StepsEditor';
export { TimerPill } from './TimerPill';

/** Start a quick timer for a habit (one at a time: if any timer runs, nothing starts and the sheet shows it). */
export function startTimer(habitId: string, minutes: number) {
  const res = startQuickTimer(habitId, minutes, { volume: startVolume() });
  if (res.status === 'started') sayFocusLine('timerStart');
  return res;
}

/** Keep the last value while a sheet animates out. */
function useLast<T>(value: T | null): T | null {
  const last = useRef(value);
  if (value !== null) last.current = value;
  return last.current;
}

const habitOf = (open: TodayTool | null, kind: 'steps' | 'timer') => (open?.kind === kind ? (open.habitId ?? '') : null);

/** `where`: Home watches the quick timer and shows its sheet; the Focus screen only opens the brain dump. */
export function Host({ where }: { where: 'home' | 'focus' }) {
  const open = useTodayTools((s) => s.open);
  const steps = habitOf(open, 'steps');
  const timer = habitOf(open, 'timer');
  const lastSteps = useLast(steps);
  const lastTimer = useLast(timer);
  return (
    <>
      {where === 'home' && <TimerWatch />}
      {lastSteps !== null && lastSteps !== '' && <StepsSheet key={lastSteps} open={steps !== null} habitId={lastSteps} />}
      {where === 'home' && lastTimer !== null && <TimerSheet open={timer !== null} habitId={lastTimer || null} />}
      <BrainDumpSheet open={open?.kind === 'dump'} />
    </>
  );
}
