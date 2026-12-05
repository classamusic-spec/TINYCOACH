/**
 * The phone app's shell (b4/native): what changes inside the app and what stays exactly as it is on the web. The
 * platform check, no Home Screen note in the app, native haptics, the daily hello that schedules a notification
 * instead of a calendar file (Today's card and Settings), Settings → Reminders and Your data inside the app, the
 * restore offer on a new install, "Delete all data" reaching the app's own copies, and the saved `mailbox` switch.
 * b7: the "Island news" switch, and Delete all data reaching the iPhone widget's data.
 */
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { haptic, setNativeHaptics } from '@/design-system/haptics';
import { CalendarReminder } from '@/features/settings/CalendarReminder';
import { ReminderNudge } from '@/features/home/ReminderNudge';
import { BackupRows } from '@/features/safety/BackupSettings';
import { useInstallPath } from '@/features/safety/platform';
import { useSafety } from '@/features/safety/safetyStore';
import SettingsScreen from '@/features/settings/SettingsScreen';
import { todayKey } from '@/game/services/progression';
import { useStage } from '@/game/scene/stageStore';
import { isNativeApp } from '@/native/platform';
import { nativePlatform } from '@/native/nativePlatform';
import { useNativeSlots } from '@/native/slots';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { __resetSafeStorage } from '@/stores/safeStorage';
import { normalizeSettings, useSettings } from '@/stores/settingsStore';

const fake = vi.hoisted(() => ({
  perm: 'granted',
  grant: true,
  pending: new Map<number, { id: number; title: string; body: string; schedule?: { at: Date }; extra?: unknown; foreground?: boolean }>(),
  disk: new Map<string, string>(),
  haptics: [] as string[],
  restored: [] as unknown[],
  widgetErased: 0,
}));

vi.mock('@capacitor/local-notifications', () => ({
  LocalNotifications: {
    checkPermissions: vi.fn(async () => ({ display: fake.perm })),
    requestPermissions: vi.fn(async () => {
      fake.perm = fake.grant ? 'granted' : 'denied';
      return { display: fake.perm };
    }),
    getPending: vi.fn(async () => ({ notifications: [...fake.pending.values()] })),
    schedule: vi.fn(async ({ notifications }: { notifications: { id: number; title: string; body: string }[] }) => {
      for (const n of notifications) fake.pending.set(n.id, n);
      return { notifications };
    }),
    cancel: vi.fn(async ({ notifications }: { notifications: { id: number }[] }) => notifications.forEach((n) => fake.pending.delete(n.id))),
    addListener: vi.fn(async () => ({ remove: async () => undefined })),
    createChannel: vi.fn(async () => undefined),
  },
}));
vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA', Library: 'LIBRARY', LibraryNoCloud: 'LIBRARY_NO_CLOUD', Documents: 'DOCUMENTS', Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: {
    readFile: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      const v = fake.disk.get(`${directory}/${path}`);
      if (v === undefined) throw new Error('File does not exist.');
      return { data: v };
    }),
    writeFile: vi.fn(async ({ directory, path, data }: { directory: string; path: string; data: string }) => void fake.disk.set(`${directory}/${path}`, data)),
    readdir: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      const prefix = `${directory}/${path}/`;
      const files = [...fake.disk.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ name: k.slice(prefix.length), type: 'file' }));
      if (!files.length) throw new Error('Directory does not exist.');
      return { files };
    }),
    deleteFile: vi.fn(async ({ directory, path }: { directory: string; path: string }) => void fake.disk.delete(`${directory}/${path}`)),
    rmdir: vi.fn(async ({ directory, path }: { directory: string; path: string }) => {
      for (const k of [...fake.disk.keys()]) if (k.startsWith(`${directory}/${path}/`)) fake.disk.delete(k);
    }),
  },
}));
// b7: the app's own plugin (the iPhone widget's data, the share sheet) and the app's lifecycle events.
vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(async () => ({ remove: async () => undefined })), minimizeApp: vi.fn(async () => undefined) } }));
vi.mock('@/native/tinyCoachPlugin', () => ({
  TinyCoachNative: {
    writeSnapshot: vi.fn(async () => ({ written: true })),
    readSnapshot: vi.fn(async () => ({ json: null })),
    readPending: vi.fn(async () => ({ checks: [] })),
    clearPending: vi.fn(async () => undefined),
    eraseWidget: vi.fn(async () => {
      fake.widgetErased += 1;
    }),
    shareFile: vi.fn(async () => ({ result: 'shared' })),
  },
}));
vi.mock('@capacitor/haptics', () => ({
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM', Heavy: 'HEAVY' },
  NotificationType: { Success: 'SUCCESS' },
  Haptics: {
    impact: vi.fn(async ({ style }: { style: string }) => void fake.haptics.push(`impact:${style}`)),
    notification: vi.fn(async ({ type }: { type: string }) => void fake.haptics.push(`notification:${type}`)),
  },
}));
// A restore reloads the page (jsdom can't): record what would have been restored instead.
vi.mock('@/features/safety/restore', async (orig) => ({
  ...(await orig<typeof import('@/features/safety/restore')>()),
  restoreBackup: (b: unknown) => void fake.restored.push(b),
}));

