/**
 * b6 (ui): the four interface overlaps the independent review's round 4 listed, measured on the real page (both
 * projects; the desktop project at phone sizes is a narrow desktop window, where the keyboard is the usual input):
 * 1. "With the keyboard, the XP message covers part of the checked row": a keyboard check from the open Today list
 *    (full and reduced motion) — the toast never covers the focused row in any frame; and a toast arriving over a
 *    keyboard-focused row moves clear of it (phones), while one beside it stays put (a short desktop window);
 * 2. "On phones, the brain dump opens over the open Today list": the open sheet rests at its peek under the brain dump
 *    (a Home card), Mallow is in view above it, and the sheet comes back once it closes;
 * 3. "On computers, growth details overlap the care buttons": at 900–1920 px wide, growth details and the brain dump
 *    never touch the care dock (or, below 1024 px, the care button); 3b: below 64rem a Home card waits a beat before it
 *    shows, so the camera has reframed Mallow above it first;
 * 4. "Reduced motion's fades briefly show faded text over Mallow": under reduced motion the Today sheet moves in one
 *    step and is never drawn half-faded.
 * Measured in the page every frame (no runner latency).
 */
import { expect, test, type Page } from '@playwright/test';
import { closePackingIfAny, plantsSeed } from './plantsSeed';
import { openSeeded as openIslands } from './islands-seed';
import { buildSave, nyAt, openSeeded as openMoments } from './momentsSeed';

const PHONES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
] as const;
const TODAY = '2026-12-09';

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 3 };
const READ = { id: 'h-read', title: 'Read 5 pages', emoji: '📖', category: 'learning', done: 3 };

type Box = { left: number; right: number; top: number; bottom: number };
type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: { petBox: () => Box };
};

const sheet = (page: Page) => page.getByRole('region', { name: "Today's tiny steps" });
const handle = (page: Page) => page.locator('[data-sheet-handle]');
const apart = (a: Box | null, b: Box | null) => !a || !b || a.left >= b.right || a.right <= b.left || a.top >= b.bottom || a.bottom <= b.top;

async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petBox && !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off;visitors=none'));
  await page.waitForTimeout(1500);
}

