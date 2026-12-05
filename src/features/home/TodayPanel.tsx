/**
 * Today sheet (standard experience). Reads top-down like a cosy journal:
 * greeting + brain dump + "+" → the companion's suggestion → Sunbeam trail → "Pick one for me" and the
 * Now / Next / Later header (focus batch) → routines (open steps first; finished ones sink to the bottom) →
 * gentle extras.
 *
 * b4/home: `peek` (phones, the sheet at rest) shows only what the sheet's one-row peek holds: any note waiting
 * (`#tc-today-notice`, the storage note, a rest day) and the next tiny step as one row (TodayPeek.tsx); the header
 * and the full card come back when the sheet opens. Rewards (+XP, Dewdrops) show once a step is done, not before.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { sunbeamGoalToday } from '@/game/services/progression';
import { motion, useReducedMotion } from 'motion/react';
import { BatteryLow, ChevronRight, Moon, Plus } from 'lucide-react';
import { Button, buttonClassName, ctaGreen, haptic } from '@/design-system';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { sound } from '@/sound/soundEngine';
import { useProgress } from '@/stores/progressStore';
import { completionKey, useHabits, TIME_OF_DAY_LABEL, type Habit } from '@/stores/habitStore';
import { greetingForHour, prettyDayKey } from '@/utils/time';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { HABIT_DEW, HABIT_XP, LOW_ENERGY_XP } from '@/game/rules/economy';
import { HabitRow, useCompleteHabit } from './HabitRow';
import { BigCheck, RewardChips, SunbeamTrail } from './TodayBits';
import { useToday } from './useToday';
import { ALL_DONE } from './petLines';
import { StagePortrait } from './StagePortrait';
import { PeekNote, PeekStep } from './TodayPeek';
import { ReminderNudge } from './ReminderNudge';
import { WeekStrip } from './WeekStrip';
import { StorageNotice } from '@/features/safety/StorageNotice';
import { BonusQuestsSlot } from '@/features/quests/BonusQuestsSlot';
import type { DayFilter, DayPart } from '@/features/focus/nowNext';
import { todayExtras } from '@/features/focus/todayTools';
import { BrainDumpButton, Extra } from '@/features/focus/TodaySlots';
// flavor pass (shell): Week in bloom and bonus quests appear from the third day showed up (features/disclosure)
import { useShown } from '@/features/disclosure/unlocks';
// b7 energy: the day's energy chip, and on a low day the tiny version is the task (features/energy)
import { EnergyChip } from '@/features/energy/EnergyChip';
import { taskShown } from '@/features/energy/rules';
import { useEnergyOn } from '@/stores/energyStore';
// b9 routine: "One at a time" on each routine's header (the run's sheet is its own lazy chunk)
import { RoutineButton } from '@/features/routine/RoutineSlots';

const PART_ICON: Record<string, string> = { morning: '🌅', afternoon: '🌤️', evening: '🌙', anytime: '🍃' };

/** "Thu, Dec 3": the header's short date on phones (the full one on desktop). */
function shortDay(key: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(`${key}T12:00:00Z`));
  } catch {
    return key;
  }
}

const listHeaderHeight = (pick: boolean, bar: boolean) => (pick || bar ? 4 + (pick ? 48 : 0) + (bar ? 52 : 0) + (pick && bar ? 10 : 0) : 0);

/** How long a just-finished suggestion stays (checked, inert) before the next one appears. */
const SUGGESTION_HOLD_MS = 600;

const tapFeedback = () => {
  sound.play('ui_tap_soft');
  haptic('light');
};

