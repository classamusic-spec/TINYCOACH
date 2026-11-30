/**
 * Tapping the companion reaches the 3D world (bug audit 2026-11-30): the app shell's full-height wrapper used to sit
 * over the fixed canvas and swallow every tap, so petting did nothing on Home, Garden and Focus.
 */
import { expect, test, type Page } from '@playwright/test';
import { skipIntro, skipSplash, skipTour } from './helpers';

type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (spec: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { petForehead: () => { x: number; y: number }; wander: { clip: string } };
};

async function startDemo(page: Page) {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
}

/** Where the companion's forehead is on screen right now (CSS px). */
async function forehead(page: Page) {
  const vp = page.viewportSize()!;
  const f = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petForehead());
  return { x: f.x * vp.width, y: f.y * vp.height };
}

const pats = (page: Page) =>
  page.evaluate(() => Number(JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{"state":{}}').state.careCount ?? 0));
const clip = (page: Page) => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.wander.clip ?? '');

test('a tap on the companion on Home reaches it and it reacts', async ({ page }) => {
  await startDemo(page);
  await page.waitForFunction(() => {
    const w = window as unknown as QaWindow;
    return !!w.__THREE_GAME_TEST_HOOKS__ && !!w.__THREE_GAME_DIAGNOSTICS__?.petForehead;
  });
  // A companion standing still (it strolls the island otherwise; the tap target moves with it either way).
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1500);

  let p = await forehead(page);
  // Nothing in the UI covers the companion's face: what's under the finger is the 3D canvas.
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, [p.x, p.y])).toBe('CANVAS');

  const before = await pats(page);
  await page.mouse.click(p.x, p.y);
  // Awake, a tap is a pat (care counted, the rig plays its tap clip); napping, the same tap wakes it up.
  await expect.poll(async () => (await pats(page)) > before || (await clip(page)) === 'wake').toBe(true);
  if ((await pats(page)) === before) {
    await page.waitForTimeout(1500);
    p = await forehead(page);
    await page.mouse.click(p.x, p.y);
  }
  await expect.poll(() => pats(page)).toBe(before + 1);
});