function homeSave(): Record<string, string> {
  const save = buildSave({ today: TODAY, now: nyAt(TODAY, 15), hatchDaysAgo: 20 });
  save['tc.disclosure.v1'] = JSON.stringify({ state: { all: true }, version: 1 });
  // (the season's arrival already seen: no "Winter on the island" toast on load)
  save['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: [], fullMoons: [], trees: [{ year: 2026, planted: '2026-01-02' }] }, version: 1 });
  save['tc.moments.v1'] = JSON.stringify({ state: { celebrated: [], anniversaries: [50, 100, 200, 365] }, version: 1 });
  return save;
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

type Frame = { ms: number; focus: string | null; row: Box | null; toasts: Box[]; top: number; opacity: number; rest: string | null; pet: Box | null };

/** From the next click on, every frame for `ms`: the focused row, the toasts on screen, the Today sheet, Mallow. */
async function sampleFrom(page: Page, ms: number) {
  await page.evaluate((ms) => {
    const w = window as unknown as { __b6: Frame[]; __b6done: boolean } & QaWindow;
    w.__b6 = [];
    w.__b6done = false;
    const r = (e: Element) => {
      const q = e.getBoundingClientRect();
      return { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
    };
    const start = () => {
      const t0 = performance.now();
      const frame = () => {
        const now = performance.now() - t0;
        const sec = document.querySelector('section[aria-label="Today\'s tiny steps"]')!;
        const f = document.activeElement as HTMLElement | null;
        const row = f && f !== document.body ? (f.closest('li') ?? f) : null;
        let pet: Box | null = null;
        try {
          const b = w.__THREE_GAME_DIAGNOSTICS__!.petBox();
          pet = { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight };
        } catch {
          pet = null;
        }
        w.__b6.push({
          ms: Math.round(now),
          focus: f?.getAttribute('aria-label') ?? f?.tagName ?? null,
          row: row ? r(row) : null,
          toasts: [...document.querySelectorAll('[data-toast]')].filter((t) => t.getBoundingClientRect().height > 4 && Number(getComputedStyle(t).opacity) > 0.05).map(r),
          top: Math.round(sec.getBoundingClientRect().top),
          opacity: Number(getComputedStyle(sec).opacity),
          rest: sec.getAttribute('data-rest'),
          pet,
        });
        if (now < ms) requestAnimationFrame(frame);
        else w.__b6done = true;
      };
      requestAnimationFrame(frame);
    };
    window.addEventListener('click', start, { once: true });
  }, ms);
}
async function frames(page: Page): Promise<Frame[]> {
  await page.waitForFunction(() => (window as unknown as { __b6done?: boolean }).__b6done === true, null, { timeout: 30_000 });
  return page.evaluate(() => (window as unknown as { __b6: Frame[] }).__b6);
}
/** How many px of the row a toast covers (0: none). */
const overlap = (t: Box, row: Box) => (apart(t, row) ? 0 : Math.min(t.bottom, row.bottom) - Math.max(t.top, row.top));

/* ------------------------------------------------------------------ 1 + 4: the keyboard check, full and reduced motion */

for (const motion of ['full', 'reduced'] as const) {
  test.describe(`1. a keyboard check from the open list (${motion} motion): the toast never covers the focused row`, () => {
    test.use({ reducedMotion: motion === 'reduced' ? 'reduce' : 'no-preference' });
    for (const vp of PHONES) {
      test.describe(`${vp.width}×${vp.height}`, () => {
        test.use({ viewport: vp, timezoneId: 'UTC' });

        test('Tab to a row in the open list and press Space', async ({ page }) => {
          await openGarden(page);
          await handle(page).focus();
          await page.keyboard.press('Enter');
          await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
          await page.waitForTimeout(700);
          const target = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
          for (let i = 0; i < 40 && !(await target.evaluate((el) => el === document.activeElement)); i += 1) await page.keyboard.press('Tab');
          await expect(target).toBeFocused();
          await page.waitForTimeout(500);
          await sampleFrom(page, 4000);
          await page.keyboard.press('Space');
          const fs = await frames(page);
          const tag = (f: Frame) => JSON.stringify(f);
          expect(fs.filter((f) => f.toasts.length > 0).length, 'the check’s toast showed').toBeGreaterThan(20);
          expect(fs.some((f) => f.rest === 'way'), 'it made way').toBe(true);
          for (const f of fs) {
            expect(f.focus, tag(f)).toBe('Uncheck Drink water');
            for (const t of f.toasts) expect(overlap(t, f.row!), `toast over the focused row: ${tag(f)}`).toBeLessThanOrEqual(0.5);
          }
          // 4: under reduced motion the sheet moves in one step and is never drawn half-faded (over Mallow or anywhere)
          if (motion === 'reduced') {
            for (const f of fs) expect(f.opacity, `half-faded: ${tag(f)}`).toBe(1);
            const tops = [...new Set(fs.map((f) => f.top))];
            expect(tops.length, `one step: ${tops.join(', ')}`).toBeLessThanOrEqual(2);
          }
        });
      });
    }
  });
}

test.describe('4. reduced motion, a tap (or click) from the open list: the sheet rests in one step, never half-faded', () => {
  test.use({ reducedMotion: 'reduce' });
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'UTC' });

      test('the sheet goes from open to its peek and back with no frame in between', async ({ page }, info) => {
        await openGarden(page);
        await handle(page).click();
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(700);
        const target = page.getByRole('region', { name: 'Anytime routine' }).getByRole('button', { name: 'Complete Drink water' });
        await target.scrollIntoViewIfNeeded();
        await page.waitForTimeout(400);
        await sampleFrom(page, 3000);
        if (info.project.name === 'mobile') await target.tap();
        else await target.click();
        const fs = await frames(page);
        const tag = (f: Frame) => JSON.stringify(f);
        expect(fs.some((f) => f.rest === 'peek'), 'it rested at its peek').toBe(true);
        for (const f of fs) expect(f.opacity, `half-faded: ${tag(f)}`).toBe(1);
        // (from where it was open straight to its peek: two tops, never one between)
        const tops = [...new Set(fs.map((f) => f.top))];
        expect(tops.length, `one step: ${tops.join(', ')}`).toBeLessThanOrEqual(2);
      });
    });
  }
});

