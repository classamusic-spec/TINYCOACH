/**
 * Flavor pass, shell — calm by design, through the real app on both projects (clock pinned, New York):
 * - a fresh onboarding's day one shows Mallow, care and Today: tabs Home · Habits · Settings, a two-tip tour, a HUD with
 *   no numbers, no Week in bloom or bonus quests, and (once the trips track's gate is in) no bag after the first step;
 * - the next day the Island tab, Watch and trips appear, with one quiet note whose "Show me" walks through them;
 * - the third day brings Week in bloom (its card on a new week), bonus quests and the wardrobe, with their own note.
 */
import { expect, test } from '@playwright/test';
import { energyAskedOn, finishTour, skipSplash } from './helpers';
import { askedKeys, closeCards, disclosure, markMorningShown, newGarden, ny, onboardFresh, openSeeded, tabs, TZ, walkSpotlight } from './shellSeed';

test.use({ timezoneId: TZ });

const shot = (page: import('@playwright/test').Page, name: string) =>
  page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-shell-${name}.png` });

test('day one ends with a reason and a way to come back: Mallow’s plan for tomorrow and a hello-tomorrow offer', async ({ page }) => {
  // audit 2026-12-02 (retention 1): trips come on the 2nd day, so day one used to end with no promise and no offer
  await page.clock.install({ time: ny(3, 10) });
  await skipSplash(page);
  await onboardFresh(page);
  expect(await finishTour(page)).toBe(2);
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  // Mallow's own small plan, said once at a calm moment (the bubble, or the speech chip on a short phone): it waits
  // for the cards that come first (the day's postcard; on a phone, the Home Screen note), which close as they come
  const line = page.locator('p[aria-live="polite"]').filter({ hasText: 'Tomorrow I might pack my bag and explore.' });
  await expect
    .poll(
      async () => {
        if ((await page.getByRole('dialog').or(page.getByRole('alertdialog')).count()) > 0) await page.keyboard.press('Escape');
        return line.count();
      },
      { timeout: 50_000, intervals: [1000] },
    )
    .toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tc.moments.v1') ?? '{}').state?.tomorrowSaid)).toBe(true);
  // Today's card offers a hello tomorrow through the person's own calendar
  const card = page.getByTestId('reminder-nudge');
  await card.scrollIntoViewIfNeeded({ timeout: 20_000 });
  await expect(card).toContainText('Want a hello tomorrow?');
  await shot(page, 'day1-tomorrow');
});

test('day one shows Mallow, care and Today; the next day the Island tab, Watch and trips appear with one note', async ({ page }) => {
  await page.clock.install({ time: ny(3, 10) });
  await skipSplash(page);
  await onboardFresh(page);

  // Day one: the tour is the next step and care, nothing else.
  expect(await finishTour(page)).toBe(2);
  await expect.poll(() => tabs(page)).toEqual(['Home', 'Habits', 'Settings']);
  await expect(page.getByRole('link', { name: /Coach/ })).toHaveCount(0);
  // A HUD with no numbers (the details are a tap away), and Today without the later parts.
  const hud = page.locator('#tc-hud');
  await expect(hud.getByRole('button', { name: 'Show growth details' })).toBeVisible();
  expect(await hud.textContent()).not.toMatch(/\d|Lv/);
  await expect(page.getByTestId('week-strip')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^Bonus quests/ })).toHaveCount(0);
  expect(await disclosure(page)).toMatchObject({ origin: 'new', unlocked: {} });
  await shot(page, 'day1');

  // The first step. Trips aren't shown on day one: once the trips track consults its gate, no bag packs.
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  const bag = page.getByRole('dialog', { name: /packed a little bag/ });
  const gated = (await askedKeys(page)).includes('trips');
  if (gated) {
    await page.waitForTimeout(2500);
    await expect(bag).toHaveCount(0);
  } else {
    test.info().annotations.push({ type: 'trips gate', description: 'not in this branch (explore builds it): the day-one bag is tolerated' });
  }
  await closeCards(page);

  // The next day, when the app opens: the Island tab, with one quiet note. (b7: that day's morning reveal is marked
  // shown and the energy question asked: this is about what appears)
  await energyAskedOn(page, '2026-12-04');
  await markMorningShown(page, ny(4, 10));
  await page.clock.setSystemTime(ny(4, 10));
  await page.reload();
  await expect.poll(() => tabs(page), { timeout: 20_000 }).toEqual(['Home', 'Habits', 'Island', 'Settings']);
  const state = await disclosure(page);
  expect(Object.keys(state.unlocked).sort()).toEqual(['island', 'trips', 'watch']);
  const note = page.getByTestId('intro-note');
  // (without the trips gate, day one's bag was a trip taken: exploring and the Island tab count as used, so they
  // appear without an introduction and the note is Watch's alone)
  await expect(note).toHaveText(gated ? /New: the Island tab, exploring and Watch\./ : /New: Watch\./, { timeout: 30_000 });
  await expect(page.getByTestId('intro-note')).toHaveCount(1);
  const watch = page.locator('#tc-watch-button');
  if (await watch.count()) await expect(watch).toBeVisible(); // (the watch track's button, once merged)
  await shot(page, 'day2-note');

  // Show me walks through what appeared (the Sunbeam carries the trips introduction), then the note is answered.
  await note.getByRole('button', { name: 'Show me' }).click();
  if (gated || (await page.locator('#tc-watch-button').count())) {
    const titles = await walkSpotlight(page);
    if (gated) expect(titles).toEqual(expect.arrayContaining(['Exploring', 'The Island tab']));
  }
  await expect(page.getByTestId('intro-note')).toHaveCount(0);
  expect(Object.keys((await disclosure(page)).introduced).sort()).toEqual(['island', 'trips', 'watch']);

  // Answered once: it doesn't come back, and the Island tab leads to the island.
  await page.reload();
  await page.waitForTimeout(5000);
  await expect(page.getByTestId('intro-note')).toHaveCount(0);
  await closeCards(page, 0); // (the day-two install moment, "Keep Mochi on your Home Screen", may be up)
  await page.getByRole('link', { name: 'Island' }).click();
  await expect(page).toHaveURL(/\/island/);
});

test('the third day: Week in bloom (its card on a new week), bonus quests and the wardrobe, with their note', async ({ page }) => {
  // Hatched Thursday 3 Dec, back on Sunday 6 Dec (the Island tab, trips and Watch already introduced), and now Monday.
  const seen = { island: '2026-12-06', trips: '2026-12-06', watch: '2026-12-06' };
  await openSeeded(page, newGarden([3, 6], { unlocked: seen, introduced: seen }), ny(7, 10));
  await expect.poll(() => tabs(page)).toEqual(['Home', 'Habits', 'Island', 'Settings']);
  // The week card: a new week's first visit (the hatch week's was seen).
  const week = page.getByRole('alertdialog', { name: 'Week in bloom' });
  await expect(week).toBeVisible({ timeout: 30_000 });
  await week.getByRole('button', { name: 'Keep my plan' }).click();
  await expect(week).toHaveCount(0);
  // Then, when Home is calm, one note for the three parts that appeared together.
  const note = page.getByTestId('intro-note');
  await expect(note).toHaveText(/New: Week in bloom, bonus quests and the wardrobe\./, { timeout: 30_000 });
  await expect(page.getByTestId('week-strip')).toBeVisible();
  await expect(page.locator('#tc-bonus-quests')).toBeAttached();
  await shot(page, 'day3-note');
  await note.getByRole('button', { name: 'Show me' }).click();
  const titles = await walkSpotlight(page);
  expect(titles).toEqual(expect.arrayContaining(['Week in bloom', 'Bonus quests', 'The wardrobe']));
  await expect(page.getByTestId('intro-note')).toHaveCount(0);
  // The quests are on Today, and OK-or-Show-me never brings the note back.
  await page.getByRole('button', { name: /^Bonus quests/ }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: /^Bonus quests/ })).toBeVisible();
  const state = await disclosure(page);
  expect(Object.keys(state.unlocked).sort()).toEqual(['island', 'quests', 'trips', 'wardrobe', 'watch', 'week']);
  expect(state.introduced).toMatchObject({ week: '2026-12-07', quests: '2026-12-07', wardrobe: '2026-12-07' });
});
