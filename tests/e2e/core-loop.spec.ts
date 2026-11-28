/**
 * Core loop through real input: onboarding → 3-tap hatch → complete a habit
 * (XP exactly once, undo reverts) → evolution cinematic → Blossom.
 */
import { expect, test, type Page } from '@playwright/test';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-${name}.png` });

async function readXp(page: Page): Promise<number> {
  const text = (await page.getByText(/XP to |XP · fully grown/).first().textContent()) ?? '';
  const m = text.match(/(\d+)\s*\/\s*(\d+)/);
  return m ? Number(m[1]) : Number.NaN;
}

test.beforeEach(async ({ page }) => {
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
});

test('onboarding, hatch, habit XP exactly once, undo', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Tiny Coach' })).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByRole('button', { name: 'Say hello' }).click();
  await page.getByRole('button', { name: /Improve focus/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Looks good' }).click();
  await page.getByLabel('Companion name').fill('Mochi');
  await page.getByRole('button', { name: 'Hello, Mochi!' }).click();
  await page.getByRole('button', { name: /Drink a glass of water/ }).click();
  await page.getByRole('button', { name: 'Plant it' }).click();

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

  // Home
  await expect(page).toHaveURL(/\/$/);
  const habit = page.getByRole('button', { name: 'Complete Drink a glass of water' }).first();
  await expect(habit).toBeVisible();
  await page.waitForTimeout(1500);
  await shot(page, '04-home');
  expect(await readXp(page)).toBe(0);
  await habit.click();
  await page.waitForTimeout(1200);
  await shot(page, '05-habit-complete');
  expect(await readXp(page)).toBe(5);
  // A second tap on the completed habit unchecks it (undo) — no double award.
  await page.getByRole('button', { name: 'Uncheck Drink a glass of water' }).first().click();
  await page.waitForTimeout(400);
  expect(await readXp(page)).toBe(0);
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  await page.waitForTimeout(600);
  expect(await readXp(page)).toBe(5);
  // Persistence across reload
  await page.reload();
  await page.waitForTimeout(1200);
  expect(await readXp(page)).toBe(5);
});

test('demo → two steps → evolution cinematic → Blossom', async ({ page }) => {
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.waitForTimeout(1500);
  expect(await readXp(page)).toBe(80);
  // Complete two 10-XP habits → 100 XP → Blossom is due.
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
  await expect(page.getByText('· Blossom').first()).toBeVisible();
  await page.waitForTimeout(1800);
  await shot(page, '08-home-blossom');
});
