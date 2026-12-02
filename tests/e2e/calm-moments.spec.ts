/**
 * Calm mode, fewer surprises (calm batch), through the real app on both projects: a season's arrival and a find wait
 * behind the Today note instead of popping up; "Show me" opens one at a time (nothing opens the next by itself); an
 * evolution waits for "Watch now". The clock and the time zone are pinned (New York, Wed 9 Dec 2026, 15:00).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, saved } from './momentsSeed';
import { calmNote, calmSave, NOW, TZ } from './calmSeed';

test.use({ timezoneId: TZ });

const seasonToast = (page: Page) => page.locator('[data-toast]').filter({ hasText: 'Winter on the island' });
const findCard = (page: Page) => page.getByRole('dialog', { name: 'Mallow found something' });

test('a season’s arrival and a find wait behind the Today note; "Show me" opens them one at a time', async ({ page }) => {
  await openSeeded(page, NOW, calmSave({ calm: { fewerSurprises: true }, find: true }));
  const note = calmNote(page);
  await expect(note).toContainText('Mallow has 2 things to show you.', { timeout: 25_000 });
  // nothing popped up by itself
  await page.waitForTimeout(4_000);
  await expect(findCard(page)).toHaveCount(0);
  await expect(seasonToast(page)).toHaveCount(0);
  expect((await saved(page, 'tc.seasons.v1'))?.arrivals ?? []).toEqual([]);

  // one "Show me", one moment (the season asked first)
  await note.getByRole('button', { name: 'Show me' }).click();
  await expect(seasonToast(page)).toBeVisible({ timeout: 10_000 });
  await expect(findCard(page)).toHaveCount(0);
  expect((await saved(page, 'tc.seasons.v1')).arrivals).toEqual(['2026-winter']);

  // the note comes back with what's left; the find still waits for its own tap
  await expect(note).toContainText('Mallow has 1 thing to show you.', { timeout: 10_000 });
  await page.waitForTimeout(3_000);
  await expect(findCard(page)).toHaveCount(0);
  await note.getByRole('button', { name: 'Show me' }).click();
  const card = findCard(page);
  await expect(card).toBeVisible({ timeout: 10_000 });
  await card.getByRole('button', { name: 'Close', exact: true }).click(); // (explore: the find card has Show me where and Close)
  await expect(card).toHaveCount(0);
  await page.waitForTimeout(3_000);
  await expect(note).toHaveCount(0);
});

test('"Later" rests the note for this visit; the next visit lists it again', async ({ page }) => {
  await openSeeded(page, NOW, calmSave({ calm: { fewerSurprises: true }, find: true }));
  const note = calmNote(page);
  await expect(note).toContainText('2 things', { timeout: 25_000 });
  await note.getByRole('button', { name: 'Later' }).click();
  await expect(note).toHaveCount(0);
  await page.waitForTimeout(3_000);
  await expect(findCard(page)).toHaveCount(0);
  await page.reload();
  await expect(note).toContainText('2 things', { timeout: 25_000 });
});

test('an evolution waits for "Watch now"', async ({ page }) => {
  await openSeeded(page, NOW, calmSave({ calm: { fewerSurprises: true }, stage: 2, evolveTo: 3 }));
  const grow = page.getByTestId('calm-grow-note');
  await expect(grow).toContainText('Mallow is ready to grow. Watch now?', { timeout: 20_000 });
  await page.waitForTimeout(3_000);
  await expect(page.getByText(/is growing…/)).toHaveCount(0);
  await grow.getByRole('button', { name: 'Watch now' }).click();
  await expect(page.getByText('Mallow is growing…')).toBeVisible({ timeout: 10_000 });
  const reveal = page.getByRole('dialog', { name: /Mallow evolved into/ });
  await expect(reveal).toBeVisible({ timeout: 20_000 });
  await reveal.getByRole('button', { name: 'Wonderful!' }).click();
  await expect(reveal).toHaveCount(0);
  expect((await saved(page, 'tc.progress.v1')).stage).toBe(3);
});
