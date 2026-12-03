/**
 * Arc batch — the year-long forms: Budling 3 · Blossom 30 · Starbloom 120 · Prism Guardian 300 days showed up. A save
 * from before this batch (progress v3) loads with its form; a form due by the new numbers plays its evolution on Home,
 * and the growth details then say how many more days the next form and the next islet need. An older, faster Prism
 * Guardian keeps its form. Seeded saves, pinned clock (UTC).
 */
import { expect, test, type Page } from '@playwright/test';
import { arcEntries, openArc, progressSaved } from './arcSeed';

test.use({ timezoneId: 'UTC' });

const NOW = new Date('2026-12-03T10:00:00Z');
const YESTERDAY = '2026-12-02';
const MONDAY = '2026-11-30';

async function evolves(page: Page, form: string, stage: number) {
  await expect(page.getByText(/is growing…/)).toBeVisible({ timeout: 30_000 });
  const heading = page.getByRole('heading', { name: /evolved into/ });
  await expect(heading).toBeVisible({ timeout: 20_000 });
  await expect(heading).toContainText(form);
  const wonderful = page.getByRole('button', { name: 'Wonderful!' });
  // (the reveal springs in: wait for it to settle before pressing, as a person would)
  await page.waitForTimeout(800);
  await wonderful.click();
  await expect.poll(async () => (await progressSaved(page)).stage, { timeout: 15_000 }).toBe(stage);
  await expect(page.getByText(`· ${form}`).first()).toBeVisible();
}

async function details(page: Page) {
  await page.getByRole('button', { name: 'Show growth details' }).click();
  const sheet = page.getByTestId('hud-details');
  await expect(sheet).toBeVisible();
  return sheet;
}

test('31 days showed up as a Budling: Blossom is due by the new numbers and plays on Home', async ({ page }) => {
  await openArc(page, arcEntries({ days: 31, lastDay: YESTERDAY, stage: 2, lastActiveDay: YESTERDAY, weekCardWeek: MONDAY }), NOW);
  await evolves(page, 'Blossom', 3);
  expect(await progressSaved(page)).toMatchObject({ stage: 3, pendingEvolution: null });
  const sheet = await details(page);
  await expect(sheet).toContainText('Days showed up31');
  await expect(sheet).toContainText('Next formStarbloom, after 89 more days showed up');
  await expect(sheet).toContainText('Next isletAfter 29 more days showed up');
});

test('121 days as a Blossom grows into a Starbloom', async ({ page }) => {
  await openArc(page, arcEntries({ days: 121, lastDay: YESTERDAY, stage: 3, islets: ['tea-islet', 'star-well'], lastActiveDay: YESTERDAY, weekCardWeek: MONDAY }), NOW);
  await evolves(page, 'Starbloom', 4);
  const sheet = await details(page);
  await expect(sheet).toContainText('Next formPrism Guardian, after 179 more days showed up');
  await expect(sheet).toContainText('Next isletAfter 34 more days showed up');
});

test('301 days as a Starbloom grows into Prism Guardian, with every islet already here', async ({ page }) => {
  const six = ['lantern-rock', 'tea-islet', 'chime-arch', 'cloud-orchard', 'bell-meadow', 'star-well'];
  await openArc(page, arcEntries({ days: 301, lastDay: YESTERDAY, stage: 4, islets: six, lastActiveDay: YESTERDAY, weekCardWeek: MONDAY }), NOW);
  await evolves(page, 'Prism Guardian', 5);
  const sheet = await details(page);
  await expect(sheet).toContainText('FormPrism Guardian, fully grown');
  await expect(sheet).toContainText('Next isletEvery islet is here');
});

test('a Prism Guardian grown under the older schedule (45 days) keeps its form; nothing evolves', async ({ page }) => {
  await openArc(page, arcEntries({ days: 45, lastDay: YESTERDAY, stage: 5, lastActiveDay: YESTERDAY, weekCardWeek: MONDAY }), NOW);
  await expect(page.getByText('· Prism Guardian').first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(5000);
  await expect(page.getByText(/is growing…/)).toHaveCount(0);
  expect(await progressSaved(page)).toMatchObject({ stage: 5, pendingEvolution: null });
  const sheet = await details(page);
  await expect(sheet).toContainText('FormPrism Guardian, fully grown');
  await expect(sheet).toContainText('Next isletAfter 15 more days showed up');
});
