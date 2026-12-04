/**
 * Watch mode (flavor pass, watch track), through the real app on both projects: the button in the HUD row; entering
 * hides the HUD, the Today sheet and the nav (hidden, and taking no taps: the app behind is inert under a clear
 * layer); Escape, a tap, Done and Back each bring everything back as it was (focus on the Watch button, the sheet at
 * rest, history intact); the camera drifts slowly, and holds still under reduced motion (read from the world's
 * diagnostics); and a moment that comes due while watching (a visitor's first arrival) waits until Watch mode ends.
 * New York days, the clock pinned (Wednesday 9 Dec 2026, 15:00); everything unlocked (`tc.disclosure.v1`).
 */
import { expect, test, type Page } from '@playwright/test';
import { buildSave, nyAt, openSeeded, saved, TZ, type SeedOptions } from './momentsSeed';
import { care } from './helpers';

test.use({ timezoneId: TZ, locale: 'en-US' });

const TODAY = '2026-12-09';
const NOW = nyAt(TODAY, 15);

/** A quiet Home: a hatched companion, everything unlocked, winter's arrival and this year's tree already seen. */
function watchSave(o: Partial<SeedOptions> = {}): Record<string, string> {
  const save = buildSave({ today: TODAY, now: NOW, hatchDaysAgo: 20, ...o });
  save['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
  save['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: [], fullMoons: [], trees: [{ year: 2026, planted: '2026-01-02' }] }, version: 1 });
  // (b7 morning: and today's morning reveal already shown)
  save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, version: 1 });
  return save;
}

type WatchDiag = { watching: boolean; weight: number; camera: { x: number; y: number; z: number }; doing: string | null };
const diag = async (page: Page): Promise<WatchDiag> => {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { watch: WatchDiag } }).__THREE_GAME_DIAGNOSTICS__.watch);
};
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => void } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);

const watchButton = (page: Page) => page.getByRole('button', { name: 'Watch the island' });
const layer = (page: Page) => page.getByRole('dialog', { name: 'Watch mode' });
const inert = (page: Page) => page.evaluate(() => document.getElementById('root')!.hasAttribute('inert'));
const hudOpacity = (page: Page) => page.evaluate(() => Number(getComputedStyle(document.getElementById('tc-hud')!).opacity));
const sheetTop = (page: Page) => page.evaluate(() => Math.round(document.querySelector('section[aria-label="Today\'s tiny steps"]')!.getBoundingClientRect().top));
/** The element a tap at (x, y) would land on is Watch mode's own layer, not what's hidden behind it. */
const tapLandsOnLayer = (page: Page, x: number, y: number) => page.evaluate(([px, py]) => !!document.elementFromPoint(px!, py!)?.closest('[data-testid="watch-layer"]'), [x, y]);