// "Delete all data" seals storage before its reload: the real methods come back after each test.
const { setItem: realSetItem, removeItem: realRemoveItem } = Storage.prototype;

const native = (platform: 'ios' | 'android' = 'ios') =>
  ((globalThis as Record<string, unknown>).Capacitor = { isNativePlatform: () => true, getPlatform: () => platform });

async function fillSlots() {
  const [{ default: NativeHello }, { default: NativeReminderSettings }, { default: AutoBackupRows }, { default: NativeLayer }, { eraseNativeCopies }] = await Promise.all([
    import('@/native/settings/NativeHello'),
    import('@/native/settings/NativeReminderSettings'),
    import('@/native/backup/AutoBackupRows'),
    import('@/native/NativeLayer'),
    import('@/native/erase'),
  ]);
  useNativeSlots.setState({
    hello: NativeHello,
    reminders: NativeReminderSettings,
    backups: AutoBackupRows,
    layer: NativeLayer,
    erase: eraseNativeCopies,
    copy: { nudgeFrom: 'on this phone', nudgeDialog: 'Pick a time. This phone shows one hello a day at that time, with no guilt. You can stop it in Settings.' },
  });
}

beforeEach(() => {
  fake.perm = 'granted';
  fake.grant = true;
  fake.pending.clear();
  fake.disk.clear();
  fake.haptics = [];
  fake.restored = [];
  fake.widgetErased = 0;
  localStorage.clear();
  __resetSafeStorage();
  useSettings.getState().reset();
  useSettings.getState().set({ timeZone: 'UTC' });
  useProfile.setState({ onboarded: true, tutorialDone: true, petName: 'Pip' });
  useHabits.setState({ habits: [], completions: {}, restDays: [] });
  useNativeSlots.setState({ hello: undefined, reminders: undefined, backups: undefined, layer: undefined, erase: undefined, copy: undefined });
});

afterEach(() => {
  cleanup();
  Storage.prototype.setItem = realSetItem;
  Storage.prototype.removeItem = realRemoveItem;
  setNativeHaptics(null);
  delete (globalThis as Record<string, unknown>).Capacitor;
});

describe('web or phone app', () => {
  it('the web build is a browser (no bridge); the app knows its platform', () => {
    expect(isNativeApp()).toBe(false);
    expect(nativePlatform()).toBeNull();
    native('android');
    expect(isNativeApp()).toBe(true);
    expect(nativePlatform()).toBe('android');
  });

  it('no "Keep Mallow on your Home Screen" inside the app, even on an iPhone', () => {
    const ua = vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)');
    expect(renderHook(() => useInstallPath()).result.current).toBe('ios');
    native();
    expect(renderHook(() => useInstallPath()).result.current).toBe('none');
    ua.mockRestore();
  });
});

