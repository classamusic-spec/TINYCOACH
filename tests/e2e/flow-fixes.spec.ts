/**
 * App-flow and resilience fixes, through the real app (both projects):
 * - Replay welcome with a hatched companion: a read-only look back that ends on Home with everything intact, never
 *   locks the garden, and never offers the demo;
 * - Back during an evolution: the tab bar comes back, nothing is stuck, and the evolution plays again on Home;
 * - the evolution reveal is a real modal (focus, inert app, Escape);
 * - the Habits tab rolls over at midnight and the habit can be checked for the new day;
 * - a failed art chunk or 3D world chunk, and a browser without WebGL, never blank the app;
 * - a low check-in is never covered by the Sunbeam card; the parent area is reachable on a fresh device.
 */
import { expect, test, type Page } from '@playwright/test';
import { skipSplash } from './helpers';

interface Seed {
  stage?: number;
  pending?: number | null;
  /** Days showed up: today only, or yesterday and today. */
  showedUp?: 1 | 2;
  /** Today's Sunbeam goal (the hatch ray is already on it). */
  sunbeamGoal?: number;
  completedToday?: boolean;
}

/**
 * A garden that already lives on this device: onboarded, tour done, hatched today (so no week card or welcome back),
 * two habits (one written by hand). Written before the app's first script, once per test.
 */
async function seedGarden(page: Page, seed: Seed = {}) {
  await page.addInitScript((o: Seed) => {
    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
    sessionStorage.setItem('tc.splash.seen', '1');
    localStorage.clear();
    const pad = (n: number) => String(n).padStart(2, '0');
    const key = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const today = key(now);
    const yesterday = key(new Date(now.getTime() - 86_400_000));
    const at = now.toISOString();
    const put = (k: string, state: unknown, version = 1) => localStorage.setItem(k, JSON.stringify({ state, version }));
    const habit = (id: string, title: string, order: number) => ({
      id,
      title,
      emoji: '💧',
      category: 'hydration',
      size: 'tiny',
      timeOfDay: 'morning',
      schedule: { kind: 'daily' },
      lowEnergy: 'Take one sip',
      steps: [],
      createdAt: at,
      archived: false,
      order,
    });
    const consent = (k: string) => ({ key: k, granted: true, version: '2026-11-draft-1', at });
    put('tc.profile.v1', {
      onboarded: true,
      demo: false,
      displayName: 'Sam',
      petName: 'Mochi',
      goals: ['selfcare'],
      wantsLittleSprouts: false,
      tutorialDone: true,
      createdAt: at,
      consents: [consent('terms'), consent('privacy')],
      lastActiveDay: today,
      welcomedOn: null,
      gentleUntil: null,
    });
    const completions: Record<string, unknown> = {};
    if (o.completedToday) {
      const k = `habit:habit_e2e_water:${today}`;
      completions[k] = { key: k, habitId: 'habit_e2e_water', dateKey: today, at, xp: 5, lowEnergy: false };
    }
    put('tc.habits.v1', {
      habits: [habit('habit_e2e_water', 'Drink a glass of water', 0), habit('habit_e2e_own', 'My own precious habit', 1)],
      completions,
      stepChecks: {},
      restDays: [],
    });
    put(
      'tc.progress.v1',
      {
        hatched: true,
        stage: o.stage ?? 1,
        xpTotal: 5,
        dew: 1,
        awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: today, at } },
        claimedLevel: 1,
        pendingEvolution: o.pending ?? null,
        evolutionHistory: [{ stage: 1, at, xp: 0 }],
        sunbeam: { [today]: { keys: ['hatch:first-step'], claimed: false, goal: o.sunbeamGoal ?? 3 } },
        postcards: [],
        history: [],
        deckSeed: 'e2eseed01',
        showedUpDays: o.showedUp === 2 ? [yesterday, today] : [today],
      },
      3,
    );
    put('tc.pet.v1', {
      joy: 3,
      joyUpdatedAt: Date.now(),
      lastCare: {},
      careCount: 0,
      asleep: false,
      wokeAt: Date.now(),
      owned: ['env-meadow'],
      equippedHat: null,
      environment: 'env-meadow',
      decor: [],
    });
  }, seed);
}

