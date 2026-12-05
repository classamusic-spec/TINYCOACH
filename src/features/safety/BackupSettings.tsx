/**
 * Settings → Your data, the "Keep Mallow safe" part: protection status, the
 * only backup nudge in the app ("Last backup: …" + Save a backup), Restore
 * from a backup (file or transfer code), and the way back to the install sheet.
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Download, FileUp, Shield, ShieldCheck, Smartphone, Upload } from 'lucide-react';
import { Button, Dialog, Sheet, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { LinkRow } from '@/features/settings/chrome';
import { backupErrorMessage, readBackupFile, summarizeBackup, type Backup } from './backup';
import { CodeField, useBackupCheck } from './CodeField';
import { lastBackupLabel } from './logic';
import { checkPersistence, saveBackupFile, useInstallPath } from './platform';
import { formatBackupDate, restoreBackup } from './restore';
import { useSafety, useSafetyUi } from './safetyStore';
import { StorageNotice } from './StorageNotice';
// native (b4): inside the phone app, its automatic backups (src/native/backup) join this section
import { isNativeApp } from '@/native/platform';
import { useNativeSlots } from '@/native/slots';

/** The browser's current answer (falls back to what we recorded after onboarding). */
function useProtected(): boolean {
  const recorded = useSafety((s) => s.persisted);
  const [live, setLive] = useState<boolean | null>(null);
  useEffect(() => {
    let on = true;
    void checkPersistence().then((v) => {
      if (!on || v === null) return;
      setLive(v);
      if (v !== useSafety.getState().persisted) useSafety.getState().patch({ persisted: v });
    });
    return () => {
      on = false;
    };
  }, []);
  return live ?? recorded;
}

export function BackupRows() {
  const lastBackupAt = useSafety((s) => s.lastBackupAt);
  // native (b4): the app keeps its own copy where the phone never clears it (src/native/storage)
  const native = isNativeApp();
  const AutoBackupRows = useNativeSlots((s) => s.backups);
  const isProtected = useProtected() || native;
  const path = useInstallPath();
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const openInstall = useSafetyUi((s) => s.openInstall);
  const [restoreOpen, setRestoreOpen] = useState(false);

  const save = () => {
    void saveBackupFile().then((payload) => {
      if (!payload) return;
      useSafety.getState().patch({ lastBackupAt: payload.exportedAt });
      toast({ title: 'Backup saved', body: 'Keep the file somewhere safe.', icon: <UiArt name="box" /> });
    });
  };

  return (
    <>
      <StorageNotice dismissible={false} className="mb-2" />
      <p
        className={clsx(
          'mb-2 flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-bold',
          isProtected
            ? 'bg-[#e4f5d2] text-[#2f6a2a] dark:bg-[#2b4630] dark:text-lime'
            : 'bg-[#fff1c7] text-[#7a5408] dark:bg-[#4a3a12] dark:text-sun',
        )}
      >
        {isProtected ? <ShieldCheck size={18} aria-hidden /> : <Shield size={18} aria-hidden />}
        {native ? 'Kept safe on this phone' : isProtected ? 'Protected on this device' : 'The browser may clear this if unused'}
      </p>
      {AutoBackupRows && <AutoBackupRows />}
      <LinkRow icon={<Download size={20} />} label="Save a backup" description={lastBackupLabel(lastBackupAt)} onClick={save} />
      <LinkRow
        icon={<Upload size={20} />}
        label="Restore from a backup"
        description="From a backup file or a transfer code."
        onClick={() => setRestoreOpen(true)}
      />
      {path !== 'none' && (
        <LinkRow
          icon={<Smartphone size={20} />}
          label={`Keep ${petName} safe`}
          description={path === 'ios' ? 'Add Mallow Days to your Home Screen.' : 'Install Mallow Days on this device.'}
          onClick={openInstall}
        />
      )}
      <RestoreFlow open={restoreOpen} onClose={() => setRestoreOpen(false)} />
    </>
  );
}

function RestoreFlow({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [text, setText] = useState('');
  const [fileError, setFileError] = useState<string | null>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const check = useBackupCheck(text);

  const reset = () => {
    setText('');
    setFileError(null);
  };
  // One modal at a time: the sheet steps aside for the confirmation.
  const review = (backup: Backup) => {
    onClose();
    reset();
    setPending(backup);
  };

  const pickFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      review(await readBackupFile(file));
    } catch (err) {
      sound.play('ui_error_gentle');
      setFileError(backupErrorMessage(err));
    }
  };

  const restore = () => {
    if (!pending) return;
    try {
      restoreBackup(pending);
    } catch (err) {
      setPending(null);
      sound.play('ui_error_gentle');
      toast({ title: 'Couldn’t restore', body: backupErrorMessage(err), icon: <UiArt name="rain-cloud" /> });
    }
  };

  // Keep the last backup on screen while the confirmation animates out.
  const lastPending = useRef<Backup | null>(null);
  if (pending) lastPending.current = pending;
  const shown = pending ?? lastPending.current;
  const summary = shown ? summarizeBackup(shown) : null;
  const inside = summary
    ? [summary.petName, summary.habits === null ? null : `${summary.habits} habit${summary.habits === 1 ? '' : 's'}`].filter(Boolean).join(' · ')
    : '';

  return (
    <>
      <Sheet
        open={open}
        onClose={() => {
          onClose();
          reset();
        }}
        title="Restore from a backup"
        footer={
          <Button block size="lg" disabled={check.status !== 'ok'} onClick={() => check.status === 'ok' && review(check.backup)}>
            Continue
          </Button>
        }
      >
        <p className="text-ink-soft">Bring back a garden from a backup file or a transfer code.</p>
        <Button
          block
          variant="secondary"
          className="mt-4"
          icon={<FileUp size={18} aria-hidden />}
          onClick={() => {
            setFileError(null);
            fileInput.current?.click();
          }}
        >
          Choose a backup file
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = ''; // picking the same file again still fires
            void pickFile(file);
          }}
        />
        {fileError && (
          <p role="alert" className="mt-2 text-sm font-semibold text-[#a4473a] dark:text-coral">
            {fileError}
          </p>
        )}
        <div className="my-4 flex items-center gap-3 text-xs font-extrabold tracking-wider text-ink-faint uppercase" aria-hidden>
          <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
        </div>
        <CodeField value={text} onChange={setText} check={check} hint="Paste a code that starts with TC1:" />
      </Sheet>

      <Dialog
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Restore this backup?"
        actions={
          <>
            <Button block onClick={restore} sfx="ui_tap_confirm">
              Restore backup
            </Button>
            <Button block variant="ghost" data-autofocus="" onClick={() => setPending(null)}>
              Cancel
            </Button>
          </>
        }
      >
        <p>
          This replaces everything on this device with the backup from{' '}
          <strong className="font-bold text-ink">{shown ? formatBackupDate(shown.exportedAt) : ''}</strong>.
        </p>
        {inside && <p className="mt-2 text-sm">Inside: {inside}</p>}
      </Dialog>
    </>
  );
}
