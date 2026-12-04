import { useEffect, useMemo, useReducer, useState } from 'react';
import { useNavigate } from 'react-router';
import { motion } from 'motion/react';
import clsx from 'clsx';
import { Plus, RotateCcw, Trash2, Moon } from 'lucide-react';
import { Page } from '@/app/AppShell';
import { Button, Dialog, ProgressRing, Segmented, SunbeamIcon, Toggle, toast } from '@/design-system';
import { useHabits, TIME_OF_DAY_LABEL, TIME_OF_DAY_ORDER, type Habit } from '@/stores/habitStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { HABIT_XP } from '@/game/rules/economy';
import { sunbeamGoalToday } from '@/game/services/progression';
import { dateKey, prettyDayKey, type DateKey } from '@/utils/time';
import { useNow } from '@/features/home/useToday';
import { sound } from '@/sound/soundEngine';
import { HabitRow, HabitTile } from './HabitRow';
import { HabitDetailSheet, scheduleLabel } from './HabitDetailSheet';
import { gentleConsistencyLine, PART_EMOJI, showedUpDays, todaysEntries } from './habitInsights';
import { CATEGORY_META } from './catalog';
import { Badge, EmptyState, Portal } from '@/features/settings/chrome';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';

type Tab = 'today' | 'all' | 'archived';

/**
 * Today's logical day (time zone + "My day starts at"), kept current while the screen stays open: Home's 30-second
 * tick (useNow), and at once when the app comes back into view (a phone that slept through midnight). The rows,
 * the date and the detail sheet all follow it, so after midnight the list is today's, not yesterday's.
 */
function useLiveDay(): DateKey {
  useNow();
  const [, recheck] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const onShow = () => {
      if (document.visibilityState !== 'hidden') recheck();
    };
    document.addEventListener('visibilitychange', onShow);
    window.addEventListener('pageshow', onShow);
    window.addEventListener('focus', onShow);
    return () => {
      document.removeEventListener('visibilitychange', onShow);
      window.removeEventListener('pageshow', onShow);
      window.removeEventListener('focus', onShow);
    };
  }, []);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  return dateKey(new Date(), timeZone, dayStartHour);
}

export default function HabitsScreen() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('today');
  const [detailId, setDetailId] = useState<string | null>(null);
  const day = useLiveDay();

  return (
    <Page
      title="Habits"
      subtitle={prettyDayKey(day)}
      actions={
        <Button size="sm" icon={<Plus size={18} />} onClick={() => navigate('/habits/new')} sfx="ui_tap_confirm">
          New habit
        </Button>
      }
    >
      <div className="mb-5">
        <Segmented<Tab>
          label="Habit lists"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'today', label: 'Today' },
            { value: 'all', label: 'All habits' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
      </div>

      {tab === 'today' && <TodayView day={day} onOpen={setDetailId} />}
      {tab === 'all' && <AllView onOpen={setDetailId} />}
      {tab === 'archived' && <ArchivedView />}

      <HabitDetailSheet habitId={detailId} today={day} onClose={() => setDetailId(null)} />
    </Page>
  );
}