/* ------------------------------------------------------------------ 1: a toast arriving over the keyboard-focused row */

/** Push a toast through the app's own store (the module the dev server serves). */
async function pushToast(page: Page) {
  // (nothing else showing first: one message at a time)
  await expect(page.locator('[data-toast]')).toHaveCount(0, { timeout: 15_000 });
  await page.evaluate(async () => {
    const m = (await import('/src/design-system/feedback.tsx')) as { toast: (t: { title: string; body?: string; actionLabel?: string; onAction?: () => void }) => number };
    m.toast({ title: '+5 XP · +1 Dewdrop', body: 'Read 5 pages', actionLabel: 'Undo', onAction: () => {} });
  });
}
async function rowAndToasts(page: Page) {
  return page.evaluate(() => {
    const r = (e: Element) => {
      const q = e.getBoundingClientRect();
      return { left: q.left, right: q.right, top: q.top, bottom: q.bottom };
    };
    const f = document.activeElement as HTMLElement;
    const stack = document.querySelector<HTMLElement>('[role=status][aria-live=polite]');
    return { row: r(f.closest('li') ?? f), toasts: [...document.querySelectorAll('[data-toast]')].map(r), moved: stack?.style.transform ?? '' };
  });
}

test.describe('1. a toast arriving over the row keyboard focus is on moves clear of it', () => {
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('the open list’s last row, focused just above the nav: the toast rests above it, and goes back once focus leaves', async ({ page }) => {
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        await handle(page).click();
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(800);
        const target = page.getByRole('button', { name: 'Complete Read 5 pages' }).last();
        await page.keyboard.press('Tab');
        await target.focus();
        // (the row where the toasts rest: just above the nav)
        await page.evaluate(() => {
          const row = document.activeElement!.closest('li')!;
          const list = document.getElementById('tc-today-scroll')!;
          const nav = document.querySelector('nav[aria-label="Main"] > div')!.getBoundingClientRect();
          list.scrollTop += row.getBoundingClientRect().bottom - (nav.top - 20);
        });
        await page.waitForTimeout(300);
        expect(await target.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
        await pushToast(page);
        // (once the toast has come in: its own entrance can lag on a busy machine)
        await expect
          .poll(async () => {
            const m = await rowAndToasts(page);
            return m.toasts.length === 1 && m.toasts.every((t) => overlap(t, m.row) <= 0.5);
          }, { timeout: 5000 })
          .toBe(true);
        const m = await rowAndToasts(page);
        expect(m.toasts.length, JSON.stringify(m)).toBe(1);
        for (const t of m.toasts) expect(overlap(t, m.row), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
        expect(m.moved, JSON.stringify(m)).toMatch(/translateY\(-/);
        // (still above the nav and on screen)
        expect(m.toasts[0]!.top).toBeGreaterThan(0);
        await page.evaluate(() => (document.activeElement as HTMLElement).blur());
        await expect.poll(async () => (await rowAndToasts(page)).moved).toBe('');
        await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-home-b6-toast-avoid-${vp.width}x${vp.height}.png` });
      });
    });
  }

  test.describe('1280×560 (a short desktop window)', () => {
    test.use({ viewport: { width: 1280, height: 560 }, timezoneId: 'America/New_York' });

    test('the care dock’s lowest button focused beside the toasts’ lane: nothing covers it, and the toast stays put', async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'the desktop layout');
      await openMoments(page, nyAt(TODAY, 15), homeSave());
      await ready(page);
      const target = page.locator('#tc-care-dock button').last();
      await page.keyboard.press('Tab');
      await target.focus();
      await pushToast(page);
      await expect.poll(async () => (await rowAndToasts(page)).toasts.length, { timeout: 5000 }).toBe(1);
      await page.waitForTimeout(700);
      const m = await rowAndToasts(page);
      expect(m.toasts.length, JSON.stringify(m)).toBe(1);
      for (const t of m.toasts) expect(overlap(t, m.row), JSON.stringify(m)).toBeLessThanOrEqual(0.5);
      expect(m.moved, 'beside it, not over it: it stays where it rests').toBe('');
    });
  });
});

/* ------------------------------------------------------------------ 2: the brain dump over the open Today sheet (phones) */

test.describe('2. phones: the brain dump opened from the open Today sheet rests the sheet under it', () => {
  for (const vp of PHONES) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('one panel at a time: the sheet at its peek under the brain dump, Mallow in view above it; the sheet comes back after', async ({ page }) => {
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        await handle(page).click();
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
        await page.waitForTimeout(800);
        await sheet(page).getByRole('button', { name: /^Brain dump/ }).first().click();
        const dump = page.getByRole('dialog', { name: 'Brain dump' });
        await expect(dump).toBeVisible();
        await page.waitForTimeout(1600);
        const m = await page.evaluate(() => {
          const r = (e: Element | null) => {
            const q = e?.getBoundingClientRect();
            return q ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom } : null;
          };
          const d = [...document.querySelectorAll('[role=dialog]')].find((e) => /Brain dump/.test(e.textContent ?? ''))!;
          const sec = document.querySelector('section[aria-label="Today\'s tiny steps"]')!;
          const b = (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox();
          return { card: d.hasAttribute('data-home-card'), dump: r(d), today: r(sec), rest: sec.getAttribute('data-rest'), pet: { left: b.left * innerWidth, right: b.right * innerWidth, top: b.top * innerHeight, bottom: b.bottom * innerHeight } };
        });
        const tag = JSON.stringify(m);
        expect(m.card, tag).toBe(true);
        expect(m.rest, tag).toBe('peek');
        // nothing of the Today sheet shows above the brain dump: one panel
        expect(m.today!.top, tag).toBeGreaterThanOrEqual(m.dump!.top - 1);
        // Mallow above it, whole
        expect(apart(m.dump, m.pet), tag).toBe(true);
        expect(m.pet.bottom, tag).toBeLessThanOrEqual(m.dump!.top);
        await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-home-b6-brain-dump-${vp.width}x${vp.height}.png` });
        await dump.getByRole('button', { name: 'Close' }).click();
        await expect(dump).toHaveCount(0);
        // the sheet comes back open (after the card's queue gap)
        await expect(sheet(page)).not.toHaveAttribute('data-rest', /.+/, { timeout: 8000 });
        await expect(handle(page)).toHaveAttribute('aria-label', 'Collapse today');
      });
    });
  }
});

