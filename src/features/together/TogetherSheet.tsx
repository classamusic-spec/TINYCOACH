/**
 * "Do it together" (batch b7): the session's sheet. A light layer over the island, like the quick timer's (a Home card,
 * so on phones the camera frames Mallow in the band above it while it does its small version of your task):
 *
 * - what Mallow is doing, in plain words ("Mallow is sweeping its doorstep.");
 * - the task's steps, one at a time, if it has any ("Done, next step"; ticking the last one is "We did it");
 * - a gentle timer, if you want one: Just company (the start), 2, 5, 10 or 25 minutes; its end changes nothing; (b9
 *   time) it shows as "Show time as" says: the small sun face and the minutes, the face only, or the minutes only;
 * - **We did it** (checks the task off, with the normal tiny-step moment), **Just the tiny version**, and **Not now**.
 *   On a low-energy day the tiny version comes first.
 *
 * Close, Escape or a tap beside it only closes the sheet: the session goes on (a pill in the HUD brings it back). It
 * asks nothing and never says anything about stopping. Asking for another task while one runs shows the running one,
 * with "Switch to …".
 */
import { useEffect, useId, useLayoutEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { BatteryLow, Check, Repeat, X } from 'lucide-react';
import { Button, useFocusFirst, useLayer } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { CATEGORY_META } from '@/features/habits/catalog';
import { useCompleteHabit } from '@/features/home/HabitRow';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useTogether } from '@/stores/togetherStore';
import { useEnergy } from '@/stores/energyStore';
import { todayKey } from '@/game/services/progression';
import type { MimicVariant } from '@/game/rules/together';
import { useClock } from '@/features/focus/TimerSheet';
import { minutesLabel, showsMinutes, showsPicture } from '@/features/focus/faceRules';
import { MiniSunFace, useShowTimeAs } from '@/features/focus/TimeFace';
import { currentStep, stepLead, stepsKey, tickCurrentStep, ticked } from '@/features/focus/steps';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';
import { closeTool } from '@/features/focus/toolActions';
import { toolSound, useQuietMotion } from '@/features/focus/toolsShared';
import { chooseTimer, endTogether, mimicNow, switchTogether } from './actions';
import { finishOrder, minutesLeft, phaseOf, TOGETHER_MINUTES, type TogetherEnd } from './session';

/** What Mallow is doing, in plain words (interface copy: "Mallow is … ."). */
export const MIMIC_DOING: Readonly<Record<MimicVariant, string>> = {
  cup: 'sipping dew from a little cup',
  berry: 'nibbling a berry',
  stretch: 'stretching and hopping',
  glow: 'taking slow, glowing breaths',
  sway: 'swaying slowly',
  hum: 'humming to itself',
  rest: 'lying in the grass',
  broom: 'sweeping its doorstep',
  pebbles: 'stacking pebbles',
  letters: 'sorting leaf letters',
  snail: 'patting the snail',
  read: 'reading a leaf',
  write: 'writing on a leaf',
  letter: 'writing a little letter',
  paint: 'painting with a petal',
  wash: 'washing its leaves with dew',
};

/** The sheet's frame: inert while it slides away, so a closing sheet never takes taps or counts as open. */
function Frame({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center lg:justify-end" role="presentation" inert={!present || undefined}>
      {children}
    </div>
  );
}

const chip =
  'flex min-h-11 min-w-0 flex-col items-center justify-center rounded-[1rem] px-1 py-0.5 text-center leading-tight font-bold ring-1 transition active:scale-[0.97]';
const chipOff = 'bg-surface-2 text-ink ring-line hover:bg-surface-3 dark:bg-surface-3';
const chipOn = 'bg-[#e9f6da] text-[#2f6a2a] ring-2 ring-[#8cc46a] dark:bg-[#2d4d35] dark:text-lime dark:ring-lime/60 hc:ring-ink';

