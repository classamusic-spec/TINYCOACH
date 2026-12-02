/**
 * Shared e2e navigation for the Island screen (flavor pass, journal track; it was the Garden). Specs that used
 * `/garden?tab=…` open the place they need with `openIsland(page, …)`:
 * - `'journal'` (the landing), `'wardrobe'`, `'places'`, or a journal page id (`'plants'`, `'finds'`, `'keepsakes'`,
 *   `'postcards'`, `'flowers'`, `'visitors'`, `'snacks'`, `'play'`, `'forms'`, `'friendship'`, `'firsts'`).
 * It shows everything first (the shared disclosure test override `tc.disclosure.v1`, written before the app's first
 * script on every later load, so a spec's own seed is never undone), opens the address, and waits until the place is
 * on screen (pages load in their own chunk).
 */
import { expect, type Page } from '@playwright/test';
import { islandPath, PAGE_TITLES, type JournalPageId } from '../../src/features/garden/journal/pages';

export type IslandPlace = 'journal' | 'wardrobe' | 'places' | Exclude<JournalPageId, 'memories'>;

/** The shared test override: everything shown, no introductions. */
export const DISCLOSURE_ALL = JSON.stringify({ state: { all: true }, version: 1 });

const shown = new WeakSet<Page>();

/** Everything shown (the disclosure override) on this page's next loads. Idempotent. */
export async function showEverything(page: Page): Promise<void> {
  if (shown.has(page)) return;
  shown.add(page);
  await page.addInitScript((v) => {
    try {
      localStorage.setItem('tc.disclosure.v1', v);
    } catch {
      /* storage blocked: the app's defaults apply */
    }
  }, DISCLOSURE_ALL);
}

/** The Island screen's landmark for a place, once it's ready. */
export function islandPlace(page: Page, to: IslandPlace) {
  if (to === 'journal') return page.getByTestId('journal-landing');
  if (to === 'wardrobe') return page.getByRole('heading', { name: 'Hats', exact: true });
  if (to === 'places') return page.getByRole('radio', { name: 'Places', checked: true });
  return page.getByRole('region', { name: PAGE_TITLES[to], exact: true });
}

/** Open a place on the Island screen and wait for it. */
export async function openIsland(page: Page, to: IslandPlace = 'journal'): Promise<void> {
  await showEverything(page);
  await page.goto(islandPath(to));
  await expect(page).toHaveURL(new RegExp(`${islandPath(to).replace(/\//g, '\\/')}$`));
  await expect(islandPlace(page, to)).toBeVisible({ timeout: 30_000 });
}
