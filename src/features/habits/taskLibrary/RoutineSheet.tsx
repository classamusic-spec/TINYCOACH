/**
 * "Add a routine": a calm sheet. It lists the routine's tasks in order, every one ticked; untick any. Tasks already
 * in the plan are shown but skipped. One button adds the ticked ones ("Add 4 tasks"), and the toast's Undo takes them
 * back out. The sheet's close button (and Escape) leaves without adding anything.
 */
import { useState } from 'react';
import { Button, haptic, Sheet, toast } from '@/design-system';
import { habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { sound } from '@/sound/soundEngine';
import { useHabits } from '@/stores/habitStore';
import type { HabitTemplate } from '../catalog';
import { inPlan, routineInput, routineTasks, type Routine } from '../library';
import { addTasks, firstShowing, removeAdded } from './addTasks';
import { RoutineTaskList, routineMeta } from './RoutineParts';

export function RoutineSheet({ routine, open, onClose }: { routine: Routine | null; open: boolean; onClose: () => void }) {
  const habits = useHabits((s) => s.habits);
  const taken = (t: HabitTemplate) => inPlan(habits, t.title);
  const tasks = routine ? routineTasks(routine) : [];
  const free = tasks.filter((t) => !taken(t));

  // Each opening starts with every task that isn't in the plan ticked.
  const key = open && routine ? routine.id : null;
  const [state, setState] = useState<{ key: string | null; ticked: string[] }>({ key: null, ticked: [] });
  if (state.key !== key) setState({ key, ticked: free.map((t) => t.id) });
  const ticked = state.ticked.filter((id) => free.some((t) => t.id === id));
  const count = ticked.length;

  const toggle = (t: HabitTemplate) => {
    const on = ticked.includes(t.id);
    sound.play(on ? 'ui_toggle_off' : 'ui_toggle_on');
    haptic('light');
    setState((s) => ({ ...s, ticked: on ? s.ticked.filter((x) => x !== t.id) : [...s.ticked, t.id] }));
  };

  const add = () => {
    if (!routine || count === 0) return;
    const added = addTasks(free.filter((t) => ticked.includes(t.id)).map((t) => routineInput(routine, t)));
    onClose();
    if (added.length === 0) return;
    sound.play('success_soft_chime');
    haptic('success');
    const when = firstShowing(added[0]!);
    const n = added.length;
    toast({
      title: `Added ${n} task${n === 1 ? '' : 's'}`,
      body: when === 'today' ? `${routine.title} is on today’s list.` : `${routine.title} shows up ${when}.`,
      icon: habitToastIcon(routine.emoji),
      actionLabel: 'Undo',
      durationMs: 6000,
      onAction: () => {
        if (removeAdded(added.map((h) => h.id)) > 0) sound.play('habit_undo');
      },
    });
  };

  const allTaken = !!routine && free.length === 0;
  return (
    <Sheet
      open={open && !!routine}
      onClose={onClose}
      title={routine?.title ?? ''}
      footer={
        allTaken ? (
          <Button block size="lg" variant="secondary" onClick={onClose}>
            Back to the routines
          </Button>
        ) : (
          <Button block size="lg" disabled={count === 0} onClick={add} sfx={false}>
            {count === 0 ? 'Tick at least one task' : `Add ${count} task${count === 1 ? '' : 's'}`}
          </Button>
        )
      }
    >
      {routine && (
        <>
          <p className="text-ink-soft">{routine.blurb}</p>
          <p className="mt-1 mb-3 text-sm font-bold text-ink-soft">{routineMeta(routine, ticked.length ? ticked : routine.tasks)}</p>
          <RoutineTaskList routine={routine} ticked={ticked} onToggle={toggle} taken={taken} />
          <p className="mt-3 text-sm text-ink-soft" aria-live="polite">
            {allTaken ? 'All of these are already in your plan.' : 'Untick anything you don’t want. You can change these anytime.'}
          </p>
        </>
      )}
    </Sheet>
  );
}
