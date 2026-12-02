/**
 * Focus batch: quick timers on Today, with the clock pinned. A 2-minute timer from a task: Mallow works alongside
 * (the 3D world's focus pose), the HUD pill, the 1-minute heads-up, the end (recorded as a focus session), "Add 2
 * minutes", then "Done" checks the task off. A timer survives a reload and a long time away: its end waits for an
 * answer, and "Stop" leaves the task as it was.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePacking, expandToday, focusEntries, openFocusSeeded, saved, TODAY } from './focus-seed';

test.use({ timezoneId: 'UTC' });

type Diagnostics = { focus?: { along: boolean; base: string } };
/**
 * Time passes: the clock jumps (as when the phone was locked) and the app's own ticks notice on their next beat.
 * (`clock.fastForward` would also fire every due timer at once, which stalls the animation frame loop.)
 */
async function later(page: Page, ms: number) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(now + ms);
}

const focusPose = (page: Page) =>
  page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: Diagnostics }).__THREE_GAME_DIAGNOSTICS__?.focus ?? null);

async function startTimer(page: Page, title: string, minutes: number) {
  await expandToday(page);
  await page.getByRole('button', { name: new RegExp(`^${title} — show options`) }).click();
  await page.getByRole('button', { name: `Start a ${minutes}-minute timer for ${title}` }).click();
}

test('a 2-minute timer: alongside Mallow, a heads-up at one minute, the end, Add 2 minutes, then Done', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTimer(page, 'Drink a glass of water', 2);
  const sheet = page.getByRole('dialog', { name: 'Timer for Drink a glass of water' });
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('2 minutes left');
  await expect(sheet).toContainText('Mallow is working alongside you.');
  // the companion works alongside: the Focus screen's pose, on Home (when the 3D world runs)
  if (await focusPose(page)) await expect.poll(() => focusPose(page), { timeout: 15_000 }).toEqual({ along: true, base: 'focus' });
  // closing keeps it running; the HUD's pill shows it and taps back into it
  await sheet.getByRole('button', { name: 'Close. The timer keeps running' }).click();
  await expect(sheet).toHaveCount(0);
  const pill = page.getByRole('button', { name: /^Timer: \d minutes? left for Drink a glass of water/ });
  await expect(pill).toHaveAccessibleName(/^Timer: 2 minutes left/);
  // one minute later: the heads-up (a note in the sheet)
  await later(page, 60_000);
  await expect(pill).toHaveAccessibleName(/^Timer: 1 minute left/);
  await pill.click();
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('1 minute left');
  await expect(sheet.getByText('One minute left.')).toBeVisible();
  // the end: three choices, never a failure
  await later(page, 61_000);
  await expect(sheet).toContainText('Your 2 minutes are done.', { timeout: 10_000 });
  await expect(sheet).toContainText('That counts as 2 minutes of focus.');
  await expect(sheet.getByRole('button', { name: 'Stop' })).toBeVisible();
  const first = (await saved(page, 'tc.focus.v1')).sessions;
  expect(first).toHaveLength(1);
  expect(first[0]).toMatchObject({ status: 'completed', focusedMinutes: 2, plannedMinutes: 2, task: 'Drink a glass of water', dateKey: TODAY });
  expect(Date.parse(first[0].endedAt) - Date.parse(first[0].startedAt)).toBe(120_000);
  // Add 2 minutes: it goes on
  await sheet.getByRole('button', { name: 'Add 2 minutes' }).click();
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('2 minutes left');
  await later(page, 121_000);
  await expect(sheet).toContainText('Your 2 minutes are done.', { timeout: 10_000 });
  // Done: the task is checked off
  await sheet.getByRole('button', { name: 'Done: check off Drink a glass of water' }).click();
  await expect(sheet).toHaveCount(0);
  await closePacking(page);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-water:${TODAY}`]).toMatchObject({ lowEnergy: false });
  const focus = await saved(page, 'tc.focus.v1');
  expect(focus.sessions).toHaveLength(2);
  expect(focus.quick).toBeUndefined();
  expect(focus.active).toBeNull();
  await expect(pill).toHaveCount(0);
  if (await focusPose(page)) await expect.poll(() => focusPose(page), { timeout: 15_000 }).toEqual({ along: false, base: 'idle' });
});

test('a timer survives a reload and a long time away; its end waits for an answer, and Stop changes nothing else', async ({ page }) => {
  await openFocusSeeded(page, focusEntries());
  await startTimer(page, 'Make the bed', 5);
  const sheet = page.getByRole('dialog', { name: 'Timer for Make the bed' });
  await expect(sheet.getByRole('timer')).toHaveAccessibleName('5 minutes left');
  // the heads-up can be turned off (remembered)
  await sheet.getByRole('switch', { name: 'Tell me when 1 minute is left' }).click();
  expect((await saved(page, 'tc.focus.v1')).headsUp).toBe(false);
  await page.reload();
  const pill = page.getByRole('button', { name: /^Timer: \d minutes? left for Make the bed/ });
  await expect(pill).toHaveAccessibleName(/^Timer: 5 minutes left/, { timeout: 20_000 });
  // one at a time: another task's timer shows the running one instead
  await startTimer(page, 'Drink a glass of water', 2);
  const running = page.getByRole('dialog', { name: 'Timer for Make the bed' });
  await expect(running).toContainText('One timer at a time. This one is still running.');
  await expect(running.getByRole('switch', { name: 'Tell me when 1 minute is left' })).toHaveAttribute('aria-checked', 'false');
  await running.getByRole('button', { name: 'Close. The timer keeps running' }).click();
  // an hour away: the time is worked out from the start and the length
  await later(page, 60 * 60_000);
  await expect(running).toContainText('Your 5 minutes are done.', { timeout: 20_000 });
  const s = (await saved(page, 'tc.focus.v1')).sessions[0];
  expect(Date.parse(s.endedAt) - Date.parse(s.startedAt)).toBe(5 * 60_000);
  await running.getByRole('button', { name: 'Stop' }).click();
  await expect(running).toHaveCount(0);
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-bed:${TODAY}`]).toBeUndefined();
  expect((await saved(page, 'tc.focus.v1')).quick).toBeUndefined();
  await expect(pill).toHaveCount(0);
  // the focus session was the day's first step: the bag is packed
  await closePacking(page);
});
