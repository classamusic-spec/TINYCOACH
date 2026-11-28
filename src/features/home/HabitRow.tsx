import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import clsx from 'clsx';
import { BatteryLow, ChevronRight } from 'lucide-react';
import type { Habit } from '@/stores/habitStore';
import { useHabits } from '@/stores/habitStore';
import { completeHabit, undoHabit } from '@/game/services/habitService';
import { HABIT_DEW, HABIT_XP, LOW_ENERGY_XP } from '@/game/rules/economy';
import { CATEGORY_META } from '@/features/habits/catalog';
import { sound } from '@/sound/soundEngine';
import { haptic, toast } from '@/design-system';
import { burstAt, flyOrbs } from './flyOrb';
import { usePetLine } from './ThoughtBubble';
import { AFTER_STEP, pick } from './petLines';

export function CheckCircle({ done, size = 48, color = '#5fb04a' }: { done: boolean; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <circle cx="24" cy="24" r="21" fill={done ? color : 'transparent'} stroke={done ? color : 'currentColor'} strokeWidth="3" opacity={done ? 1 : 0.28} />
      <motion.path
        d="M14 25 L21 32 L35 17"
        fill="none"
        stroke="#fff"
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={false}
        animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }}
        transition={{ duration: 0.32, ease: 'easeOut' }}
      />
    </svg>
  );
}

export function useCompleteHabit() {
  const say = usePetLine();
  return (habit: Habit, el: HTMLElement | null, lowEnergy = false) => {
    const res = completeHabit(habit.id, { lowEnergy });
    if (res.status !== 'completed') return;
    const r = el?.getBoundingClientRect();
    const from = r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
    sound.play('habit_complete');
    haptic('success');
    burstAt(from.x, from.y);
    flyOrbs({ from, targetId: 'tc-xp-target', count: 3, color: '#9fe06a' });
    window.setTimeout(() => flyOrbs({ from, targetId: 'tc-dew-target', count: 1, color: '#6cc6f5' }), 160);
    say(pick(AFTER_STEP));
    toast({
      icon: '🌱',
      title: `+${res.xp} XP · +${res.dew} Dewdrop${res.dew === 1 ? '' : 's'}`,
      body: res.routineBonus ? 'Routine complete — bonus bloom!' : lowEnergy ? 'Low-energy version counts. Nice.' : habit.title,
      actionLabel: 'Undo',
      onAction: () => {
        undoHabit(habit.id);
        sound.play('habit_undo');
      },
    });
  };
}

export function HabitRow({ habit, done, day, compact }: { habit: Habit; done: boolean; day: string; compact?: boolean }) {
  const complete = useCompleteHabit();
  const [open, setOpen] = useState(false);
  const meta = CATEGORY_META[habit.category];
  const xp = HABIT_XP[habit.size];
  const stepChecks = useHabits((s) => s.stepChecks);
  const toggleStep = useHabits((s) => s.toggleStep);
  const checked = stepChecks[`${habit.id}:${day}`] ?? [];

  return (
    <motion.li
      layout
      className={clsx(
        'relative list-none rounded-[1.35rem] ring-1 transition-colors',
        done ? 'bg-[linear-gradient(180deg,#f1f9e6,#e7f4d6)] ring-[#cfe7b4] dark:bg-[linear-gradient(180deg,#203527,#1c2f22)] dark:ring-[#2f4a37]' : 'bg-surface ring-line',
      )}
    >
      <div className="flex items-center gap-3 p-2.5 pr-2">
        <div
          className="grid size-12 shrink-0 place-items-center rounded-2xl text-2xl shadow-[0_1px_0_rgba(255,255,255,0.7)_inset]"
          style={{ background: `${meta.color}55` }}
          aria-hidden
        >
          {habit.emoji}
        </div>
        <button
          type="button"
          className="min-w-0 flex-1 text-left"
          onClick={() => habit.steps.length && setOpen((v) => !v)}
          aria-expanded={habit.steps.length ? open : undefined}
        >
          <p className={clsx('truncate font-display text-[1.02rem] font-semibold', done ? 'text-ink-soft' : 'text-ink')}>{habit.title}</p>
          <p className="mt-0.5 flex items-center gap-2 text-[0.8rem] font-bold text-ink-faint">
            <span className={clsx('rounded-full px-2 py-0.5', done ? 'bg-[#d6ecbf] text-[#3f7a2a] dark:bg-[#2f4a37] dark:text-lime' : 'bg-surface-2 text-ink-soft')}>
              +{xp} XP
            </span>
            {!compact && <span className="truncate">{meta.label}</span>}
            {habit.steps.length > 0 && (
              <span className="flex items-center gap-0.5 text-ink-soft">
                {checked.length}/{habit.steps.length} steps
                <ChevronRight size={14} className={clsx('transition', open && 'rotate-90')} />
              </span>
            )}
          </p>
        </button>
        {!done && habit.lowEnergy && (
          <button
            type="button"
            title={`Low energy? ${habit.lowEnergy} (+${LOW_ENERGY_XP} XP)`}
            aria-label={`Low-energy version: ${habit.lowEnergy}`}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-faint hover:bg-surface-2 hover:text-ink-soft"
            onClick={(e) => complete(habit, e.currentTarget, true)}
          >
            <BatteryLow size={20} />
          </button>
        )}
        <button
          type="button"
          aria-pressed={done}
          aria-label={done ? `Uncheck ${habit.title}` : `Complete ${habit.title}`}
          className={clsx('grid size-14 shrink-0 place-items-center rounded-full transition active:scale-90', done ? 'text-[#5fb04a]' : 'text-ink')}
          onClick={(e) => {
            if (done) {
              undoHabit(habit.id);
              sound.play('habit_undo');
              haptic('light');
            } else {
              complete(habit, e.currentTarget);
            }
          }}
        >
          <CheckCircle done={done} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && habit.steps.length > 0 && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden px-4 pb-3"
          >
            {habit.steps.map((s) => {
              const on = checked.includes(s.id);
              return (
                <li key={s.id} className="list-none">
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-3 text-left"
                    aria-pressed={on}
                    onClick={(e) => {
                      const next = toggleStep(habit.id, day, s.id);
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
          </motion.ul>
        )}
      </AnimatePresence>
      <span className="sr-only">{`+${HABIT_DEW[habit.size]} Dewdrops`}</span>
    </motion.li>
  );
}
