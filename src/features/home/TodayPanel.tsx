/**
 * Today sheet (standard experience). Reads top-down like a cosy journal:
 * greeting + "+" → the companion's suggestion → Sunbeam trail → routines
 * (open steps first; finished ones sink to the bottom) → gentle extras.
 */
import { Link } from 'react-router';
import { sunbeamGoalToday } from '@/game/services/progression';
import { motion, useReducedMotion } from 'motion/react';
import { BatteryLow, ChevronRight, Moon, Plus } from 'lucide-react';
import { Button } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { useProgress } from '@/stores/progressStore';
import { useHabits, TIME_OF_DAY_LABEL } from '@/stores/habitStore';
import { greetingForHour, prettyDayKey } from '@/utils/time';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { HABIT_DEW, HABIT_XP } from '@/game/rules/economy';
import { HabitRow, useCompleteHabit } from './HabitRow';
import { BigCheck, RewardChips, SunbeamTrail } from './TodayBits';
import { useToday } from './useToday';
import { ALL_DONE } from './petLines';
import { StagePortrait } from './StagePortrait';
import { ReminderNudge } from './ReminderNudge';
import { WeekStrip } from './WeekStrip';

const PART_ICON: Record<string, string> = { morning: '🌅', afternoon: '🌤️', evening: '🌙', anytime: '🍃' };

