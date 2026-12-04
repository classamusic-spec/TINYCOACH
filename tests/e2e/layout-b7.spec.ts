/**
 * b7 fix-layout: the audit's layout findings, measured on screen in the real app.
 * - "Do it together" on a short phone: the sheet (steps, a timer, a low day's tiny version first) leaves Mallow's whole
 *   box clear at 320×568, 360×640, 390×664 and 390×844; its pill steps out of the HUD while the sheet is up,
 *   and uses the HUD's width: one line where it fits, the task under its label where it doesn't.
 * - Today's rows wrap a long title to two lines at 320 px (on a low day it is the task itself) and stay one line at 390.
 * - The onboarding picker shows whole words at 320, 360 and 390 px (one column on the narrow phones).
 * - Calm's fewer surprises: "Show me what changed" in the open Today sheet rests the sheet first; the reveal plays with
 *   Mallow in view, and the day's reveal is used only then.
 * - Wide screens: a step checked while doing it together glances at its plant with Mallow whole in the frame and out
 *   from under the HUD and its pill.
 * - The mimic props grow on phones as the care props do; a phone held sideways keeps Mallow's face above the peek.
 */
import { expect, test, type Page } from '@playwright/test';
import { expandToday, focusEntries, openFocusSeeded, TODAY } from './focus-seed';
import { skipIntro, skipSplash } from './helpers';

test.use({ timezoneId: 'UTC' });

const phonesOnly = () => test.skip(test.info().project.name !== 'mobile', 'a phone’s layout');
const env = (state: unknown, version: number) => JSON.stringify({ state, version });
/**
 * The focus specs' garden with the snail's hello already given and everything in the app shown (each would wait as a
 * moment of its own: the snail's hello, a note introducing what appeared).
 */
const garden = (extra: Record<string, string> = {}) => ({
  ...focusEntries(),
  'tc.visitors.v1': env({ firstVisits: { snail: '2026-11-25' }, greeted: ['snail'] }, 2),
  'tc.disclosure.v1': env({ all: true }, 1),
  ...extra,
});
const lowDay = { 'tc.energy.v1': env({ days: { [TODAY]: 'low' }, asked: TODAY, since: '2026-11-20', offered: null }, 1) };
const asked = { 'tc.energy.v1': env({ days: {}, asked: TODAY, since: '2026-11-20', offered: null }, 1) };
const revealSeen = { 'tc.moments.v1': env({ celebrated: [], anniversaries: [50, 100, 200, 365], morningOn: TODAY }, 1) };

/** The together sheet against Mallow's whole box (together.spec's measure: a 7×7 grid with nothing painted above the canvas). */
async function againstMallow(page: Page) {
  return page.evaluate(() => {
    const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { left: number; right: number; top: number; bottom: number } } }).__THREE_GAME_DIAGNOSTICS__;
    const q = document.querySelector('[role=dialog][data-home-card]')?.getBoundingClientRect() ?? null;
    const b = D.petBox();
    const pet = { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight };
    const apart = !q || q.left >= pet.right || q.right <= pet.left || q.top >= pet.bottom || q.bottom <= pet.top;
    const alpha = (c: string) => {
      const m = /rgba?\(([^)]+)\)/.exec(c);
      if (!m) return 0;
      const p = m[1]!.split(',');
      return p.length === 4 ? Number(p[3]) : 1;
    };
    const paints = (e: Element) => {
      const cs = getComputedStyle(e);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.2) return false;
      const r = e.getBoundingClientRect();
      if (r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95) return alpha(cs.backgroundColor) > 0.6;
      return alpha(cs.backgroundColor) > 0.35 || (cs.backdropFilter && cs.backdropFilter !== 'none') || (cs.backgroundImage && cs.backgroundImage !== 'none') || /^(svg|path|img|button)$/i.test(e.tagName) || [...e.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    };
    const canvas = document.querySelector('canvas');
    let covered = 0;
    let on = 0;
    for (let i = 0; i < 7; i += 1)
      for (let j = 0; j < 7; j += 1) {
        const x = pet.left + ((pet.right - pet.left) * (i + 0.5)) / 7;
        const y = pet.top + ((pet.bottom - pet.top) * (j + 0.5)) / 7;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        on += 1;
        for (const e of document.elementsFromPoint(x, y)) {
          if (e === canvas || (canvas && e.contains(canvas))) break;
          if (e === document.body || e === document.documentElement) continue;
          if (paints(e)) {
            covered += 1;
            break;
          }
        }
      }
    return { apart, covered, on, sheetTop: q ? Math.round(q.top) : null, petTop: Math.round(pet.top), petBottom: Math.round(pet.bottom) };
  });
}

