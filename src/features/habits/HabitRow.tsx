import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { ChevronDown, Feather } from 'lucide-react';
import { CheckButton } from './CheckButton';
import { toggleHabitToday, toggleStepToday } from './habitActions';
import { CATEGORY_META } from './catalog';
import type { TodayEntry } from './habitInsights';
import { HABIT_DEW, HABIT_XP, LOW_ENERGY_XP } from '@/game/rules/economy';
import { useHabits } from '@/stores/habitStore';
import type { DateKey } from '@/utils/time';
import { Badge } from '@/features/settings/chrome';
import { RewardChips } from '@/features/home/TodayBits';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';

/** A habit's drawn icon on its category-tinted tile (decorative: the title beside it carries the meaning). */
export function HabitTile({ emoji, color, size = 48 }: { emoji: string; color: string; size?: number }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-2xl shadow-[0_1px_0_rgba(255,255,255,0.7)_inset,0_6px_14px_-10px_rgba(36,75,58,0.6)]"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 32% 28%, #ffffffcc 0%, ${color}66 38%, ${color} 100%)`,
      }}
      aria-hidden
    >
      <HabitIcon emoji={emoji} size={Math.round(size * 0.8)} />
    </span>
  );
}

export function HabitRow({
  entry,
  day,
  onOpen,
  dimmed,
}: {
  entry: TodayEntry;
  day: DateKey;
  onOpen: () => void;
  dimmed?: boolean;
}) {
  const { habit, done, completion, weekly } = entry;
  const [open, setOpen] = useState(false);
  const checked = useHabits((s) => s.stepChecks[`${habit.id}:${day}`]) ?? [];
  const meta = CATEGORY_META[habit.category];
  const hasSteps = habit.steps.length > 0;
  const stepsDone = habit.steps.filter((s) => checked.includes(s.id)).length;
  const xp = completion ? completion.xp : HABIT_XP[habit.size];
  // (a tiny-version step earns the tiny amount of Dewdrops too — habitService)
  const dew = completion?.lowEnergy ? HABIT_DEW.tiny : HABIT_DEW[habit.size];

  return (
    <motion.li
      layout="position"
      className={clsx(
        'card-soft overflow-hidden transition-colors',
        done && 'bg-[linear-gradient(180deg,#f3fbe9,#eaf6dc)] dark:bg-[linear-gradient(180deg,#1d3324,#1a2d20)]',
        dimmed && !done && 'opacity-70',
      )}
    >
      <div className="flex items-center gap-3 p-3 pr-3">
        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl text-left"
          aria-label={`${habit.title} — details`}
        >
          <HabitTile emoji={habit.emoji} color={meta.color} />
          <span className="min-w-0 flex-1">
            <span
              className={clsx(
                // (b7 fix-layout: no `block` beside the clamp: it took the clamp's display, so a title ran on with no end)
                'line-clamp-2 font-display text-[1.05rem] leading-snug font-semibold break-words',
                done ? 'text-forest dark:text-lime' : 'text-ink',
              )}
            >
              {habit.title}
            </span>
            <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-soft">
              {/* the same XP + Dewdrop chips as Home's rows */}
              <RewardChips xp={xp} dew={dew} done={done} />
              {completion?.lowEnergy && <Badge tone="lavender">tiny version</Badge>}
              {hasSteps && (
                <span className="tabular">
                  {stepsDone}/{habit.steps.length} steps
                </span>
              )}
              {weekly && (
                <Badge tone={weekly.met ? 'honey' : 'neutral'}>
                  {weekly.count}/{weekly.goal} this week
                </Badge>
              )}
            </span>
          </span>
        </button>
        {hasSteps && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={open ? 'Hide steps' : 'Show steps'}
            onClick={() => setOpen((o) => !o)}
            className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
          >
            <ChevronDown size={20} className={clsx('transition-transform', open && 'rotate-180')} />
          </button>
        )}
        <CheckButton
          done={done}
          label={done ? `Uncheck ${habit.title}` : `Complete ${habit.title}`}
          onToggle={() => toggleHabitToday(habit, done, { day })}
        />
      </div>

      {!done && habit.lowEnergy && (
        <div className="-mt-1 px-3 pb-3 pl-[4.6rem]">
          <button
            type="button"
            onClick={() => toggleHabitToday(habit, false, { lowEnergy: true })}
            className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-2xl bg-surface-2 px-3 py-2 text-left text-[0.85rem] leading-snug font-semibold text-ink-soft transition hover:bg-surface-3 hover:text-ink"
          >
            <Feather size={14} className="shrink-0" />
            <span>
              Tiny version: {habit.lowEnergy} <span className="whitespace-nowrap text-[#3a7327] dark:text-lime">+{LOW_ENERGY_XP} XP</span>
            </span>
          </button>
        </div>
      )}

      <AnimatePresence initial={false}>
        {open && hasSteps && (
          <motion.ul
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 30 }}
            className="space-y-1 border-t border-line px-3 py-2 pl-[4.6rem]"
          >
            {habit.steps.map((step, i) => {
              const isChecked = checked.includes(step.id);
              return (
                <li key={step.id}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={isChecked}
                    onClick={() => toggleStepToday(habit, day, step.id, done)}
                    className="flex min-h-11 w-full items-center gap-3 rounded-xl px-1 text-left"
                  >
                    <span
                      className={clsx(
                        'grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold transition',
                        isChecked ? 'bg-leaf text-white' : 'bg-surface-2 text-ink-soft ring-1 ring-line',
                      )}
                    >
                      {isChecked ? '✓' : i + 1}
                    </span>
                    <span className={clsx('text-[0.95rem]', isChecked ? 'text-ink-soft line-through' : 'text-ink')}>
                      {step.title}
                    </span>
                  </button>
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </motion.li>
  );
}
