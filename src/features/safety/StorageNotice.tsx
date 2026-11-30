/**
 * A calm note when saving doesn't work (D-081), from safeStorage's status (D-077):
 *
 * - `memory`: this browser blocks site storage (some private modes, "block all cookies"), so the garden lasts only
 *   for this visit. It offers a backup file, which still works in memory mode.
 * - `full`: the device is out of space. The newest changes are held in memory and land once they fit; "Try again"
 *   retries now. The note goes away by itself when saving works again.
 *
 * Home shows it at the top of the Today sheet, in the sheet's flow like the welcome-back gift, so it never covers
 * the next step. Settings shows it above the backup rows. "Not now" hides it until the status changes; that choice
 * is kept in memory only, since storage may be what's failing.
 */
import { useState } from 'react';
import clsx from 'clsx';
import { HardDrive, ShieldAlert, X } from 'lucide-react';
import { Button, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { retryPendingWrites, useStorageStatus, type StorageStatus } from '@/stores/safeStorage';
import { saveBackupFile } from './platform';
import { useSafety } from './safetyStore';

/** "Not now", for this visit: hidden until the status changes. */
let hiddenFor: StorageStatus | null = null;

/** Test hook: forget "Not now". */
export function __resetStorageNotice(): void {
  hiddenFor = null;
}

const COPY = {
  memory: {
    title: 'This browser isn’t saving',
    body: 'Your garden lasts until this tab closes. Save a backup file to keep it.',
    action: 'Save a backup',
  },
  full: {
    title: 'Out of space on this device',
    body: 'Your latest steps are safe for now and will save when there’s room.',
    action: 'Try again',
  },
} as const;

export function StorageNotice({ dismissible = true, className }: { dismissible?: boolean; className?: string }) {
  const status = useStorageStatus();
  const [hidden, setHidden] = useState<StorageStatus | null>(hiddenFor);
  if (status === 'ok' || (dismissible && hidden === status)) return null;
  const copy = COPY[status];

  const act = () => {
    if (status === 'memory') {
      void saveBackupFile().then((payload) => {
        if (!payload) return;
        useSafety.getState().patch({ lastBackupAt: payload.exportedAt });
        toast({ title: 'Backup saved', body: 'Keep the file somewhere safe.', icon: <UiArt name="box" /> });
      });
      return;
    }
    if (retryPendingWrites()) toast({ title: 'All saved', icon: <UiArt name="sprout" /> });
    else toast({ title: 'Still no room', body: 'Free up a little space on this device, then try again.', icon: <UiArt name="box" /> });
  };

  return (
    <div
      role="status"
      data-testid="storage-notice"
      data-status={status}
      className={clsx('card-soft pointer-events-auto flex items-start gap-2.5 p-2.5 pl-3', className)}
    >
      <span className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-2xl bg-[#fff1c9] text-[#8a5a0c] dark:bg-[#3a3320] dark:text-[#ffe08a]">
        {status === 'memory' ? <ShieldAlert size={21} aria-hidden /> : <HardDrive size={21} aria-hidden />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.88rem] leading-snug font-bold text-ink">{copy.title}</p>
        <p className="mt-0.5 text-[0.82rem] leading-snug text-ink-soft">{copy.body}</p>
        <Button size="sm" variant="secondary" className="mt-2" onClick={act}>
          {copy.action}
        </Button>
      </div>
      {dismissible && (
        <button
          type="button"
          aria-label="Hide this note"
          className="-mt-0.5 -mr-0.5 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
          onClick={() => {
            hiddenFor = status;
            setHidden(status);
          }}
        >
          <X size={18} aria-hidden />
        </button>
      )}
    </div>
  );
}