export function TodayPanel() {
  const today = useToday();
  const sunbeam = useProgress((s) => s.sunbeam[today.day]);
  const stage = useProgress((s) => s.stage);
  const toggleRestDay = useHabits((s) => s.toggleRestDay);
  const complete = useCompleteHabit();
  const name = useProfile((s) => s.displayName);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const gentleUntil = useProfile((s) => s.gentleUntil);
  const worldHour = useStage((s) => s.renderedHour);
  const reduce = useReducedMotion();
  const rec = today.recommended;

  return (
    <div className="flex flex-col gap-3.5">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            {/* desktop shows the greeting in the HUD card already */}
            <p className="min-w-0 truncate text-[0.82rem] font-extrabold text-ink-soft lg:hidden">
              {greetingForHour(worldHour ?? today.hour)}
              {name ? `, ${name}` : ''}
            </p>
            <WeekStrip today={today.day} className="lg:-ml-1.5" />
          </div>
          {gentleUntil && gentleUntil >= today.day && (
            <p className="mb-1 inline-flex items-center gap-1 rounded-full bg-[#e9f6da] py-0.5 pr-2 pl-1 text-[0.72rem] font-extrabold text-[#3f7a2a] dark:bg-[#22392a] dark:text-[#bfe69a]">
              <HabitIcon emoji="🍃" size={18} /> Gentle week · tiny versions first
            </p>
          )}
          <h2 className="mt-0.5 flex items-baseline gap-2 leading-none">
            <span className="text-[1.65rem] font-semibold text-ink">Today</span>
            <span className="truncate text-sm font-bold text-ink-faint">{prettyDayKey(today.day)}</span>
          </h2>
        </div>
        <Link
          to="/habits/new"
          aria-label="Add a tiny habit"
          className="grid size-12 shrink-0 place-items-center rounded-full bg-[linear-gradient(180deg,#8fd16a,#5fb04a)] text-white shadow-[0_6px_14px_-6px_rgba(63,122,42,0.9),0_-3px_0_rgba(0,0,0,0.12)_inset,0_2px_0_rgba(255,255,255,0.45)_inset] transition active:scale-90"
        >
          <Plus size={24} strokeWidth={3} />
        </Link>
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
          initial={reduce ? false : { scale: 0.96, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="flex items-center gap-4 rounded-[1.5rem] bg-[linear-gradient(135deg,#fff3c4,#ffe0ec_60%,#e4dcff)] p-4 shadow-[0_14px_30px_-20px_rgba(160,100,60,0.6)] dark:bg-[linear-gradient(135deg,#3a3420,#3a2834_60%,#2c2a4a)]"
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white/70 dark:bg-white/10">
            <StagePortrait stage={Math.max(1, stage)} size={48} />
          </span>
          <div>
            <p className="font-display text-lg font-semibold text-ink">Everything bloomed today</p>
            <p className="text-sm font-semibold text-ink-soft">{ALL_DONE[new Date().getDate() % ALL_DONE.length]}</p>
          </div>
        </motion.div>
      ) : (
        rec &&
        !today.isRestDay && (
          <section
            id="tc-next-step"
            aria-label="Your next tiny step"
            className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(160deg,#ecf8dc,#d5efb9)] p-3.5 shadow-[0_16px_34px_-22px_rgba(47,94,42,0.7),0_1px_0_rgba(255,255,255,0.8)_inset] ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:shadow-none dark:ring-[#335239]"
          >
            <span
              aria-hidden
              className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-white/40 blur-2xl dark:bg-lime/10"
            />
            <div className="relative flex items-center gap-2">
              <span className="grid size-8 place-items-center overflow-hidden rounded-full bg-white/85 ring-1 ring-white dark:bg-white/10 dark:ring-white/10">
                <StagePortrait stage={Math.max(1, stage)} size={30} />
              </span>
              <p className="text-[0.8rem] font-extrabold text-[#447334] dark:text-lime">{petName} suggests</p>
              <span className="ml-auto rounded-full bg-white/70 px-2.5 py-1 text-[0.7rem] leading-none font-extrabold text-[#447334] dark:bg-white/10 dark:text-lime">
                {TIME_OF_DAY_LABEL[rec.timeOfDay]}
              </span>
            </div>
            <div className="relative mt-2.5 flex items-center gap-3">
              <span
                className="grid size-14 shrink-0 place-items-center rounded-[1.15rem] bg-white/75 shadow-[0_6px_14px_-10px_rgba(47,94,42,0.8)] dark:bg-white/10"
                aria-hidden
              >
                <HabitIcon emoji={rec.emoji} size={44} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display text-[1.16rem] leading-snug font-semibold text-ink">{rec.title}</p>
                <RewardChips className="mt-1.5" xp={HABIT_XP[rec.size]} dew={HABIT_DEW[rec.size]} />
              </div>
              <BigCheck
                done={false}
                size={54}
                label={`Complete ${rec.title}`}
                className="bg-white shadow-[0_8px_20px_-10px_rgba(47,94,42,0.8)] dark:bg-[#2f5238] dark:text-lime dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)]"
                onClick={(e) => complete(rec, e.currentTarget)}
              />
            </div>
            {rec.lowEnergy && (
              <button
                type="button"
                onClick={(e) => complete(rec, e.currentTarget, true)}
                className="relative mt-2.5 flex min-h-11 w-full items-center gap-2 rounded-2xl bg-white/60 px-3 py-1.5 text-left text-[0.82rem] font-bold text-ink-soft transition hover:bg-white/80 active:scale-[0.98] dark:bg-white/5 dark:hover:bg-white/10"
              >
                <BatteryLow size={18} className="shrink-0" />
                <span className="flex-1">
                  Low energy? <span className="text-ink">{rec.lowEnergy}</span> counts too.
                </span>
                <ChevronRight size={18} />
              </button>
            )}
          </section>
        )
      )}

      {today.total > 0 && !today.isRestDay && (
        <SunbeamTrail count={sunbeam?.keys.length ?? 0} claimed={sunbeam?.claimed} goal={sunbeamGoalToday(today.day)} petName={petName} day={today.day} />
      )}

      {/* One-time, after-a-win offer of a calendar reminder (D-050); renders nothing otherwise. */}
      <ReminderNudge />

      {today.groups.map((g) => {
        const sorted = [...g.items].sort((a, b) => Number(today.isDone(a)) - Number(today.isDone(b)));
        return (
          <section key={g.part} aria-label={`${TIME_OF_DAY_LABEL[g.part]} routine`} className="mt-1">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="flex items-center gap-2 font-display text-[1.05rem] font-semibold text-ink">
                <HabitIcon emoji={PART_ICON[g.part]} size={26} /> {TIME_OF_DAY_LABEL[g.part]}
              </h3>
              <span
                className={
                  g.done === g.items.length
                    ? 'tabular rounded-full bg-[#dff0c9] px-2.5 py-1 text-xs font-extrabold text-[#3f7a2a] dark:bg-[#2c4a33] dark:text-lime'
                    : 'tabular rounded-full bg-surface-2 px-2.5 py-1 text-xs font-extrabold text-ink-soft dark:bg-surface-3'
                }
              >
                {g.done === g.items.length ? 'All done' : `${g.done}/${g.items.length}`}
              </span>
            </div>
            <ul className="flex flex-col gap-2">
              {sorted.map((h) => (
                <HabitRow key={h.id} habit={h} done={today.isDone(h)} day={today.day} />
              ))}
            </ul>
          </section>
        );
      })}

      <div className="mt-1 grid grid-cols-2 gap-3">
        <Link
          to="/mood"
          className="group relative flex min-h-[6.5rem] flex-col justify-between overflow-hidden rounded-[1.45rem] bg-[linear-gradient(160deg,#fdebf0,#f8d5e1)] p-3.5 text-[#7a3550] shadow-[0_12px_28px_-20px_rgba(160,60,90,0.7),0_1px_0_rgba(255,255,255,0.8)_inset] ring-1 ring-[#f3c8d6] transition active:scale-[0.97] dark:bg-[linear-gradient(160deg,#3a2430,#2e1f28)] dark:text-[#ffc8da] dark:shadow-none dark:ring-[#4a2e3c]"
        >
          <span className="grid size-10 place-items-center rounded-full bg-white/80 shadow-sm dark:bg-white/10" aria-hidden>
            <HabitIcon emoji="🌷" size={32} />
          </span>
          <span>
            <span className="block font-display text-[1.05rem] leading-tight font-semibold">Check in</span>
            <span className="block text-[0.76rem] font-bold opacity-80">How are you, really?</span>
          </span>
        </Link>
        <Link
          to="/focus"
          className="group relative flex min-h-[6.5rem] flex-col justify-between overflow-hidden rounded-[1.45rem] bg-[linear-gradient(160deg,#e6eeff,#d3defb)] p-3.5 text-[#2c3f8a] shadow-[0_12px_28px_-20px_rgba(60,80,160,0.7),0_1px_0_rgba(255,255,255,0.8)_inset] ring-1 ring-[#c8d5f5] transition active:scale-[0.97] dark:bg-[linear-gradient(160deg,#232a48,#1d2240)] dark:text-[#c8d5ff] dark:shadow-none dark:ring-[#30395e]"
        >
          <span className="grid size-10 place-items-center rounded-full bg-white/80 shadow-sm dark:bg-white/10" aria-hidden>
            <HabitIcon emoji="🌙" size={32} />
          </span>
          <span>
            <span className="block font-display text-[1.05rem] leading-tight font-semibold">Focus</span>
            <span className="block text-[0.76rem] font-bold opacity-80">A calm timer, together</span>
          </span>
        </Link>
      </div>

      {!today.isRestDay && today.total > 0 && (
        <div className="flex justify-center pb-1">
          <button
            type="button"
            onClick={() => toggleRestDay(today.day)}
            className="min-h-11 rounded-full px-4 text-sm font-bold text-ink-faint transition hover:bg-surface-2 hover:text-ink-soft"
          >
            <Moon size={15} className="mr-1.5 inline -translate-y-px" aria-hidden />
            Make today a rest day
          </button>
        </div>
      )}
    </div>
  );
}
