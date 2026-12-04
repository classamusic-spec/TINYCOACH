/**
 * The Island screen and its journal (flavor pass, journal track), through the real app on both projects:
 * - a fresh save's journal shows Plants only, with the line about more pages;
 * - a save with everything: every page opens from its tile, and Back returns to the landing (Memories opens its screen);
 * - old `/garden?tab=…` links land in the right place, and Back returns to where you were;
 * - the Wardrobe shows the Dewdrops and only what you own or can get now; buying never empties the shelf mid-visit.
 * Clock pinned (Thu 3 Dec 2026, 10:00 UTC; winter in the north).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { islandPlace, openIsland, showEverything } from './island-nav';
import { freshGarden, fullGarden } from './journalSeed';
import { PAGE_TITLES, type JournalPageId } from '../../src/features/garden/journal/pages';

test.use({ timezoneId: 'UTC' });

const landing = (page: Page) => page.getByTestId('journal-landing');
const tiles = (page: Page) => landing(page).getByRole('link');

/** Fail one module, in dev (its source file) or in a build (its hashed chunk). */
async function failChunk(page: Page, name: RegExp) {
  await page.route(
    (url) => name.test(url.pathname),
    (route) => route.abort('failed'),
  );
}

test('a fresh save: the journal shows Plants only, and says more pages will come', async ({ page }) => {
  // The 3D world records a visitor's first visit as soon as it draws (the snail comes by on day one, which rightly
  // adds the Visitors page); without the world this checks the journal's own rule for a brand-new save.
  await failChunk(page, /\/(assets\/WorldCanvas-[\w-]+\.js|src\/game\/scene\/WorldCanvas\.tsx)$/);
  await openSeeded(page, freshGarden(), '/island');
  await expect(landing(page)).toBeVisible({ timeout: 30_000 });
  await expect(tiles(page)).toHaveCount(1);
  await expect(tiles(page).first()).toHaveText(/^Plants\s*3 plants$/);
  await expect(landing(page)).toContainText('More pages appear as you and Mallow spend days together.');
  // nothing locked, greyed or counted against a total
  await expect(page.locator('main')).not.toContainText(/locked|\?\?\?|of \d/i);
  await expect(page.getByRole('radiogroup', { name: 'Island section' })).toBeVisible();
  // the one page opens, and Back returns to the landing
  await tiles(page).first().click();
  await expect(page).toHaveURL(/\/island\/journal\/plants$/);
  await expect(islandPlace(page, 'plants')).toBeVisible();
  await page.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(page).toHaveURL(/\/island$/);
  await expect(landing(page)).toBeVisible();
});

