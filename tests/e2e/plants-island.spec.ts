/**
 * Plants (flavor pass): every habit is a plant from its first day. A fresh onboarding's habits stand on the island as
 * seedlings (3D diagnostics, saved spots); checking a habit on Home grows its plant in the tiny-step moment (moment
 * batch: about 1.5 s after the check; a 7th day turns it leafy then, with a line about it), and afterwards Mallow
 * strolls over and the plant wiggles and sparkles; under reduced motion there is no walk, and the plant fades in a
 * soft pulse where it stands.
 */
import { expect, test, type Page } from '@playwright/test';
import { finishTour, openToday, restToday, skipIntro, skipSplash } from './helpers';
import { openSeeded } from './islands-seed';
import { closePackingIfAny, plantsDiag, plantsSeed } from './plantsSeed';

test.use({ timezoneId: 'UTC' });

// (a failing run keeps what the world reported: the plants, the tend, the stroll)
test.afterEach(async ({ page }, info) => {
  if (info.status === info.expectedStatus) return;
  const diag = await page.evaluate(() => {
    const d = (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { islands: unknown; wander: unknown } }).__THREE_GAME_DIAGNOSTICS__;
    return d ? { islands: d.islands, wander: d.wander } : null;
  }).catch(() => null);
  await info.attach('plants-diagnostics', { body: JSON.stringify(diag, null, 2), contentType: 'application/json' });
  console.log('plants-diagnostics', JSON.stringify(diag));
});

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 6 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 2 };

async function toHabitsStep(page: Page) {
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
}

async function checkWalk(page: Page) {
  // (b4/home: on phones the walk's row is in the open Today sheet; it rests again after, so Mallow's line can show)
  await expect(page.getByRole('button', { name: 'Complete Morning walk' }).last()).toBeAttached({ timeout: 30_000 });
  await openToday(page);
  const check = page.getByRole('button', { name: 'Complete Morning walk' }).last();
  await expect(check).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await check.click();
  await expect(page.getByText('Undo').first()).toBeVisible();
  await restToday(page);
}

test('a fresh onboarding plants a seedling for each habit on the island', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('tc.disclosure.v1', JSON.stringify({ state: { all: true }, version: 1 }));
  });
  await page.goto('/welcome');
  await toHabitsStep(page);
  await page.getByRole('button', { name: 'Pick for me' }).click();
  await page.getByRole('button', { name: 'Plant 3 habits' }).click();
  await page.getByLabel('Companion name').fill('Mallow');
  await page.getByLabel('Companion name').press('Enter');
  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Tap instead' }).click();
    await page.waitForTimeout(400);
  }
  await expect(page.getByRole('heading', { name: 'Meet Mallow!' })).toBeVisible({ timeout: 25_000 });
  await page.getByRole('button', { name: 'Let’s grow together' }).click();
  await expect(page).toHaveURL(/\/$/);
  await finishTour(page);
  // three seedlings on the three most visible spots, saved so they never move
  await expect.poll(async () => (await plantsDiag(page)).plants.map((p) => [p.spot, p.stage]), { timeout: 20_000 }).toEqual([
    [0, 'seedling'],
    [1, 'seedling'],
    [2, 'seedling'],
  ]);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.islands.v1') ?? 'null'));
  expect(saved.version).toBe(2);
  expect(saved.state.young.map((y: { spot: number }) => y.spot)).toEqual([0, 1, 2]);
  // and the Today rows show each habit's plant
  await expect(page.getByRole('img', { name: /^Its plant: .+, seedling$/ })).toHaveCount(3);
});

