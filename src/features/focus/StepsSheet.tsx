/**
 * "Step by step" (focus batch): a habit's steps one at a time, the current one large ("First: open the dishwasher").
 * "Done, next step" ticks it and shows the next; Undo unticks the last one. Ticking the last step finishes the task;
 * so does "The whole task is done". After the first step, "That's enough for now" finishes it as the tiny version:
 * starting is the win. Nothing is lost by closing halfway — ticked steps stay ticked for today.
 * A habit without steps gets the inline editor here first.
 */
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Check, Timer, Undo2 } from 'lucide-react';
import { Button, Sheet } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { useHabits } from '@/stores/habitStore';
import { useCompleteHabit } from '@/features/home/HabitRow';
import { useToday } from '@/features/home/useToday';
import { canStopHere, currentStep, stepLead, stepsKey, tickCurrentStep, ticked, untickLastStep } from './steps';
import { StepsEditor } from './StepsEditor';
import { openTool } from './todayTools';
import { closeTool } from './toolActions';
import { sayFocusLine, toolSound, useQuietMotion } from './toolsShared';

export function StepsSheet({ open, habitId }: { open: boolean; habitId: string }) {
  const today = useToday();
  const habit = useHabits((s) => s.habits.find((h) => h.id === habitId));
  const checks = useHabits((s) => s.stepChecks[stepsKey(habitId, today.day)]);
  // A habit without steps starts with writing them (and stays there until "Done editing steps").
  const [writing, setWriting] = useState(() => !habit?.steps.length);
  const complete = useCompleteHabit();
  const reduce = useQuietMotion();
  const primary = useRef<HTMLButtonElement>(null);
  const title = 'Step by step';
  if (!habit) return <Sheet open={false} onClose={closeTool} title={title}>{null}</Sheet>;

  const done = today.isDone(habit);
  const checked = ticked(habit, checks);
  const i = currentStep(habit.steps, checked);
  const n = habit.steps.length;
  const step = i >= 0 ? habit.steps[i]! : null;

  const finish = (el: HTMLElement, tiny: boolean) => {
    complete(habit, el, tiny);
    closeTool();
  };

  return (
    <Sheet open={open} onClose={closeTool} title={title}>
      <div className="flex items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-[1rem] bg-surface-2" aria-hidden>
          <HabitIcon emoji={habit.emoji} size={38} />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg leading-snug font-semibold text-ink">{habit.title}</p>
          {n > 0 && (
            <p className="tabular text-sm font-bold text-ink-soft">
              {i === -1 ? `All ${n} steps done` : `Step ${i + 1} of ${n}`}
            </p>
          )}
        </div>
      </div>

      {n === 0 || writing ? (
        <div className="mt-3">
          <p className="text-[0.95rem] text-ink-soft">Break it into small steps. You do them one at a time.</p>
          <StepsEditor habitId={habit.id} onDone={() => (n ? setWriting(false) : closeTool())} />
        </div>
      ) : (
        <>
          {/* progress: one dot per step */}
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {habit.steps.map((s) => (
              <span key={s.id} className={clsx('h-2 flex-1 rounded-full', checked.includes(s.id) ? 'bg-[#4c9a5e] dark:bg-lime' : 'bg-surface-3 hc:bg-ink-faint')} />
            ))}
          </div>
          <div className="mt-4 min-h-[6.5rem] rounded-[1.5rem] bg-[linear-gradient(160deg,#ecf8dc,#d9efbf)] p-4 ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:ring-[#335239]" aria-live="polite">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={step?.id ?? (done ? 'done' : 'all')}
                initial={reduce ? { opacity: 0 } : { opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={reduce ? { opacity: 0 } : { opacity: 0, x: -24 }}
                transition={{ duration: 0.2 }}
              >
                {step ? (
                  <>
                    <p className="text-sm font-extrabold text-[#3f7a2a] dark:text-lime">{stepLead(i, n)}:</p>
                    <p className="mt-0.5 font-display text-[1.6rem] leading-tight font-semibold break-words text-ink">{step.title}</p>
                  </>
                ) : (
                  <p className="font-display text-[1.35rem] leading-tight font-semibold text-ink">
                    {done ? 'This task is done for today.' : 'Every step is ticked.'}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {step && !done && (
              <Button
                ref={primary}
                size="lg"
                block
                data-autofocus
                sfx={false}
                icon={<Check size={22} strokeWidth={3} />}
                onClick={(e) => {
                  const el = e.currentTarget;
                  const { finished } = tickCurrentStep(habit, today.day);
                  toolSound('tick');
                  if (finished) {
                    sayFocusLine('allSteps');
                    finish(el, false);
                  } else if (i === 0) sayFocusLine('firstStep');
                }}
              >
                {i === n - 1 ? 'Done, that was the last step' : 'Done, next step'}
              </Button>
            )}
            {!step && !done && (
              <Button size="lg" block data-autofocus onClick={(e) => finish(e.currentTarget, false)}>
                Mark the task done
              </Button>
            )}
            {!done && canStopHere(habit.steps, checked) && (
              <Button size="md" variant="sun" block onClick={(e) => finish(e.currentTarget, true)}>
                That’s enough for now
              </Button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <Button
                size="md"
                variant="secondary"
                className="px-3"
                icon={<Undo2 size={18} />}
                disabled={checked.length === 0}
                sfx={false}
                onClick={() => {
                  untickLastStep(habit, today.day);
                  toolSound('untick');
                  primary.current?.focus();
                }}
              >
                Undo
              </Button>
              {step && !done ? (
                <Button size="md" variant="secondary" className="px-3" onClick={(e) => finish(e.currentTarget, false)}>
                  Whole task done
                </Button>
              ) : (
                <Button size="md" variant="secondary" className="px-3" onClick={closeTool}>
                  Close
                </Button>
              )}
            </div>
            {!done && (
              <Button size="sm" variant="ghost" icon={<Timer size={18} />} onClick={() => openTool({ kind: 'timer', habitId: habit.id })}>
                Start a timer for this
              </Button>
            )}
            {canStopHere(habit.steps, checked) && !done && (
              <p className="text-center text-[0.8rem] font-semibold text-ink-soft">“That’s enough for now” counts as the tiny version.</p>
            )}
          </div>
        </>
      )}
    </Sheet>
  );
}
