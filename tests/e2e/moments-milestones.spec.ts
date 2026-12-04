/**
 * Moments, part 2 (retention batch): the quiet milestones get a moment. A visitor's first arrival (a line and a toast
 * with its sticker), Mallow waking up in the morning after a tuck-in, a postcard set completed (once, then a rosette
 * in Garden), an anniversary, and Memories → Our year.
 */
import { expect, test } from '@playwright/test';
import { buildSave, nyAt, openSeeded, saved, TZ } from './momentsSeed';
import { careButton } from './helpers';

test.use({ timezoneId: TZ, locale: 'en-US' });

const POND = ['pc-pebble', 'pc-shell', 'pc-dew', 'pc-moon', 'pc-firefly', 'pc-pond-frog', 'pc-pond-duck', 'pc-pond-bubbles', 'pc-pond-turtle'];

test('a visitor’s first arrival: the frog (water on two days) gets a line and a toast with its sticker', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 11, 0);
  await openSeeded(page, now, buildSave({ today, now, done: { 0: ['h-water'], 1: ['h-water'] }, visitors: { firstVisits: { snail: 10 }, greeted: ['snail'] } }));
  const toast = page.locator('[data-toast]').filter({ hasText: 'A frog came by' });
  await expect(toast).toBeVisible({ timeout: 40_000 });
  await expect(toast.locator('svg').first()).toBeVisible(); // the drawn sticker, even in a phone's narrow slot
  await expect(toast.getByRole('button', { name: 'Say hi' })).toBeVisible();
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-visitor.png` });
  // the companion notices (on a short phone, once the toast has had its moment; b4/home: a waiting line now also lets the
  // toast finish leaving first, so the two never cross-fade in the one lane, about half a second later than before)
  await expect(page.locator('p[aria-live="polite"]').filter({ hasText: 'A frog! It sits by the pond on your water days.' })).toBeAttached({ timeout: 16_000 });
  expect((await saved(page, 'tc.visitors.v1')).greeted).toContain('frog');
  // later arrivals stay quiet
  await page.reload();
  await page.waitForTimeout(9000);
  await expect(page.locator('[data-toast]').filter({ hasText: 'came by' })).toHaveCount(0);
  // "Say hi" points to the Visitor book (QA preview of the same toast; nothing saved)
  await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { visitor: (id: string) => void } }).__TC_MOMENTS__.visitor('frog'));
  await page.locator('[data-toast]').getByRole('button', { name: 'Say hi' }).click();
  // (journal track: straight to the Island journal's Visitors page)
  await expect(page).toHaveURL(/\/island\/journal\/visitors$/);
  await expect(page.getByRole('heading', { name: 'Visitors' })).toBeVisible({ timeout: 15_000 });
});

test('Mallow wakes up in the morning: tucked in last night, Home at 08:30', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 8, 30);
  const save = buildSave({ today, now, asleep: { tuckHoursAgo: 10 } });
  // (b7: today's morning reveal already shown — after the wake, its line would follow the good morning one)
  save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [], morningOn: today }, version: 1 });
  await openSeeded(page, now, save);
  await expect.poll(async () => (await saved(page, 'tc.pet.v1')).asleep, { timeout: 20_000 }).toBe(false);
  await expect(page.locator('p[aria-live="polite"]').filter({ hasText: /morning/i })).toBeAttached({ timeout: 10_000 });
  await expect(await careButton(page, 'tuck')).toBeVisible(); // awake: the care buttons offer a tuck-in, not "Wake"
});

test('Mallow stays asleep inside the bedtime window', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 5, 30);
  await openSeeded(page, now, buildSave({ today, now, asleep: { tuckHoursAgo: 7 } }));
  await page.waitForTimeout(6000);
  expect((await saved(page, 'tc.pet.v1')).asleep).toBe(true);
});

test('a set complete: a small moment once, and a rosette on it in the journal', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 11, 0);
  await openSeeded(page, now, buildSave({ today, now, postcards: POND }));
  const card = page.getByRole('alertdialog', { name: 'Pond friends complete!' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-set.png` });
  // (journal track: straight to the Island journal's Postcards page)
  await card.getByRole('button', { name: 'See it in the journal' }).click();
  await expect(page).toHaveURL(/\/island\/journal\/postcards$/);
  await expect(page.getByRole('heading', { name: /Pond friends\s+Complete/ })).toBeAttached({ timeout: 15_000 });
  expect((await saved(page, 'tc.moments.v1')).celebrated).toEqual(['pond']);
  await page.goto('/');
  await page.waitForTimeout(7000);
  await expect(page.getByRole('alertdialog', { name: /complete/ })).toHaveCount(0);
});

test('an anniversary: 50 days together, then Our year', async ({ page }) => {
  const today = '2026-12-09';
  const now = nyAt(today, 11, 0);
  await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 49, stage: 3, done: { 1: ['h-read'], 2: ['h-read'], 9: ['h-read'], 40: ['h-read'] } }));
  const card = page.getByRole('alertdialog', { name: '50 days together' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText('Fifty days since Mallow hatched');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-anniversary.png` });
  await card.getByRole('button', { name: 'See our year' }).click();
  await expect(page).toHaveURL(/\/memories\?tab=year/);
  await expect(page.getByRole('heading', { name: 'Our first weeks' })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText('50 days together')).toBeVisible();
  await expect(page.getByText(/You showed up on 5 days/)).toBeVisible();
  const months = page.getByRole('list', { name: 'Days you showed up, by month' });
  await expect(months).toContainText('October');
  await expect(months).toContainText('December');
  await expect(months).not.toContainText(/\b0 days\b/);
  expect((await saved(page, 'tc.moments.v1')).anniversaries).toEqual([50]);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-moments-year.png`, fullPage: true });
});
