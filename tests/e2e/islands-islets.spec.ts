/**
 * Islets (islands batch; arc batch: they keep their own schedule in days showed up at any form — 60, 90, 155, 190, 225,
 * 255): the islet at 60 days showed up arrives on the next open — a card while it rises by the island and Home's
 * camera looks at it — then the next one counts in days you show up. The day the threshold is reached it is "on its
 * way tonight". Before the last form the HUD's bar keeps the next form; the details and the journal show the islets.
 * Seeded saves, pinned clock (UTC).
 */
import { expect, test } from '@playwright/test';
import { addDays, islands, openSeeded, seedEntries, TODAY } from './islands-seed';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

test('the 60-day islet arrives on the next open, rises by the island, and the HUD shows the next one', async ({ page }) => {
  await openSeeded(page, seedEntries({ days: 60, stage: 5 }));
  const card = page.getByRole('dialog').filter({ hasText: 'A new islet' });
  await expect(card).toBeVisible({ timeout: 30_000 });
  await expect(card).toContainText('A little islet drifted close in the night — and someone built a bridge!');
  // the 3D islet is there, and while the card is up Home looks at it: it lands on screen, clear of the card
  await page.waitForTimeout(2600);
  const during = await islands(page);
  expect(during.islets).toHaveLength(1);
  const shot = during.islets[0]!.screen;
  expect(shot.z).toBeLessThan(1);
  expect(shot.x).toBeGreaterThan(0.05);
  expect(shot.x).toBeLessThan(0.95);
  const cardTop = (await card.locator('section').boundingBox())!.y / page.viewportSize()!.height;
  const cardLeft = (await card.locator('section').boundingBox())!.x / page.viewportSize()!.width;
  // phones: above the card; wide screens: left of it
  expect(shot.y < cardTop || shot.x < cardLeft).toBe(true);
  await card.getByRole('button', { name: 'Lovely!' }).click();
  await expect(card).toHaveCount(0);
  // the next islet, counted in days you show up (never days missed)
  // (flavor pass, shell: the HUD shows no numbers; its details sheet says them)
  // (a Prism Guardian from the older schedule: its HUD bar follows the islets; arc batch: the next is at 90)
  await expect(page.getByRole('progressbar', { name: 'Growth: 60 of 90 days showed up toward the next islet' })).toBeVisible();
  await page.getByRole('button', { name: 'Show growth details' }).click();
  await expect(page.getByTestId('hud-details')).toContainText('Next isletAfter 30 more days showed up');
  await page.keyboard.press('Escape');
  // saved as shown: the next open doesn't bring the card again, and the islet stays
  await page.reload();
  await page.waitForTimeout(4000);
  await expect(page.getByRole('dialog').filter({ hasText: 'A new islet' })).toHaveCount(0);
  expect((await islands(page)).islets).toHaveLength(1);
  // the journal's Forms page lists it, with the day it arrived, and the next one as one plain line (journal track:
  // only what was found, no "1 of 6")
  await openIsland(page, 'forms');
  const shelf = page.getByRole('region', { name: 'Islets' });
  await expect(shelf.getByRole('listitem')).toHaveCount(1);
  await expect(shelf).not.toContainText('of 6');
  await expect(shelf).toContainText('Arrived Dec 3');
  await expect(shelf).toContainText('Next islet: after 30 more days you show up.');
});

test('the day the threshold is reached, the islet is on its way tonight (no card yet)', async ({ page }) => {
  await openSeeded(page, seedEntries({ days: 60, lastDay: TODAY, stage: 5 }));
  await expect(page.getByRole('progressbar', { name: 'A new islet drifts close tonight' })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect((await islands(page)).islets).toHaveLength(0);
});

test('before the last form the HUD keeps the next form; the islets have their own line in the details and the journal', async ({ page }) => {
  await openSeeded(page, seedEntries({ days: 40, lastDay: addDays(TODAY, -1), stage: 4 }));
  await expect(page.getByRole('progressbar', { name: 'Growth: 40 of 300 days showed up toward Prism Guardian' })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(4000);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByText(/islet/i)).toHaveCount(0); // (Home itself names no islet)
  expect((await islands(page)).islets).toHaveLength(0);
  await page.getByRole('button', { name: 'Show growth details' }).click();
  await expect(page.getByTestId('hud-details')).toContainText('Next isletAfter 20 more days showed up');
  await page.keyboard.press('Escape');
  // (journal track: the next form is one plain line on the Forms page, never a locked card; the next islet too)
  await openIsland(page, 'forms');
  await expect(page.getByText('Mallow grows into a new form after 260 more days you show up.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Islets' })).toContainText('A little islet drifts close to the island after 20 more days you show up.');
});
