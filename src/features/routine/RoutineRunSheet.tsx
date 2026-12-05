/**
 * b9 routine, "One at a time" (the run's sheet, its own lazy chunk): go through one of Today's routines with a picture
 * strip that shows what's done, what's now and what's next, a visual schedule with Mallow on the island above it. A
 * light layer like the quick timer's and "Do it together" (a Home card: on phones the camera frames Mallow in the band
 * above it). Always the same layout, top to bottom:
 *
 * - the title ("Morning, one at a time") and Close (every check is kept; a new run starts at the first task not done);
 * - the strip: the tasks as drawn icons in the run's order (rules.ts), done ones ticked and quieter, the current one
 *   larger and ringed, the rest waiting after it; pictures only, while screen readers hear every name and its place;
 * - Now: the task's icon, large, and its title (on a low-energy day the tiny version is the task, as on Today), its
 *   tiny version, and its steps as a short checklist;
 * - Next: the next task with its icon, or "Last one.";
 * - Done; then the tiny version (on a low day, the full one), Timer (the quick timer's sheet for this task) and Later
 *   (this task waits at the end of the run);
 * - once every task is done, a quiet end card: "That’s the morning.", Mallow's line, Close.
 *
 * The moment stays in view. A check of one of its tasks (here, or the quick timer's or Do it together's "Done") plays
 * the tiny-step moment: the camera glances at the habit's plant and it grows (D-184). Meanwhile the sheet rests low,
 * just its title, its strip and "Done: …" with Undo; on phones the moment waits until it has got there (the stage
 * store's `stepHold`, as for the open Today sheet; Home frames the island above it), and on wide screens it sits in
 * Today's column, clear of the island. Once the moment is over it comes back on the next task, keyboard focus on that
 * task's heading and a polite "Now: …". While the quick timer's or Do it together's sheet is open it steps aside, and
 * comes back when that sheet closes. It is modal, so Home's cards and banners wait until the run is closed.
 *
 * Reduced motion and Calm's low stimulation: every change is a cut (no slide, no fade, no shuffle in the strip).
 * Nothing counts or grades, nothing flashes, there is no text field, and no timer unless asked.
 */
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import clsx from 'clsx';
import { ArrowRightToLine, BatteryFull, BatteryLow, Check, Timer, Undo2, X } from 'lucide-react';
import { Button, focusQuietly, useLayer } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { CATEGORY_META } from '@/features/habits/catalog';
import { useCompleteHabit } from '@/features/home/HabitRow';
import { useToday } from '@/features/home/useToday';
import { StagePortrait } from '@/features/home/StagePortrait';
import { routineLine } from '@/features/home/lines/routine';
import { taskShown, type TaskShown } from '@/features/energy/rules';
import { openTool, TODAY_REST_EVENT, useTodayTools } from '@/features/focus/todayTools';
import { sayWhenFree, toolSound, useQuietMotion } from '@/features/focus/toolsShared';
import { stepsKey, ticked } from '@/features/focus/steps';
import { finishQuick } from '@/features/focus/quickTimer';
import { gameEvents } from '@/game/core/events';
import { undoHabit } from '@/game/services/habitService';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useEnergyOn } from '@/stores/energyStore';
import { useFocus } from '@/stores/focusStore';
import { completionKey, TIME_OF_DAY_LABEL, useHabits, type Habit } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { closeRoutine, returnFocus, useRoutineRun } from './runStore';
import { doneLine, endTitle, moveLater, nameInRun, nowStatus, PART_ICON, REST, restOver, runTitle, runView, STATE_WORD, type RunView } from './rules';

/** The sheet resting low while a check's moment plays. */
interface Rest {
  habitId: string;
  /** When the moment was let go (its clock runs from here); null while it waits for the sheet to rest low. */
  releasedAt: number | null;
  /** The stage store's `stepHold` this rest set (0: none). */
  hold: number;
}

