/**
 * b4 r4 (home, clears the last automatic failures "UI overlaps the play path"), through the real app, on both projects
 * (the desktop project at phone sizes is a narrow desktop window, where the keyboard is the usual input):
 * - the keyboard list path: Tab to a row in the open Today sheet and press Space — the sheet makes way (about half the
 *   screen), the focused row stays focused and in view throughout, Mallow's face is clear once it has rested, and the
 *   plant's close-up stands ≥ 12 % of the screen for ≥ 1.2 s above the sheet; the moment's clock waits for the sheet;
 * - the tap (or click) list path: Mallow's face is clear before the glance starts, and the list never jumps (the routine
 *   keeps its place in the sheet while it moves, and the list comes back exactly where it was);
 * - the bedtime note (TuckNoteOffer) at every size clear of Mallow's whole box, its face and crown, and the nav;
 * - the Design studio's "growing…" pill below the studio's header.
 * Seeded saves, pinned clocks. Measured in the page every frame (no runner latency).
 */
import { expect, test, type Page } from '@playwright/test';
import { closePackingIfAny, plantsSeed } from './plantsSeed';
import { openSeeded as openIslands } from './islands-seed';
import { buildSave, nyAt, openSeeded as openMoments } from './momentsSeed';
import { care } from './helpers';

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
  __THREE_GAME_DIAGNOSTICS__?: { petBox: () => Box; step: { t: number; held?: boolean; glance: number; cutShown: boolean; plant: { y: number; share: number } | null } };
};

const sheet = (page: Page) => page.getByRole('region', { name: "Today's tiny steps" });
const handle = (page: Page) => page.locator('[data-sheet-handle]');

async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petBox && !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1500);
}

/** A garden with three steps; the day's first is done from the peek (its bag's card closed), so the list's check is a later one. */
async function openGarden(page: Page) {
  await openIslands(page, plantsSeed({ days: 30, stage: 3, env: 'env-meadow', habits: [WALK, WATER, READ] }));
  await ready(page);
  await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
  await closePackingIfAny(page, 30_000);
  await expect(page.getByRole('dialog').or(page.getByRole('alertdialog'))).toHaveCount(0, { timeout: 15_000 });
  await page.waitForTimeout(3500);
}

/** One frame as the page saw it: the sheet, focus, Mallow (and how much of its whole box the UI covers), the moment. */
type Frame = {
  ms: number;
  top: number;
  rest: string | null;
  focus: string | null;
  /** The focused row (its Today row, or the control) and where it must stay: under the header, above a toast and the nav. */
  row: Box | null;
  headBottom: number;
  floor: number;
  /** The "Anytime routine" section's offset from the sheet's top; the list's scroll. */
  section: number | null;
  scroll: number;
  pet: Box | null;
  covered: number;
  on: number;
  t: number;
  held: boolean;
  glance: number;
  plant: { share: number; bottom: number } | null;
};

