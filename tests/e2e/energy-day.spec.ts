/**
 * Batch b7 (energy): days shaped by energy, in the running app (both projects).
 * - The first calm open of a day asks "How’s your energy today?" (the moment's turn: features/energy/EnergyMoment.tsx).
 *   Low → Today's rows show each task's tiny version → checking one saves `lowEnergy: true`; the answer is saved for the
 *   day, the chip says it, Mallow takes it slow (the world's slow-day tempo), and a reload doesn't ask again.
 * - Skip for today leaves no answer and doesn't ask again; Today's chip answers later. Good brings one gentle offer.
 * - (b7 audit) Mallow's line about the answer holds the day's order: the next turn (the snail's first hello) waits for
 *   the whole line and the calm gap. The good day's offer counts nothing: "Show it in Today" opens the quest in Today's
 *   Bonus quests, where checking it is what counts.
 * Seeds: the focus specs' Blossom on day 12 (six habits, each with a tiny version), the clock pinned to 10:00 on
 * Thursday 3 Dec 2026 (UTC), and an energy record that first knew the question the day before.
 */
import { expect, test, type Page } from '@playwright/test';
import { closePacking, expandToday, focusEntries, openFocusSeeded, saved, TODAY } from './focus-seed';
import { ENERGY_LINES } from '../../src/features/home/lines/energy';

/** How long Mallow's line about the answer shows (features/energy/EnergyCard.tsx LINE_MS), and the calm gap after a
 * celebration (moments/sequence.ts GAP_MS). */
const LINE_MS = 4200;
const GAP_MS = 1800;

test.use({ timezoneId: 'UTC' });

const YESTERDAY = '2026-12-02';
const withEnergy = (state: Record<string, unknown> = {}) => ({
  ...focusEntries(),
  'tc.energy.v1': JSON.stringify({ state: { days: {}, asked: null, since: YESTERDAY, offered: null, ...state }, version: 1 }),
});
const question = (page: Page) => page.getByRole('alertdialog', { name: 'How’s your energy today?' });
type Diag = { __THREE_GAME_DIAGNOSTICS__?: { wander?: { slow?: boolean } } };

test('first open: the question, then Low: tiny versions are the tasks, a check is saved as low energy', async ({ page }) => {
  await openFocusSeeded(page, withEnergy());
  const card = question(page);
  await expect(card).toBeVisible({ timeout: 30_000 });
  for (const name of ['Low energy', 'Okay energy', 'Good energy']) await expect(card.getByRole('button', { name })).toBeVisible();
  await expect(card.getByRole('button', { name: 'Skip for today' })).toBeVisible();
  // asked as it shows: never twice that day
  expect((await saved(page, 'tc.energy.v1')).asked).toBe(TODAY);
  await card.getByRole('button', { name: 'Low energy' }).click();
  await expect(card).toHaveCount(0);
  expect((await saved(page, 'tc.energy.v1')).days).toEqual({ [TODAY]: 'low' });

  // Today: the tiny version is the task, the chip says the day's energy
  await expandToday(page);
  const morning = page.getByRole('region', { name: 'Morning routine' });
  await expect(morning.getByRole('button', { name: 'Complete Take one sip' })).toBeVisible();
  await expect(morning.getByRole('button', { name: 'Complete Straighten the pillow' })).toBeVisible();
  await expect(morning.getByText('Drink a glass of water')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Energy: low. Change today’s energy' })).toBeVisible();

  // check the tiny version: saved with the existing low-energy flag
  await morning.getByRole('button', { name: 'Complete Take one sip' }).click();
  await expect.poll(async () => (await saved(page, 'tc.habits.v1')).completions[`habit:h-water:${TODAY}`]?.lowEnergy, { timeout: 10_000 }).toBe(true);
  await closePacking(page);
  await expect(morning.getByRole('button', { name: 'Uncheck Take one sip' })).toBeVisible();

  // Mallow takes it slow too (the world's slow-day tempo), where the world runs
  const slow = await page.evaluate(() => (window as unknown as Diag).__THREE_GAME_DIAGNOSTICS__?.wander?.slow);
  if (slow !== undefined) expect(slow).toBe(true);

  // a second open the same day: no question
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(9000);
  await expect(question(page)).toHaveCount(0);
  expect((await saved(page, 'tc.energy.v1')).days).toEqual({ [TODAY]: 'low' });
});

test('Skip for today leaves no answer and never asks twice; the chip answers later, and Good brings one offer', async ({ page }) => {
  await openFocusSeeded(page, withEnergy());
  await expect(question(page)).toBeVisible({ timeout: 30_000 });
  await question(page).getByRole('button', { name: 'Skip for today' }).click();
  await expect(question(page)).toHaveCount(0);
  expect(await saved(page, 'tc.energy.v1')).toMatchObject({ days: {}, asked: TODAY });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(9000);
  await expect(question(page)).toHaveCount(0);

  // later, from Today's header
  await expandToday(page);
  await page.getByRole('button', { name: 'How’s your energy?' }).click();
  await expect(question(page)).toBeVisible();
  await question(page).getByRole('button', { name: 'Good energy' }).click();
  const offer = page.getByRole('alertdialog', { name: 'One extra, if you like' });
  await expect(offer).toBeVisible();
  await expect(offer.getByTestId('energy-offer')).toContainText('Here’s one bonus quest');
  await offer.getByRole('button', { name: 'Not now' }).click();
  await expect(offer).toHaveCount(0);
  expect(await saved(page, 'tc.energy.v1')).toMatchObject({ days: { [TODAY]: 'good' }, offered: TODAY });
  // a good day looks as usual
  await expect(page.getByRole('region', { name: 'Morning routine' }).getByRole('button', { name: 'Complete Drink a glass of water' })).toBeVisible();
});

/** Mallow's line now, as screen readers hear it (ThoughtBubble's live region). */
const lineNow = (page: Page) => page.evaluate(() => document.querySelector('main div.fixed.inset-0.z-20 > p.sr-only[aria-live="polite"]')?.textContent ?? '');
/** Anything else that celebrates or announces on screen: a toast or a card. */
const othersNow = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-toast], [role=dialog], [role=alertdialog]')].map((e) => (e.getAttribute('aria-labelledby') ? document.getElementById(e.getAttribute('aria-labelledby')!)?.textContent : e.textContent)?.trim().slice(0, 40) ?? ''),
  );