/* ------------------------------------------------------------------ 3: docked sheets against the care dock */

test.describe('3. computers: growth details and the brain dump never touch the care buttons', () => {
  for (const vp of [
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ]) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('docked over the Today panel, clear of the care dock’s column', async ({ page }, info) => {
        test.skip(info.project.name !== 'desktop', 'the desktop layout');
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        for (const name of [/^Show growth details$/, /^Brain dump/]) {
          await page.getByRole('button', { name }).first().click();
          const dialog = page.getByRole('dialog');
          await expect(dialog).toBeVisible();
          await page.waitForTimeout(900);
          const m = await page.evaluate(() => {
            const r = (e: Element | null) => {
              const q = e?.getBoundingClientRect();
              return q && q.height > 0 ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom } : null;
            };
            return {
              dialog: r(document.querySelector('[role=dialog]')),
              dock: r(document.querySelector('#tc-care-dock [data-layout="column"]')),
              buttons: [...document.querySelectorAll('#tc-care-dock button')].map((b) => r(b)),
              panel: r(document.querySelector('section[aria-label="Today\'s tiny steps"]')),
            };
          });
          const tag = `${String(name)}: ${JSON.stringify(m)}`;
          expect(m.dock, tag).not.toBeNull();
          expect(apart(m.dialog, m.dock), tag).toBe(true);
          for (const b of m.buttons) expect(apart(m.dialog, b), tag).toBe(true);
          // over the Today panel's column
          expect(m.dialog!.left, tag).toBeGreaterThanOrEqual(m.panel!.left - 1);
          expect(m.dialog!.right, tag).toBeLessThanOrEqual(m.panel!.right + 1);
          if (vp.width === 1280 && String(name).includes('growth')) await page.screenshot({ path: `artifacts/e2e/desktop-home-b6-growth-${vp.width}x${vp.height}.png` });
          await page.keyboard.press('Escape');
          await expect(dialog).toHaveCount(0);
        }
      });
    });
  }

  test.describe('900×800 (a narrow window: the phone layout)', () => {
    test.use({ viewport: { width: 900, height: 800 }, timezoneId: 'America/New_York' });

    test('growth details rest low, clear of the care button', async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop', 'a desktop window');
      await openMoments(page, nyAt(TODAY, 15), homeSave());
      await ready(page);
      await page.getByRole('button', { name: /^Show growth details$/ }).first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.waitForTimeout(900);
      const m = await page.evaluate(() => {
        const r = (e: Element | null | undefined) => {
          const q = e?.getBoundingClientRect();
          return q && q.height > 0 ? { left: q.left, right: q.right, top: q.top, bottom: q.bottom } : null;
        };
        return { dialog: r(document.querySelector('[role=dialog]')), care: r([...document.querySelectorAll('button')].find((b) => /^Care for /.test(b.getAttribute('aria-label') ?? ''))) };
      });
      expect(m.care, JSON.stringify(m)).not.toBeNull();
      expect(apart(m.dialog, m.care), JSON.stringify(m)).toBe(true);
    });
  });
});

