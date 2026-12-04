/**
 * "Keep Mallow safe", app-wide and quiet:
 * - asks the browser once, after onboarding, to keep our data (persistent storage);
 * - after the first full Sunbeam or evolution, once, at a calm moment on Home,
 *   offers a home on the Home Screen (iOS steps) or an Install button (Chromium);
 * - in a fresh Home Screen app, offers to bring the garden over from the browser;
 * - says welcome home after a restore.
 * Never in Little Sprouts, never over a celebration, never a nag.
 */
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
// native (b4): the phone app's own overlay plugs in here (src/native/slots.ts, filled by src/native/nativeBoot.ts)
import { useNativeSlots } from '@/native/slots';
import { toast, useToasts } from '@/design-system';
import { UiArt } from '@/design-system/stickers/ui';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { InstallSheet } from './InstallSheet';
import { WelcomeBackCard } from './WelcomeBackCard';
import { INSTALL_CALM_MS, INSTALL_GRACE_MS, installMomentOwed, isCalmHome, welcomeOfferDue } from './logic';
import { useOpeningClear } from './openingClear';
import { captureInstallPrompt, isStandalone, requestPersistence, useInstallPath } from './platform';
import { formatBackupDate, readRestoredNote, RESTORED_FLAG } from './restore';
import { useSafety, useSafetyUi } from './safetyStore';
// moment batch: one celebration at a time
import { celebrationTurn } from '@/features/home/moments/sequence';

// Chromium can fire `beforeinstallprompt` before React mounts: listen from the first import.
captureInstallPrompt();

/** Wait this long after onboarding before asking for persistent storage (lets the welcome breathe). */
const PERSIST_DELAY_MS = 4000;

export function SafetyLayer() {
  const { pathname } = useLocation();
  const childMode = pathname.startsWith('/little-sprouts');
  const onboarded = useProfile((s) => s.onboarded);

  usePersistOnce(onboarded && !childMode);
  useInstallMoment(childMode);
  useWelcomeHomeToast(childMode);
  const offer = useWelcomeOffer(pathname, onboarded, childMode);
  const NativeLayer = useNativeSlots((s) => s.layer); // native (b4): the restore offer, inside the phone app only
  // The sheet lives above every screen: leaving the screen (Back, a redirect, Little Sprouts) closes it.
  useEffect(() => useSafetyUi.getState().closeInstall(), [pathname]);

  if (childMode) return null;
  return (
    <>
      <InstallSheet />
      <WelcomeBackCard open={offer.open} onClose={offer.hide} onStartFresh={offer.dismiss} />
      {NativeLayer && <NativeLayer />}
    </>
  );
}

function usePersistOnce(enabled: boolean) {
  const asked = useSafety((s) => s.persistAsked);
  useEffect(() => {
    if (!enabled || asked) return;
    const t = window.setTimeout(() => {
      void requestPersistence().then((persisted) => useSafety.getState().patch({ persistAsked: true, persisted }));
    }, PERSIST_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [enabled, asked]);
}

function useInstallMoment(childMode: boolean) {
  const eligibleAt = useSafety((s) => s.installEligibleAt);
  const shownAt = useSafety((s) => s.installShownAt);
  const path = useInstallPath();
  const lastTrigger = useRef(0);

  // The first full Sunbeam or evolution makes the moment due (remembered across reloads).
  useEffect(() => {
    const mark = () => {
      lastTrigger.current = Date.now();
      const s = useSafety.getState();
      if (!s.installEligibleAt && !s.installShownAt) s.patch({ installEligibleAt: new Date().toISOString() });
    };
    const offs = [gameEvents.on('sunbeam:full', mark), gameEvents.on('evolution:complete', mark)];
    return () => offs.forEach((off) => off());
  }, []);

  // Then wait for Home to be calm (postcard and evolution gone, no dialog or toast) for a few seconds.
  const owed = installMomentOwed({ eligibleAt, shownAt, path, childMode });
  useEffect(() => {
    if (!owed) return;
    let calmSince = 0;
    const id = window.setInterval(() => {
      const now = Date.now();
      const calm =
        now - lastTrigger.current >= INSTALL_GRACE_MS &&
        isCalmHome({
          pathname: window.location.pathname,
          visible: document.visibilityState === 'visible',
          cinematic: useStage.getState().cinematic !== null,
          evolutionQueued: useProgress.getState().pendingEvolution !== null,
          modalOpen: document.querySelector('[aria-modal="true"]') !== null,
          toasts: useToasts.getState().toasts.length,
        });
      if (!calm) {
        calmSince = 0;
        return;
      }
      calmSince ||= now;
      if (now - calmSince < INSTALL_CALM_MS) return;
      // moment batch: one celebration at a time — its turn in the order (features/home/moments/sequence.ts)
      if (!celebrationTurn('install')) return;
      window.clearInterval(id);
      useSafety.getState().patch({ installShownAt: new Date().toISOString() });
      useSafetyUi.getState().openInstall();
    }, 500);
    return () => window.clearInterval(id);
  }, [owed]);
}

function useWelcomeOffer(pathname: string, onboarded: boolean, childMode: boolean) {
  const dismissedAt = useSafety((s) => s.welcomeOfferDismissedAt);
  const [hidden, setHidden] = useState(false);
  // Read once: a device that had progress when the app opened isn't a fresh install.
  const [hasProgress] = useState(() => {
    try {
      return localStorage.getItem(useProgress.persist.getOptions().name ?? 'tc.progress.v1') !== null;
    } catch {
      return false;
    }
  });
  const due = welcomeOfferDue({ standalone: isStandalone(), pathname, onboarded, hasProgress, dismissedAt, childMode });
  // never over the opening: it waits for the splash and the camera's descent into the island (openingClear.ts)
  const clear = useOpeningClear(due && !hidden);
  return {
    open: due && !hidden && clear,
    hide: () => setHidden(true),
    dismiss: () => {
      setHidden(true);
      useSafety.getState().patch({ welcomeOfferDismissedAt: new Date().toISOString() });
    },
  };
}

/** After a restore reloads the app: a warm hello once the splash has lifted (adult app only). */
function useWelcomeHomeToast(childMode: boolean) {
  useEffect(() => {
    if (childMode) return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(RESTORED_FLAG);
    } catch {
      return;
    }
    if (!raw) return;
    const note = readRestoredNote(raw);
    const t = window.setTimeout(() => {
      try {
        sessionStorage.removeItem(RESTORED_FLAG);
      } catch {
        /* ignore */
      }
      toast({
        icon: <UiArt name="sprout" />,
        title: note?.petName ? `Welcome home, ${note.petName}!` : 'Welcome home!',
        body: note ? `Restored from your backup of ${formatBackupDate(note.at, false)}.` : 'Your garden is restored.',
        durationMs: 5200,
      });
    }, 2800);
    return () => window.clearTimeout(t);
  }, [childMode]);
}
