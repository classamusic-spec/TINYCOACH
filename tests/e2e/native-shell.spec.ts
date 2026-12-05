/**
 * The phone app (b4/native) in a browser: the web build stays exactly as it was (no native code requested, the
 * calendar reminders unchanged), and with an emulated iPhone (Capacitor's custom platform: the real src/native code
 * runs on the plugins' web versions, files in IndexedDB) the app sends real hellos from Settings, puts its stores back
 * after the WebView loses them, offers an automatic backup to a new install, and erases its own copies.
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { skipSplash } from './helpers';

type NativeHooks = {
  mirror: () => { decision: string | null; status: string; gen: number; keys: number };
  pending: () => Promise<{ id: number; title: string; body: string }[]>;
  backups: () => { name: string; day: string }[];
  backUpNow: () => Promise<boolean>;
  files: () => Promise<{ mirror: string[]; backups: string[] }>;
};
const hooks = (page: Page) => page.evaluate(() => Boolean((window as unknown as { __TC_NATIVE__?: unknown }).__TC_NATIVE__));

/**
 * Before any page script: the native bridge's global, as the iPhone app injects it, on Capacitor's custom platform.
 * The phone's answer to "Allow notifications?" is emulated too (headless Chromium always answers "denied").
 */
async function asIPhoneApp(context: BrowserContext, { allow = true }: { allow?: boolean } = {}) {
  await context.addInitScript((answer) => {
    const w = window as unknown as Record<string, unknown>;
    w.CapacitorCustomPlatform = { name: 'ios' };
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    let permission = 'default';
    class PhoneNotification {
      title: string;
      body?: string;
      tag?: string;
      constructor(title: string, opts?: { body?: string; tag?: string }) {
        this.title = title;
        this.body = opts?.body;
        this.tag = opts?.tag;
      }
      close() {}
      static get permission() {
        return permission;
      }
      static async requestPermission() {
        permission = answer;
        return permission;
      }
    }
    w.Notification = PhoneNotification;
  }, allow ? 'granted' : 'denied');
}

/** A demo garden named Pip, past onboarding and the tour. */
async function seedGarden(page: Page) {
  await page.goto('/welcome');
  await page.waitForFunction(() => (window as unknown as { __TC_DEV__?: unknown }).__TC_DEV__);
  await page.evaluate(() => {
    (window as unknown as { __TC_DEV__: { seedDemo: () => void } }).__TC_DEV__.seedDemo();
    const p = JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{"state":{},"version":2}');
    Object.assign(p.state, { onboarded: true, tutorialDone: true, petName: 'Pip' });
    localStorage.setItem('tc.profile.v1', JSON.stringify(p));
    localStorage.setItem('tc.disclosure.v1', '{"state":{"all":true},"version":1}');
  });
}

/** The saved companion name (null while the page is between loads: the app may reload itself). */
const petName = (page: Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{"state":{}}').state.petName ?? null).catch(() => null);

test.beforeEach(async ({ page }) => {
  await skipSplash(page);
});

test('the web build is untouched: no native code is requested, Settings keeps the calendar reminders', async ({ page }) => {
  const native: string[] = [];
  page.on('request', (r) => {
    // (shareImage.ts is the shared contract the web's postcard calls: its native path is registered by nativeBoot)
    if (/\/src\/native\/(?!platform|slots|shareImage)|nativeBoot|tinyCoachPlugin|@capacitor/.test(r.url())) native.push(r.url());
  });
  await seedGarden(page);
  await page.goto('/settings');
  const card = page.getByRole('region', { name: 'Reminders' });
  await expect(card.getByRole('link', { name: /Add to my calendar/ })).toBeVisible();
  await expect(page.getByTestId('native-reminders')).toHaveCount(0);
  await expect(page.getByText('Kept safe on this phone')).toHaveCount(0);
  expect(await hooks(page)).toBe(false);
  expect(native).toEqual([]);
});

test('in the iPhone app: hellos from Settings, what’s coming, a test hello', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/settings');
  await page.waitForFunction(() => (window as unknown as { __TC_NATIVE__?: unknown }).__TC_NATIVE__);
  const card = page.getByTestId('native-reminders');
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByRole('link', { name: /Add to my calendar/ })).toHaveCount(0);
  await card.getByRole('switch', { name: /^Send hellos/ }).click();
  await expect(card.getByRole('switch', { name: /^Daily hello/ })).toHaveAttribute('aria-checked', 'true');
  await expect(card.getByTestId('coming-up')).toContainText('Daily hello');
  const pending = await page.evaluate(() => (window as unknown as { __TC_NATIVE__: NativeHooks }).__TC_NATIVE__.pending());
  expect(pending.length).toBeGreaterThan(0);
  expect(pending.length).toBeLessThanOrEqual(29);
  expect(pending.every((n) => n.body.length <= 64)).toBe(true);
  await card.getByRole('button', { name: 'Send a test hello' }).click();
  await expect(page.getByText('Test hello on its way')).toBeVisible();
  await expect
    .poll(async () => (await page.evaluate(() => (window as unknown as { __TC_NATIVE__: NativeHooks }).__TC_NATIVE__.pending())).some((n) => n.id === 1_999_999))
    .toBe(true);
  // Pages scroll under the clock in the app (edge to edge): a bar in the page's colour sits behind it; Home keeps its sky.
  const scrim = page.locator('#tc-native-status-scrim');
  expect(await scrim.evaluate((el) => getComputedStyle(el).display)).toBe('block');
  // Your data: the app's own protection and its automatic backups
  const data = page.getByRole('region', { name: 'Your data' });
  await data.scrollIntoViewIfNeeded();
  await expect(data.getByText('Kept safe on this phone')).toBeVisible();
  await expect(data.getByRole('button', { name: /Automatic backup/ })).toContainText('Last automatic backup: today');
});