const pill = (page: Page) => page.getByRole('button', { name: /together with Mallow/ });

/** The pill's words: the label and the task, their boxes, and whether the task is cut short. */
const pillWords = (page: Page) =>
  page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /together with Mallow/.test(x.getAttribute('aria-label') ?? ''))!;
    const [label, task] = [...b.querySelectorAll('span > span')] as HTMLElement[];
    const r = (e: Element) => e.getBoundingClientRect();
    return { pill: { w: Math.round(r(b).width), h: Math.round(r(b).height), right: Math.round(r(b).right) }, hudRight: Math.round(r(document.getElementById('tc-hud')!).right - 16), labelBottom: Math.round(r(label!).bottom), taskTop: Math.round(r(task!).top), cut: task!.scrollWidth > task!.clientWidth + 1 };
  });

async function startTogether(page: Page, row: RegExp) {
  await expandToday(page);
  await page.getByRole('button', { name: row }).first().click();
  await page.getByRole('button', { name: /^Do it together: / }).first().click();
}

test('Do it together on a short phone: the sheet leaves Mallow’s whole box clear at 320, 360 and 390 px wide; the pill steps out meanwhile and uses the HUD’s width', async ({ page }) => {
  phonesOnly();
  await page.setViewportSize({ width: 320, height: 568 });
  await openFocusSeeded(page, garden({ ...lowDay, ...revealSeen }));
  // a low day: the row is the tiny version; the sheet puts it first (the tallest sheet: steps, two-line first button)
  await startTogether(page, /^Put away the cups, the tiny version of Empty the dishwasher — show options/);
  const sheet = page.getByRole('dialog', { name: 'Doing Empty the dishwasher together' });
  await expect(sheet).toContainText('First · step 1 of 3');
  await sheet.getByRole('button', { name: 'A 5-minute timer' }).click();
  // the pill stands for the sheet while it is closed: not in the HUD while it is up
  await expect(pill(page)).toBeHidden();
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 664],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    // (the camera reframes to the band above the sheet, a Home card: wait until it has)
    await expect.poll(async () => { const m = await againstMallow(page); return m.apart && m.covered === 0 && m.on === 49; }, { message: `${width}×${height}`, timeout: 15_000, intervals: [250] }).toBe(true);
  }
  // Escape closes the sheet (the session goes on); the pill, kept in the page while hidden, shows again
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
  // 320 px: the task goes under "Together · 5 min" rather than being cut short; the pill keeps its 44 px, inside the HUD
  let w = await pillWords(page);
  expect(w.cut).toBe(false);
  expect(w.taskTop).toBeGreaterThanOrEqual(w.labelBottom - 3);
  expect(w.pill.h).toBeGreaterThanOrEqual(44);
  expect(w.pill.h).toBeLessThanOrEqual(50);
  expect(w.pill.right).toBeLessThanOrEqual(w.hudRight + 1);
  // 390 px: one line, the whole task, wider than the old 17 rem cap when it needs to be
  await page.setViewportSize({ width: 390, height: 664 });
  await expect.poll(async () => { const p = await pillWords(page); return p.taskTop < p.labelBottom; }).toBe(true);
  w = await pillWords(page);
  expect(w.cut).toBe(false);
  expect(w.pill.h).toBeLessThanOrEqual(46);
  expect(w.pill.w).toBeGreaterThan(272);
  // keyboard: the pill opens the sheet (stepping out of the HUD meanwhile) and Escape closes it; the pill is back
  await pill(page).focus();
  await page.keyboard.press('Enter');
  await expect(sheet).toBeVisible();
  await expect(pill(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
});

