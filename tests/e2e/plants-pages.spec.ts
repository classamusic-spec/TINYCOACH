/**
 * Plants (flavor pass) on screen: the Today row's plant chip (a spoken name, no numbers); the habit page's plant
 * header ("Its plant: young birch · leafy", "9 days done"); "Show me on the island" — Home's camera frames that plant
 * inside the free band, holds it, then lets go; the Plants page lists every plant and frames one from the Island
 * screen (the Garden view today).
 */
import { expect, test } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { band, plantsDiag, plantsSeed } from './plantsSeed';

test.use({ timezoneId: 'UTC' });

// (12 days showed up: Blossom, so no evolution is waiting to play)
const SEED = plantsSeed({
  days: 12,
  stage: 3,
  env: 'env-meadow',
  habits: [
    { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 9 },
    { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 0 },
  ],
});

test('the Today row and the habit page show the habit’s plant; Show me frames it on Home, then lets go', async ({ page }) => {
  await openSeeded(page, SEED);
  // the Today row: its plant by name, no numbers
  const chip = page.getByRole('img', { name: 'Its plant: young birch, leafy' });
  await expect(chip).toBeAttached({ timeout: 30_000 });
  await expect(page.getByRole('img', { name: 'Its plant: reed pond, seedling' })).toBeAttached();
  expect(await chip.textContent()).not.toMatch(/\d/);

  // the habit page
  await page.goto('/habits/h-walk');
  const header = page.getByTestId('habit-plant');
  await expect(header.getByRole('heading', { name: 'Its plant: young birch · leafy' })).toBeVisible();
  await expect(header).toContainText('9 days done');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-plants-habit-page.png` });

  // Show me on the island: Home's camera frames the plant inside the free band…
  await header.getByRole('button', { name: 'Show me on the island' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect.poll(async () => (await plantsDiag(page)).focus.active, { timeout: 15_000 }).toBe(true);
  expect((await plantsDiag(page)).focus.request).toEqual({ kind: 'plant', id: 'h-walk' });
  const b = await band(page);
  await expect
    .poll(
      async () => {
        const p = (await plantsDiag(page)).plants.find((x) => x.habitId === 'h-walk')!.screen;
        return p.x > b.left && p.x < b.right && p.y > b.top && p.y < b.bottom;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-plants-show-me.png` });
  // …holds it for a few seconds, then lets go (the request is cleared, so asking again is new)
  await expect.poll(async () => (await plantsDiag(page)).focus.active, { timeout: 12_000 }).toBe(false);
  expect((await plantsDiag(page)).focus.request).toBeNull();
});

test('the Plants page lists every plant with its days done, and Show me frames one from the Island screen', async ({ page }) => {
  await openSeeded(page, SEED, '/island/journal/plants'); // (lead, at merge: the journal's Plants page)
  const list = page.getByRole('region', { name: 'Plants' });
  const island = list.getByRole('region', { name: 'On the island' });
  await expect(island.getByRole('listitem')).toHaveCount(2);
  await expect(island).toContainText('Morning walk');
  await expect(island).toContainText('young birch · leafy · 9 days done');
  await expect(island).toContainText('Drink water');
  // (each part keeps its words together with no-break spaces: \s matches them)
  await expect(island).toContainText(/reed\spond\s·\sseedling\s·\sPlanted/);
  await expect(list).not.toContainText(/missed|streak/i);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-plants-page.png` });
  await island.getByRole('button', { name: 'Show me “Drink water” on the island' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'The camera shows the plant for “Drink water”.' })).toBeAttached();
  await expect.poll(async () => (await plantsDiag(page)).focus.active, { timeout: 15_000 }).toBe(true);
  const mobile = test.info().project.name === 'mobile';
  // the world shows above the sheet on a phone, left of the panel on a wide screen
  await expect
    .poll(
      async () => {
        const p = (await plantsDiag(page)).plants.find((x) => x.habitId === 'h-water')!.screen;
        return mobile ? p.y > 0.03 && p.y < 0.42 && p.x > 0.05 && p.x < 0.95 : p.x > 0.05 && p.x < 0.64 && p.y > 0.1 && p.y < 0.9;
      },
      { timeout: 8_000 },
    )
    .toBe(true);
});
