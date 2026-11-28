import { Link } from 'react-router';
import { motion } from 'motion/react';
import { BatteryLow, ChevronRight, Moon, Plus, Smile, Timer } from 'lucide-react';
import { Button } from '@/design-system';
import { useProgress } from '@/stores/progressStore';
import { useHabits, TIME_OF_DAY_LABEL } from '@/stores/habitStore';
import { greetingForHour, prettyDate } from '@/utils/time';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { HABIT_XP } from '@/game/rules/economy';
import { HabitRow, useCompleteHabit, CheckCircle } from './HabitRow';
import { SunbeamMeter } from './HomeHud';
import { useToday } from './useToday';
import { ALL_DONE } from './petLines';
import { StagePortrait } from './StagePortrait';

const PART_ICON: Record<string, string> = { morning: '🌅', afternoon: '🌤️', evening: '🌙', anytime: '🍃' };

export function TodayPanel() {
  const today = useToday();
  const sunbeam = useProgress((s) => s.sunbeam[today.day]?.keys.length ?? 0);
  const stage = useProgress((s) => s.stage);
  const timeZone = useSettings((s) => s.timeZone);
  const toggleRestDay = useHabits((s) => s.toggleRestDay);
  const complete = useCompleteHabit();
  const name = useProfile((s) => s.displayName);
  const worldHour = useStage((s) => s.renderedHour);
  const rec = today.recommended;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="mb-1 text-[0.8rem] font-extrabold text-ink-soft lg:hidden">
            {greetingForHour(worldHour ?? today.hour)}
            {name ? `, ${name}` : ''}
          </p>
          <h2 className="text-[1.6rem] leading-none font-semibold text-ink">Today</h2>
          <p className="mt-1 text-sm font-bold text-ink-soft">{prettyDate(new Date(), timeZone)}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <SunbeamMeter count={sunbeam} />
          <p className="tabular text-[0.72rem] font-extrabold tracking-wide text-ink-faint uppercase">Sunbeam {Math.min(5, sunbeam)}/5</p>
        </div>
      </header>

      {today.isRestDay && (
        <div className="flex items-center gap-3 rounded-[1.35rem] bg-lavender/60 p-4 dark:bg-[#2a2c4a]">
          <Moon className="shrink-0 text-cosmic dark:text-lavender" />
          <p className="flex-1 text-sm font-semibold text-ink">Rest day. Nothing is expected today — rest is growing too.</p>
          <Button size="sm" variant="soft" onClick={() => toggleRestDay(today.day)}>
            End rest
          </Button>
        </div>
      )}

      {today.total === 0 ? (
        <div className="card-soft flex flex-col items-center gap-3 p-6 text-center">
          <StagePortrait stage={Math.max(1, stage)} size={84} />
          <p className="font-display text-xl font-semibold text-ink">Plant your first tiny habit</p>
          <p className="max-w-xs text-ink-soft">Something small enough that you could do it on a sleepy day.</p>
          <Link to="/habits/new">
            <Button icon={<Plus size={20} />}>Add a tiny habit</Button>
          </Link>
        </div>
      ) : today.allDone ? (
        <motion.div
          initial={{ scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex items-center gap-4 rounded-[1.5rem] bg-[linear-gradient(135deg,#fff3c4,#ffe0ec_60%,#e4dcff)] p-4 shadow-[0_14px_30px_-20px_rgba(160,100,60,0.6)] dark:bg-[linear-gradient(135deg,#3a3420,#3a2834_60%,#2c2a4a)]"
        >
          <span className="text-4xl" aria-hidden>
            🌸
          </span>
          <div>
            <p className="font-display text-lg font-semibold text-ink">Everything bloomed today</p>
            <p className="text-sm font-semibold text-ink-soft">{ALL_DONE[new Date().getDate() % ALL_DONE.length]}</p>
          </div>
        </motion.div>
      ) : (
        rec &&
        !today.isRestDay && (
          <section aria-label="Your next tiny step" className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(160deg,#e9f7d6,#d4efb8)] p-4 shadow-[0_16px_34px_-22px_rgba(47,94,42,0.7)] ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#243a2b,#1d3124)] dark:ring-[#2f4a37]">
            <p className="text-[0.72rem] font-extrabold tracking-[0.08em] text-[#4b7a3a] uppercase dark:text-lime">Your next tiny step</p>
            <div className="mt-2 flex items-center gap-3">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/70 text-3xl shadow-sm dark:bg-white/10" aria-hidden>
                {rec.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[1.2rem] leading-snug font-semibold text-ink">{rec.title}</p>
                <p className="text-sm font-bold text-ink-soft">
                  +{HABIT_XP[rec.size]} XP · {TIME_OF_DAY_LABEL[rec.timeOfDay]}
                </p>
              </div>
              <button
                type="button"
                className="grid size-16 shrink-0 place-items-center rounded-full bg-white text-[#5fb04a] shadow-[0_8px_20px_-10px_rgba(47,94,42,0.8)] transition active:scale-90 dark:bg-[#16241c]"
                aria-label={`Complete ${rec.title}`}
                onClick={(e) => complete(rec, e.currentTarget)}
              >
                <CheckCircle done={false} size={52} />
              </button>
            </div>
            {rec.lowEnergy && (
              <button
                type="button"
                onClick={(e) => complete(rec, e.currentTarget, true)}
                className="mt-3 flex min-h-11 w-full items-center gap-2 rounded-2xl bg-white/60 px-3 text-left text-sm font-bold text-ink-soft hover:bg-white/80 dark:bg-white/5"
              >
                <BatteryLow size={18} className="shrink-0" />
                <span className="flex-1">
                  Low energy? <span className="text-ink">{rec.lowEnergy}</span> still counts.
                </span>
                <ChevronRight size={18} />
              </button>
            )}
          </section>
        )
      )}

      {today.groups.map((g) => (
        <section key={g.part} aria-label={`${TIME_OF_DAY_LABEL[g.part]} routine`}>
          <div className="mb-2 flex items-center justify-between px-1">
            <h3 className="flex items-center gap-2 font-display text-[1.05rem] font-semibold text-ink">
              <span aria-hidden>{PART_ICON[g.part]}</span> {TIME_OF_DAY_LABEL[g.part]}
            </h3>
            <span className="tabular rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft">
              {g.done}/{g.items.length}
            </span>
          </div>
          <ul className="flex flex-col gap-2">
            {g.items.map((h) => (
              <HabitRow key={h.id} habit={h} done={today.isDone(h)} day={today.day} />
            ))}
          </ul>
        </section>
      ))}

      <div className="grid grid-cols-2 gap-3">
        <Link
          to="/mood"
          className="flex min-h-24 flex-col justify-between rounded-[1.4rem] bg-[linear-gradient(160deg,#fde8ee,#f9d6e2)] p-4 text-[#7a3550] shadow-[0_12px_28px_-20px_rgba(160,60,90,0.7)] ring-1 ring-[#f3c8d6] dark:bg-[linear-gradient(160deg,#3a2430,#2e1f28)] dark:text-[#ffc8da] dark:ring-[#4a2e3c]"
        >
          <Smile size={26} />
          <span className="font-display text-[1.05rem] font-semibold">Check in</span>
        </Link>
        <Link
          to="/focus"
          className="flex min-h-24 flex-col justify-between rounded-[1.4rem] bg-[linear-gradient(160deg,#e3ecff,#d4defb)] p-4 text-[#2c3f8a] shadow-[0_12px_28px_-20px_rgba(60,80,160,0.7)] ring-1 ring-[#c8d5f5] dark:bg-[linear-gradient(160deg,#232a48,#1d2240)] dark:text-[#c8d5ff] dark:ring-[#30395e]"
        >
          <Timer size={26} />
          <span className="font-display text-[1.05rem] font-semibold">Focus</span>
        </Link>
      </div>

      <div className="flex items-center justify-between gap-2 px-1 pb-2">
        <Link to="/habits/new" className="flex min-h-11 items-center gap-1.5 font-bold text-primary-strong">
          <Plus size={18} /> Add a tiny habit
        </Link>
        {!today.isRestDay && (
          <button type="button" onClick={() => toggleRestDay(today.day)} className="min-h-11 text-sm font-bold text-ink-faint hover:text-ink-soft">
            Make today a rest day
          </button>
        )}
      </div>
    </div>
  );
}
