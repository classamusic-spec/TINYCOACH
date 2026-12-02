/**
 * Pieces shared by the library's "Add a routine" sheet and onboarding's "Start with a routine": the routine's one
 * plain line ("Morning · 4 tasks · about 9 min"), its task checklist, and the grouped list of routines.
 */
import clsx from 'clsx';
import { Check, ChevronRight } from 'lucide-react';
import { CATEGORY_META, type HabitTemplate } from '../catalog';
import { HabitTile } from '../HabitRow';
import { ROUTINE_GROUPS, ROUTINES, routineDaysLabel, routineMinutes, routineTasks, type Routine } from '../library';
import { TIME_OF_DAY_LABEL } from '@/stores/habitStore';

/** "Morning · 4 tasks · about 9 min" ("Every Sunday · 5 tasks · …" for a weekly one). */
export function routineMeta(r: Routine, ids: readonly string[] = r.tasks): string {
  const n = ids.length;
  const when = routineDaysLabel(r) ?? TIME_OF_DAY_LABEL[r.timeOfDay];
  return `${when} · ${n} task${n === 1 ? '' : 's'} · about ${routineMinutes(r, ids)} min`;
}

/** A routine's tile colour: its first task's shelf. */
export function routineColor(r: Routine): string {
  const first = routineTasks(r)[0];
  return first ? CATEGORY_META[first.category].color : CATEGORY_META.other.color;
}

/**
 * The routine's tasks as a checklist, in order. Tasks already in the plan are listed but can't be ticked ("Already
 * in your plan"), so nothing is ever added twice.
 */
export function RoutineTaskList({
  routine,
  ticked,
  onToggle,
  taken,
}: {
  routine: Routine;
  ticked: readonly string[];
  onToggle: (t: HabitTemplate) => void;
  taken: (t: HabitTemplate) => boolean;
}) {
  return (
    <ul className="flex flex-col gap-2" aria-label={`${routine.title} tasks`}>
      {routineTasks(routine).map((t, i) => {
        if (taken(t)) {
          return (
            <li key={t.id} className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface-2/70 px-3 py-2 dark:bg-surface-3/50">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-surface-3 text-ink-soft" aria-hidden>
                <Check size={16} strokeWidth={3} />
              </span>
              <HabitTile emoji={t.emoji} color={CATEGORY_META[t.category].color} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block leading-snug font-semibold text-ink-soft">{t.title}</span>
                <span className="block text-[0.78rem] font-bold text-ink-soft">Already in your plan</span>
              </span>
            </li>
          );
        }
        const on = ticked.includes(t.id);
        return (
          <li key={t.id}>
            <button
              type="button"
              role="checkbox"
              aria-checked={on}
              onClick={() => onToggle(t)}
              className={clsx(
                'flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 py-2 text-left ring-1 transition active:scale-[0.99]',
                on ? 'bg-[#eaf6dc] ring-[#9fd17a] dark:bg-[#22382a] dark:ring-lime/50' : 'bg-surface ring-line dark:bg-surface-2',
                'hc:ring-2 hc:ring-ink',
              )}
            >
              <span
                className={clsx(
                  'grid size-7 shrink-0 place-items-center rounded-lg ring-2 transition-colors',
                  on ? 'bg-[#337745] text-white ring-[#337745]' : 'bg-surface ring-ink-faint',
                )}
                aria-hidden
              >
                {on && <Check size={16} strokeWidth={3} />}
              </span>
              <HabitTile emoji={t.emoji} color={CATEGORY_META[t.category].color} size={40} />
              <span className="min-w-0 flex-1">
                <span className="block leading-snug font-semibold text-ink">
                  <span className="sr-only">Step {i + 1}: </span>
                  {t.title}
                </span>
                <span className="block text-[0.78rem] font-bold text-ink-soft">
                  {t.minutes} min · Tiny version: {t.lowEnergy}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** Every routine, in short groups (at most four at a time), as rows to choose from. */
export function RoutineRows({ onChoose }: { onChoose: (r: Routine) => void }) {
  return (
    <div className="flex flex-col gap-4">
      {ROUTINE_GROUPS.map((g) => (
        <section key={g.id} aria-label={g.label}>
          <h3 className="mb-1.5 px-1 text-[0.72rem] font-extrabold tracking-[0.1em] text-ink-soft uppercase">{g.label}</h3>
          <ul className="flex flex-col gap-2">
            {ROUTINES.filter((r) => r.group === g.id).map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onChoose(r)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-surface px-3 py-2 text-left ring-1 ring-line transition hover:bg-surface-2 active:scale-[0.99] dark:bg-surface-2 hc:ring-2 hc:ring-ink"
                >
                  <HabitTile emoji={r.emoji} color={routineColor(r)} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display leading-snug font-semibold text-ink">{r.title}</span>
                    <span className="block text-[0.78rem] font-bold text-ink-soft">{routineMeta(r)}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-ink-soft" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
