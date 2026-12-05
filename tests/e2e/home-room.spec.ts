/**
 * b4/home (retention 4, "give the island room on phones") through the real app, on both projects:
 * - phones: the island gets at least 60 % of the screen at rest (1 − the union of the opaque UI boxes), on day one, a
 *   20-day garden and the demo garden, at 390×664 and 390×844; Mallow's face is never under the UI; the place's
 *   landmark (the cottage, the greenhouse, the crystal cluster or the gem shrine) is in view and clear, in every place;
 * - the Today sheet's one-row peek: only the next step at rest, one tap completes it; the handle, a tap on the row, a
 *   pull and the keyboard open it;
 * - one care button that fans out: the same names, aria-expanded, Escape and a tap elsewhere close it, focus returns,
 *   reachable by keyboard; Feed opens its snack tray; wide screens keep the dock;
 * - one message lane: a toast and Mallow's line take turns, under the HUD, never over Mallow's face;
 * - fewer numbers on Today rows: rewards only once a step is done; no "0/3".
 */
import { expect, test, type Page } from '@playwright/test';
import { care, careButton, openCare, openToday, restToday, skipIntro, skipSplash, skipTour } from './helpers';

const TZ = 'America/New_York';
test.use({ timezoneId: TZ });

const ny = (day: number, hour = 11) => new Date(Date.UTC(2026, 11, day, hour + 5));
const dec = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;
const env = (state: unknown, version: number) => JSON.stringify({ state, version });

/** A garden hatched on days[0] with a step on each of `steps` (default: none today), the tour done, moments seen. */
function garden({ days, steps = [], stage = 1, all = false }: { days: number[]; steps?: number[]; stage?: number; all?: boolean }): Record<string, string> {
  const first = dec(days[0]!);
  const habits = [
    { id: 'h-water', title: 'Drink a glass of water', emoji: '💧', category: 'hydration', size: 'tiny', timeOfDay: 'morning', lowEnergy: 'Take one sip', steps: [] },
    { id: 'h-stretch', title: 'Stretch for a minute', emoji: '🤸', category: 'movement', size: 'tiny', timeOfDay: 'anytime', steps: [] },
    { id: 'h-tidy', title: 'Tidy one surface', emoji: '🧺', category: 'tidying', size: 'small', timeOfDay: 'evening', lowEnergy: 'Put away one item', steps: [{ id: 's1', title: 'Pick a surface' }, { id: 's2', title: 'Clear it' }, { id: 's3', title: 'Wipe it' }] },
  ];
  const completions: Record<string, unknown> = {};
  const awards: Record<string, unknown> = { 'hatch:first-step': { amount: 5, dew: 1, reason: 'bonus', dateKey: first, at: ny(days[0]!).toISOString() } };
  for (const d of steps) {
    const key = `habit:h-water:${dec(d)}`;
    completions[key] = { key, habitId: 'h-water', dateKey: dec(d), at: ny(d, 9).toISOString(), xp: 5, lowEnergy: false };
    awards[key] = { amount: 5, dew: 1, reason: 'habit', dateKey: dec(d), at: ny(d, 9).toISOString() };
  }
  const showed = [...new Set([days[0]!, ...days.slice(1)])].map(dec);
  const last = dec(days[days.length - 1]!);
  return {
    'tc.profile.v1': env({ onboarded: true, demo: false, displayName: 'Sam', petName: 'Mallow', goals: ['selfcare'], wantsLittleSprouts: false, tutorialDone: true, createdAt: ny(days[0]!, 9).toISOString(), consents: [], lastActiveDay: last, welcomedOn: null, gentleUntil: null }, 1),
    'tc.progress.v1': env({ hatched: true, stage, xpTotal: 5 + 5 * steps.length, dew: 1 + steps.length, awards, claimedLevel: 1, pendingEvolution: null, evolutionHistory: Array.from({ length: stage }, (_, i) => ({ stage: i + 1, at: ny(days[0]!, 9 + i).toISOString(), xp: 0 })), sunbeam: {}, postcards: [], history: [], deckSeed: 'home-room', showedUpDays: showed }, 3),
    'tc.habits.v1': env({ habits: habits.map((h, i) => ({ ...h, schedule: { kind: 'daily' }, archived: false, createdAt: ny(days[0]!, 9).toISOString(), order: i })), completions, stepChecks: {}, restDays: [] }, 1),
    // (recapMonth: after the arc merge a monthly recap card would greet a save last seen in an earlier month; base ignores it)
    'tc.memories.v1': env({ notes: [], themes: [], weekCardWeek: all ? '2026-12-21' : null, recapMonth: '9999-12' }, 1),
    'tc.seasons.v1': env({ island: true, arrivals: ['2026-winter'], solstices: [2026], fullMoons: [], trees: [] }, 1),
    'tc.visitors.v1': env({ firstVisits: { snail: first, frog: first, bunny: first, owl: first, songbird: first, hedgehog: first, ladybug: first }, greeted: ['snail', 'frog', 'bunny', 'owl', 'songbird', 'hedgehog', 'ladybug'] }, 2),
    'tc.moments.v1': env({ celebrated: [], anniversaries: [50, 100, 200, 365], tomorrowSaid: true }, 1),
    'tc.disclosure.v1': all ? env({ all: true }, 1) : env({ origin: 'new', unlocked: {}, introduced: {} }, 1),
  };
}

