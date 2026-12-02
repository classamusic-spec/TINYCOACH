/**
 * Simplified Today ("One thing at a time"): one task at a time, big targets, a tiny version for low-energy days,
 * "not now" without penalty, and a one-tap focus timer. Focus batch: its steps or a 2-minute timer under the card,
 * an "Up next" preview line, "Pick one for me" (the pick shows in the card's place) and the brain dump.
 * An interface preference — not a diagnosis or treatment.
 */
import { useState } from 'react';
import { sunbeamGoalToday } from '@/game/services/progression';
import { Link } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BatteryLow, ListChecks, ListPlus, NotebookPen, SkipForward, Timer } from 'lucide-react';
import { Button, buttonClassName, haptic } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { HABIT_DEW, HABIT_XP } from '@/game/rules/economy';
import { useToday } from './useToday';
import { useCompleteHabit } from './HabitRow';
import { RewardChips, SunbeamTrail } from './TodayBits';
import { StorageNotice } from '@/features/safety/StorageNotice';
import { ReminderNudge } from './ReminderNudge';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { openTool, startPick, startTimerFor, useTodayTools } from '@/features/focus/todayTools';
import { PickSlot } from '@/features/focus/TodaySlots';
import { StagePortrait } from './StagePortrait';

/** The helpers under the card (focus batch): quiet pills, 44 px tall. */
const toolPill =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-[0.86rem] font-bold text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-[0.97] dark:bg-surface-3';

