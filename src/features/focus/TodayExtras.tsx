/**
 * Today's helpers (focus batch), the small chunk that comes with Home (right after the app's first load): the
 * list's header ("Pick one for me" and Now / Next / Later), a row's helpers (b7's "Do it together" first, then its
 * steps and a timer) and Simplified mode's lines under its card. The sheets and the pick card wait in the larger chunk
 * (TodayHelpers.tsx).
 */
import clsx from 'clsx';
import { ListChecks, ListPlus, Pencil, Timer } from 'lucide-react';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system';
import type { Habit } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { StagePortrait } from '@/features/home/StagePortrait';
import { NowNextBar } from './NowNextBar';
import { bucketOf, type DayBucket, type DayFilter, type DayPart } from './nowNext';

export { inFilter } from './nowNext';
// b9 routine: "One at a time" (features/routine), a routine header's way in and the run's host, ride in this chunk
export { RoutineButton, RoutineHost } from '@/features/routine/RoutineSlots';
import { openTool, todayTools, useTodayTools } from './todayTools';
import { editSteps, startPick, startTimerFor, startTogether } from './toolActions';
import { StepsEditor } from './StepsEditor';

/** "Pick one for me": the card (from the helpers' chunk), in place of what asked for it. */
function PickSlot({ simplified = false }: { simplified?: boolean }) {
  const round = useTodayTools((s) => s.pick);
  const m = todayTools.use();
  return m ? <m.PickCard key={round ?? 0} simplified={simplified} /> : <div className="h-52" aria-hidden />;
}

/** Simplified mode: the pick takes the card's place. */
export const SimplifiedPick = (_props: object) => <PickSlot simplified />;

/** How many habits are still to do in each bucket (done ones don't count). */
export function bucketCounts(habits: readonly Habit[], isDone: (h: Habit) => boolean, current: DayPart): Record<DayBucket, number> {
  const n: Record<DayBucket, number> = { now: 0, next: 0, later: 0, anytime: 0 };
  for (const h of habits) {
    const b = bucketOf(h.timeOfDay, current);
    if (b && !isDone(h)) n[b] += 1;
  }
  return n;
}

/** Now / Next / Later with nothing in it (literal: what is shown, not what was missed). */
const EMPTY_FILTER: Record<Exclude<DayFilter, 'all'>, string> = {
  now: 'Nothing is planned for this part of the day.',
  next: 'Nothing is planned for the next part of the day.',
  later: 'Nothing is planned for later today.',
  anytime: 'No anytime tasks today.',
};

const tap = () => {
  sound.play('ui_tap_soft');
  haptic('light');
};

function PickButton({ stage, className }: { stage: number; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => {
        tap();
        startPick();
      }}
      className={clsx(
        'flex items-center justify-center gap-2 rounded-full bg-[#fff3d1] px-4 font-display font-semibold text-[#5c3f08] ring-1 ring-[#f0d68e] transition hover:bg-[#ffecbd] active:scale-[0.98] dark:bg-[#3a3320] dark:text-[#ffe08a] dark:ring-[#5a4e2a] hc:ring-2 hc:ring-ink',
        className,
      )}
    >
      <span className="grid size-7 place-items-center overflow-hidden rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
        <StagePortrait stage={Math.max(1, stage)} size={24} />
      </span>
      Pick one for me
    </button>
  );
}

/** Over the routines: "Pick one for me" (its card shows here) and the Now / Next / Later header. */
export function ListHeader({
  habits,
  isDone,
  part,
  filter,
  onFilter,
  stage,
  shownGroups,
}: {
  habits: readonly Habit[];
  isDone: (h: Habit) => boolean;
  part: DayPart;
  filter: DayFilter;
  onFilter: (f: DayFilter) => void;
  stage: number;
  shownGroups: number;
}) {
  const picking = useTodayTools((s) => s.pick !== null);
  const open = habits.filter((h) => !isDone(h)).length;
  return (
    <>
      {(picking || open >= 2 || habits.length >= 3) && (
        <div className="mt-1 flex flex-col gap-2.5">
          {picking ? <PickSlot /> : open >= 2 && <PickButton stage={stage} className="min-h-12 text-[1rem]" />}
          {habits.length >= 3 && <NowNextBar value={filter} counts={bucketCounts(habits, isDone, part)} onChange={onFilter} />}
        </div>
      )}
      {filter !== 'all' && shownGroups === 0 && (
        <p className="rounded-[1.2rem] bg-surface-2 px-4 py-3 text-center text-sm font-semibold text-ink-soft dark:bg-surface-3">{EMPTY_FILTER[filter]}</p>
      )}
    </>
  );
}

/**
 * (b7) "Do it together", the headline helper: Mallow does a small version of the task beside you while you do it
 * (features/together). A leaf-green pill with Mallow's portrait, 44 px tall.
 */
export function TogetherButton({ habit, className }: { habit: Habit; className?: string }) {
  const stage = useProgress((s) => (s.hatched ? s.stage : 0));
  return (
    <button
      type="button"
      onClick={() => {
        tap();
        startTogether(habit.id);
      }}
      aria-label={`Do it together: ${habit.title}`}
      className={clsx(
        'flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#e6f4d4] px-4 font-display text-[0.98rem] font-semibold text-[#2c5a20] ring-1 ring-[#bcdf9c] transition hover:bg-[#dcefc6] active:scale-[0.98] dark:bg-[#24402b] dark:text-lime dark:ring-[#3b5f40] hc:ring-2 hc:ring-ink',
        className,
      )}
    >
      <span className="grid size-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white/85 dark:bg-white/10" aria-hidden>
        <StagePortrait stage={Math.max(1, stage)} size={24} />
      </span>
      Do it together
    </button>
  );
}

/** A row's helpers (focus batch): small pill buttons in its open panel. */
const toolChip =
  'inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-[0.84rem] font-bold text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-[0.97] dark:bg-black/20';

/**
 * In an open row: (b7) do it together, break it down (step by step, or write the steps right here) and a quick timer
 * (one tap starts it).
 */
export function RowTools({ habit }: { habit: Habit }) {
  const editing = useTodayTools((s) => s.editing === habit.id);
  return (
    <div className="flex flex-col gap-2 px-2.5 pb-2.5">
      <TogetherButton habit={habit} className="w-full" />
      {editing ? (
        <StepsEditor habitId={habit.id} />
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
  );
}

/** The helpers under the card in Simplified mode: quiet pills, 44 px tall. */
const toolPill =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-[0.86rem] font-bold text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-[0.97] dark:bg-surface-3';

/** Simplified mode, under the card: (b7) do it together, its steps or a 2-minute timer, what's next, and "Pick one for me". */
export function SimplifiedExtras({ current, upNext, open, stage }: { current: Habit; upNext: Habit | null; open: number; stage: number }) {
  return (
    <div className="-mt-1 flex flex-col gap-2.5">
      <TogetherButton habit={current} className="w-full" />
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
      {open >= 2 && <PickButton stage={stage} className="mx-auto min-h-11 text-[0.98rem]" />}
    </div>
  );
}
