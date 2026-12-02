/**
 * The task library (/habits/new): about 90 ready-made tiny tasks and 8 routines to add with one tap.
 *
 * - Tasks: a search box, then one shelf at a time (category chips; "Suggested" first), so the page is never a wall.
 *   Each card says when it fits, about how long it takes and its tiny version; its header opens the steps. "Add"
 *   puts it in the plan at once (the toast's Undo takes it back out); a task already in the plan says so.
 * - Routines: short groups of starter routines; each opens the "Add a routine" sheet.
 * - "Write my own" opens the editor (/habits/new?write=1), and a search with no match offers its words as a title.
 */
import { useId, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import clsx from 'clsx';
import { BatteryLow, Check, ChevronDown, PencilLine, Plus, Search, X } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Chip, haptic, IconButton, Segmented, toast } from '@/design-system';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { sound } from '@/sound/soundEngine';
import { useHabits, type HabitCategory } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useGoBack } from '@/features/settings/chrome';
import { habitPickMeta, librarySuggestions } from '@/features/onboarding/habitPicks';
import { CATEGORY_META, templateToInput, type HabitTemplate } from '../catalog';
import { HabitTile } from '../HabitRow';
import { inPlan, LIBRARY_CATEGORIES, ROUTINE_GROUPS, ROUTINES, routineById, routineTasks, searchTemplates, templatesIn, type Routine } from '../library';
import { addTasks, firstShowing, removeAdded } from './addTasks';
import { RoutineSheet } from './RoutineSheet';
import { routineColor, routineMeta } from './RoutineParts';

type Tab = 'tasks' | 'routines';
type Shelf = 'suggested' | HabitCategory;

export function TaskLibrary() {
  const navigate = useNavigate();
  const goBack = useGoBack('/habits');
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'routines' ? 'routines' : 'tasks';
  const writeOwn = (title?: string) => {
    sound.play('ui_tap_confirm');
    navigate(title ? `/habits/new?write=1&title=${encodeURIComponent(title.slice(0, 80))}` : '/habits/new?write=1');
  };

  return (
    <Page
      title="Add a tiny habit"
      subtitle="Pick a ready-made task, or write your own."
      actions={
        <IconButton label="Close" tone="surface" onClick={goBack}>
          <X size={22} />
        </IconButton>
      }
    >
      <div className="mb-3">
        <Segmented<Tab>
          label="Show"
          value={tab}
          onChange={(t) => setParams(t === 'routines' ? { tab: 'routines' } : {}, { replace: true })}
          options={[
            { value: 'tasks', label: 'Tasks' },
            { value: 'routines', label: 'Routines' },
          ]}
        />
      </div>
      <button
        type="button"
        onClick={() => writeOwn()}
        className="mb-4 flex min-h-12 w-full items-center gap-2 rounded-2xl border-2 border-dashed border-line px-4 text-left font-bold text-primary-strong transition hover:bg-surface-2 active:scale-[0.99] hc:border-ink"
      >
        <PencilLine size={18} aria-hidden />
        Write my own
      </button>
      {tab === 'tasks' ? <TasksTab onWriteOwn={writeOwn} /> : <RoutinesTab />}
    </Page>
  );
}

/* ------------------------------------------------------------------- tasks */

