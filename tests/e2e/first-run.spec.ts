/**
 * First-run polish: brand splash (once per session), swipeable intro, the welcome card (a nudge before the
 * tick, the Terms in a sheet), history-aware Back (even after a reload), and the Home tour that only ever
 * shows once.
 */
import { expect, test } from '@playwright/test';
import { skipIntro, skipSplash, skipTour } from './helpers';

test('splash shows once per session and lifts by itself', async ({ page }) => {
  await page.goto('/welcome');
  const splash = page.getByRole('status', { name: 'Loading Mallow Days' });
  await expect(splash).toBeVisible();
  await expect(splash).toHaveCount(0, { timeout: 8_000 });
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible();
  await page.reload();
  await page.waitForTimeout(400);
  await expect(page.getByRole('status', { name: 'Loading Mallow Days' })).toHaveCount(0);
});

test('intro: dots, swipe and skip all reach the welcome card', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  const carousel = page.getByRole('region', { name: 'Welcome to Mallow Days' });
  await expect(carousel.getByRole('heading', { name: 'A tiny friend for tiny steps' })).toBeVisible();
  // Swipe left moves to the next slide.
  const box = (await carousel.getByRole('group').boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.15, box.y + box.height / 2, { steps: 10 });
  await page.mouse.up();
  await expect(carousel.getByRole('heading', { name: /forms to discover/ })).toBeVisible();
  // The Sprout in colour, the later forms still a surprise.
  await expect(carousel.getByRole('img', { name: /The Sprout comes first, then four more forms to discover/ })).toBeVisible();
  // Dots jump straight to a slide.
  await page.getByRole('tab', { name: /Kind by design/ }).click();
  await expect(carousel.getByRole('heading', { name: 'No streaks. No guilt.' })).toBeVisible();
  await expect(carousel).toContainText('Care is just for fun. Your companion is always okay.');
  await expect(page.getByRole('button', { name: 'Get started' })).toBeVisible();
  await skipIntro(page);
  // Back returns to the intro.
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(carousel).toBeVisible();
});

test('welcome: Begin nudges until the box is ticked, and the Terms open in a sheet that keeps the tick', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  const begin = page.getByRole('button', { name: 'Begin' });
  await expect(begin).toHaveAttribute('aria-disabled', 'true');
  // A tap before ticking is a gentle nudge, not a dead button (it's aria-disabled, so force the tap).
  await begin.click({ force: true });
  await expect(page.getByText('Tick the box first, then tap Begin.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Welcome to Mallow Days' })).toBeVisible();
  // Reading the Terms never leaves onboarding, so the tick survives.
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Terms', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Terms of Service' });
  await expect(sheet).toBeVisible();
  await expect(page).toHaveURL(/\/welcome\?step=welcome$/);
  await sheet.getByRole('button', { name: 'Done' }).click();
  await expect(sheet).toHaveCount(0);
  await expect(page.getByRole('checkbox')).toBeChecked();
  await begin.click();
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeFocused();
});

test('Back after a reload still walks back through the steps', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: 'Continue' }).click();
  // (calm batch: "What helps you?" follows the goals)
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  // The in-app Back pops to the previous step's history entry…
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/step=goals/);
  // …so the browser's Back keeps going instead of landing on a duplicate.
  await page.goBack();
  await expect(page).toHaveURL(/step=you/);
  await expect(page.getByRole('heading', { name: 'What should we call you?' })).toBeVisible();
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