/** Day one (hatched today, nothing done yet) and a 20-day garden (stage set directly: the forms' pacing is changing). */
const DAY_ONE = () => ({ now: ny(9), save: garden({ days: [9] }) });
const DAY_20 = () => ({ now: ny(23), save: garden({ days: [...Array(20)].map((_, i) => i + 3), steps: [...Array(20)].map((_, i) => i + 3), stage: 2, all: true }) });

type Diag = {
  petBox: () => { left: number; right: number; top: number; bottom: number };
  project: (x: number, y: number, z: number) => { x: number; y: number; z: number };
};
type Hooks = { setState: (s: string) => void };
type QaWindow = { __THREE_GAME_DIAGNOSTICS__?: Diag; __THREE_GAME_TEST_HOOKS__?: Hooks };

async function openSeeded(page: Page, { now, save }: { now: Date; save: Record<string, string> }) {
  // (b7 morning: that day's morning reveal already shown — these measure Home at rest)
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(now);
  const moments = JSON.parse(save['tc.moments.v1'] ?? '{"state":{}}') as { state: Record<string, unknown> };
  save = { ...save, 'tc.moments.v1': JSON.stringify({ state: { ...moments.state, morningOn: day }, version: 1 }) };
  await page.addInitScript((entries) => {
    sessionStorage.setItem('tc.splash.seen', '1');
    if (!sessionStorage.getItem('qa.seeded')) {
      localStorage.clear();
      for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
      sessionStorage.setItem('qa.seeded', '1');
    }
  }, save);
  await page.clock.install({ time: now });
  await page.goto('/');
  await ready(page);
}

async function ready(page: Page) {
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petBox && !!(window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__, null, { timeout: 30_000 });
  await page.waitForTimeout(1500);
  // close whatever opened by itself (a postcard, a packing card)
  for (let i = 0; i < 3 && (await page.getByRole('dialog').or(page.getByRole('alertdialog')).count()) > 0; i += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(600);
  }
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(2500);
}

async function startDemo(page: Page) {
  await skipSplash(page);
  await page.goto('/welcome');
  await page.evaluate(() => localStorage.clear());
  await page.goto('/welcome');
  await skipIntro(page);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: /Explore the demo/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await skipTour(page);
  await ready(page);
}

/**
 * The island's share of the screen and what covers it, measured from the boxes of the opaque UI (the HUD's cards and
 * Watch button, the care buttons, the Today sheet down to the bottom, the nav), rasterized at 1 px; messages (toasts,
 * Mallow's line) are reported apart. Also: the face (the middle of Mallow's silhouette) and the landmark's points.
 */
