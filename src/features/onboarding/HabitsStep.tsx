/**
 * First habits: up to five picks from six suggestions tailored to the goals (three of them marked "Suggested"),
 * plus an optional habit written in your own words. Each pick says when it fits and roughly how long it takes
 * ("Morning · 1 min"). A few calm shortcuts, never a wall of options:
 * - "Pick for me" picks the three suggested ones (a gentle, balanced few: habitPicks.ts `pickForMe`);
 * - "Start with a routine" opens the 8 starter routines (RoutinePickSheet) and makes one's tasks the picks;
 * - "Show more" adds six more ideas on three shelves (twelve at most on screen).
 * In a replay (Settings → Replay welcome) nothing is planted: the button just moves on.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Check, ChevronDown, ListChecks, Plus, Sparkles } from 'lucide-react';
import { Button, TextField } from '@/design-system';
import { HabitIcon } from '@/design-system/stickers/HabitIcon';
import { CATEGORY_META, type HabitTemplate } from '@/features/habits/catalog';
import { resolvePick, routineById, routinePickId, routineTasks, templateById, type Routine } from '@/features/habits/library';
import { sound } from '@/sound/soundEngine';
import { haptic } from '@/design-system/haptics';
import { MAX_FIRST_HABITS, habitPickMeta, moreFirstHabits, pickForMe } from './habitPicks';
import { Kicker, StepTitle } from './parts';
import { RoutinePickSheet } from './RoutinePickSheet';

type Note = 'limit' | 'picked' | 'routine' | null;

/** The routine a set of picks came from, if any ("r-morning/t-water" → r-morning). */
const routineOf = (picks: readonly string[]): string | null => {
  for (const p of picks) {
    const r = resolvePick(p)?.routine;
    if (r) return r.id;
  }
  return null;
};