/** Sample every frame (kept every ~50 ms) from the next check's click for `ms`: window.__r4 holds them. */
async function sampleFrom(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const w = window as unknown as { __r4: Frame[]; __r4done: boolean } & QaWindow;
    w.__r4 = [];
    w.__r4done = false;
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
          const D = w.__THREE_GAME_DIAGNOSTICS__!;
          const sec = document.querySelector('section[aria-label="Today\'s tiny steps"]')!;
          const top = sec.getBoundingClientRect().top;
          const list = document.getElementById('tc-today-scroll')!;
          const head = list.querySelector('.today-head')?.getBoundingClientRect();
          const nav = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect();
          let floor = nav && nav.height > 0 ? nav.top : innerHeight;
          for (const t of document.querySelectorAll('[data-toast]')) {
            const r = t.getBoundingClientRect();
            if (r.height > 0 && r.top > innerHeight * 0.4) floor = Math.min(floor, r.top);
          }
          const f = document.activeElement as HTMLElement | null;
          const rowEl = f && list.contains(f) ? (f.closest('li') ?? f) : null;
          const rr = rowEl?.getBoundingClientRect();
          const routine = document.querySelector('section[aria-label="Anytime routine"]')?.getBoundingClientRect();
          let pet: Box | null = null;
          let covered = 0;
          let on = 0;
          try {
            const b = D.petBox();
            pet = { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight };
          } catch {
            pet = null;
          }
          if (pet) {
            // the whole box (the eyes sit 55–83 % of the way down it): a 7×7 grid, each point the first painting element above the canvas
            const canvas = document.querySelector('canvas');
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
          }
          const s = D.step;
          w.__r4.push({
            ms: Math.round(now),
            top: Math.round(top),
            rest: sec.getAttribute('data-rest'),
            focus: f?.getAttribute('aria-label') ?? f?.tagName ?? null,
            row: rr ? { left: rr.left, right: rr.right, top: rr.top, bottom: rr.bottom } : null,
            headBottom: head ? head.bottom : top,
            floor,
            section: routine ? Math.round(routine.top - top) : null,
            scroll: Math.round(list.scrollTop),
            pet,
            covered,
            on,
            t: s.t,
            held: !!s.held,
            glance: s.glance,
            plant: s.plant ? { share: s.plant.share, bottom: (s.plant.y + s.plant.share / 2) * innerHeight } : null,
          });
        }
        if (now < ms) requestAnimationFrame(frame);
        else w.__r4done = true;
      };
      requestAnimationFrame(frame);
    };
    // (on the window, as the click bubbles out: after the app's own handlers, so each frame is read after the app's own
    // frame work, as it is drawn)
    window.addEventListener('click', start, { once: true });
  }, ms);
}
async function frames(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => (window as unknown as { __r4done?: boolean }).__r4done === true, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __r4: Frame[] }).__r4);
}
/** Mallow fully on screen and no point of its whole box under the UI. */
const clear = (f: Frame) => !!f.pet && f.on === 49 && f.covered === 0;

test.describe('the keyboard list path: the sheet makes way, focus stays, the moment shows', () => {
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('Tab to a row in the open list and press Space', async ({ page }) => {
        await openGarden(page);
        // the sheet opened with the keyboard (Enter on its handle), then Tab to the row's check
        await handle(page).focus();
        await page.keyboard.press('Enter');
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(700);
        const target = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
        for (let i = 0; i < 40 && !(await target.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
        await expect(target).toBeFocused();
        await page.waitForTimeout(500);
        const openTop = Math.round((await sheet(page).boundingBox())!.y);
        await sampleFrom(page, 7000);
        await page.keyboard.press('Space');
        const fs = await frames(page);
        const tag = (f: Frame) => JSON.stringify(f);
        // it makes way: lowered to about half the screen (not its peek), from where it was open
        const way = fs.filter((f) => f.rest === 'way');
        expect(way.length, 'made way').toBeGreaterThan(10);
        const wayTop = Math.max(...way.map((f) => f.top));
        expect(wayTop).toBeGreaterThan(openTop + 100);
        expect(wayTop).toBeLessThan(vp.height * 0.6);
        // the checked row keeps focus and stays whole in view throughout (under the header, above a toast and the nav)
        for (const f of fs) {
          expect(f.focus, tag(f)).toBe('Uncheck Drink water');
          expect(f.row, tag(f)).not.toBeNull();
          expect(f.row!.top, tag(f)).toBeGreaterThanOrEqual(f.headBottom - 1);
          expect(f.row!.bottom, tag(f)).toBeLessThanOrEqual(f.floor + 1);
          expect(f.row!.top).toBeGreaterThanOrEqual(0);
        }
        // the moment waits for the sheet: its clock runs only once the sheet has rested where it makes way
        const rested = fs.findIndex((f) => f.rest === 'way' && Math.abs(f.top - wayTop) <= 1);
        expect(rested, 'rested').toBeGreaterThan(0);
        for (const f of fs.slice(0, rested)) expect(f.t <= 0.05 || f.held, `the moment started before the sheet rested: ${tag(f)}`).toBe(true);
        // Mallow's whole box clear of the UI at some point after the sheet has rested
        expect(fs.slice(rested).some(clear), 'Mallow in view').toBe(true);
        // the plant's close-up: ≥ 12 % of the screen for ≥ 1.2 s, above the sheet
        const big = fs.filter((f) => f.plant && f.plant.share >= 0.12 && f.plant.bottom <= f.top);
        expect(big.length, 'the plant shown big').toBeGreaterThan(0);
        expect(big.at(-1)!.ms - big[0]!.ms, 'for 1.2 s').toBeGreaterThanOrEqual(1200);
      });
    });
  }
});

