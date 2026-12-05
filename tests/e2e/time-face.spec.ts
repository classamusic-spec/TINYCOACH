/**
 * b9 time, "Time you can see": the sun face and "Show time as", in the running app (seeded saves, the clock pinned to
 * 10:00 UTC on Thursday 3 Dec 2026, as the focus specs).
 * - A 2-minute quick timer with "Picture only": the face and no digits on the timer, its name has the minutes; the HUD
 *   pill says "Timer"; the choice survives a reload; the heads-up still comes once; the sky warms in the last part.
 * - "Minutes only": the digits and no sun (the sheet and the pill); the Focus screen follows the choice, set in
 *   Settings too; paused, the face stays and says so.
 * - No console errors. Mobile (390×664) and desktop (1280×800).
 * Screenshots (the brief's set: start, halfway, the warm part and the end in light, dark and high contrast; the Focus
 * screen; the pill; 390×844 and 130 % text) go to `TC_TIME_SHOTS` when it is set.
 */
import { expect, test, type Page } from '@playwright/test';
import { expandToday, focusEntries, openFocusSeeded, saved } from './focus-seed';

test.use({ timezoneId: 'UTC' });

/**
 * The focus specs' save, with the snail's hello already given (its card would come up in the middle of a timer, as
 * layout-b7.spec.ts notes), and any extra keys.
 */
const seed = (extra: Record<string, string> = {}) => ({
  ...focusEntries(),
  'tc.visitors.v1': JSON.stringify({ state: { firstVisits: { snail: '2026-11-25' }, greeted: ['snail'] }, version: 2 }),
  ...extra,
});

/** Console errors and page errors, for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** Time passes: the clock jumps (as when the phone was locked) and the app's own ticks notice on their next beat. */
async function later(page: Page, ms: number) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(now + ms);
}

async function startTimer(page: Page, title: string, minutes: number) {
  await expandToday(page);
  await page.getByRole('button', { name: new RegExp(`^${title} — show options`) }).click();
  await page.getByRole('button', { name: `Start a ${minutes}-minute timer for ${title}` }).click();
}

/** Mallow's lines as screen readers hear them (the speech bubble's live region), from now on. */
async function listenToMallow(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __said: string[] };
    w.__said = [];
    const read = (n: Node | null) => {
      const el = n && (n.nodeType === 3 ? n.parentElement : (n as Element));
      if (!el || !el.matches?.('p.sr-only[aria-live="polite"]') || el.closest('[role=dialog]')) return;
      const t = (el.textContent ?? '').trim();
      if (t && w.__said[w.__said.length - 1] !== t) w.__said.push(t);
    };
    new MutationObserver((rs) => rs.forEach((r) => read(r.target))).observe(document.body, { subtree: true, childList: true, characterData: true });
  });
}
const mallowSaid = (page: Page) => page.evaluate(() => (window as unknown as { __said: string[] }).__said);

