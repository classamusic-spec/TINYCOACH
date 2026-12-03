import { useMemo, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import clsx from 'clsx';
import { ArrowDown, ArrowUp, Archive, Bell, Check, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Chip, DewdropIcon, Dialog, IconButton, Segmented, TextField, toast } from '@/design-system';
import { isUnlocked } from '@/features/disclosure/unlocks';
import {
  isScheduledOn,
  useHabits,
  TIME_OF_DAY_LABEL,
  TIME_OF_DAY_ORDER,
  type HabitCategory,
  type HabitStep,
  type Schedule,
  type TimeOfDay,
} from '@/stores/habitStore';
import { HABIT_DEW, HABIT_XP, type HabitSize } from '@/game/rules/economy';
import { sound } from '@/sound/soundEngine';
import { uid } from '@/utils/id';
import { addDays } from '@/utils/time';
import { todayKey } from '@/game/services/progression';
import { CATEGORY_META } from './catalog';
import { templateById } from './library';
import { TaskLibrary } from './taskLibrary/TaskLibrary';
import { EmojiPicker } from './EmojiPicker';
import { HabitTile } from './HabitRow';
import { PART_EMOJI } from './habitInsights';
import { useGoBack, Portal } from '@/features/settings/chrome';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { habitIconLabel } from '@/design-system/stickers/habits';
// plants: the habit's plant at the top of its page
import { PlantHeader } from '@/features/plants/PlantHeader';
// native (b4): the reminder time's hint inside the phone app
import { isNativeApp } from '@/native/platform';

type ScheduleKind = Schedule['kind'];

const SIZE_META: Record<HabitSize, { label: string; hint: string }> = {
  tiny: { label: 'Tiny', hint: 'Under 2 minutes' },
  small: { label: 'Small', hint: 'A few minutes' },
  big: { label: 'Big', hint: 'Takes real effort' },
};

const WEEKDAYS = [
  { d: 1, short: 'M', name: 'Monday' },
  { d: 2, short: 'T', name: 'Tuesday' },
  { d: 3, short: 'W', name: 'Wednesday' },
  { d: 4, short: 'T', name: 'Thursday' },
  { d: 5, short: 'F', name: 'Friday' },
  { d: 6, short: 'S', name: 'Saturday' },
  { d: 0, short: 'S', name: 'Sunday' },
];

interface FormState {
  title: string;
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  scheduleKind: ScheduleKind;
  days: number[];
  timesPerWeek: number;
  lowEnergy: string;
  steps: HabitStep[];
  reminder: string;
}

const EMPTY: FormState = {
  title: '',
  emoji: '🌱',
  category: 'other',
  size: 'small',
  timeOfDay: 'morning',
  scheduleKind: 'daily',
  days: [1, 2, 3, 4, 5],
  timesPerWeek: 3,
  lowEnergy: '',
  steps: [],
  reminder: '',
};

/**
 * /habits/new opens the task library (taskLibrary/TaskLibrary.tsx); "Write my own" (?write=1) and /habits/:id/edit
 * open the editor. The library's "Change it before adding" fills the editor from a template (?from=t-keys), and a
 * search with no match fills in its words as the title (?title=…).
 */
export default function HabitEditorScreen() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  if (!id && params.get('write') !== '1') return <TaskLibrary />;
  return <HabitEditor />;
}

