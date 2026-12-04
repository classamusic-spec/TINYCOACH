/**
 * "Pick one for me" (focus batch): when choosing is the hard part, the companion picks one remaining task for now
 * (rules in pickOne.ts) after a short drum-roll — a little bounce here and on the 3D companion. The card says
 * "Let's do this one:" with three choices: Start (its steps, or a timer), Another one (at most twice) and Not now.
 * (b7) Start also offers "Do it together" (Mallow does a small version of the task beside you: features/together).
 * A helper, not a game: nothing is won or lost, and nothing changes until the person acts.
 *
 * Reduced motion: no drum-roll, the pick simply appears. Calm mode's low stimulation: a calm highlight only (no
 * bounce, no drum sounds, the companion stays as it is).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import clsx from 'clsx';
import { BatteryLow, Play, RefreshCw } from 'lucide-react';
import { Button, focusQuietly, haptic } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { useStage } from '@/game/scene/stageStore';
import { TIME_OF_DAY_LABEL, useHabits } from '@/stores/habitStore';
import { useMood } from '@/stores/moodStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { usePrefs } from '@/stores/prefsStore';
// b7 energy: a low day picks tiny ones first
import { useEnergyOn } from '@/stores/energyStore';
import { StagePortrait } from '@/features/home/StagePortrait';
import { useToday } from '@/features/home/useToday';
import type { DayPart } from './nowNext';
import { lowEnergyDay, MAX_REPICKS, pickOne } from './pickOne';
import { openTool, useTodayTools } from './todayTools';
import { endPick, startTogether } from './toolActions';
import { quietMotionNow, toolSound } from './toolsShared';

/** How long the drum-roll lasts (the first pick, then "Another one"). */
const ROLL_MS = 900;
const REROLL_MS = 650;

