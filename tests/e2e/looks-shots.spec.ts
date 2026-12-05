/**
 * b11 looks: review stills, not a check (skipped unless TC_LOOKS_SHOTS names a set and TC_LOOKS_SHOTS_DIR a folder).
 * - `classic`: every form in the Design studio at 11:00 in its classic colors (before/after the looks refactor: the two
 *   sets must match).
 * - `grid`: every form in every look (the day looks at 11:00, the night look at 22:00), one sheet per form (desktop).
 * - `wardrobe`: the Wardrobe's Looks section at 390×664, 390×844 and 1280×800, light and dark, one at 130 % text, and
 *   with the Supporter pack's lock on.
 */
import { expect, test, type Page } from '@playwright/test';
import { buildSave, nyAt, openSeeded } from './momentsSeed';
import { NOW as ISLAND_NOW, seedEntries } from './islands-seed';

const SET = process.env.TC_LOOKS_SHOTS ?? '';
const DIR = process.env.TC_LOOKS_SHOTS_DIR ?? '';
const TAG = process.env.TC_LOOKS_SHOTS_TAG ?? 'now';
const TODAY = '2026-12-09';
const NOW = nyAt(TODAY, 11, 0);
const NAMES = ['Seedling Pod', 'Sprout', 'Budling', 'Blossom', 'Starbloom', 'Prism Guardian'];
const LOOKS = ['classic', 'spring', 'summer', 'autumn', 'winter', 'night'] as const;

interface Diag {
  petBox: () => { left: number; right: number; top: number; bottom: number };
}
interface Hooks {
  setState: (s: string) => boolean;
}

async function openStudio(page: Page) {
  await openSeeded(page, NOW, buildSave({ today: TODAY, now: NOW, stage: 3, hatchDaysAgo: 40 }), '/settings');
  await page.getByRole('link', { name: /^Design studio/ }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 60_000 });
}

/** A still of Mallow (its box, padded), once the camera has settled. */
async function still(page: Page, path: string) {
  await page.waitForTimeout(2200);
  const box = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.petBox());
  const vw = page.viewportSize()!.width;
  const vh = page.viewportSize()!.height;
  const pad = 40;
  const x = Math.max(0, box.left * vw - pad);
  const y = Math.max(0, box.top * vh - pad);
  const w = Math.min(vw - x, (box.right - box.left) * vw + pad * 2);
  const h = Math.min(vh - y, (box.bottom - box.top) * vh + pad * 2);
  await page.screenshot({ path, clip: { x, y, width: w, height: h } });
}

test.describe('looks review stills', () => {
  test.skip(!SET || !DIR || SET === 'wardrobe', 'TC_LOOKS_SHOTS and TC_LOOKS_SHOTS_DIR');
  test.skip(({ isMobile }) => isMobile, 'desktop');
  test.setTimeout(600_000);

  test('stills', async ({ page }) => {
    await openStudio(page);
    const set = (s: string) => page.evaluate((v) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: Hooks }).__THREE_GAME_TEST_HOOKS__.setState(v), s);
    await set('wander=off;weather=clear');
    for (const [st, name] of NAMES.entries()) {
      await page.getByRole('button', { name: `${st}. ${name}`, exact: true }).click();
      if (SET === 'classic') {
        await set('hour=11');
        await still(page, `${DIR}/classic-${TAG}-${st}.png`);
        continue;
      }
      for (const look of LOOKS) {
        await set(`look=${look};hour=${look === 'night' ? 22 : 11}`);
        await still(page, `${DIR}/grid-${st}-${look}.png`);
      }
    }
    await set('look=auto;hour=11');
  });
});

/** The Wardrobe's Looks section (a Budling with Autumn chosen and Glow at night on), scrolled into view. */
async function wardrobeStill(page: Page, name: string, o: { theme: 'light' | 'dark'; textScale?: number; locked?: boolean }) {
  const e = seedEntries({ days: 12, stage: 2, env: 'env-meadow' });
  e['tc.settings.v1'] = JSON.stringify({ state: { theme: o.theme, textScale: o.textScale ?? 1 }, version: 4 });
  e['tc.pet.v1'] = JSON.stringify({ state: { ...JSON.parse(e['tc.pet.v1']!).state, look: 'autumn', nightLook: true }, version: 4 });
  await page.goto('/legal/terms');
  await page.evaluate((entries) => {
    localStorage.clear();
    sessionStorage.setItem('tc.splash.seen', '1');
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, e);
  await page.goto('/island/wardrobe');
  await expect(page.getByRole('heading', { name: 'Looks', exact: true })).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_TEST_HOOKS__?: Hooks }).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as { __THREE_GAME_TEST_HOOKS__: Hooks }).__THREE_GAME_TEST_HOOKS__.setState('wander=off;weather=clear'));
  if (o.locked) await page.evaluate(() => (window as unknown as { __TC_SUPPORTER__: { gate: (on: boolean) => void } }).__TC_SUPPORTER__.gate(true));
  // phones: lift the sheet to its full height, then bring the section into view
  const handle = page.getByRole('button', { name: 'Expand the island menu' });
  if (await handle.count()) await handle.click();
  await page.waitForTimeout(400);
  await page.locator('[data-looks]').evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${DIR}/${name}.png` });
}

test.describe('looks: the Wardrobe stills', () => {
  test.skip(SET !== 'wardrobe' || !DIR, 'TC_LOOKS_SHOTS=wardrobe and TC_LOOKS_SHOTS_DIR');
  test.use({ timezoneId: 'UTC' });
  test.setTimeout(300_000);

  for (const size of [
    { width: 390, height: 664, tag: 'phone-390x664' },
    { width: 390, height: 844, tag: 'phone-390x844' },
    { width: 1280, height: 800, tag: 'desktop-1280x800' },
  ]) {
    test(size.tag, async ({ page, isMobile }) => {
      test.skip(isMobile !== size.width < 1024, 'each size on its own project');
      await page.setViewportSize({ width: size.width, height: size.height });
      await page.clock.install({ time: ISLAND_NOW });
      await wardrobeStill(page, `wardrobe-${size.tag}-light`, { theme: 'light' });
      await wardrobeStill(page, `wardrobe-${size.tag}-dark`, { theme: 'dark' });
      await wardrobeStill(page, `wardrobe-${size.tag}-locked`, { theme: 'light', locked: true });
      if (size.height === 664) await wardrobeStill(page, `wardrobe-${size.tag}-text130`, { theme: 'light', textScale: 1.3 });
    });
  }
});