/* ------------------------------------------------------------------ 3b: a Home card waits a beat below 64rem */

test.describe('3b. below 64rem a Home card waits a beat before it shows (the camera reframes Mallow first)', () => {
  for (const vp of [{ width: 900, height: 800 }, PHONES[0], { width: 1280, height: 800 }]) {
    test.describe(`${vp.width}×${vp.height}`, () => {
      test.use({ viewport: vp, timezoneId: 'America/New_York' });

      test('growth details: unseen for its first ~0.2 s, then whole', async ({ page }, info) => {
        test.skip(vp.width > 400 && info.project.name !== 'desktop', 'a desktop window');
        await openMoments(page, nyAt(TODAY, 15), homeSave());
        await ready(page);
        await page.evaluate(() => {
          const w = window as unknown as { __cb: { ms: number; op: number; anim: string }[]; __cbdone: boolean };
          w.__cb = [];
          const mo = new MutationObserver(() => {
            const card = document.querySelector('[data-home-card]');
            if (!card) return;
            mo.disconnect();
            const t0 = performance.now();
            const frame = () => {
              const now = performance.now() - t0;
              const cs = getComputedStyle(card);
              w.__cb.push({ ms: Math.round(now), op: Number(cs.opacity), anim: cs.animationName });
              if (now < 900) requestAnimationFrame(frame);
              else w.__cbdone = true;
            };
            frame();
          });
          mo.observe(document.body, { childList: true, subtree: true });
        });
        await page.getByRole('button', { name: /^Show growth details$/ }).first().click();
        await page.waitForFunction(() => (window as unknown as { __cbdone?: boolean }).__cbdone === true, null, { timeout: 15_000 });
        const fs = await page.evaluate(() => (window as unknown as { __cb: { ms: number; op: number; anim: string }[] }).__cb);
        const tag = JSON.stringify(fs.filter((_, i) => i % 3 === 0));
        if (vp.width >= 1024) {
          // wide screens: docked beside Mallow, nothing to reframe: no beat
          expect(fs[0]!.anim, tag).toBe('none');
          return;
        }
        expect(fs[0]!.anim, tag).toBe('tc-card-beat');
        for (const f of fs.filter((f) => f.ms <= 180)) expect(f.op, tag).toBeLessThan(0.05);
        expect(fs.at(-1)!.op, tag).toBe(1);
      });
    });
  }
});
