/**
 * Onboarding's optional "What helps you?" step (calm batch), through the real app on both projects: it follows the
 * goals, each choice has one literal line, "Continue" sets the settings (Calm mode, Simplified mode, quiet sound) and
 * the preferences, the next step shows the result, and "Skip" changes nothing.
 */
import { expect, test, type Page } from '@playwright/test';
import { skipIntro, skipSplash } from './helpers';
import { saved } from './momentsSeed';

async function toHelpsStep(page: Page) {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await expect(page).toHaveURL(/step=helps/);
}

test('"What helps you?" sets Calm mode, Simplified mode and quiet sound', async ({ page }) => {
  await toHelpsStep(page);
  await expect(page.getByText('You can change these anytime in Settings.')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Step 3 of 7' })).toBeVisible();
  for (const name of ['Fewer surprises', 'Calm visuals', 'One thing at a time', 'Quiet sounds', 'Timers help me']) {
    const chip = page.getByRole('button', { name: new RegExp(`^${name}`) });
    await expect(chip).toHaveAttribute('aria-pressed', 'false');
    await chip.click();
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('button', { name: 'Continue' }).click();
  // the style step shows what was picked
  await expect(page.getByRole('heading', { name: 'How should it feel?' })).toBeVisible();
  await expect(page.getByRole('radio', { name: /Simplified/ })).toHaveAttribute('aria-checked', 'true');
  const settings = await saved(page, 'tc.settings.v1');
  expect(settings.calm).toEqual({ lowStim: true, fewerSurprises: true });
  expect(settings.experience).toBe('simplified');
  expect(settings.sound).toMatchObject({ master: 0.4, ambient: false });
  expect(await saved(page, 'tc.prefs.v1')).toMatchObject({ shortSteps: false, timers: true });
  expect(await page.evaluate(() => document.documentElement.dataset.calm)).toBe('low');
  // Back shows the choices as they are now
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page.getByRole('button', { name: /^Calm visuals/ })).toHaveAttribute('aria-pressed', 'true');
});

test('"Skip" changes nothing', async ({ page }) => {
  await toHelpsStep(page);
  await page.getByRole('button', { name: /^Fewer surprises/ }).click();
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('heading', { name: 'How should it feel?' })).toBeVisible();
  const settings = await saved(page, 'tc.settings.v1');
  expect(settings?.calm ?? { lowStim: false, fewerSurprises: false }).toEqual({ lowStim: false, fewerSurprises: false });
  expect(await saved(page, 'tc.prefs.v1')).toBeUndefined();
});
