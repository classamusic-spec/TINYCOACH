/**
 * Browser capabilities for "Keep Mallow safe": standalone/iOS detection, the
 * Chromium install prompt, persistent storage, clipboard and file saving.
 * Every call is guarded: missing APIs degrade to a quieter path, never an error.
 */
import { create } from 'zustand';
import { backupFileName, buildExportPayload, downloadJson, type ExportPayload } from '@/features/settings/dataTools';
import { isNativeApp } from '@/native/platform';

/** Running as an installed app (Home Screen / desktop window), not in a browser tab. */
export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  } catch {
    /* ignore */
  }
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/** iPhone, iPod or iPad (iPadOS reports a Mac, but with touch). */
export function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// ---------- Chromium install prompt ----------

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

export const useInstallPrompt = create<{ event: BeforeInstallPromptEvent | null }>(() => ({ event: null }));

let listening = false;

/**
 * Keep Chromium's `beforeinstallprompt` for our own button instead of the
 * browser's banner. Call as early as possible: the event can fire before
 * React mounts.
 */
export function captureInstallPrompt(): void {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    useInstallPrompt.setState({ event: e as BeforeInstallPromptEvent });
  });
  window.addEventListener('appinstalled', () => useInstallPrompt.setState({ event: null }));
}

export type InstallPath = 'ios' | 'prompt' | 'none';

/** How this browser can give Mallow Days a home of its own, if at all. */
export function installPath(opts: { standalone: boolean; ios: boolean; hasPrompt: boolean }): InstallPath {
  if (opts.standalone) return 'none';
  if (opts.ios) return 'ios';
  return opts.hasPrompt ? 'prompt' : 'none';
}

export function useInstallPath(): InstallPath {
  const hasPrompt = useInstallPrompt((s) => s.event !== null);
  // native (b4): the iPhone/Android app is already installed: no Home Screen note, no install row
  return installPath({ standalone: isStandalone() || isNativeApp(), ios: isIOS(), hasPrompt });
}

/** Show Chromium's install dialog. Resolves true when the person said yes. */
export async function promptInstall(): Promise<boolean> {
  const event = useInstallPrompt.getState().event;
  if (!event) return false;
  useInstallPrompt.setState({ event: null }); // each event can prompt only once
  try {
    await event.prompt();
    return (await event.userChoice).outcome === 'accepted';
  } catch {
    return false;
  }
}

// ---------- persistent storage ----------

/** Ask the browser not to clear our data (once). Resolves to whether it's protected. */
export async function requestPersistence(): Promise<boolean> {
  try {
    const storage = navigator.storage;
    if (!storage?.persist) return false;
    if (await storage.persisted?.()) return true;
    return await storage.persist();
  } catch {
    return false;
  }
}

/** Current protection, or null when the browser can't say. */
export async function checkPersistence(): Promise<boolean | null> {
  try {
    const storage = navigator.storage;
    return storage?.persisted ? await storage.persisted() : null;
  } catch {
    return null;
  }
}

// ---------- clipboard ----------

function legacyCopy(text: string): boolean {
  const el = document.createElement('textarea');
  el.value = text;
  el.setAttribute('readonly', '');
  el.style.position = 'fixed';
  el.style.opacity = '0';
  document.body.appendChild(el);
  el.select();
  el.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  el.remove();
  return ok;
}

/**
 * Copy text. Call straight from the tap handler (Safari only allows
 * clipboard writes during the gesture), with the text already prepared.
 */
export function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => legacyCopy(text),
    );
  }
  return Promise.resolve(legacyCopy(text));
}

/** Read the clipboard if the browser lets us (it may ask first). Null when it won't. */
export async function pasteText(): Promise<string | null> {
  try {
    if (!navigator.clipboard?.readText) return null;
    return await navigator.clipboard.readText();
  } catch {
    return null;
  }
}

// ---------- backup file ----------

/**
 * Save a backup file. iPhone/iPad get the share sheet ("Save to Files"), which
 * also works inside a Home Screen app; everything else downloads the file.
 * Call from the tap handler. Resolves to the payload, or null if cancelled.
 */
export async function saveBackupFile(): Promise<ExportPayload | null> {
  const payload = buildExportPayload();
  const name = backupFileName(payload);
  const json = JSON.stringify(payload, null, 2);
  if (isIOS() && typeof File === 'function' && navigator.canShare) {
    const file = new File([json], name, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'Mallow Days backup' });
        return payload;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return null;
        // sharing refused for another reason: fall back to a plain download
      }
    }
  }
  downloadJson(name, json);
  return payload;
}
