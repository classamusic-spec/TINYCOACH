/**
 * Seasons on the island (seasons engineer, 2026-12-01): each season's arrival is said once (Mallow's line and a gentle
 * toast), the seasonal hats are on the shelf in their season and rest out of it, and the dated moments come on their
 * days — the solstice's lanterns, a seed for the year, a full moon — and through the QA hooks. Dates are pinned with
 * the page clock (New York, the demo's garden hatched 29 days before: arc batch).
 */
import { expect, test, type Page } from '@playwright/test';
import { skipIntro, skipSplash, skipTour } from './helpers';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'America/New_York' });

type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (spec: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: {
    world: { season: string | null; moments: { solstice: boolean; fullMoon: boolean; grove: { spot: number; step: number; ribbons: number }[] } };
    drawList: () => { name: string }[];
  };
};

async function startDemo(page: Page, when: string) {
  await page.clock.install({ time: new Date(when) });
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__);
}

/** What Mallow says (the live line screen readers hear). */
const line = (page: Page) => page.locator('p.sr-only[aria-live="polite"]');
const toastTitled = (page: Page, title: string) => page.locator('[data-toast]').filter({ hasText: title });
const seasonsSaved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('tc.seasons.v1') ?? '{"state":{}}').state);
const world = (page: Page) => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.world);
const drawn = (page: Page, name: string) =>
  page.evaluate((n) => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.drawList().some((d) => d.name === n), name);

const ARRIVALS = [
  { season: 'spring', when: '2027-03-03T12:00:00-05:00', title: 'Spring on the island', said: 'The first blossoms are out. I counted three.' },
  { season: 'summer', when: '2027-06-03T12:00:00-04:00', title: 'Summer on the island', said: 'It is summer. The fireflies come out after sunset.' },
  { season: 'autumn', when: '2027-09-03T12:00:00-04:00', title: 'Autumn on the island', said: 'The leaves are turning gold. One fell on me.' },
  { season: 'winter', when: '2026-12-03T12:00:00-05:00', title: 'Winter on the island', said: 'Snow! The island is white and very quiet.' },
] as const;

for (const a of ARRIVALS) {
  test(`${a.season} arrives once: Mallow says it and a gentle toast shows`, async ({ page }) => {
    await startDemo(page, a.when);
    await expect(toastTitled(page, a.title)).toBeVisible({ timeout: 20_000 });
    await expect(line(page)).toHaveText(a.said);
    expect((await world(page)).season).toBe(a.season);
    const year = a.season === 'winter' ? '2026' : '2027';
    expect((await seasonsSaved(page)).arrivals).toContain(`${year}-${a.season}`);
    // the next visit (a reload) doesn't say it again
    await page.reload();
    await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__);
    await page.waitForTimeout(7_000);
    await expect(toastTitled(page, a.title)).toHaveCount(0);
    await expect(line(page)).not.toHaveText(a.said);
  });
}

// journal track (flavor pass), hidden until earned: the Wardrobe shows what you own and what you can get now, so a
// seasonal hat you don't have is on the shelf in its season only; out of season it isn't shown, and one plain line
// says seasonal hats come back (no resting cards, no countdown, no "limited").
test('seasonal hats are on the shelf in their season, and one line says the others come back', async ({ page }) => {
  await startDemo(page, '2027-03-03T12:00:00-05:00');
  // enough Dewdrops for any hat, so only the season decides
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('tc.progress.v1')!);
    s.state.dew = 100;
    localStorage.setItem('tc.progress.v1', JSON.stringify(s));
  });
  await openIsland(page, 'wardrobe');
  const wreath = page.getByRole('button', { name: /Blossom wreath/ });
  await expect(wreath).toContainText('45');
  await expect(page.getByRole('button', { name: /Lemonade visor/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Acorn cap/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Snowflake bobble hat/ })).toHaveCount(0);
  await expect(page.getByText('Seasonal hats come back in their own season.', { exact: false })).toBeVisible();
  await expect(page.getByText(/Returns next|limited/i)).toHaveCount(0);
  await wreath.click();
  await expect(page.getByRole('button', { name: /Unlock for 45/ })).toBeVisible();
});

test('the longest night: lanterns from dusk and Mallow’s line, once', async ({ page }) => {
  await startDemo(page, '2026-12-21T19:00:00-05:00');
  // (arc batch: the demo garden began 29 days ago, in autumn, so winter's arrival is said first, then the solstice;
  // b7 morning: after the day's morning reveal)
  await expect(toastTitled(page, 'Winter on the island')).toBeVisible({ timeout: 40_000 });
  await expect(line(page)).toHaveText('The longest night of the year. I lit some lanterns.', { timeout: 45_000 });
  expect((await world(page)).moments.solstice).toBe(true);
  await expect.poll(() => drawn(page, 'solstice-lanterns')).toBe(true);
  expect((await seasonsSaved(page)).solstices).toEqual(['2026-12']);
});

test('a seed for the year: Mallow plants a sapling by the cottage on the first visit of the year', async ({ page }) => {
  await startDemo(page, '2027-01-02T12:00:00-05:00');
  await expect(toastTitled(page, 'A seed for the year')).toBeVisible({ timeout: 20_000 });
  await expect(line(page)).toHaveText('A new year. I planted a tree for it by the cottage.');
  expect((await seasonsSaved(page)).trees).toEqual([{ year: 2027, planted: '2027-01-02' }]);
  await expect.poll(async () => (await world(page)).moments.grove).toEqual([{ spot: 0, year: 2027, step: 1, ribbons: 0 }]);
  // (the year trees are drawn in the island's season-dressing mesh: in winter, that's all it holds)
  await expect.poll(() => drawn(page, 'season-dressing')).toBe(true);
});

test('a full moon: the moon over the island and one line', async ({ page }) => {
  await startDemo(page, '2026-12-23T20:30:00-05:00');
  // (arc batch: the demo garden began in autumn, so winter's arrival is said first; b7 morning: after the day's morning
  // reveal)
  await expect(toastTitled(page, 'Winter on the island')).toBeVisible({ timeout: 40_000 });
  await expect(line(page)).toHaveText('Full moon. The pond has the whole moon in it.', { timeout: 45_000 });
  expect((await world(page)).moments.fullMoon).toBe(true);
  expect((await seasonsSaved(page)).fullMoons).toHaveLength(1);
});

test('QA hooks reach every season and dated moment', async ({ page }) => {
  await startDemo(page, '2027-05-10T12:00:00-04:00');
  const qa = (spec: string) => page.evaluate((s) => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState(s), spec);
  for (const s of ['summer', 'autumn', 'winter', 'spring']) {
    await qa(`season=${s}`);
    await expect.poll(async () => (await world(page)).season).toBe(s);
  }
  await qa('season=off');
  await expect.poll(async () => (await world(page)).season).toBeNull();
  await qa('season=auto;hour=21;moment=solstice+fullmoon;grove=3;sapling=6');
  await expect.poll(async () => (await world(page)).moments).toEqual({
    solstice: true,
    fullMoon: true,
    grove: [
      { spot: 0, year: 2025, step: 12, ribbons: 1 },
      { spot: 1, year: 2026, step: 12, ribbons: 1 },
      { spot: 2, year: 2027, step: 6, ribbons: 0 },
    ],
  });
  await expect.poll(() => drawn(page, 'solstice-lanterns')).toBe(true);
  await expect.poll(() => drawn(page, 'season-dressing')).toBe(true);
  await qa('moment=none;grove=0');
  await expect.poll(async () => (await world(page)).moments.solstice).toBe(false);
  await expect.poll(() => drawn(page, 'solstice-lanterns')).toBe(false);
});