/** Where focus lands after a change: the current task's heading, the line while it rests, or the end card. */
type Landing = { seq: number; status: boolean };

/** The sheet's frame: inert while it slides away, so a closing sheet never takes taps or counts as open. */
function Frame({ children }: { children: ReactNode }) {
  const present = useIsPresent();
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center lg:justify-end" role="presentation" inert={!present || undefined}>
      {children}
    </div>
  );
}

/** Now, Next and the buttons (or the end card): folded away while the sheet rests, inert while they go. */
function Fold({ quiet, children }: { quiet: boolean; children: ReactNode }) {
  const present = useIsPresent();
  return (
    <motion.div
      // (a little room round it, so the buttons' rings and lips aren't clipped)
      className="-mx-1.5 -mb-2 overflow-hidden px-1.5 pb-2"
      inert={!present || undefined}
      initial={quiet ? false : { height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={quiet ? { height: 0, opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
    >
      {children}
    </motion.div>
  );
}

/** A habit's icon on a tile in its category's colour. */
function Tile({ habit, size, icon, iconClass, className }: { habit: Habit; size: string; icon: number; iconClass?: string; className?: string }) {
  return (
    <span aria-hidden className={clsx('grid shrink-0 place-items-center', size, className)} style={{ background: `${CATEGORY_META[habit.category].color}55` }}>
      <HabitIcon emoji={habit.emoji} size={icon} className={iconClass} />
    </span>
  );
}

/**
 * The strip: the run's tasks left to right as pictures, each card's place in words for screen readers. It scrolls
 * sideways when the routine is long, keeping the current card in view.
 */
function Strip({ view, label, nameOf, quiet, order }: { view: RunView<Habit>; label: string; nameOf: (h: Habit) => string; quiet: boolean; order: string }) {
  const list = useRef<HTMLOListElement>(null);
  const currentId = view.current?.id ?? null;
  useEffect(() => {
    const ol = list.current;
    const li = ol?.querySelector<HTMLElement>('[data-state="now"]');
    if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
    const left = li.offsetLeft - (ol.clientWidth - li.offsetWidth) / 2;
    if (typeof ol.scrollTo === 'function') ol.scrollTo({ left, behavior: quiet ? 'auto' : 'smooth' });
    else ol.scrollLeft = left;
  }, [currentId, quiet, order]);
  return (
    // (the list scrolls sideways: it is where its cards are measured from, for centring and for Later's reshuffle)
    <motion.ol ref={list} layoutScroll aria-label={label} className="no-scrollbar relative -mx-4 mt-2.5 flex min-h-16 items-center gap-2 overflow-x-auto px-4 py-1.5 min-[361px]:-mx-5 min-[361px]:px-5">
      {view.strip.map(({ item, state }) => (
        <motion.li key={item.id} data-state={state} layout={quiet ? false : 'position'} layoutDependency={order} className="relative shrink-0 list-none">
          <Tile
            habit={item}
            size={state === 'now' ? 'size-[3.25rem] rounded-[1.05rem]' : 'size-10 rounded-[0.85rem]'}
            icon={state === 'now' ? 38 : 28}
            className={clsx(
              state === 'now' && 'ring-[3px] ring-[#5c9e45] ring-offset-2 ring-offset-surface dark:ring-lime hc:ring-ink',
              state === 'done' && 'opacity-50',
              !quiet && 'transition-[width,height,opacity] duration-200',
            )}
          />
          {state === 'done' && (
            <span aria-hidden className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-[#3f8a35] text-white ring-2 ring-surface dark:bg-lime dark:text-[#1c3123] hc:bg-ink hc:text-surface">
              <Check size={12} strokeWidth={3.5} />
            </span>
          )}
          <span className="sr-only">{`${nameOf(item)}: ${STATE_WORD[state]}`}</span>
        </motion.li>
      ))}
    </motion.ol>
  );
}

/** The row under Done: one line where it fits (the tiny version a little wider), wrapping on a narrow phone or with
 * larger text rather than cutting a label short. */
const secondary = 'min-w-0 whitespace-nowrap px-3';
const wide = 'flex-[1.4_1_8.25rem]';
const narrow = 'flex-[1_1_5.5rem]';

export function RoutineRunSheet() {
  const run = useRoutineRun((s) => s.run);
  // (the quick timer's or Do it together's sheet is open: this one steps aside until it closes)
  const aside = useTodayTools((s) => s.open !== null);
  const today = useToday();
  const energy = useEnergyOn(today.day);
  const completions = useHabits((s) => s.completions);
  const stepChecks = useHabits((s) => s.stepChecks);
  const toggleStep = useHabits((s) => s.toggleStep);
  const stage = useProgress((s) => (s.hatched ? s.stage : 0));
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const desktop = useIsDesktop();
  const quiet = useQuietMotion();
  const complete = useCompleteHabit();
  const titleId = useId();
  const nowId = useId();
  const endId = useId();
  const nowEl = useRef<HTMLHeadingElement>(null);
  const restEl = useRef<HTMLParagraphElement>(null);
  const endEl = useRef<HTMLHeadingElement>(null);
  const [rest, setRestState] = useState<Rest | null>(null);
  const restRef = useRef<Rest | null>(null);
  const setRest = (r: Rest | null) => {
    restRef.current = r;
    setRestState(r);
  };
  const [status, setStatus] = useState('');
  const [landing, setLanding] = useState<Landing>({ seq: 0, status: false });
  const land = (withStatus: boolean) => setLanding((l) => ({ seq: l.seq + 1, status: withStatus }));
  const [end, setEnd] = useState<{ run: number; line: string } | null>(null);

  // (the last run, kept while the sheet slides away)
  const last = useRef(run);
  if (run) last.current = run;
  const shown = run ?? last.current;
  const part = shown?.part ?? 'morning';
  const items = today.groups.find((g) => g.part === part)?.items ?? [];
  const later = shown?.later ?? [];
  const view = runView(items, today.isDone, later);
  const open = !!run && !aside && items.length > 0;
  const current = view.current;
  // (what a task is called: on a low day the tiny version is the task, as on Today; once done, what was done)
  const shownAs = (h: Habit): TaskShown => taskShown(h, energy, null);
  const nameOf = (h: Habit) => nameInRun(h, shownAs(h).title, completions[completionKey(h.id, today.day)] ?? null);
  const task = current ? shownAs(current) : null;
  const nextTask = view.next ? shownAs(view.next) : null;
  const restHabit = rest ? (items.find((h) => h.id === rest.habitId) ?? null) : null;

  // a routine that is gone (a new day without it): the run ends
  useEffect(() => {
    if (run && items.length === 0) closeRoutine();
  }, [run, items.length]);

  // a new run starts clean (no rest, no status); and a hold this sheet set never outlives it
  const startedAt = run?.startedAt ?? 0;
  useEffect(() => {
    setRest(null);
    setStatus('');
    return () => {
      const r = restRef.current;
      if (r?.hold && useStage.getState().stepHold === r.hold) useStage.setState({ stepHold: 0 });
    };
  }, [startedAt]);

  // A check of one of the routine's tasks (here, or in the quick timer's or Do it together's sheet): the sheet rests low
  // while its moment plays. On phones, with this sheet up, the moment waits until it has rested (Home frames the island
  // above it then); its clock starts at once otherwise (wide screens, or this sheet aside).
  const live = useRef({ items, aside, desktop });
  live.current = { items, aside, desktop };
  useEffect(() => {
    if (!startedAt) return;
    return gameEvents.on('habit:completed', ({ habitId }) => {
      const l = live.current;
      if (!l.items.some((h) => h.id === habitId)) return;
      const now = Date.now();
      const hold = !l.aside && !l.desktop ? now : 0;
      if (hold) useStage.setState({ stepHold: hold });
      setRest({ habitId, releasedAt: hold ? null : now, hold });
      setStatus('');
      land(false);
    });
  }, [startedAt]);

  /** The sheet has rested low (its fold went, or the time a slide may take is up): the moment may start. */
  const release = () => {
    const r = restRef.current;
    if (!r || r.releasedAt !== null) return;
    if (r.hold && useStage.getState().stepHold === r.hold) useStage.setState({ stepHold: 0 });
    setRest({ ...r, releasedAt: Date.now() });
  };
  useEffect(() => {
    if (!rest || rest.releasedAt !== null) return;
    const t = window.setTimeout(release, quiet ? REST.quietRelease : REST.release);
    return () => window.clearTimeout(t);
    // (release reads refs)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rest?.habitId, rest?.releasedAt, quiet]);
  // …and once the moment is over, it comes back on the next task
  useEffect(() => {
    if (!rest || rest.releasedAt === null) return;
    const t = window.setInterval(() => {
      const r = restRef.current;
      if (!r || !restOver({ now: Date.now(), releasedAt: r.releasedAt, stepping: useStage.getState().stepping })) return;
      setRest(null);
      land(true);
    }, 100);
    return () => window.clearInterval(t);
  }, [rest?.habitId, rest?.releasedAt]);

  const undo = () => {
    const r = restRef.current;
    if (!r) return;
    if (r.hold && useStage.getState().stepHold === r.hold) useStage.setState({ stepHold: 0 });
    if (undoHabit(r.habitId, { day: today.day })) sound.play('habit_undo');
    setRest(null);
    land(true);
  };

  // Focus lands where the change is (the heading of the task now, the line while it rests, the end card's heading),
  // quietly unless the keyboard is in use; after a check or "Later" a polite status says what is now.
  useEffect(() => {
    if (!open || landing.seq === 0) return;
    const resting = !!restRef.current;
    if (landing.status) setStatus(resting ? '' : view.finished ? endTitle(part) : task ? nowStatus(task.title) : '');
    const t = window.setTimeout(() => focusQuietly(resting ? restEl.current : view.finished ? endEl.current : nowEl.current), 30);
    return () => window.clearTimeout(t);
    // (only on a landing; what it lands on is read as it is now)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landing.seq]);
  // (each time it shows: opening, or back from the quick timer's or Do it together's sheet)
  useEffect(() => {
    if (open) land(false);
  }, [open]);

  // Escape or the scrim closes it; focus goes back to the routine's "One at a time" (after the layer has let the app
  // behind it go, so it can take focus)
  useLayer(open, { onEscape: closeRoutine });
  useEffect(() => {
    if (!open) return;
    return () => {
      if (!useRoutineRun.getState().run) returnFocus();
    };
  }, [open]);
  // phones: the Today sheet rests at its peek, so the island shows above this one
  useLayoutEffect(() => {
    if (open && !desktop) window.dispatchEvent(new Event(TODAY_REST_EVENT));
  }, [open, desktop]);

  // Mallow's line as the run starts (never over another reply; let go if the run has ended meanwhile)
  const said = useRef(0);
  useEffect(() => {
    if (!open || !startedAt || said.current === startedAt) return;
    said.current = startedAt;
    sayWhenFree(routineLine('start'), () => useRoutineRun.getState().run?.startedAt === startedAt);
  }, [open, startedAt]);
  // …and the end card's, chosen once the last task is done
  useEffect(() => {
    if (view.finished && startedAt && end?.run !== startedAt) setEnd({ run: startedAt, line: routineLine('end') });
  }, [view.finished, startedAt, end?.run]);

  const later_ = () => {
    const r = useRoutineRun.getState().run;
    if (!r || !current) return;
    useRoutineRun.setState({ run: { ...r, later: moveLater(r.later, current.id) } });
    land(true);
  };

  /** Check a task off the way Today does; a quick timer running for it ends as the timer sheet's own Done ends it. */
  const check = (habit: Habit, el: HTMLElement, tiny: boolean) => {
    if (useFocus.getState().quick?.habitId === habit.id) finishQuick();
    complete(habit, el, tiny);
  };

  const checks = current ? ticked(current, stepChecks[stepsKey(current.id, today.day)]) : [];
  const toggle = (stepId: string, el: HTMLElement) => {
    if (!current) return;
    const on = checks.includes(stepId);
    const after = ticked(current, toggleStep(current.id, today.day, stepId));
    toolSound(on ? 'untick' : 'tick');
    // (the last step ticked: the task is done, its full version, as in Today's row)
    if (!on && after.length === current.steps.length) check(current, el, false);
  };

  let body: ReactNode = null;
  if (view.finished) {
    body = (
      <>
        <section aria-labelledby={endId} className="mt-3 flex items-center gap-3 rounded-[1.5rem] bg-[linear-gradient(160deg,#ecf8dc,#d5efb9)] p-3.5 ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:ring-[#335239] hc:ring-2 hc:ring-ink">
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full bg-white/80 dark:bg-white/10" aria-hidden>
            <StagePortrait stage={Math.max(1, stage)} size={48} />
          </span>
          <div className="min-w-0 flex-1">
            <h3 id={endId} ref={endEl} tabIndex={-1} className="rounded-md font-display text-[1.2rem] leading-snug font-semibold text-ink">
              {endTitle(part)}
            </h3>
            {end && end.run === shown?.startedAt && (
              <p className="mt-0.5 text-[0.9rem] leading-snug font-semibold text-ink-soft">
                <span className="sr-only">{`${petName} says: `}</span>
                {end.line}
              </p>
            )}
          </div>
        </section>
        <Button size="md" variant="secondary" block className="mt-3" onClick={closeRoutine}>
          Close
        </Button>
      </>
    );
  } else if (current && task) {
    const tiny = current.lowEnergy?.trim();
    // (on a low day the tiny version is the task: the steps belong to the full one)
    const steps = task.tiny ? [] : current.steps;
    const step = steps.find((x) => !checks.includes(x.id)) ?? null;
    body = (
      <>
        <section aria-labelledby={nowId} className="mt-2.5 rounded-[1.5rem] bg-[linear-gradient(160deg,#ecf8dc,#d5efb9)] p-3.5 ring-1 ring-[#c4e3a4] dark:bg-[linear-gradient(160deg,#25402d,#1c3123)] dark:ring-[#335239] hc:ring-2 hc:ring-ink">
          <div className="flex items-center gap-3">
            {/* (a little smaller on a narrow phone, so its words have the room) */}
            <Tile habit={current} size="size-14 rounded-[1.1rem] shadow-[0_6px_14px_-10px_rgba(47,94,42,0.8)] max-[360px]:size-11" icon={44} iconClass="max-[360px]:size-[34px]" />
            <div className="min-w-0 flex-1">
              {/* (its name in words, the same everywhere: "Now: Wash face") */}
              <h3 id={nowId} ref={nowEl} tabIndex={-1} aria-label={`Now: ${task.title}`} className="rounded-md">
                <span className="block text-[0.78rem] font-extrabold text-[#3f7a2a] dark:text-lime">Now</span>
                <span className="block font-display text-[1.28rem] leading-snug font-semibold break-words text-ink">{task.title}</span>
              </h3>
              {/* b7 energy: on a low day the tiny version is the task; otherwise its tiny version, if it has one */}
              {task.tiny ? (
                <p className="mt-0.5 text-[0.84rem] leading-snug font-bold text-ink-soft">The tiny version of “{task.full}”</p>
              ) : tiny ? (
                <p className="mt-0.5 text-[0.84rem] leading-snug font-bold text-ink-soft">Tiny version: {tiny}</p>
              ) : null}
            </div>
          </div>
          {/* its steps, a short checklist in one row (a mini strip, so the island stays in view on a short phone): a check
              for each, in order, ticked when done and the first one not done ringed, with that step's words beside it */}
          {steps.length > 0 && (
            <div role="group" aria-label={`Steps for ${task.title}`} className="mt-2 flex flex-wrap items-center gap-x-0.5 gap-y-1">
              {steps.map((s) => {
                const on = checks.includes(s.id);
                return (
                  <button key={s.id} type="button" aria-pressed={on} aria-label={s.title} onClick={(e) => toggle(s.id, e.currentTarget)} className="grid size-11 shrink-0 place-items-center rounded-full">
                    <span
                      aria-hidden
                      className={clsx(
                        'grid size-8 place-items-center rounded-full',
                        on
                          ? 'bg-[#3f8a35] text-white dark:bg-lime dark:text-[#1c3123] hc:bg-ink hc:text-surface'
                          : s.id === step?.id
                            ? 'bg-white ring-[3px] ring-[#5c9e45] dark:bg-white/10 dark:ring-lime hc:ring-ink'
                            : 'bg-white/70 ring-2 ring-[#9fc987] dark:bg-white/5 dark:ring-[#4d7a53] hc:ring-ink',
                      )}
                    >
                      {on && <Check size={17} strokeWidth={3.5} />}
                    </span>
                  </button>
                );
              })}
              <p className="min-w-0 flex-1 basis-[7rem] pl-1 text-[0.95rem] leading-snug font-semibold break-words text-ink">{step ? step.title : 'Every step is ticked.'}</p>
            </div>
          )}
        </section>
        <p className="mt-2 flex min-h-9 items-center gap-2 px-1 text-[0.92rem] font-bold text-ink-soft">
          {view.next && nextTask ? (
            <>
              <span className="shrink-0">Next:</span>
              <Tile habit={view.next} size="size-8 rounded-[0.6rem]" icon={24} />
              <span className="min-w-0 break-words text-ink">{nextTask.title}</span>
            </>
          ) : (
            'Last one.'
          )}
        </p>
        <div className="mt-2.5 flex flex-col gap-2">
          <Button size="md" block sfx={false} icon={<Check size={20} strokeWidth={3} />} onClick={(e) => check(current, e.currentTarget, task.tiny)} aria-label={`Done: ${task.title}`}>
            Done
          </Button>
          <div className="flex flex-wrap gap-2">
            {tiny &&
              (task.tiny ? (
                <Button size="sm" variant="secondary" className={clsx(secondary, wide)} sfx={false} icon={<BatteryFull size={18} aria-hidden />} onClick={(e) => check(current, e.currentTarget, false)} aria-label={`Full version: ${current.title}`}>
                  Full version
                </Button>
              ) : (
                <Button size="sm" variant="secondary" className={clsx(secondary, wide)} sfx={false} icon={<BatteryLow size={18} aria-hidden />} onClick={(e) => check(current, e.currentTarget, true)} aria-label={`Tiny version: ${tiny}`}>
                  Tiny version
                </Button>
              ))}
            <Button size="sm" variant="secondary" className={clsx(secondary, narrow)} icon={<Timer size={18} aria-hidden />} onClick={() => openTool({ kind: 'timer', habitId: current.id })} aria-label={`Timer for ${task.title}`}>
              Timer
            </Button>
            {view.next && (
              <Button size="sm" variant="secondary" className={clsx(secondary, narrow)} icon={<ArrowRightToLine size={18} aria-hidden />} onClick={later_} aria-label={`Later: ${task.title} goes to the end`}>
                Later
              </Button>
            )}
          </div>
        </div>
      </>
    );
  }

  const done = restHabit ? nameOf(restHabit) : null;
  const label = TIME_OF_DAY_LABEL[part];
  // (reduced motion and low stimulation: cuts, so nothing lingers on its way out)
  const fold = !rest && (
    <Fold key="fold" quiet={quiet}>
      {body}
    </Fold>
  );

  if (typeof document === 'undefined') return null;
  const panel = open && (
    <Frame key="routine">
      {/* a light layer: the island and Mallow stay in view (clear while the sheet rests for the moment) */}
      <motion.div
        className={clsx('absolute inset-0 bg-[rgba(20,32,26,0.12)]', rest && 'pointer-events-none')}
        initial={{ opacity: 0 }}
        animate={{ opacity: rest ? 0 : 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: quiet ? 0 : 0.2 }}
        onClick={closeRoutine}
      />
      <motion.div
        data-home-card=""
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-rest={rest ? '' : undefined}
        tabIndex={-1}
        className="relative z-10 max-h-[calc(100dvh-var(--safe-top,0px)-96px)] w-full max-w-lg overflow-y-auto overscroll-contain rounded-t-[2rem] bg-surface px-4 pt-3 pb-[max(16px,var(--safe-bottom))] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.35)] outline-none min-[361px]:px-5 lg:mr-6 lg:mb-6 lg:w-[420px] lg:rounded-[2rem] lg:pb-5"
        initial={quiet ? false : { y: '100%' }}
        animate={{ y: 0 }}
        exit={quiet ? { opacity: 0, transition: { duration: 0 } } : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 260, damping: 30 }}
      >
        <div className="mx-auto h-1.5 w-11 rounded-full bg-ink-faint/40 lg:hidden" aria-hidden />
        <div className="mt-2 flex items-start gap-2.5">
          <HabitIcon emoji={PART_ICON[part]} size={28} className="mt-0.5" />
          <h2 id={titleId} className="min-w-0 flex-1 font-display text-[1.1rem] leading-snug font-semibold break-words text-ink min-[361px]:text-[1.2rem]">
            {runTitle(label)}
          </h2>
          <button
            type="button"
            aria-label="Close. Everything you did is kept"
            onClick={closeRoutine}
            className="-mt-1.5 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-[0.9rem] font-bold text-ink-soft transition hover:bg-surface-2 active:scale-[0.97] min-[361px]:px-3"
          >
            <X size={18} strokeWidth={2.5} aria-hidden />
            Close
          </button>
        </div>
        <Strip view={view} label={`${label} routine, in order`} nameOf={nameOf} quiet={quiet} order={later.join(' ')} />
        {quiet ? (
          fold
        ) : (
          <AnimatePresence initial={false} onExitComplete={release}>
            {fold}
          </AnimatePresence>
        )}
        {rest && done && (
          <div className="mt-3 flex items-center gap-2 rounded-[1.25rem] bg-[#eef8e3] py-1 pr-1 pl-3.5 ring-1 ring-[#cfe7b4] dark:bg-[#22392a] dark:ring-[#2f4a37] hc:ring-2 hc:ring-ink">
            <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-[#3f8a35] text-white dark:bg-lime dark:text-[#1c3123] hc:bg-ink hc:text-surface">
              <Check size={14} strokeWidth={3.5} />
            </span>
            <p ref={restEl} tabIndex={-1} className="min-w-0 flex-1 rounded-md py-2 text-[0.95rem] leading-snug font-bold break-words text-ink">
              {doneLine(done)}
            </p>
            <Button size="sm" variant="ghost" className="shrink-0 px-3" sfx={false} icon={<Undo2 size={17} aria-hidden />} onClick={undo} aria-label={`Undo: ${done}`}>
              Undo
            </Button>
          </div>
        )}
        <p className="sr-only" role="status" aria-live="polite">
          {status}
        </p>
      </motion.div>
    </Frame>
  );
  return createPortal(quiet ? panel : <AnimatePresence>{panel}</AnimatePresence>, document.body);
}
