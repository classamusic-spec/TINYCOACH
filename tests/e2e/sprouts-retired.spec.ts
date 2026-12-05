/**
 * Little Sprouts was retired (D-098), through the real app (both projects):
 * - its old addresses land on Home, where the Today sheet says so once, word for word, and never again;
 * - a device that never set up Mallow Days gets the same words as a toast over the welcome;
 * - nothing on Home, Settings or onboarding leads to Little Sprouts any more;
 * - what it saved stays until the person removes it: Settings → Your data shows a remove row only while it is here,
 *   asks first, and removes nothing else;
 * - "Delete all data" clears it too.
 */
import { expect, test, type Page } from '@playwright/test';
import { skipIntro, skipSplash } from './helpers';

const LEGACY_KEY = 'tc.littleSprouts.v1';
const NOTE = 'Little Sprouts has been retired. Everything else works as before.';
const shot = (page: Page, name: string) => page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-sprouts-${name}.png` });

/**
 * A garden on this device: onboarded, tour done, hatched today (no welcome back, no week card), three habits; with
 * `legacy`, what Little Sprouts saved before it was retired. Written before the app's first script, once per test
 * (the flag isn't a `tc.` key, so "Delete all data" can't make it seed again).
 */
async function seedGarden(page: Page, { legacy = false }: { legacy?: boolean } = {}) {
  await page.addInitScript((withLegacy: boolean) => {
    if (sessionStorage.getItem('e2e.sprouts.seeded')) return;
    sessionStorage.setItem('e2e.sprouts.seeded', '1');
    sessionStorage.setItem('tc.splash.seen', '1');
    localStorage.clear();
    const pad = (n: number) => String(n).padStart(2, '0');
    const now = new Date();
    const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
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
      wantsLittleSprouts: withLegacy,
      tutorialDone: true,
      createdAt: at,
      consents: [consent('terms'), consent('privacy')],
      lastActiveDay: today,
      welcomedOn: null,
      gentleUntil: null,
    });
    put('tc.habits.v1', {
      habits: [habit('habit_e2e_water', 'Drink a glass of water', 0), habit('habit_e2e_read', 'Read a page', 1), habit('habit_e2e_walk', 'Walk outside', 2)],
      completions: {},
      stepChecks: {},
      restDays: [],
    });
    put(
      'tc.progress.v1',
      {
        hatched: true,
        stage: 1,
        xpTotal: 5,
        dew: 1,
        awards: { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: today, at } },
        claimedLevel: 1,
        pendingEvolution: null,
        evolutionHistory: [{ stage: 1, at, xp: 0 }],
        sunbeam: { [today]: { keys: ['hatch:first-step'], claimed: false, goal: 4 } },
        postcards: [],
        history: [],
        deckSeed: 'e2eseed01',
        showedUpDays: [today],
      },
      3,
    );
    if (withLegacy) {
      put('tc.littleSprouts.v1', {
        parent: { enabledActivities: ['water', 'color'], sessionLimitMin: 10, countingMax: 3, memoryPairs: 2, voice: false, volume: 0.6, reducedMotion: false, allWorldsOpen: false, pinHash: null, pinSalt: null },
        progress: { stars: 3, stickers: ['st-watering-can'], completions: { water: 2 }, plays: { water: 3 }, secondsPlayed: 240, sessionsPlayed: 2, lastWorld: 'sunny-garden', pendingUnlock: null },
        session: { active: false, startedAt: null, elapsedMs: 0, limitMin: 0 },
      });
    }
  }, legacy);
}

const legacyValue = (page: Page) => page.evaluate((k) => localStorage.getItem(k), LEGACY_KEY);
const homeReady = (page: Page) => expect(page.getByRole('button', { name: 'Complete Drink a glass of water' }).first()).toBeVisible({ timeout: 20_000 });
const noWayIn = (page: Page) => page.locator('a[href^="/parent"], a[href^="/little-sprouts"]');

test('the old addresses land on Home, with the note once and never again', async ({ page }) => {
  await seedGarden(page);
  await page.goto('/little-sprouts');
  await expect(page).toHaveURL(/\/$/);
  await homeReady(page);
  const note = page.locator('#tc-today-notice').getByTestId('sprouts-retired-note');
  await expect(note).toBeVisible({ timeout: 10_000 });
  await expect(note).toHaveText(new RegExp(NOTE.replace(/\./g, '\\.')));
  await note.scrollIntoViewIfNeeded();
  await shot(page, 'note');
  await note.getByRole('button', { name: 'Close this note' }).click();
  await expect(page.getByTestId('sprouts-retired-note')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1')!).state.sproutsRetiredNoteSeen)).toBe(true);

  // The parent area, and a deep link into a game: straight Home, quietly.
  for (const old of ['/parent', '/little-sprouts/play/water']) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/$/);
    await homeReady(page);
    await page.waitForTimeout(2_500);
    await expect(page.getByTestId('sprouts-retired-note')).toHaveCount(0);
    await expect(page.getByText('Little Sprouts has been retired')).toHaveCount(0);
  }
});

test('a device that never set up Mallow Days: the welcome, with the note as a toast', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/little-sprouts');
  await expect(page).toHaveURL(/\/welcome/);
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible({ timeout: 20_000 });
  const toast = page.locator('[data-toast]').filter({ hasText: 'Little Sprouts has been retired' });
  await expect(toast).toBeVisible({ timeout: 10_000 });
  await expect(toast).toContainText('Everything else works as before.');
  await shot(page, 'toast');
  // Once ever: the next visit is quiet.
  await page.goto('/parent');
  await expect(page).toHaveURL(/\/welcome/);
  await page.waitForTimeout(3_000);
  await expect(page.getByText('Little Sprouts has been retired')).toHaveCount(0);
});

test('nothing on Home, Settings or onboarding leads to Little Sprouts', async ({ page }) => {
  await seedGarden(page);
  await page.goto('/');
  await homeReady(page);
  await expect(page.getByText(/Little Sprouts/i)).toHaveCount(0);
  await expect(noWayIn(page)).toHaveCount(0);

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Little Sprouts|Parent area|parent guide/i)).toHaveCount(0);
  await expect(noWayIn(page)).toHaveCount(0);
  await page.getByRole('heading', { name: 'Your data' }).scrollIntoViewIfNeeded();
  await shot(page, 'settings-data');
  await page.getByRole('button', { name: /Delete all data/ }).click();
  const erase = page.getByRole('alertdialog', { name: 'Delete everything?' });
  await expect(erase).toBeVisible();
  await expect(erase).not.toContainText('Little Sprouts');
  await erase.getByRole('button', { name: 'Cancel' }).click();

  await page.goto('/legal/index');
  await expect(page.getByRole('heading', { name: 'Privacy & legal' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('link', { name: /Parent Guide/ })).toHaveCount(0);
});

test('onboarding has no Little Sprouts question', async ({ page }) => {
  await skipSplash(page);
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await expect(page.getByRole('heading', { name: 'What would feel good to grow?' })).toBeVisible();
  await expect(page.getByText(/Little Sprouts|my child/i)).toHaveCount(0);
  await shot(page, 'onboarding-goals');
  await page.getByRole('button', { name: 'Continue' }).click();
  // calm batch: the optional "What helps you?" step follows the goals
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'How should it feel?' })).toBeVisible();
  await expect(page.getByRole('radiogroup', { name: 'How should it feel?' }).getByRole('radio')).toHaveCount(2);
  await expect(page.getByRole('switch', { name: /Little Sprouts/ })).toHaveCount(0);
  await expect(page.getByText(/Little Sprouts|my child/i)).toHaveCount(0);
  await shot(page, 'onboarding-experience');
});

test('saved data stays until removed: a Settings row while it is here, which asks first and removes only it', async ({ page }) => {
  await seedGarden(page, { legacy: true });
  await page.goto('/');
  await homeReady(page);
  await page.waitForTimeout(1_000);
  expect(await legacyValue(page)).not.toBeNull(); // never deleted by itself

  await page.goto('/settings');
  const data = page.getByRole('region', { name: 'Your data' });
  const row = data.getByRole('button', { name: /Little Sprouts saved data/ });
  await expect(row).toBeVisible({ timeout: 20_000 });
  await expect(row).toContainText('Remove from this device');
  await row.scrollIntoViewIfNeeded();
  await shot(page, 'settings-data-legacy');

  await row.click();
  const dialog = page.getByRole('alertdialog', { name: 'Remove Little Sprouts saved data?' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Your habits, your companion and everything else stay as they are.');
  await shot(page, 'remove-confirm');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await legacyValue(page)).not.toBeNull();

  const before = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith('tc.') && x !== k).sort(), LEGACY_KEY);
  await row.click();
  await dialog.getByRole('button', { name: 'Remove from this device' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('Little Sprouts data removed')).toBeVisible();
  await expect(row).toHaveCount(0);
  expect(await legacyValue(page)).toBeNull();
  const after = await page.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('tc.')).sort());
  for (const k of ['tc.profile.v1', 'tc.progress.v1', 'tc.habits.v1']) expect(after).toContain(k);
  expect(before.every((k) => after.includes(k))).toBe(true);

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Your data' })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/Little Sprouts/)).toHaveCount(0);
});

test('"Delete all data" clears what Little Sprouts saved too', async ({ page }) => {
  await seedGarden(page, { legacy: true });
  await page.goto('/settings');
  await expect(page.getByRole('region', { name: 'Your data' }).getByRole('button', { name: /Little Sprouts saved data/ })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Delete all data/ }).click();
  const erase = page.getByRole('alertdialog', { name: 'Delete everything?' });
  await erase.getByRole('button', { name: 'Delete all data' }).click();
  await expect(page).toHaveURL(/\/welcome/, { timeout: 20_000 });
  await expect(page.getByRole('region', { name: 'Welcome to Mallow Days' })).toBeVisible({ timeout: 20_000 });
  expect(await legacyValue(page)).toBeNull();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{"state":{}}').state.onboarded ?? false)).toBe(false);
});
