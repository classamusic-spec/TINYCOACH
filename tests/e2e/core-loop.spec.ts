/**
 * Core loop through real input: intro → onboarding → 3-tap hatch → first-run
 * tour → complete a habit (XP exactly once, undo reverts) → evolution
 * cinematic → Budling (the first evolution).
 */
import { expect, test, type Page } from '@playwright/test';
import { finishTour, skipIntro, skipSplash, skipTour } from './helpers';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-${name}.png` });

async function readXp(page: Page): Promise<number> {
  const text = (await page.getByText(/XP to |XP · fully grown/).first().textContent()) ?? '';
  const m = text.match(/(\d+)\s*\/\s*(\d+)/);
  return m ? Number(m[1]) : Number.NaN;
}

test.beforeEach(async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
});

test('onboarding, hatch, habit XP exactly once, undo', async ({ page }) => {
  // Intro carousel: three slides, then the welcome card.
  await expect(page.getByRole('heading', { name: 'A tiny friend for tiny steps' })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('heading', { name: /forms to discover/ })).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Get started' }).click();
  await expect(page.getByRole('heading', { name: 'Tiny Coach' })).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();

  await expect(page.getByRole('progressbar', { name: 'Step 1 of 6' })).toBeVisible();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByRole('button', { name: 'Nice to meet you, Sam!' }).click();
  await page.getByRole('button', { name: /Practice self-care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  // Suggestions are tailored to the goal: self-care pre-picks water.
  await expect(page.getByRole('button', { name: /Drink a glass of water/ })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Plant 1 habit' }).click();
  await page.getByLabel('Companion name').fill('Mochi');
  await page.getByRole('button', { name: 'Hello, Mochi!' }).click();

  const tap = page.getByRole('button', { name: 'Tap the seed' });
  await tap.click();
  await page.waitForTimeout(450);
  await tap.click();
  await page.waitForTimeout(450);
  await shot(page, '01-hatch-cracking');
  await tap.click();
  await page.waitForTimeout(1400);
  await shot(page, '02-hatch-burst');
  await expect(page.getByRole('heading', { name: 'Meet Mochi!' })).toBeVisible({ timeout: 20_000 });
  await page.waitForTimeout(900);
  await shot(page, '03-hatch-reveal');
  await page.getByRole('button', { name: 'Let’s grow together' }).click();

  // Home: the first-run tour walks the three spotlights once.
  await expect(page).toHaveURL(/\/$/);
  await finishTour(page);
  // The name from onboarding greets you on Home (greeting text depends on the time of day).
  await expect(page.getByText(/, Sam$/).first()).toBeVisible();
  const habit = page.getByRole('button', { name: 'Complete Drink a glass of water' }).first();
  await expect(habit).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '04-home');
  // Hatching was the first tiny step: +5 XP before any habit.
  expect(await readXp(page)).toBe(5);
  await habit.click();
  // Hatching was step one of two, so this first real habit fills the Sunbeam: the first postcard arrives.
  const postcard = page.getByRole('dialog').filter({ hasText: 'Keep it' });
  await expect(postcard).toBeVisible({ timeout: 10_000 });
  await shot(page, '05-first-postcard');
  await postcard.getByRole('button', { name: 'Keep it' }).click();
  await expect(postcard).toHaveCount(0);
  expect(await readXp(page)).toBe(10);
  // A second tap on the completed habit unchecks it (undo) — no double award.
  await page.getByRole('button', { name: 'Uncheck Drink a glass of water' }).first().click();
  await page.waitForTimeout(400);
  expect(await readXp(page)).toBe(5);
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  await page.waitForTimeout(600);
  expect(await readXp(page)).toBe(10);
  // Persistence across reload — and the tour never comes back.
  await page.reload();
  await page.waitForTimeout(1800);
  expect(await readXp(page)).toBe(10);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('demo → two steps → evolution cinematic → Budling', async ({ page }) => {
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await page.waitForTimeout(600);
  expect(await readXp(page)).toBe(80);
  // Complete two 10-XP habits → 100 XP → Budling is due.
  for (const name of ['Make the bed', 'Stretch for 2 minutes']) {
    await page.getByRole('button', { name: `Complete ${name}` }).last().click();
    await page.waitForTimeout(700);
  }
  expect(await readXp(page)).toBeGreaterThanOrEqual(0);
  await expect(page.getByText(/is growing…/)).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1600);
  await shot(page, '06-evolution-charging');
  await expect(page.getByRole('heading', { name: /evolved into/ })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(1000);
  await shot(page, '07-evolution-reveal');
  await page.getByRole('button', { name: 'Wonderful!' }).click();
  await expect(page.getByText('· Budling').first()).toBeVisible();
  await page.waitForTimeout(1800);
  await shot(page, '08-home-budling');
});