test('Today’s rows: a long title wraps to two lines at 320 px (a low day’s tiny version is the task), and rows stay one line at 390', async ({ page }) => {
  phonesOnly();
  await page.setViewportSize({ width: 320, height: 568 });
  await openFocusSeeded(page, garden({ ...lowDay, ...revealSeen }));
  await expandToday(page);
  const rows = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[aria-label="Today\'s tiny steps"] li button[aria-expanded] > p')].map((p) => {
        const e = p as HTMLElement;
        const lh = parseFloat(getComputedStyle(e).lineHeight);
        return { t: e.textContent, lines: Math.round(e.getBoundingClientRect().height / lh), cut: e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1, row: Math.round(e.closest('li')!.getBoundingClientRect().height) };
      }),
    );
  const narrow = await rows();
  expect(narrow.map((r) => r.t)).toEqual(expect.arrayContaining(['Straighten the pillow', 'Walk to the end of the hall']));
  for (const r of narrow) {
    expect(r.cut, r.t!).toBe(false);
    expect(r.lines, r.t!).toBeLessThanOrEqual(2);
  }
  expect(narrow.find((r) => r.t === 'Walk to the end of the hall')!.lines).toBe(2);
  await page.setViewportSize({ width: 390, height: 664 });
  await expect.poll(async () => (await rows()).every((r) => r.lines === 1 && !r.cut)).toBe(true);
  // (one line as tall as before the change: 72 px)
  expect(new Set((await rows()).map((r) => r.row))).toEqual(new Set([72]));
});

test('the onboarding habit picker shows whole words at 320, 360 and 390 px: one column on the narrow phones, two from 375', async ({ page }) => {
  phonesOnly();
  await skipSplash(page);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Begin' }).click();
  await page.getByLabel('Your name').fill('Sam');
  await page.getByLabel('Your name').press('Enter');
  await page.getByRole('button', { name: /Practice self.care/ }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'What helps you?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Pick 1–5 tiny habits' })).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  const cards = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('main button[aria-pressed]')].map((b) => {
        const t = b.querySelector('span.min-w-0 > span') as HTMLElement;
        // the widest word, in the title's own type (a hidden copy beside it)
        const probe = t.cloneNode(false) as HTMLElement;
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;width:auto;display:inline';
        t.parentElement!.appendChild(probe);
        const widest = Math.max(...(t.textContent ?? '').split(/\s+/).map((w) => ((probe.textContent = w), probe.getBoundingClientRect().width)));
        probe.remove();
        return { t: t.textContent, col: t.clientWidth, widest, x: Math.round(b.getBoundingClientRect().left), cut: t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1 };
      }),
    );
  for (const [width, height, columns] of [
    [320, 568, 1],
    [360, 640, 1],
    [390, 844, 2],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    const cs = await cards();
    expect(cs.length, `${width}`).toBeGreaterThanOrEqual(10);
    for (const c of cs) {
      expect(c.cut, `${width}: ${c.t}`).toBe(false);
      expect(c.widest, `${width}: ${c.t}`).toBeLessThanOrEqual(c.col + 0.5);
    }
    expect(new Set(cs.map((c) => c.x)).size, `${width}: columns`).toBe(columns);
  }
});

test('fewer surprises: “Show me what changed” in the open Today sheet rests the sheet first, then the reveal plays with Mallow in view; only then is it used', async ({ page }) => {
  phonesOnly();
  await page.setViewportSize({ width: 390, height: 844 });
  // (the day's reveal still due: the focus seed marks it shown)
  const revealDue = { 'tc.moments.v1': env({ celebrated: [], anniversaries: [50, 100, 200, 365] }, 1) };
  await openFocusSeeded(page, garden({ ...asked, ...revealDue, 'tc.settings.v1': env({ calm: { lowStim: false, fewerSurprises: true } }, 4) }));
  await expandToday(page);
  const note = page.getByTestId('calm-note');
  await expect(note.getByRole('button', { name: 'Show me what changed' })).toBeVisible({ timeout: 20_000 });
  const morningOn = () => page.evaluate(() => JSON.parse(localStorage.getItem('tc.moments.v1') ?? '{}').state?.morningOn ?? null);
  expect(await morningOn()).toBeNull();
  await expect(page.locator('main[aria-label="Home"] section[data-open]')).toHaveCount(1);
  await note.getByRole('button', { name: 'Show me what changed' }).click();
  // the sheet rests at once (the person asked to see the island)…
  await expect(page.locator('main[aria-label="Home"] section[data-open]')).toHaveCount(0);
  // …and the reveal takes its turn after it, with Mallow in view (nothing painted over its box) and its line showing
  const turns = () => page.evaluate(() => (window as unknown as { __TC_SEQUENCE__: () => { log: [string, number][] } }).__TC_SEQUENCE__().log.map(([id]) => id));
  await expect.poll(turns, { timeout: 15_000 }).toContain('morning');
  const m = await againstMallow(page);
  expect(m.covered).toBe(0);
  await expect.poll(() => page.evaluate(() => document.querySelector('p.sr-only[aria-live="polite"]')?.textContent ?? ''), { timeout: 5_000 }).not.toBe('');
  expect(await morningOn()).toBe(TODAY);
});

