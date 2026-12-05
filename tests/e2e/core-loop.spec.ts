/**
 * Core loop through real input: intro → onboarding → three slow breaths to hatch
 * (hold to breathe, "Tap instead") → first-run tour → complete a habit (XP exactly
 * once, undo reverts) → demo on its 30th day showed up → evolution cinematic → Blossom (arc batch: Blossom at 30).
 */
import { expect, test, type Page } from '@playwright/test';
import { breathe, finishTour, onboardingStatus, skipIntro, skipSplash, skipTour } from './helpers';

const shot = (page: Page, name: string) =>
  page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-${name}.png` });

/** Total XP as saved (the HUD shows days showed up, not XP, since D-048). */
async function readXp(page: Page): Promise<number> {
  return page.evaluate(() => {
    const raw = localStorage.getItem('tc.progress.v1');
    return raw ? Number((JSON.parse(raw) as { state: { xpTotal?: number } }).state.xpTotal ?? Number.NaN) : Number.NaN;
  });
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
  await expect(page.getByRole('heading', { name: 'Welcome to Mallow Days' })).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();

  await expect(page.getByRole('progressbar', { name: 'Step 1 of 7' })).toBeVisible();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByRole('button', { name: 'Nice to meet you, Sam!' }).click();
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  // calm batch: the optional "What helps you?" step (nothing picked changes nothing)
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  // Suggestions are tailored to the goal: self-care pre-picks water, labelled by when and how long.
  const water = page.getByRole('button', { name: /Drink a glass of water/ });
  await expect(water).toHaveAttribute('aria-pressed', 'true');
  await expect(water).toContainText('Morning · 1 min');
  await page.getByRole('button', { name: 'Plant 1 habit' }).click();
  // Enter names the companion.
  await page.getByLabel('Companion name').fill('Mochi');
  await page.getByLabel('Companion name').press('Enter');

  // Three slow breaths. Letting go early costs nothing…
  const ring = page.getByRole('button', { name: 'Hold to breathe in' });
  await expect(ring).toBeVisible();
  const box = (await ring.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1_200);
  await page.mouse.up();
  await expect(page.getByText('Take your time', { exact: true })).toBeVisible();
  await expect(onboardingStatus(page)).toHaveText('Take your time.');
  // …a full hold-and-release is one breath…
  await breathe(page);
  await expect(onboardingStatus(page)).toHaveText('1 of 3 breaths');
  await shot(page, '01-hatch-breath');
  // …and "Tap instead" counts one breath per tap.
  await page.waitForTimeout(1_600);
  await page.getByRole('button', { name: 'Tap instead' }).click();
  await expect(onboardingStatus(page)).toHaveText('2 of 3 breaths');
  await page.getByRole('button', { name: 'Tap instead' }).click();
  await expect(page.getByRole('heading', { name: 'Here it comes…' })).toBeVisible();
  // Back during the cinematic stays with the hatching seed (never the Name step behind a Sprout).
  await page.goBack();
  await expect(page).toHaveURL(/step=hatch/);
  await page.waitForTimeout(1_000);
  await shot(page, '02-hatch-burst');
  await expect(page.getByRole('heading', { name: 'Meet Mochi!' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText('Hi Sam! I’m Mochi.')).toBeVisible();
  await expect(onboardingStatus(page)).toHaveText('It hatched! Meet Mochi.');
  await page.waitForTimeout(900);
  await shot(page, '03-hatch-reveal');
  await page.getByRole('button', { name: 'Let’s grow together' }).click();

  // Home: the first-run tour walks its spotlights once (day one: the next step and care — flavor pass).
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
  // The first step after the hatch packs a little bag for a trip, and says when Mochi is back (trips batch). Hatching
  // was step one of two, so it also fills the Sunbeam: the postcard rides in the bag, home with the story.
  // Flavor pass: trips are shown from the second day, so once the trips track consults its gate (shell's
  // features/disclosure) day one packs no bag; until then this branch still packs it.
  const gated = await page.evaluate(() => ((window as unknown as { __TC_DISCLOSURE__?: { asked: () => string[] } }).__TC_DISCLOSURE__?.asked() ?? []).includes('trips'));
  const packing = page.getByRole('dialog', { name: 'Mochi packed a little bag!' });
  if (!gated) {
    await expect(packing).toBeVisible({ timeout: 10_000 });
    await expect(packing).toContainText(/Back (by lunchtime|this afternoon|this evening|by morning) with a story for you\./);
    await expect(packing).toContainText('There’s a postcard in the bag, just for you.');
    await shot(page, '05-packing');
    await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
    await expect(packing).toHaveCount(0);
    await expect(page.getByText('Mochi packed a little bag').first()).toBeVisible();
  } else {
    await page.waitForTimeout(2500);
    await expect(packing).toHaveCount(0);
    // (a full Sunbeam's postcard may still have its own card: close whatever opened)
    for (let i = 0; i < 2 && (await page.getByRole('dialog').count()); i += 1) await page.keyboard.press('Escape');
  }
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

test('demo → day 30 showed up → evolution cinematic → Blossom', async ({ page }) => {
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await page.waitForTimeout(600);
  // The demo Budling showed up on 29 earlier days; today's first tiny step is day 30 (arc batch: Blossom comes at 30;
  // the HUD's bar says it to screen readers; its details sheet in words — flavor pass).
  await expect(page.getByRole('progressbar', { name: 'Growth: 29 of 30 days showed up toward Blossom' })).toBeVisible();
  const xpBefore = await readXp(page);
  await page.getByRole('button', { name: 'Complete Make the bed' }).last().click();
  await page.waitForTimeout(700);
  expect(await readXp(page)).toBe(xpBefore + 10);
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
