/**
 * Flavor pass, shell — the demo coach left the tab bar but stays reachable (Settings → Help, and Today's brain dump),
 * as "Talk it through" with Mallow speaking: still a labelled demo, the crisis numbers unchanged. The HUD's details
 * sheet says the numbers the HUD no longer shows. On the short phone, a toast and Mallow's line take turns.
 */
import { expect, test } from '@playwright/test';
import { SHOW_EVERYTHING } from './helpers';
import { newGarden, ny, openSeeded, TZ } from './shellSeed';

test.use({ timezoneId: TZ });

const garden = () => ({ ...newGarden([1, 2]), ...SHOW_EVERYTHING });

test('the HUD details sheet: days showed up, the next form, the level', async ({ page }) => {
  await openSeeded(page, garden(), ny(3, 10));
  await page.getByRole('button', { name: 'Show growth details' }).click();
  const sheet = page.getByRole('dialog', { name: 'Mallow · Sprout' });
  await expect(sheet).toBeVisible();
  const rows = sheet.getByTestId('hud-details');
  await expect(rows).toContainText('Days showed up2');
  // (arc batch: Budling comes on the 3rd day showed up; the next islet shows at any form)
  await expect(rows).toContainText('Next formBudling, after 1 more day showed up');
  await expect(rows).toContainText('Next isletAfter 58 more days showed up');
  await expect(rows).toContainText('Level1');
  await expect(rows).toContainText('Dewdrops');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-shell-details.png` });
  await sheet.getByRole('button', { name: 'Close' }).click();
  await expect(sheet).toHaveCount(0);
});

test('Talk it through: from Today’s brain dump and from Settings → Help; the demo label and crisis numbers', async ({ page }) => {
  await openSeeded(page, garden(), ny(3, 10));
  await page.getByRole('button', { name: /^Brain dump/ }).click();
  const dump = page.getByRole('dialog', { name: 'Brain dump' });
  await dump.getByRole('button', { name: 'Talk it through (demo, offline)' }).click();
  await expect(page).toHaveURL(/\/coach$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Talk it through' })).toBeVisible();
  await expect(page.getByText('Demo coach · offline, no AI', { exact: true })).toBeVisible();
  // no tab is lit here (the coach isn't a tab); Back returns
  await expect(page.getByRole('navigation', { name: 'Main' }).locator('[aria-current="page"]')).toHaveCount(0);
  await page.getByLabel('Message Mallow').fill('I have an emergency');
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByRole('link', { name: /Call or text 988/ })).toBeVisible();
  await page.getByRole('button', { name: 'Back' }).click();
  await expect(page).toHaveURL(/\/$/);
  // Settings → Help
  await page.getByRole('link', { name: 'Settings' }).click();
  const help = page.getByRole('region', { name: 'Help', exact: true });
  await help.getByRole('link', { name: /Talk it through \(demo, offline\)/ }).click();
  await expect(page).toHaveURL(/\/coach$/);
  // Support's crisis numbers stay where they were
  await page.goto('/support');
  await expect(page.getByText(/988/).first()).toBeVisible();
});

test('the short phone’s lane: a step’s toast first, then Mallow’s line, never both over the face', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'the speech chip lives on short phones (the mobile project is 390×664)');
  // (a Budling: today's step is the third day, and Blossom is at seven, so no evolution cinematic takes the lane)
  await openSeeded(page, { ...newGarden([1, 2], {}, { stage: 2 }), ...SHOW_EVERYTHING }, ny(3, 10));
  await page.waitForFunction(() => !!(window as unknown as { __TC_MOMENTS__?: unknown }).__TC_MOMENTS__, null, { timeout: 30_000 });
  await page.waitForTimeout(3000);
  // (b4/home: the resting sheet's one row is the next step; a row further down would open the sheet, where lines hide)
  await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
  const toast = page.locator('[data-toast]').filter({ hasText: 'Undo' });
  await expect(toast).toBeVisible();
  // while the toast is there, the line waits (screen readers already heard it)
  await expect(page.locator('[data-chip]')).toHaveCount(0);
  const heard = await page.locator('p.sr-only[aria-live="polite"]').first().textContent();
  expect(heard?.length).toBeGreaterThan(0);
  await expect(toast).toHaveCount(0, { timeout: 10_000 });
  const chip = page.locator('[data-chip]');
  await expect(chip).toHaveText(heard!);
  const box = (await chip.boundingBox())!;
  const hud = (await page.locator('#tc-hud').boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(hud.y + hud.height);
});
