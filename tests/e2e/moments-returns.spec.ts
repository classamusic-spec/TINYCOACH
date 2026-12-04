/**
 * Moments, part 1 (retention batch): Mallow is heard on short phones, a weekly rhythm is welcomed (never "lapsed"),
 * a long break gets "A fresh start?" at most once a month, the welcome gift is a pressed flower you can see, and the
 * Today reminder card shows in Simplified mode on at most three days.
 */
import { expect, test } from '@playwright/test';
import { addDays, buildSave, nyAt, openSeeded, saved, TZ } from './momentsSeed';
import { openIsland } from './island-nav';
import { energyAskedOn, openToday } from './helpers';

test.use({ timezoneId: TZ, locale: 'en-US' });

// (b4/home: one message lane under the HUD, centred over Mallow and never down to its face; the care button is at the
// bottom now, so "left of the care dock" became "above Mallow's face")
test('speech chip: at 390×664 the lines show under the HUD, in the lane above Mallow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  const today = '2026-12-09';
  const now = nyAt(today, 15, 0);
  await openSeeded(page, now, buildSave({ today, now }));
  await page.waitForFunction(() => !!(window as unknown as { __TC_MOMENTS__?: unknown }).__TC_MOMENTS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { say: (t: string) => void } }).__TC_MOMENTS__.say('There you are! I kept the garden cozy.'));
  const chip = page.locator('[data-chip]').filter({ hasText: 'There you are! I kept the garden cozy.' });
  await expect(chip).toBeVisible();
  const box = (await chip.boundingBox())!;
  const hud = (await page.locator('#tc-hud').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(hud.y + hud.height);
  // (b4 integrate, round 2: the 3D world mounts about 0.5 s after the moments hook, so wait for it and its first framing)
  await expect
    .poll(
      async () => {
        const pet = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { petBox: () => { top: number } } }).__THREE_GAME_DIAGNOSTICS__?.petBox() ?? null);
        return pet ? box.y + box.height <= pet.top * 664 + 2 : null;
      },
      { timeout: 15_000 },
    )
    .toBe(true);
  // A real step: its "+XP · Undo" toast sits under the HUD first, and the companion's line waits for it (flavor pass,
  // shell: together they covered Mallow's face at 390×664), then shows in the same place for its full time.
  await page.getByRole('button', { name: /^Complete / }).first().click();
  const toast = page.locator('[data-toast]').filter({ hasText: 'Undo' });
  await expect(toast).toBeVisible();
  const after = page.locator('[data-chip]').filter({ hasNotText: 'There you are' });
  await expect(after).toHaveCount(0);
  await expect(toast).toHaveCount(0, { timeout: 10_000 });
  await expect(after).toBeVisible();
  expect((await after.boundingBox())!.y).toBeGreaterThanOrEqual(hud.y + hud.height);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-chip.png` });
});

for (const [today, weekday] of [
  ['2026-12-07', 'Monday'],
  ['2026-12-09', 'Wednesday'],
] as const) {
  test(`a 9-day break on a ${weekday}: Week in bloom and the gift, never "A fresh start?"`, async ({ page }) => {
    const now = nyAt(today, 9, 30);
    await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 30, lastActive: 9, done: { 9: ['h-read'], 10: ['h-read'] }, weekSeen: false }));
    await expect(page.getByRole('button', { name: 'Open' })).toBeVisible({ timeout: 20_000 });
    const week = page.getByRole('alertdialog', { name: 'Week in bloom' });
    await expect(week).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('alertdialog', { name: /fresh start/ })).toHaveCount(0);
    await week.getByRole('button', { name: 'Keep my plan' }).click();
    await expect(week).toHaveCount(0);
    // the gift is still there after the card
    await page.getByRole('button', { name: 'Open' }).click();
    await expect(page.getByTestId('welcome-flower')).toContainText('A pressed forget-me-not');
  });
}

test('a 20-day break: "A fresh start?" once; another long break within 30 days is welcomed gently', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 10, 0);
  await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 60, lastActive: 20, done: { 20: ['h-read'] } }));
  const fresh = page.getByRole('alertdialog', { name: 'A fresh start, Sam?' });
  await expect(fresh).toBeVisible({ timeout: 20_000 });
  await expect(fresh).toContainText('pressed a flower for your book');
  await fresh.getByRole('button', { name: 'Keep my plan' }).click();
  await expect(fresh).toHaveCount(0);
  expect((await saved(page, 'tc.profile.v1')).freshStartOn).toBe(today);
  expect((await saved(page, 'tc.profile.v1')).pressedFlowers).toEqual([{ id: 'forget-me-not', day: today }]);
  await page.reload();
  await page.waitForTimeout(4000);
  await expect(page.getByRole('alertdialog', { name: /fresh start/ })).toHaveCount(0);
});

test('a long break 16 days after the last fresh start: the hello and the gift, no second "fresh start"', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 10, 0);
  await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 60, lastActive: 15, freshStartDaysAgo: 16, welcomedDaysAgo: 16 }));
  await expect(page.getByRole('button', { name: 'Open' })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(2500);
  await expect(page.getByRole('alertdialog', { name: /fresh start/ })).toHaveCount(0);
});

test('the welcome gift is a pressed flower: opened on Today, kept in the Island journal', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 10, 0);
  await openSeeded(page, now, buildSave({ today, now, lastActive: 3, pressed: [{ id: 'forget-me-not', daysAgo: 20 }] }));
  const open = page.getByRole('button', { name: 'Open' });
  await expect(open).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Mallow pressed a flower for you.')).toBeVisible();
  await open.click();
  const flower = page.getByTestId('welcome-flower');
  await expect(flower).toContainText('A pressed meadow daisy'); // the second in the fixed order
  await expect(flower).toContainText('Kept in your Island journal');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-flower.png` });
  // (journal track: the Island journal's Pressed flowers page lists the flowers themselves, no count)
  await openIsland(page, 'flowers');
  const book = page.getByRole('region', { name: 'Pressed flowers' });
  await book.scrollIntoViewIfNeeded();
  await expect(book.getByRole('list', { name: 'Pressed flowers' }).getByRole('listitem')).toHaveCount(2);
  await expect(book.getByRole('button', { name: /Meadow daisy, pressed/ })).toBeVisible();
  // no Dewdrops were paid for coming back
  expect((await saved(page, 'tc.progress.v1')).dew).toBe(40);
});