function TodayView({ day, onOpen }: { day: string; onOpen: (id: string) => void }) {
  const navigate = useNavigate();
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const restDays = useHabits((s) => s.restDays);
  const toggleRest = useHabits((s) => s.toggleRestDay);
  const sunbeam = useProgress((s) => s.sunbeam[day]);
  const awards = useProgress((s) => s.awards);

  const entries = useMemo(() => todaysEntries(habits, completions, day), [habits, completions, day]);
  const isRest = restDays.includes(day);
  // A weekly habit whose goal is already met isn't due today: keep it listed, but out of the ring.
  const due = entries.filter((e) => e.done || !e.weekly?.met);
  const doneCount = due.filter((e) => e.done).length;
  const showed = showedUpDays(completions, day, 7);
  const sunGoal = sunbeamGoalToday(day);
  const sunCount = sunbeam?.claimed ? sunGoal : Math.min(sunGoal, sunbeam?.keys.length ?? 0);

  if (habits.filter((h) => !h.archived).length === 0) {
    return (
      <EmptyState
        icon={<HabitIcon emoji="🌱" size={48} />}
        title="Plant your first tiny habit"
        body="Start with something so small it feels almost silly. That’s the secret."
        action={
          <Button icon={<Plus size={18} />} onClick={() => navigate('/habits/new')}>
            New habit
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <section className="card-soft overflow-hidden">
        <div className="flex items-center gap-4 p-5">
          <ProgressRing
            value={due.length ? doneCount / due.length : 0}
            size={68}
            stroke={8}
            track="rgba(127,140,130,0.24)"
            label="Today’s habits completed"
          >
            <span className="font-display text-lg font-semibold text-ink tabular">
              {doneCount}/{due.length}
            </span>
          </ProgressRing>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold text-ink">
              {doneCount === 0
                ? 'One tiny step is plenty.'
                : doneCount >= due.length && due.length > 0
                  ? 'Everything done. Wow.'
                  : 'You’re on your way.'}
            </p>
            <p className="text-sm text-ink-soft">{gentleConsistencyLine(showed)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <SunbeamIcon size={20} />
              <div className="flex gap-1" aria-label={`Sunbeam ${sunCount} of ${sunGoal}`} role="img">
                {Array.from({ length: sunGoal }, (_, i) => (
                  <span
                    key={i}
                    className={clsx(
                      'h-2.5 w-5 rounded-full transition-colors duration-500 sm:w-6',
                      i < sunCount ? 'bg-[linear-gradient(90deg,#ffe07a,#f5b829)]' : 'bg-surface-3',
                    )}
                  />
                ))}
              </div>
              <span className="text-xs font-bold text-ink-soft tabular">
                {sunbeam?.claimed ? 'Sunbeam full!' : `${sunCount}/${sunGoal}`}
              </span>
            </div>
          </div>
        </div>
        <div className="border-t border-line bg-surface-2/50 px-5">
          <Toggle
            checked={isRest}
            onChange={() => {
              toggleRest(day);
              if (!isRest) {
                toast({ title: 'Rest day saved', body: 'Rest counts too. Nothing is expected today.', icon: habitToastIcon('🌙') });
              }
            }}
            label="Rest day"
            description={isRest ? 'Nothing is expected today. Rest counts too.' : 'Need a breather? Mark today as a rest day.'}
          />
        </div>
      </section>

      {isRest && (
        <div className="flex items-start gap-3 rounded-[1.5rem] bg-[#eeeafc] p-4 text-[#3f347d] dark:bg-[#2a2742] dark:text-lavender">
          <Moon size={20} className="mt-0.5 shrink-0" />
          <p>Today is a rest day. Your habits are here if you feel like one — and if not, that’s perfect too.</p>
        </div>
      )}

      {TIME_OF_DAY_ORDER.map((part) => {
        const group = entries.filter((e) => e.habit.timeOfDay === part);
        if (group.length === 0) return null;
        const done = group.filter((e) => e.done).length;
        const routineDone = part !== 'anytime' && group.length >= 2 && `routine:${part}:${day}` in awards;
        return (
          <section key={part} aria-label={`${TIME_OF_DAY_LABEL[part]} routine`}>
            <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-ink">
                <HabitIcon emoji={PART_EMOJI[part]} size={28} />
                {part === 'anytime' ? 'Anytime' : `${TIME_OF_DAY_LABEL[part]} routine`}
              </h2>
              <div className="flex items-center gap-2">
                {routineDone && (
                  <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                    <Badge tone="honey">Routine done · +10 XP</Badge>
                  </motion.span>
                )}
                <span className="text-sm font-bold text-ink-soft tabular">
                  {done}/{group.length}
                </span>
              </div>
            </div>
            <ul className="space-y-2.5">
              {group.map((entry) => (
                <HabitRow
                  key={entry.habit.id}
                  entry={entry}
                  day={day}
                  dimmed={isRest || (entry.weekly?.met ?? false)}
                  onOpen={() => onOpen(entry.habit.id)}
                />
              ))}
            </ul>
          </section>
        );
      })}

      {entries.length === 0 && (
        <EmptyState icon={<HabitIcon emoji="🌤️" size={48} />} title="Nothing scheduled today" body="Enjoy the space — or add something tiny." />
      )}
    </div>
  );
}

function AllView({ onOpen }: { onOpen: (id: string) => void }) {
  const all = useHabits((s) => s.habits);
  const habits = useMemo(() => all.filter((h) => !h.archived).sort((a, b) => a.order - b.order), [all]);
  const reorder = useHabits((s) => s.reorder);
  if (habits.length === 0) {
    return <EmptyState icon={<HabitIcon emoji="🪴" size={48} />} title="No habits yet" body="Tap “New habit” to plant one." />;
  }
  const move = (h: Habit, dir: -1 | 1) => {
    const ids = habits.map((x) => x.id);
    const i = ids.indexOf(h.id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j]!, ids[i]!];
    reorder([...ids, ...all.filter((x) => x.archived).map((x) => x.id)]);
    sound.play('ui_tap_soft');
  };
  return (
    <ul className="space-y-2.5">
      {habits.map((h, i) => (
        <li key={h.id} className="card-soft flex items-center gap-3 p-3">
          <button type="button" onClick={() => onOpen(h.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <HabitTile emoji={h.emoji} color={CATEGORY_META[h.category].color} />
            <span className="min-w-0">
              {/* (b7 fix-layout: two lines before it is cut short, as on Today) */}
              <span className="line-clamp-2 font-display text-[1.05rem] leading-snug font-semibold break-words text-ink">{h.title}</span>
              <span className="block truncate text-sm text-ink-soft">
                {TIME_OF_DAY_LABEL[h.timeOfDay]} · {scheduleLabel(h.schedule)} · +{HABIT_XP[h.size]} XP
              </span>
            </span>
          </button>
          <div className="flex shrink-0 flex-row">
            <button
              type="button"
              aria-label={`Move ${h.title} up`}
              disabled={i === 0}
              onClick={() => move(h, -1)}
              className="grid size-11 place-items-center rounded-xl text-xs text-ink-soft hover:bg-surface-2 disabled:opacity-25"
            >
              ▲
            </button>
            <button
              type="button"
              aria-label={`Move ${h.title} down`}
              disabled={i === habits.length - 1}
              onClick={() => move(h, 1)}
              className="grid size-11 place-items-center rounded-xl text-xs text-ink-soft hover:bg-surface-2 disabled:opacity-25"
            >
              ▼
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

function ArchivedView() {
  const all = useHabits((s) => s.habits);
  const habits = useMemo(() => all.filter((h) => h.archived), [all]);
  const restore = useHabits((s) => s.restoreHabit);
  const remove = useHabits((s) => s.deleteHabit);
  const [confirm, setConfirm] = useState<Habit | null>(null);
  if (habits.length === 0) {
    return <EmptyState icon={<HabitIcon emoji="🗃️" size={48} />} title="Nothing archived" body="Archived habits rest here. You can bring them back any time." />;
  }
  return (
    <>
      <ul className="space-y-2.5">
        {habits.map((h) => (
          <li key={h.id} className="card-soft flex items-center gap-3 p-3">
            <HabitTile emoji={h.emoji} color={CATEGORY_META[h.category].color} />
            <span className="min-w-0 flex-1 truncate font-display font-semibold text-ink">{h.title}</span>
            <Button
              size="sm"
              variant="secondary"
              icon={<RotateCcw size={16} />}
              onClick={() => {
                restore(h.id);
                toast({ title: 'Restored', body: `${h.title} is back.`, icon: habitToastIcon(h.emoji) });
              }}
            >
              Restore
            </Button>
            <button
              type="button"
              aria-label={`Delete ${h.title}`}
              onClick={() => setConfirm(h)}
              className="grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2 hover:text-[#b0453a]"
            >
              <Trash2 size={18} />
            </button>
          </li>
        ))}
      </ul>
      <Portal><Dialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title="Delete this habit?"
        actions={
          <>
            <Button
              variant="danger"
              block
              onClick={() => {
                if (confirm) remove(confirm.id);
                setConfirm(null);
                toast({ title: 'Deleted', body: 'XP you already earned stays with you.', icon: habitToastIcon('🍂') });
              }}
            >
              Delete forever
            </Button>
            <Button variant="ghost" block onClick={() => setConfirm(null)}>
              Keep it
            </Button>
          </>
        }
      >
        “{confirm?.title}” will be removed from your list. Progress you’ve already earned stays.
      </Dialog></Portal>
    </>
  );
}
