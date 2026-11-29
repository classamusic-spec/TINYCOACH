/**
 * One tiny line: a single input with Keep / Skip. Used after tucking in and in the Memory Jar.
 * Never autofocuses on phones (no surprise keyboard); Enter keeps, Skip simply closes.
 */
import { useId, useState } from 'react';
import { Button } from '@/design-system';
import { cleanNote, NOTE_MAX } from '@/stores/memoryStore';

export function NoteComposer({
  label,
  hint,
  onSave,
  onSkip,
  saveLabel = 'Keep it',
  skipLabel = 'Skip',
}: {
  label: string;
  hint?: string;
  onSave: (text: string) => void;
  onSkip?: () => void;
  saveLabel?: string;
  skipLabel?: string;
}) {
  const [text, setText] = useState('');
  const id = useId();
  const clean = cleanNote(text);
  const left = NOTE_MAX - text.length;
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!clean) return;
        onSave(clean);
        setText('');
      }}
    >
      <label htmlFor={id} className="font-display text-[1.05rem] leading-snug font-semibold text-ink">
        {label}
      </label>
      {hint && <p className="-mt-1 text-sm text-ink-soft">{hint}</p>}
      <input
        id={id}
        value={text}
        maxLength={NOTE_MAX}
        onChange={(e) => setText(e.target.value)}
        placeholder="A small thing you’d like to keep…"
        autoComplete="off"
        enterKeyHint="done"
        className="min-h-12 w-full rounded-2xl bg-surface-2 px-4 py-2.5 text-base text-ink ring-1 ring-line outline-none transition placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
      />
      <div className="flex items-center justify-end gap-2">
        {left <= 30 && (
          <span className="mr-auto text-xs font-bold text-ink-soft tabular-nums" aria-live="polite">
            {left} left
          </span>
        )}
        {onSkip && (
          <Button variant="ghost" size="sm" onClick={onSkip}>
            {skipLabel}
          </Button>
        )}
        <Button type="submit" size="sm" disabled={!clean} sfx={false}>
          {saveLabel}
        </Button>
      </div>
    </form>
  );
}
