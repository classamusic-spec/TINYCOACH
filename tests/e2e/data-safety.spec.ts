/**
 * Data safety, through the real app (both projects) — data audit 2026-11-30:
 * - blocked site storage: the app still opens (it used to leave #root empty) and onboarding works in memory;
 * - full storage: completing a habit finishes (check, XP toast with Undo), nothing is half-saved, and once there's
 *   room again everything lands together;
 * - damaged saves never show the error card or a blank page;
 * - only a real erase in another tab reloads this one (typed text survives anything else);
 * - the time zone follows the device unless one was picked.
 */
import { expect, test, type Page } from '@playwright/test';

/** An onboarded garden on this device, written before the app's first script (once per test). */
async function seedGarden(page: Page, damage: 'none' | 'shapes' = 'none') {
  await page.addInitScript((damaged: boolean) => {
    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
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
      petName: damaged ? null : 'Mochi',
      goals: ['selfcare'],
      wantsLittleSprouts: false,
      tutorialDone: true,
      createdAt: at,
      consents: [consent('terms'), consent('privacy')],
      lastActiveDay: today,
      welcomedOn: null,
      gentleUntil: null,
    });
    const habits = [habit('habit_e2e_water', 'Drink a glass of water', 0), habit('habit_e2e_read', 'Read a page', 1), habit('habit_e2e_walk', 'Walk outside', 2)];
    if (damaged) delete (habits[1] as Partial<(typeof habits)[number]>).schedule;
    put('tc.habits.v1', { habits, completions: damaged ? null : {}, stepChecks: {}, restDays: [] });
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
        // The hatch ray is on today's Sunbeam; a goal of 4 keeps one step from filling it (the packing card has no
        // postcard).
        sunbeam: damaged ? null : { [today]: { keys: ['hatch:first-step'], claimed: false, goal: 4 } },
        postcards: [],
        history: [],
        deckSeed: 'e2eseed01',
        showedUpDays: [today],
      },
      3,
    );
    if (damaged) {
      put('tc.settings.v1', { theme: 'light', sound: null, notifications: null }, 2);
      put('tc.littleSprouts.v1', { parent: null, progress: null, session: null });
      put('tc.memories.v1', { notes: 'oops', themes: null });
      // (the demo coach's old chat, retired in D-192: a damaged copy left on the device harms nothing)
      put('tc.coach.v1', { messages: null, sentAt: null });
      put('tc.focus.v1', { active: {}, sessions: null });
    }
  }, damage === 'shapes');
}

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
};

const savedHabitChecks = (page: Page) =>
  page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tc.habits.v1') ?? '{"state":{}}').state.completions ?? {}).length);

test('blocked site storage: the app still opens, and onboarding runs in memory', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, {
        configurable: true,
        get() {
          throw new DOMException(`Failed to read the '${name}' property from 'Window': Access is denied for this document.`, 'SecurityError');
        },
      });
    }
  });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Skip', exact: true })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome to Mallow Days' })).toBeVisible();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await expect(page.getByLabel('Your name')).toBeVisible();
  expect(errors).toEqual([]);
});

test('full storage: a habit check finishes, nothing is half-saved, and it all lands once there is room', async ({ page }) => {
  const errors = errorsOf(page);
  await seedGarden(page);
  await page.goto('/');
  const check = page.getByRole('button', { name: 'Complete Drink a glass of water' }).first();
  await expect(check).toBeVisible({ timeout: 20_000 });
  // Fill this site's storage, leaving a few characters.
  await page.evaluate(() => {
    let lo = 0;
    let hi = 12_000_000;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + 1) / 2);
      try {
        localStorage.setItem('e2e-junk', 'x'.repeat(mid));
        lo = mid;
      } catch {
        hi = mid - 1;
      }
    }
    localStorage.setItem('e2e-junk', 'x'.repeat(Math.max(0, lo - 40)));
  });
  await check.click();
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Uncheck Drink a glass of water' }).first()).toBeVisible();
  expect(await savedHabitChecks(page)).toBe(0); // not saved yet, and not half-saved
  expect(errors).toEqual([]);
  // Room again: leaving the page saves the check and its XP together.
  await page.evaluate(() => localStorage.removeItem('e2e-junk'));
  await page.reload();
  await expect(page.getByRole('button', { name: 'Uncheck Drink a glass of water' }).first()).toBeVisible({ timeout: 20_000 });
  expect(await savedHabitChecks(page)).toBe(1);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.progress.v1')!).state.xpTotal)).toBeGreaterThan(5);
});