async function saved(page: Page) {
  return page.evaluate(() => {
    const read = (k: string) => JSON.parse(localStorage.getItem(k) ?? '{"state":{}}').state;
    const p = read('tc.profile.v1');
    const g = read('tc.progress.v1');
    const h = read('tc.habits.v1');
    return {
      onboarded: p.onboarded,
      displayName: p.displayName,
      petName: p.petName,
      goals: p.goals,
      stage: g.stage,
      dew: g.dew,
      xp: g.xpTotal,
      days: g.showedUpDays,
      habits: (h.habits as { title: string }[]).map((x) => x.title),
    };
  });
}

test('Replay welcome with a hatched companion is a look back that ends on Home with everything intact', async ({ page }) => {
  await seedGarden(page, { stage: 3 });
  await page.goto('/settings');
  const before = await saved(page);
  await page.getByText('Replay welcome', { exact: true }).click();
  await page.getByRole('alertdialog', { name: 'Replay the welcome?' }).getByRole('button', { name: 'Replay welcome' }).click();
  await expect(page).toHaveURL(/\/welcome\?replay=1/);
  expect((await saved(page)).onboarded).toBe(true);

  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Get started' }).click();
  // Agreed long ago; and the demo, which would replace the garden, isn't offered.
  await expect(page.getByRole('checkbox')).toBeChecked();
  await expect(page.getByRole('button', { name: 'Explore the demo' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Robin');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Improve focus/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  // calm batch: "What helps you?" — a pick in a replay is never saved
  await page.getByRole('button', { name: /Fewer surprises/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('radio', { name: /Simplified/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: /^Plant/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByLabel('Companion name').fill('Pip');
  await page.getByLabel('Companion name').press('Enter');

  // No second hatch: the last step goes home. A reload on the way changes nothing (still onboarded).
  await expect(page.getByRole('heading', { name: 'Mochi is waiting for you' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hold to breathe in' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mochi is waiting for you' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to my garden' }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible();
  expect(await saved(page)).toEqual(before);
  await page.getByRole('link', { name: 'Habits', exact: true }).click();
  await expect(page).toHaveURL(/\/habits$/);
});

test('Back during an evolution leaves nothing stuck, and the evolution plays again on Home', async ({ page }) => {
  await seedGarden(page, { stage: 1, pending: 2, showedUp: 2 });
  await page.goto('/habits');
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  await expect(page.getByText(/is growing…/)).toBeVisible({ timeout: 10_000 });
  await page.goBack();
  await expect(page).toHaveURL(/\/habits$/);
  await expect(page.getByText(/is growing…/)).toHaveCount(0);
  const nav = page.getByRole('link', { name: 'Home', exact: true });
  await expect(nav).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.progress.v1')!).state.pendingEvolution)).toBe(2);
  await nav.click();
  await expect(page.getByRole('heading', { name: /evolved into/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Wonderful!' }).click();
  await expect(page.getByRole('heading', { name: /evolved into/ })).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.progress.v1')!).state.stage)).toBe(2);
});

test('the evolution reveal is a real modal: focus on "Wonderful!", the app behind inert, Escape accepts', async ({ page }) => {
  await seedGarden(page, { stage: 1, pending: 2, showedUp: 2 });
  await page.goto('/');
  await expect(page.getByText(/is growing…/)).toBeVisible({ timeout: 10_000 });
  // Nothing under the cinematic can be reached, from the first frame of the charge.
  await expect(page.locator('#root')).toHaveAttribute('inert', '');
  const reveal = page.getByRole('dialog', { name: /evolved into/ });
  await expect(reveal).toBeVisible({ timeout: 20_000 });
  await expect(reveal.getByRole('button', { name: 'Wonderful!' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement?.closest('#root'))).toBe(false);
  await page.keyboard.press('Escape');
  await expect(reveal).toHaveCount(0);
  await expect(page.locator('#root')).not.toHaveAttribute('inert', '');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.progress.v1')!).state.stage)).toBe(2);
});

test.describe('midnight on the Habits tab', () => {
  test.use({ timezoneId: 'America/New_York' });

  test('the list rolls over to the new day and the habit can be checked again', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-02T04:59:00Z') }); // Tue Dec 1, 23:59 in New York
    await seedGarden(page, { completedToday: true, sunbeamGoal: 3 });
    await page.goto('/habits');
    await expect(page.getByText('Tuesday, Dec 1')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: 'Uncheck Drink a glass of water' })).toBeVisible();
    await page.clock.fastForward('02:00');
    await expect(page.getByText('Wednesday, Dec 2')).toBeVisible();
    await page.getByRole('checkbox', { name: 'Complete Drink a glass of water' }).click();
    await expect(page.getByRole('checkbox', { name: 'Uncheck Drink a glass of water' })).toBeVisible();
    const keys = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tc.habits.v1')!).state.completions));
    expect(keys.sort()).toEqual(['habit:habit_e2e_water:2026-12-01', 'habit:habit_e2e_water:2026-12-02']);
  });
});

/** Fail one module, in dev (its source file) or in a build (its hashed chunk). */
async function failChunk(page: Page, name: RegExp) {
  await page.route(
    (url) => name.test(url.pathname),
    (route) => route.abort('failed'),
  );
}

test('a failed story-art chunk never blanks the app: the packing card still shows', async ({ page }) => {
  await seedGarden(page, { sunbeamGoal: 2 });
  await failChunk(page, /\/(assets\/story-[\w-]+\.js|src\/design-system\/stickers\/story\.tsx)$/);
  await page.goto('/');
  await page.locator('[aria-label="Complete Drink a glass of water"]').first().click();
  const packing = page.getByRole('dialog', { name: /packed a little bag/ });
  await expect(packing).toBeVisible({ timeout: 10_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible();
});

test('without the 3D world (its chunk fails, or no WebGL) screens work over a static sky', async ({ page, browser }) => {
  await seedGarden(page);
  await failChunk(page, /\/(assets\/WorldCanvas-[\w-]+\.js|src\/game\/scene\/WorldCanvas\.tsx)$/);
  await page.goto('/');
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible();
  await expect(page.getByTestId('world-sky')).toHaveAttribute('data-world', 'failed', { timeout: 20_000 });
  // The companion still stands there, in 2D, and a tap is still a pat (D-082).
  const sky = page.getByTestId('sky-companion');
  await expect(sky).toBeVisible();
  await expect(sky).toHaveAttribute('data-stage', /[1-5]/);
  await sky.click();
  await page.getByRole('link', { name: 'Habits', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Habits' })).toBeVisible();

  // No WebGL at all: Home works and an evolution still reaches its reveal.
  const ctx = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const p2 = await ctx.newPage();
  await p2.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...rest: unknown[]) {
      if (/webgl/i.test(kind)) return null;
      return (get as (...a: unknown[]) => unknown).call(this, kind, ...rest);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await seedGarden(p2, { stage: 1, pending: 2, showedUp: 2 });
  await p2.goto('/');
  await expect(p2.getByRole('main', { name: 'Home' })).toBeVisible();
  await expect(p2.getByTestId('world-sky')).toHaveAttribute('data-world', 'failed', { timeout: 20_000 });
  await expect(p2.getByRole('heading', { name: /evolved into/ })).toBeVisible({ timeout: 20_000 });
  await p2.getByRole('button', { name: 'Wonderful!' }).click();
  await expect(p2.getByRole('link', { name: 'Habits', exact: true })).toBeVisible();
  await expect(p2.getByTestId('sky-companion')).toHaveAttribute('data-stage', '2'); // the new form, in 2D
  await ctx.close();
});

test('a low check-in is never covered: the Sunbeam card waits for Home', async ({ page }) => {
  // Today's Sunbeam has the hatch ray and needs one more step: this check-in is the step that fills it.
  await seedGarden(page, { sunbeamGoal: 2 });
  await page.goto('/');
  await page.getByRole('link', { name: /Check in/ }).click();
  await page.getByRole('radio', { name: 'Anxious' }).click();
  await page.getByRole('button', { name: 'Save check-in' }).click();
  await expect(page.getByText(/findahelpline/)).toBeVisible();
  await page.waitForTimeout(3_500);
  await expect(page.locator('[aria-modal="true"]')).toHaveCount(0);
  await expect(page.getByText(/findahelpline/)).toBeVisible();
  // Back on Home, the card that waited shows.
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('dialog', { name: /packed a little bag/ })).toBeVisible({ timeout: 10_000 });
});

test('a fresh device reaches the parent area from Little Sprouts', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/little-sprouts');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/little-sprouts');
  await page.getByRole('button', { name: 'Parent settings' }).click();
  await expect(page).toHaveURL(/\/parent$/);
  await expect(page.getByRole('heading', { name: 'Parent area' })).toBeVisible();
});
