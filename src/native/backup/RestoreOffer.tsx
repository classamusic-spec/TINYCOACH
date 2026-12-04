/**
 * A new install that finds an automatic backup on this phone (it came back with the phone's own backup, e.g. a new
 * iPhone set up from iCloud) offers it over onboarding: "Bring Pip back?" with what's inside and from which day.
 * "Start fresh" never asks again on this phone (`tc.safety.v1` `welcomeOfferDismissedAt`, the web's welcome-back
 * record) and leaves the backup in Settings → Your data until newer days replace it.
 */
import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import { Button, Dialog } from '@/design-system';
import { backupErrorMessage, summarizeBackup, type Backup } from '@/features/safety/backup';
import { useOpeningClear } from '@/features/safety/openingClear';
import { restoreBackup } from '@/features/safety/restore';
import { useSafety } from '@/features/safety/safetyStore';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { newestRestorable } from './autoBackup';
import { backupDayLabel, restoreOfferDue, SNAPSHOT_KEEP, type SnapshotRef } from './autoBackupRules';

export function RestoreOffer() {
  const { pathname } = useLocation();
  const dismissedAt = useSafety((s) => s.welcomeOfferDismissedAt);
  // Read once: a phone that had a garden when the app opened isn't a new install.
  const [hasGarden] = useState(() => useProfile.getState().onboarded);
  const [found, setFound] = useState<{ ref: SnapshotRef; backup: Backup } | null>(null);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasGarden || dismissedAt) return;
    let live = true;
    void newestRestorable().then((f) => {
      if (live) setFound(f);
    });
    return () => {
      live = false;
    };
  }, [hasGarden, dismissedAt]);

  const due = restoreOfferDue({ pathname, hasGarden, dismissedAt, found: found !== null });
  // never over the opening: it waits for the splash and the camera's descent into the island (safety/openingClear.ts)
  const clear = useOpeningClear(due && !hidden);
  const summary = found ? summarizeBackup(found.backup) : null;
  const name = summary?.petName ?? null;
  const habits = summary?.habits ?? null;

  const bringBack = () => {
    if (!found || busy) return;
    setBusy(true);
    try {
      restoreBackup(found.backup);
    } catch (err) {
      setBusy(false);
      setError(backupErrorMessage(err));
      sound.play('ui_error_gentle');
    }
  };

  const startFresh = () => {
    setHidden(true);
    useSafety.getState().patch({ welcomeOfferDismissedAt: new Date().toISOString() });
  };

  return (
    <Dialog
      open={due && !hidden && clear}
      onClose={() => setHidden(true)}
      title={name ? `Bring ${name} back?` : 'Bring your garden back?'}
      actions={
        <>
          <Button block size="lg" onClick={bringBack} disabled={busy} sfx="ui_tap_confirm">
            {name ? `Bring ${name} back` : 'Bring my garden back'}
          </Button>
          <Button block variant="ghost" onClick={startFresh}>
            Start fresh
          </Button>
        </>
      }
    >
      <p>
        This phone has an automatic backup of {name ? `${name}’s` : 'your'} garden from{' '}
        <strong className="font-bold text-ink">{found ? backupDayLabel(found.ref.day) : ''}</strong>
        {habits !== null ? `, with ${habits} habit${habits === 1 ? '' : 's'}` : ''}.
      </p>
      <p className="mt-2 text-sm">
        Bringing it back puts everything as it was that day. If you start fresh, the backup stays in Settings → Your data
        until {SNAPSHOT_KEEP} newer days replace it.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-[#a4473a] dark:text-coral">
          {error}
        </p>
      )}
    </Dialog>
  );
}
