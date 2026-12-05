/**
 * b4 light, through the real app on both projects:
 * - a first run on a December evening opens on the day sky and a clear first morning (onboarding and the hatch use it
 *   whatever the clock says), and day one's first Home eases from it into the real hour (dusk);
 * - the seasonal grades: winter's dusk keeps its colour (a richer post grade than the plain island, the lantern lit);
 *   Sunshine shows on a tap of the care dock; snow keeps clear of Mallow's face; Calm's low stimulation stays softer
 *   than any grade.
 */
import { expect, test, type Page } from '@playwright/test';
import { finishTour, skipIntro } from './helpers';
import { nyAt, openSeeded } from './momentsSeed';
import { calmSave, NOW, TZ } from './calmSeed';

test.use({ timezoneId: TZ });

interface Grade {
  firstLight: number;
  hour: number;
  band: string;
  saturation: number;
  bloom: number;
  lamps: number;
  frost: number;
  post: { saturation: number; bloom: number } | null;
}
type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (spec: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { grade: Grade; sunshine: { active: boolean; glow: number }; faceClear: { r: number } };
};

const grade = async (page: Page): Promise<Grade> => {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.grade);
};
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState(s), spec);
/** The time-of-day greeting on Home (the Today header on phones, the HUD card on desktop: both follow the world). */
const greeting = (page: Page) =>
  page.evaluate(() => {
    const re = /^(Good morning|Good afternoon|Good evening|Early start|Hello, night owl)/;
    for (const el of document.querySelectorAll('p, span')) {
      const t = (el.textContent ?? '').trim();
      if (re.test(t)) return re.exec(t)![1]!;
    }
    return null;
  });

test('a first December evening opens on a bright first morning, and day one’s Home eases into the evening', async ({ page }) => {
  test.slow();
  await page.clock.install({ time: nyAt('2026-12-09', 18, 30) });
  await page.goto('/welcome');
  // the boot sky and the splash: the day sky for a first run, whatever the hour
  expect(await page.evaluate(() => document.documentElement.dataset.daypart)).toBe('day');
  await expect(page.getByRole('status', { name: 'Loading Mallow Days' })).toHaveCount(0, { timeout: 15_000 });
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Pick 1–5 tiny habits' })).toBeVisible();
  // onboarding's world: the first morning (not 18:30's dusk)
  await expect.poll(async () => (await grade(page)).firstLight).toBe(1);
  let g = await grade(page);
  expect(g.band).toBe('day');
  expect(Math.abs(g.hour - 9.75)).toBeLessThan(0.3);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-light-onboarding.png` });
  await page.getByRole('button', { name: 'Pick for me' }).click();
  await expect(page.getByText('Picked 3 gentle tasks for you. Tap any to change it.')).toBeVisible();
  await page.getByRole('button', { name: 'Plant 3 habits' }).click();
  await page.getByLabel('Companion name').press('Enter');
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Tap instead' }).click();
    await page.waitForTimeout(500);
  }
  await expect(page.getByRole('heading', { name: 'Meet Mallow!' })).toBeVisible({ timeout: 25_000 });
  // the hatch's reveal is bright too
  g = await grade(page);
  expect(g.firstLight).toBe(1);
  expect(g.band).toBe('day');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-light-reveal.png` });
  await page.getByRole('button', { name: 'Let’s grow together' }).click();
  await expect(page).toHaveURL(/\/$/);
  // (b4 r2) day one's first Home: the first morning holds while the tour runs, and the greeting matches it
  await expect(page.getByRole('dialog')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500);
  g = await grade(page);
  expect(g.firstLight).toBe(1);
  expect(g.band).toBe('day');
  await expect.poll(() => greeting(page)).toBe('Good morning');
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-light-day1-tour.png` });
  await finishTour(page);
  // … then the day runs on to 18:30 over at least 12 s (never a jump), the greeting following the sky …
  const eased = Date.now();
  await expect.poll(async () => (await grade(page)).firstLight, { timeout: 30_000 }).toBe(0);
  expect(Date.now() - eased).toBeGreaterThan(10_000);
  // … and Home shows the real hour: dusk, with the lantern lit, and "Good evening"
  await expect.poll(async () => (await grade(page)).band, { timeout: 10_000 }).toBe('dusk');
  g = await grade(page);
  expect(Math.abs(g.hour - 18.5)).toBeLessThan(0.5);
  expect(g.lamps).toBeGreaterThan(0.7);
  await expect.poll(() => greeting(page)).toBe('Good evening');
});

test('seasonal grades: winter’s dusk keeps its colour, Sunshine shows on a tap, snow keeps clear of the face', async ({ page }) => {
  // (b4 integrate: a Budling's save, so no evolution is due on open under the year-long forms (D-118); the QA hook
  // shows the Sprout, whose colours this checks)
  await openSeeded(page, NOW, calmSave({ stage: 2 }));
  await grade(page);
  await page.waitForTimeout(2500);
  await qa(page, 'stage=1;season=off;hour=18.5;wander=off;visitors=none;moment=none;asleep=0');
  await expect.poll(async () => (await grade(page)).band).toBe('dusk');
  await page.waitForTimeout(2500);
  const plain = await grade(page);
  // (b4 r2) outside the first morning the greeting follows the clock's hour exactly
  await expect.poll(() => greeting(page)).toBe('Good evening');
  await qa(page, 'season=winter');
  await page.waitForTimeout(2500);
  const winter = await grade(page);
  expect(winter.band).toBe('dusk');
  expect(winter.lamps).toBeGreaterThanOrEqual(0.8);
  expect(winter.frost).toBeGreaterThan(0);
  expect(winter.frost).toBeLessThan(0.3);
  expect(winter.saturation).toBeGreaterThan(plain.saturation);
  if (winter.post) expect(winter.post.saturation).toBeCloseTo(winter.saturation, 2);
  // the falling snow keeps a disc around Mallow's face clear
  const face = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.faceClear);
  expect(face.r).toBeGreaterThan(0.25);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-light-winter-dusk.png` });
  // Sunshine, by day: a tap on the care dock's sun lights the beam for a moment
  await qa(page, 'hour=12');
  await page.waitForTimeout(1500);
  await expect.poll(() => greeting(page)).toBe('Good afternoon');
  // (the care dock's sun today; home's batch folds the dock into one button that fans out, so after that merge the
  // same care action is played through the QA hook if the button isn't on screen)
  const sun = page.getByRole('button', { name: 'Sunshine Mallow' });
  if (await sun.isVisible()) await sun.click();
  else await qa(page, 'action=sunlight');
  await expect.poll(async () => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.sunshine.active), { timeout: 5_000 }).toBe(true);
  await page.waitForTimeout(700);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-light-sunshine.png` });
  await expect.poll(async () => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.sunshine.active), { timeout: 8_000 }).toBe(false);
});

test('Calm’s low stimulation stays softer than any grade', async ({ page }) => {
  await openSeeded(page, NOW, calmSave({ stage: 2, calm: { lowStim: true } }));
  await grade(page);
  await qa(page, 'stage=1;season=winter;hour=18.5;wander=off;visitors=none;moment=none');
  await page.waitForTimeout(3000);
  const g = await grade(page);
  test.skip(!g.post, 'Low graphics has no post chain (the exposure rule applies instead)');
  expect(g.post!.saturation).toBeCloseTo(g.saturation - 0.2, 2);
  expect(g.post!.bloom).toBeCloseTo(g.bloom * 0.62, 2);
  expect(g.post!.saturation).toBeLessThan(0);
});