test.describe('the tap list path: Mallow before the glance, and the list never jumps', () => {
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('a tap (a click on wide screens’ narrow windows) on a row’s check in the open list', async ({ page }, info) => {
        test.setTimeout(150_000);
        await openGarden(page);
        await handle(page).click();
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(700);
        // the list a little way down (the row clear of the header), so the list has a place to keep
        const target = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
        await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
        await page.waitForTimeout(400);
        const before = await page.locator('#tc-today-scroll').evaluate((el) => Math.round(el.scrollTop));
        await sampleFrom(page, 6500);
        if (info.project.name === 'mobile') await target.tap();
        else await target.click();
        const fs = await frames(page);
        const tag = (f: Frame) => JSON.stringify(f);
        expect(fs.some((f) => f.rest === 'peek'), 'rests at its peek').toBe(true);
        // Mallow's face (its whole box) in view with its glad beat playing, before the glance starts
        const glanceAt = fs.findIndex((f) => f.glance > 0);
        expect(glanceAt, 'the glance').toBeGreaterThan(0);
        expect(fs.slice(0, glanceAt).some((f) => clear(f) && f.t > 0 && !f.held), JSON.stringify(fs.slice(0, glanceAt).map((f) => [f.ms, f.top, f.covered, f.on, f.t]))).toBe(true);
        // the list never jumps: the routine keeps its place in the sheet while the sheet moves (and rests)
        const sec = fs.filter((f) => f.section !== null).map((f) => f.section!);
        expect(Math.max(...sec) - Math.min(...sec), JSON.stringify(sec)).toBeLessThanOrEqual(2);
        // …and when the sheet comes back, the list is exactly where it was
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today', { timeout: 12_000 });
        await expect.poll(() => page.locator('#tc-today-scroll').evaluate((el) => Math.round(el.scrollTop))).toBe(before);
        void tag;
      });
    });
  }
});

/* ------------------------------------------------------------------ B: notes and cards over Home keep Mallow clear */

const TODAY = '2026-12-09';
const SIZES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
  { width: 360, height: 780 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
] as const;

/** A returning garden (as watch-mode.spec): everything shown, no moments waiting. */
function homeSave(): Record<string, string> {
  const save = buildSave({ today: TODAY, now: nyAt(TODAY, 15), hatchDaysAgo: 20 });
  save['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
  save['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: [], fullMoons: [], trees: [{ year: 2026, planted: '2026-01-02' }] }, version: 1 });
  save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365] }, version: 1 });
  return save;
}

/** An overlay (`sel`) against Mallow's whole box (rects apart, and a 7×7 grid over the box with nothing painted above the canvas) and the nav. */
async function againstMallow(page: Page, sel: string) {
  return page.evaluate((sel) => {
    const D = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!;
    const r = (e: Element | null | undefined) => {
      const q = e?.getBoundingClientRect();
      return q && q.height > 0 ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom } : null;
    };
    const el = [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().height > 0);
    const card = r(el);
    const nav = r(document.querySelector('nav[aria-label="Main"] > div'));
    const b = D.petBox();
    const pet = { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight };
    const apart = (a: Box | null, c: Box | null) => !a || !c || a.left >= c.right || a.right <= c.left || a.top >= c.bottom || a.bottom <= c.top;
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
    return { card, pet, nav, petApart: apart(card, pet), navApart: apart(card, nav), covered, on };
  }, sel);
}

