/**
 * Calm mode, low stimulation (calm batch), through the real app on both projects: turned on in Settings → Calm mode,
 * the 3D world draws a third of its sky particles (motes, falling petals or snow, rain) and of each burst — read from
 * the world's diagnostics — and `data-calm` reaches the page. Turned off again, everything is as before.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, saved } from './momentsSeed';
import { calmSave, NOW, TZ } from './calmSeed';

test.use({ timezoneId: TZ });

type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (spec: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { calm: { lowStim: boolean; density: number }; vfx: { activeParticles: number } };
};

const diagnostics = async (page: Page) => {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.calm);
};

/** Play the companion's celebration (its burst of sparkles and petals) and return the most particles alive at once over the next 2.5 s. */
const burstPeak = (page: Page) =>
  page.evaluate(async () => {
    const w = window as unknown as QaWindow;
    w.__THREE_GAME_TEST_HOOKS__!.setState('action=celebrate');
    let peak = 0;
    const until = performance.now() + 2500;
    while (performance.now() < until) {
      peak = Math.max(peak, w.__THREE_GAME_DIAGNOSTICS__!.vfx.activeParticles);
      await new Promise((r) => setTimeout(r, 40));
    }
    return peak;
  });

test('low stimulation draws a third of the particles, and turns off again', async ({ page }) => {
  await openSeeded(page, NOW, calmSave());
  expect(await diagnostics(page)).toEqual({ lowStim: false, density: 1 });
  await page.waitForTimeout(3000); // (Home settles first: the companion's hello plays out)
  const normal = await burstPeak(page);
  expect(normal).toBeGreaterThan(20);

  await page.goto('/settings');
  const low = page.getByRole('switch', { name: /^Low stimulation/ });
  await expect(low).toHaveAttribute('aria-checked', 'false');
  await low.click();
  await expect(low).toHaveAttribute('aria-checked', 'true');
  expect((await saved(page, 'tc.settings.v1')).calm).toEqual({ lowStim: true, fewerSurprises: false });
  expect(await page.evaluate(() => document.documentElement.dataset.calm)).toBe('low');

  await page.goto('/');
  await expect.poll(async () => (await diagnostics(page)).density, { timeout: 15_000 }).toBeCloseTo(1 / 3, 2);
  expect((await diagnostics(page)).lowStim).toBe(true);
  await page.waitForTimeout(3000);
  const calm = await burstPeak(page);
  expect(calm).toBeGreaterThan(0);
  expect(calm).toBeLessThanOrEqual(Math.ceil(normal / 2));

  // off again: everything as before
  await page.goto('/settings');
  await page.getByRole('switch', { name: /^Low stimulation/ }).click();
  await page.goto('/');
  await expect.poll(async () => (await diagnostics(page)).density, { timeout: 15_000 }).toBe(1);
  expect(await page.evaluate(() => document.documentElement.dataset.calm)).toBe('off');
});
