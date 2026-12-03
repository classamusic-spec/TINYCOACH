/**
 * Moment batch, round 3 (Materials and Rewards up close), in the running app:
 * - a check: the close-up holds the habit's plant at ≥ 12 % of the screen's height for ≥ 1.2 s, the lawn between the
 *   lens and the plant mown while it does; the moment is over in about 3 s; on wide screens Mallow's face never passes
 *   under the HUD's card on the way there and back;
 * - Calm mode and reduced motion: no glance (no camera motion) — a dip cuts to a still close view of the plant, which
 *   stands ≥ 12 % of the screen's height for ≥ 1.2 s, and back;
 * - "Show me where": the sea glass is framed from a view whose line of sight to it clears the rim stones, and it lands
 *   inside the free band.
 * The page samples the world's diagnostics every animation frame, so a busy machine never decides the result.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { plantsSeed } from './plantsSeed';

test.use({ timezoneId: 'UTC' });

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 2 };

type Box = { left: number; right: number; top: number; bottom: number };
type Diag = {
  step: { t: number; beats: number; glance: number; cut: boolean; dip: number; cutShown: boolean; lawn: number; glances: number; cuts: number; plant: { habitId: string; share: number; x: number; y: number } | null };
  islands: { focus: { active: boolean; aside: boolean; sight: boolean; screen: { x: number; y: number; z: number } | null } };
  petBox: () => Box & { band: Box | null };
};
type Row = { t: number; beats: number; glance: number; cut: boolean; dip: number; cutShown: boolean; lawn: number; share: number; x: number; y: number; box: Box };
type W = Window & { __THREE_GAME_DIAGNOSTICS__: Diag; __THREE_GAME_TEST_HOOKS__: { setState: (s: string) => void }; __rows: Row[]; __t0: number };
const qa = (page: Page, s: string) => page.evaluate((x) => (window as unknown as W).__THREE_GAME_TEST_HOOKS__.setState(x), s);

async function openGarden(page: Page, o: { lowStim?: boolean } = {}) {
  const entries = plantsSeed({ days: 10, stage: 2, env: 'env-meadow', habits: [WALK, WATER] });
  const settings = JSON.parse(entries['tc.settings.v1'] ?? 'null') as { state: Record<string, unknown> } | null;
  entries['tc.settings.v1'] = JSON.stringify({
    state: { ...(settings?.state ?? {}), timeZone: 'UTC', dayStartHour: 0, calm: { lowStim: !!o.lowStim, fewerSurprises: false }, notifications: { calendarNudgeDays: ['2026-11-30', '2026-12-01', '2026-12-02'] } },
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

/** Sample the moment every animation frame from the check (a pointer down) for `ms`. */
async function sampleFromCheck(page: Page, ms: number) {
  await page.evaluate((limit) => {
    const w = window as unknown as W;
    w.__rows = [];
    w.__t0 = -1;
    document.addEventListener('pointerdown', () => (w.__t0 = performance.now()), { once: true, capture: true });
    const tick = () => {
      const d = w.__THREE_GAME_DIAGNOSTICS__;
      if (w.__t0 >= 0) {
        const s = d.step;
        const b = d.petBox();
        w.__rows.push({ t: s.t, beats: s.beats, glance: s.glance, cut: s.cut, dip: s.dip, cutShown: s.cutShown, lawn: s.lawn, share: s.plant?.habitId === 'h-walk' ? s.plant.share : 0, x: s.plant?.x ?? -1, y: s.plant?.y ?? -1, box: { left: b.left, right: b.right, top: b.top, bottom: b.bottom } });
        if (performance.now() - w.__t0 > limit) return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, ms);
}

/** The longest stretch (seconds, on the moment's own clock) the plant stands ≥ `k` of the screen's height, in frame. */
function longest(rows: Row[], k: number, also: (r: Row) => boolean = () => true): number {
  let best = 0;
  let from = -1;
  for (const r of rows) {
    const ok = r.share >= k && r.x > 0 && r.x < 1 && r.y > 0 && r.y < 1 && also(r);
    if (ok && from < 0) from = r.t;
    if (!ok) from = -1;
    if (from >= 0) best = Math.max(best, r.t - from);
  }
  return best;
}

test('a check: the close-up holds the plant ≥ 12 % of the screen for ≥ 1.2 s, the lawn mown in front; over in about 3 s', async ({ page }, info) => {
  test.setTimeout(180_000);
  await openGarden(page);
  // (wide screens: the HUD's card, where Mallow's face must never pass on the way)
  const hudCard = await page.getByRole('button', { name: 'Show growth details' }).boundingBox();
  await sampleFromCheck(page, 4200);
  await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
  await page.waitForTimeout(4600);
  const rows = ((await page.evaluate(() => (window as unknown as W).__rows)) as Row[]).filter((r) => r.beats >= 1 && r.t >= 0);
  await info.attach('rows', { body: JSON.stringify(rows.filter((_, i) => i % 3 === 0), null, 1), contentType: 'application/json' });
  expect(rows.length).toBeGreaterThan(30);
  expect(Math.max(...rows.map((r) => r.glance))).toBe(1);
  expect(longest(rows, 0.12)).toBeGreaterThanOrEqual(1.2);
  // the blades between the lens and the plant are mown while it holds
  expect(Math.max(...rows.filter((r) => r.glance === 1).map((r) => r.lawn))).toBeGreaterThan(0.9);
  // over by about 3 s on the moment's own clock: the camera back on Mallow
  const lastT = Math.max(...rows.map((r) => r.t));
  expect(lastT).toBeLessThan(3.3);
  const after = (await page.evaluate(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.step)) as Diag['step'];
  expect(after.t).toBe(-1);
  expect(after.lawn).toBe(0);
  if (info.project.name === 'desktop' && hudCard) {
    const vp = page.viewportSize()!;
    // Mallow's face (about 72 % of its height up, the width of its body) never on screen under the HUD's card
    const right = (hudCard.x + hudCard.width) / vp.width;
    const bottom = (hudCard.y + hudCard.height) / vp.height;
    const under = rows.filter((r) => {
      const fy = r.box.top + (r.box.bottom - r.box.top) * 0.28;
      const fx = (r.box.left + r.box.right) / 2;
      return fy > 0 && fy < bottom && fx < right && fx > 0;
    });
    expect(under.length, 'frames with the face under the HUD card').toBeLessThanOrEqual(1);
  }
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-moment-r3-close.png` });
});

for (const mode of ['calm', 'reduced'] as const) {
  test(`${mode === 'calm' ? 'Calm mode' : 'reduced motion'}: no camera motion — a dip cuts to a still close view of the plant and back`, async ({ page }, info) => {
    test.setTimeout(180_000);
    if (mode === 'reduced') await page.emulateMedia({ reducedMotion: 'reduce' });
    await openGarden(page, { lowStim: mode === 'calm' });
    await sampleFromCheck(page, 4200);
    await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
    await page.waitForTimeout(4600);
    const rows = ((await page.evaluate(() => (window as unknown as W).__rows)) as Row[]).filter((r) => r.beats >= 1 && r.t >= 0);
    await info.attach('rows', { body: JSON.stringify(rows.filter((_, i) => i % 3 === 0), null, 1), contentType: 'application/json' });
    expect(rows.length).toBeGreaterThan(30);
    expect(Math.max(...rows.map((r) => r.glance))).toBe(0); // never a glide
    expect(rows.some((r) => r.cut)).toBe(true);
    expect(Math.max(...rows.map((r) => r.dip))).toBeGreaterThan(0.95);
    // the still close view: the plant ≥ 12 % of the screen for ≥ 1.2 s, the dip clear of it meanwhile
    expect(longest(rows, 0.12, (r) => r.cutShown && r.dip < 0.05)).toBeGreaterThanOrEqual(1.2);
    const after = (await page.evaluate(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.step)) as Diag['step'];
    expect(after.cut).toBe(false);
    expect(after.dip).toBe(0);
    expect(after.cuts).toBeGreaterThanOrEqual(1);
    expect(after.glances).toBe(0);
  });
}

test('Show me where: the sea glass framed from a view whose line of sight clears the rim stones, inside the free band', async ({ page }, info) => {
  test.setTimeout(180_000);
  await openGarden(page);
  await qa(page, 'finds=all');
  await page.waitForTimeout(600);
  await qa(page, 'focus=find:sea-glass');
  await page.waitForFunction(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.islands.focus.active, null, { timeout: 15_000 });
  await page.waitForTimeout(3200);
  const f = (await page.evaluate(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.islands.focus)) as Diag['islands']['focus'];
  const band = (await page.evaluate(() => (window as unknown as W).__THREE_GAME_DIAGNOSTICS__.petBox().band)) as Box | null;
  await info.attach('focus', { body: JSON.stringify({ f, band }, null, 1), contentType: 'application/json' });
  expect(f.active).toBe(true);
  expect(f.sight).toBe(true);
  expect(f.screen).toBeTruthy();
  const b = band ?? { top: 0, bottom: 1, left: 0, right: 1 };
  expect(f.screen!.z).toBeLessThan(1);
  expect(f.screen!.x).toBeGreaterThan(b.left);
  expect(f.screen!.x).toBeLessThan(b.right);
  expect(f.screen!.y).toBeGreaterThan(b.top);
  expect(f.screen!.y).toBeLessThan(b.bottom);
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-moment-r3-showme.png` });
});
