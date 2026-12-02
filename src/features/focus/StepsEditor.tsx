/**
 * Writing a habit's steps inline, in its Today row (focus batch): add a step with Enter or the Add button, remove one
 * (Undo puts it back where it was). Every change is saved as it happens; "Done" closes the editor.
 */
import { useId, useRef, useState } from 'react';
import { Plus, Undo2, X } from 'lucide-react';
import { Button } from '@/design-system';
import { useHabits, type HabitStep } from '@/stores/habitStore';
import { addStep, removeStep, restoreStep, STEP_MAX_LEN, STEPS_MAX } from './steps';
import { editSteps } from './toolActions';
import { toolSound } from './toolsShared';

/** `onDone` closes it (default: the inline editor in the habit's row). */
export function StepsEditor({ habitId, onDone = () => editSteps(null) }: { habitId: string; onDone?: () => void }) {
  const habit = useHabits((s) => s.habits.find((h) => h.id === habitId));
  const [text, setText] = useState('');
  const [removed, setRemoved] = useState<{ step: HabitStep; index: number } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const hintId = useId();
  if (!habit) return null;
  const full = habit.steps.length >= STEPS_MAX;

  const add = () => {
    if (addStep(habitId, text)) {
      toolSound('add');
      setText('');
      setRemoved(null);
    }
    input.current?.focus();
  };

  return (
    <div className="mt-1 rounded-2xl bg-surface-2 p-3 dark:bg-black/20" role="group" aria-label={`Steps for ${habit.title}`}>
      {habit.steps.length > 0 && (
        <ol className="mb-2 flex flex-col gap-1">
          {habit.steps.map((s, i) => (
            <li key={s.id} className="flex min-h-11 items-center gap-2 rounded-xl bg-surface px-3 dark:bg-surface-2">
              <span className="tabular w-5 shrink-0 text-sm font-extrabold text-ink-soft" aria-hidden>
                {i + 1}.
              </span>
              <span className="min-w-0 flex-1 text-[0.92rem] font-semibold break-words text-ink">{s.title}</span>
              <button
                type="button"
                aria-label={`Remove step: ${s.title}`}
                className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
                onClick={() => {
                  setRemoved(removeStep(habitId, s.id));
                  toolSound('letGo');
                }}
              >
                <X size={18} />
              </button>
            </li>
          ))}
        </ol>
      )}
      {removed && (
        <button
          type="button"
          className="mb-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-3.5 text-sm font-bold text-ink ring-1 ring-line"
          onClick={() => {
            restoreStep(habitId, removed.step, removed.index);
            setRemoved(null);
            toolSound('add');
          }}
        >
          <Undo2 size={16} aria-hidden /> Undo: put back “{removed.step.title}”
        </button>
      )}
      <label htmlFor={fieldId} className="mb-1 block text-[0.8rem] font-bold text-ink-soft">
        {habit.steps.length ? 'Add another step' : 'First step'}
      </label>
      <div className="flex gap-2">
        <input
          ref={input}
          id={fieldId}
          value={text}
          maxLength={STEP_MAX_LEN}
          disabled={full}
          aria-describedby={hintId}
          autoFocus
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={habit.steps.length ? 'The next small step' : 'For example: open the dishwasher'}
          className="min-h-11 min-w-0 flex-1 rounded-xl bg-surface px-3 text-base text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary dark:bg-surface-2"
        />
        <Button size="sm" variant="secondary" icon={<Plus size={18} />} disabled={full || !text.trim()} onClick={add} aria-label="Add this step">
          Add
        </Button>
      </div>
      <p id={hintId} className="mt-1.5 text-[0.78rem] font-semibold text-ink-soft">
        {full ? `That’s ${STEPS_MAX} steps, the most a task holds.` : 'Make the first step tiny. Each step is saved when you add it.'}
      </p>
      <div className="mt-2 flex justify-end">
        <Button size="sm" variant="ghost" onClick={onDone}>
          {habit.steps.length ? 'Done editing steps' : 'Close'}
        </Button>
      </div>
    </div>
  );
}
