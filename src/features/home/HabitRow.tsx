import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import clsx from 'clsx';
import { BatteryLow, ChevronDown, ListChecks, ListPlus, Pencil, Timer } from 'lucide-react';
import type { Habit } from '@/stores/habitStore';
import { useHabits } from '@/stores/habitStore';
import { completeHabit, undoHabit } from '@/game/services/habitService';
import { todayKey } from '@/game/services/progression';
import { HABIT_DEW, HABIT_XP, LOW_ENERGY_XP } from '@/game/rules/economy';
import { CATEGORY_META } from '@/features/habits/catalog';
import { sound } from '@/sound/soundEngine';
import { haptic, toast } from '@/design-system';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { burstAt, flyOrbs } from './flyOrb';
import { usePetLine } from './ThoughtBubble';
import { afterStepLine } from './petLines';
import { BigCheck, RewardChips } from './TodayBits';
import { editSteps, openTool, startTimerFor, todayTools, useTodayTools } from '@/features/focus/todayTools';
import { StepsEditorSlot } from '@/features/focus/TodaySlots';

export { CheckCircle } from './TodayBits';

export function useCompleteHabit() {
  const say = usePetLine();
  return (habit: Habit, el: HTMLElement | null, lowEnergy = false) => {
    // The toast's Undo must undo this day's step even if it's pressed just after the day rolls over (audit).
    const day = todayKey();
    const res = completeHabit(habit.id, { lowEnergy });
    if (res.status !== 'completed') return;
    const r = el?.getBoundingClientRect();
    const from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
    sound.play('habit_complete');
    haptic('success');
    burstAt(from.x, from.y);
    flyOrbs({ from, targetId: 'tc-xp-target', count: 3, color: '#9fe06a' });
    window.setTimeout(() => flyOrbs({ from, targetId: 'tc-dew-target', count: 1, color: '#6cc6f5' }), 160);
    say(afterStepLine(habit.category));
    toast({
      icon: habitToastIcon('🌱'),
      title: `+${res.xp} XP · +${res.dew} Dewdrop${res.dew === 1 ? '' : 's'}`,
      body: res.routineBonus ? 'Routine complete — bonus bloom!' : lowEnergy ? 'The tiny version counts. Nice.' : habit.title,
      actionLabel: 'Undo',
      onAction: () => {
        if (undoHabit(habit.id, { day })) sound.play('habit_undo');
      },
    });
  };
}

/** The row's helpers (focus batch): small pill buttons in its open panel. */
const toolChip =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-[0.84rem] font-bold text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-[0.97] dark:bg-black/20';

