/**
 * b9 routine, "One at a time", through the real app on a phone (390×664) and a desktop (1280×800), the clock pinned:
 * - the way in on Today's Morning header opens the run's sheet, focus on the current task's heading;
 * - Done checks the task off; the sheet rests low while the tiny-step moment plays, and the plant's close-up (the plant
 *   and its name tag, read from the 3D world's diagnostics every frame) is never covered by it: it stands ≥ 12 % of the
 *   screen for ≥ 1.2 s, apart from the sheet, with nothing painted over it; then the sheet shows the next task;
 * - Later moves a task to the end of the run; closing keeps every check, and opening again starts at the first task not
 *   done, in the routine's order;
 * - the steps' checklist and the end card ("That’s the morning.", Mallow's line, Close);
 * - the keyboard: Tab to the button, Enter, Done with Space, focus on the next task's heading and a polite "Now: …";
 * - no console errors.
 * Screenshots (phones 390×664, 390×844 and 320×640 at 130 % text; desktop 1280×800; light, dark, high contrast, a
 * low-energy day) go to `TC_ROUTINE_SHOTS` when it is set.
 */
import { expect, test, type Page } from '@playwright/test';
import { openFocusSeeded, saved } from './focus-seed';
import { routineEntries, TODAY, type SeedSettings } from './routine-seed';
import { closePackingIfAny } from './plantsSeed';
import { ROUTINE_LINES } from '../../src/features/home/lines/routine';

test.use({ timezoneId: 'UTC' });

type Box = { left: number; right: number; top: number; bottom: number };
type Diag = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { step: { t: number; glance: number; cutShown: boolean; plant: { habitId: string; x: number; y: number; share: number; tag: { x0: number; x1: number; y0: number; y1: number } } | null } };
};

const phone = () => test.info().project.name === 'mobile';
const sheetOf = (page: Page) => page.getByRole('dialog', { name: 'Morning, one at a time' });
const way = (page: Page) => page.getByRole('button', { name: 'Go through Morning one at a time' });
const nowHeading = (page: Page, title: string) => sheetOf(page).getByRole('heading', { level: 3, name: `Now: ${title}` });

/** Console errors and page errors, for the whole test. */
function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  return errors;
}

/** Seed, open Home, wait for the world (if it draws here) and keep Mallow from strolling, so the moment is steady. */
async function openRoutineSeed(page: Page, o: Parameters<typeof routineEntries>[0] = {}) {
  await openFocusSeeded(page, routineEntries(o));
  const world = await page
    .waitForFunction(() => !!(window as unknown as Diag).__THREE_GAME_DIAGNOSTICS__?.step && !!(window as unknown as Diag).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 })
    .then(() => true)
    .catch(() => false);
  if (world) await page.evaluate(() => (window as unknown as Diag).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1500);
  return world;
}

/** The way in on the Morning header (phones: the Today sheet pulled up first). */
async function openRun(page: Page) {
  const handle = page.getByRole('button', { name: 'Expand today' });
  if (await handle.isVisible()) {
    await handle.click();
    await page.waitForTimeout(500);
  }
  await way(page).scrollIntoViewIfNeeded();
  await way(page).click();
  await expect(sheetOf(page)).toBeVisible();
}

/** The strip as screen readers hear it, left to right. */
const strip = (page: Page) => sheetOf(page).getByRole('list', { name: 'Morning routine, in order' }).getByRole('listitem').allTextContents();

type Frame = { ms: number; rest: boolean; sheet: Box | null; plant: Box | null; share: number; covered: number; close: boolean };

/**
 * From the next click, read every frame for `ms` (kept every ~45 ms): the sheet's box and whether it rests, and the
 * moment's plant on screen (its middle ± half its height, as wide as tall, with its name tag) and how many points over
 * it something on the page paints above the canvas (home-r4's measure).
 */
