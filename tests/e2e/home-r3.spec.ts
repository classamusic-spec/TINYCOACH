/**
 * b4 r3 (home, clears the automatic failure "UI overlaps the play path" on the list path), through the real app:
 * - phones (390×664 and 390×844): a check in the OPEN Today sheet shows its own mark, then the sheet rests at its peek
 *   while the tiny step's moment plays — Mallow (`petBox()`) and the plant (the moment's diagnostics) on screen above
 *   it — and comes back open where the list was;
 * - a rooted card that comes while the sheet is open rests the sheet at its peek under the card, Mallow's box and the
 *   card apart (round 2's measure), and the sheet comes back open after the card;
 * - with the keyboard (b4 r4: it makes way too, about half the screen, and focus stays where it is);
 * - the open sheet's "Today" header stays in view while its list scrolls (three phone sizes, larger text).
 * Seeded saves, pinned clocks.
 */
import { expect, test, type Page } from '@playwright/test';
import { openToday } from './helpers';
import { closePackingIfAny, plantsSeed } from './plantsSeed';
import { openSeeded as openIslands } from './islands-seed';
import { buildSave, nyAt, openSeeded as openMoments } from './momentsSeed';

const PHONES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
] as const;

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 3 };
const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', done: 3 };

type Box = { left: number; right: number; top: number; bottom: number };
type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { petBox: () => Box; step: { t: number; plant: { y: number; share: number } | null } };
};

const sheet = (page: Page) => page.getByRole('region', { name: "Today's tiny steps" });
const handle = (page: Page) => page.locator('[data-sheet-handle]');
const scrollTop = (page: Page) => page.locator('#tc-today-scroll').evaluate((el) => Math.round(el.scrollTop));

async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petBox && !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1500);
}

type Frame = { sheetTop: number; label: string | null; pet: { top: number; bottom: number }; plant: { y: number; share: number } | null; t: number };