test('wide screens: a step checked while doing it together glances at its plant with Mallow whole in the frame, clear of the HUD and its pill', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'a wide screen');
  await openFocusSeeded(page, garden({ ...asked, ...revealSeen }));
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  await page.getByRole('button', { name: /^Make the bed — show options/ }).first().click();
  await page.getByRole('button', { name: 'Do it together: Make the bed' }).click();
  await page.getByRole('button', { name: 'Close. Mallow keeps you company' }).click();
  await expect(pill(page)).toBeVisible();
  await page.waitForTimeout(2500);
  // every frame for 3.6 s after the check: Mallow's silhouette on screen, and against the HUD's parts (its card, the pill)
  const run = page.evaluate(
    () =>
      new Promise<{ frames: number; off: number; under: number; glances: number; cap: number }>((resolve) => {
        const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { left: number; right: number; top: number; bottom: number }; step: { glances: number; shot: { cap: number } | null } } }).__THREE_GAME_DIAGNOSTICS__;
        const t0 = performance.now();
        let frames = 0;
        let off = 0;
        let under = 0;
        const tick = () => {
          const b = D.petBox();
          const W = innerWidth;
          const H = innerHeight;
          if (b.left < 0 || b.right > 1 || b.top < 0 || b.bottom > 1) off += 1;
          for (const e of document.querySelectorAll('#tc-hud .glass')) {
            const r = e.getBoundingClientRect();
            if (r.width && b.left * W < r.right && b.right * W > r.left && b.top * H < r.bottom && b.bottom * H > r.top) {
              under += 1;
              break;
            }
          }
          frames += 1;
          if (performance.now() - t0 < 3600) requestAnimationFrame(tick);
          else resolve({ frames, off, under, glances: D.step.glances, cap: D.step.shot?.cap ?? 1 });
        };
        requestAnimationFrame(tick);
      }),
  );
  await page.getByRole('button', { name: 'Complete Drink a glass of water' }).first().click();
  const r = await run;
  expect(r.frames).toBeGreaterThan(20);
  expect(r.glances).toBeGreaterThanOrEqual(1);
  expect(r.cap).toBeLessThan(1);
  expect(r.off).toBe(0);
  expect(r.under).toBe(0);
});

test('the mimic props grow on a phone as the care props do (about 1.5× at 390×664, none on a desktop)', async ({ page }) => {
  await openFocusSeeded(page, garden({ ...asked, ...revealSeen }));
  await startTogether(page, /^Drink a glass of water — show options/);
  const scale = () => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { together?: { scale?: number; props: { id: string }[] } } }).__THREE_GAME_DIAGNOSTICS__?.together ?? null);
  await expect.poll(async () => (await scale())?.props.map((p) => p.id).join('+'), { timeout: 20_000 }).toBe('cup');
  const want = test.info().project.name === 'mobile' ? 1.5 : 1;
  await expect.poll(async () => (await scale())?.scale, { timeout: 10_000 }).toBeCloseTo(want, 1);
});

test('a phone held sideways (844×390): Mallow is framed for the band, its face above the Today peek', async ({ page }) => {
  phonesOnly();
  await page.setViewportSize({ width: 844, height: 390 });
  await openFocusSeeded(page, garden({ ...asked, ...revealSeen }));
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  const look = () =>
    page.evaluate(() => {
      const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { top: number; bottom: number; band: { top: number; bottom: number } | null }; petForehead: () => { y: number } } }).__THREE_GAME_DIAGNOSTICS__;
      const b = D.petBox();
      const peek = document.querySelector('main[aria-label="Home"] section')!.getBoundingClientRect().top;
      const H = innerHeight;
      return { boxH: (b.bottom - b.top) * H, bandH: b.band ? (b.band.bottom - b.band.top) * H : 0, forehead: D.petForehead().y * H, top: b.top * H, peek };
    });
  // the eyes and the smile (from the forehead down a fifth of its height) above the peek; framed for the band, not a third
  // of the screen (113 px tall before, its mouth behind the peek; the camera's farthest still frames it a little taller
  // than the band, so its feet may stand behind the peek)
  await expect.poll(async () => { const l = await look(); return l.boxH < 100 && l.forehead + 0.2 * l.boxH < l.peek; }, { timeout: 15_000, intervals: [500] }).toBe(true);
});