export function TodayPanel({ peek = false }: { peek?: boolean }) {
  const today = useToday();
  const desktop = useIsDesktop();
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
  const hasHabits = useHabits((s) => s.habits.some((h) => !h.archived));
  const week = useShown('week');
  const quests = useShown('quests');
  // A tap on the suggestion's check (or its tiny version) keeps that card, checked and inert, for a moment before
  // the next suggestion slides in: a quick second tap (~120 ms) used to complete the next habit under the finger.
  const [held, setHeld] = useState<Habit | null>(null);
  const holding = useRef(false); // (two taps inside one frame both see the old state)
  useEffect(() => {
    if (!held) return;
    const t = window.setTimeout(() => {
      holding.current = false;
      setHeld(null);
    }, SUGGESTION_HOLD_MS);
    return () => window.clearTimeout(t);
  }, [held]);
  const finish = (habit: Habit, el: HTMLElement, lowEnergy = false) => {
    if (holding.current) return;
    holding.current = true;
    setHeld(habit);
    complete(habit, el, lowEnergy);
  };
  const card = held ?? rec;
  // b7 energy: a low day shows the tiny version as the task (the full one a tap away); a held card shows what was done
  const energy = useEnergyOn(today.day);
  const heldDone = useHabits((s) => (held ? (s.completions[completionKey(held.id, today.day)] ?? null) : null));
  const task = card ? taskShown(card, energy, held ? heldDone : null) : null;
  // Now / Next / Later: All by default (the list exactly as before); a segment filters it. Not saved.
  const [filter, setFilter] = useState<DayFilter>('all');
  const part = today.part as DayPart;
  // (a segment can only be chosen once the header's chunk is here, so its rule comes from there)
  const inFilter = todayExtras.get()?.inFilter;
  const groups = filter === 'all' || !inFilter ? today.groups : today.groups.filter((g) => inFilter(g.part, part, filter));

  return (
    <div className="flex flex-col gap-3.5">
      {/* (b4/home: while the sheet rests, the header waits below the peek, out of sight under the nav; reaching it opens
          the sheet and it comes back to the top) */}
      {/* (b4 r2 home: on phones the greeting and the date take the header's whole width above "Today" and the buttons,
          and the date is never split: "Wed, Dec 9" broke after "Dec" at 360 px) */}
      {/* (b4 r3 home: in the open sheet on phones it stays in view while the list scrolls under it: index.css today-head) */}
      <header
        className={clsx(
          'flex items-center justify-between gap-3 max-lg:grid max-lg:grid-cols-[minmax(0,1fr)_auto] max-lg:gap-y-1',
          peek ? 'order-last' : 'today-head',
        )}
      >
        <div className="min-w-0 max-lg:contents">
          {/* The greeting and the date share the small top line, and the week strip sits beside "Today": the brain
              dump and "+" fit on the right without the header growing (focus batch), so the next step still rests
              above the nav. The greeting is never cut short (a long name wraps onto a second line, taking the date with
              it). Desktop shows the greeting in the HUD card already. */}
          {/* b7 energy: the day's energy chip shares the top line (under the greeting when the line is full) */}
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 max-lg:col-span-2">
            <p className="min-w-0 text-[0.82rem] font-extrabold break-words text-ink-soft">
              <span className="lg:hidden">
                {greetingForHour(worldHour ?? today.hour)}
                {name ? `, ${name}` : ''}
              </span>
              <span className="whitespace-nowrap lg:hidden">
                <span aria-hidden>{' · '}</span>
                {shortDay(today.day)}
              </span>
              <span className="hidden lg:inline">{prettyDayKey(today.day)}</span>
            </p>
            <EnergyChip day={today.day} />
          </div>
          <div className="min-w-0">
            {gentleUntil && gentleUntil >= today.day && (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#e9f6da] py-0.5 pr-2 pl-1 text-[0.72rem] font-extrabold text-[#3f7a2a] max-lg:mt-0 dark:bg-[#22392a] dark:text-[#bfe69a]">
                <HabitIcon emoji="🍃" size={18} /> Gentle week · tiny versions first
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 max-lg:mt-0.5">
              <h2 className="text-[1.65rem] leading-none font-semibold text-ink">Today</h2>
              {week && <WeekStrip today={today.day} />}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* Brain dump (focus batch): write down what's in your head, sort it later */}
          <BrainDumpButton className="size-12" />
          <Link
            to="/habits/new"
            aria-label="Add a tiny habit"
            className={clsx(
              'grid size-12 shrink-0 place-items-center rounded-full shadow-[0_6px_14px_-6px_rgba(37,106,60,0.9),0_-3px_0_rgba(0,0,0,0.12)_inset,0_2px_0_rgba(255,255,255,0.4)_inset] transition active:scale-90',
              ctaGreen,
            )}
          >
            <Plus size={24} strokeWidth={3} />
          </Link>
        </div>
      </header>

      {/* b4/home: what the resting sheet's peek holds (phones), measured by HomeScreen at its bottom: notes, a rest day,
          the next step. */}
      <div data-peek-region="" className={clsx('flex flex-col', peek ? 'gap-2.5' : 'gap-3.5')}>
        {/* One-time notes that belong above today's steps (WelcomeBack's gift card) render here, in the sheet's flow,
            so they never cover the next step or sit under the nav. Empty (and hidden) otherwise. */}
        <StorageNotice />
        <div id="tc-today-notice" className="empty:hidden" />

        {today.isRestDay && (
          <div className="flex items-center gap-3 rounded-[1.35rem] bg-lavender/60 p-4 dark:bg-[#2a2c4a]">
            <Moon className="shrink-0 text-cosmic dark:text-lavender" />
            <p className="flex-1 text-sm font-semibold text-ink">Rest day. Nothing is expected today — rest is growing too.</p>
            <Button size="sm" variant="soft" onClick={() => toggleRestDay(today.day)}>
              End rest
            </Button>
          </div>
        )}

        {peek && today.total === 0 && hasHabits ? (
          <PeekNote stage={stage} title="Nothing due today" sub="Rest counts too." />
        ) : peek && today.total === 0 ? (
          <PeekNote
            stage={stage}
            title="Plant your first tiny habit"
            action={
              <Link to="/habits/new" onClick={tapFeedback} className={clsx(buttonClassName('primary', 'sm'), 'mr-1.5 shrink-0')}>
                <Plus size={18} aria-hidden />
                Add
              </Link>
            }
          />
        ) : peek && today.allDone && !held ? (
          <PeekNote stage={stage} title="Everything bloomed today" sub={ALL_DONE[new Date().getDate() % ALL_DONE.length]} />
        ) : peek ? (
          card &&
          task &&
          (held || !today.isRestDay) && <PeekStep id={card.id} emoji={card.emoji} title={task.title} held={!!held} onDone={(el) => finish(card, el, task.tiny)} />
        ) : today.total === 0 && hasHabits ? (
          // Habits exist, just none due today (a weekday habit on a weekend, every weekly goal met): a calm note,
          // never the first-habit card.
          <div className="card-soft flex items-center gap-3 p-4">
            <StagePortrait stage={Math.max(1, stage)} size={48} />
            <div className="min-w-0">
              <p className="font-display text-lg leading-snug font-semibold text-ink">Nothing due today</p>
              <p className="mt-0.5 text-sm text-ink-soft">Your habits are resting until their next day. Rest counts too.</p>
            </div>
          </div>
        ) : today.total === 0 ? (
          // Phones: a compact card, so "Add a tiny habit" sits above the nav in the resting sheet (even at 375×667).
          <div className="card-soft flex flex-col gap-3 p-4 lg:items-center lg:p-6 lg:text-center">
            <div className="flex items-center gap-3 lg:flex-col">
              <StagePortrait stage={Math.max(1, stage)} size={desktop ? 84 : 56} />
              <div className="min-w-0">
                <p className="font-display text-lg leading-snug font-semibold text-ink lg:text-xl">Plant your first tiny habit</p>
                <p className="mt-0.5 text-sm text-ink-soft lg:mx-auto lg:mt-3 lg:max-w-xs lg:text-base">
                  Something small enough that you could do it on a sleepy day.
                </p>
              </div>
            </div>
            {/* a link styled as a button (one Tab stop; a <button> inside an <a> was two) */}
            <Link to="/habits/new" onClick={tapFeedback} className={clsx(buttonClassName('primary', 'md', true), 'lg:w-auto')}>
              <Plus size={20} aria-hidden />
              Add a tiny habit
            </Link>
          </div>
        ) : today.allDone && !held ? (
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
          card &&
          task &&
          (held || !today.isRestDay) && (
            <section
              id="tc-next-step"
              aria-label="Your next tiny step"
              // the just-finished card is inert while it waits, so a second quick tap can't reach the next habit
              inert={held ? true : undefined}
              className="relative overflow-hidden rounded-[1.6rem] bg-[linear-gradient(160deg,#ecf8dc,#d5efb9)] p-3.5 shadow-[0_16px_34px_-22px_rgba(47,94,42,0.7),0_1px_0_rgba(255,255,255,0.8)_inset] ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:shadow-none dark:ring-[#335239]"
            >
              <span
                aria-hidden
                className="pointer-events-none absolute -top-10 -right-8 size-36 rounded-full bg-white/40 blur-2xl dark:bg-lime/10"
              />
              <motion.div
                key={card.id}
                className="relative"
                initial={reduce || held ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, ease: 'easeOut' }}
              >
                <div className="flex items-center gap-2">
                  <span className="grid size-8 place-items-center overflow-hidden rounded-full bg-white/85 ring-1 ring-white dark:bg-white/10 dark:ring-white/10">
                    <StagePortrait stage={Math.max(1, stage)} size={30} />
                  </span>
                  <p className="text-[0.8rem] font-extrabold text-[#447334] dark:text-lime">{petName} suggests</p>
                  <span className="ml-auto rounded-full bg-white/70 px-2.5 py-1 text-[0.7rem] leading-none font-extrabold text-[#447334] dark:bg-white/10 dark:text-lime">
                    {TIME_OF_DAY_LABEL[card.timeOfDay]}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center gap-3">
                  <span
                    className="grid size-14 shrink-0 place-items-center rounded-[1.15rem] bg-white/75 shadow-[0_6px_14px_-10px_rgba(47,94,42,0.8)] dark:bg-white/10"
                    aria-hidden
                  >
                    <HabitIcon emoji={card.emoji} size={44} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[1.16rem] leading-snug font-semibold text-ink">{task.title}</p>
                    {/* b7 energy: on a low day, which task this is the tiny version of */}
                    {task.tiny && <p className="mt-0.5 text-[0.8rem] leading-snug font-bold text-ink-soft">The tiny version of “{task.full}”</p>}
                    {/* b4/home: fewer numbers on Home — the rewards show once it's done (the row's options say them before) */}
                    {held && <RewardChips className="mt-1.5" xp={task.tiny ? LOW_ENERGY_XP : HABIT_XP[card.size]} dew={task.tiny ? HABIT_DEW.tiny : HABIT_DEW[card.size]} done />}
                  </div>
                  <BigCheck
                    done={!!held}
                    size={54}
                    label={`Complete ${task.title}`}
                    className="bg-white shadow-[0_8px_20px_-10px_rgba(47,94,42,0.8)] dark:bg-[#2f5238] dark:text-lime dark:shadow-[0_8px_20px_-10px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)]"
                    onClick={(e) => finish(card, e.currentTarget, task.tiny)}
                  />
                </div>
                {/* the other version, a tap away: the tiny one (b7 energy: on a low day, the full one: the tiny one is above) */}
                {card.lowEnergy && (
                  <button
                    type="button"
                    onClick={(e) => finish(card, e.currentTarget, !task.tiny)}
                    className="mt-2.5 flex min-h-11 w-full items-center gap-2 rounded-2xl bg-white/60 px-3 py-1.5 text-left text-[0.82rem] font-bold text-ink-soft transition hover:bg-white/80 active:scale-[0.98] dark:bg-white/5 dark:hover:bg-white/10"
                  >
                    {!task.tiny && <BatteryLow size={18} className="shrink-0" />}
                    <span className="flex-1">
                      {task.tiny ? 'Full version' : 'Low energy? Tiny version'}: <span className="text-ink">{task.tiny ? task.full : card.lowEnergy}</span>
                    </span>
                    <ChevronRight size={18} />
                  </button>
                )}
              </motion.div>
            </section>
          )
        )}
      </div>

      {today.total > 0 && !today.isRestDay && (
        <SunbeamTrail count={sunbeam?.keys.length ?? 0} claimed={sunbeam?.claimed} goal={sunbeamGoalToday(today.day)} petName={petName} day={today.day} />
      )}

      {/* One-time, after-a-win offer of a calendar reminder (D-050); renders nothing otherwise. */}
      <ReminderNudge />

      {/* Choosing and the day's shape (focus batch): "Pick one for me" (its card shows here), Now / Next / Later. */}
      {today.total > 0 && (
        <Extra
          name="ListHeader"
          props={{ habits: today.scheduled, isDone: today.isDone, part, filter, onFilter: setFilter, stage, shownGroups: groups.length }}
          // (its height while it arrives: the pick button 48, the segments 52, the gap 10, the top margin 4)
          h={listHeaderHeight(today.total - today.doneCount >= 2, today.total >= 3)}
        />
      )}

      {groups.map((g) => {
        const sorted = [...g.items].sort((a, b) => Number(today.isDone(a)) - Number(today.isDone(b)));
        return (
          <section key={g.part} aria-label={`${TIME_OF_DAY_LABEL[g.part]} routine`} className="mt-1">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 px-1">
              <h3 className="flex items-center gap-2 font-display text-[1.05rem] font-semibold text-ink">
                <HabitIcon emoji={PART_ICON[g.part]} size={26} /> {TIME_OF_DAY_LABEL[g.part]}
              </h3>
              {/* calm by design: no running count on screen ("2/5"); "All done" once it is, and the count for screen
                  readers */}
              {g.done === g.items.length ? (
                <span className="rounded-full bg-[#dff0c9] px-2.5 py-1 text-xs font-extrabold text-[#3a7327] dark:bg-[#2c4a33] dark:text-lime">All done</span>
              ) : (
                <>
                  <span className="sr-only">{`${g.done} of ${g.items.length} done`}</span>
                  {/* b9 routine: "One at a time" through this routine, with two or more tasks still to do (features/routine) */}
                  <RoutineButton part={g.part} notDone={g.items.length - g.done} />
                </>
              )}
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
      {/* tasks batch: optional bonus quests (its own lazy card, last so it never moves anything above it); shown from
          the third day (flavor pass) */}
      {quests && (
        <div id="tc-bonus-quests" className="empty:hidden">
          <BonusQuestsSlot day={today.day} />
        </div>
      )}
    </div>
  );
}