test('the Today reminder card in Simplified mode, on at most three days', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 18, 0);
  await openSeeded(page, now, buildSave({ today, now, experience: 'simplified', done: { 0: ['h-water'], 1: ['h-water'] }, nudgeDays: [5, 3] }));
  const card = page.getByTestId('reminder-nudge');
  await card.scrollIntoViewIfNeeded({ timeout: 20_000 });
  await expect(card).toBeVisible();
  await expect.poll(async () => (await saved(page, 'tc.settings.v1')).notifications.calendarNudgeDays).toEqual([addDays(today, -5), addDays(today, -3), today]);
  // a fourth day: Settings only
  const next = '2026-12-10';
  const later = nyAt(next, 18, 0);
  const save = buildSave({ today: next, now: later, experience: 'simplified', done: { 0: ['h-water'], 1: ['h-water'] }, nudgeDays: [6, 4, 1] });
  await page.evaluate((s) => {
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, save);
  await energyAskedOn(page, next); // (b7: the day's energy question, asked)
  await page.clock.setSystemTime(later);
  await page.reload();
  // (b4/home: on phones Simplified mode's Done! is on the open sheet's card; at rest the sheet peeks one row)
  await expect(page.getByRole('button', { name: 'Done!' }).or(page.getByRole('button', { name: /^Complete / })).first()).toBeVisible({ timeout: 20_000 });
  await openToday(page);
  await expect(page.getByRole('button', { name: 'Done!' })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(1500);
  await expect(card).toHaveCount(0);
});