export function SimplifiedToday() {
  const today = useToday();
  const complete = useCompleteHabit();
  const sunbeam = useProgress((s) => s.sunbeam[today.day]);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const [skipped, setSkipped] = useState<string[]>([]);
  const reduce = useReducedMotion();
  const stage = useProgress((s) => s.stage);
  const picking = useTodayTools((s) => s.pick !== null);
  // A task started from "Pick one for me" comes first (until it's done or set aside with "Not now").
  const front = useTodayTools((s) => s.front);
  const open = today.scheduled.filter((h) => !today.isDone(h));
  const ordered = [...open.filter((h) => h.id === front), ...open.filter((h) => h.id !== front)];
  const queue = [...ordered.filter((h) => !skipped.includes(h.id)), ...ordered.filter((h) => skipped.includes(h.id))];
  const current = queue[0] ?? null;
  const upNext = queue[1] ?? null;

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-[1.4rem] leading-none font-semibold text-ink">One thing at a time</h2>
        <span className="flex shrink-0 items-center gap-2">
          <span className="tabular rounded-full bg-surface-2 px-3 py-1.5 text-xs font-extrabold text-ink-soft dark:bg-surface-3">
            {today.doneCount}/{today.total} today
          </span>
          {/* Brain dump (focus batch) */}
          <button
            type="button"
            aria-label="Brain dump: write down what’s in your head"
            title="Brain dump"
            onClick={() => {
              sound.play('ui_tap_soft');
              openTool({ kind: 'dump' });
            }}
            className="grid size-11 place-items-center rounded-full bg-surface-2 text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-90 dark:bg-surface-3"
          >
            <NotebookPen size={20} aria-hidden />
          </button>
        </span>
      </header>
      {/* in-flow slot for one-time notes (WelcomeBack's gift card), as in TodayPanel */}
      <StorageNotice />
      <div id="tc-today-notice" className="empty:hidden" />
      <AnimatePresence mode="wait">
        {picking ? (
          <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <PickSlot simplified />
          </motion.div>
        ) : current ? (
          <motion.section
            key={current.id}
            // (reduced motion: fades only)
            initial={reduce ? { opacity: 0 } : { opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, x: -40 }}
            className="rounded-[1.8rem] bg-[linear-gradient(160deg,#eef9df,#d8f0bd)] p-4 text-center ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#243a2b,#1d3124)] dark:ring-[#2f4a37]"
            id="tc-next-step"
            aria-label="Current tiny step"
          >
            <div className="flex items-center justify-center gap-3">
              <HabitIcon emoji={current.emoji} size={60} />
              <span className="text-left">
                <span className="block font-display text-[1.4rem] leading-tight font-semibold text-ink">{current.title}</span>
                <RewardChips className="mt-1.5" xp={HABIT_XP[current.size]} dew={HABIT_DEW[current.size]} />
              </span>
            </div>
            <Button size="xl" block className="mt-4" onClick={(e) => complete(current, e.currentTarget)}>
              Done!
            </Button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {current.lowEnergy ? (
                <Button variant="secondary" size="md" className="max-[420px]:px-3" icon={<BatteryLow size={18} />} onClick={(e) => complete(current, e.currentTarget, true)}>
                  Tiny version
                </Button>
              ) : (
                <span />
              )}
              <Button
                variant="secondary"
                size="md"
                icon={<SkipForward size={18} />}
                onClick={() => {
                  setSkipped((s) => [...s.filter((x) => x !== current.id), current.id]);
                  if (front === current.id) useTodayTools.setState({ front: null });
                }}
              >
                Not now
              </Button>
            </div>
            {current.lowEnergy && <p className="mt-3 text-sm font-semibold text-ink-soft">Tiny version: {current.lowEnergy}</p>}
          </motion.section>
        ) : (
          <motion.section key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="rounded-[1.8rem] bg-surface-2 p-6 text-center">
            <HabitIcon emoji="🌸" size={64} className="mx-auto block" />
            <p className="mt-2 font-display text-xl font-semibold text-ink">
              {today.total ? 'All your tiny steps are done.' : 'No steps planned. That’s okay.'}
            </p>
            <p className="mt-1 text-ink-soft">Rest counts too.</p>
          </motion.section>
        )}
      </AnimatePresence>
      {/* Focus batch: start it step by step or with a timer; what's after it; let the companion pick. */}
      {current && !picking && (
        <div className="-mt-1 flex flex-col gap-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className={toolPill}
              onClick={() => openTool({ kind: 'steps', habitId: current.id })}
              aria-label={current.steps.length ? `Step by step: ${current.title}` : `Add steps to ${current.title}`}
            >
              {current.steps.length ? <ListChecks size={18} aria-hidden /> : <ListPlus size={18} aria-hidden />}
              {current.steps.length ? 'Step by step' : 'Add steps'}
            </button>
            <button type="button" className={toolPill} onClick={() => startTimerFor(current.id, 2)} aria-label={`Start a 2-minute timer for ${current.title}`}>
              <Timer size={18} aria-hidden /> 2-minute timer
            </button>
          </div>
          {upNext && (
            <p className="truncate px-1 text-center text-[0.86rem] font-bold text-ink-soft">
              Up next: <span className="text-ink">{upNext.title}</span>
            </p>
          )}
          {open.length >= 2 && (
            <button
              type="button"
              onClick={() => {
                sound.play('ui_tap_soft');
                startPick();
              }}
              className="mx-auto flex min-h-11 items-center gap-2 rounded-full bg-[#fff3d1] px-4 font-display text-[0.98rem] font-semibold text-[#5c3f08] ring-1 ring-[#f0d68e] transition hover:bg-[#ffecbd] active:scale-[0.98] dark:bg-[#3a3320] dark:text-[#ffe08a] dark:ring-[#5a4e2a] hc:ring-2 hc:ring-ink"
            >
              <span className="grid size-7 place-items-center overflow-hidden rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
                <StagePortrait stage={Math.max(1, stage)} size={24} />
              </span>
              Pick one for me
            </button>
          )}
        </div>
      )}
      {/* (tasks scope: the Bonus quests card mounts here, one line) */}
      {today.total > 0 && <SunbeamTrail count={sunbeam?.keys.length ?? 0} claimed={sunbeam?.claimed} goal={sunbeamGoalToday(today.day)} petName={petName} day={today.day} />}
      {/* After-a-win offer of a calendar reminder (on at most three days, as on the standard Today). */}
      <ReminderNudge />
      {/* always five minutes (it used to reopen with the last length); one link, one Tab stop */}
      <Link
        to="/focus?minutes=5"
        onClick={() => {
          sound.play('ui_tap_soft');
          haptic('light');
        }}
        className={buttonClassName('cosmic', 'lg', true)}
      >
        <Timer size={22} aria-hidden />
        5-minute focus
      </Link>
      <p className="text-center text-sm font-bold text-ink-soft">
        {today.doneCount} small win{today.doneCount === 1 ? '' : 's'} today
      </p>
      <Link to="/habits" className="mx-auto flex min-h-11 items-center gap-1.5 font-bold text-primary-strong">
        <ListChecks size={18} /> See everything
      </Link>
    </div>
  );
}