function TasksTab({ onWriteOwn }: { onWriteOwn: (title?: string) => void }) {
  const habits = useHabits((s) => s.habits);
  const goals = useProfile((s) => s.goals);
  const taken = (t: HabitTemplate) => inPlan(habits, t.title);
  const [query, setQuery] = useState('');
  const [shelf, setShelf] = useState<Shelf>('suggested');
  // Fixed while the page is open, so a card never jumps away the moment it is added (it says "In your plan").
  const [suggested] = useState(() => librarySuggestions(goals, taken));
  const q = query.trim();
  const list = q ? searchTemplates(q) : shelf === 'suggested' ? suggested : templatesIn(shelf);
  const searchId = useId();

  return (
    <>
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          Search tasks
        </label>
        <Search size={18} className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-ink-soft" aria-hidden />
        <input
          id={searchId}
          type="search"
          value={query}
          maxLength={60}
          placeholder="Search tasks, like “keys”"
          enterKeyHint="search"
          onChange={(e) => setQuery(e.target.value)}
          className="min-h-12 w-full rounded-2xl bg-surface py-3 pr-12 pl-11 text-base text-ink ring-1 ring-line outline-none transition placeholder:text-ink-faint focus:ring-2 focus:ring-primary hc:ring-2 hc:ring-ink [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear the search"
            onClick={() => setQuery('')}
            className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {!q && (
        <div role="group" aria-label="Shelves" className="no-scrollbar -mx-[16px] mt-3 flex gap-2 overflow-x-auto px-[16px] pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
          {/* phones: one scrolling row; wide screens: every shelf in view */}
          <Chip selected={shelf === 'suggested'} onToggle={() => setShelf('suggested')} className="shrink-0" icon={<HabitIcon emoji="⭐" size={22} />}>
            Suggested
          </Chip>
          {LIBRARY_CATEGORIES.map((c) => (
            <Chip key={c} selected={shelf === c} onToggle={() => setShelf(c)} className="shrink-0" icon={<HabitIcon emoji={CATEGORY_META[c].emoji} size={22} />}>
              {CATEGORY_META[c].label}
            </Chip>
          ))}
        </div>
      )}

      <p className="mt-3 mb-2 px-1 text-sm font-bold text-ink-soft" aria-live="polite">
        {q
          ? list.length
            ? `${list.length} ${list.length === 1 ? 'task matches' : 'tasks match'} “${q}”`
            : `No tasks match “${q}”`
          : shelf === 'suggested'
            ? 'A few gentle ideas to start with'
            : `${CATEGORY_META[shelf].label} · ${list.length} tasks`}
      </p>

      {list.length > 0 ? (
        <ul className="flex flex-col gap-2.5">
          {list.map((t) => (
            <TemplateCard key={t.id} t={t} taken={taken(t)} />
          ))}
        </ul>
      ) : (
        <div className="card-soft flex flex-col items-start gap-3 p-4">
          <p className="text-ink-soft">Try a shorter word, or write it as your own task.</p>
          <Button variant="secondary" icon={<PencilLine size={18} />} onClick={() => onWriteOwn(q)} sfx={false}>
            Write “{q.length > 28 ? `${q.slice(0, 27)}…` : q}” as my own
          </Button>
        </div>
      )}
    </>
  );
}