export function TogetherSheet({ open, habitId }: { open: boolean; habitId: string | null }) {
  const reduce = useQuietMotion();
  const desktop = useIsDesktop();
  const titleId = useId();
  const now = useClock(1000);
  const session = useTogether((s) => s.session);
  const habit = useHabits((s) => (session ? s.habits.find((h) => h.id === session.habitId) : undefined));
  const asked = useHabits((s) => (habitId ? s.habits.find((h) => h.id === habitId) : undefined));
  const day = todayKey(new Date(now));
  const checks = useHabits((s) => (session ? s.stepChecks[stepsKey(session.habitId, day)] : undefined));
  const low = useEnergy((s) => s.days[day] === 'low');
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const showAs = useShowTimeAs();
  const complete = useCompleteHabit();
  const panel = useFocusFirst(open);
  const view: 'session' | 'none' = session && habit ? 'session' : 'none';
  // asked for another task while this one runs: one at a time (the sheet offers to switch)
  const other = view === 'session' && asked && habit && asked.id !== habit.id ? asked : null;

  useLayer(open, { onEscape: closeTool });
  useEffect(() => {
    if (open && view === 'none') closeTool();
  }, [open, view]);
  // Phones: the Today sheet rests, so the island shows above this panel (a Home card: the camera frames Mallow above it)
  useLayoutEffect(() => {
    if (!open || desktop) return;
    window.dispatchEvent(new Event(TODAY_REST_EVENT));
  }, [open, desktop]);

  const finish = (how: TogetherEnd, el: HTMLElement) => {
    const out = endTogether(how);
    if (out) complete(out.habit, el, out.lowEnergy);
    closeTool();
  };

  let body: ReactNode = null;
  if (view === 'session' && habit && session) {
    const phase = phaseOf(session, now);
    const mimic = mimicNow(now);
    const doing = mimic && !mimic.still ? `${petName} is ${MIMIC_DOING[mimic.variant]}.` : `${petName} is keeping you company.`;
    const steps = habit.steps;
    const checked = ticked(habit, checks);
    const i = currentStep(steps, checked);
    const step = i >= 0 ? steps[i]! : null;
    const order = finishOrder(low);
    // (the first choice full width; the other beside "Not now": the sheet stays short enough to leave Mallow in view on
    // a 390×664 phone, steps and all)
    const finishButton = (how: TogetherEnd, first: boolean) =>
      how === 'done' ? (
        <Button
          key="done"
          size="md"
          variant={first ? 'primary' : 'secondary'}
          block
          className={clsx(!first && 'px-2', '[@media(max-height:600px)]:min-h-11')}
          icon={<Check size={19} strokeWidth={3} />}
          onClick={(e) => finish('done', e.currentTarget)}
          aria-label={`We did it: check off ${habit.title}`}
        >
          We did it
        </Button>
      ) : (
        <Button
          key="tiny"
          size="md"
          variant={first ? 'sun' : 'secondary'}
          block
          icon={first ? <BatteryLow size={19} className="[@media(max-height:600px)]:hidden" /> : undefined}
          onClick={(e) => finish('tiny', e.currentTarget)}
          aria-label={habit.lowEnergy ? `Just the tiny version: ${habit.lowEnergy}` : 'Just the tiny version'}
          className={clsx('min-w-0 flex-col !gap-0 py-1 leading-tight [@media(max-height:600px)]:min-h-11 [@media(max-height:600px)]:py-0.5', !first && 'px-2 text-[0.92rem]')}
        >
          <span className="max-w-full truncate">{first ? 'Just the tiny version' : 'Tiny version'}</span>
          {habit.lowEnergy && <span className="max-w-full truncate text-[0.76rem] font-bold opacity-80">{habit.lowEnergy}</span>}
        </Button>
      );
    body = (
      <>
        {other && (
          <div className="mt-2 rounded-2xl bg-surface-2 px-3 py-2 dark:bg-surface-3">
            <p className="text-sm font-bold text-ink-soft">One at a time. This one is still going.</p>
            <Button size="sm" variant="secondary" className="mt-1.5 max-w-full" icon={<Repeat size={16} />} onClick={() => switchTogether(other.id)}>
              <span className="truncate">Switch to {other.title}</span>
            </Button>
          </div>
        )}
        <p className="mt-1.5 text-[0.92rem] font-bold text-ink-soft [@media(max-height:600px)]:mt-1 [@media(max-height:600px)]:text-[0.86rem]" aria-live="polite">
          {doing}
        </p>
        {step && (
          <div className="mt-2.5 flex items-center gap-2 rounded-[1.25rem] bg-[linear-gradient(160deg,#ecf8dc,#d9efbf)] py-2 pr-2 pl-3.5 [@media(max-height:600px)]:mt-2 [@media(max-height:600px)]:py-1 ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:ring-[#335239]">
            <div className="min-w-0 flex-1">
              <p className="text-[0.78rem] font-extrabold text-[#3f7a2a] dark:text-lime">
                {stepLead(i, steps.length)} · step {i + 1} of {steps.length}
              </p>
              <p className="font-display text-[1.12rem] leading-tight font-semibold break-words text-ink [@media(max-height:600px)]:text-[1.02rem]" aria-live="polite">
                {step.title}
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0 px-3"
              data-autofocus=""
              sfx={false}
              icon={<Check size={18} strokeWidth={3} />}
              aria-label={i === steps.length - 1 ? 'Done, that was the last step' : 'Done, next step'}
              onClick={(e) => {
                const el = e.currentTarget;
                const { finished } = tickCurrentStep(habit, day);
                toolSound('tick');
                if (finished) finish('done', el);
              }}
            >
              {/* (the accessible name says which step; the lead above says "Last") */}
              Done
            </Button>
          </div>
        )}
        <div className="mt-2.5 [@media(max-height:600px)]:mt-2" role="group" aria-label="A gentle timer">
          {phase.kind === 'timing' ? (
            <div className="flex items-center gap-3">
              {/* b9 time: the small sun face and/or the minutes, as chosen; the timer's name always says the minutes */}
              <div className="flex min-w-0 flex-1 items-center gap-3" role="timer" aria-live="off" aria-label={minutesLabel(phase.remaining)}>
                {showsPicture(showAs) && <MiniSunFace leftMs={phase.remaining} plannedMs={phase.timer.minutes * 60_000} stepped={reduce} />}
                <p className="min-w-0 flex-1 text-[0.95rem] font-bold text-ink">
                  {showsMinutes(showAs) ? (
                    <>
                      <span className="tabular">{minutesLeft(phase.remaining)}</span> {minutesLeft(phase.remaining) === 1 ? 'minute left' : 'minutes left'}
                    </>
                  ) : (
                    'The timer is on.'
                  )}
                </p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => chooseTimer(null)}>
                Stop the timer
              </Button>
            </div>
          ) : (
            <>
              <p className="text-[0.8rem] font-extrabold text-ink-soft">
                {phase.kind === 'timer-done' ? `The timer is done. ${petName} is still here.` : 'A gentle timer, if you like'}
              </p>
              {/* one row at every width: "Just company", then the minutes (a number, "min" under it); each minute at least
                  44 px wide at 320 px, even at 130 % text (the panel's padding and the gap shrink a little at 360 px and below) */}
              <div className="mt-1.5 grid grid-cols-[1.8fr_repeat(4,minmax(0,1fr))] gap-1 min-[361px]:gap-1.5 [@media(max-height:600px)]:mt-1">
                <button
                  type="button"
                  className={clsx(chip, 'text-[0.84rem]', phase.kind === 'company' ? chipOn : chipOff)}
                  aria-pressed={phase.kind === 'company'}
                  aria-label="No timer, just company"
                  onClick={() => phase.kind !== 'company' && chooseTimer(null)}
                >
                  Just company
                </button>
                {TOGETHER_MINUTES.map((m) => (
                  <button key={m} type="button" className={clsx(chip, chipOff)} aria-pressed={false} aria-label={`A ${m}-minute timer`} onClick={() => chooseTimer(m)}>
                    <span className="font-display text-[1.05rem] font-semibold text-ink tabular">{m}</span>
                    <span className="text-[0.7rem] font-extrabold text-ink-soft">min</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="mt-3 flex flex-col gap-2 [@media(max-height:600px)]:mt-2 [@media(max-height:600px)]:gap-1.5">
          {finishButton(order[0]!, true)}
          <div className="grid grid-cols-2 gap-2">
            {finishButton(order[1]!, false)}
            <Button size="md" variant="ghost" className="px-2 [@media(max-height:600px)]:min-h-11" onClick={() => finish('not-now', document.body)} aria-label="Not now: stop doing it together">
              Not now
            </Button>
          </div>
        </div>
      </>
    );
  }

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && view === 'session' && habit && (
        <Frame key="together">
          {/* a light layer: the island and Mallow stay in view */}
          <motion.div className="absolute inset-0 bg-[rgba(20,32,26,0.12)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeTool} />
          <motion.div
            ref={panel}
            data-home-card=""
            role="dialog"
            aria-modal="true"
            aria-label={`Doing ${habit.title} together`}
            aria-describedby={titleId}
            tabIndex={-1}
            className="relative z-10 max-h-[calc(100dvh-var(--safe-top,0px)-96px)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[2rem] bg-surface px-4 pt-3 min-[361px]:px-5 pb-[max(16px,var(--safe-bottom))] [@media(max-height:600px)]:pt-2.5 [@media(max-height:600px)]:pb-[max(12px,var(--safe-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)] outline-none lg:mr-6 lg:mb-6 lg:w-[420px] lg:rounded-[2rem] lg:pb-5"
            initial={reduce ? { opacity: 0 } : { y: '100%' }}
            animate={reduce ? { opacity: 1 } : { y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
          >
            <div className="mx-auto h-1.5 w-11 rounded-full bg-ink-faint/40 lg:hidden" aria-hidden />
            <div className="mt-2 flex items-start gap-3 [@media(max-height:600px)]:mt-1.5 [@media(max-height:600px)]:items-center [@media(max-height:600px)]:gap-2.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-[0.9rem] [@media(max-height:600px)]:size-9" style={{ background: `${CATEGORY_META[habit.category].color}55` }} aria-hidden>
                <HabitIcon emoji={habit.emoji} size={34} className="[@media(max-height:600px)]:size-[29px]" />
              </span>
              <div className="min-w-0 flex-1">
                <p id={titleId} className="text-[0.78rem] font-extrabold text-ink-soft">
                  Doing it together
                </p>
                <h2 className="font-display text-[1.2rem] leading-snug font-semibold break-words text-ink [@media(max-height:600px)]:text-[1.05rem] [@media(max-height:600px)]:leading-tight">{habit.title}</h2>
              </div>
              <button
                type="button"
                aria-label={`Close. ${petName} keeps you company`}
                onClick={closeTool}
                className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
              >
                <X size={22} />
              </button>
            </div>
            {body}
          </motion.div>
        </Frame>
      )}
    </AnimatePresence>,
    document.body,
  );
}
