/**
 * First-run polish: brand splash (once per session), swipeable intro,
 * vine progress, and the Home tour that only ever shows once.
 */
import { expect, test } from '@playwright/test';
import { skipIntro, skipSplash, skipTour } from './helpers';

test('splash shows once per session and lifts by itself', async ({ page }) => {
  await page.goto('/welcome');
  const splash = page.getByRole('status', { name: 'Loading Tiny Coach' });
  await expect(splash).toBeVisible();
  await expect(splash).toHaveCount(0, { timeout: 8_000 });
  await expect(page.getByRole('region', { name: 'Welcome to Tiny Coach' })).toBeVisible();
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.getByRole('status', { name: 'Loading Tiny Coach' })).toHaveCount(0);
});

test('intro: dots, swipe and skip all reach the welcome card', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  const carousel = page.getByRole('region', { name: 'Welcome to Tiny Coach' });
  await expect(carousel.getByRole('heading', { name: 'A tiny friend for tiny steps' })).toBeVisible();
  // Swipe left moves to the next slide.
  const box = (await carousel.getByRole('group').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(carousel.getByRole('heading', { name: /forms to discover/ })).toBeVisible();
  // Dots jump straight to a slide.
  await page.getByRole('tab', { name: /Kind by design/ }).click();
  await expect(carousel.getByRole('heading', { name: 'No streaks. No guilt.' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await skipIntro(page);
  // Back returns to the intro.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(carousel).toBeVisible();
});

test('home tour: skipping is remembered across reloads', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await page.reload();
  await page.waitForTimeout(2_000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{}').state?.tutorialDone);
  expect(saved).toBe(true);
});
