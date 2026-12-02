/**
 * Quick timers (focus batch): the sheet. Choose 2, 5 or 10 minutes; then a large disc in the task's category colour
 * shrinks as the time passes, the minutes left in big digits, while the companion works alongside (the 3D world's
 * focus pose, the same as on the Focus screen). An optional heads-up one minute before the end (remembered). At the
 * end: Add 2 minutes, Done (the task is checked off) or Stop — never a failure, never a red state.
 *
 * The sheet is a light layer: the island stays in view above it (the camera frames the companion in the space left
 * above the panel on phones). Closing it while the timer runs keeps the timer running (a pill in the HUD shows it).
 */
import { useEffect, useId, useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { Check, Plus, Square, X } from 'lucide-react';
import { Button, Toggle, useFocusFirst, useLayer } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { CATEGORY_META } from '@/features/habits/catalog';
import { useCompleteHabit } from '@/features/home/HabitRow';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { useStage } from '@/game/scene/stageStore';
import { useFocus } from '@/stores/focusStore';
import { completionKey, useHabits, type Habit } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { todayKey } from '@/game/services/progression';
import { addMinutes, ADD_MINUTES, finishQuick, fractionLeft, minutesLeft, quickPhase, QUICK_MINUTES, startQuickTimer } from './quickTimer';
import { TimerDisc } from './TimerDisc';
import { TODAY_REST_EVENT } from './todayTools';
import { closeTool } from './toolActions';
import { sayFocusLine, startVolume, useQuietMotion } from './toolsShared';

/** A clock for the timer views: ticks while mounted (fake timers in tests drive it too). */
export function useClock(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), ms);
    const onVis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [ms]);
  return now;
}

/** The quick timer, now: its phase and the habit it is for. */
export function useQuickTimer(tickMs: number) {
  const now = useClock(tickMs);
  const active = useFocus((s) => s.active);
  const sessions = useFocus((s) => s.sessions);
  const quick = useFocus((s) => s.quick);
  const phase = quickPhase({ active, sessions, quick }, now);
  const habitId = phase.kind === 'running' || phase.kind === 'ended' ? phase.quick.habitId : null;
  const habit = useHabits((s) => (habitId ? s.habits.find((h) => h.id === habitId) : undefined));
  return { now, phase, habit };
}

const minutesWord = (n: number) => `${n} minute${n === 1 ? '' : 's'}`;

/** The sheet's frame: inert while it slides away, so a closing sheet never takes taps or counts as open. */
function Frame({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center lg:justify-end" role="presentation" inert={!present || undefined}>
      {children}
    </div>
  );
}