async function measure(page: Page) {
  return page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const shown = (el: Element) => {
      for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
      }
      return true;
    };
    const boxes: { x: number; y: number; w: number; h: number }[] = [];
    const add = (el: Element | null | undefined, full = false) => {
      if (!el || !shown(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      boxes.push({ x: r.left, y: r.top, w: r.width, h: full ? vh - r.top : r.height });
    };
    document.querySelectorAll('#tc-hud .glass, #tc-hud button').forEach((el) => add(el));
    document.querySelectorAll('#tc-care-dock button').forEach((el) => add(el.firstElementChild ?? el));
    add(document.querySelector('section[aria-label="Today\'s tiny steps"]'), true);
    add(document.querySelector('nav[aria-label="Main"] > div'));
    const mask = new Uint8Array(vw * vh);
    for (const b of boxes) {
      const x0 = Math.max(0, Math.floor(b.x));
      const x1 = Math.min(vw, Math.ceil(b.x + b.w));
      for (let y = Math.max(0, Math.floor(b.y)); y < Math.min(vh, Math.ceil(b.y + b.h)); y += 1) mask.fill(1, y * vw + x0, y * vw + x1);
    }
    let covered = 0;
    for (let i = 0; i < mask.length; i += 1) covered += mask[i]!;
    const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petBox: () => { left: number; right: number; top: number; bottom: number }; project: (x: number, y: number, z: number) => { x: number; y: number; z: number } } }).__THREE_GAME_DIAGNOSTICS__;
    const pb = D.petBox();
    // the face: the middle of the body's width, from a fifth to three quarters of the silhouette's height
    const face = {
      x0: (pb.left + (pb.right - pb.left) * 0.2) * vw,
      x1: (pb.right - (pb.right - pb.left) * 0.2) * vw,
      y0: (pb.top + (pb.bottom - pb.top) * 0.2) * vh,
      y1: (pb.top + (pb.bottom - pb.top) * 0.75) * vh,
    };
    let faceCovered = 0;
    for (let y = Math.max(0, Math.floor(face.y0)); y < Math.min(vh, Math.ceil(face.y1)); y += 2)
      for (let x = Math.max(0, Math.floor(face.x0)); x < Math.min(vw, Math.ceil(face.x1)); x += 2) faceCovered += mask[y * vw + x]!;
    // the landmark: sample points of its volume (b10, Mallow's house: round layout.ts LANDMARK, on the bigger cottage's
    // door side at (1.65, −0.98) — it was the old cottage's middle, (2.05, −1.95) — up to its taller roof)
    let inView = 0;
    let clear = 0;
    let n = 0;
    for (const dx of [-0.5, 0, 0.5]) for (const y of [0.3, 0.9, 1.5]) {
      n += 1;
      const p = D.project(1.65 + dx, y, -0.98);
      const sx = Math.round(p.x * vw);
      const sy = Math.round(p.y * vh);
      if (p.z < 1 && sx >= 0 && sx < vw && sy >= 0 && sy < vh) {
        inView += 1;
        if (!mask[sy * vw + sx]) clear += 1;
      }
    }
    return { share: 1 - covered / (vw * vh), face, faceCovered, landmark: { inView: inView / n, clear: clear / n }, petBox: pb };
  });
}

const PHONES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
];

