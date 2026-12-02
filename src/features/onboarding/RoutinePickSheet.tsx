/**
 * Onboarding's "Start with a routine": a sheet that lists the 8 starter routines in short groups; choosing one shows
 * its tasks, all ticked (untick any), and "Pick these 4 tasks" makes them the first habits. Nothing is planted here:
 * the step's own "Plant" button does that, as for any pick.
 */
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button, haptic, Sheet } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import type { HabitTemplate } from '@/features/habits/catalog';
import { routineById, type Routine } from '@/features/habits/library';
import { RoutineRows, RoutineTaskList, routineMeta } from '@/features/habits/taskLibrary/RoutineParts';

export function RoutinePickSheet({
  open,
  onClose,
  max,
  onUse,
}: {
  open: boolean;
  onClose: () => void;
  /** At most this many tasks (five first habits, less one for a habit written in your own words). */
  max: number;
  onUse: (routine: Routine, templateIds: string[]) => void;
}) {
  // Each opening starts at the list of routines.
  const [state, setState] = useState<{ open: boolean; routineId: string | null; ticked: string[]; full: boolean }>({
    open: false,
    routineId: null,
    ticked: [],
    full: false,
  });
  if (state.open !== open) setState({ open, routineId: null, ticked: [], full: false });
  const routine = state.routineId ? routineById(state.routineId) : undefined;
  const count = state.ticked.length;
  // The content swaps in place: keep keyboard focus inside it (the button pressed is gone).
  const back = useRef<HTMLButtonElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    if (state.routineId) back.current?.focus();
    else rows.current?.querySelector<HTMLElement>('button')?.focus();
  }, [state.routineId]);

  const choose = (r: Routine) => {
    moved.current = true;
    sound.play('ui_tap_confirm');
    setState((s) => ({ ...s, routineId: r.id, ticked: r.tasks.slice(0, max), full: false }));
  };
  const toggle = (t: HabitTemplate) => {
    const on = state.ticked.includes(t.id);
    if (!on && count >= max) {
      sound.play('ui_error_gentle');
      haptic('light');
      setState((s) => ({ ...s, full: true }));
      return;
    }
    sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
    haptic('light');
    setState((s) => ({ ...s, full: false, ticked: on ? s.ticked.filter((x) => x !== t.id) : [...s.ticked, t.id] }));
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={routine ? routine.title : 'Start with a routine'}
      footer={
        routine ? (
          <Button
            block
            size="lg"
            disabled={count === 0}
            sfx={false}
            onClick={() => {
              sound.play('ui_tap_confirm');
              // In the routine's own order.
              onUse(routine, routine.tasks.filter((id) => state.ticked.includes(id)));
            }}
          >
            {count === 0 ? 'Tick at least one task' : `Pick these ${count} task${count === 1 ? '' : 's'}`}
          </Button>
        ) : undefined
      }
    >
      {routine ? (
        <>
          <button
            ref={back}
            type="button"
            onClick={() => {
              moved.current = true;
              sound.play('ui_back_soft');
              setState((s) => ({ ...s, routineId: null, ticked: [], full: false }));
            }}
            className="-ml-2 mb-1 flex min-h-11 items-center gap-1.5 rounded-full px-2 text-sm font-bold text-primary-strong hover:bg-surface-2"
          >
            <ArrowLeft size={16} aria-hidden /> All routines
          </button>
          <p className="text-ink-soft">{routine.blurb}</p>
          <p className="mt-1 mb-3 text-sm font-bold text-ink-soft">{routineMeta(routine, count ? state.ticked : routine.tasks)}</p>
          <RoutineTaskList routine={routine} ticked={state.ticked} onToggle={toggle} taken={() => false} />
          <p className="mt-3 text-sm text-ink-soft" aria-live="polite">
            {state.full
              ? `${max} tasks is the most for a start. Untick one to swap it.`
              : 'Untick anything you don’t want. You can change these anytime.'}
          </p>
        </>
      ) : (
        <>
          <p className="mb-3 text-ink-soft">A routine is a few tasks done together. Pick one, then untick anything you don’t want.</p>
          <div ref={rows}>
            <RoutineRows onChoose={choose} />
          </div>
        </>
      )}
    </Sheet>
  );
}
