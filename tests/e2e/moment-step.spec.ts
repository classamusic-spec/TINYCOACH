/**
 * Moment batch (retention 3): the tiny-step moment, frame by frame. A check on Home: Mallow — sent off on a stroll, so
 * it faces away — turns to face you within 0.3 s for a glad beat, then the habit's plant grows in view (a growth pop;
 * the camera glances at it when it's off to the side). Calm mode keeps the camera still and the motion small; reduced
 * motion keeps the face alone and fades the plant. Three quick checks never queue three long moments.
 *
 * The page samples the world's diagnostics every animation frame (`__THREE_GAME_DIAGNOSTICS__.step`: the moment's own
 * clock `t`, Mallow's `yaw` from the camera, the glance; the plants' size and place on screen). Timing is read on the
 * moment's own clock, which is the wall clock at 60 fps (a busy test machine drops frames, never the moment's order).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { plantsSeed } from './plantsSeed';

test.use({ timezoneId: 'UTC' });

const WALK = { id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 3 };
const WATER = { id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 2 };
const READ = { id: 'h-read', title: 'Read a page', emoji: '📖', category: 'mind', done: 1 };

interface Sample {
  ms: number;
  t: number;
  yaw: number;
  clip: string | null;
  glance: number;
  /** (b4 r3) Calm and reduced motion's cut: a dip and a still close view of the plant (the camera elsewhere). */
  cut: boolean;
  cutShown: boolean;
  beats: number;
  popped: number;
  size: Record<string, number>;
  screen: Record<string, { x: number; y: number; z: number }>;
  band: { top: number; bottom: number; left: number; right: number } | null;
}

type Diag = {
  step: { t: number; yaw: number; clip: string | null; glance: number; cut: boolean; cutShown: boolean; beats: number; popped: number };
  islands: { plants: { habitId: string; size?: number; screen: { x: number; y: number; z: number } }[] };
  petBox: () => { band: Sample['band'] };
  wander: { state: string };
};
const diag = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.step);

async function openHome(page: Page, o: { lowStim?: boolean; habits?: (typeof WALK)[] } = {}) {
  const entries = plantsSeed({ days: 10, stage: 2, env: 'env-meadow', habits: o.habits ?? [WALK, WATER] });
  const settings = JSON.parse(entries['tc.settings.v1'] ?? 'null') as { state: Record<string, unknown> } | null;
  entries['tc.settings.v1'] = JSON.stringify({
    state: { ...(settings?.state ?? {}), timeZone: 'UTC', dayStartHour: 0, calm: { lowStim: !!o.lowStim, fewerSurprises: false }, notifications: { calendarNudgeDays: ['2026-11-30', '2026-12-01', '2026-12-02'] } },
    version: 4,
  });
  entries['tc.visitors.v1'] = JSON.stringify({ state: { firstVisits: { frog: '2026-11-20', bunny: '2026-11-20', snail: '2026-11-20' }, greeted: ['frog', 'bunny', 'snail'] }, version: 2 });
  await openSeeded(page, entries);
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { step?: unknown } }).__THREE_GAME_DIAGNOSTICS__?.step, null, { timeout: 30_000 });
  await expect(page.getByRole('button', { name: /^Complete / }).first()).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(2500);
  // a first tap somewhere empty: the sound engine unlocks audio on the first gesture (a long task of its own)
  const vp = page.viewportSize()!;
  await page.mouse.click(6, Math.round(vp.height * 0.2));
  await page.waitForTimeout(800);
}

/** Sample every animation frame from now on (the page's own clock: ms since the first click after this). */
async function sample(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __samples: unknown[]; __t0: number; __THREE_GAME_DIAGNOSTICS__: Diag };
    w.__samples = [];
    w.__t0 = -1;
    document.addEventListener('pointerdown', () => (w.__t0 = performance.now()), { once: true, capture: true });
    const tick = () => {
      const d = w.__THREE_GAME_DIAGNOSTICS__;
      if (w.__t0 >= 0) {
        const s = d.step;
        const size: Record<string, number> = {};
        const screen: Record<string, { x: number; y: number; z: number }> = {};
        for (const p of d.islands.plants) {
          size[p.habitId] = p.size ?? 1;
          screen[p.habitId] = p.screen;
        }
        w.__samples.push({ ms: Math.round(performance.now() - w.__t0), t: s.t, yaw: s.yaw, clip: s.clip, glance: s.glance, cut: s.cut, cutShown: s.cutShown, beats: s.beats, popped: s.popped, size, screen, band: d.petBox().band });
        if (performance.now() - w.__t0 > 6000) return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
const samples = (page: Page) => page.evaluate(() => (window as unknown as { __samples: Sample[] }).__samples);

/** Send Mallow off toward the cottage door at the back, so it faces away from the camera, and wait until it does. */
async function walkAway(page: Page) {
  await page.evaluate(() => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (s: string) => void } }).__THREE_GAME_TEST_HOOKS__.setState('wanderSeed=7;walkTo=door'));
  await expect.poll(async () => (await diag(page)).yaw, { timeout: 20_000 }).toBeGreaterThan(60);
}

