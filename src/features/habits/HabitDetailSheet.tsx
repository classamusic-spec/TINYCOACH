import { Fragment, useRef } from 'react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import { Archive, Pencil, Feather, ListOrdered } from 'lucide-react';
import { Button, Sheet, toast } from '@/design-system';
import { useHabits, TIME_OF_DAY_LABEL } from '@/stores/habitStore';
import { HABIT_XP } from '@/game/rules/economy';
import { sound } from '@/sound/soundEngine';
import { CATEGORY_META } from './catalog';
import { completionsForHabit, gentleConsistencyLine, heatmap, showedUpDays, type HeatCell } from './habitInsights';
import { HabitTile } from './HabitRow';
import { Badge, Portal } from '@/features/settings/chrome';
import { HabitIcon, habitToastIcon } from '@/design-system/stickers/HabitIcon';
import type { DateKey } from '@/utils/time';

const CELL: Record<HeatCell, string> = {
  done: 'bg-[linear-gradient(180deg,#8fd46e,#5aa84b)] shadow-[0_1px_0_rgba(255,255,255,0.5)_inset]',
  tiny: 'bg-[#cde9b0] dark:bg-[#4b7a3e]',
  open: 'bg-[rgba(38,53,45,0.08)] dark:bg-white/10',
  off: 'border border-dashed border-[rgba(38,53,45,0.14)] dark:border-white/15',
  future: 'bg-transparent',
  before: 'bg-[rgba(38,53,45,0.035)] dark:bg-white/5',
};

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function scheduleLabel(s: { kind: 'daily' } | { kind: 'days'; days: number[] } | { kind: 'weekly'; timesPerWeek: number }) {
  if (s.kind === 'daily') return 'Every day';
  if (s.kind === 'weekly') return `${s.timesPerWeek}× a week`;
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return [...s.days].sort().map((d) => names[d]).join(' · ');
}

export function HabitDetailSheet({ habitId, today, onClose }: { habitId: string | null; today: DateKey; onClose: () => void }) {
  const navigate = useNavigate();
  const current = useHabits((s) => s.habits.find((h) => h.id === habitId));
  const completions = useHabits((s) => s.completions);
  const archive = useHabits((s) => s.archiveHabit);
  // Keep the last habit around so the sheet can animate out after closing.
  const lastRef = useRef(current);
  if (current) lastRef.current = current;
  const habit = current ?? lastRef.current;

  if (!habit) return null;

  const meta = CATEGORY_META[habit.category];
  const cols = heatmap(habit, completions, today);
  const total = completionsForHabit(habit.id, completions).length;
  const last7 = showedUpDays(completions, today, 7, habit.id);

  return (
    <Portal><Sheet open={!!habitId && !!current} onClose={onClose} title="Habit details" tall>
      <div className="flex items-center gap-4">
        <HabitTile emoji={habit.emoji} color={meta.color} size={64} />
        <div className="min-w-0">
          <h3 className="text-2xl leading-tight font-semibold text-ink">{habit.title}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            <Badge tone="leaf">
              <HabitIcon emoji={meta.emoji} size={18} /> {meta.label}
            </Badge>
            <Badge tone="sky">{TIME_OF_DAY_LABEL[habit.timeOfDay]}</Badge>
            <Badge tone="honey">+{HABIT_XP[habit.size]} XP</Badge>
            <Badge tone="neutral">{scheduleLabel(habit.schedule)}</Badge>
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-surface-2 p-4">
          <p className="text-xs font-extrabold tracking-wide text-ink-soft uppercase">Last 7 days</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular">{last7} / 7</p>
          <p className="text-sm text-ink-soft">{gentleConsistencyLine(last7)}</p>
        </div>
        <div className="rounded-2xl bg-surface-2 p-4">
          <p className="text-xs font-extrabold tracking-wide text-ink-soft uppercase">All check-ins</p>
          <p className="mt-1 font-display text-2xl font-semibold text-ink tabular">{total}</p>
          <p className="text-sm text-ink-soft">Every one counted.</p>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between">
          <h4 className="font-display font-semibold text-ink">14-week garden</h4>
          <div className="flex items-center gap-2 text-xs text-ink-soft">
            <span className={clsx('size-3 rounded-[4px]', CELL.done)} /> done
            <span className={clsx('size-3 rounded-[4px]', CELL.tiny)} /> tiny
            <span className={clsx('size-3 rounded-[4px]', CELL.open)} /> open
          </div>
        </div>
        <div
          className="grid gap-[3px] rounded-2xl bg-surface-2/60 p-3"
          style={{ gridTemplateColumns: `14px repeat(${cols.length}, minmax(0, 1fr))` }}
          role="img"
          aria-label={`${total} check-ins over the last 14 weeks`}
        >
          {DAY_LABELS.map((d, row) => (
            <Fragment key={row}>
              <span className="grid place-items-center text-[10px] font-bold text-ink-faint">{d}</span>
              {cols.map((col) => {
                const cell = col.cells[row]!;
                return (
                  <span
                    key={cell.day}
                    title={`${cell.day}${cell.state === 'done' ? ' · done' : cell.state === 'tiny' ? ' · tiny version' : ''}`}
                    className={clsx(
                      'aspect-square w-full rounded-[5px]',
                      CELL[cell.state],
                      cell.isToday && 'ring-2 ring-honey ring-offset-1 ring-offset-surface',
                    )}
                  />
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>

      {(habit.lowEnergy || habit.steps.length > 0) && (
        <div className="mt-5 space-y-3">
          {habit.lowEnergy && (
            <div className="flex items-start gap-3 rounded-2xl bg-[#f1eefc] p-4 dark:bg-[#2b2944]">
              <Feather size={18} className="mt-0.5 text-[#5b4bb0] dark:text-lavender" />
              <p className="text-ink">
                <span className="font-bold">Low-energy version:</span> {habit.lowEnergy}
              </p>
            </div>
          )}
          {habit.steps.length > 0 && (
            <div className="rounded-2xl bg-surface-2 p-4">
              <p className="mb-2 flex items-center gap-2 font-bold text-ink">
                <ListOrdered size={18} /> Tiny steps
              </p>
              <ol className="space-y-1.5">
                {habit.steps.map((s, i) => (
                  <li key={s.id} className="flex gap-2 text-ink">
                    <span className="tabular font-bold text-ink-soft">{i + 1}.</span> {s.title}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3">
        <Button
          variant="secondary"
          icon={<Archive size={18} />}
          onClick={() => {
            archive(habit.id);
            toast({ title: 'Archived', body: 'Find it any time under Archived.', icon: habitToastIcon('🗃️') });
            onClose();
          }}
        >
          Archive
        </Button>
        <Button
          icon={<Pencil size={18} />}
          onClick={() => {
            sound.play('ui_tap_confirm');
            onClose();
            navigate(`/habits/${habit.id}`);
          }}
        >
          Edit
        </Button>
      </div>
    </Sheet></Portal>
  );
}
