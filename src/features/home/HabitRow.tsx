import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import clsx from 'clsx';
import { BatteryLow, ChevronDown } from 'lucide-react';
import type { Habit } from '@/stores/habitStore';
import { completionKey, useHabits } from '@/stores/habitStore';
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
import { useTodayTools } from '@/features/focus/todayTools';
import { Extra } from '@/features/focus/TodaySlots';
// plants: the habit's plant on its row (a lazy sticker on the icon tile's corner)
import { PlantChipSlot } from '@/features/plants/PlantChipSlot';
import { isUnlocked } from '@/features/disclosure/unlocks';
// b7 energy: on a low day the tiny version is the task, the full version a tap away (features/energy/rules.ts)
import { taskShown } from '@/features/energy/rules';
import { useEnergyOn } from '@/stores/energyStore';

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
      // (Dewdrops appear with the wardrobe, as on Today's chips: before it, the toast names only the XP)
      title: isUnlocked('wardrobe') ? `+${res.xp} XP · +${res.dew} Dewdrop${res.dew === 1 ? '' : 's'}` : `+${res.xp} XP`,
      body: res.routineBonus ? 'Routine complete — bonus bloom!' : lowEnergy ? 'The tiny version counts. Nice.' : habit.title,
      actionLabel: 'Undo',
      onAction: () => {
        if (undoHabit(habit.id, { day })) sound.play('habit_undo');
      },
    });
  };
}

/** Steps ticked so far, as small dots (a picture, not a count); screen readers hear the count. */
function StepDots({ done, total }: { done: number; total: number }) {
  return (
    <span className="flex items-center gap-1" role="img" aria-label={`${done} of ${total} steps done`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={clsx('size-2 rounded-full', i < done ? 'bg-[#4f9a3c] dark:bg-lime hc:bg-ink' : 'bg-ink-faint/35 ring-1 ring-ink-faint/30')} />
      ))}
    </span>
  );
}

export function HabitRow({ habit, done, day }: { habit: Habit; done: boolean; day: string }) {
  const complete = useCompleteHabit();
  const [open, setOpen] = useState(false);
  const meta = CATEGORY_META[habit.category];
  const xp = HABIT_XP[habit.size];
  const stepChecks = useHabits((s) => s.stepChecks);
  const toggleStep = useHabits((s) => s.toggleStep);
  // "Pick one for me" highlights its pick; while its steps are written inline they show once, in the editor (focus batch).
  const picked = useTodayTools((s) => s.picked === habit.id);
  const editing = useTodayTools((s) => s.editing === habit.id);
  // Only steps the habit still has count: an edit that removes or replaces steps leaves their old ids in today's
  // checks (the row read "3/2" and could never complete).
  const isStep = (id: string) => habit.steps.some((s) => s.id === id);
  const checked = (stepChecks[`${habit.id}:${day}`] ?? []).filter(isStep);
  // Every open task has helpers (steps, a timer); a done one keeps its steps list.
  const expandable = habit.steps.length > 0 || !done;
  // b7 energy: what the row shows as the task (the tiny version on a low day; once done, what was done)
  const energy = useEnergyOn(day);
  const completion = useHabits((s) => (done ? (s.completions[completionKey(habit.id, day)] ?? null) : null));
  const task = taskShown(habit, energy, completion);

  return (
    <motion.li
      data-picked={picked || undefined}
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
        <PlantChipSlot habit={habit} />
        <button
          type="button"
          className="min-w-0 flex-1 py-[5px] text-left"
          onClick={() => expandable && setOpen((v) => !v)}
          aria-expanded={expandable ? open : undefined}
          aria-label={expandable ? `${task.tiny ? `${task.title}, the tiny version of ${habit.title}` : habit.title} — ${open ? 'hide' : 'show'} options` : undefined}
        >
          {/* (b7 fix-layout: up to two lines, then cut short: on a low day this is the tiny version, the task itself, and a
              narrow phone cut it mid-sentence. One line where it fits, as tall as before: the snug lines' 2 px are in the
              button's padding) */}
          <p
            className={clsx(
              'line-clamp-2 font-display text-[1.02rem] leading-snug font-semibold break-words transition-colors',
              done ? 'text-ink-soft line-through decoration-[#7bc043]/70 decoration-2' : 'text-ink',
            )}
          >
            {task.title}
          </p>
          {/* b4/home: fewer numbers on Home rows — what a step gives shows once it's done (its options say it before);
              steps show as dots only once one is ticked (never "0/3") */}
          <span className="mt-1 flex min-h-5 items-center gap-1.5">
            {done && <RewardChips xp={task.tiny ? LOW_ENERGY_XP : xp} dew={task.tiny ? HABIT_DEW.tiny : HABIT_DEW[habit.size]} done />}
            {!done && checked.length > 0 && <StepDots done={checked.length} total={habit.steps.length} />}
            {!done && habit.lowEnergy && <BatteryLow size={15} className="shrink-0 text-ink-faint" aria-hidden />}
            {/* b7 energy: a low day's row says it is the tiny version (the full one is in its options) */}
            {!done && task.tiny && <span className="text-[0.74rem] font-bold text-ink-soft">Tiny version</span>}
            {expandable && <ChevronDown size={16} className={clsx('shrink-0 text-ink-faint transition', open && 'rotate-180')} aria-hidden />}
          </span>
        </button>
        <BigCheck
          done={done}
          size={46}
          label={done ? `Uncheck ${task.title}` : `Complete ${task.title}`}
          onClick={(e) => {
            if (done) {
              undoHabit(habit.id);
              sound.play('habit_undo');
              haptic('light');
            } else {
              complete(habit, e.currentTarget, task.tiny);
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
            {habit.steps.length > 0 && !editing && (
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
            {/* b4/home: what it gives, here rather than on the row at rest */}
            {!done && (
              <p className="flex flex-wrap items-center gap-1.5 px-4 pb-2 text-[0.8rem] font-bold text-ink-soft">
                When it’s done: <RewardChips xp={task.tiny ? LOW_ENERGY_XP : xp} dew={task.tiny ? HABIT_DEW.tiny : HABIT_DEW[habit.size]} />
              </p>
            )}
            {/* focus batch: break it down (its steps) and a quick timer; (b7) "Do it together" first */}
            {!done && <Extra name="RowTools" props={{ habit }} h={158} />}
            {/* the other version, a tap away: the tiny one (b7 energy: on a low day, the full one: the tiny one is the row's) */}
            {!done && habit.lowEnergy && (
              <div className="px-2.5 pb-2.5">
                <button
                  type="button"
                  aria-label={task.tiny ? `Full version: ${habit.title}` : `Tiny version: ${habit.lowEnergy}`}
                  onClick={(e) => complete(habit, e.currentTarget, !task.tiny)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-2xl bg-surface-2 px-3 text-left text-[0.84rem] font-bold text-ink-soft transition hover:bg-surface-3 active:scale-[0.98] dark:bg-black/20"
                >
                  {!task.tiny && <BatteryLow size={18} className="shrink-0" aria-hidden />}
                  <span className="flex-1">
                    {task.tiny ? 'Full version' : 'Low energy? Tiny version'}: <span className="text-ink">{task.tiny ? habit.title : habit.lowEnergy}</span>
                  </span>
                  <span className="rounded-full bg-[#e9f6da] px-2 py-1 text-[0.72rem] font-extrabold whitespace-nowrap text-[#3f7a2a] dark:bg-[#2d4d35] dark:text-lime">
                    +{task.tiny ? xp : LOW_ENERGY_XP} XP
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
