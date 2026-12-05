/**
 * Settings → Your data inside the phone app: "Automatic backup · Last automatic backup: today", and a sheet listing
 * the backups on this phone, each restorable (same checks and confirmation as a backup file). Mounted by
 * features/safety/BackupSettings.tsx natively.
 */
import { useEffect, useRef, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { Button, Dialog, Sheet, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { LinkRow } from '@/features/settings/chrome';
import { backupErrorMessage, summarizeBackup, type Backup } from '@/features/safety/backup';
import { restoreBackup } from '@/features/safety/restore';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { nativePlatform } from '../nativePlatform';
import { readAutoBackup, refreshAutoBackups, useAutoBackups } from './autoBackup';
import { backupDayLabel, lastAutoBackupLabel, type SnapshotRef } from './autoBackupRules';

function inside(backup: Backup): string {
  const s = summarizeBackup(backup);
  return [s.petName, s.habits === null ? null : `${s.habits} habit${s.habits === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
}

export default function AutoBackupRows() {
  const files = useAutoBackups((s) => s.files);
  const ready = useAutoBackups((s) => s.ready);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<{ ref: SnapshotRef; backup: Backup } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const last = useRef<{ ref: SnapshotRef; backup: Backup } | null>(null);
  if (pending) last.current = pending;
  const shown = pending ?? last.current;
  const where = nativePlatform() === 'android' ? 'Android’s own backup (Google)' : 'iCloud Backup';

  useEffect(() => {
    void refreshAutoBackups();
  }, []);

  const review = async (ref: SnapshotRef) => {
    setError(null);
    try {
      const backup = await readAutoBackup(ref.name);
      setOpen(false);
      setPending({ ref, backup });
    } catch (err) {
      sound.play('ui_error_gentle');
      setError(backupErrorMessage(err));
    }
  };

  const restore = () => {
    if (!pending) return;
    try {
      restoreBackup(pending.backup);
    } catch (err) {
      setPending(null);
      sound.play('ui_error_gentle');
      toast({ title: 'Couldn’t restore', body: backupErrorMessage(err), icon: <UiArt name="rain-cloud" /> });
    }
  };

  return (
    <>
      <LinkRow
        icon={<CloudUpload size={20} />}
        label="Automatic backup"
        description={ready ? lastAutoBackupLabel(files[0]?.day ?? null, todayKey()) : 'Last automatic backup: checking…'}
        onClick={() => setOpen(true)}
      />
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Automatic backups"
        footer={
          // (the sheet's own X is "Close": one name per button)
          <Button variant="ghost" block onClick={() => setOpen(false)}>
            Done
          </Button>
        }
      >
        <p className="text-ink-soft">
          Every day, Mallow Days saves a copy of your garden on this phone. The phone keeps it in {where} along with your other
          apps, if that is turned on. Nothing is sent anywhere by Mallow Days itself.
        </p>
        <p className="mt-2 text-sm text-ink-soft">The three newest days are kept.</p>
        {files.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-surface-2 p-3 text-sm font-semibold text-ink">No automatic backup yet. The first one is made today.</p>
        ) : (
          <ul className="mt-4 space-y-2" data-testid="auto-backups">
            {files.map((f) => (
              <li key={f.name} className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3">
                <span className="font-semibold text-ink">{backupDayLabel(f.day)}</span>
                <Button size="sm" variant="secondary" onClick={() => void review(f)}>
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-[#a4473a] dark:text-coral">
            {error}
          </p>
        )}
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
          This replaces everything on this phone with the automatic backup from{' '}
          <strong className="font-bold text-ink">{shown ? backupDayLabel(shown.ref.day) : ''}</strong>.
        </p>
        {shown && inside(shown.backup) && <p className="mt-2 text-sm">Inside: {inside(shown.backup)}</p>}
      </Dialog>
    </>
  );
}