export function TimerSheet({ open, habitId }: { open: boolean; habitId: string | null }) {
  const reduce = useQuietMotion();
  const desktop = useIsDesktop();
  const titleId = useId();
  const { now, phase, habit: timerHabit } = useQuickTimer(reduce ? 1000 : 250);
  const asked = useHabits((s) => (habitId ? s.habits.find((h) => h.id === habitId) : undefined));
  const headsUpOn = useFocus((s) => s.headsUp ?? true);
  const setPrefs = useFocus((s) => s.setPrefs);
  const sessions = useFocus((s) => s.sessions);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const complete = useCompleteHabit();
  const navigate = useNavigate();
  // (the panel: focused when it opens, measured for the camera's framing)
  const panel = useFocusFirst(open);

  // What to show: the running or ended quick timer first (one timer at a time), else the choice for this task.
  const view: 'choose' | 'running' | 'ended' | 'other' | 'none' =
    phase.kind === 'running' || phase.kind === 'ended' ? phase.kind : phase.kind === 'other' ? 'other' : asked ? 'choose' : 'none';
  const habit: Habit | undefined = view === 'running' || view === 'ended' ? timerHabit : asked;
  const otherTask = phase.kind === 'running' && asked && asked.id !== phase.quick.habitId;

  // Closing: a running timer keeps running; an ended one is simply stopped (its minutes already count).
  const close = () => {
    if (view === 'ended') finishQuick();
    closeTool();
  };
  useLayer(open, { onEscape: close });
  useEffect(() => {
    if (open && view === 'none') closeTool();
  }, [open, view]);

  // Phones: the Today sheet rests (so the island shows above this panel) and the camera frames the companion in the
  // open space above the panel while it shows. Home may publish its own band meanwhile (the HUD grows a timer pill):
  // its top is kept, and the band goes back to Home's when the panel closes.
  useLayoutEffect(() => {
    if (!open || desktop) return;
    window.dispatchEvent(new Event(TODAY_REST_EVENT));
    let theirs = useStage.getState().band;
    let mine: typeof theirs = null;
    const apply = () => {
      // (its resting place, not where its slide-in has got to: the frame is the whole screen, so offsetTop is it)
      const top = panel.current?.offsetTop;
      if (!top) return;
      const t = theirs?.top ?? 0.12;
      mine = { top: t, bottom: Math.max(t + 0.18, top / window.innerHeight), left: 0, right: 1 };
      useStage.getState().setBand(mine);
    };
    const unsub = useStage.subscribe((st) => {
      if (st.band === mine) return;
      theirs = st.band;
      apply();
    });
    const t = window.setTimeout(apply, 60);
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply);
    if (panel.current) ro?.observe(panel.current);
    window.addEventListener('resize', apply);
    return () => {
      unsub();
      window.clearTimeout(t);
      ro?.disconnect();
      window.removeEventListener('resize', apply);
      useStage.getState().setBand(theirs);
    };
  }, [open, desktop, panel]);

  const checkOff = (el: HTMLElement) => {
    const id = finishQuick() ?? habit?.id;
    const h = useHabits.getState().habits.find((x) => x.id === id);
    if (h && !useHabits.getState().completions[completionKey(h.id, todayKey())]) complete(h, el);
    closeTool();
  };

  const color = habit ? CATEGORY_META[habit.category].color : '#BFE3A1';
  const ended = view === 'ended' && phase.kind === 'ended' ? sessions.find((s) => s.id === phase.quick.sessionId) : undefined;

  let body: ReactNode = null;
  if (view === 'choose' && habit) {
    body = (
      <>
        <p className="mt-1 text-[0.95rem] font-bold text-ink-soft">How long?</p>
        <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Timer length">
          {QUICK_MINUTES.map((m) => (
            <button
              key={m}
              type="button"
              aria-label={`Start a ${m}-minute timer`}
              onClick={() => {
                const res = startQuickTimer(habit.id, m, { volume: startVolume() });
                if (res.status === 'started') sayFocusLine('timerStart');
              }}
              className="flex min-h-20 flex-col items-center justify-center rounded-[1.25rem] bg-surface-2 ring-1 ring-line transition hover:bg-surface-3 active:scale-95 dark:bg-surface-3"
            >
              <span className="font-display text-[1.7rem] leading-none font-semibold text-ink tabular">{m}</span>
              <span className="mt-1 text-[0.78rem] font-bold text-ink-soft">minutes</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[0.84rem] font-semibold text-ink-soft">When it ends, you choose what happens next.</p>
      </>
    );
  } else if (view === 'running' && phase.kind === 'running') {
    const mins = minutesLeft(phase.remaining);
    body = (
      <>
        {otherTask && <p className="mt-1 rounded-2xl bg-surface-2 px-3 py-2 text-sm font-bold text-ink-soft">One timer at a time. This one is still running.</p>}
        <TimerDisc fraction={fractionLeft(phase.active, now)} color={color} size={desktop ? 196 : 176} className="mt-3 [@media(max-height:700px)]:size-[152px]">
          <div className="text-center" role="timer" aria-live="off" aria-label={`${minutesWord(mins)} left`}>
            <p className="font-display text-[2.6rem] leading-none font-semibold text-ink tabular">{mins}</p>
            <p className="mt-0.5 text-[0.74rem] font-extrabold text-ink-soft">{mins === 1 ? 'minute left' : 'minutes left'}</p>
          </div>
        </TimerDisc>
        <p className={clsx('mt-2 min-h-6 text-center text-[0.9rem] font-bold', phase.headsUp && headsUpOn ? 'text-[#7a5a12] dark:text-[#ffe08a]' : 'text-ink-soft')} aria-live="polite">
          {phase.headsUp && headsUpOn ? 'One minute left.' : `${petName} is working alongside you.`}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="lg" className="px-3" icon={<Check size={20} strokeWidth={3} />} onClick={(e) => checkOff(e.currentTarget)} aria-label={`Done: check off ${habit?.title ?? 'the task'}`}>
            Done
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="px-3"
            icon={<Square size={16} fill="currentColor" />}
            onClick={() => {
              finishQuick();
              closeTool();
            }}
          >
            Stop
          </Button>
        </div>
      </>
    );
  } else if (view === 'ended' && phase.kind === 'ended') {
    body = (
      <>
        <TimerDisc fraction={0} color={color} size={desktop ? 196 : 176} className="mt-3 [@media(max-height:700px)]:size-[152px]">
          <Check size={44} strokeWidth={3} className="text-[#337745] dark:text-lime" aria-hidden />
        </TimerDisc>
        <p className="mt-2 text-center font-display text-[1.25rem] font-semibold text-ink" aria-live="polite">
          {ended?.status === 'ended-early' ? 'The timer has stopped.' : `Your ${minutesWord(phase.quick.minutes)} ${phase.quick.minutes === 1 ? 'is' : 'are'} done.`}
        </p>
        {ended && ended.focusedMinutes > 0 && <p className="text-center text-[0.86rem] font-semibold text-ink-soft">That counts as {minutesWord(ended.focusedMinutes)} of focus.</p>}
        <div className="mt-3 flex flex-col gap-2">
          <Button
            size="lg"
            block
            data-autofocus
            icon={<Plus size={20} strokeWidth={3} />}
            onClick={() => addMinutes(ADD_MINUTES, { volume: startVolume() })}
          >
            Add {ADD_MINUTES} minutes
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button size="md" variant="secondary" className="px-3" icon={<Check size={18} strokeWidth={3} />} onClick={(e) => checkOff(e.currentTarget)} aria-label={`Done: check off ${habit?.title ?? 'the task'}`}>
              Done
            </Button>
            <Button size="md" variant="ghost" className="px-3" onClick={close}>
              Stop
            </Button>
          </div>
        </div>
      </>
    );
  } else if (view === 'other' && phase.kind === 'other') {
    body = (
      <>
        <p className="mt-1 text-[0.95rem] text-ink-soft">
          {phase.active.kind === 'break' ? 'A break timer is running.' : `A focus timer is running${phase.active.task ? `: ${phase.active.task}` : ''}.`} One timer at a time.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button
            size="md"
            className="px-3"
            onClick={() => {
              closeTool();
              navigate('/focus');
            }}
          >
            Open the timer
          </Button>
          <Button size="md" variant="secondary" className="px-3" onClick={closeTool}>
            Close
          </Button>
        </div>
      </>
    );
  }

  const kicker =
    view === 'running' && phase.kind === 'running'
      ? `${phase.quick.minutes}-minute timer`
      : view === 'ended'
        ? 'Timer done'
        : view === 'other'
          ? 'Timer'
          : 'Start a timer';

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && view !== 'none' && (
        <Frame key="timer">
          {/* a light layer: the island and the companion stay in view */}
          <motion.div className="absolute inset-0 bg-[rgba(20,32,26,0.14)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={habit ? `Timer for ${habit.title}` : 'Timer'}
            aria-describedby={titleId}
            tabIndex={-1}
            className="relative z-10 w-full max-w-lg rounded-t-[2rem] bg-surface px-5 pt-3 pb-[max(16px,var(--safe-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)] outline-none lg:mr-6 lg:mb-6 lg:w-[420px] lg:rounded-[2rem] lg:pb-5"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            <div className="mx-auto h-1.5 w-11 rounded-full bg-ink-faint/40 lg:hidden" aria-hidden />
            <div className="mt-2 flex items-start gap-3">
              {habit && (
                <span className="grid size-11 shrink-0 place-items-center rounded-[0.9rem]" style={{ background: `${color}55` }} aria-hidden>
                  <HabitIcon emoji={habit.emoji} size={34} />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p id={titleId} className="text-[0.78rem] font-extrabold text-ink-soft">
                  {kicker}
                </p>
                <h2 className="font-display text-[1.2rem] leading-snug font-semibold break-words text-ink">{habit?.title ?? 'Timer'}</h2>
              </div>
              <button
                type="button"
                aria-label={view === 'running' ? 'Close. The timer keeps running' : 'Close'}
                onClick={close}
                className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
              >
                <X size={22} />
              </button>
            </div>
            {body}
            {(view === 'choose' || view === 'running') && (
              <div className="mt-2 border-t border-line pt-1">
                <Toggle checked={headsUpOn} onChange={(on) => setPrefs({ headsUp: on })} label="Tell me when 1 minute is left" description="A soft sound and a note. No rush." />
              </div>
            )}
          </motion.div>
        </Frame>
      )}
    </AnimatePresence>,
    document.body,
  );
}
