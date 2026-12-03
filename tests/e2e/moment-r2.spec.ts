/**
 * Moment batch, round 2 (Rewards 3), frame by frame in the running app:
 * - a check: the camera glances close at the habit's plant, which stands at least 12 % of the screen's height while it
 *   pops (to 1.4×, with a burst of leaves);
 * - "Show me where" with Mallow standing right by the find: it steps aside first, and while the camera holds on the
 *   find it stays out of the picture; on wide screens its face never passes under the care dock on the way;
 * - day one: when the first-run tour ends, Mallow stays home facing you (a long first rest, strolls that keep facing
 *   you after it).
 * The page samples the world's diagnostics every animation frame (the moment's own clock, the plant's share of the
 * screen, the companion's box on screen), so a busy machine never decides the result.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { plantsSeed } from './plantsSeed';
import { onboardFresh } from './shellSeed';
import { finishTour } from './helpers';

test.use({ timezoneId: 'UTC' });

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 2 };

type Box = { left: number; right: number; top: number; bottom: number };
type Diag = {
  step: { t: number; beats: number; glance: number; plant: { habitId: string; share: number } | null };
  islands: { plants: { habitId: string; size?: number; bursts?: number }[]; focus: { active: boolean; aside: boolean } };
  petBox: () => Box & { band: Box | null };
  petForehead: () => { x: number; y: number };
  vfx: { activeParticles: number };
  wander: { state: string; atHome: boolean; faceFirst: boolean; restLeft: number };
};
type W = Window & { __THREE_GAME_DIAGNOSTICS__: Diag; __THREE_GAME_TEST_HOOKS__: { setState: (s: string) => void }; __rows: unknown[]; __t0: number };
const qa = (page: Page, s: string) => page.evaluate((x) => (window as unknown as W).__THREE_GAME_TEST_HOOKS__.setState(x), s);

async function openGarden(page: Page) {
  const entries = plantsSeed({ days: 10, stage: 2, env: 'env-meadow', habits: [WALK, WATER] });
  const settings = JSON.parse(entries['tc.settings.v1'] ?? 'null') as { state: Record<string, unknown> } | null;
  entries['tc.settings.v1'] = JSON.stringify({
    state: { ...(settings?.state ?? {}), timeZone: 'UTC', dayStartHour: 0, calm: { lowStim: false, fewerSurprises: false }, notifications: { calendarNudgeDays: ['2026-11-30', '2026-12-01', '2026-12-02'] } },
    version: 4,
  });
  entries['tc.visitors.v1'] = JSON.stringify({ state: { firstVisits: { frog: '2026-11-20', bunny: '2026-11-20', snail: '2026-11-20' }, greeted: ['frog', 'bunny', 'snail'] }, version: 2 });
  await openSeeded(page, entries);
  await page.waitForFunction(() => !!(window as unknown as W).__THREE_GAME_DIAGNOSTICS__?.step, null, { timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Complete / }).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2500);
  // a first tap somewhere empty: the sound engine unlocks audio on the first gesture
  const vp = page.viewportSize()!;
  await page.mouse.click(6, Math.round(vp.height * 0.2));
  await page.waitForTimeout(800);
}

test('a check: the glance comes close — the habit’s plant stands ≥ 12 % of the screen’s height as it pops, with a burst of leaves', async ({ page }, info) => {
  test.setTimeout(180_000);
  await openGarden(page);
  await page.evaluate(() => {
    const w = window as unknown as W;
    w.__rows = [];
    w.__t0 = -1;
    document.addEventListener('pointerdown', () => (w.__t0 = performance.now()), { once: true, capture: true });
    const tick = () => {
      const d = w.__THREE_GAME_DIAGNOSTICS__;
      if (w.__t0 >= 0) {
        const p = d.islands.plants.find((q) => q.habitId === 'h-walk');
        w.__rows.push({ t: d.step.t, beats: d.step.beats, glance: d.step.glance, share: d.step.plant?.habitId === 'h-walk' ? d.step.plant.share : 0, size: p?.size ?? 1, bursts: p?.bursts ?? 0 });
        if (performance.now() - w.__t0 > 4000) return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
  await page.waitForTimeout(4500);
  const rows = (await page.evaluate(() => (window as unknown as W).__rows)) as { t: number; beats: number; glance: number; share: number; size: number; bursts: number }[];
  const beat = rows.filter((r) => r.beats >= 1 && r.t >= 0);
  await info.attach('rows', { body: JSON.stringify(beat.filter((_, i) => i % 3 === 0), null, 1), contentType: 'application/json' });
  expect(beat.length).toBeGreaterThan(20);
  expect(Math.max(...beat.map((r) => r.glance))).toBe(1);
  // while the pop plays (1.45 s on) the plant stands at least 12 % of the screen's height; at its stretch, more
  const pop = beat.filter((r) => r.t >= 1.5 && r.t <= 1.85);
  expect(pop.length).toBeGreaterThan(3);
  expect(Math.min(...pop.map((r) => r.share))).toBeGreaterThanOrEqual(0.12);
  expect(Math.max(...beat.map((r) => r.share))).toBeGreaterThan(0.16);
  expect(Math.max(...beat.map((r) => r.size))).toBeGreaterThan(1.35);
  // a burst of leaves (and a few sparkles) as it springs up out of its dip, once
  const bursts = beat.filter((r) => r.t < 1.45).map((r) => r.bursts);
  const after = beat.filter((r) => r.t >= 1.7).map((r) => r.bursts);
  expect(Math.max(...after) - Math.max(...bursts)).toBe(1);
  expect(beat.find((r) => r.bursts > Math.max(...bursts))!.t).toBeGreaterThan(1.5);
  // and back: the camera on Mallow again by 2.5 s
  expect(beat.at(-1)!.glance).toBe(0);
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-moment-r2-glance.png` });
});

test('Show me where with Mallow right by the find: it steps aside, then stays out of the picture while the camera holds', async ({ page }, info) => {
  test.setTimeout(180_000);
  await openGarden(page);
  // every find on the island; Mallow sent to the pond's bank, right beside the sea glass
  await qa(page, 'finds=all;wanderSeed=3;walkTo=pond');
  await page.waitForTimeout(400);
  await page.waitForFunction(() => ['arrive', 'activity'].includes((window as unknown as W).__THREE_GAME_DIAGNOSTICS__.wander.state), null, { timeout: 30_000 });
  await page.evaluate(() => {
    const w = window as unknown as W;
    w.__rows = [];
    w.__t0 = performance.now();
    const tick = () => {
      const d = w.__THREE_GAME_DIAGNOSTICS__;
      const b = d.petBox();
      w.__rows.push({ ms: Math.round(performance.now() - w.__t0), active: d.islands.focus.active, aside: d.islands.focus.aside, box: { l: b.left, r: b.right, t: b.top, b: b.bottom }, band: b.band, fh: d.petForehead() });
      if (performance.now() - w.__t0 < 7500) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await qa(page, 'focus=find:sea-glass');
  await page.waitForTimeout(7800);
  const rows = (await page.evaluate(() => (window as unknown as W).__rows)) as { ms: number; active: boolean; aside: boolean; box: { l: number; r: number; t: number; b: number }; band: Box | null; fh: { x: number; y: number } }[];
  await info.attach('rows', { body: JSON.stringify(rows.filter((_, i) => i % 6 === 0), null, 1), contentType: 'application/json' });
  const held = rows.filter((r) => r.active);
  expect(held.length).toBeGreaterThan(30);
  expect(held[0]!.aside).toBe(true);
  const cover = (r: (typeof rows)[number]) => Math.max(0, Math.min(r.box.r, 1) - Math.max(r.box.l, 0)) * Math.max(0, Math.min(r.box.b, 1) - Math.max(r.box.t, 0));
  // from 3 s after the request (it has stepped aside, the camera has arrived) to the end of the hold: out of the picture
  const settled = held.filter((r) => r.ms > held[0]!.ms + 3000);
  expect(settled.length).toBeGreaterThan(20);
  expect(Math.max(...settled.map(cover))).toBeLessThan(0.03);
  if (info.project.name === 'desktop') {
    // its face never under the care dock (the column along the band's right edge) on the way — at most a brief pass
    // (b4 r3: timed, not counted in frames — a loaded machine draws fewer, longer frames; and the view that shows the
    // find itself now outranks one that hides it behind a rim stone)
    const isUnder = (r: (typeof rows)[number]) => !!r.band && r.active && r.fh.x > r.band.right - 0.07 && r.fh.x < r.band.right && r.fh.y > 0.28 && r.fh.y < 0.64;
    let underMs = 0;
    for (let i = 1; i < rows.length; i += 1) if (isUnder(rows[i]!)) underMs += rows[i]!.ms - rows[i - 1]!.ms;
    expect(underMs).toBeLessThanOrEqual(150);
  }
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-moment-r2-showme.png` });
});

test('day one: when the tour ends, Mallow stays home facing you (a long first rest, then strolls that keep facing you)', async ({ page }) => {
  test.setTimeout(180_000);
  await onboardFresh(page);
  await finishTour(page);
  await page.waitForFunction(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__?.wander?.faceFirst === true, null, { timeout: 15_000 });
  const w0 = await page.evaluate(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.wander);
  expect(w0.restLeft).toBeGreaterThan(50);
  // a few seconds of it: at home, facing the camera
  for (let i = 0; i < 8; i += 1) {
    await page.waitForTimeout(1000);
    const s = await page.evaluate(() => {
      const d = (window as unknown as W).__THREE_GAME_DIAGNOSTICS__ as unknown as { wander: { atHome: boolean }; step: { yaw: number } };
      return { atHome: d.wander.atHome, yaw: d.step.yaw };
    });
    expect(s.atHome).toBe(true);
    expect(s.yaw).toBeLessThanOrEqual(25);
  }
});