export function HabitsStep({
  options,
  picked,
  onPicked,
  custom,
  onCustom,
  onPlant,
  replay = false,
}: {
  options: string[];
  picked: string[];
  onPicked: (ids: string[]) => void;
  custom: string;
  onCustom: (v: string) => void;
  onPlant: () => void;
  /** A look back: your habits stay as they are, so the button only moves on. */
  replay?: boolean;
}) {
  const [writeOwn, setWriteOwn] = useState(custom.trim().length > 0);
  const [note, setNote] = useState<Note>(null);
  const suggested = useMemo(() => pickForMe(options), [options]);
  const more = useMemo(() => moreFirstHabits(options), [options]);
  const moreIds = more.flatMap((g) => g.ids);
  // Shown once asked for (and after Back, when one of them is picked); never hidden again, so nothing jumps.
  const [showMore, setShowMore] = useState(() => picked.some((p) => moreIds.includes(resolvePick(p)?.template.id ?? '')));
  const [routineId, setRoutineId] = useState<string | null>(() => routineOf(picked));
  const [sheetOpen, setSheetOpen] = useState(false);
  const routine = routineId ? routineById(routineId) : undefined;
  // Buttons that disappear when pressed ("Show more", "Remove routine") hand keyboard focus on.
  const moreRef = useRef<HTMLDivElement>(null);
  const routineButton = useRef<HTMLButtonElement>(null);
  const focusMore = useRef(false);
  useEffect(() => {
    if (!showMore || !focusMore.current) return;
    focusMore.current = false;
    moreRef.current?.querySelector<HTMLElement>('button')?.focus();
  }, [showMore]);

  // A routine's task and the same task in the grid are one pick.
  const pickedTemplates = [...new Set(picked.map((p) => resolvePick(p)?.template.id).filter((x): x is string => !!x))];
  const hasCustom = custom.trim().length > 0;
  const count = pickedTemplates.length + (hasCustom ? 1 : 0);
  const room = MAX_FIRST_HABITS - (hasCustom ? 1 : 0);

  const toggle = (t: HabitTemplate) => {
    if (pickedTemplates.includes(t.id)) {
      sound.play('ui_toggle_off');
      setNote(null);
      onPicked(picked.filter((p) => resolvePick(p)?.template.id !== t.id));
      return;
    }
    if (count >= MAX_FIRST_HABITS) {
      sound.play('ui_error_gentle');
      haptic('light');
      setNote('limit');
      return;
    }
    sound.play('ui_toggle_on');
    haptic('light');
    setNote(null);
    onPicked([...picked, routine && routine.tasks.includes(t.id) ? routinePickId(routine.id, t.id) : t.id]);
  };

  const pickForMeNow = () => {
    sound.play('ui_tap_confirm');
    haptic('light');
    setRoutineId(null);
    onPicked(suggested.slice(0, room));
    setNote('picked');
  };

  const applyRoutine = (r: Routine, ids: string[]) => {
    setSheetOpen(false);
    setRoutineId(r.id);
    onPicked(ids.map((id) => routinePickId(r.id, id)));
    setNote('routine');
  };

  const removeRoutine = () => {
    sound.play('ui_toggle_off');
    const ids = routine?.tasks ?? [];
    onPicked(picked.filter((p) => !resolvePick(p)?.routine && !ids.includes(p)));
    setRoutineId(null);
    setNote(null);
    routineButton.current?.focus();
  };

  const card = (t: HabitTemplate, highlight = false) => (
    <PickCard key={t.id} t={t} on={pickedTemplates.includes(t.id)} suggested={highlight} onToggle={() => toggle(t)} />
  );

  const noteText =
    note === 'limit'
      ? 'Five is plenty to start. You can add more later.'
      : note === 'picked'
        ? `Picked ${Math.min(room, suggested.length)} gentle tasks for you. Tap any to change it.`
        : note === 'routine' && routine
          ? `${routine.title}: ${pickedTemplates.length} task${pickedTemplates.length === 1 ? '' : 's'} picked.`
          : replay
            ? 'Your own habits stay just as they are.'
            : 'You can change these anytime.';

  return (
    <>
      <Kicker>Your first tiny habits</Kicker>
      <StepTitle>Pick 1–5 tiny habits</StepTitle>
      <p className={clsx('mt-1 text-sm transition-colors', note === 'limit' ? 'font-bold text-[#8a5a12] dark:text-[#ffd27a]' : 'text-ink-soft')} aria-live="polite">
        {noteText}
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={pickForMeNow}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-[#fff1c7] px-3.5 text-sm font-extrabold text-[#6b4a06] ring-1 ring-[#f0d68a] transition active:scale-[0.97] dark:bg-[#4a3a12] dark:text-sun dark:ring-[#6b5520] hc:ring-2 hc:ring-ink"
        >
          <Sparkles size={16} aria-hidden /> Pick for me
        </button>
        <button
          ref={routineButton}
          type="button"
          onClick={() => {
            sound.play('ui_tap_soft');
            setSheetOpen(true);
          }}
          className="flex min-h-11 items-center gap-1.5 rounded-full bg-surface-2 px-3.5 text-sm font-extrabold text-ink ring-1 ring-line transition active:scale-[0.97] dark:bg-surface-3/70 hc:ring-2 hc:ring-ink"
        >
          <ListChecks size={16} aria-hidden /> Start with a routine
        </button>
      </div>

      {routine && (
        <section aria-label={`${routine.title} routine`} className="mt-3 rounded-[1.3rem] bg-surface-2/80 p-2.5 dark:bg-surface-3/40">
          <div className="mb-2 flex items-center justify-between gap-2 pl-1.5">
            <p className="flex min-w-0 items-center gap-1.5 font-display font-semibold text-ink">
              <HabitIcon emoji={routine.emoji} size={24} />
              <span className="truncate">{routine.title}</span>
            </p>
            <button
              type="button"
              onClick={removeRoutine}
              className="min-h-11 shrink-0 rounded-full px-2.5 text-sm font-bold text-primary-strong hover:bg-surface-3"
            >
              Remove routine
            </button>
          </div>
          {/* one column: a routine is done in order */}
          <div className="grid grid-cols-1 gap-2">{routineTasks(routine).map((t) => card(t))}</div>
        </section>
      )}

      <div className={clsx('mt-3', PICK_GRID)}>
        {options.map((id) => {
          const t = templateById(id);
          return t ? card(t, suggested.includes(id)) : null;
        })}
      </div>

      <div ref={moreRef}>
        {showMore &&
          more.map((g) => (
            <section key={g.category} aria-label={CATEGORY_META[g.category].label} className="mt-3">
              <h3 className="mb-1.5 px-1 text-[0.7rem] font-extrabold tracking-[0.1em] text-ink-soft uppercase">{CATEGORY_META[g.category].label}</h3>
              <div className={PICK_GRID}>
                {g.ids.map((id) => {
                  const t = templateById(id);
                  return t ? card(t) : null;
                })}
              </div>
            </section>
          ))}
      </div>

      {writeOwn ? (
        <TextField
          className="mt-3"
          label="Or write your own"
          placeholder="e.g. Feed the cat"
          value={custom}
          maxLength={80}
          autoFocus
          enterKeyHint="done"
          onChange={(e) => {
            const v = e.target.value;
            if (!hasCustom && v.trim() && pickedTemplates.length >= MAX_FIRST_HABITS) {
              setNote('limit');
              return;
            }
            onCustom(v);
          }}
        />
      ) : null}
      {(!writeOwn || (!showMore && more.length > 0)) && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2">
          {!writeOwn && (
            <button
              type="button"
              onClick={() => setWriteOwn(true)}
              className="flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-primary-strong hover:bg-surface-2"
            >
              <Plus size={16} /> Write your own
            </button>
          )}
          {!showMore && more.length > 0 && (
            <button
              type="button"
              onClick={() => {
                sound.play('ui_tap_soft');
                focusMore.current = true;
                setShowMore(true);
              }}
              className="ml-auto flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-bold text-primary-strong hover:bg-surface-2"
            >
              Show more <ChevronDown size={16} aria-hidden />
            </button>
          )}
        </div>
      )}
      {replay ? (
        <Button block size="lg" className="mt-3" onClick={onPlant}>
          Next
        </Button>
      ) : (
        <Button block size="lg" className="mt-3" disabled={count === 0} onClick={onPlant}>
          {count === 0 ? 'Pick at least one' : `Plant ${count} habit${count === 1 ? '' : 's'}`}
        </Button>
      )}
      <RoutinePickSheet open={sheetOpen} onClose={() => setSheetOpen(false)} max={room} onUse={applyRoutine} />
    </>
  );
}

