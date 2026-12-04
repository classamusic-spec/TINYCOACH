/**
 * Simplified Today ("One thing at a time"): one task at a time, big targets, a tiny version for low-energy days,
 * "not now" without penalty, and a one-tap focus timer. Focus batch: its steps or a 2-minute timer under the card,
 * an "Up next" preview line, "Pick one for me" (the pick shows in the card's place) and the brain dump.
 * An interface preference — not a diagnosis or treatment.
 *
 * b4/home: `peek` (phones, the sheet at rest) shows the one thing as one row (its sticker, title and a check, as on the
 * standard Today); Done!, Tiny version and Not now are on the card once the sheet opens. Rewards show once it's done.
 */
import { useState } from 'react';
import { sunbeamGoalToday } from '@/game/services/progression';
import { Link } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { BatteryLow, ListChecks, SkipForward, Timer } from 'lucide-react';
import { Button, buttonClassName, haptic } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { useToday } from './useToday';
import { useCompleteHabit } from './HabitRow';
import { SunbeamTrail } from './TodayBits';
import { PeekNote, PeekStep } from './TodayPeek';
import clsx from 'clsx';
import { StorageNotice } from '@/features/safety/StorageNotice';
import { ReminderNudge } from './ReminderNudge';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { BonusQuestsSlot } from '@/features/quests/BonusQuestsSlot';
import { useReduceMotion } from './ExpeditionCard';
import { useTodayTools } from '@/features/focus/todayTools';
import { BrainDumpButton, Extra } from '@/features/focus/TodaySlots';
// flavor pass (shell): bonus quests appear from the third day showed up (features/disclosure)
import { useShown } from '@/features/disclosure/unlocks';
// b7 energy: the day's energy chip, and on a low day the tiny version is the task (features/energy)
import { EnergyChip } from '@/features/energy/EnergyChip';
import { taskShown } from '@/features/energy/rules';
import { useEnergyOn } from '@/stores/energyStore';

export function SimplifiedToday({ peek = false }: { peek?: boolean }) {
  const today = useToday();
  const complete = useCompleteHabit();
  const sunbeam = useProgress((s) => s.sunbeam[today.day]);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const [skipped, setSkipped] = useState<string[]>([]);
  const reduce = useReduceMotion();
  const stage = useProgress((s) => s.stage);
  const picking = useTodayTools((s) => s.pick !== null);
  const quests = useShown('quests');
  // A task started from "Pick one for me" comes first (until it's done or set aside with "Not now").
  const front = useTodayTools((s) => s.front);
  const open = today.scheduled.filter((h) => !today.isDone(h));
  const rest = open.filter((h) => h.id !== front);
  const queue = [...open.filter((h) => h.id === front), ...rest.filter((h) => !skipped.includes(h.id)), ...rest.filter((h) => skipped.includes(h.id))];
  const current = queue[0] ?? null;
  const upNext = queue[1] ?? null;
  const energy = useEnergyOn(today.day);
  const task = current ? taskShown(current, energy) : null;

  return (
    <div className="flex flex-col gap-4">
      <header className={clsx('flex flex-col gap-2', peek && 'order-last')}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[1.4rem] leading-none font-semibold text-ink">One thing at a time</h2>
          <span className="flex shrink-0 items-center gap-2">
            {/* calm by design: the count is for screen readers, not a score on screen */}
            <span className="sr-only">{`${today.doneCount} of ${today.total} done today`}</span>
            {/* Brain dump (focus batch); its 44 px reach overlaps the space around the header, so the card stays put */}
            <BrainDumpButton className="-mt-1 -mb-3 size-11" />
          </span>
        </div>
        {/* b7 energy: the day's energy (a small chip under the title) */}
        <EnergyChip day={today.day} className="self-start" />
      </header>
      {/* b4/home: what the resting sheet's peek holds (phones): notes and the one thing, measured at its bottom */}
      <div data-peek-region="" className={clsx('flex flex-col', peek ? 'gap-2.5' : 'gap-4')}>
        {/* in-flow slot for one-time notes (WelcomeBack's gift card), as in TodayPanel */}
        <StorageNotice />
        <div id="tc-today-notice" className="empty:hidden" />
        {peek && !picking ? (
          current && task ? (
            <PeekStep id={current.id} emoji={current.emoji} title={task.title} held={false} onDone={(el) => complete(current, el, task.tiny)} />
          ) : (
            <PeekNote stage={stage} title={today.total ? 'All your tiny steps are done.' : 'No steps planned. That’s okay.'} sub="Rest counts too." />
          )
        ) : (
          <AnimatePresence mode="wait">
            {picking ? (
              <motion.div key="pick" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <Extra name="SimplifiedPick" props={{}} h={208} />
              </motion.div>
            ) : current && task ? (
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
                    <span className="block font-display text-[1.4rem] leading-tight font-semibold text-ink">{task.title}</span>
                    {/* b7 energy: on a low day, which task this is the tiny version of */}
                    {task.tiny && <span className="mt-0.5 block text-[0.84rem] font-bold text-ink-soft">The tiny version of “{task.full}”</span>}
                  </span>
                </div>
                <Button size="xl" block className="mt-4" onClick={(e) => complete(current, e.currentTarget, task.tiny)}>
                  Done!
                </Button>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {/* the other version: the tiny one (b7 energy: on a low day, the full one: the tiny one is the card's) */}
                  {current.lowEnergy ? (
                    <Button variant="secondary" size="md" className="max-[420px]:px-3" icon={task.tiny ? undefined : <BatteryLow size={18} />} onClick={(e) => complete(current, e.currentTarget, !task.tiny)}>
                      {task.tiny ? 'Full version' : 'Tiny version'}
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
                {current.lowEnergy && (
                  <p className="mt-3 text-sm font-semibold text-ink-soft">{task.tiny ? `Full version: ${current.title}` : `Tiny version: ${current.lowEnergy}`}</p>
                )}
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
        )}
      </div>
      {/* Focus batch: start it step by step or with a timer; what's after it; let the companion pick. */}
      {/* (b7: "Do it together" over the two helpers: 98 px held while the chunk arrives) */}
      {current && !picking && <Extra name="SimplifiedExtras" props={{ current, upNext, open: open.length, stage }} h={98} />}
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
      {/* (only once there is one: a zero is never shown as a score) */}
      {today.doneCount > 0 && (
        <p className="text-center text-sm font-bold text-ink-soft">
          {today.doneCount} small win{today.doneCount === 1 ? '' : 's'} today
        </p>
      )}
      <Link to="/habits" className="mx-auto flex min-h-11 items-center gap-1.5 font-bold text-primary-strong">
        <ListChecks size={18} /> See everything
      </Link>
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