test('a save with everything: every page opens from its tile, and Back returns to the landing', async ({ page }) => {
  await openSeeded(page, fullGarden(), '/island');
  await expect(landing(page)).toBeVisible({ timeout: 30_000 });
  const ids = Object.keys(PAGE_TITLES) as JournalPageId[];
  await expect(tiles(page)).toHaveCount(ids.length);
  // tiles say what is kept in one plain line: no totals, percentages or "complete"
  for (const text of await tiles(page).allTextContents()) expect(text).not.toMatch(/\bof\b|%|complete/i);
  for (const id of ids) {
    const tile = landing(page).getByRole('link', { name: new RegExp(`^${PAGE_TITLES[id]}`) });
    await tile.scrollIntoViewIfNeeded();
    await tile.click();
    if (id === 'memories') {
      // Memories is its own screen; its close button returns here
      await expect(page).toHaveURL(/\/memories$/);
      await page.getByRole('button', { name: 'Close memories' }).click();
    } else {
      await expect(page).toHaveURL(new RegExp(`/island/journal/${id}$`));
      const region = islandPlace(page, id);
      await expect(region).toBeVisible({ timeout: 15_000 });
      await expect(region.getByRole('heading', { name: PAGE_TITLES[id], exact: true })).toBeVisible();
      // the page's own things are there (never an empty page)
      await expect(region).not.toContainText('Nothing here yet');
      await region.getByRole('button', { name: 'Back', exact: true }).click();
    }
    await expect(page).toHaveURL(/\/island$/);
    await expect(landing(page)).toBeVisible();
  }
  // a page's detail sheet opens and closes (a postcard)
  await landing(page).getByRole('link', { name: /^Postcards/ }).click();
  const album = islandPlace(page, 'postcards');
  await expect(album.getByRole('heading', { name: /Meadow finds\s+Complete/ })).toBeVisible({ timeout: 15_000 });
  await album.getByRole('button', { name: 'Acorn hat, read postcard' }).click();
  const sheet = page.getByRole('alertdialog', { name: 'Acorn hat' });
  await expect(sheet).toContainText('It fits perfectly. Do not tell the squirrels.');
  await sheet.getByRole('button', { name: 'Back to the postcards' }).click();
  await expect(sheet).toHaveCount(0);
  // the browser's Back works too
  await page.goBack();
  await expect(page).toHaveURL(/\/island$/);
  await expect(landing(page)).toBeVisible();
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-journal-landing.png` });
});

test('old Garden links land in the right place, and Back returns to where you were', async ({ page }) => {
  await showEverything(page);
  await openSeeded(page, fullGarden(), '/');
  await expect(page.getByRole('main', { name: 'Home' })).toBeVisible({ timeout: 30_000 });
  const cases: [string, RegExp, Parameters<typeof islandPlace>[1]][] = [
    ['/garden?tab=keepsakes', /\/island$/, 'journal'],
    ['/garden?tab=places', /\/island\/places$/, 'places'],
    ['/garden?tab=evolutions', /\/island\/journal\/forms$/, 'forms'],
    ['/garden', /\/island\/wardrobe$/, 'wardrobe'],
  ];
  for (const [from, to, place] of cases) {
    await page.goto(from);
    await expect(page).toHaveURL(to);
    await expect(islandPlace(page, place)).toBeVisible({ timeout: 30_000 });
    // the old address was replaced: Back returns to Home
    await page.goBack();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('main', { name: 'Home' })).toBeVisible();
  }
});

test('the Wardrobe: the Dewdrops, only what you own or can get now, and nothing vanishes mid-visit', async ({ page }) => {
  await openSeeded(page, fullGarden({ dew: 60 }), '/');
  await openIsland(page, 'wardrobe');
  const dew = page.locator('#tc-dew-target');
  await expect(dew).toHaveAttribute('aria-label', '60 Dewdrops');
  await expect(page.getByText(/New pieces arrive as you keep showing up\./)).toBeVisible();
  await expect(page.getByText(/Seasonal hats come back in their own season\./)).toBeVisible();
  const hat = (name: string) => page.getByRole('button', { name: new RegExp(`^${name}`) });
  // owned (on), affordable, and in-season winter hats; nothing locked, out of season or out of reach
  await expect(hat('Ribbon bow')).toHaveAttribute('aria-pressed', 'true');
  for (const name of ['Daisy crown', 'Cozy beanie', 'Party cone', 'Sun hat', 'Toadstool cap', 'Snowflake bobble hat', 'Cloud earmuffs']) await expect(hat(name)).toBeVisible();
  for (const name of ['Little crown', 'Star wizard hat', 'Blossom wreath', 'Lemonade visor', 'Acorn cap']) await expect(hat(name)).toHaveCount(0);
  await expect(page.locator('main svg.lucide-lock')).toHaveCount(0);
  await expect(page.locator('main')).not.toContainText(/Returns next|Unlocks at|found\b/);
  // island pieces the same way: the free defaults, and what 60 Dewdrops reach
  await expect(page.getByRole('heading', { name: 'Island pieces' })).toBeVisible();
  await expect(hat('Garden bench')).toBeVisible();
  await expect(hat('Wind chime')).toBeVisible();
  await expect(hat('Log bench')).toHaveCount(0);
  // a frame once its postcard set is finished (the Meadow set is), never "0/9 found" for the others
  await expect(hat('Meadow finds, framed')).toContainText('Free');
  await expect(hat('Pond friends, framed')).toHaveCount(0);

  // buy the toadstool cap: charged once; the rest of the shelf stays for this visit
  await hat('Toadstool cap').click();
  await page.getByRole('button', { name: /Unlock for 55/ }).click();
  await expect(hat('Toadstool cap')).toHaveAttribute('aria-pressed', 'true');
  await expect(dew).toHaveAttribute('aria-label', '5 Dewdrops');
  await hat('Sun hat').click();
  await expect(page.getByRole('button', { name: /Need 45 more/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Maybe later' }).click();
  await expect(dew).toHaveAttribute('aria-label', '5 Dewdrops');
  // the next visit shows what 5 Dewdrops reach: what you own
  await page.reload();
  await expect(islandPlace(page, 'wardrobe')).toBeVisible({ timeout: 30_000 });
  await expect(hat('Toadstool cap')).toHaveAttribute('aria-pressed', 'true');
  await expect(hat('Ribbon bow')).toBeVisible();
  await expect(hat('Sun hat')).toHaveCount(0);
  await expect(hat('Daisy crown')).toHaveCount(0);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-journal-wardrobe.png` });
});