function TemplateCard({ t, taken }: { t: HabitTemplate; taken: boolean }) {
  const [open, setOpen] = useState(false);
  const stepsId = useId();
  const header = useRef<HTMLButtonElement>(null);
  const add = () => {
    const [habit] = addTasks([templateToInput(t)]);
    if (!habit) return;
    // "Add" becomes "In your plan": keyboard focus stays on this card.
    header.current?.focus();
    sound.play('success_soft_chime');
    haptic('success');
    const when = firstShowing(habit);
    toast({
      title: 'Added to your plan',
      body: when === 'today' ? `${t.title} · on today’s list` : `${t.title} · shows up ${when}`,
      icon: habitToastIcon(t.emoji),
      actionLabel: 'Undo',
      durationMs: 6000,
      onAction: () => {
        if (removeAdded([habit.id]) > 0) sound.play('habit_undo');
      },
    });
  };

  return (
    <li className="card-soft p-2.5 hc:ring-2 hc:ring-ink">
      <div className="flex items-center gap-2">
        <button
          ref={header}
          type="button"
          aria-expanded={open}
          aria-controls={stepsId}
          onClick={() => {
            sound.play(open ? 'ui_toggle_off' : 'ui_toggle_on');
            setOpen((v) => !v);
          }}
          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-2xl py-1 pr-1 pl-0.5 text-left"
        >
          <HabitTile emoji={t.emoji} color={CATEGORY_META[t.category].color} size={46} />
          <span className="min-w-0 flex-1">
            <span className="block font-display text-[1.02rem] leading-snug font-semibold text-ink">{t.title}</span>
            {/* wraps between its parts, never inside "1 min" */}
            <span className="mt-0.5 flex flex-wrap items-center gap-x-1 text-[0.8rem] font-bold text-ink-soft">
              <span className="whitespace-nowrap">{habitPickMeta(t)}</span>
              <span aria-hidden>·</span>
              <span className="whitespace-nowrap">
                {open ? 'Hide steps' : `${t.steps.length} steps`}
                <ChevronDown size={14} className={clsx('ml-0.5 inline -translate-y-px transition', open && 'rotate-180')} aria-hidden />
              </span>
            </span>
          </span>
        </button>
        {taken ? (
          <span className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full bg-[#e4f5d2] px-2.5 text-[0.8rem] font-extrabold text-[#2f6a2a] dark:bg-[#2b4630] dark:text-lime">
            <Check size={15} strokeWidth={3} aria-hidden /> In your plan
          </span>
        ) : (
          <Button size="sm" className="shrink-0" icon={<Plus size={16} strokeWidth={3} />} aria-label={`Add ${t.title}`} onClick={add} sfx={false}>
            Add
          </Button>
        )}
      </div>
      <p className="mx-0.5 mt-1.5 flex items-start gap-1.5 rounded-xl bg-surface-2/80 px-2.5 py-1.5 text-[0.82rem] text-ink-soft dark:bg-surface-3/60">
        <BatteryLow size={16} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          Tiny version: <span className="font-semibold text-ink">{t.lowEnergy}</span>
        </span>
      </p>
      <div id={stepsId} hidden={!open} className="mx-0.5 mt-2">
        <ol className="flex flex-col gap-1 pl-1">
          {t.steps.map((s, i) => (
            <li key={s} className="flex items-start gap-2 text-[0.9rem] text-ink">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-xs font-extrabold text-ink-soft tabular dark:bg-surface-3">
                {i + 1}
              </span>
              <span className="pt-0.5">{s}</span>
            </li>
          ))}
        </ol>
        {!taken && (
          <Link
            to={`/habits/new?write=1&from=${t.id}`}
            className="mt-1.5 inline-flex min-h-11 items-center gap-1.5 rounded-full px-1 text-sm font-bold text-primary-strong"
          >
            <PencilLine size={15} aria-hidden /> Change it before adding
          </Link>
        )}
      </div>
    </li>
  );
}

/* ---------------------------------------------------------------- routines */

function RoutinesTab() {
  const [sheet, setSheet] = useState<{ id: string | null; open: boolean }>({ id: null, open: false });
  return (
    <div className="flex flex-col gap-5">
      <p className="px-1 text-sm font-bold text-ink-soft">A routine is a few tasks done together. You choose which ones to add.</p>
      {ROUTINE_GROUPS.map((g) => (
        <section key={g.id} aria-label={g.label}>
          <h2 className="mb-2 px-1 text-[0.78rem] font-extrabold tracking-[0.1em] text-ink-soft uppercase">{g.label}</h2>
          <ul className="flex flex-col gap-2.5">
            {ROUTINES.filter((r) => r.group === g.id).map((r) => (
              <RoutineCard key={r.id} r={r} onOpen={() => setSheet({ id: r.id, open: true })} />
            ))}
          </ul>
        </section>
      ))}
      <RoutineSheet routine={sheet.id ? (routineById(sheet.id) ?? null) : null} open={sheet.open} onClose={() => setSheet((s) => ({ ...s, open: false }))} />
    </div>
  );
}

function RoutineCard({ r, onOpen }: { r: Routine; onOpen: () => void }) {
  const habits = useHabits((s) => s.habits);
  const tasks = routineTasks(r);
  const left = tasks.filter((t) => !inPlan(habits, t.title)).length;
  const label = left === 0 ? 'All in your plan · See the tasks' : `See the ${tasks.length} tasks`;
  return (
    <li className="card-soft p-3.5 hc:ring-2 hc:ring-ink">
      <div className="flex items-center gap-3">
        <HabitTile emoji={r.emoji} color={routineColor(r)} size={50} />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-[1.1rem] leading-snug font-semibold text-ink">{r.title}</h3>
          <p className="text-sm text-ink-soft">{r.blurb}</p>
        </div>
      </div>
      <p className="mt-2 text-[0.8rem] font-bold text-ink-soft">{routineMeta(r)}</p>
      <Button
        variant={left ? 'secondary' : 'soft'}
        size="sm"
        block
        className="mt-2.5"
        aria-label={`${label} in ${r.title}`}
        onClick={onOpen}
      >
        {label}
      </Button>
    </li>
  );
}
