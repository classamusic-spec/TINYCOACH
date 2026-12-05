/**
 * "Keep Mallow on your Home Screen": the once-only install moment, also opened
 * from Settings → Your data. iPhone/iPad: copy the garden first (a Home Screen
 * app starts with empty storage), then Share → Add to Home Screen. Chromium:
 * our own Install button over the captured `beforeinstallprompt`.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { Check, Copy, HousePlus, Share } from 'lucide-react';
import { Button, LogoMark, Sheet, haptic, toast } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { createTransferCode } from './backup';
import { copyText, promptInstall, saveBackupFile, useInstallPath } from './platform';
import { useSafety, useSafetyUi } from './safetyStore';

export function InstallSheet() {
  const open = useSafetyUi((s) => s.installOpen);
  const close = useSafetyUi((s) => s.closeInstall);
  const path = useInstallPath();
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';

  const title =
    path === 'ios' ? `Keep ${petName} on your Home Screen` : path === 'prompt' ? 'Install Mallow Days' : `Keep ${petName} safe`;

  return (
    <Sheet
      open={open}
      onClose={close}
      title={title}
      footer={
        <Button variant="ghost" block onClick={close}>
          Maybe later
        </Button>
      }
    >
      {path === 'ios' ? (
        <IosSteps petName={petName} />
      ) : path === 'prompt' ? (
        <PromptBody petName={petName} onDone={close} />
      ) : (
        <BackupBody petName={petName} onDone={close} />
      )}
    </Sheet>
  );
}

function HomeIcon() {
  return (
    <div className="mx-auto mb-3 flex w-fit flex-col items-center gap-1" aria-hidden>
      <span className="grid size-16 place-items-center rounded-[1.1rem] bg-[linear-gradient(180deg,#fffdf6,#f1f8e4)] shadow-[0_10px_24px_-12px_rgba(36,75,58,0.55)] ring-1 ring-line dark:bg-[linear-gradient(180deg,#25392d,#1a2a21)]">
        <LogoMark size={48} />
      </span>
      <span className="text-xs font-bold text-ink-soft">Mallow Days</span>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full bg-lime font-display font-semibold text-forest"
        aria-hidden
      >
        {n}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <p className="font-semibold text-ink">{title}</p>
        {children && <div className="mt-1 text-sm text-ink-soft">{children}</div>}
      </div>
    </li>
  );
}

/** Mounted fresh each time the sheet opens. */
function IosSteps({ petName }: { petName: string }) {
  const [code, setCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);

  // Prepare the code while the sheet slides in, so the tap can copy straight away (Safari needs that).
  useEffect(() => {
    let live = true;
    createTransferCode().then(
      (c) => live && setCode(c),
      () => live && setCode(null),
    );
    return () => {
      live = false;
    };
  }, []);

  const copy = () => {
    if (!code) return;
    void copyText(code).then((ok) => {
      if (ok) {
        setCopied(true);
        haptic('success');
        sound.play('success_soft_chime');
      } else {
        setManual(true);
      }
    });
  };

  return (
    <div>
      <HomeIcon />
      <p className="text-center text-ink-soft">
        One tap from your Home Screen, and safe from browser clean-ups. It only takes a moment.
      </p>
      <ol className="mt-5 space-y-4">
        <Step n={1} title="Copy your garden">
          <p>The Home Screen app starts fresh, so take {petName} along.</p>
          <div className="mt-2.5" aria-live="polite">
            <Button
              size="md"
              variant={copied ? 'soft' : 'primary'}
              icon={copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
              onClick={copy}
              disabled={!code}
              sfx={copied ? false : 'ui_tap_confirm'}
            >
              {copied ? 'Copied!' : 'Copy my garden'}
            </Button>
          </div>
          {manual && code && (
            <label className="mt-3 block">
              <span className="mb-1 block font-semibold text-ink">Press and hold to copy this code</span>
              <textarea
                readOnly
                rows={3}
                value={code}
                onFocus={(e) => e.currentTarget.select()}
                className="block w-full resize-none rounded-2xl bg-surface-2 px-3 py-2 font-mono text-xs break-all text-ink ring-1 ring-line"
              />
            </label>
          )}
        </Step>
        <Step
          n={2}
          title={
            <>
              Tap <Share size={17} className="mb-1 inline text-dew" aria-hidden /> Share, then “Add to Home Screen”
            </>
          }
        >
          <p>Share is in Safari’s toolbar, or under the ••• button. You may need to scroll the list a little.</p>
        </Step>
        <Step n={3} title="Open Mallow Days from your Home Screen">
          <p>It will offer to bring {petName} over. Just tap Paste.</p>
        </Step>
      </ol>
    </div>
  );
}

function PromptBody({ petName, onDone }: { petName: string; onDone: () => void }) {
  const install = () => {
    onDone(); // our sheet steps aside for the browser's own install dialog (prompt() still runs inside this tap)
    void promptInstall().then((accepted) => {
      if (accepted) toast({ icon: <UiArt name="house" />, title: 'Mallow Days is settling in', body: `${petName} comes along automatically.` });
    });
  };
  return (
    <div>
      <HomeIcon />
      <p className="text-center text-ink-soft">
        Give {petName} a home on this device: Mallow Days opens in its own window, works offline, and your garden comes
        along by itself.
      </p>
      <Button block size="lg" className="mt-5" icon={<HousePlus size={20} aria-hidden />} onClick={install} sfx="ui_tap_confirm">
        Install Mallow Days
      </Button>
    </div>
  );
}

function BackupBody({ petName, onDone }: { petName: string; onDone: () => void }) {
  const save = () => {
    void saveBackupFile().then((payload) => {
      if (!payload) return;
      useSafety.getState().patch({ lastBackupAt: payload.exportedAt });
      onDone();
      toast({ title: 'Backup saved', body: 'Keep the file somewhere safe.', icon: <UiArt name="box" /> });
    });
  };
  return (
    <div>
      <p className="text-ink-soft">
        {petName}’s garden lives in this browser. Save a backup now and then, and you can always bring it back.
      </p>
      <Button block size="lg" className="mt-5" onClick={save}>
        Save a backup
      </Button>
    </div>
  );
}
