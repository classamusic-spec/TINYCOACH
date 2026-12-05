/**
 * Quick timers (focus batch): the sheet. Choose 2, 5 or 10 minutes; then (b9 time) the sun face shows the time left as
 * a picture (TimeFace.tsx: the sun travels its arc over the island, the band ahead of it is the time left), with the
 * minutes on its sky, while the companion works alongside (the 3D world's focus pose, the same as on the Focus screen).
 * "Show time as" (remembered, here and in Settings): the picture and the minutes, the picture only, or the minutes
 * only; screen readers always get the minutes. An optional heads-up one minute before the end (remembered). At the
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
import { showTimeAsOf, useFocus } from '@/stores/focusStore';
import { completionKey, useHabits, type Habit } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { todayKey } from '@/game/services/progression';
import { addMinutes, ADD_MINUTES, finishQuick, minutesLeft, quickPhase, QUICK_MINUTES, startQuickTimer } from './quickTimer';
import { minutesLabel } from './faceRules';
import { ShowTimeChoice, TimeShow } from './TimeFace';
import { TODAY_REST_EVENT } from './todayTools';
import { closeTool } from './toolActions';
import { sayFocusLine, startVolume, useQuietMotion, whileTimer } from './toolsShared';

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

/**
 * b9 time: the sun face's width (it keeps its shape): smaller on a short phone, so the running sheet stays as tall as the
 * disc's was (Mallow keeps its band above it) with "Show time as" added. In px: with larger text the words grow (the
 * face's own caption too) but the picture keeps its size, so the sheet grows no more than it must.
 */
const FACE_SIZE = 'w-[240px] max-w-full midphone:w-[216px] [@media(max-height:700px)]:w-[192px]';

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
  const { phase, habit: timerHabit } = useQuickTimer(reduce ? 1000 : 250);
  const asked = useHabits((s) => (habitId ? s.habits.find((h) => h.id === habitId) : undefined));
  const headsUpOn = useFocus((s) => s.headsUp ?? true);
  const showAs = useFocus(showTimeAsOf);
  const setPrefs = useFocus((s) => s.setPrefs);
  const choiceId = useId();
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

  // Phones: the Today sheet rests (so the island shows above this panel). (b4 r4, home: the panel is a Home card,
  // `data-home-card`, so Home frames the companion in the band above it, as for its other cards; its own band reached
  // under the panel on a short phone, over the companion's face)
  useLayoutEffect(() => {
    if (!open || desktop) return;
    window.dispatchEvent(new Event(TODAY_REST_EVENT));
  }, [open, desktop]);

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
                if (res.status === 'started') sayFocusLine('timerStart', whileTimer(res.active.id));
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
        <TimeShow
          as={showAs}
          leftMs={phase.remaining}
          plannedMs={phase.active.plannedMs}
          paused={phase.active.pausedAt !== null}
          stepped={reduce}
          label={minutesLabel(phase.remaining)}
          big={String(mins)}
          small={mins === 1 ? 'minute left' : 'minutes left'}
          className="mt-2"
          faceClassName={FACE_SIZE}
        />
        <p className={clsx('mt-1.5 min-h-6 text-center text-[0.9rem] font-bold', phase.headsUp && headsUpOn ? 'text-[#7a5a12] dark:text-[#ffe08a]' : 'text-ink-soft')} aria-live="polite">
          {phase.headsUp && headsUpOn ? 'One minute left.' : `${petName} is working alongside you.`}
        </p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <Button size="lg" className="px-3 [@media(max-height:700px)]:min-h-12" icon={<Check size={20} strokeWidth={3} />} onClick={(e) => checkOff(e.currentTarget)} aria-label={`Done: check off ${habit?.title ?? 'the task'}`}>
            Done
          </Button>
          <Button
            size="lg"
            variant="secondary"
            className="px-3 [@media(max-height:700px)]:min-h-12"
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
        <TimeShow as={showAs} leftMs={0} plannedMs={phase.quick.minutes * 60_000} ended stepped={reduce} label="" big="" small="" className="mt-2" faceClassName={FACE_SIZE} />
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
            data-home-card=""
            role="dialog"
            aria-modal="true"
            aria-label={habit ? `Timer for ${habit.title}` : 'Timer'}
            aria-describedby={titleId}
            tabIndex={-1}
            className="relative z-10 max-h-[calc(100dvh-var(--safe-top,0px)-96px)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[2rem] bg-surface px-5 pt-3 pb-[max(16px,var(--safe-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)] outline-none lg:mr-6 lg:mb-6 lg:w-[420px] lg:rounded-[2rem] lg:pb-5"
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
                {/* b9 time: how the time shows (the face above changes at once) */}
                <p id={choiceId} className="text-[0.8rem] leading-tight font-extrabold text-ink-soft">
                  Show time as
                </p>
                <ShowTimeChoice labelledBy={choiceId} className="mt-1.5 mb-0.5" />
              </div>
            )}
          </motion.div>
        </Frame>
      )}
    </AnimatePresence>,
    document.body,
  );
}