test.describe('the bedtime note (TuckNoteOffer) keeps Mallow and the nav clear, at every size', () => {
  for (const vp of SIZES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('tucked in: "One tiny line about today?" rests clear of Mallow’s whole box and the nav', async ({ page }) => {
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        await care(page, 'tuck');
        const note = page.getByRole('region', { name: 'A tiny note about today' });
        await expect(note).toBeVisible({ timeout: 15_000 });
        await expect(note).toHaveAttribute('data-home-card', '');
        const sel = 'section[aria-label="A tiny note about today"]';
        // (phones: the camera reframes quickly to the band above it; wait until it has)
        await expect.poll(async () => { const m = await againstMallow(page, sel); return m.petApart && m.covered === 0 && m.on === 49; }, { timeout: 15_000, intervals: [250] }).toBe(true);
        await page.waitForTimeout(600);
        const m = await againstMallow(page, sel);
        const tag = `${vp.width}×${vp.height}: ${JSON.stringify(m)}`;
        expect(m.petApart, tag).toBe(true);
        expect(m.covered, tag).toBe(0);
        expect(m.on, tag).toBe(49);
        expect(m.navApart, tag).toBe(true);
        // wide screens: docked in the right-hand column (over the Today panel), right of Mallow
        if (vp.width >= 1024) expect(m.card!.left, tag).toBeGreaterThan(m.pet.right);
        await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-home-r4-tuck-note-${vp.width}x${vp.height}.png` });
      });
    });
  }
});

test.describe('wide screens: the growth details and the brain dump dock in the right-hand column (D)', () => {
  for (const vp of [SIZES[3], SIZES[4]]) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('both clear of Mallow’s whole box and the nav', async ({ page }) => {
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        for (const name of [/^Show growth details$/, /^Brain dump/]) {
          await page.getByRole('button', { name }).first().click();
          const dialog = page.getByRole('dialog');
          await expect(dialog).toBeVisible();
          await page.waitForTimeout(900);
          const m = await againstMallow(page, '[role=dialog]');
          const tag = `${String(name)}: ${JSON.stringify(m)}`;
          expect(m.petApart, tag).toBe(true);
          expect(m.covered, tag).toBe(0);
          expect(m.navApart, tag).toBe(true);
          expect(m.card!.left, tag).toBeGreaterThan(m.pet.right);
          await page.keyboard.press('Escape');
          await expect(dialog).toHaveCount(0);
        }
      });
    });
  }
});

/* ------------------------------------------------------------------ C: the studio's "growing…" pill */

test.describe('the Design studio: the "growing…" pill sits below the studio’s header', () => {
  test.use({ viewport: { width: 390, height: 844 }, timezoneId: 'America/New_York', locale: 'en-US' });

  test('390×844, Evolve preview: the pill never covers the studio’s title, nor Mallow', async ({ page }) => {
    const save = buildSave({ today: TODAY, now: nyAt(TODAY, 11), stage: 3, hatchDaysAgo: 40 });
    await openMoments(page, nyAt(TODAY, 11), save, '/settings');
    await page.getByRole('link', { name: /^Design studio/ }).click();
    await expect(page).toHaveURL(/\/studio$/);
    await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 60_000 });
    await page.getByRole('radio', { name: 'Animations' }).click();
    await page.getByRole('button', { name: '4. Starbloom', exact: true }).click();
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Evolve preview' }).click();
    const pill = page.getByRole('status').filter({ hasText: 'is growing' });
    await expect(pill).toBeVisible({ timeout: 10_000 });
    const title = page.locator('header').filter({ has: page.getByRole('link', { name: 'Back to settings' }) });
    for (let i = 0; i < 8; i += 1) {
      const m = await page.evaluate(() => {
        const r = (e: Element | null | undefined) => {
          const q = e?.getBoundingClientRect();
          return q && q.height > 0 ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom } : null;
        };
        const p = [...document.querySelectorAll('[role=status]')].find((e) => /is growing/.test(e.textContent ?? '') && e.getBoundingClientRect().height > 0);
        const head = document.querySelector('a[aria-label="Back to settings"]')?.closest('header');
        const b = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox();
        return { pill: r(p), head: r(head), titleCard: r(head?.querySelector('div')), pet: { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight } };
      });
      if (!m.pill) break; // (the reveal: the pill is done)
      const tag = JSON.stringify(m);
      expect(m.pill.top, tag).toBeGreaterThanOrEqual(m.head!.bottom);
      expect(m.pill.top >= m.titleCard!.bottom || m.pill.bottom <= m.titleCard!.top, tag).toBe(true);
      expect(m.pill.bottom <= m.pet.top || m.pill.top >= m.pet.bottom || m.pill.right <= m.pet.left || m.pill.left >= m.pet.right, tag).toBe(true);
      await page.waitForTimeout(250);
    }
    await expect(title).toBeVisible();
    await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-home-r4-studio-pill.png` });
  });
});