test('full storage: a calm note on Home, and "Try again" saves once there is room', async ({ page }) => {
  const errors = errorsOf(page);
  await seedGarden(page);
  await page.goto('/');
  const check = page.getByRole('button', { name: 'Complete Drink a glass of water' }).first();
  await expect(check).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('storage-notice')).toHaveCount(0);
  await page.evaluate(() => {
    let lo = 0;
    let hi = 12_000_000;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + 1) / 2);
      try {
        localStorage.setItem('e2e-junk', 'x'.repeat(mid));
        lo = mid;
      } catch {
        hi = mid - 1;
      }
    }
    localStorage.setItem('e2e-junk', 'x'.repeat(Math.max(0, lo - 40)));
  });
  await check.click();
  // The day's first step packs Mallow's bag (trips batch): its card comes up over Home first.
  const packing = page.getByRole('dialog', { name: /packed a little bag/ });
  await expect(packing).toBeVisible({ timeout: 10_000 });
  await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
  await expect(packing).toHaveCount(0);
  const note = page.getByTestId('storage-notice');
  await expect(note).toHaveAttribute('data-status', 'full');
  await expect(note).toContainText('Out of space on this device');
  await note.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Still no room')).toBeVisible();
  await page.evaluate(() => localStorage.removeItem('e2e-junk'));
  await note.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('All saved')).toBeVisible();
  await expect(page.getByTestId('storage-notice')).toHaveCount(0);
  expect(await savedHabitChecks(page)).toBe(1);
  expect(errors).toEqual([]);
});

test('damaged saves never show the error card or a blank page', async ({ page }) => {
  const errors = errorsOf(page);
  await seedGarden(page, 'shapes');
  for (const path of ['/', '/habits', '/memories', '/support', '/focus', '/settings']) {
    await page.goto(path);
    await expect(page.locator('#root')).not.toBeEmpty({ timeout: 20_000 });
    await expect(page.getByText(/Something got tangled|Let’s start again/)).toHaveCount(0);
    expect((await page.locator('body').innerText()).trim().length).toBeGreaterThan(0);
  }
  expect(errors).toEqual([]);
});

test('only a real erase in another tab reloads this one', async ({ page, context }) => {
  await seedGarden(page);
  await page.goto('/habits/new');
  const name = page.locator('input').first();
  await expect(name).toBeVisible({ timeout: 20_000 });
  await name.fill('Half-typed habit');
  const other = await context.newPage();
  await other.goto('/legal/terms');
  let reloaded = false;
  page.on('framenavigated', (f) => {
    if (f === page.mainFrame()) reloaded = true;
  });
  // Another tab removes the retired Little Sprouts data (Settings → Your data, D-098) and a store it doesn't need.
  await other.evaluate(() => {
    localStorage.setItem('tc.littleSprouts.v1', JSON.stringify({ state: { parent: null, progress: null, session: null }, version: 1 }));
    localStorage.removeItem('tc.littleSprouts.v1');
    localStorage.removeItem('tc.mood.v1');
  });
  await page.waitForTimeout(1500);
  expect(reloaded).toBe(false);
  await expect(name).toHaveValue('Half-typed habit');
  // The garden itself removed elsewhere is an erase: this tab reloads.
  const navigated = page.waitForEvent('framenavigated');
  await other.evaluate(() => localStorage.removeItem('tc.progress.v1'));
  await navigated;
});

test('the time zone follows the device unless one is picked', async ({ browser }) => {
  const at = new Date('2026-12-02T03:30:00Z'); // Tue 22:30 in New York, Wed 12:30 in Tokyo
  const baseURL = test.info().project.use.baseURL;
  const ny = await browser.newContext({ baseURL, timezoneId: 'America/New_York' });
  const nyPage = await ny.newPage();
  await seedGarden(nyPage);
  await nyPage.clock.install({ time: at });
  await nyPage.goto('/settings');
  await nyPage.getByRole('radio', { name: 'Dark' }).click();
  const storage = await nyPage.evaluate(() => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith('tc.')).map((k) => [k, localStorage.getItem(k)!])));
  expect(JSON.parse(storage['tc.settings.v1']!).state.timeZone).toBeNull();
  await ny.close();

  const tokyo = await browser.newContext({ baseURL, timezoneId: 'Asia/Tokyo' });
  await tokyo.addInitScript((s: Record<string, string>) => {
    if (sessionStorage.getItem('tc.e2e.seeded')) return;
    sessionStorage.setItem('tc.e2e.seeded', '1');
    sessionStorage.setItem('tc.splash.seen', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
  }, storage);
  const tkPage = await tokyo.newPage();
  await tkPage.clock.install({ time: at });
  await tkPage.goto('/habits');
  await expect(tkPage.getByText(/Wednesday/).first()).toBeVisible({ timeout: 20_000 });
  await tokyo.close();
});