function HabitEditor() {
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const goBack = useGoBack('/habits');
  const habit = useHabits((s) => (id ? s.habits.find((h) => h.id === id) : undefined));
  const addHabit = useHabits((s) => s.addHabit);
  const updateHabit = useHabits((s) => s.updateHabit);
  const archiveHabit = useHabits((s) => s.archiveHabit);
  const restoreHabit = useHabits((s) => s.restoreHabit);
  const deleteHabit = useHabits((s) => s.deleteHabit);
  const editing = !!id;

  const initial = useMemo<FormState>(() => {
    if (!habit) {
      const t = templateById(params.get('from') ?? '');
      if (t) {
        return {
          ...EMPTY,
          title: t.title,
          emoji: t.emoji,
          category: t.category,
          size: t.size,
          timeOfDay: t.timeOfDay,
          lowEnergy: t.lowEnergy,
          steps: t.steps.map((title) => ({ id: uid('step'), title })),
        };
      }
      return { ...EMPTY, title: (params.get('title') ?? '').slice(0, 80) };
    }
    return {
      title: habit.title,
      emoji: habit.emoji,
      category: habit.category,
      size: habit.size,
      timeOfDay: habit.timeOfDay,
      scheduleKind: habit.schedule.kind,
      days: habit.schedule.kind === 'days' ? habit.schedule.days : [1, 2, 3, 4, 5],
      timesPerWeek: habit.schedule.kind === 'weekly' ? habit.schedule.timesPerWeek : 3,
      lowEnergy: habit.lowEnergy ?? '',
      steps: habit.steps,
      reminder: habit.reminder ?? '',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habit?.id]);

  const [form, setForm] = useState<FormState>(initial);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [newStep, setNewStep] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const stepInput = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  if (editing && !habit) {
    return (
      <Page title="Habit not found" subtitle="It may have been deleted.">
        <Button onClick={() => navigate('/habits')}>Back to habits</Button>
      </Page>
    );
  }

  const canSave = form.title.trim().length > 0 && (form.scheduleKind !== 'days' || form.days.length > 0);

  const schedule = (): Schedule =>
    form.scheduleKind === 'daily'
      ? { kind: 'daily' }
      : form.scheduleKind === 'days'
        ? { kind: 'days', days: [...form.days].sort() }
        : { kind: 'weekly', timesPerWeek: form.timesPerWeek };

  const save = () => {
    if (!canSave) return;
    const payload = {
      title: form.title.trim().slice(0, 80),
      emoji: form.emoji,
      category: form.category,
      size: form.size,
      timeOfDay: form.timeOfDay,
      schedule: schedule(),
      steps: form.steps.filter((s) => s.title.trim()),
      ...(form.lowEnergy.trim() ? { lowEnergy: form.lowEnergy.trim().slice(0, 80) } : { lowEnergy: undefined }),
      ...(form.reminder ? { reminder: form.reminder } : { reminder: undefined }),
    };
    if (editing && habit) {
      updateHabit(habit.id, payload);
      toast({ title: 'Saved', body: 'Your habit is updated.', icon: habitToastIcon(form.emoji) });
    } else {
      const created = addHabit(payload);
      // Only promise "today's list" when it's actually on today's list.
      const today = todayKey();
      const next = [1, 2, 3, 4, 5, 6, 7].map((n) => addDays(today, n)).find((d) => isScheduledOn(created, d));
      const when = !next
        ? 'on its next day'
        : next === addDays(today, 1)
          ? 'tomorrow'
          : `on ${new Date(`${next}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long' })}`;
      toast(
        isScheduledOn(created, today)
          ? { title: 'Habit planted!', body: 'Find it in today’s list.', icon: habitToastIcon('🌱') }
          : { title: 'Habit planted!', body: `It rests today and shows up ${when}.`, icon: habitToastIcon('🌱') },
      );
    }
    sound.play('success_soft_chime');
    navigate('/habits', { replace: true });
  };

  const addStep = () => {
    const title = newStep.trim();
    if (!title || form.steps.length >= 8) return;
    set({ steps: [...form.steps, { id: uid('step'), title: title.slice(0, 60) }] });
    setNewStep('');
    sound.play('ui_toggle_on');
    stepInput.current?.focus();
  };

  const moveStep = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= form.steps.length) return;
    const steps = [...form.steps];
    [steps[i], steps[j]] = [steps[j]!, steps[i]!];
    set({ steps });
    sound.play('ui_tap_soft');
  };

  return (
    <Page
      title={editing ? 'Edit habit' : 'New habit'}
      subtitle={editing ? 'Tweak it until it feels easy.' : 'Small enough to do on a hard day.'}
      actions={
        <>
          <IconButton label="Cancel" tone="surface" onClick={goBack}>
            <X size={22} />
          </IconButton>
          <IconButton label="Save habit" tone="primary" onClick={save} disabled={!canSave} className="disabled:opacity-40">
            <Check size={22} />
          </IconButton>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {habit && <PlantHeader habit={habit} />}
        <section className="card-soft p-5">
          <div className="flex items-end gap-3">
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              aria-label={`Change icon (currently ${habitIconLabel(form.emoji).toLowerCase()})`}
              className="rounded-2xl transition active:scale-95"
            >
              <HabitTile emoji={form.emoji} color={CATEGORY_META[form.category].color} size={60} />
            </button>
            <TextField
              label="What’s the tiny habit?"
              placeholder="e.g. Drink a glass of water"
              value={form.title}
              maxLength={80}
              onChange={(e) => set({ title: e.target.value })}
              className="flex-1"
              autoFocus={!editing}
            />
          </div>
        </section>

        <section className="card-soft p-5">
          <h2 className="mb-1 text-lg font-semibold text-ink">How big is it?</h2>
          <p className="mb-3 text-sm text-ink-soft">Smaller is better. You can always do more.</p>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Habit size">
            {(Object.keys(SIZE_META) as HabitSize[]).map((size) => (
              <button
                key={size}
                type="button"
                role="radio"
                aria-checked={form.size === size}
                onClick={() => {
                  set({ size });
                  sound.play('ui_tap_soft');
                }}
                className={clsx(
                  'flex min-h-24 flex-col items-center justify-center rounded-2xl p-2 text-center transition active:scale-95',
                  form.size === size
                    ? 'bg-[linear-gradient(180deg,#f0f9e4,#dff0c8)] ring-2 ring-leaf dark:bg-[linear-gradient(180deg,#2b4630,#22382a)]'
                    : 'bg-surface-2 ring-1 ring-line',
                )}
              >
                <span className="font-display text-lg font-semibold text-ink">{SIZE_META[size].label}</span>
                <span className="text-xs text-ink-soft">{SIZE_META[size].hint}</span>
                <span className="mt-1 text-sm font-extrabold whitespace-nowrap text-[#3a7327] tabular dark:text-lime">
                  +{HABIT_XP[size]} XP
                </span>
                {/* (Dewdrops appear with the wardrobe) */}
                {isUnlocked('wardrobe') && (
                  <span className="inline-flex items-center gap-0.5 text-xs font-bold text-ink-soft tabular">
                    <DewdropIcon size={13} /> {HABIT_DEW[size]}
                  </span>
                )}
              </button>
            ))}
          </div>
        </section>

        <section className="card-soft p-5">
          <h2 className="mb-3 text-lg font-semibold text-ink">When?</h2>
          <div className="flex flex-wrap gap-2">
            {TIME_OF_DAY_ORDER.map((t) => (
              <Chip key={t} selected={form.timeOfDay === t} onToggle={() => set({ timeOfDay: t })} icon={<HabitIcon emoji={PART_EMOJI[t]} size={24} />}>
                {TIME_OF_DAY_LABEL[t]}
              </Chip>
            ))}
          </div>

          <h3 className="mt-5 mb-2 font-display font-semibold text-ink">How often?</h3>
          <Segmented<ScheduleKind>
            label="Schedule"
            value={form.scheduleKind}
            onChange={(scheduleKind) => set({ scheduleKind })}
            options={[
              { value: 'daily', label: 'Daily' },
              { value: 'days', label: 'Some days' },
              { value: 'weekly', label: 'Weekly' },
            ]}
          />
          {form.scheduleKind === 'days' && (
            <div className="mt-3 flex justify-between gap-1.5" role="group" aria-label="Days of the week">
              {WEEKDAYS.map((w) => {
                const on = form.days.includes(w.d);
                return (
                  <button
                    key={w.d}
                    type="button"
                    aria-pressed={on}
                    aria-label={w.name}
                    onClick={() => {
                      set({ days: on ? form.days.filter((d) => d !== w.d) : [...form.days, w.d] });
                      sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
                    }}
                    className={clsx(
                      'grid size-11 place-items-center rounded-full font-display font-semibold transition active:scale-90',
                      on ? 'bg-forest text-cream dark:bg-lime dark:text-forest' : 'bg-surface-2 text-ink-soft ring-1 ring-line',
                    )}
                  >
                    {w.short}
                  </button>
                );
              })}
            </div>
          )}
          {form.scheduleKind === 'weekly' && (
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-surface-2 p-3">
              <span className="font-semibold text-ink">Times per week</span>
              <div className="flex items-center gap-2">
                <IconButton
                  label="Fewer"
                  tone="surface"
                  size="sm"
                  onClick={() => set({ timesPerWeek: Math.max(1, form.timesPerWeek - 1) })}
                >
                  −
                </IconButton>
                <span className="w-8 text-center font-display text-xl font-semibold text-ink tabular">{form.timesPerWeek}</span>
                <IconButton
                  label="More"
                  tone="surface"
                  size="sm"
                  onClick={() => set({ timesPerWeek: Math.min(7, form.timesPerWeek + 1) })}
                >
                  +
                </IconButton>
              </div>
            </div>
          )}
        </section>

        <section className="card-soft p-5">
          <h2 className="mb-3 text-lg font-semibold text-ink">Category</h2>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_META) as HabitCategory[]).map((c) => (
              <Chip key={c} selected={form.category === c} onToggle={() => set({ category: c })} icon={<HabitIcon emoji={CATEGORY_META[c].emoji} size={24} />}>
                {CATEGORY_META[c].label}
              </Chip>
            ))}
          </div>
        </section>

        <section className="card-soft p-5">
          <TextField
            label="Tiny version (optional)"
            placeholder="e.g. Take one sip"
            value={form.lowEnergy}
            maxLength={80}
            onChange={(e) => set({ lowEnergy: e.target.value })}
            hint="On heavy days, this tiny version still counts."
          />
        </section>

        <section className="card-soft p-5">
          <h2 className="text-lg font-semibold text-ink">Tiny steps (optional)</h2>
          <p className="mb-3 text-sm text-ink-soft">
            Break a bigger task down. e.g. Clean room → Put clothes away → Clear one surface → Collect trash.
          </p>
          {form.steps.length > 0 && (
            <ol className="mb-3 space-y-2">
              {form.steps.map((s, i) => (
                <li key={s.id} className="flex items-center gap-1 rounded-2xl bg-surface-2 py-1 pr-1 pl-3">
                  <span className="w-4 shrink-0 font-bold text-ink-soft tabular">{i + 1}</span>
                  <input
                    aria-label={`Step ${i + 1}`}
                    value={s.title}
                    onChange={(e) =>
                      set({ steps: form.steps.map((x) => (x.id === s.id ? { ...x, title: e.target.value.slice(0, 60) } : x)) })
                    }
                    className="min-h-11 min-w-0 flex-1 rounded-xl bg-transparent px-1.5 text-ink outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <button
                    type="button"
                    aria-label={`Move step ${i + 1} up`}
                    disabled={i === 0}
                    onClick={() => moveStep(i, -1)}
                    className="grid h-11 w-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-3 disabled:opacity-25"
                  >
                    <ArrowUp size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move step ${i + 1} down`}
                    disabled={i === form.steps.length - 1}
                    onClick={() => moveStep(i, 1)}
                    className="grid h-11 w-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-3 disabled:opacity-25"
                  >
                    <ArrowDown size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove step ${i + 1}`}
                    onClick={() => {
                      set({ steps: form.steps.filter((x) => x.id !== s.id) });
                      sound.play('ui_toggle_off');
                    }}
                    className="grid h-11 w-9 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-3 hover:text-[#b0453a]"
                  >
                    <X size={16} />
                  </button>
                </li>
              ))}
            </ol>
          )}
          <div className="flex gap-2">
            <input
              ref={stepInput}
              aria-label="New step"
              placeholder={form.steps.length >= 8 ? 'That’s plenty of steps!' : 'Add a tiny step'}
              disabled={form.steps.length >= 8}
              value={newStep}
              maxLength={60}
              onChange={(e) => setNewStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addStep();
                }
              }}
              className="min-h-12 min-w-0 flex-1 rounded-2xl bg-surface px-4 text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
            />
            <Button variant="secondary" icon={<Plus size={18} />} onClick={addStep} disabled={!newStep.trim()}>
              Add
            </Button>
          </div>
        </section>

        <section className="card-soft p-5">
          <label className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 flex-1 basis-48">
              <span className="flex items-center gap-2 text-lg font-semibold text-ink">
                <Bell size={18} /> Reminder time
              </span>
              <span className="block text-sm text-ink-soft">
                {/* native (b4): the phone app sends this habit's hello at this time */}
                {isNativeApp()
                  ? 'A hello at this time on this habit’s days, when habit hellos are on in Settings → Reminders.'
                  : 'Saved for when notifications arrive. For a nudge today, add a calendar reminder in Settings.'}
              </span>
            </span>
            <input
              type="time"
              value={form.reminder}
              onChange={(e) => set({ reminder: e.target.value })}
              className="min-h-12 rounded-2xl bg-surface-2 px-3 font-semibold text-ink ring-1 ring-line"
              aria-label="Reminder time"
            />
          </label>
        </section>

        <Button type="submit" size="lg" block disabled={!canSave} sfx={false}>
          {editing ? 'Save changes' : 'Plant this habit'}
        </Button>

        {editing && habit && (
          <section className="card-soft space-y-3 p-5">
            <h2 className="text-lg font-semibold text-ink">More options</h2>
            {habit.archived ? (
              <Button
                variant="secondary"
                block
                icon={<RotateCcw size={18} />}
                onClick={() => {
                  restoreHabit(habit.id);
                  toast({ title: 'Restored', icon: habitToastIcon(habit.emoji) });
                }}
              >
                Restore habit
              </Button>
            ) : (
              <Button
                variant="secondary"
                block
                icon={<Archive size={18} />}
                onClick={() => {
                  archiveHabit(habit.id);
                  toast({ title: 'Archived', body: 'Restore it any time from Archived.', icon: habitToastIcon('🗃️') });
                  navigate('/habits', { replace: true });
                }}
              >
                Archive habit
              </Button>
            )}
            <Button variant="ghost" block icon={<Trash2 size={18} />} onClick={() => setConfirmDelete(true)}>
              Delete habit
            </Button>
          </section>
        )}
      </form>

      <EmojiPicker open={pickerOpen} value={form.emoji} onClose={() => setPickerOpen(false)} onPick={(emoji) => set({ emoji })} />

      <Portal><Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this habit?"
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={() => {
                if (habit) deleteHabit(habit.id);
                setConfirmDelete(false);
                toast({ title: 'Deleted', body: 'XP you already earned stays with you.', icon: habitToastIcon('🍂') });
                navigate('/habits', { replace: true });
              }}
            >
              Delete forever
            </Button>
            <Button variant="ghost" block onClick={() => setConfirmDelete(false)}>
              Keep it
            </Button>
          </>
        }
      >
        This removes it from your lists. Progress you’ve already earned stays.
      </Dialog></Portal>
    </Page>
  );
}