test('Mallow’s line about the answer is never stepped on: the next turn waits for it and the calm gap (b7 audit)', async ({ page }) => {
  // (the snail's first hello is due on this open too: it used to land 1.3 s into the line)
  await openFocusSeeded(page, withEnergy());
  const card = question(page);
  await expect(card).toBeVisible({ timeout: 30_000 });
  await card.getByRole('button', { name: 'Low energy' }).click();
  await expect(card).toHaveCount(0);
  await expect.poll(() => lineNow(page), { timeout: 5_000, intervals: [50] }).toMatch(new RegExp(`^(${ENERGY_LINES.low.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`));
  const lineAt = Date.now();
  const line = await lineNow(page);
  // the whole line, with nothing on top of it
  while (Date.now() - lineAt < LINE_MS - 400) {
    expect(await othersNow(page)).toEqual([]);
    expect(await lineNow(page)).toBe(line);
    await page.waitForTimeout(150);
  }
  // then the calm gap, then the next turn: the snail's hello
  await expect(page.locator('[data-toast]', { hasText: 'A snail came by' })).toBeVisible({ timeout: 20_000 });
  expect(Date.now() - lineAt).toBeGreaterThanOrEqual(LINE_MS + GAP_MS - 700);
});

test('a good day’s offer counts nothing: “Show it in Today” opens the quest in Today’s Bonus quests, to check there (b7 audit)', async ({ page }) => {
  await openFocusSeeded(page, withEnergy({ asked: TODAY }));
  await expandToday(page);
  await page.getByRole('button', { name: 'How’s your energy?' }).click();
  await question(page).getByRole('button', { name: 'Good energy' }).click();
  const offer = page.getByRole('alertdialog', { name: 'One extra, if you like' });
  await expect(offer).toBeVisible();
  await expect(offer.getByRole('button', { name: 'Done' })).toHaveCount(0);
  const quest = ((await offer.getByTestId('energy-offer').locator('p').nth(1).textContent()) ?? '').trim();
  expect(quest.length).toBeGreaterThan(3);
  await offer.getByRole('button', { name: 'Show it in Today' }).click();
  await expect(offer).toHaveCount(0);
  // the Bonus quests are open with this one in view, its check focused; nothing is credited yet
  const check = page.getByRole('button', { name: `Mark done: ${quest}` });
  await expect(check).toBeInViewport({ timeout: 5_000 });
  await expect(check).toBeFocused();
  const credited = async () => Object.keys((await saved(page, 'tc.progress.v1')).awards ?? {}).filter((k) => k.startsWith(`quest:${TODAY}:`));
  expect(await credited()).toEqual([]);
  // checked there, it counts (the bonus quests' own tiny step)
  await check.click();
  await expect.poll(credited).toHaveLength(1);
  await expect(page.getByRole('button', { name: `Uncheck: ${quest}` })).toBeVisible();
});