export function HabitRow({ habit, done, day }: { habit: Habit; done: boolean; day: string }) {
  const complete = useCompleteHabit();
  const [open, setOpen] = useState(false);
  const meta = CATEGORY_META[habit.category];
  const xp = HABIT_XP[habit.size];
  const stepChecks = useHabits((s) => s.stepChecks);
  const toggleStep = useHabits((s) => s.toggleStep);
  // "Pick one for me" highlights its pick; steps can be written right here in the row.
  const picked = useTodayTools((s) => s.picked === habit.id);
  const editing = useTodayTools((s) => s.editing === habit.id);
  // Only steps the habit still has count: an edit that removes or replaces steps leaves their old ids in today's
  // checks (the row read "3/2" and could never complete).
  const isStep = (id: string) => habit.steps.some((s) => s.id === id);
  const checked = (stepChecks[`${habit.id}:${day}`] ?? []).filter(isStep);
  // Every open task has helpers (steps, a timer); a done one keeps its steps list.
  const expandable = habit.steps.length > 0 || !done;

  return (
    <motion.li
      layout="position"
      transition={{ type: 'spring', stiffness: 380, damping: 34 }}
      className={clsx(
        'relative list-none rounded-[1.4rem] transition-[background-color,box-shadow] duration-300',
        picked ? 'ring-2 ring-[#d9a92e] dark:ring-[#c9a443] hc:ring-ink' : 'ring-1',
        done
          ? 'bg-[linear-gradient(180deg,#f0f9e4,#e5f3d3)] ring-[#cfe7b4] dark:bg-[linear-gradient(180deg,#1f3426,#1b2e21)] dark:ring-[#2f4a37]'
          : clsx(
              'bg-surface shadow-[0_1px_0_rgba(255,255,255,0.8)_inset,0_10px_22px_-18px_rgb(var(--tc-shadow)/0.55)] dark:bg-surface-2 dark:shadow-none',
              !picked && 'ring-line',
            ),
      )}
    >
      <div className="flex items-center gap-3 py-2 pr-1.5 pl-2.5">
        <div
          className={clsx(
            'relative grid size-12 shrink-0 place-items-center rounded-[1.1rem] shadow-[0_1px_0_rgba(255,255,255,0.7)_inset] transition-opacity',
            done && 'opacity-75',
          )}
          style={{ background: `${meta.color}55` }}
          aria-hidden
        >
          <HabitIcon emoji={habit.emoji} size={38} />
        </div>
        <button
          type="button"
          className="min-w-0 flex-1 py-1 text-left"
          onClick={() => {
            if (!expandable) return;
            if (!open) void todayTools.load(); // the helpers are ready by the time they're tapped
            setOpen((v) => !v);
          }}
          aria-expanded={expandable ? open : undefined}
          aria-label={expandable ? `${habit.title} — ${open ? 'hide' : 'show'} options` : undefined}
        >
          <p
            className={clsx(
              'truncate font-display text-[1.02rem] font-semibold transition-colors',
              done ? 'text-ink-soft line-through decoration-[#7bc043]/70 decoration-2' : 'text-ink',
            )}
          >
            {habit.title}
          </p>
          <span className="mt-1 flex items-center gap-1.5">
            <RewardChips xp={xp} dew={HABIT_DEW[habit.size]} done={done} />
            {habit.steps.length > 0 && (
              <span className="tabular text-[0.76rem] font-bold whitespace-nowrap text-ink-soft">
                {checked.length}/{habit.steps.length}
              </span>
            )}
            {!done && habit.lowEnergy && <BatteryLow size={15} className="shrink-0 text-ink-faint" aria-hidden />}
            {expandable && <ChevronDown size={16} className={clsx('shrink-0 text-ink-faint transition', open && 'rotate-180')} aria-hidden />}
          </span>
        </button>
        <BigCheck
          done={done}
          size={46}
          label={done ? `Uncheck ${habit.title}` : `Complete ${habit.title}`}
          onClick={(e) => {
            if (done) {
              undoHabit(habit.id);
              sound.play('habit_undo');
              haptic('light');
            } else {
              complete(habit, e.currentTarget);
            }
          }}
        />
      </div>
      <AnimatePresence initial={false}>
        {open && expandable && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            {habit.steps.length > 0 && (
              <ul className="px-4 pb-2">
                {habit.steps.map((s) => {
                  const on = checked.includes(s.id);
                  return (
                    <li key={s.id} className="list-none">
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center gap-3 text-left"
                        aria-pressed={on}
                        onClick={(e) => {
                          const next = toggleStep(habit.id, day, s.id).filter(isStep);
                          sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
                          if (!on && next.length === habit.steps.length && !done) complete(habit, e.currentTarget);
                        }}
                      >
                        <span className={clsx('grid size-7 place-items-center rounded-full ring-2', on ? 'bg-leaf text-white ring-leaf' : 'ring-line')}>
                          {on && '✓'}
                        </span>
                        <span className={clsx('font-semibold', on ? 'text-ink-faint line-through' : 'text-ink')}>{s.title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {!done && (
              <div className="flex flex-col gap-2 px-2.5 pb-2.5">
                {/* Break it down: step by step, or write the steps here */}
                {editing ? (
                  <StepsEditorSlot habitId={habit.id} />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {habit.steps.length > 0 ? (
                      <>
                        <button type="button" className={toolChip} onClick={() => openTool({ kind: 'steps', habitId: habit.id })} aria-label={`Step by step: ${habit.title}`}>
                          <ListChecks size={17} aria-hidden /> Step by step
                        </button>
                        <button type="button" className={toolChip} onClick={() => editSteps(habit.id)} aria-label={`Edit the steps of ${habit.title}`}>
                          <Pencil size={15} aria-hidden /> Edit steps
                        </button>
                      </>
                    ) : (
                      <button type="button" className={toolChip} onClick={() => editSteps(habit.id)} aria-label={`Add steps to ${habit.title}`}>
                        <ListPlus size={17} aria-hidden /> Add steps
                      </button>
                    )}
                  </div>
                )}
                {/* A quick timer: one tap starts it */}
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Timer for ${habit.title}`}>
                  <span className="flex items-center gap-1 pl-1 text-[0.8rem] font-bold text-ink-soft">
                    <Timer size={16} aria-hidden /> Timer
                  </span>
                  {[2, 5, 10].map((m) => (
                    <button key={m} type="button" className={clsx(toolChip, 'tabular px-3')} onClick={() => startTimerFor(habit.id, m)} aria-label={`Start a ${m}-minute timer for ${habit.title}`}>
                      {m} min
                    </button>
                  ))}
                </div>
              </div>
            )}
            {!done && habit.lowEnergy && (
              <div className="px-2.5 pb-2.5">
                <button
                  type="button"
                  aria-label={`Tiny version: ${habit.lowEnergy}`}
                  onClick={(e) => complete(habit, e.currentTarget, true)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-2xl bg-surface-2 px-3 text-left text-[0.84rem] font-bold text-ink-soft transition hover:bg-surface-3 active:scale-[0.98] dark:bg-black/20"
                >
                  <BatteryLow size={18} className="shrink-0" aria-hidden />
                  <span className="flex-1">
                    Low energy? Tiny version: <span className="text-ink">{habit.lowEnergy}</span>
                  </span>
                  <span className="rounded-full bg-[#e9f6da] px-2 py-1 text-[0.72rem] font-extrabold whitespace-nowrap text-[#3f7a2a] dark:bg-[#2d4d35] dark:text-lime">
                    +{LOW_ENERGY_XP} XP
                  </span>
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