async function sampleFrom(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const w = window as unknown as { __rt: Frame[]; __rtDone: boolean } & Diag;
    w.__rt = [];
    w.__rtDone = false;
    const alpha = (c: string) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (!m) return 0;
      const p = m[1]!.split(',');
      return p.length === 4 ? Number(p[3]) : 1;
    };
    const paints = (e: Element) => {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.2) return false;
      const q = e.getBoundingClientRect();
      if (q.width >= innerWidth * 0.95 && q.height >= innerHeight * 0.95) return alpha(cs.backgroundColor) > 0.6;
      return alpha(cs.backgroundColor) > 0.35 || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.backgroundImage && cs.backgroundImage !== 'none') || /^(svg|path|img|button)$/i.test(e.tagName) || [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    };
    const start = () => {
      const t0 = performance.now();
      let last = -100;
      const frame = () => {
        const now = performance.now() - t0;
        if (now - last >= 45) {
          last = now;
          const dlg = document.querySelector('[role=dialog][data-home-card]');
          const r = dlg?.getBoundingClientRect();
          const s = w.__THREE_GAME_DIAGNOSTICS__?.step;
          const p = s?.plant ?? null;
          let plant: Box | null = null;
          let covered = 0;
          if (p) {
            const h = p.share * innerHeight;
            const cx = p.x * innerWidth;
            const cy = p.y * innerHeight;
            plant = {
              left: Math.min(cx - h / 2, p.tag.x0 * innerWidth),
              right: Math.max(cx + h / 2, p.tag.x1 * innerWidth),
              top: Math.min(cy - h / 2, p.tag.y0 * innerHeight),
              bottom: Math.max(cy + h / 2, p.tag.y1 * innerHeight),
            };
            const canvas = document.querySelector('canvas');
            const pts: [number, number][] = [];
            for (let j = 0; j < 5; j += 1) pts.push([cx, cy - h / 2 + (h * (j + 0.5)) / 5]);
            for (let i = 0; i < 4; i += 1) for (let j = 0; j < 2; j += 1) pts.push([(p.tag.x0 + ((p.tag.x1 - p.tag.x0) * (i + 0.5)) / 4) * innerWidth, (p.tag.y0 + ((p.tag.y1 - p.tag.y0) * (j + 0.5)) / 2) * innerHeight]);
            for (const [x, y] of pts) {
              if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
              for (const e of document.elementsFromPoint(x, y)) {
                if (e === canvas || (canvas && e.contains(canvas))) break;
                if (e === document.body || e === document.documentElement) continue;
                if (paints(e)) {
                  covered += 1;
                  break;
                }
              }
            }
          }
          w.__rt.push({
            ms: Math.round(now),
            rest: !!dlg?.hasAttribute('data-rest'),
            sheet: r ? { left: r.left, right: r.right, top: r.top, bottom: r.bottom } : null,
            plant,
            share: p?.share ?? 0,
            covered,
            close: !!s && (s.glance >= 0.999 || s.cutShown),
          });
        }
        if (now < ms) requestAnimationFrame(frame);
        else w.__rtDone = true;
      };
      requestAnimationFrame(frame);
    };
    window.addEventListener('click', start, { once: true });
  }, ms);
}
async function frames(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => (window as unknown as { __rtDone?: boolean }).__rtDone === true, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __rt: Frame[] }).__rt);
}
const apart = (a: Box, b: Box) => a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top;

