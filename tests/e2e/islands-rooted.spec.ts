/**
 * Rooted habits (islands batch): a habit's 21st done day (any order, tiny versions count) brings a "took root" card
 * after the step's own feedback, and its plant grows in on the island's rim (checked through the 3D diagnostics);
 * the 66th brings "in bloom". The Garden lists rooted habits and gentle progress for the others. Seeded saves.
 */
import { expect, test, type Page } from '@playwright/test';
import { islands, openSeeded, seedEntries, TODAY, addDays, daysEnding } from './islands-seed';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration' };
const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', done: 9 };

async function completeWater(page: Page) {
  const check = page.getByRole('button', { name: 'Complete Drink water' }).last();
  await expect(check).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await check.click();
  // the step's own feedback comes first (its toast with Undo)
  await expect(page.getByText('Undo').first()).toBeVisible();
}

/** The day's first step packs Mallow's bag (trips): its card comes first, and a milestone card waits its turn. */
async function closePacking(page: Page) {
  const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
  await expect(packing).toBeVisible({ timeout: 15_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
}

test('a habit’s 21st day: after the step’s feedback it takes root, and its plant grows on the island', async ({ page }) => {
  await openSeeded(page, seedEntries({ days: 30, stage: 4, env: 'env-meadow', habits: [{ ...WATER, done: 20 }, READ] }));
  await completeWater(page);
  const card = page.getByRole('dialog', { name: '“Drink water” took root!' });
  // not over the step's own feedback…
  await page.waitForTimeout(1500);
  await expect(card).toHaveCount(0);
  // …nor over the packing card…
  await closePacking(page);
  // …then the card
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card).toContainText('21 days, in your own time.');
  const plants = (await islands(page)).plants;
  expect(plants).toEqual([expect.objectContaining({ habitId: 'h-water', species: 'reeds', spot: 0, bloom: false })]);
  await card.getByRole('button', { name: 'Wonderful' }).click();
  await expect(card).toHaveCount(0);
  // the plant is on the island (its spot on the rim; the Island screen's wide shot shows it)
  await openIsland(page, 'plants');
  await page.waitForTimeout(2500);
  const g = await islands(page);
  expect(g.plants).toHaveLength(1);
  expect(g.plants[0]!.shown).toBe(1);
  const p = g.plants[0]!.screen;
  expect(p.z).toBeLessThan(1);
  expect(p.x).toBeGreaterThan(0);
  expect(p.x).toBeLessThan(1);
  expect(p.y).toBeGreaterThan(0);
  expect(p.y).toBeLessThan(1);
  // the journal's Plants page: rooted first, gentle progress for the others (days done, never missed)
  const list = page.getByRole('region', { name: 'Rooted habits' });
  await expect(list).toContainText('Drink water');
  await expect(list).toContainText('Rooted');
  await expect(list).toContainText('21 of 66 days');
  await expect(list).toContainText('Read 5 pages');
  await expect(list).toContainText('9 of 21 days');
  await expect(list).not.toContainText(/missed/i);
  // once: back on Home, no card again
  await page.goto('/');
  await page.waitForTimeout(6000);
  await expect(page.getByRole('dialog', { name: /took root/ })).toHaveCount(0);
});

test('at 66 days the plant blooms, once', async ({ page }) => {
  const rootedOn = daysEnding(65, addDays(TODAY, -1))[20]!;
  await openSeeded(
    page,
    seedEntries({
      days: 70,
      stage: 5,
      habits: [{ ...WATER, done: 65 }, READ],
      // already rooted (its card was shown), and the first islet already found
      islands: { islets: [{ id: 'tea-islet', day: '2026-11-25' }], plants: [{ habitId: 'h-water', name: 'Drink water', species: 'reeds', spot: 0, rootedOn, bloomedOn: null }] },
    }),
  );
  await completeWater(page);
  await closePacking(page);
  const card = page.getByRole('dialog', { name: '“Drink water” is in bloom.' });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card).toContainText('66 days, in your own time.');
  await expect.poll(async () => (await islands(page)).plants[0]?.bloom).toBe(true);
  await card.getByRole('button', { name: 'Lovely!' }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(6000);
  await expect(page.getByRole('dialog', { name: /in bloom/ })).toHaveCount(0);
  expect((await islands(page)).plants[0]!.bloom).toBe(true);
});
