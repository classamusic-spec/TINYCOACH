/**
 * Tasks batch, onboarding: up to five first habits ("Pick for me" picks the three marked Suggested, "Show more" adds
 * shelves, a sixth is gently refused), planted and on Today after the hatch; and "Start with a routine" (untick any),
 * planted at the routine's time of day.
 */
import { expect, test, type Page } from '@playwright/test';
import { finishTour, skipIntro, skipSplash } from './helpers';
import type { SavedHabit } from './tasksSeed';

const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-tasks-${name}.png` });

const habits = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem('tc.habits.v1') ?? '{"state":{"habits":[]}}').state.habits as SavedHabit[]).map((h) => ({ title: h.title, timeOfDay: h.timeOfDay, steps: h.steps.length })));

async function toHabitsStep(page: Page) {
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  // calm batch: the optional "What helps you?" step follows the goals
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Pick 1–5 tiny habits' })).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
});

test('five first habits: Pick for me, Show more, a sixth gently refused; planted and on Today', async ({ page }) => {
  await toHabitsStep(page);
  await expect(page.getByText('You can change these anytime.')).toBeVisible();
  await expect(page.getByText('Suggested', { exact: true })).toHaveCount(3);
  await page.getByRole('button', { name: 'Pick for me' }).click();
  await expect(page.getByText('Picked 3 gentle tasks for you. Tap any to change it.')).toBeVisible();
  const picked = page.getByRole('button', { pressed: true });
  await expect(picked).toHaveCount(3);
  for (const name of [/Drink a glass of water/, /Take three slow breaths/, /Step outside/]) await expect(page.getByRole('button', { name, pressed: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await page.getByRole('region', { name: 'Food & meds' }).getByRole('button', { name: /Eat breakfast/ }).click();
  await page.getByRole('region', { name: 'Sensory & calm' }).getByRole('button', { name: /Dim the lights/ }).click();
  await page.getByRole('region', { name: 'Rest' }).getByRole('button', { name: /Lie down for 5 minutes/ }).click();
  await expect(page.getByText('Five is plenty to start. You can add more later.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Rest' }).getByRole('button', { name: /Lie down for 5 minutes/ })).toHaveAttribute('aria-pressed', 'false');
  await shot(page, 'onboarding-five');
  await page.getByRole('button', { name: 'Plant 5 habits' }).click();
  expect((await habits(page)).map((h) => h.title)).toEqual(['Drink a glass of water', 'Take three slow breaths', 'Step outside', 'Eat breakfast', 'Dim the lights']);
  expect((await habits(page)).every((h) => h.steps >= 2)).toBe(true);

  // name, three breaths (tapped), the reveal, Home
  await page.getByLabel('Companion name').fill('Mochi');
  await page.getByLabel('Companion name').press('Enter');
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Tap instead' }).click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByRole('heading', { name: 'Meet Mochi!' })).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Let’s grow together' }).click();
  await expect(page).toHaveURL(/\/$/);
  await finishTour(page);
  for (const title of ['Drink a glass of water', 'Take three slow breaths', 'Step outside', 'Eat breakfast', 'Dim the lights']) {
    await expect(page.getByRole('button', { name: `Complete ${title}` }).first()).toBeAttached();
  }
});

test('Start with a routine: untick one, and its tasks are planted at the routine’s time', async ({ page }) => {
  await toHabitsStep(page);
  await page.getByRole('button', { name: 'Start with a routine' }).click();
  const sheet = page.getByRole('dialog', { name: 'Start with a routine' });
  await expect(sheet.getByRole('region', { name: 'Every day' })).toBeVisible();
  await sheet.getByRole('button', { name: /^Wind-down/ }).click();
  const tasks = page.getByRole('dialog', { name: 'Wind-down' });
  await expect(tasks.getByRole('checkbox')).toHaveCount(4);
  await tasks.getByRole('checkbox', { name: /Put my phone away before bed/ }).click();
  await expect(tasks.getByRole('checkbox', { name: /Put my phone away before bed/ })).toHaveAttribute('aria-checked', 'false');
  await shot(page, 'onboarding-routine-sheet');
  await tasks.getByRole('button', { name: 'Pick these 3 tasks' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  const block = page.getByRole('region', { name: 'Wind-down routine' });
  await expect(block.getByRole('button', { pressed: true })).toHaveCount(3);
  await expect(page.getByText('Wind-down: 3 tasks picked.')).toBeVisible();
  await page.getByRole('button', { name: 'Plant 3 habits' }).click();
  await expect(page.getByLabel('Companion name')).toBeVisible();
  expect(await habits(page)).toEqual([
    { title: 'Dim the lights', timeOfDay: 'evening', steps: 2 },
    { title: 'Brush teeth', timeOfDay: 'evening', steps: 3 },
    { title: 'Put a glass of water by my bed', timeOfDay: 'evening', steps: 3 },
  ]);
});
