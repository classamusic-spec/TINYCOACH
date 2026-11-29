/**
 * Offline (V6 acceptance: "Game works offline after required assets are installed").
 * Runs against the PRODUCTION preview (service workers don't run in Vite dev):
 *   npm run build && npm run preview   →   TC_PREVIEW_URL=http://127.0.0.1:4173 npx playwright test offline
 */
import { expect, test } from '@playwright/test';

const PREVIEW = process.env.TC_PREVIEW_URL ?? 'http://127.0.0.1:4173';

test('Little Sprouts and the app shell load with the network off', async ({ page, context }) => {
  const up = await page.request.get(PREVIEW).then((r) => r.ok()).catch(() => false);
  test.skip(!up, `production preview not running at ${PREVIEW}`);

  await page.goto(`${PREVIEW}/little-sprouts`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Second load is controlled by the service worker and fills the runtime cache.
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('heading', { name: 'Little Sprouts' }).first()).toBeVisible();

  await context.setOffline(true);
  await page.goto(`${PREVIEW}/little-sprouts`);
  await expect(page.getByRole('heading', { name: 'Little Sprouts' }).first()).toBeVisible({ timeout: 15_000 });
  await page.goto(`${PREVIEW}/welcome`);
  await expect(page.getByRole('region', { name: 'Welcome to Tiny Coach' })).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-10-offline-welcome.png` });
  await context.setOffline(false);
});
