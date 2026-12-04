/**
 * The brain dump (focus batch): a quick pad for whatever is in your head, from Today's header and the Focus screen.
 * Type thoughts, one per line or with Enter. Each one can be sorted later: "Make it a task" (the add-a-habit screen
 * opens with it as the name), "Keep" (it stays, as a kept note) or "Let it go" (removed, with Undo).
 * On this device only: never sent anywhere, and it never brings a reminder (stores/brainDumpStore.ts).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ListPlus, MessageCircleHeart, Undo2 } from 'lucide-react';
import clsx from 'clsx';
import { Button, Sheet } from '@/design-system';
import { useBrainDump, DUMP_MAX_LEN, type DumpItem } from '@/stores/brainDumpStore';
import { useHabits } from '@/stores/habitStore';
import { closeTool } from './toolActions';
import { sayFocusLine, toolSound } from './toolsShared';

export const DUMP_COPY = {
  title: 'Brain dump',
  intro: 'Write down what’s in your head. You can sort it later.',
  private: 'Saved on this device only. Nothing here sends a reminder.',
};

export function BrainDumpSheet({ open }: { open: boolean }) {
  const items = useBrainDump((s) => s.items);
  const [text, setText] = useState('');
  // The thought let go most recently, for Undo (in the pad itself: the app behind an open sheet can't be reached).
  const [gone, setGone] = useState<{ item: DumpItem; index: number } | null>(null);
  const navigate = useNavigate();
  const fieldId = useId();
  const field = useRef<HTMLTextAreaElement>(null);

  // Thoughts that became tasks (a habit with the same name now exists) leave the pad when it opens.
  useEffect(() => {
    if (open) useBrainDump.getState().settle(useHabits.getState().habits.filter((h) => !h.archived).map((h) => h.title));
    else setGone(null);
  }, [open]);

  const add = () => {
    const added = useBrainDump.getState().add(text);
    if (!added.length) return;
    setText('');
    toolSound('add');
    if (useBrainDump.getState().items.length === added.length) sayFocusLine('dump');
    field.current?.focus();
  };

  const letGo = (item: DumpItem) => {
    const removed = useBrainDump.getState().remove(item.id);
    if (!removed) return;
    toolSound('letGo');
    setGone(removed);
  };

  const toSort = items.filter((x) => !x.kept);
  const kept = items.filter((x) => x.kept);

  // b6 (ui, the independent review: "on phones, the brain dump opens over the open Today list"): not a tall sheet, so on a
  // phone's Home it is one of Home's cards, like a habit's steps: the open Today sheet rests at its peek under it and
  // comes back after (sheetRest.ts), and the camera frames Mallow in the band above it (cardRest.ts), no two panels
  // stacked. Wide screens dock it in the right-hand column as before; elsewhere (Focus) it is a sheet as before.
  return (
    <Sheet open={open} onClose={closeTool} title={DUMP_COPY.title}>
      <p className="text-[0.95rem] text-ink-soft">{DUMP_COPY.intro}</p>
      <label htmlFor={fieldId} className="sr-only">
        A thought (one per line)
      </label>
      <textarea
        ref={field}
        id={fieldId}
        value={text}
        rows={3}
        maxLength={DUMP_MAX_LEN * 10}
        data-autofocus
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          // Enter writes it down; Shift+Enter starts a new line (several thoughts at once).
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            add();
          }
        }}
        placeholder="One thought per line"
        className="mt-3 w-full resize-none rounded-2xl bg-surface-2 px-4 py-3 text-base text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary dark:bg-surface-3"
      />
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="text-[0.78rem] font-semibold text-ink-soft">{DUMP_COPY.private}</p>
        <Button size="sm" className="shrink-0 whitespace-nowrap" disabled={!text.trim()} onClick={add} sfx={false}>
          Write it down
        </Button>
      </div>

      {gone && (
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-surface-2 py-1.5 pr-1.5 pl-4 dark:bg-surface-3" role="status">
          <p className="min-w-0 flex-1 truncate text-sm font-semibold text-ink-soft">
            Let go: <span className="text-ink">{gone.item.text}</span>
          </p>
          <Button
            size="sm"
            variant="secondary"
            className="shrink-0 px-3"
            icon={<Undo2 size={16} />}
            onClick={() => {
              useBrainDump.getState().restore(gone.item, gone.index);
              setGone(null);
            }}
            aria-label={`Undo: bring back “${gone.item.text}”`}
          >
            Undo
          </Button>
        </div>
      )}
      {toSort.length > 0 && (
        <section aria-label="To sort" className="mt-4">
          <h3 className="mb-2 font-display text-[1.02rem] font-semibold text-ink">To sort ({toSort.length})</h3>
          <ul className="flex flex-col gap-2">
            {toSort.map((item) => (
              <Thought key={item.id} item={item} onLetGo={letGo} onTask={() => makeTask(item, navigate)} />
            ))}
          </ul>
        </section>
      )}
      {kept.length > 0 && (
        <section aria-label="Kept" className="mt-4">
          <h3 className="mb-2 font-display text-[1.02rem] font-semibold text-ink">Kept ({kept.length})</h3>
          <ul className="flex flex-col gap-2">
            {kept.map((item) => (
              <Thought key={item.id} item={item} onLetGo={letGo} onTask={() => makeTask(item, navigate)} />
            ))}
          </ul>
        </section>
      )}
      {items.length === 0 && <p className="mt-4 rounded-2xl bg-surface-2 p-4 text-center text-sm font-semibold text-ink-soft dark:bg-surface-3">The pad is empty.</p>}
      {/* flavor pass (shell): the demo coach left the tab bar; Today's helpers lead to it (Settings → Help too) */}
      <button
        type="button"
        onClick={() => {
          closeTool();
          navigate('/coach');
        }}
        className="mt-4 flex min-h-11 items-center gap-2 rounded-full px-1 font-bold text-primary-strong hover:underline"
      >
        <MessageCircleHeart size={18} aria-hidden /> Talk it through (demo, offline)
      </button>
    </Sheet>
  );
}

/** "Make it a task": the add-a-habit screen with the thought as its name. It leaves the pad once that task exists. */
function makeTask(item: DumpItem, navigate: (to: string) => void) {
  useBrainDump.getState().markTask(item.id);
  closeTool();
  // `write=1`: straight to the editor with the thought as its title (plain /habits/new is the task library).
  navigate(`/habits/new?write=1&title=${encodeURIComponent(item.text.slice(0, 80))}`);
}

function Thought({ item, onLetGo, onTask }: { item: DumpItem; onLetGo: (i: DumpItem) => void; onTask: () => void }) {
  return (
    <li className={clsx('list-none rounded-2xl p-3 ring-1 ring-line', item.kept ? 'bg-surface-2 dark:bg-surface-3' : 'bg-surface')}>
      <p className="text-[0.98rem] font-semibold break-words text-ink">{item.text}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button size="sm" variant="secondary" className="gap-1 px-3" icon={<ListPlus size={17} />} onClick={onTask} aria-label={`Make it a task: ${item.text}`}>
          Make it a task
        </Button>
        {!item.kept && (
          <Button
            size="sm"
            variant="soft"
            className="px-3"
            onClick={() => {
              useBrainDump.getState().keep(item.id);
              toolSound('tick');
            }}
            aria-label={`Keep: ${item.text}`}
          >
            Keep
          </Button>
        )}
        <Button size="sm" variant="ghost" className="px-3" sfx={false} onClick={() => onLetGo(item)} aria-label={`Let it go: ${item.text}`}>
          Let it go
        </Button>
      </div>
    </li>
  );
}
