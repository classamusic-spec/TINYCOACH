/**
 * Flavor pass, shell — a garden saved before this version (a real 6699d8a save: the demo, six earlier days) keeps
 * everything it had, with no introductions: four tabs, Week in bloom, the Dewdrops on Today's chips, and one quiet
 * "what moved" note with OK, once.
 */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { disclosure, ny, openSeeded, tabs, TZ } from './shellSeed';

test.use({ timezoneId: TZ });

const save = JSON.parse(readFileSync(new URL('../unit/fixtures/saves/demo-6699d8a.json', import.meta.url), 'utf8')) as Record<string, string>;

test('a 6699d8a garden: everything still shown, and the "what moved" note once', async ({ page }) => {
  // (captured on Thursday 3 Dec, 10:00 New York)
  await openSeeded(page, save, ny(3, 11));
  await expect.poll(() => tabs(page)).toEqual(['Home', 'Habits', 'Island', 'Settings']);
  await expect(page.getByTestId('week-strip')).toBeVisible();
  const moved = page.getByTestId('moved-note');
  await expect(moved).toHaveText(/^The Garden is now the Island\./, { timeout: 30_000 });
  // (D-192: the demo coach is gone, so the note no longer points to it)
  await expect(moved).not.toContainText('coach');
  // no introduction for anything it already had
  await expect(page.getByTestId('intro-note')).toHaveCount(0);
  expect(await disclosure(page)).toMatchObject({ origin: 'kept', moved: 'due' });
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-shell-kept.png` });
  await moved.getByRole('button', { name: 'OK' }).click();
  await expect(moved).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(5000);
  await expect(page.getByTestId('moved-note')).toHaveCount(0);
  await expect(page.getByTestId('intro-note')).toHaveCount(0);
  expect((await disclosure(page)).moved).toBe('seen');
  // the island the note names is there
  await expect(page.getByRole('link', { name: 'Island' })).toBeVisible();
});
