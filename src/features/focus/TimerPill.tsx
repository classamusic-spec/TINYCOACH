/**
 * Quick timers (focus batch): the HUD's pill while a timer runs, and the watcher that notices its heads-up and its
 * end on Home.
 *
 * - The pill shows the minutes left and the task (or "Timer done"); a tap opens the timer sheet. A Focus-screen
 *   session or a break shows too, and a tap opens Focus. (b9 time) It follows "Show time as": the small disc and the
 *   minutes, the disc only ("Timer"), or the minutes only (a plain timer sign, no disc); its name always says the
 *   minutes.
 * - The watcher records a quick timer the moment it runs out (dated then; focus rules unchanged), plays a soft
 *   chime (softer and shorter in Calm mode's low stimulation) and opens the sheet's end choices on Home, unless
 *   another card is open or Calm mode's "fewer surprises" is on (then the pill says it's done and waits).
 * - The 1-minute heads-up (if on): a soft sound, a line, and the sheet's note.
 */
import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { Hourglass, Timer } from 'lucide-react';
import { haptic, modalLayerOpen } from '@/design-system';
import { CATEGORY_META } from '@/features/habits/catalog';
import { useStage } from '@/game/scene/stageStore';
import { showTimeAsOf, useFocus } from '@/stores/focusStore';
import { minutesLeft, quickPhase, settleQuick, tidyQuick, fractionLeft } from './quickTimer';
import { remainingMs } from '@/game/services/focusService';
import { useQuickTimer } from './TimerSheet';
import { wedgePath, shade } from './TimerDisc';
import { showsMinutes, showsPicture } from './faceRules';
import { openTool, useTodayTools } from './todayTools';
import { fewerSurprisesNow } from './toolActions';
import { sayFocusLine, toolSound, whileTimer } from './toolsShared';

/**
 * b7 fix-layout: a HUD pill (this one and "Do it together"'s): as wide as the HUD (as its card on larger screens), not a
 * fixed 17 rem. Its label and the task share a line when they fit; otherwise the task goes under the label (the pill
 * keeps its 44 px), and only a task too long for a line of its own is cut short.
 */
export const HUD_PILL =
  'glass pointer-events-auto flex min-h-11 max-w-full items-center gap-2 rounded-full py-1 pr-4 text-left font-display text-[0.95rem] font-semibold text-ink transition active:scale-95 sm:max-w-[22rem]';
export const HUD_PILL_TEXT = 'flex min-w-0 flex-wrap items-baseline gap-x-2 leading-tight';
export const HUD_PILL_TASK = 'max-w-full min-w-0 truncate text-[0.82rem] font-bold text-ink-soft';

export function TimerPill() {
  const navigate = useNavigate();
  const { now, phase, habit } = useQuickTimer(1000);
  const as = useFocus(showTimeAsOf);
  if (phase.kind === 'none') return null;
  const color = habit ? CATEGORY_META[habit.category].color : '#BFE3A1';
  let label: string;
  let name: string;
  let fraction = 0;
  if (phase.kind === 'running') {
    const m = minutesLeft(phase.remaining);
    label = showsMinutes(as) ? `${m} min left` : 'Timer';
    name = `Timer: ${m} minute${m === 1 ? '' : 's'} left for ${habit?.title ?? 'your task'}. Open the timer`;
    fraction = fractionLeft(phase.active, now);
  } else if (phase.kind === 'ended') {
    label = 'Timer done';
    name = `Timer done for ${habit?.title ?? 'your task'}. Open it to choose what’s next`;
  } else {
    const m = minutesLeft(remainingMs(phase.active, now));
    const brk = phase.active.kind === 'break';
    label = showsMinutes(as) ? `${brk ? 'Break' : 'Focus'} · ${m} min` : brk ? 'Break' : 'Focus';
    name = `${brk ? 'Break' : 'Focus timer'}: ${m} minute${m === 1 ? '' : 's'} left. Open Focus`;
    fraction = phase.active.plannedMs ? remainingMs(phase.active, now) / phase.active.plannedMs : 0;
  }
  const r = 10;
  return (
    <button
      type="button"
      aria-label={name}
      onClick={() => (phase.kind === 'other' ? navigate('/focus') : openTool({ kind: 'timer', habitId: null }))}
      className={`${HUD_PILL} pl-2`}
    >
      {phase.kind === 'ended' ? (
        <Hourglass size={20} className="ml-1 shrink-0" aria-hidden />
      ) : !showsPicture(as) ? (
        <Timer size={20} className="ml-1 shrink-0" aria-hidden />
      ) : (
        <svg width={2 * r + 4} height={2 * r + 4} viewBox={`-2 -2 ${2 * r + 4} ${2 * r + 4}`} aria-hidden className="shrink-0" data-time-disc="">
          <circle cx={r} cy={r} r={r} className="fill-surface-2" stroke={shade(color)} strokeWidth={1.5} />
          <path d={wedgePath(fraction, r - 1.5, r, r)} fill={color} />
        </svg>
      )}
      <span className={HUD_PILL_TEXT}>
        <span className="tabular whitespace-nowrap">{label}</span>
        {habit && <span className={HUD_PILL_TASK}>{habit.title}</span>}
      </span>
    </button>
  );
}

/** Per session: heads-ups given, ends noticed (chimed or not) and end choices offered (memory only). */
const headsUpGiven = new Set<string>();
const endNoticed = new Set<string>();
const offered = new Set<string>();
/** An end noticed within this long of the moment it ran out is "now" (a chime); later, it ended while away. */
const LIVE_END_MS = 5_000;

/** On Home: settle the quick timer when it runs out, give the heads-up, and offer the end choices. */
export function TimerWatch() {
  const quickId = useFocus((s) => s.quick?.sessionId ?? null);
  useEffect(() => {
    tidyQuick();
    if (!quickId) return;
    const tick = () => {
      const now = Date.now();
      const f = useFocus.getState();
      const phase = quickPhase(f, now);
      if (phase.kind === 'running') {
        const id = phase.quick.sessionId;
        if (phase.headsUp && (f.headsUp ?? true) && !headsUpGiven.has(id)) {
          headsUpGiven.add(id);
          toolSound('headsUp');
          haptic('light');
          sayFocusLine('headsUp', whileTimer(id));
        }
        if (phase.remaining <= 0) settleQuick(now);
        return;
      }
      if (phase.kind !== 'ended' || offered.has(phase.quick.sessionId)) return;
      const id = phase.quick.sessionId;
      if (!endNoticed.has(id)) {
        endNoticed.add(id);
        // It ran out just now: a chime. It ran out while the app was away: just the choices.
        const ended = Date.parse(f.sessions.find((x) => x.id === id)?.endedAt ?? '');
        if (Number.isFinite(ended) && now - ended < LIVE_END_MS) {
          toolSound('end');
          haptic('success');
          sayFocusLine('timerEnd');
        }
      }
      // The choices open once, in their turn: not over another card (they wait for it), not off Home, and never by
      // themselves with Calm mode's fewer surprises (the pill says "Timer done" and waits).
      if (fewerSurprisesNow() || useTodayTools.getState().open) return void offered.add(id);
      if (useStage.getState().view !== 'home' || modalLayerOpen() || document.visibilityState !== 'visible') return;
      offered.add(id);
      openTool({ kind: 'timer', habitId: null });
    };
    tick();
    const t = window.setInterval(tick, 500);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [quickId]);
  return null;
}