test('from Today: Done checks it off, the plant’s moment plays with the sheet resting clear of it, then the next task shows', async ({ page }) => {
  const errors = watchErrors(page);
  const world = await openRoutineSeed(page);
  await openRun(page);
  await expect(nowHeading(page, 'Brush teeth')).toBeFocused();
  expect(await strip(page)).toEqual(['Brush teeth: now', 'Drink a glass of water: next', 'Get dressed: to do', 'Take vitamins: to do']);
  await expect(sheetOf(page)).toContainText('Next:');
  await sampleFrom(page, 6500);
  await sheetOf(page).getByRole('button', { name: 'Done: Brush teeth' }).click();
  // checked off the way Today does (the full version), and the sheet rests: its line and Undo, no buttons
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-teeth:${TODAY}`]).toMatchObject({ lowEnergy: false });
  await expect(sheetOf(page)).toHaveAttribute('data-rest', '');
  await expect(sheetOf(page).getByText('Done: Brush teeth.')).toBeVisible();
  await expect(sheetOf(page).getByRole('button', { name: 'Undo: Brush teeth' })).toBeVisible();
  const fs = await frames(page);
  const tag = (f: Frame) => JSON.stringify(f);
  expect(fs.some((f) => f.rest), 'rests').toBe(true);
  if (world) {
    // the close-up: the plant big for a while, never under the sheet or anything else on the page
    const big = fs.filter((f) => f.close && f.plant && f.share >= 0.12);
    expect(big.length, 'the plant shown close').toBeGreaterThan(0);
    expect(big.at(-1)!.ms - big[0]!.ms, 'for 1.2 s').toBeGreaterThanOrEqual(1200);
    for (const f of big) {
      expect(f.rest, tag(f)).toBe(true);
      expect(f.sheet && apart(f.plant!, f.sheet), `the sheet over the plant: ${tag(f)}`).toBe(true);
      expect(f.covered, `something over the plant: ${tag(f)}`).toBe(0);
    }
  }
  // then the next task, with the sheet back
  await expect(nowHeading(page, 'Drink a glass of water')).toBeVisible({ timeout: 10_000 });
  await expect(sheetOf(page)).not.toHaveAttribute('data-rest', '');
  expect(await strip(page)).toEqual(['Brush teeth: done', 'Drink a glass of water: now', 'Get dressed: next', 'Take vitamins: to do']);
  await expect(sheetOf(page).getByRole('status')).toHaveText('Now: Drink a glass of water.');
  // closing keeps the check; Home's cards wait until the run is closed (the day's bag)
  await sheetOf(page).getByRole('button', { name: 'Close. Everything you did is kept' }).click();
  await expect(sheetOf(page)).toHaveCount(0);
  await closePackingIfAny(page, 15_000);
  expect(errors).toEqual([]);
});

test('Later moves a task to the end; closing keeps every check, and opening again starts at the first task not done', async ({ page }) => {
  const errors = watchErrors(page);
  await openRoutineSeed(page);
  await openRun(page);
  await sheetOf(page).getByRole('button', { name: 'Later: Brush teeth goes to the end' }).click();
  await expect(nowHeading(page, 'Drink a glass of water')).toBeFocused();
  expect(await strip(page)).toEqual(['Drink a glass of water: now', 'Get dressed: next', 'Take vitamins: to do', 'Brush teeth: to do']);
  await expect(sheetOf(page).getByRole('status')).toHaveText('Now: Drink a glass of water.');
  // Timer: the quick timer's sheet for this task takes its place, and the run comes back when it closes (that sheet is
  // the focus helpers', redrawn by b9's "time" track: found by its task's name, closed with Escape, as any sheet)
  await sheetOf(page).getByRole('button', { name: 'Timer for Drink a glass of water' }).click();
  const timer = page.getByRole('dialog', { name: /Drink a glass of water/ });
  await expect(timer).toBeVisible();
  await expect(sheetOf(page)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(timer).toHaveCount(0);
  await expect(nowHeading(page, 'Drink a glass of water')).toBeVisible();
  expect(await strip(page)).toEqual(['Drink a glass of water: now', 'Get dressed: next', 'Take vitamins: to do', 'Brush teeth: to do']);
  // the tiny version counts the same
  await sheetOf(page).getByRole('button', { name: 'Tiny version: Take one sip' }).click();
  await expect(sheetOf(page).getByText('Done: Take one sip.')).toBeVisible();
  await expect(nowHeading(page, 'Get dressed')).toBeVisible({ timeout: 10_000 });
  expect((await saved(page, 'tc.habits.v1')).completions[`habit:h-water:${TODAY}`]).toMatchObject({ lowEnergy: true });
  // close: the check stays; a "Later" lasts only for its run
  await sheetOf(page).getByRole('button', { name: 'Close. Everything you did is kept' }).click();
  await expect(sheetOf(page)).toHaveCount(0);
  await closePackingIfAny(page, 15_000);
  await openRun(page);
  await expect(nowHeading(page, 'Brush teeth')).toBeVisible();
  // (a task done as its tiny version is named by what was done)
  expect(await strip(page)).toEqual(['Brush teeth: now', 'Take one sip: done', 'Get dressed: next', 'Take vitamins: to do']);
  expect(errors).toEqual([]);
});

test('the steps’ checklist, “Last one.”, and the end card: “That’s the morning.”, Mallow’s line and Close', async ({ page }) => {
  const errors = watchErrors(page);
  await openRoutineSeed(page, { done: ['h-teeth', 'h-water'] });
  await openRun(page);
  await expect(nowHeading(page, 'Get dressed')).toBeVisible();
  const steps = sheetOf(page).getByRole('group', { name: 'Steps for Get dressed' });
  await expect(steps).toContainText('Put on a shirt');
  for (const s of ['Put on a shirt', 'Put on trousers']) {
    await steps.getByRole('button', { name: s }).click();
    await expect(steps.getByRole('button', { name: s })).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(steps).toContainText('Put on socks');
  // the last step ticked checks the task off (its moment, then the last task)
  await steps.getByRole('button', { name: 'Put on socks' }).click();
  await expect(sheetOf(page).getByText('Done: Get dressed.')).toBeVisible();
  await expect(nowHeading(page, 'Take vitamins')).toBeVisible({ timeout: 10_000 });
  await expect(sheetOf(page)).toContainText('Last one.');
  await expect(sheetOf(page).getByRole('button', { name: /^Later:/ })).toHaveCount(0);
  await sheetOf(page).getByRole('button', { name: 'Done: Take vitamins' }).click();
  const end = sheetOf(page).getByRole('heading', { level: 3, name: 'That’s the morning.' });
  await expect(end).toBeVisible({ timeout: 10_000 });
  await expect(end).toBeFocused();
  const text = (await sheetOf(page).textContent()) ?? '';
  expect(ROUTINE_LINES.end.some((l) => text.includes(l)), text).toBe(true);
  expect(await strip(page)).toEqual(['Brush teeth: done', 'Drink a glass of water: done', 'Get dressed: done', 'Take vitamins: done']);
  await sheetOf(page).getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheetOf(page)).toHaveCount(0);
  await closePackingIfAny(page, 15_000);
  // Today's routine says it is all done (and offers no run)
  await expect(page.getByRole('region', { name: 'Morning routine' })).toContainText('All done');
  await expect(way(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the keyboard: Tab to the button, Enter, Done with Space, then focus on the next task', async ({ page }) => {
  const errors = watchErrors(page);
  await openRoutineSeed(page);
  // phones: open the Today sheet from its handle with the keyboard
  if (phone()) {
    await page.locator('[data-sheet-handle]').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Collapse today' })).toBeVisible();
    await page.waitForTimeout(600);
  }
  for (let i = 0; i < 80 && !(await way(page).evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
  await expect(way(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(sheetOf(page)).toBeVisible();
  await expect(nowHeading(page, 'Brush teeth')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(sheetOf(page).getByRole('button', { name: 'Done: Brush teeth' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(sheetOf(page).getByText('Done: Brush teeth.')).toBeFocused();
  await expect(nowHeading(page, 'Drink a glass of water')).toBeFocused({ timeout: 10_000 });
  await expect(sheetOf(page).getByRole('status')).toHaveText('Now: Drink a glass of water.');
  // Escape closes it, and focus goes back to the way in
  await page.keyboard.press('Escape');
  await expect(sheetOf(page)).toHaveCount(0);
  await expect(way(page)).toBeFocused();
  expect(errors).toEqual([]);
});

/* ------------------------------------------------------------------ the brief's screenshots (TC_ROUTINE_SHOTS) */

const SHOTS = process.env.TC_ROUTINE_SHOTS;

test.describe('screenshots', () => {
  test.skip(!SHOTS, 'set TC_ROUTINE_SHOTS to a folder');
  test.setTimeout(240_000);

  const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });
  /** Open the run with these settings at this size, and shoot `name`-open (and the header first, `today`). */
  async function opened(page: Page, name: string, o: { size?: { width: number; height: number }; settings?: SeedSettings; energy?: 'low'; done?: string[]; today?: boolean }) {
    if (o.size) await page.setViewportSize(o.size);
    await openRoutineSeed(page, { settings: { theme: 'light', ...o.settings }, energy: o.energy, done: o.done });
    if (o.today) {
      const handle = page.getByRole('button', { name: 'Expand today' });
      if (await handle.isVisible()) await handle.click();
      await page.waitForTimeout(600);
      await way(page).scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await shot(page, `${name}-today`);
    }
    await openRun(page);
    await page.waitForTimeout(1300);
    await shot(page, `${name}-open`);
  }
  /** Done, then the moment (the sheet resting) and the next task. */
  async function through(page: Page, name: string, title: string) {
    await sheetOf(page).getByRole('button', { name: `Done: ${title}` }).click();
    await page.waitForTimeout(1900);
    await shot(page, `${name}-moment`);
    await expect(sheetOf(page)).not.toHaveAttribute('data-rest', '', { timeout: 10_000 });
    await page.waitForTimeout(700);
    await shot(page, `${name}-next`);
  }

  test('phone 390×664, light: the header, open, the moment, next, the end', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-light', { today: true });
    await through(page, 'phone-664-light', 'Brush teeth');
  });
  test('phone 390×664, light: the steps, the last one, the end card', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-steps', { done: ['h-teeth', 'h-water'] });
    await sheetOf(page).getByRole('group', { name: 'Steps for Get dressed' }).getByRole('button', { name: 'Put on a shirt' }).click();
    await page.waitForTimeout(400);
    await shot(page, 'phone-664-steps-ticked');
    await sheetOf(page).getByRole('button', { name: 'Done: Get dressed' }).click();
    await expect(nowHeading(page, 'Take vitamins')).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(600);
    await shot(page, 'phone-664-last');
    await sheetOf(page).getByRole('button', { name: 'Done: Take vitamins' }).click();
    await expect(sheetOf(page).getByRole('heading', { name: 'That’s the morning.' })).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(700);
    await shot(page, 'phone-664-end');
  });
  test('phone 390×664, dark', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-dark', { settings: { theme: 'dark' } });
    await through(page, 'phone-664-dark', 'Brush teeth');
  });
  test('phone 390×664, a low-energy day', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-lowday', { energy: 'low' });
  });
  test('phone 390×844, light', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-844-light', { size: { width: 390, height: 844 } });
    await through(page, 'phone-844-light', 'Brush teeth');
  });
  test('phone 390×844, dark', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-844-dark', { size: { width: 390, height: 844 }, settings: { theme: 'dark' } });
  });
  test('phone 390×664 at 130 % text', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-text130', { settings: { textScale: 1.3 }, today: true });
    await through(page, 'phone-664-text130', 'Brush teeth');
  });
  test('phone 320×640 at 130 % text', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-320-text130', { size: { width: 320, height: 640 }, settings: { textScale: 1.3 }, today: true });
  });
  test('phone 320×640 at 100 % text: the header', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-320', { size: { width: 320, height: 640 }, today: true });
  });
  test('phone 390×664, high contrast', async ({ page }) => {
    test.skip(!phone());
    await opened(page, 'phone-664-hc', { settings: { highContrast: true } });
  });
  test('desktop 1280×800, light: open, the moment, next, the end', async ({ page }) => {
    test.skip(phone());
    await opened(page, 'desktop-light', { today: true });
    await through(page, 'desktop-light', 'Brush teeth');
  });
  test('desktop 1280×800, dark: open, then the end card', async ({ page }) => {
    test.skip(phone());
    await opened(page, 'desktop-dark', { settings: { theme: 'dark' }, done: ['h-teeth', 'h-water'] });
    for (const t of ['Get dressed', 'Take vitamins']) {
      await sheetOf(page).getByRole('button', { name: `Done: ${t}` }).click();
      await expect(sheetOf(page)).not.toHaveAttribute('data-rest', '', { timeout: 10_000 });
    }
    await expect(sheetOf(page).getByRole('heading', { name: 'That’s the morning.' })).toBeVisible();
    await page.waitForTimeout(700);
    await shot(page, 'desktop-dark-end');
  });
});