/** A tap (touch on the phone project, a click on the desktop one) at a point on the island. */
async function tapAt(page: Page, x: number, y: number) {
  if (test.info().project.name === 'mobile') await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function enter(page: Page) {
  await watchButton(page).click();
  await expect(layer(page)).toBeVisible();
  await expect.poll(() => inert(page)).toBe(true);
}

test('the Watch button shows; Watch mode hides the HUD, the sheet and the nav (no taps reach them); Escape brings it all back', async ({ page }) => {
  await openSeeded(page, NOW, watchSave());
  const button = watchButton(page);
  await expect(button).toBeVisible({ timeout: 20_000 });
  await expect(button).toHaveAttribute('title', 'Watch the island');
  await diag(page);
  await page.waitForTimeout(1500);
  const restTop = await sheetTop(page);
  const nav = (await page.getByRole('navigation', { name: 'Main' }).locator('> div').boundingBox())!;
  const hud = (await page.locator('#tc-hud').boundingBox())!;

  await enter(page);
  await expect(layer(page).getByRole('status')).toHaveText('Watch mode. Tap anywhere or press Escape to come back.');
  await expect(layer(page).getByRole('button', { name: 'Done' })).toBeFocused();
  expect((await diag(page)).watching).toBe(true);
  // hidden, not just faded: the HUD and the nav fade away, the sheet leaves the screen, and taps land on Watch's layer
  await expect.poll(() => hudOpacity(page)).toBeLessThan(0.05);
  await expect.poll(() => sheetTop(page)).toBeGreaterThan(page.viewportSize()!.height);
  await expect.poll(() => page.evaluate(() => Number(getComputedStyle(document.querySelector('nav[aria-label="Main"]')!).opacity))).toBeLessThan(0.05);
  expect(await tapLandsOnLayer(page, nav.x + nav.width / 2, nav.y + nav.height / 2)).toBe(true);
  expect(await tapLandsOnLayer(page, hud.x + 30, hud.y + hud.height / 2)).toBe(true);
  expect(await tapLandsOnLayer(page, page.viewportSize()!.width / 2, restTop + 40)).toBe(true);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-watch-mode.png` });

  await page.keyboard.press('Escape');
  await expect(layer(page)).toHaveCount(0);
  await expect.poll(() => inert(page)).toBe(false);
  await expect.poll(() => hudOpacity(page)).toBeGreaterThan(0.95);
  // the sheet back at its rest, no jump; focus back on the Watch button; still on Home
  await expect.poll(() => sheetTop(page)).toBeLessThanOrEqual(restTop + 2);
  expect(Math.abs((await sheetTop(page)) - restTop)).toBeLessThanOrEqual(2);
  await expect(button).toBeFocused();
  await expect(page).toHaveURL(/\/$/);
  expect((await diag(page)).watching).toBe(false);
});

test('a tap anywhere and Done come back; Back leaves Watch mode, not Home', async ({ page }) => {
  await openSeeded(page, NOW, watchSave(), '/habits');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' }).click();
  await expect(watchButton(page)).toBeVisible({ timeout: 20_000 });
  await diag(page);
  const vp = page.viewportSize()!;

  // a tap on the island
  await enter(page);
  await tapAt(page, vp.width / 2, vp.height * 0.3);
  await expect(layer(page)).toHaveCount(0);
  await expect.poll(() => inert(page)).toBe(false);
  // the pill's Done
  await enter(page);
  await layer(page).getByRole('button', { name: 'Done' }).click();
  await expect(layer(page)).toHaveCount(0);
  await expect(watchButton(page)).toBeFocused();
  // the browser's Back (Android's back gesture is the same history step): Watch mode ends, Home stays
  await enter(page);
  await page.goBack();
  await expect(layer(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(() => inert(page)).toBe(false);
  // and history is as it was: one more Back reaches the page before Home
  await page.goBack();
  await expect(page).toHaveURL(/\/habits$/);
});

test('the camera drifts slowly; under reduced motion it holds still', async ({ page }) => {
  await openSeeded(page, NOW, watchSave());
  await expect(watchButton(page)).toBeVisible({ timeout: 20_000 });
  await diag(page);
  // (the companion stays home, so only the camera's own movement is measured)
  await qa(page, 'wander=off');
  await page.waitForTimeout(1500);
  await enter(page);
  const path: { x: number; y: number; z: number; t: number }[] = [];
  for (let i = 0; i < 24; i += 1) {
    const d = await diag(page);
    path.push({ ...d.camera, t: Date.now() });
    await page.waitForTimeout(250);
  }
  let moved = 0;
  let fastest = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]!;
    const b = path[i]!;
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    moved += d;
    fastest = Math.max(fastest, d / Math.max(0.05, (b.t - a.t) / 1000));
  }
  // it moves, gently: the glide in and the drift stay under a stroll's pace (the path itself is unit tested at 0.3)
  expect(moved).toBeGreaterThan(0.15);
  expect(fastest).toBeLessThan(0.8);
  expect((await diag(page)).weight).toBeGreaterThan(0);

  // reduced motion: a calm, still wide view
  await page.keyboard.press('Escape');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(500);
  await enter(page);
  await page.waitForTimeout(800);
  const first = (await diag(page)).camera;
  expect((await diag(page)).weight).toBe(1);
  for (let i = 0; i < 8; i += 1) {
    await page.waitForTimeout(400);
    const c = (await diag(page)).camera;
    expect(Math.hypot(c.x - first.x, c.y - first.y, c.z - first.z)).toBeLessThan(1e-3);
  }
});

test('the tuck-in note steps aside while watching and comes back when Watch mode ends', async ({ page }) => {
  // audit 2026-12-02: "One tiny line about today?" stayed on screen over Watch mode
  await openSeeded(page, NOW, watchSave());
  await expect(watchButton(page)).toBeVisible({ timeout: 20_000 });
  await care(page, 'tuck');
  const note = page.getByRole('region', { name: 'A tiny note about today' });
  await expect(note).toBeVisible({ timeout: 15_000 });
  await enter(page);
  await page.waitForTimeout(800);
  await expect(note).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(layer(page)).toHaveCount(0);
  await expect(note).toBeVisible({ timeout: 10_000 });
});

test('no moment appears while watching: a visitor’s first arrival waits until Watch mode ends', async ({ page }) => {
  // the frog qualifies today (water on two days) and hasn't been greeted: its hello comes ~6 s after Home settles
  await openSeeded(page, NOW, watchSave({ done: { 0: ['h-water'], 1: ['h-water'] }, visitors: { firstVisits: { snail: 10 }, greeted: ['snail'] } }));
  await expect(watchButton(page)).toBeVisible({ timeout: 20_000 });
  await enter(page);
  const toast = page.locator('[data-toast]').filter({ hasText: 'A frog came by' });
  await page.waitForTimeout(12_000);
  await expect(toast).toHaveCount(0);
  expect((await saved(page, 'tc.visitors.v1')).greeted).not.toContain('frog');
  // still watching, nothing on top of the island
  await expect(layer(page)).toBeVisible();
  expect(await page.locator('[role="dialog"]:not([data-testid="watch-layer"]), [role="alertdialog"]').count()).toBe(0);

  await page.keyboard.press('Escape');
  await expect(toast).toBeVisible({ timeout: 25_000 });
  expect((await saved(page, 'tc.visitors.v1')).greeted).toContain('frog');
});
