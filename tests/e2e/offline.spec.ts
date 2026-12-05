/**
 * Offline (V6 acceptance: "Game works offline after required assets are installed").
 * Runs against the PRODUCTION preview (service workers don't run in Vite dev):
 *   npm run build && npm run preview   →   TC_PREVIEW_URL=http://127.0.0.1:4173 npx playwright test offline
 * (Little Sprouts, which this used to open offline too, was retired: D-098.)
 */
import { expect, test } from '@playwright/test';

const PREVIEW = process.env.TC_PREVIEW_URL ?? 'http://127.0.0.1:4173';

test('the app shell loads with the network off', async ({ page, context }) => {
  const up = await page.request.get(PREVIEW).then((r) => r.ok()).catch(() => false);
  test.skip(!up, `production preview not running at ${PREVIEW}`);

  await page.goto(`${PREVIEW}/welcome`, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // Second load is controlled by the service worker and fills the runtime cache.
  await page.reload({ waitUntil: 'networkidle' });
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible({ timeout: 15_000 });

  await context.setOffline(true);
  // A deep link is answered by the cached app shell (navigateFallback), then routed in the app.
  await page.goto(`${PREVIEW}/`);
  await expect(page).toHaveURL(/\/welcome/, { timeout: 15_000 });
  await page.goto(`${PREVIEW}/welcome`);
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-10-offline-welcome.png` });
  await context.setOffline(false);
});
