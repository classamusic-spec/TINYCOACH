/**
 * Transfer-code box shared by "Restore from a backup" and the Home Screen
 * welcome-back card: a Paste button, the textarea, and a live check that
 * says what was found (or, kindly, what's wrong).
 */
import { useEffect, useId, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import { Check, ClipboardPaste } from 'lucide-react';
import { Button } from '@/design-system';
import { backupErrorMessage, readBackupText, summarizeBackup, type Backup } from './backup';
import { pasteText } from './platform';
import { formatBackupDate } from './restore';

export type BackupCheck =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'ok'; backup: Backup }
  | { status: 'error'; message: string };

/** Validate pasted text as the person types or pastes (debounced). */
export function useBackupCheck(text: string): BackupCheck {
  const trimmed = text.trim();
  const [result, setResult] = useState<{ text: string; backup?: Backup; message?: string } | null>(null);
  useEffect(() => {
    if (!trimmed) return;
    let live = true;
    const t = window.setTimeout(() => {
      readBackupText(trimmed).then(
        (backup) => live && setResult({ text: trimmed, backup }),
        (err: unknown) => live && setResult({ text: trimmed, message: backupErrorMessage(err) }),
      );
    }, 200);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [trimmed]);
  if (!trimmed) return { status: 'idle' };
  if (!result || result.text !== trimmed) return { status: 'checking' };
  return result.backup ? { status: 'ok', backup: result.backup } : { status: 'error', message: result.message ?? '' };
}

export function CodeField({
  value,
  onChange,
  check,
  hint,
  autoFocusPaste,
}: {
  value: string;
  onChange: (v: string) => void;
  check: BackupCheck;
  hint: string;
  autoFocusPaste?: boolean;
}) {
  const id = useId();
  const statusId = `${id}-status`;
  const [pasteBlocked, setPasteBlocked] = useState(false);

  const paste = async () => {
    const text = await pasteText();
    if (text && text.trim()) {
      setPasteBlocked(false);
      onChange(text.trim());
    } else {
      setPasteBlocked(true);
    }
  };

  let status: ReactNode = pasteBlocked ? 'Press and hold in the box, then tap Paste.' : hint;
  let tone = 'text-ink-soft';
  if (check.status === 'checking') status = 'Checking…';
  if (check.status === 'error') {
    status = check.message;
    tone = 'text-[#a4473a] dark:text-coral';
  }
  if (check.status === 'ok') {
    const { petName } = summarizeBackup(check.backup);
    tone = 'text-[#2f6a2a] dark:text-lime';
    status = (
      <>
        <Check size={16} className="mt-0.5 shrink-0" aria-hidden />
        <span>
          Found {petName ? `${petName}’s garden` : 'a garden'} from {formatBackupDate(check.backup.exportedAt, false)}.
        </span>
      </>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-bold text-ink-soft">
          Transfer code
        </label>
        <Button
          size="sm"
          variant="soft"
          icon={<ClipboardPaste size={16} aria-hidden />}
          onClick={() => void paste()}
          data-autofocus={autoFocusPaste ? '' : undefined}
        >
          Paste
        </Button>
      </div>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="TC1:…"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        aria-describedby={statusId}
        aria-invalid={check.status === 'error' || undefined}
        className="block w-full resize-none rounded-2xl bg-surface px-4 py-3 font-mono text-sm break-all text-ink ring-1 ring-line outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-primary"
      />
      <p id={statusId} aria-live="polite" className={clsx('mt-2 flex min-h-5 items-start gap-1.5 text-sm font-semibold', tone)}>
        {status}
      </p>
    </div>
  );
}
