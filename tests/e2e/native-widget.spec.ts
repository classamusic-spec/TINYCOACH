/**
 * The iPhone widget and island notes (b7 native) in an emulated iPhone app (Capacitor's custom platform, as in
 * native-shell.spec.ts; the app's plugin answers with its web stand-in, src/native/tinyCoachPluginWeb.ts, which keeps
 * the "App Group" in this tab and has a pretend widget button). The app writes the widget's snapshot (the companion,
 * and the same next step as Today's card); a check made on the widget counts once when the app comes back, through the
 * normal check path; Settings has the Island news switch; Delete all data empties the widget. The web build loads none
 * of this (native-shell.spec.ts: no native code is requested in a browser).
 */
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { skipSplash } from './helpers';

type Step = { habitId: string; title: string; tiny: boolean };
type Snapshot = { v: number; name: string; form: number; formName: string; day: string; state: string; next: Step | null; entries: { at: number; day: string; steps: Step[] }[]; until: number };
type WidgetWeb = { snapshot: () => Snapshot | null; pending: () => unknown[]; check: (habitId: string, day: string, tiny?: boolean) => unknown; writes: () => number };

const SHOTS = process.env.TC_SHOTS_DIR;

/** Before any page script: the native bridge's global, as the iPhone app injects it (notifications allowed). */
async function asIPhoneApp(context: BrowserContext) {
  await context.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.CapacitorCustomPlatform = { name: 'ios' };
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
    let permission = 'default';
    class PhoneNotification {
      title: string;
      constructor(title: string) {
        this.title = title;
      }
      close() {}
      static get permission() {
        return permission;
      }
      static async requestPermission() {
        permission = 'granted';
        return permission;
      }
    }
    w.Notification = PhoneNotification;
  });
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

/** What the pretend App Group holds: the snapshot the widget would read, and the check-ins waiting for the app. */
const stored = (page: Page) => page.evaluate(() => (window as unknown as { __TC_WIDGET_WEB__: WidgetWeb }).__TC_WIDGET_WEB__.snapshot());
const waiting = (page: Page) => page.evaluate(() => (window as unknown as { __TC_WIDGET_WEB__: WidgetWeb }).__TC_WIDGET_WEB__.pending().length);

/** The app goes to the background and comes back (the page's own visibility events, as the WebView sends them). */
async function leaveAndComeBack(page: Page) {
  await page.evaluate(() => {
    const set = (v: string) => Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => v });
    set('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    set('visible');
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

test.beforeEach(async ({ page }) => {
  await skipSplash(page);
});

test('in the iPhone app: the widget shows Today’s next step, and a check on the widget counts once when the app comes back', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/');
  await page.waitForFunction(() => (window as unknown as { __TC_WIDGET_WEB__?: WidgetWeb }).__TC_WIDGET_WEB__?.snapshot()?.next);
  const snap = (await stored(page))!;
  expect(snap).toMatchObject({ v: 1, name: 'Pip', form: expect.any(Number) });
  expect(['awake', 'asleep', 'out']).toContain(snap.state);
  expect(snap.until - Date.now()).toBeGreaterThan(40 * 3600_000);
  // the same step as Today's own card
  await expect(page.locator('#tc-next-step')).toContainText(snap.next!.title);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-home-before-widget-check.png` });

  // two taps on the widget's button, then the app comes back
  const { habitId } = snap.next!;
  await page.evaluate(({ id, day }) => {
    const w = (window as unknown as { __TC_WIDGET_WEB__: WidgetWeb }).__TC_WIDGET_WEB__;
    w.check(id, day);
    w.check(id, day);
  }, { id: habitId, day: snap.day });
  expect(await waiting(page)).toBe(2);
  await leaveAndComeBack(page);
  await expect.poll(() => waiting(page)).toBe(0);
  const completions = await page.evaluate((id) => Object.values(JSON.parse(localStorage.getItem('tc.habits.v1')!).state.completions as Record<string, { habitId: string; dateKey: string }>).filter((c) => c.habitId === id), habitId);
  expect(completions.filter((c) => c.dateKey === snap.day)).toHaveLength(1);
  // the widget moved on
  await expect.poll(async () => (await stored(page))?.next?.habitId ?? null).not.toBe(habitId);
});

test('in the iPhone app: Settings has the Island news switch, and Delete all data empties the widget', async ({ page, context }) => {
  await asIPhoneApp(context);
  await seedGarden(page);
  await page.goto('/settings');
  await page.waitForFunction(() => (window as unknown as { __TC_WIDGET_WEB__?: WidgetWeb }).__TC_WIDGET_WEB__?.snapshot());
  const card = page.getByTestId('native-reminders');
  await card.scrollIntoViewIfNeeded();
  await card.getByRole('switch', { name: /^Send hellos/ }).click();
  const island = card.getByRole('switch', { name: /^Island news/ });
  await expect(island).toHaveAttribute('aria-checked', 'true');
  await island.scrollIntoViewIfNeeded();
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${test.info().project.name}-settings-island-news.png` });
  await island.click();
  await expect(island).toHaveAttribute('aria-checked', 'false');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.settings.v1')!).state.notifications.island)).toBe(false);

  const data = page.getByRole('region', { name: 'Your data' });
  await data.scrollIntoViewIfNeeded();
  await data.getByRole('button', { name: /Delete all data/ }).click();
  await page.getByRole('alertdialog', { name: 'Delete everything?' }).getByRole('button', { name: 'Delete all data' }).click();
  await expect(page).toHaveURL(/\/welcome/);
  await page.waitForFunction(() => (window as unknown as { __TC_NATIVE__?: unknown }).__TC_NATIVE__);
  await expect.poll(() => stored(page)).toBeNull();
  expect(await waiting(page)).toBe(0);
});
