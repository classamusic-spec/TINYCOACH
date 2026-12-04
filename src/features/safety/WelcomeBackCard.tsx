/**
 * "Bring Mallow home": a fresh Home Screen app (iOS gives it empty storage)
 * offers, over onboarding, to take in the garden copied from the browser.
 * Paste → validate → restore → reload. "Start fresh" dismisses it for good.
 * It waits until the camera has landed on the island (D-167, openingClear.ts).
 */
import { useState } from 'react';
import { Button, Dialog } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { backupErrorMessage, summarizeBackup } from './backup';
import { CodeField, useBackupCheck } from './CodeField';
import { restoreBackup } from './restore';

export function WelcomeBackCard({
  open,
  onClose,
  onStartFresh,
}: {
  open: boolean;
  onClose: () => void;
  onStartFresh: () => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const check = useBackupCheck(text);
  const petName = check.status === 'ok' ? summarizeBackup(check.backup).petName : null;

  const bringHome = () => {
    if (check.status !== 'ok' || busy) return;
    setBusy(true);
    try {
      restoreBackup(check.backup);
    } catch (err) {
      setBusy(false);
      setError(backupErrorMessage(err));
      sound.play('ui_error_gentle');
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Already growing a garden?"
      actions={
        <>
          <Button block size="lg" disabled={check.status !== 'ok' || busy} onClick={bringHome} sfx="ui_tap_confirm">
            {petName ? `Bring ${petName} home` : 'Bring my garden home'}
          </Button>
          <Button block variant="ghost" onClick={onStartFresh}>
            Start fresh
          </Button>
        </>
      }
    >
      <p>Paste your transfer code and your companion comes right along.</p>
      <div className="mt-4">
        <CodeField
          value={text}
          onChange={(v) => {
            setText(v);
            setError(null);
          }}
          check={check}
          hint="Copied it in Safari? It’s still on your clipboard."
          autoFocusPaste
        />
      </div>
      {error && (
        <p role="alert" className="mt-1 text-sm font-semibold text-[#a4473a] dark:text-coral">
          {error}
        </p>
      )}
    </Dialog>
  );
}