describe('haptics inside the app', () => {
  it('play through Capacitor Haptics, respect Settings → Haptics, and stay small in Calm mode', async () => {
    const { installNativeHaptics, playNativeHaptic } = await import('@/native/haptics');
    const stop = installNativeHaptics();
    haptic('success');
    expect(fake.haptics).toEqual(['notification:SUCCESS']);
    useSettings.getState().set({ haptics: false });
    haptic('medium');
    expect(fake.haptics).toHaveLength(1);
    useSettings.getState().set({ haptics: true });
    useSettings.getState().setCalm({ lowStim: true });
    playNativeHaptic('celebrate');
    expect(fake.haptics.slice(1)).toEqual(['impact:LIGHT']);
    stop();
  });
});

describe('the daily hello: a notification inside the app, the calendar on the web', () => {
  it('the web keeps the calendar files', () => {
    render(<CalendarReminder />);
    expect(screen.getByRole('link', { name: /Add to my calendar/ })).toBeInTheDocument();
  });

  it('inside the app: pick a time, allow, and the phone says hello every day (offers stop asking)', async () => {
    native();
    await fillSlots();
    render(<CalendarReminder />);
    expect(screen.queryByRole('link', { name: /Add to my calendar/ })).toBeNull();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: '08:30' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send me a hello at this time' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Pip will say hello every day at 8:30/));
    expect(useSettings.getState().notifications).toMatchObject({ enabled: true, dailyCheckin: true, reminderTime: '08:30', calendarReminderAt: '08:30' });
  });

  it('when the phone says no, it says so plainly and nothing is turned on', async () => {
    native();
    await fillSlots();
    fake.perm = 'prompt';
    fake.grant = false;
    render(<CalendarReminder />);
    fireEvent.click(screen.getByRole('button', { name: 'Send me a hello at this time' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/notifications turned off for Mallow Days/));
    expect(useSettings.getState().notifications.enabled).toBe(false);
  });

  it('Today’s card says where the hello comes from', async () => {
    const today = todayKey();
    useProgress.setState({ showedUpDays: [today], sunbeam: { [today]: { keys: [`habit:h1:${today}`], claimed: false, goal: 3 } } });
    render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge').textContent).toMatch(/can say hi from your calendar/);
    cleanup();
    native();
    await fillSlots();
    render(<ReminderNudge />);
    expect(screen.getByTestId('reminder-nudge').textContent).toMatch(/Want a hello tomorrow\? Pip can say hi on this phone\./);
  });
});

describe('Settings inside the app', () => {
  const settings = () => render(createElement(MemoryRouter, null, createElement(SettingsScreen)));

  it('the web keeps its calendar Reminders section', () => {
    settings();
    const card = screen.getByRole('region', { name: 'Reminders' });
    expect(within(card).getByRole('link', { name: /Add to my calendar/ })).toBeInTheDocument();
    expect(screen.queryByTestId('native-reminders')).toBeNull();
  });

  it('Reminders: one switch asks the phone, then each kind, quiet hours, 1 or 2 a day, what’s coming, a test hello', async () => {
    native();
    await fillSlots();
    useHabits.setState({ habits: [{ id: 'h1', title: 'Stretch', emoji: '🌱', category: 'other', size: 'tiny', timeOfDay: 'morning', schedule: { kind: 'daily' }, steps: [], archived: false, createdAt: '2026-11-01T00:00:00Z', order: 0, reminder: '18:00' }] });
    fake.perm = 'prompt';
    settings();
    const card = screen.getByTestId('native-reminders');
    expect(within(card).queryByRole('link', { name: /Add to my calendar/ })).toBeNull();
    fireEvent.click(within(card).getByRole('switch', { name: /^Send hellos/ }));
    await waitFor(() => expect(useSettings.getState().notifications.enabled).toBe(true));
    expect(within(card).getByRole('switch', { name: /^Habit hellos/ })).toHaveAttribute('aria-checked', 'true');
    expect(within(card).getByText(/1 habit has a time/)).toBeInTheDocument();
    fireEvent.click(within(card).getByRole('switch', { name: /^Mailbox/ }));
    expect(useSettings.getState().notifications.mailbox).toBe(false);
    expect(within(card).getByRole('switch', { name: /^Island news/ })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(within(card).getByRole('switch', { name: /^Island news/ }));
    expect(useSettings.getState().notifications.island).toBe(false);
    fireEvent.click(within(card).getByRole('radio', { name: '1' }));
    expect(useSettings.getState().notifications.maxPerDay).toBe(1);
    const { rescheduleNow } = await import('@/native/reminders/scheduler');
    await act(() => rescheduleNow());
    await waitFor(() => expect(within(card).getByTestId('coming-up').textContent).toMatch(/Stretch/));
    fireEvent.click(within(card).getByRole('button', { name: 'Send a test hello' }));
    await waitFor(() => expect(fake.pending.get(1_999_999)).toMatchObject({ foreground: true }));
  });

  it('Your data: kept safe on this phone, and the automatic backups', async () => {
    native();
    await fillSlots();
    render(createElement(MemoryRouter, null, createElement(BackupRows)));
    expect(screen.getByText('Kept safe on this phone')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: /Automatic backup/ }).textContent).toMatch(/Last automatic backup: not yet/));
    cleanup();
    delete (globalThis as Record<string, unknown>).Capacitor;
    useNativeSlots.setState({ backups: undefined });
    render(createElement(MemoryRouter, null, createElement(BackupRows)));
    expect(screen.queryByText('Kept safe on this phone')).toBeNull();
    expect(screen.queryByRole('button', { name: /Automatic backup/ })).toBeNull();
  });

  it('Delete all data also removes the app’s own copies and pending hellos (and says so)', async () => {
    native();
    await fillSlots();
    fake.disk.set('DATA/backups/tiny-coach-auto-2026-12-02.json', '{}');
    fake.disk.set('LIBRARY_NO_CLOUD/mirror/stores-a.json', '{}');
    fake.pending.set(1_000_123, { id: 1_000_123, title: 'Stretch', body: 'x' });
    const assign = vi.fn();
    const loc = vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign } as unknown as Location);
    settings();
    fireEvent.click(screen.getByRole('button', { name: /Delete all data/ }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete everything?' });
    expect(dialog.textContent).toMatch(/the automatic backups/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete all data' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/welcome'));
    expect([...fake.disk.keys()]).toEqual([]);
    expect(fake.pending.size).toBe(0);
    expect(fake.widgetErased).toBe(1); // b7: the widget's snapshot and its waiting check-ins
    loc.mockRestore();
  });
});