/**
 * b7 fix-layout: the ideas sit two to a row only where each card has room for the widest word of any task's title
 * ("Unsubscribe", 80 px in the card's type; a card is 4.25 rem of tile and padding around its words), so a word is never
 * cut: one column on a 320 or 360 px phone, two from about 375 px. The minimum is in rem, so larger text takes one column
 * sooner; it is never less than half the row either, so a wide panel keeps two columns.
 */
const PICK_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(max(9.4rem,calc(50%_-_0.25rem)),1fr))] gap-2';

/** One idea: its sticker, title and "Morning · 1 min"; pressed when picked; a "Suggested" tag on the gentle three. */
function PickCard({ t, on, suggested, onToggle }: { t: HabitTemplate; on: boolean; suggested: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={clsx(
        'relative flex min-h-[3.9rem] items-center gap-2 rounded-[1.2rem] py-2 pr-4 pl-2 text-left ring-2 transition active:scale-[0.97]',
        on
          ? 'bg-[#eaf6dc] ring-[#7bc043] dark:bg-[#22382a] dark:ring-lime/70'
          : suggested
            ? 'bg-[#fffaeb] ring-[#f0d68a] dark:bg-[#2e2a1a] dark:ring-[#6b5520]'
            : 'bg-surface-2 ring-transparent dark:bg-surface-3/60',
        on ? 'hc:ring-ink' : 'hc:ring-line',
      )}
    >
      {suggested && (
        <span className="absolute -top-2 left-2.5 rounded-full bg-[#fff1c7] px-1.5 py-px text-[0.66rem] leading-tight font-extrabold text-[#6b4a06] ring-1 ring-[#f0d68a] dark:bg-[#4a3a12] dark:text-sun dark:ring-[#6b5520]">
          Suggested
        </span>
      )}
      <span className="grid size-9 shrink-0 place-items-center rounded-xl" style={{ background: `${CATEGORY_META[t.category].color}55` }} aria-hidden>
        <HabitIcon emoji={t.emoji} size={28} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[0.82rem] leading-tight font-bold break-words text-ink">{t.title}</span>
        <span className="mt-0.5 block text-[0.7rem] font-bold text-ink-faint">{habitPickMeta(t)}</span>
      </span>
      <AnimatePresence>
        {on && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 20 }}
            className="absolute -top-1.5 -right-1.5 grid size-6 place-items-center rounded-full bg-leaf text-white ring-2 ring-surface"
            aria-hidden
          >
            <Check size={14} strokeWidth={3.5} />
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
