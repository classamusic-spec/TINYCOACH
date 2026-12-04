/**
 * The phone app's own parts, started once from main.tsx behind `isNativeApp()` with a dynamic import: the web build
 * never downloads this chunk or anything it imports (@capacitor/*).
 *
 * Order matters: storage first (it may put the native copy back and reload before anything else happens), then
 * haptics, the status bar, reminders, automatic backups, the app's background/foreground events, Android's back
 * button, the iPhone's widget and share sheet (b7: the app's own plugin, src/native/tinyCoachPlugin.ts) and the QA
 * hooks.
 */
import { App } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SplashScreen } from '@capacitor/splash-screen';
import { modalLayerOpen } from '@/design-system';
import { useProfile } from '@/stores/profileStore';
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
import { installSystemBars } from './systemBars';
import { setNativeShare } from './shareImage';
import { shareWithSheet } from './nativeShare';
import { TinyCoachNative } from './tinyCoachPlugin';
import { applyWidgetChecks, currentSnapshot, installWidget, writeSnapshotNow } from './widget/widgetSync';

let started = false;

/** How often today's backup is refreshed while the app is open (a no-op when nothing changed). */
const BACKUP_EVERY_MS = 5 * 60_000;

/**
 * Background: copy the stores and refresh today's backup. Foreground: the day, the permission and the plan may have
 * changed. A new garden gets its first backup a moment after onboarding (not only once the app is left), and today's
 * backup stays fresh while the app is open.
 */
function installLifecycle(): void {
  let onboarded = useProfile.getState().onboarded;
  useProfile.subscribe((s) => {
    if (s.onboarded && !onboarded) setTimeout(() => void backUpNow(), 3000);
    onboarded = s.onboarded;
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') void backUpNow();
  }, BACKUP_EVERY_MS);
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
    // b7: the iPhone widget. `snapshot` is what the app would write now, `stored` what the widget reads, `apply` takes
    // the widget's waiting check-ins.
    widget: {
      snapshot: () => currentSnapshot(),
      stored: async () => {
        const { json } = await TinyCoachNative.readSnapshot();
        return json ? (JSON.parse(json) as unknown) : null;
      },
      pending: async () => (await TinyCoachNative.readPending()).checks,
      write: () => writeSnapshotNow({ force: true }),
      apply: () => applyWidgetChecks(),
    },
  };
}

export async function bootNative(): Promise<void> {
  if (started) return;
  started = true;
  document.documentElement.dataset.native = nativePlatform() ?? 'native';
  // The page has painted its boot sky by now: the launch screen fades straight into it (capacitor.config.ts keeps it
  // up until this, or 3 s at most).
  void SplashScreen.hide({ fadeOutDuration: 250 }).catch(() => undefined);
  // The screens the web loads first show these only inside the app (src/native/slots.ts).
  useNativeSlots.setState({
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
  // Only now: the restore offer must never look for a backup while the storage copy is being put back.
  useNativeSlots.setState({ layer: NativeLayer });
  startMirror();
  installNativeHaptics();
  installSystemBars();
  installReminders();
  installLifecycle();
  if (nativePlatform() === 'android') installBackButton();
  if (nativePlatform() === 'ios') {
    // b7: the home-screen and lock-screen widget, and the system share sheet for postcards (shareImage's native path).
    installWidget();
    setNativeShare(shareWithSheet);
  }
  exposeQaHooks();
  void refreshAutoBackups().then(() => backUpNow());
}