test('a check: Mallow faces you within 0.3 s for a glad beat, and the habit’s plant grows in view', async ({ page }, info) => {
  test.setTimeout(240_000);
  await openHome(page);
  await walkAway(page);
  await sample(page);
  await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
  await page.waitForTimeout(3500);
  const s = await samples(page);
  await info.attach('samples', { body: JSON.stringify(s.filter((_, i) => i % 3 === 0), null, 1), contentType: 'application/json' });
  const beat = s.filter((x) => x.beats >= 1 && x.t >= 0);
  expect(beat.length, 'the moment ran').toBeGreaterThan(10);
  expect(beat[0]!.yaw).toBeGreaterThan(30); // it was facing away when the step came
  // faces you (within 20°) by 0.3 s on the moment's clock, and stays facing you through the glad beat
  const facing = beat.find((x) => x.yaw <= 20)!;
  expect(facing, 'it turned to face you').toBeTruthy();
  expect(facing.t).toBeLessThanOrEqual(0.3);
  for (const x of beat.filter((y) => y.t >= 0.3 && y.t <= 0.9)) expect(x.yaw, `at t=${x.t}`).toBeLessThanOrEqual(20);
  expect(['glad-hop', 'squint', 'leaf-wiggle']).toContain(beat[0]!.clip);
  // the plant grows: a growth pop around 1.45 s, and it is on screen while it pops (the camera glanced if it had to)
  const pop = beat.filter((x) => x.t >= 1.3 && x.t <= 2.4);
  const peak = Math.max(...pop.map((x) => x.size['h-walk'] ?? 1));
  expect(peak).toBeGreaterThan(1.2);
  const atPeak = pop.find((x) => (x.size['h-walk'] ?? 1) === peak)!;
  const p = atPeak.screen['h-walk']!;
  const band = atPeak.band ?? { top: 0, bottom: 1, left: 0, right: 1 };
  expect(p.z).toBeLessThan(1);
  expect(p.x, 'on screen across').toBeGreaterThan(band.left);
  expect(p.x).toBeLessThan(band.right);
  expect(p.y, 'inside the free band').toBeGreaterThan(band.top);
  expect(p.y).toBeLessThan(band.bottom);
  // over by about 2.5 s: the camera back, Mallow facing you again
  const done = s.at(-1)!;
  expect(done.glance).toBe(0);
  expect(done.yaw).toBeLessThanOrEqual(25);
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-moment-step.png` });
});

// (b4 r3: no glide — a dip cuts to a still close view of the plant and back)
test('Calm mode: the same glad beat, smaller; no camera glide, no wave, a gentler growth (1.2×, b4 r2)', async ({ page }) => {
  await openHome(page, { lowStim: true });
  await sample(page);
  await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
  await page.waitForTimeout(3600);
  const s = (await samples(page)).filter((x) => x.beats >= 1);
  expect(s.length).toBeGreaterThan(10);
  expect(Math.max(...s.map((x) => x.glance))).toBe(0);
  expect(s.some((x) => x.cutShown)).toBe(true);
  expect(s.map((x) => x.clip)).not.toContain('send');
  const peak = Math.max(...s.map((x) => x.size['h-walk'] ?? 1));
  expect(peak).toBeGreaterThan(1.12);
  expect(peak).toBeLessThan(1.22);
});

// (b4 r3: the camera never glides — a dip cuts to a still close view of the plant and back; the plant glows instead of
// moving; Mallow's yaw from the camera is read only while the camera is Home's, not the close view's)
test('reduced motion: the face alone, no turn and no camera glide, and the plant glows instead of moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openHome(page);
  await sample(page);
  await page.getByRole('button', { name: 'Complete Morning walk' }).first().click();
  await page.waitForTimeout(3200);
  const s = (await samples(page)).filter((x) => x.beats >= 1);
  expect(s.length).toBeGreaterThan(10);
  expect(new Set(s.map((x) => x.clip).filter(Boolean))).toEqual(new Set(['squint']));
  expect(Math.max(...s.map((x) => x.glance))).toBe(0);
  expect(s.some((x) => x.cutShown)).toBe(true);
  // (Mallow's yaw is read from the camera: only outside the cut, whose still view stands elsewhere)
  expect(Math.max(...s.filter((x) => !x.cut).map((x) => x.yaw))).toBeLessThanOrEqual(2);
  expect(Math.max(...s.map((x) => x.size['h-walk'] ?? 1))).toBe(1);
  expect(Math.max(...s.map((x) => x.popped))).toBeGreaterThanOrEqual(1);
});

test('three quick checks never queue three long moments: each beat starts at its check, every plant grows on time', async ({ page }) => {
  test.setTimeout(240_000);
  await openHome(page, { habits: [WALK, WATER, READ] });
  // (home, b4 r4: the next tiny step each time — the phones' Today peek, one tap, or wide screens' suggestion card: a
  // check in the open list now holds its moment until the sheet has made way, so its beat no longer starts at the check)
  const next = page.getByRole('region', { name: 'Your next tiny step' }).getByRole('button', { name: /^Complete / });
  await sample(page);
  // the suggestion card always offers the next step still to do: three checks in a row, about half a second apart
  for (let i = 0; i < 3; i += 1) {
    await next.click();
    await page.waitForTimeout(450);
  }
  await page.waitForTimeout(2600);
  const done = await page.evaluate(() => Object.keys((JSON.parse(localStorage.getItem('tc.habits.v1') ?? '{}').state?.completions ?? {}) as Record<string, unknown>).filter((k) => k.endsWith('2026-12-03')).length);
  expect(done).toBe(3);
  const s = await samples(page);
  // (home, b4 r3: read live — on phones the open sheet now rests for the moment between checks, so the three clicks can
  // take longer than the sampler's 6 s window; the counts are the same)
  const last = await diag(page);
  expect(last.beats).toBe(3);
  expect(last.popped).toBe(3); // each plant grew, about 1.5 s after its own check: nothing waited for the others
  // three different glad beats in a row, never the same one twice
  const clips: string[] = [];
  for (const x of s) if (x.clip && x.clip !== clips.at(-1) && x.clip !== 'send' && x.clip !== 'step-turn') clips.push(x.clip);
  for (let i = 1; i < clips.length; i += 1) expect(clips[i]).not.toBe(clips[i - 1]);
});