test('checking a habit on Home: the plant turns leafy in the moment, says so, then Mallow walks over', async ({ page }) => {
  await openSeeded(page, plantsSeed({ days: 10, stage: 3, env: 'env-meadow', habits: [WALK, WATER] }));
  await expect.poll(async () => (await plantsDiag(page)).plants.length, { timeout: 30_000 }).toBe(2);
  await checkWalk(page);
  // the 7th day: the island keeps the seedling until the moment's pop (about 1.5 s after the check), then it's leafy,
  // before any walk (moment batch)
  expect((await plantsDiag(page)).plants.find((p) => p.habitId === 'h-walk')!.stage).toBe('seedling');
  await expect.poll(async () => (await plantsDiag(page)).plants.find((p) => p.habitId === 'h-walk')!.stage, { timeout: 10_000 }).toBe('leafy');
  expect((await plantsDiag(page)).tend).toMatchObject({ tends: 0, last: { habitId: 'h-walk', walked: false, stageUp: true } });
  // Mallow says so once the step's own line has ended (the line shows in the bubble or the chip; a polite live region
  // repeats it for screen readers). (b4 r2 home: on a short phone the bag's card is tall enough to take the lane's room
  // for Mallow, and the line waits until the card is closed, so the card goes first here)
  await closePackingIfAny(page, 12_000);
  await expect(page.getByText('“Morning walk” has five leaves now.').and(page.locator(':not([aria-live])'))).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-plants-tend.png` });
  await expect.poll(async () => (await plantsDiag(page)).tend.tends, { timeout: 40_000 }).toBe(1);
  const d = await plantsDiag(page);
  expect(d.tend.last).toEqual({ habitId: 'h-walk', walked: true, stageUp: false });
});

test('(b8) an ordinary day grows one new piece: the island keeps the last day until the moment, then a new leaf grows out', async ({ page }) => {
  await openSeeded(page, plantsSeed({ days: 10, stage: 3, env: 'env-meadow', habits: [{ ...WALK, done: 3 }, WATER] }));
  await expect.poll(async () => (await plantsDiag(page)).plants.length, { timeout: 30_000 }).toBe(2);
  const walk = async () => (await plantsDiag(page)).plants.find((p) => p.habitId === 'h-walk')!;
  expect(await walk()).toMatchObject({ days: 3, stage: 'seedling' });
  await checkWalk(page);
  // held on its third day until the tiny-step moment's pop (about 1.5 s after the check)
  expect((await walk()).days).toBe(3);
  let least = 1;
  let shot = false;
  const until = Date.now() + 12_000;
  while (Date.now() < until) {
    const w = await walk();
    least = Math.min(least, w.fresh ?? 1);
    if (!shot && (w.fresh ?? 1) < 0.9 && (w.fresh ?? 1) > 0.2) {
      shot = true;
      await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-plant-new-leaf.png` });
    }
    if (w.days === 4 && least < 1 && w.fresh === 1) break;
    await page.waitForTimeout(40);
  }
  // its fourth day: a new leaf, grown out of its stem in view, then at rest
  expect(await walk()).toMatchObject({ days: 4, stage: 'seedling', piece: 'leaf', fresh: 1 });
  expect(least).toBeLessThan(0.9);
});

test('under reduced motion there is no walk: the plant grows where it stands (a soft fade pulse)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openSeeded(page, plantsSeed({ days: 10, stage: 3, env: 'env-meadow', habits: [{ ...WALK, done: 3 }, WATER] }));
  await expect.poll(async () => (await plantsDiag(page)).plants.length, { timeout: 30_000 }).toBe(2);
  await checkWalk(page);
  await expect.poll(async () => (await plantsDiag(page)).tend.cheers, { timeout: 10_000 }).toBe(1);
  const d = await plantsDiag(page);
  expect(d.tend).toMatchObject({ tends: 0, phase: null, last: { habitId: 'h-walk', walked: false } });
  await closePackingIfAny(page);
  await page.waitForTimeout(3000);
  const wander = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { wander: { spot: string | null; atHome: boolean } } }).__THREE_GAME_DIAGNOSTICS__.wander);
  expect(wander).toMatchObject({ spot: null, atHome: true });
});