describe('a new install that finds an automatic backup', () => {
  const backupFile = (name: string) =>
    JSON.stringify({
      app: 'tiny-coach',
      kind: 'full-local-export',
      exportedAt: '2026-12-01T20:00:00.000Z',
      version: '0.1.0',
      note: '',
      data: {
        'tc.profile.v1': { state: { onboarded: true, petName: name }, version: 2 },
        'tc.progress.v1': { state: { xp: 40, deckSeed: 'old' }, version: 3 },
        'tc.habits.v1': { state: { habits: [{ id: 'h1', title: 'Stretch', archived: false }], completions: {} }, version: 1 },
      },
    });

  it('offers it over onboarding; "Start fresh" never asks again; "Bring … back" restores it', async () => {
    native();
    await fillSlots();
    useProfile.setState({ onboarded: false });
    useSafety.setState({ welcomeOfferDismissedAt: null });
    // (the opening is over: the splash has lifted and the camera has landed; openingClear.ts)
    useStage.setState({ splashUp: false, opening: false });
    fake.disk.set('DATA/backups/tiny-coach-auto-2026-12-01.json', backupFile('Bramble'));
    const { default: NativeLayer } = await import('@/native/NativeLayer');
    const view = render(createElement(MemoryRouter, { initialEntries: ['/welcome'] }, createElement(NativeLayer)));
    const dialog = await screen.findByRole('alertdialog', { name: 'Bring Bramble back?' }, { timeout: 8000 });
    expect(dialog.textContent).toMatch(/automatic backup of Bramble’s garden from Tuesday, Dec 1, with 1 habit/);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Bring Bramble back' }));
    expect(fake.restored).toHaveLength(1);
    view.unmount();
    render(createElement(MemoryRouter, { initialEntries: ['/welcome'] }, createElement(NativeLayer)));
    fireEvent.click(within(await screen.findByRole('alertdialog', {}, { timeout: 8000 })).getByRole('button', { name: 'Start fresh' }));
    expect(useSafety.getState().welcomeOfferDismissedAt).not.toBeNull();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
  });

  it('never for a phone that already has a garden', async () => {
    native();
    await fillSlots();
    useSafety.setState({ welcomeOfferDismissedAt: null });
    fake.disk.set('DATA/backups/tiny-coach-auto-2026-12-01.json', backupFile('Bramble'));
    const { default: NativeLayer } = await import('@/native/NativeLayer');
    render(createElement(MemoryRouter, { initialEntries: ['/welcome'] }, createElement(NativeLayer)));
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});

describe('saved settings: the Mailbox switch', () => {
  it('a save from before (no mailbox) loads unchanged and counts as on; a saved choice stays', () => {
    const before = normalizeSettings({ notifications: { enabled: true, habitReminders: true, dailyCheckin: true, focusReminders: false, quietStart: '21:30', quietEnd: '08:00', maxPerDay: 3 } });
    expect('mailbox' in before.notifications).toBe(false);
    expect(normalizeSettings({ notifications: { ...before.notifications, mailbox: false } }).notifications.mailbox).toBe(false);
    expect(normalizeSettings({ notifications: { ...before.notifications, mailbox: 'yes' } }).notifications.mailbox).toBeUndefined();
  });

  it('b7: the Island news switch, the same way (absent = on; only a real choice is kept)', () => {
    const before = normalizeSettings({ notifications: { enabled: true, habitReminders: true, dailyCheckin: true, focusReminders: false, quietStart: '21:30', quietEnd: '08:00', maxPerDay: 2, mailbox: false } });
    expect('island' in before.notifications).toBe(false);
    expect(before.notifications.mailbox).toBe(false);
    expect(normalizeSettings({ notifications: { ...before.notifications, island: false } }).notifications.island).toBe(false);
    expect(normalizeSettings({ notifications: { ...before.notifications, island: 1 } }).notifications.island).toBeUndefined();
  });
});

describe('the status bar stays readable', () => {
  it('on the island the sky decides (dusk, night, the dark-sky places); on other screens the theme does', async () => {
    const { lightStatusText, skyIsDark } = await import('@/native/systemBars');
    const at = (onIsland: boolean, hour: number, place = 'env-meadow', theme: 'light' | 'dark' = 'light') => lightStatusText({ onIsland, hour, place, theme });
    expect(at(true, 12, 'env-meadow', 'dark')).toBe(false); // a day sky, even in the dark theme
    expect(at(true, 23.5)).toBe(true); // night
    expect(at(true, 18)).toBe(true); // dusk
    expect(at(true, 7)).toBe(false); // dawn
    expect(at(true, 12, 'env-moonlight')).toBe(true);
    expect(at(true, 12, 'env-starbloom')).toBe(true);
    expect(at(false, 23.5)).toBe(false); // a page in the light theme
    expect(at(false, 12, 'env-meadow', 'dark')).toBe(true);
    expect([skyIsDark(16.99, 'env-meadow'), skyIsDark(17, 'env-meadow'), skyIsDark(4.99, 'env-meadow'), skyIsDark(5, 'env-meadow')]).toEqual([false, true, true, false]);
  });
});