export function PickCard({ simplified = false }: { simplified?: boolean }) {
  const today = useToday();
  const round = useTodayTools((s) => s.pick) ?? 0;
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const stage = useProgress((s) => s.stage);
  const gentleUntil = useProfile((s) => s.gentleUntil);
  const moods = useMood((s) => s.entries);
  const completions = useHabits((s) => s.completions);
  // "Short steps" (What helps you?, calm batch): small, easy tasks first every day, as on a low-energy day.
  const shortSteps = usePrefs((s) => s.shortSteps);
  // "Timers help me": Start opens a 2-minute timer first.
  const timersFirst = usePrefs((s) => s.timers);
  const energy = useEnergyOn(today.day);
  const low = shortSteps || lowEnergyDay({ day: today.day, moods, gentleUntil, completions, energy });
  const part = today.part as DayPart;
  // The picks shown so far in this round (the newest is the one on the card).
  const [shown, setShown] = useState<string[]>([]);
  const [rolling, setRolling] = useState(false);
  const quiet = useMemo(quietMotionNow, [round]);
  const startRef = useRef<HTMLButtonElement>(null);
  // The drum-roll's beats (cleared if the card goes away mid-roll: no stray sound afterwards).
  const beats = useRef<number[]>([]);
  const later = (fn: () => void, ms: number) => void beats.current.push(window.setTimeout(fn, ms));
  useEffect(() => () => beats.current.forEach((t) => window.clearTimeout(t)), []);

  const next = (exclude: readonly string[]) =>
    pickOne({ habits: today.scheduled, isDone: today.isDone, part, lowEnergy: low, exclude, seed: `${today.day}:${round}` });

  const roll = (exclude: readonly string[], ms: number) => {
    const h = next(exclude);
    if (!h) return;
    setShown([...exclude, h.id]);
    useTodayTools.setState({ picked: h.id });
    if (quiet) {
      toolSound('reveal');
      return;
    }
    setRolling(true);
    useStage.getState().trigger('excited');
    haptic('light');
    for (const at of [0, 0.3, 0.6]) later(() => toolSound('roll'), at * ms);
    later(() => {
      setRolling(false);
      toolSound('reveal');
    }, ms);
  };

  // A new round: the first pick (its beats are dropped if the effect is undone, e.g. React's development double run).
  useEffect(() => {
    roll([], ROLL_MS);
    return () => {
      beats.current.forEach((t) => window.clearTimeout(t));
      beats.current = [];
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round]);
  // Focus moves to Start once the pick is shown (quietly: no ring unless the keyboard is in use).
  useEffect(() => {
    if (!rolling && shown.length) focusQuietly(startRef.current);
  }, [rolling, shown.length]);

  const current = today.scheduled.find((h) => h.id === shown[shown.length - 1]) ?? null;
  const left = next(shown) !== null && shown.length <= MAX_REPICKS;
  const done = !!current && today.isDone(current);

  const start = () => {
    if (!current) return;
    endPick();
    if (simplified) useTodayTools.setState({ front: current.id });
    openTool(current.steps.length && !timersFirst ? { kind: 'steps', habitId: current.id } : { kind: 'timer', habitId: current.id });
  };
  // (b7) or do it together: Mallow starts its small version of the task at once
  const together = () => {
    if (!current) return;
    endPick();
    if (simplified) useTodayTools.setState({ front: current.id });
    startTogether(current.id);
  };

  return (
    <section
      aria-label="Picked for you"
      className={clsx(
        'relative overflow-hidden rounded-[1.6rem] p-3.5 ring-2',
        'bg-[linear-gradient(160deg,#fff8e1,#fdecc0)] ring-[#e8c35a] dark:bg-[linear-gradient(160deg,#3a3320,#2c2717)] dark:ring-[#8a7434] hc:ring-ink',
        !quiet && 'shadow-[0_14px_30px_-18px_rgba(176,122,31,0.75)]',
      )}
    >
      <div className="flex items-center gap-2">
        <motion.span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-white/85 ring-1 ring-white dark:bg-white/10 dark:ring-white/10"
          animate={rolling ? { y: [0, -7, 0, -5, 0, -3, 0] } : { y: 0 }}
          transition={{ duration: ROLL_MS / 1000, ease: 'easeInOut' }}
          aria-hidden
        >
          <StagePortrait stage={Math.max(1, stage)} size={32} />
        </motion.span>
        <p className="text-[0.86rem] font-extrabold text-[#6b4a0c] dark:text-[#ffe08a]" aria-live="polite">
          {rolling ? `${petName} is choosing…` : current ? 'Let’s do this one:' : 'Nothing left to pick today.'}
        </p>
        {current && !rolling && (
          <span className="ml-auto rounded-full bg-white/75 px-2.5 py-1 text-[0.7rem] leading-none font-extrabold text-[#6b4a0c] dark:bg-white/10 dark:text-[#ffe08a]">
            {TIME_OF_DAY_LABEL[current.timeOfDay]}
          </span>
        )}
      </div>
      {rolling && (
        <motion.span
          className="pointer-events-none absolute inset-x-0 top-[calc(50%-2rem)] mx-auto grid size-20 place-items-center rounded-full bg-white/70 dark:bg-white/10"
          animate={{ y: [0, -14, 0, -10, 0, -6, 0] }}
          transition={{ duration: ROLL_MS / 1000, ease: 'easeInOut' }}
          aria-hidden
        >
          <StagePortrait stage={Math.max(1, stage)} size={64} />
        </motion.span>
      )}
      {current ? (
        // (the same size while the drum-roll plays, so nothing moves when the pick appears)
        <div className={clsx('transition-opacity duration-300', rolling ? 'opacity-0' : 'opacity-100')} aria-hidden={rolling || undefined}>
          <div className="mt-2.5 flex items-center gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-[1rem] bg-white/80 dark:bg-white/10" aria-hidden>
              <HabitIcon emoji={current.emoji} size={38} />
            </span>
            <p className="min-w-0 flex-1 font-display text-[1.16rem] leading-snug font-semibold text-ink">{current.title}</p>
          </div>
          {low && current.lowEnergy && !done && (
            <p className="mt-2 flex items-center gap-1.5 text-[0.84rem] font-bold text-ink-soft">
              <BatteryLow size={16} className="shrink-0" aria-hidden />
              <span>
                The tiny version counts too: <span className="text-ink">{current.lowEnergy}</span>
              </span>
            </p>
          )}
          {done ? (
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-sm font-bold text-ink-soft">That one is done.</p>
              <Button size="sm" variant="secondary" onClick={endPick}>
                Close
              </Button>
            </div>
          ) : (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button ref={startRef} size="md" block className="col-span-2" icon={<Play size={18} fill="currentColor" />} disabled={rolling} onClick={start}>
                Start
              </Button>
              <Button
                size="md"
                variant="secondary"
                block
                className="col-span-2"
                icon={
                  <span className="grid size-7 place-items-center overflow-hidden rounded-full bg-white/85 dark:bg-white/10" aria-hidden>
                    <StagePortrait stage={Math.max(1, stage)} size={24} />
                  </span>
                }
                disabled={rolling}
                onClick={together}
                aria-label={`Do it together: ${current.title}`}
              >
                Do it together
              </Button>
              {/* "Another one" at most twice (and only while there is another one) */}
              {left && (
                <Button size="md" variant="secondary" className="max-[380px]:px-3" icon={<RefreshCw size={17} />} disabled={rolling} onClick={() => roll(shown, REROLL_MS)}>
                  Another one
                </Button>
              )}
              <Button size="md" variant="ghost" className={clsx('max-[380px]:px-3', !left && 'col-span-2')} disabled={rolling} onClick={endPick}>
                Not now
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-3 flex justify-end">
          <Button size="sm" variant="secondary" onClick={endPick}>
            Close
          </Button>
        </div>
      )}
    </section>
  );
}