test('in the iPhone app: if the phone refuses notifications, Settings says so plainly and how to change it', async ({ page, context }) => {
  await asIPhoneApp(context, { allow: false });
  await seedGarden(page);
  await page.goto('/settings');
  const card = page.getByTestId('native-reminders');
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('switch', { name: /^Send hellos/ }).click();
  await expect(card.getByRole('status')).toContainText('This phone has notifications turned off for Mallow Days');
  await expect(card.getByRole('status')).toContainText('Look for Mallow Days, then Notifications.');
  await expect(card.getByTestId('coming-up')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __TC_NATIVE__: NativeHooks }).__TC_NATIVE__.pending())).toEqual([]);
});

test('in the iPhone app: when the WebView loses its storage, the garden comes back by itself', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/');
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __TC_NATIVE__?: NativeHooks }).__TC_NATIVE__?.files()))?.mirror.length ?? 0).toBeGreaterThan(0);
  await expect.poll(() => page.locator('#tc-native-status-scrim').evaluate((el) => getComputedStyle(el).display)).toBe('none'); // Home: the sky
  await expect.poll(() => page.evaluate(() => (window as unknown as { __TC_NATIVE__: NativeHooks }).__TC_NATIVE__.mirror().keys)).toBeGreaterThan(3);
  // The OS clears the WebView's website data (localStorage), the app's own files stay.
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await expect.poll(() => petName(page), { timeout: 20_000 }).toBe('Pip');
  await expect(page).not.toHaveURL(/\/welcome/);
});

test('in the iPhone app: a new phone that finds an automatic backup offers to bring the garden back', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/');
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __TC_NATIVE__?: NativeHooks }).__TC_NATIVE__?.files()))?.backups.length ?? 0).toBe(1);
  // A new iPhone set up from iCloud Backup: the daily backup came back, nothing else did.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('Disc');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const tx = open.result.transaction(['FileStorage'], 'readwrite');
          const req = tx.objectStore('FileStorage').openCursor();
          req.onsuccess = () => {
            const c = req.result;
            if (!c) return;
            if (String(c.key).startsWith('/LIBRARY_NO_CLOUD')) c.delete();
            c.continue();
          };
          tx.oncomplete = () => resolve();
        };
      }),
  );
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
    sessionStorage.setItem('tc.splash.seen', '1');
  });
  await page.goto('/');
  const offer = page.getByRole('alertdialog', { name: 'Bring Pip back?' });
  await expect(offer).toBeVisible({ timeout: 20_000 });
  await expect(offer).toContainText('automatic backup of Pip’s garden');
  await offer.getByRole('button', { name: 'Bring Pip back' }).click();
  await expect(page.getByText('Welcome home, Pip!')).toBeVisible({ timeout: 20_000 });
  expect(await petName(page)).toBe('Pip');
});

test('in the iPhone app: Delete all data removes the automatic backups and the copy of the garden too', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/settings');
  await expect.poll(async () => (await page.evaluate(() => (window as unknown as { __TC_NATIVE__?: NativeHooks }).__TC_NATIVE__?.files()))?.backups.length ?? 0).toBe(1);
  const data = page.getByRole('region', { name: 'Your data' });
  await data.scrollIntoViewIfNeeded();
  await data.getByRole('button', { name: /Delete all data/ }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Delete everything?' });
  await expect(confirm).toContainText('the automatic backups');
  await confirm.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.waitForFunction(() => (window as unknown as { __TC_NATIVE__?: unknown }).__TC_NATIVE__);
  const files = await page.evaluate(() => (window as unknown as { __TC_NATIVE__: NativeHooks }).__TC_NATIVE__.files());
  expect(files.backups).toEqual([]);
  expect(await petName(page)).toBeNull();
  await expect(page.getByRole('alertdialog', { name: /Bring .* back\?/ })).toHaveCount(0);
});
