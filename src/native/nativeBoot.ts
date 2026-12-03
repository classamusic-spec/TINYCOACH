/**
 * The phone app's own parts, started once from main.tsx behind `isNativeApp()` with a dynamic import: the web build
 * never downloads this chunk or anything it imports (@capacitor/*).
 *
 * Order matters: storage first (it may put the native copy back and reload before anything else happens), then
 * haptics, the status bar, reminders, automatic backups, the app's background/foreground events, Android's back
 * button and the QA hooks.
 */
import { App } from '@capacitor/app';
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { modalLayerOpen } from '@/design-system';
import { BACKUP_DIRECTORY, BACKUP_FOLDER, listNames, MIRROR_FOLDER, mirrorDirectory } from './files';
import { installNativeHaptics } from './haptics';
import { nativePlatform } from './nativePlatform';
import { useNativeSlots } from './slots';
import NativeLayer from './NativeLayer';
import NativeHello from './settings/NativeHello';
import NativeReminderSettings from './settings/NativeReminderSettings';
import AutoBackupRows from './backup/AutoBackupRows';
import { eraseNativeCopies } from './erase';
import { backUpNow, refreshAutoBackups, useAutoBackups } from './backup/autoBackup';
import { currentPlan, installReminders, readPermission, rescheduleNow, sendTestHello, useNativeReminders } from './reminders/scheduler';
import { flushMirror, mirrorStatus, reconcileStorage, startMirror } from './storage/mirror';

let started = false;

/** The status bar's text follows the app's theme (dark text on the light theme, light text on the dark one). */
function installSystemBars(): () => void {
  const root = document.documentElement;
  const apply = () =>
    void SystemBars.setStyle({ style: root.dataset.theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined);
  apply();
  const watcher = new MutationObserver(apply);
  watcher.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => watcher.disconnect();
}

/** Background: copy the stores and refresh today's backup. Foreground: the day, the permission and the plan may have changed. */
function installLifecycle(): void {
  const toBackground = () => void flushMirror().then(() => backUpNow());
  void App.addListener('pause', toBackground);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') toBackground();
  });
  void App.addListener('resume', () => {
    void rescheduleNow();
    void backUpNow();
  });
}

/** Android's back button: closes the open dialog or sheet first, then goes back, and on Home leaves the app. */
function installBackButton(): void {
  void App.addListener('backButton', ({ canGoBack }) => {
    if (modalLayerOpen()) {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    if (canGoBack && window.location.pathname !== '/') {
      window.history.back();
      return;
    }
    void App.minimizeApp().catch(() => undefined);
  });
}

/**
 * QA hooks (like the 3D's `__THREE_GAME_TEST_HOOKS__`): what the phone has pending, the plan, the storage copy and
 * the backups. Local only; nothing is sent anywhere.
 */
function exposeQaHooks(): void {
  (window as unknown as Record<string, unknown>).__TC_NATIVE__ = {
    platform: nativePlatform(),
    mirror: mirrorStatus,
    plan: () => currentPlan(),
    permission: () => readPermission(),
    pending: async () => (await LocalNotifications.getPending()).notifications,
    coming: () => useNativeReminders.getState().coming,
    reschedule: () => rescheduleNow(),
    testHello: (seconds?: number) => sendTestHello(seconds),
    backups: () => useAutoBackups.getState().files,
    backUpNow: () => backUpNow(),
    files: async () => ({
      mirror: await listNames(mirrorDirectory(), MIRROR_FOLDER),
      backups: await listNames(BACKUP_DIRECTORY, BACKUP_FOLDER),
    }),
  };
}

export async function bootNative(): Promise<void> {
  if (started) return;
  started = true;
  document.documentElement.dataset.native = nativePlatform() ?? 'native';
  // The screens the web loads first show these only inside the app (src/native/slots.ts).
  useNativeSlots.setState({
    layer: NativeLayer,
    hello: NativeHello,
    reminders: NativeReminderSettings,
    backups: AutoBackupRows,
    erase: eraseNativeCopies,
    copy: {
      nudgeFrom: 'on this phone',
      nudgeDialog: 'Pick a time. This phone shows one hello a day at that time, with no guilt. You can stop it in Settings.',
    },
  });
  let decision: Awaited<ReturnType<typeof reconcileStorage>>;
  try {
    decision = await reconcileStorage();
  } catch {
    decision = 'hold';
  }
  if (decision === 'restore') return; // the page is reloading with the native copy put back
  startMirror();
  installNativeHaptics();
  installSystemBars();
  installReminders();
  installLifecycle();
  if (nativePlatform() === 'android') installBackButton();
  exposeQaHooks();
  void refreshAutoBackups().then(() => backUpNow());
}
