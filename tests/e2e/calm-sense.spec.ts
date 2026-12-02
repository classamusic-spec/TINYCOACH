/**
 * The sensory check-in (calm batch), through the real app on both projects: after a mood check-in, "How is it around
 * you right now?" — the answer is saved with the entry as a fact; "Too bright" offers "Dim the screen", whose
 * "Do it now" dims for this session (said, with an Undo) and runs a short guided reset; "Add to today" puts a reset on
 * Home's Today list, where "Do it now" opens it again. The check-in is the day's first step: its packing card is closed.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, saved } from './momentsSeed';
import { calmSave, NOW, TZ } from './calmSeed';

test.use({ timezoneId: TZ });

async function checkIn(page: Page) {
  await openSeeded(page, NOW, calmSave(), '/mood');
  await page.getByRole('radio', { name: 'Calm' }).click();
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await expect(page.getByRole('heading', { name: 'How is it around you right now?' })).toBeVisible();
}

async function closePacking(page: Page) {
  const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 15_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
}

test('"Too bright" → "Dim the screen" → "Do it now": dimmed for this session, said, undone', async ({ page }) => {
  await checkIn(page);
  await page.getByRole('radio', { name: 'Too bright' }).click();
  await expect(page.getByText('Saved with today’s check-in.')).toBeVisible();
  expect((await saved(page, 'tc.mood.v1')).entries[0]).toMatchObject({ mood: 'calm', sense: 'bright' });
  const dim = page.getByRole('listitem').filter({ hasText: 'Dim the screen' });
  await expect(dim).toContainText('Turns on Low stimulation and the dark theme until you close the app.');
  await dim.getByRole('button', { name: 'Do it now' }).click();

  const guide = page.getByRole('alertdialog', { name: 'Dim the screen' });
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('The dark theme and Low stimulation are on until you close the app.');
  expect(await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.calm])).toEqual(['dark', 'low']);
  // never saved: the person's own settings stay
  expect((await saved(page, 'tc.settings.v1')).theme).toBe('light');
  // a reload in this tab keeps it dim from the first paint
  await guide.getByRole('button', { name: 'Done for now' }).click();
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await page.goto('/settings');
  const note = page.getByRole('region', { name: 'Calm mode' }).getByText('The screen is dimmed until you close the app.');
  await expect(note).toBeVisible();
  await page.getByRole('region', { name: 'Calm mode' }).getByRole('button', { name: 'Undo' }).click();
  await expect(note).toHaveCount(0);
  expect(await page.evaluate(() => [document.documentElement.dataset.theme, document.documentElement.dataset.calm])).toEqual(['light', 'off']);
});

test('"Add to today" puts a reset on Home’s Today list; "Do it now" there opens the guided reset', async ({ page }) => {
  await checkIn(page);
  await page.getByRole('radio', { name: 'Too loud' }).click();
  const breathe = page.getByRole('listitem').filter({ hasText: 'Breathe with Mallow for 1 minute' });
  await breathe.getByRole('button', { name: 'Add to today' }).click();
  await expect(breathe).toContainText('Added to Today on Home.');
  expect((await saved(page, 'tc.prefs.v1')).today).toEqual({ day: '2026-12-09', ideas: ['breathe'] });

  // back to Home in the app (the check-in's packing card waits for Home)
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/$/);
  await closePacking(page);
  const reset = page.getByTestId('calm-reset-note');
  await expect(reset).toContainText('From your check-in');
  await expect(reset).toContainText('Breathe with Mallow for 1 minute');
  await reset.getByRole('button', { name: 'Do it now' }).click();
  const guide = page.getByRole('alertdialog', { name: 'Breathe with Mallow for 1 minute' });
  await expect(guide).toBeVisible();
  await expect(guide).toContainText('Breathe in while the circle grows.');
  await guide.getByRole('button', { name: 'Done for now' }).click();
  await expect(guide).toHaveCount(0);
  // stopped early: it stays on today's list (nothing is lost); Remove takes it off
  await expect(reset).toBeVisible();
  await reset.getByRole('button', { name: 'Remove' }).click();
  await expect(reset).toHaveCount(0);
});

test('"Skip" saves nothing about the surroundings', async ({ page }) => {
  await checkIn(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { name: 'How is it around you right now?' })).toHaveCount(0);
  expect((await saved(page, 'tc.mood.v1')).entries[0].sense).toBeUndefined();
});