test('a 2-minute timer with “Picture only”: the face and no digits, the minutes in its name; it survives a reload; the heads-up comes once', async ({ page }) => {
  const errors = watchErrors(page);
  await openFocusSeeded(page, seed());
  await startTimer(page, 'Drink a glass of water', 2);
  const sheet = page.getByRole('dialog', { name: 'Timer for Drink a glass of water' });
  const timer = sheet.getByRole('timer');
  // the default: the picture and the minutes (on the face's sky)
  await expect(timer).toHaveAccessibleName('2 minutes left');
  await expect(timer.locator('svg[data-time-face]')).toBeVisible();
  await expect(timer).toContainText('2minutes left');
  // Picture only
  const choice = sheet.getByRole('radiogroup', { name: 'Show time as' });
  await choice.getByRole('radio', { name: 'Picture only' }).click();
  await expect(choice.getByRole('radio', { name: 'Picture only' })).toHaveAttribute('aria-checked', 'true');
  await expect(timer.locator('svg[data-time-face]')).toBeVisible();
  expect(await timer.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  await expect(timer).toHaveAccessibleName('2 minutes left');
  expect((await saved(page, 'tc.focus.v1')).showTimeAs).toBe('picture');
  // the HUD pill: "Timer" and the disc, its name with the minutes
  await sheet.getByRole('button', { name: 'Close. The timer keeps running' }).click();
  const pill = page.getByRole('button', { name: /^Timer: 2 minutes left for Drink a glass of water/ });
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('Timer');
  expect(await pill.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  await expect(pill.locator('[data-time-disc]')).toBeVisible();
  // a reload keeps the choice
  await page.reload();
  await expect(pill).toBeVisible({ timeout: 20_000 });
  expect(await pill.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  await pill.click();
  await expect(sheet.getByRole('radiogroup', { name: 'Show time as' }).getByRole('radio', { name: 'Picture only' })).toHaveAttribute('aria-checked', 'true');
  expect(await timer.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  // one minute later: the heads-up, once (a note in the sheet, and Mallow says it once)
  await listenToMallow(page);
  await later(page, 60_000);
  await expect(timer).toHaveAccessibleName('1 minute left');
  await expect(sheet.getByText('One minute left.')).toBeVisible();
  await page.waitForTimeout(4_000);
  await later(page, 10_000);
  await page.waitForTimeout(3_000);
  const headsUps = (await mallowSaid(page)).filter((t) => /^(One minute left\.|About one minute to go\.)$/.test(t));
  expect(headsUps).toHaveLength(1);
  expect(await timer.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  // the last fifth of a 2-minute timer: the sky warms (a picture only: nothing flashes, the words above say it all)
  await expect(timer.locator('svg[data-time-face]')).toHaveAttribute('data-phase', 'running');
  await later(page, 30_000);
  await expect(timer.locator('svg[data-time-face]')).toHaveAttribute('data-phase', 'warm');
  // the end: the sun rests on the horizon under a gold sky; the choices as ever
  await later(page, 30_000);
  await expect(sheet).toContainText('Your 2 minutes are done.', { timeout: 10_000 });
  await expect(sheet.locator('svg[data-time-face]')).toHaveAttribute('data-phase', 'end');
  await sheet.getByRole('button', { name: 'Stop' }).click();
  await expect(sheet).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('“Minutes only”: the digits and no sun; the Focus screen follows the choice (set in Settings too), and paused the face stays', async ({ page }) => {
  const errors = watchErrors(page);
  await openFocusSeeded(page, seed());
  await startTimer(page, 'Make the bed', 5);
  const sheet = page.getByRole('dialog', { name: 'Timer for Make the bed' });
  const timer = sheet.getByRole('timer');
  await sheet.getByRole('radiogroup', { name: 'Show time as' }).getByRole('radio', { name: 'Minutes only' }).click();
  await expect(timer).toContainText('5minutes left');
  await expect(timer.locator('svg[data-time-face]')).toHaveCount(0);
  await expect(sheet.locator('svg[data-time-face]')).toHaveCount(0);
  await expect(timer).toHaveAccessibleName('5 minutes left');
  // the pill: the minutes, no disc
  await sheet.getByRole('button', { name: 'Close. The timer keeps running' }).click();
  const pill = page.getByRole('button', { name: /^Timer: 5 minutes left for Make the bed/ });
  await expect(pill).toContainText('5 min left');
  await expect(pill.locator('[data-time-disc]')).toHaveCount(0);
  await pill.click();
  await sheet.getByRole('button', { name: 'Stop' }).click();
  await expect(sheet).toHaveCount(0);
  // the Focus screen: the clock and no sun
  await page.goto('/focus');
  await page.getByRole('radio', { name: /^10 minutes/ }).click();
  await page.getByRole('button', { name: 'Start focusing' }).click();
  const clock = page.getByRole('timer');
  await expect(clock).toHaveAccessibleName('10 minutes left');
  await expect(clock).toContainText(/10:00|09:5\d/);
  await expect(clock.locator('svg[data-time-face]')).toHaveCount(0);
  // Settings → What helps you → Show time as: Picture only
  await page.goto('/settings');
  const group = page.getByRole('radiogroup', { name: 'Show time as' });
  await group.getByRole('radio', { name: /^Picture only/ }).click();
  await expect(group.getByRole('radio', { name: /^Picture only/ })).toHaveAttribute('aria-checked', 'true');
  expect((await saved(page, 'tc.focus.v1')).showTimeAs).toBe('picture');
  // back to Focus (the session ran on): the face, and no digits on it
  await page.goto('/focus');
  await expect(clock.locator('svg[data-time-face]')).toBeVisible();
  await expect(clock).toHaveAccessibleName(/^(10|9) minutes left$/);
  expect(await clock.evaluate((el) => el.textContent ?? '')).not.toMatch(/\d/);
  // paused: the sun stays where it is, and the face says "Paused"
  await page.getByRole('button', { name: 'Pause' }).click();
  await expect(clock.locator('[data-paused]')).toBeVisible();
  await expect(clock).toHaveAccessibleName(/minutes left\. Paused$/);
  const before = await clock.locator('svg[data-time-face]').getAttribute('data-left');
  await later(page, 3 * 60_000);
  await page.waitForTimeout(1_000);
  await expect(clock.locator('svg[data-time-face]')).toHaveAttribute('data-left', before!);
  await page.getByRole('button', { name: 'Resume' }).click();
  await expect(clock.locator('[data-paused]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

/* ------------------------------------------------------------------ the brief's screenshots (TC_TIME_SHOTS) */

const SHOTS = process.env.TC_TIME_SHOTS;
type Look = { name: string; theme: 'light' | 'dark'; hc?: boolean; scale?: number };
const settingsFor = (l: Look) => JSON.stringify({ state: { theme: l.theme, highContrast: !!l.hc, textScale: l.scale ?? 1 }, version: 4 });
const project = () => test.info().project.name;

async function shot(page: Page, name: string) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/${project()}-${name}.png` });
}

for (const look of [
  { name: 'light', theme: 'light' },
  { name: 'dark', theme: 'dark' },
  { name: 'hc', theme: 'light', hc: true },
] as Look[]) {
  test(`screenshots: the quick timer’s face through its time, the pill and the Focus screen (${look.name})`, async ({ page }) => {
    test.skip(!SHOTS, 'only when TC_TIME_SHOTS is set');
    const errors = watchErrors(page);
    await openFocusSeeded(page, seed({ 'tc.settings.v1': settingsFor(look) }));
    await startTimer(page, 'Make the bed', 10);
    const sheet = page.getByRole('dialog', { name: 'Timer for Make the bed' });
    await expect(sheet.getByRole('timer')).toHaveAccessibleName('10 minutes left');
    await shot(page, `${look.name}-1-start`);
    await later(page, 5 * 60_000);
    await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
    await shot(page, `${look.name}-2-halfway`);
    await later(page, 4 * 60_000 + 40_000);
    await expect(sheet.locator('svg[data-time-face]')).toHaveAttribute('data-phase', 'warm');
    await shot(page, `${look.name}-3-warm`);
    if (look.name === 'light') {
      // the other two choices, in the warm part
      const choice = sheet.getByRole('radiogroup', { name: 'Show time as' });
      await choice.getByRole('radio', { name: 'Picture only' }).click();
      await shot(page, `${look.name}-3-warm-picture-only`);
      await choice.getByRole('radio', { name: 'Minutes only' }).click();
      await shot(page, `${look.name}-3-warm-minutes-only`);
      await choice.getByRole('radio', { name: 'Picture and minutes' }).click();
    }
    // the pill (the sheet closed)
    await sheet.getByRole('button', { name: 'Close. The timer keeps running' }).click();
    await expect(sheet).toHaveCount(0);
    await page.waitForTimeout(2_500); // (a toast or a line that was waiting comes and settles first)
    await shot(page, `${look.name}-4-pill`);
    // the end (its choices open by themselves on Home)
    await later(page, 30_000);
    await expect(sheet).toContainText('Your 10 minutes are done.', { timeout: 15_000 });
    await shot(page, `${look.name}-5-end`);
    await sheet.getByRole('button', { name: 'Stop' }).click();
    await expect(sheet).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test(`screenshots: the Focus screen, running and paused (${look.name})`, async ({ page }) => {
    test.skip(!SHOTS, 'only when TC_TIME_SHOTS is set');
    const errors = watchErrors(page);
    // (a page of its own: under the test's pinned clock, the panel's fade stalls after the clock has jumped on Home)
    await openFocusSeeded(page, seed({ 'tc.settings.v1': settingsFor(look) }));
    await page.goto('/focus');
    await page.getByRole('radio', { name: /^25 minutes/ }).click();
    await page.getByRole('button', { name: 'Start focusing' }).click();
    await expect(page.getByRole('timer')).toBeVisible();
    await page.waitForTimeout(2_000); // (the panel's fade settles before the clock jumps)
    await later(page, 7 * 60_000);
    await expect(page.getByRole('timer')).toHaveAccessibleName('18 minutes left');
    await shot(page, `${look.name}-6-focus`);
    await page.getByRole('button', { name: 'Pause' }).click();
    await expect(page.getByRole('timer')).toHaveAccessibleName(/Paused$/);
    await shot(page, `${look.name}-7-focus-paused`);
    expect(errors).toEqual([]);
  });
}

test('screenshots: a tall phone, 130 % text, “Do it together” and Settings', async ({ page }) => {
  test.skip(!SHOTS || project() !== 'mobile', 'only when TC_TIME_SHOTS is set (phones)');
  const errors = watchErrors(page);
  // 390×844, light: the sheet and the Focus screen
  await page.setViewportSize({ width: 390, height: 844 });
  await openFocusSeeded(page, seed());
  await startTimer(page, 'Make the bed', 5);
  const sheet = page.getByRole('dialog', { name: 'Timer for Make the bed' });
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  await later(page, 2 * 60_000);
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('3 minutes left');
  await shot(page, 'tall-sheet');
  await sheet.getByRole('button', { name: 'Stop' }).click();
  // "Do it together" with a gentle timer: the small face (light, then dark below)
  await expandToday(page);
  await page.getByRole('button', { name: /^Drink a glass of water — show options/ }).click();
  await page.getByRole('button', { name: /^Do it together: Drink a glass of water/ }).click();
  const together = page.getByRole('dialog', { name: 'Doing Drink a glass of water together' });
  await together.getByRole('button', { name: 'A 10-minute timer' }).click();
  await expect(together.getByRole('timer')).toHaveAccessibleName('10 minutes left');
  await later(page, 3 * 60_000);
  await expect(together.getByRole('timer')).toHaveAccessibleName('7 minutes left');
  await shot(page, 'tall-together');
  await together.getByRole('button', { name: 'Not now: stop doing it together' }).click();
  // Settings → What helps you → Show time as
  await page.goto('/settings');
  await page.getByRole('radiogroup', { name: 'Show time as' }).scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('show-time')?.scrollIntoView({ block: 'center' }));
  await shot(page, 'tall-settings');
  expect(errors).toEqual([]);
});

test('screenshots: 130 % text on a short phone, and dark Settings and together', async ({ page }) => {
  test.skip(!SHOTS || project() !== 'mobile', 'only when TC_TIME_SHOTS is set (phones)');
  const errors = watchErrors(page);
  await openFocusSeeded(page, seed({ 'tc.settings.v1': settingsFor({ name: 'big', theme: 'light', scale: 1.3 }) }));
  await startTimer(page, 'Make the bed', 5);
  const sheet = page.getByRole('dialog', { name: 'Timer for Make the bed' });
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  await later(page, 60_000);
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('4 minutes left');
  await shot(page, 'text130-sheet');
  // the options under the face, scrolled into view (the sheet scrolls when the text is this large)
  await sheet.evaluate((el) => el.scrollTo({ top: el.scrollHeight }));
  await expect(sheet.getByRole('radiogroup', { name: 'Show time as' })).toBeInViewport();
  await shot(page, 'text130-sheet-options');
  await sheet.getByRole('button', { name: 'Stop' }).click();
  await page.goto('/settings');
  await page.getByRole('radiogroup', { name: 'Show time as' }).scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('show-time')?.scrollIntoView({ block: 'center' }));
  await shot(page, 'text130-settings');
  expect(errors).toEqual([]);
});

test('screenshots: dark “Do it together” and dark Settings', async ({ page }) => {
  test.skip(!SHOTS || project() !== 'mobile', 'only when TC_TIME_SHOTS is set (phones)');
  const errors = watchErrors(page);
  await openFocusSeeded(page, seed({ 'tc.settings.v1': settingsFor({ name: 'dark', theme: 'dark' }) }));
  await expandToday(page);
  await page.getByRole('button', { name: /^Drink a glass of water — show options/ }).click();
  await page.getByRole('button', { name: /^Do it together: Drink a glass of water/ }).click();
  const together = page.getByRole('dialog', { name: 'Doing Drink a glass of water together' });
  await together.getByRole('button', { name: 'A 5-minute timer' }).click();
  await expect(together.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  await later(page, 4 * 60_000 + 30_000);
  await expect(together.getByRole('timer')).toHaveAccessibleName('1 minute left');
  await shot(page, 'dark-together-warm');
  await together.getByRole('button', { name: 'Not now: stop doing it together' }).click();
  await page.goto('/settings');
  await page.getByRole('radiogroup', { name: 'Show time as' }).scrollIntoViewIfNeeded();
  await page.evaluate(() => document.getElementById('show-time')?.scrollIntoView({ block: 'center' }));
  await shot(page, 'dark-settings');
  expect(errors).toEqual([]);
});
