/**
 * Garden economy + tamagotchi care through real input.
 * - Buying an accessory spends Dewdrops exactly once and equips it.
 * - Can't-afford items never charge.
 * - Care actions raise joy (and never lower it).
 */
import { expect, test, type Page } from '@playwright/test';
import { care, openToday, skipIntro, skipSplash, skipTour } from './helpers';

async function startDemo(page: Page) {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await page.waitForTimeout(600);
}

async function dew(page: Page): Promise<number> {
  const label = (await page.locator('#tc-dew-target').getAttribute('aria-label')) ?? '';
  return Number(label.match(/(\d+) Dewdrops/)?.[1] ?? Number.NaN);
}

async function joy(page: Page): Promise<number> {
  const label = (await page.getByLabel(/^Joy \d of 5$/).first().getAttribute('aria-label')) ?? '';
  return Number(label.match(/Joy (\d)/)?.[1] ?? Number.NaN);
}

test('garden: buy + equip with Dewdrops, unaffordable never charges', async ({ page }) => {
  await startDemo(page);
  // (flavor pass, shell: the Garden's tab is the Island tab now; the demo shows it from the start)
  await page.getByRole('link', { name: 'Island', exact: true }).click();
  await expect(page).toHaveURL(/\/island/);
  // (journal: the hats are on the Island screen's Wardrobe tab)
  await page.getByRole('radio', { name: 'Wardrobe' }).click();
  await expect(page.getByRole('heading', { name: 'Hats', exact: true })).toBeVisible({ timeout: 30_000 });
  const before = await dew(page);
  expect(before).toBeGreaterThanOrEqual(20);

  await page.getByRole('button', { name: /Daisy crown/ }).click();
  await page.getByRole('button', { name: /Unlock for 20/ }).click();
  await expect(page.getByRole('button', { name: /Daisy crown/ })).toHaveAttribute('aria-pressed', 'true');
  expect(await dew(page)).toBe(before - 20);

  // Toggling an owned item never charges again.
  await page.getByRole('button', { name: /Daisy crown/ }).click();
  await page.getByRole('button', { name: /Daisy crown/ }).click();
  expect(await dew(page)).toBe(before - 20);

  // An item we can't afford shows the gap and keeps the balance.
  await page.getByRole('radio', { name: 'Places' }).click();
  await page.getByRole('button', { name: /Magical woodland/ }).click();
  await expect(page.getByRole('button', { name: /Need \d+ more/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Maybe later' }).click();
  expect(await dew(page)).toBe(before - 20);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-09-garden-equipped.png` });
});

test('care: watering and sunshine raise joy without ever lowering it', async ({ page }) => {
  await startDemo(page);
  const start = await joy(page);
  // (b4/home: phones open the one care button's fan each time; wide screens tap the dock)
  await care(page, 'water');
  await page.waitForTimeout(900);
  const afterWater = await joy(page);
  expect(afterWater).toBeGreaterThanOrEqual(start);
  await care(page, 'sunshine');
  await page.waitForTimeout(900);
  const afterSun = await joy(page);
  expect(afterSun).toBeGreaterThan(start);
  // Repeating inside the cooldown still animates but can't farm joy upward forever or lower it.
  await care(page, 'water');
  await page.waitForTimeout(600);
  expect(await joy(page)).toBe(afterSun);
});

test('simplified mode: one step at a time, Done completes it, Not now never penalizes', async ({ page }) => {
  await startDemo(page);
  await page.evaluate(() => {
    const raw = localStorage.getItem('tc.settings.v1');
    const s = raw ? JSON.parse(raw) : { state: {}, version: 1 };
    s.state.experience = 'simplified';
    localStorage.setItem('tc.settings.v1', JSON.stringify(s));
  });
  await page.reload();
  // (b4/home: on phones the sheet rests as one row; Done!, Tiny version and Not now are on the open sheet's card)
  await openToday(page);
  await expect(page.getByRole('heading', { name: 'One thing at a time' })).toBeVisible();
  // Saved XP total (the HUD shows days showed up since D-048).
  const xp = () =>
    page.evaluate(() => Number(JSON.parse(localStorage.getItem('tc.progress.v1') ?? '{"state":{}}').state.xpTotal ?? 0));
  const before = await xp();
  await page.getByRole('button', { name: 'Not now' }).click();
  expect(await xp()).toBe(before);
  await page.getByRole('button', { name: 'Done!' }).click();
  await page.waitForTimeout(900);
  expect(await xp()).toBeGreaterThan(before);
});

test('reduced motion: OS preference reaches the app', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await startDemo(page);
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.motion)).toBe('reduced');
});