test.describe('phones: the open Today sheet makes way', () => {
  test.skip(({ isMobile }) => !isMobile, 'phones (wide screens keep the side panel)');

  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('a check in the open sheet: its mark, then the sheet rests at its peek while the moment plays in view, then it comes back where the list was', async ({ page }) => {
        await openIslands(page, plantsSeed({ days: 30, stage: 3, env: 'env-meadow', habits: [WALK, WATER, READ] }));
        await ready(page);
        // the day's first step from the peek packs the bag: its card out of the way first (it waits its turn)
        await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
        await closePackingIfAny(page, 30_000);
        await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toHaveCount(0, { timeout: 15_000 });
        await page.waitForTimeout(3500);
        const restTop = (await sheet(page).boundingBox())!.y;
        await openToday(page);
        const openTop = (await sheet(page).boundingBox())!.y;
        expect(openTop).toBeLessThan(restTop - 100);
        // a row's own check in the list, scrolled to the middle of the list's window (the list a little way down; clear
        // of the header that stays at the top, so the click itself scrolls nothing)
        const row = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Read 5 pages' });
        await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(300);
        const before = await scrollTop(page);
        expect(before).toBeGreaterThan(0);
        // (timed in the page: the tap, and when the sheet starts to rest)
        await page.evaluate(() => {
          const w = window as unknown as { __tapAt?: number; __restAt?: number };
          const h = document.querySelector('[data-sheet-handle]')!;
          document.addEventListener('click', () => (w.__tapAt = performance.now()), { capture: true, once: true });
          new MutationObserver(() => {
            if (h.getAttribute('aria-label') === 'Expand today' && w.__restAt === undefined) w.__restAt = performance.now();
          }).observe(h, { attributes: true, attributeFilter: ['aria-label'] });
        });
        await page.evaluate(() => {
          const w = window as unknown as { __frames: unknown[] };
          w.__frames = [];
          document.addEventListener(
            'click',
            () => {
              const t = window.setInterval(() => {
                const D = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!;
                const vh = innerHeight;
                const b = D.petBox();
                const s = D.step;
                w.__frames.push({
                  sheetTop: document.querySelector('section[aria-label="Today\'s tiny steps"]')!.getBoundingClientRect().top,
                  label: document.querySelector('[data-sheet-handle]')!.getAttribute('aria-label'),
                  pet: { top: b.top * vh, bottom: b.bottom * vh },
                  plant: s.plant ? { y: s.plant.y * vh, share: s.plant.share } : null,
                  t: s.t,
                });
                if (w.__frames.length >= 30) window.clearInterval(t);
              }, 100);
            },
            { capture: true, once: true },
          );
        });
        await row.click();
        // then the sheet rests at its peek, and the moment plays above it…
        await expect(handle(page)).toHaveAttribute('aria-label', 'Expand today', { timeout: 2500 });
        // …but only after the row has shown its own check (nothing moves under the finger mid-tap)
        const gap = await page.evaluate(() => {
          const w = window as unknown as { __tapAt: number; __restAt: number };
          return w.__restAt - w.__tapAt;
        });
        expect(gap, 'the row’s own mark first').toBeGreaterThanOrEqual(350);
        expect(gap).toBeLessThan(1400);
        // (frames sampled in the page every 100 ms from the tap: the sheet, Mallow and the plant together)
        await page.waitForFunction(() => ((window as unknown as { __frames?: unknown[] }).__frames?.length ?? 0) >= 30, null, { timeout: 15_000 });
        const frames = await page.evaluate(() => (window as unknown as { __frames: Frame[] }).__frames);
        const resting = frames.filter((f) => f.label === 'Expand today' && Math.abs(f.sheetTop - restTop) < 3);
        expect(resting.length, JSON.stringify(frames)).toBeGreaterThanOrEqual(10);
        // the plant: on screen, above the sheet, and seen big at some point (the glance)
        for (const f of resting) if (f.plant) expect(f.plant.y, 'plant above the sheet').toBeLessThan(f.sheetTop);
        expect(Math.max(...resting.map((f) => f.plant?.share ?? 0)), 'the plant shown big').toBeGreaterThan(0.05);
        // Mallow: on screen above the sheet (before and after the glance at the plant)
        const seen = resting.filter((f) => f.pet.top >= 0 && f.pet.bottom <= f.sheetTop + 2);
        expect(seen.length, 'Mallow above the sheet').toBeGreaterThan(0);
        // the step's toast stays where it appeared, over the peek (never over the island), its Undo a 44 px target
        const toast = page.locator('[data-toast]').filter({ hasText: 'XP' });
        if (await toast.count()) {
          expect((await toast.boundingBox())!.y).toBeGreaterThanOrEqual(restTop - 1);
          expect(await toast.getByRole('button', { name: 'Undo' }).evaluate((el) => (el as HTMLElement).offsetHeight)).toBeGreaterThanOrEqual(44); // (its layout box: the entrance's scale is passing)
        }
        // then it comes back open, the list where it was
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today', { timeout: 6000 });
        await expect.poll(() => sheet(page).boundingBox().then((b) => Math.round(b!.y))).toBeLessThan(openTop + 4);
        expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(2);
        await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeInViewport();
      });
    });
  }

  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}, a rooted card`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('a card that comes while the sheet is open rests the sheet at its peek under it; Mallow and the card apart; then it comes back', async ({ page }) => {
        await openIslands(page, plantsSeed({ days: 30, stage: 4, env: 'env-meadow', habits: [{ ...WATER, done: 20 }, READ] }));
        await ready(page);
        await openToday(page);
        const row = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
        await row.scrollIntoViewIfNeeded();
        await row.click();
        // the day's bag first, then the rooted card; each over the sheet resting at its peek, Mallow above the card
        for (const [name, close] of [
          ['Mallow packed a little bag!', 'Have a lovely trip'],
          ['“Drink water” took root!', 'Wonderful'],
        ] as const) {
          const card = page.getByRole('dialog', { name });
          await expect(card).toBeVisible({ timeout: 30_000 });
          await expect(handle(page)).toHaveAttribute('aria-label', 'Expand today');
          await expect
            .poll(
              async () => {
                const m = await page.evaluate(() => {
                  const b = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox();
                  const r = document.querySelector('[data-home-card]')!.getBoundingClientRect();
                  const pet = { top: b.top * innerHeight, bottom: b.bottom * innerHeight, left: b.left * innerWidth, right: b.right * innerWidth };
                  return pet.bottom <= r.top || pet.top >= r.bottom || pet.right <= r.left || pet.left >= r.right;
                });
                return m;
              },
              { timeout: 20_000, intervals: [250] },
            )
            .toBe(true);
          await card.getByRole('button', { name: close }).click();
          await expect(card).toHaveCount(0);
        }
        // the last card gone: the sheet comes back open
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today', { timeout: 8000 });
      });
    });
  }

  test.describe('390×664, the person first', () => {
    test.use({ viewport: { width: 390, height: 664 }, timezoneId: 'UTC' });

    test('a tap on the handle while the sheet rests for the moment opens it at once; the moment keeps playing', async ({ page }) => {
      await openIslands(page, plantsSeed({ days: 30, stage: 3, env: 'env-meadow', habits: [WALK, WATER, READ] }));
      await ready(page);
      await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
      await closePackingIfAny(page, 30_000);
      await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toHaveCount(0, { timeout: 15_000 });
      await page.waitForTimeout(3500);
      await openToday(page);
      const row = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Read 5 pages' });
      await row.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(300);
      const before = await scrollTop(page);
      await row.click();
      await expect(handle(page)).toHaveAttribute('aria-label', 'Expand today', { timeout: 1500 });
      // (the moment's clock read in the page at the tap and 120 ms later: the test runner's own latency left out)
      await page.evaluate(() => {
        const w = window as unknown as { __t1?: number; __t2?: number };
        const step = () => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.step.t;
        document.querySelector('[data-sheet-handle]')!.addEventListener(
          'click',
          () => {
            w.__t1 = step();
            window.setTimeout(() => (w.__t2 = step()), 120);
          },
          { capture: true, once: true },
        );
      });
      await page.waitForTimeout(250);
      await handle(page).click();
      await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
      // the moment goes on behind it (its clock still running), and the list is where it was
      await page.waitForFunction(() => (window as unknown as { __t2?: number }).__t2 !== undefined);
      const [t1, t2] = await page.evaluate(() => {
        const w = window as unknown as { __t1: number; __t2: number };
        return [w.__t1, w.__t2];
      });
      // (b4 r4: the moment waits while the sheet makes way; a tap that opens it lets the moment start at once)
      expect(t1).toBeGreaterThanOrEqual(0);
      expect(t2 > t1 || t1 >= 2.3, `the moment's clock ${t1} → ${t2}`).toBe(true);
      expect(Math.abs((await scrollTop(page)) - before)).toBeLessThanOrEqual(2);
      // and it stays open when the moment ends (the person opened it)
      await page.waitForTimeout(3000);
      expect(await handle(page).getAttribute('aria-label')).toBe('Collapse today');
    });
  });

  test.describe('390×664, the keyboard', () => {
    test.use({ viewport: { width: 390, height: 664 }, timezoneId: 'UTC' });

    // b4 r4 (was: "a check made with the keyboard never moves the sheet"): the keyboard makes way too, so the moment shows
    test('a check made with the keyboard makes way for the moment (about half the screen), and focus stays on it, in view', async ({ page }) => {
      await openIslands(page, plantsSeed({ days: 30, stage: 3, env: 'env-meadow', habits: [WALK, WATER, READ] }));
      await ready(page);
      // the day's first step from the peek packs the bag: its card out of the way first (it waits its turn)
      await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
      await closePackingIfAny(page, 30_000);
      await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toHaveCount(0, { timeout: 15_000 });
      await page.waitForTimeout(3500);
      await handle(page).focus();
      await page.keyboard.press('Enter');
      await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
      await page.waitForTimeout(700);
      const top = (await sheet(page).boundingBox())!.y;
      const row = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Read 5 pages' });
      await row.focus();
      await page.keyboard.press('Space');
      await expect(sheet(page)).toHaveAttribute('data-rest', 'way', { timeout: 2000 });
      await expect.poll(async () => Math.round((await sheet(page).boundingBox())!.y)).toBeGreaterThan(top + 100);
      expect((await sheet(page).boundingBox())!.y).toBeLessThan(664 * 0.6);
      const done = page.getByRole('button', { name: 'Uncheck Read 5 pages' });
      await expect(done).toBeFocused();
      await expect(done).toBeInViewport();
      // then it comes back open, and focus is still where it was
      await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today', { timeout: 30_000 });
      await expect(done).toBeFocused();
      await expect(done).toBeInViewport();
    });
  });

  test('the open sheet’s “Today” header stays in view while the list scrolls: three phone sizes, larger text', async ({ page }) => {
    test.setTimeout(240_000);
    const today = '2026-12-09';
    for (const [vp, scale] of [
      [{ width: 390, height: 664 }, 1],
      [{ width: 390, height: 844 }, 1],
      [{ width: 360, height: 780 }, 1],
      [{ width: 390, height: 664 }, 1.3],
    ] as const) {
      await page.setViewportSize(vp);
      const save = buildSave({ today, now: nyAt(today, 10) });
      save['tc.settings.v1'] = save['tc.settings.v1']!.replace('"textScale":1,', `"textScale":${scale},`);
      save['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
      save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365] }, version: 1 });
      await openMoments(page, nyAt(today, 10), save);
      await expect(handle(page)).toBeVisible({ timeout: 30_000 });
      await openToday(page);
      for (const where of ['middle', 'end'] as const) {
        await page.locator('#tc-today-scroll').evaluate((el, w) => el.scrollTo({ top: w === 'end' ? el.scrollHeight : (el.scrollHeight - el.clientHeight) / 2 }), where);
        await page.waitForTimeout(300);
        const m = await page.evaluate(() => {
          const h = [...document.querySelectorAll('h2')].find((e) => e.textContent?.trim() === 'Today')!.getBoundingClientRect();
          const box = document.getElementById('tc-today-scroll')!.getBoundingClientRect();
          const hud = document.getElementById('tc-hud')!.getBoundingClientRect();
          const add = document.querySelector('a[aria-label="Add a tiny habit"]')!.getBoundingClientRect();
          return { h: { top: h.top, bottom: h.bottom }, box: box.top, hud: hud.bottom, add: { top: add.top, bottom: add.bottom }, scrolled: document.getElementById('tc-today-scroll')!.scrollTop };
        });
        const tag = `${vp.width}×${vp.height} text ${scale} ${where}: ${JSON.stringify(m)}`;
        expect(m.scrolled, tag).toBeGreaterThan(40);
        expect(m.h.top, tag).toBeGreaterThanOrEqual(m.box - 0.5);
        expect(m.h.top, tag).toBeGreaterThanOrEqual(m.hud);
        expect(m.add.top, tag).toBeGreaterThanOrEqual(m.box - 0.5); // (its "+" too)
        // nothing of the list shows above it (the header sits at the scroll box's very top)
        const above = await page.evaluate((y) => document.elementFromPoint(200, y + 1)?.closest('header, [data-sheet-handle]') !== null, m.box);
        expect(above, tag).toBe(true);
      }
    }
  });
});