test.describe('phones: the island is the hero', () => {
  test.skip(({ isMobile }) => !isMobile, 'phones only (wide screens keep the side panel)');

  for (const vp of PHONES) {
    for (const [name, open] of [
      ['day one', (p: Page) => openSeeded(p, DAY_ONE())],
      ['a 20-day garden', (p: Page) => openSeeded(p, DAY_20())],
      ['the demo garden', (p: Page) => startDemo(p)],
    ] as const) {
      test(`${vp.width}×${vp.height}, ${name}: ≥ 60 % island at rest, the face clear, the landmark in view`, async ({ page }) => {
        await page.setViewportSize(vp);
        await open(page);
        const m = await measure(page);
        expect(m.share, 'island share').toBeGreaterThanOrEqual(0.6);
        expect(m.faceCovered, 'Mallow’s face under the UI').toBe(0);
        expect(m.landmark.inView, 'the landmark in view').toBeGreaterThanOrEqual(0.66);
        expect(m.landmark.clear, 'the landmark clear of the UI').toBeGreaterThanOrEqual(0.66);
        // nothing of the UI is at the forehead either
        const f = await page.evaluate(() => {
          const D = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { petForehead: () => { x: number; y: number } } }).__THREE_GAME_DIAGNOSTICS__;
          const p = D.petForehead();
          return document.elementFromPoint(p.x * innerWidth, p.y * innerHeight)?.tagName;
        });
        expect(f, 'what is at the forehead').toBe('CANVAS');
        await page.screenshot({ path: `artifacts/e2e/home-room-${vp.height}-${name.replace(/\W+/g, '-')}.png` });
      });
    }
  }

  test('every place and realm keeps its landmark in view beside Mallow', async ({ page }) => {
    await openSeeded(page, DAY_20());
    for (const [envId, stage] of [
      ['env-meadow', 2],
      ['env-woodland', 2],
      ['env-moonlight', 2],
      ['env-greenhouse', 2],
      ['env-blossom', 3],
      ['env-starbloom', 4],
      ['env-prism', 5],
    ] as const) {
      await page.evaluate((s) => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState(s), `env=${envId};stage=${stage};wander=off`);
      await page.waitForTimeout(3500);
      const m = await measure(page);
      expect(m.landmark.inView, `${envId}: in view`).toBeGreaterThanOrEqual(0.66);
      expect(m.landmark.clear, `${envId}: clear of the UI`).toBeGreaterThanOrEqual(0.66);
      expect(m.faceCovered, `${envId}: face clear`).toBe(0);
      // Mallow fully above the sheet
      const sheetTop = (await page.getByRole('region', { name: "Today's tiny steps" }).boundingBox())!.y;
      expect(m.petBox.bottom * page.viewportSize()!.height, `${envId}: Mallow above the sheet`).toBeLessThanOrEqual(sheetTop + 2);
    }
  });

  test('the one-row peek: the next step only, done in one tap; handle, row, pull and keyboard open it', async ({ page }) => {
    await openSeeded(page, DAY_ONE());
    const sheet = page.getByRole('region', { name: "Today's tiny steps" });
    const handle = page.getByRole('button', { name: 'Expand today' });
    await expect(handle).toHaveAttribute('aria-expanded', 'false');
    const vp = page.viewportSize()!;
    const box = (await sheet.boundingBox())!;
    // one row: the visible sheet (above the nav) is short
    const navTop = (await page.locator('nav[aria-label="Main"] > div').boundingBox())!.y;
    expect(navTop - box.y).toBeLessThanOrEqual(140);
    expect(navTop - box.y).toBeGreaterThanOrEqual(90);
    const row = page.getByRole('region', { name: 'Your next tiny step' });
    await expect(row).toContainText('Next tiny step');
    await expect(row).toContainText('Drink a glass of water');
    await expect(row).not.toContainText('XP');
    const rowBox = (await row.boundingBox())!;
    expect(rowBox.y + rowBox.height).toBeLessThanOrEqual(navTop);
    // the header waits out of sight until the sheet opens
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).not.toBeInViewport();
    // one tap completes the step (its toast says the reward)
    await row.getByRole('button', { name: 'Complete Drink a glass of water' }).click();
    await expect(page.locator('[data-toast]').filter({ hasText: '+5 XP' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Your next tiny step' })).toContainText('Stretch for a minute', { timeout: 5000 });
    // the handle opens and closes it
    await openToday(page);
    await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeInViewport();
    await expect(page.getByRole('link', { name: 'Add a tiny habit' })).toBeVisible();
    await restToday(page);
    // a tap on the row's words opens it
    await page.getByRole('region', { name: 'Your next tiny step' }).getByText('Next tiny step').click();
    await expect(page.getByRole('button', { name: 'Collapse today' })).toHaveAttribute('aria-expanded', 'true');
    await restToday(page);
    // a pull up on the peek opens it
    const r = (await page.getByRole('region', { name: 'Your next tiny step' }).getByText('Next tiny step').boundingBox())!;
    await page.mouse.move(r.x + 10, r.y + r.height / 2);
    await page.mouse.down();
    await page.mouse.move(r.x + 10, r.y - 60, { steps: 6 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Collapse today' })).toHaveAttribute('aria-expanded', 'true');
    await restToday(page);
    // the keyboard: the handle is a button (Enter opens it)
    await page.getByRole('button', { name: 'Expand today' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Collapse today' })).toHaveAttribute('aria-expanded', 'true');
    void vp;
  });

  test('one care button fans out the five: names, aria-expanded, Escape and a tap elsewhere, keyboard, Feed’s tray', async ({ page }) => {
    await openSeeded(page, DAY_20());
    const trigger = page.getByRole('button', { name: 'Care for Mallow' });
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('button', { name: 'Water Mallow' })).toHaveCount(0);
    // it sits just above the sheet, at the right edge, a 44 px+ target
    const t = (await trigger.boundingBox())!;
    const sheetTop = (await page.getByRole('region', { name: "Today's tiny steps" }).boundingBox())!.y;
    expect(t.width).toBeGreaterThanOrEqual(44);
    expect(t.y + t.height).toBeLessThanOrEqual(sheetTop);
    expect(t.x + t.width).toBeGreaterThan(page.viewportSize()!.width - 40);
    await openCare(page);
    const group = page.getByRole('group', { name: 'Care for Mallow' });
    await expect(group.getByRole('button')).toHaveCount(5);
    for (const name of ['Water Mallow', 'Sunshine Mallow', 'Feed Mallow', 'Play Mallow', 'Tuck in Mallow']) await expect(group.getByRole('button', { name })).toBeVisible();
    await page.waitForTimeout(400);
    for (const b of await group.getByRole('button').all()) {
      const box = (await b.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(sheetTop);
    }
    // Escape closes it, focus back on the button
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
    // the keyboard: Enter opens it and the first care takes focus; Escape again
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Water Mallow' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Sunshine Mallow' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    // a tap elsewhere closes it
    await openCare(page);
    await page.mouse.click(20, page.viewportSize()!.height * 0.45);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    // a care: given, and the fan folds away
    await care(page, 'water');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1')!).state.lastCare.water ?? 0)).toBeGreaterThan(0);
    // Feed: the snack tray rises just above the nav, and Mallow stays in view above it
    await care(page, 'feed');
    const tray = page.getByRole('dialog', { name: 'A snack for Mallow' });
    await expect(tray).toBeVisible();
    await page.waitForTimeout(400);
    const tb = (await tray.boundingBox())!;
    const navTop = (await page.locator('nav[aria-label="Main"] > div').boundingBox())!.y;
    expect(tb.y + tb.height).toBeLessThanOrEqual(navTop + 1);
    const pet = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox());
    expect(pet.bottom * page.viewportSize()!.height).toBeLessThanOrEqual(tb.y + 2);
    await page.keyboard.press('Escape');
    await expect(tray).toHaveCount(0);
    await expect(trigger).toBeFocused();
    // the sheet up hides the care button
    await openToday(page);
    await expect(page.locator('#tc-care-dock')).toHaveCSS('opacity', '0');
    await expect(page.locator('#tc-care-dock')).toHaveCSS('pointer-events', 'none');
  });

  test('one message lane: a toast and Mallow’s line take turns, under the HUD, never over the face', async ({ page }) => {
    await openSeeded(page, DAY_ONE());
    await page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / }).click();
    const toast = page.locator('[data-toast]').filter({ hasText: 'Undo' });
    await expect(toast).toBeVisible();
    // while the toast shows, no line is on screen (one at a time)
    await expect(page.locator('[data-lane-item]')).toHaveCount(0);
    const hud = (await page.locator('#tc-hud').boundingBox())!;
    const tb = (await toast.boundingBox())!;
    expect(tb.y).toBeGreaterThanOrEqual(hud.y + hud.height);
    const pet = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petBox());
    const vh = page.viewportSize()!.height;
    expect(tb.y + tb.height).toBeLessThanOrEqual(pet.top * vh + 2);
    // then the line waits its turn, in the same lane, above the face
    await expect(toast).toHaveCount(0, { timeout: 10_000 });
    const line = page.locator('[data-lane-item]');
    await expect(line).toBeVisible({ timeout: 5000 });
    const lb = (await line.boundingBox())!;
    expect(lb.y).toBeGreaterThanOrEqual(hud.y + hud.height);
    expect(lb.y + lb.height).toBeLessThanOrEqual(pet.top * vh + 2);
    expect(lb.x).toBeGreaterThanOrEqual(0);
    expect(lb.x + lb.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

test('fewer numbers on Today: no reward or "0/3" on rows at rest; they show once a step is done', async ({ page }) => {
  await openSeeded(page, DAY_20());
  await openToday(page);
  const list = page.getByRole('region', { name: 'Anytime routine' }).or(page.getByRole('region', { name: 'Evening routine' }));
  await expect(list.first()).toBeVisible();
  const sheet = page.getByRole('region', { name: "Today's tiny steps" });
  // the open rows: no XP, no Dewdrops, no step count (the done water row shows what it gave)
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Tidy one surface' })).not.toContainText(/XP|\d\/\d/);
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Stretch for a minute' })).not.toContainText('XP');
  // the row's options say what it gives
  await sheet.getByRole('button', { name: /^Tidy one surface — show options/ }).click();
  await expect(sheet.getByText(/When it’s done/)).toContainText('+10 XP');
  // done: it shows what it gave
  await sheet.getByRole('button', { name: 'Complete Stretch for a minute' }).last().click();
  await expect(sheet.getByRole('listitem').filter({ hasText: 'Stretch for a minute' })).toContainText('+5 XP', { timeout: 5000 });
});

test('wide screens keep the care dock and the side panel', async ({ page, isMobile }) => {
  test.skip(isMobile, 'wide screens only');
  await openSeeded(page, DAY_20());
  const dock = page.getByRole('toolbar', { name: 'Care for Mallow' });
  await expect(dock.getByRole('button')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Care for Mallow' })).toHaveCount(0);
  await expect(await careButton(page, 'water')).toBeVisible();
  // the panel shows everything at once (no peek, no handle)
  await expect(page.getByRole('heading', { name: 'Today', exact: true })).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Expand today' })).toBeHidden();
});
