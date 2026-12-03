/**
 * Arc batch — something new after month two: the first open of a new month brings last month's recap card, once
 * ("Your November on the island": a few plain things that happened, a line from the companion); the seasons' postcard
 * sets show in the album with their own scene and words (loaded in their own chunk). Seeded saves, pinned clock (UTC).
 */
import { expect, test } from '@playwright/test';
import { arcEntries, daysEnding, memoriesSaved, openArc } from './arcSeed';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

// Tuesday 1 December 2026, the first open of the month: the last visit was 30 November
const DEC1 = new Date('2026-12-01T10:00:00Z');

const novemberGarden = (postcards: { id: string; dateKey: string }[] = []) =>
  arcEntries({ days: 12, lastDay: '2026-11-30', stage: 2, lastActiveDay: '2026-11-30', weekCardWeek: '2026-11-30', postcards });

test('the first open of a new month brings last month’s recap, once', async ({ page }) => {
  await openArc(page, novemberGarden([{ id: 'pc-acorn', dateKey: '2026-11-21' }]), DEC1);
  const card = page.getByRole('alertdialog', { name: 'Your November on the island' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText('You showed up on 12 days.');
  await expect(card).toContainText('A postcard came home: “Acorn hat”.');
  // never a score, a comparison or anything about days away
  await expect(card).not.toContainText(/missed|streak|of 30|%|than last/i);
  expect(await memoriesSaved(page)).toMatchObject({ recapMonth: '2026-11', recapDue: null });
  await card.getByRole('button', { name: 'Close' }).click();
  await expect(card).toHaveCount(0);
  // the next open doesn't bring it again
  await page.reload();
  await page.waitForTimeout(7000);
  await expect(page.getByRole('alertdialog', { name: /on the island/ })).toHaveCount(0);
});

test('“Open the Memory Book” opens that month’s page', async ({ page }) => {
  await openArc(page, novemberGarden([{ id: 'pc-moon', dateKey: '2026-11-10' }]), DEC1);
  const card = page.getByRole('alertdialog', { name: 'Your November on the island' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole('button', { name: 'Open the Memory Book' }).click();
  await expect(page).toHaveURL(/\/memories\?tab=book&month=2026-11/);
  await expect(page.getByText('In November you showed up 12 days.')).toBeVisible();
});

test('a save whose last visit was this month already brings no recap', async ({ page }) => {
  await openArc(page, arcEntries({ days: 12, lastDay: '2026-12-02', stage: 2, lastActiveDay: '2026-12-02', weekCardWeek: '2026-11-30' }), new Date('2026-12-03T10:00:00Z'));
  await expect(page.getByText('· Budling').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(7000);
  await expect(page.getByRole('alertdialog', { name: /on the island/ })).toHaveCount(0);
  const saved = await memoriesSaved(page);
  expect([saved.recapMonth ?? null, saved.recapDue ?? null]).toEqual([null, null]);
});

test('the seasons’ postcards show in the album with their own words', async ({ page }) => {
  const days = daysEnding(14, '2026-12-02');
  await openArc(
    page,
    arcEntries({
      days: 14,
      lastDay: '2026-12-02',
      stage: 2,
      lastActiveDay: '2026-12-02',
      weekCardWeek: '2026-11-30',
      postcards: [
        { id: 'pc-acorn', dateKey: days[3]! },
        { id: 'pc-winter-first-snow', dateKey: days[12]! },
        { id: 'pc-winter-holly', dateKey: days[13]! },
      ],
    }),
    new Date('2026-12-03T10:00:00Z'),
  );
  await expect(page.getByText('· Budling').first()).toBeVisible({ timeout: 30_000 });
  await openIsland(page, 'postcards');
  const winter = page.getByRole('region', { name: /Winter notes/ });
  await expect(winter).toBeVisible({ timeout: 15_000 });
  await winter.getByRole('button', { name: 'First snow, read postcard' }).click();
  await expect(page.getByText('The first snow. It landed on my leaves and stayed there.')).toBeVisible();
});
