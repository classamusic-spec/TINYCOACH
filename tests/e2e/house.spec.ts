/**
 * b10, Mallow's house, through the real app (mobile and desktop):
 * - asleep with sleepInside=1: Mallow walks to the cottage door, the door swings open, it squishes through and is gone;
 *   `inside` is published and the windows glow; awake, the door opens and it comes out, its own shape again;
 * - a real tap on the cottage is a knock (`house:knock`): outside, the door rattles; asleep inside (the door stands
 *   ajar), it swings wider and "z"s drift out of the doorway, with Mallow never drawn (b12: its body showed through the
 *   half-open door); on a visit, Mallow comes out;
 * - a visit (QA "house=in"): in through the door, and out again;
 * - bedtime on a visit with the choice outside: out it comes, and it sleeps at home as before (the quilt);
 * - reduced motion: a soft fade where it stands, the door never swings;
 * - a desktop's Home keeps the bigger cottage's roof clear of the care dock (forms 2–5; WorldDirector `dockClear`);
 * - no console errors.
 * Seeded saves, pinned clock (UTC), the real 3D world (QA hooks to pick a form, an hour and the sleep place).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';

test.use({ timezoneId: 'UTC' });
test.setTimeout(120_000);

type House = { phase: string; reason: string | null; inside: boolean; door: number; doorAngle: number; windowGlow: number; rigHidden: boolean; squeezed: boolean; dozing: boolean; step: string; knocks: number; lastAnswer: string | null; published: boolean };
type Diag = { house: House; project: (x: number, y: number, z: number) => { x: number; y: number; z: number }; petScreen: () => { x: number; y: number } };

const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => boolean } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);
const house = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.house);
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function open(page: Page) {
  const save = seedEntries({ days: 30, stage: 5, habits: [{ id: 'h-walk', title: 'Morning walk', emoji: '🚶', category: 'movement', done: 12 }], env: 'env-meadow' });
  // (winter's arrival card already seen: these are about the house)
  save['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-winter'], solstices: [2026], fullMoons: [], trees: [] }, version: 1 });
  await openSeeded(page, save);
  await ready(page);
  await page.waitForTimeout(1500);
  await qa(page, 'stage=3;hour=11;season=off;weather=clear;visitors=none;wander=off');
  await page.waitForTimeout(1500);
}

/** Wait for the house's diagnostics to match. */
async function until(page: Page, fn: (h: House) => boolean, timeout = 15_000): Promise<House> {
  let last: House | null = null;
  await expect
    .poll(
      async () => {
        last = await house(page);
        return fn(last);
      },
      { timeout, intervals: [100] },
    )
    .toBe(true);
  return last!;
}

/** A real tap on the cottage (its wall, right of the door, under the eaves). */
async function tapCottage(page: Page) {
  const p = await page.evaluate(() => {
    const d = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__;
    // the cottage's middle at about its window's height (layout.ts HOUSE)
    return d.project(1.85, 0.75, -1.2);
  });
  const vp = page.viewportSize()!;
  const x = p.x * vp.width;
  const y = p.y * vp.height;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

test('asleep inside: Mallow goes in through the door, `inside` is published and the windows glow; awake, it comes out', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  expect(await house(page)).toMatchObject({ phase: 'out', inside: false, published: false });
  // (watched every frame from here until it is inside: never a quilt — not at home first, not on the way in)
  await page.evaluate(() => {
    const w = window as unknown as { __quiltSeen: boolean; __THREE_GAME_DIAGNOSTICS__: { quilt: { visible: boolean }; house: { phase: string } } };
    w.__quiltSeen = false;
    const tick = () => {
      const d = w.__THREE_GAME_DIAGNOSTICS__;
      if (d.quilt.visible) w.__quiltSeen = true;
      if (d.house.phase !== 'inside') requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await qa(page, 'asleep=1;sleepInside=1');
  // the door swings open and Mallow squishes through it
  const opening = await until(page, (h) => h.phase === 'going-in' && h.doorAngle > 0.5);
  expect(opening.inside).toBe(false);
  await until(page, (h) => h.squeezed);
  // gone inside: the door back to ajar (b12: the doorway its "z"s come out of), the windows aglow, `inside` published
  const inside = await until(page, (h) => h.phase === 'inside' && h.windowGlow > 0.95 && h.step === 'idle');
  expect(inside).toMatchObject({ inside: true, published: true, rigHidden: true, reason: 'sleep' });
  expect(inside.door).toBeCloseTo(0.3, 3);
  // it walked to its door and went in awake, and sleeps inside with no quilt
  expect(await page.evaluate(() => (window as unknown as { __quiltSeen: boolean }).__quiltSeen)).toBe(false);
  expect(await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { quilt: { visible: boolean } } }).__THREE_GAME_DIAGNOSTICS__.quilt.visible)).toBe(false);
  // awake: the door opens, out it comes, its own shape, and the windows go dark
  await qa(page, 'asleep=0;sleepInside=0');
  await until(page, (h) => h.phase === 'coming-out' && h.doorAngle > 0.5);
  const out = await until(page, (h) => h.phase === 'out' && h.windowGlow === 0);
  expect(out).toMatchObject({ inside: false, published: false, rigHidden: false, squeezed: false });
  expect(errors).toEqual([]);
});

test('a tap on the cottage knocks (house:knock): outside the door rattles, asleep inside the ajar door lets out "z"s', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  // outside: a rattle
  await tapCottage(page);
  const rattle = await until(page, (h) => h.knocks === 1);
  expect(rattle.lastAnswer).toBe('rattle');
  expect(rattle.phase).toBe('out');
  // asleep inside: the ajar door swings wider while a few "z"s drift out, and settles back; Mallow is never drawn
  await qa(page, 'asleep=1;sleepInside=1');
  await until(page, (h) => h.phase === 'inside' && h.step === 'idle' && Math.abs(h.door - 0.3) < 1e-3);
  await page.evaluate(() => {
    const w = window as unknown as { __drawn: boolean; __THREE_GAME_DIAGNOSTICS__: { house: { rigHidden: boolean; knocks: number; dozing: boolean } } };
    w.__drawn = false;
    const tick = () => {
      const h = w.__THREE_GAME_DIAGNOSTICS__.house;
      if (!h.rigHidden) w.__drawn = true;
      if (h.knocks < 2 || h.dozing) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await tapCottage(page);
  const doze = await until(page, (h) => h.knocks === 2 && h.dozing && h.door > 0.55);
  expect(doze.lastAnswer).toBe('doze');
  expect(doze.rigHidden).toBe(true);
  const after = await until(page, (h) => !h.dozing && Math.abs(h.door - 0.3) < 1e-3);
  expect(after).toMatchObject({ phase: 'inside', inside: true, reason: 'sleep', rigHidden: true });
  expect(await page.evaluate(() => (window as unknown as { __drawn: boolean }).__drawn)).toBe(false);
  // awake and out, the peek is over for good: Mallow is free to walk to its door again (a visit)
  await qa(page, 'asleep=0;sleepInside=0');
  await until(page, (h) => h.phase === 'out' && !h.rigHidden);
  await page.waitForTimeout(1500);
  await qa(page, 'house=in');
  await until(page, (h) => h.phase === 'inside' && h.reason === 'visit', 20_000);
  expect(errors).toEqual([]);
});

test('a visit: in through the door, and a knock brings Mallow out again', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await qa(page, 'house=in');
  const visit = await until(page, (h) => h.phase === 'inside' && h.windowGlow > 0.95, 20_000);
  expect(visit).toMatchObject({ reason: 'visit', inside: true, published: true });
  // the Knock button sends the same event as a tap (QA "knock" sends it the same way)
  await qa(page, 'knock');
  const answered = await until(page, (h) => h.lastAnswer === 'come-out');
  expect(answered.knocks).toBe(1);
  await until(page, (h) => h.phase === 'out' && !h.inside);
  expect(errors).toEqual([]);
});

test('bedtime on a visit with the choice outside: Mallow comes out and sleeps at home as before, quilt and all', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await qa(page, 'house=in');
  await until(page, (h) => h.phase === 'inside' && h.reason === 'visit', 20_000);
  await qa(page, 'asleep=1;sleepInside=0');
  await until(page, (h) => h.phase === 'out' && !h.inside && !h.rigHidden, 20_000);
  await expect
    .poll(async () => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { quilt: { visible: boolean } } }).__THREE_GAME_DIAGNOSTICS__.quilt.visible), { timeout: 20_000 })
    .toBe(true);
  expect(await house(page)).toMatchObject({ phase: 'out', inside: false, published: false });
  expect(errors).toEqual([]);
});

test('a desktop’s Home keeps the bigger cottage’s roof clear of the care dock (Budling to Prism Guardian)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'the care dock stands beside the island on wide screens only');
  const errors = watchErrors(page);
  await open(page);
  const dock = (await page.getByRole('toolbar', { name: 'Care for Mallow' }).boundingBox())!;
  expect(dock).not.toBeNull();
  for (const stage of [2, 3, 4, 5]) {
    await qa(page, `stage=${stage}`);
    await page.waitForTimeout(3500);
    // the eave's ring (WorldDirector EAVE_R, EAVE_Y round layout.ts HOUSE), its right-most point on screen
    const right = await page.evaluate(() => {
      const d = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__;
      let r = -Infinity;
      for (let k = 0; k < 24; k += 1) {
        const a = (k / 24) * Math.PI * 2;
        const p = d.project(1.85 + Math.cos(a) * 1.22, 1.06, -1.2 + Math.sin(a) * 1.22);
        if (p.z < 1) r = Math.max(r, p.x * window.innerWidth);
      }
      return r;
    });
    expect(right, `form ${stage}: the roof's right edge (${Math.round(right)} px) left of the care dock (${Math.round(dock.x)} px)`).toBeLessThan(dock.x);
  }
  expect(errors).toEqual([]);
});

test('reduced motion: Mallow fades where it stands and the door never swings', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = watchErrors(page);
  await open(page);
  const before = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.petScreen());
  await qa(page, 'asleep=1;sleepInside=1');
  let swung = false;
  // (shut, or simply ajar while it sleeps inside (b12): a cut, never anything in between)
  const still = (h: House) => h.doorAngle === 0 || Math.abs(h.doorAngle - 0.6) < 1e-3;
  const inside = await until(page, (h) => {
    if (!still(h)) swung = true;
    return h.phase === 'inside';
  });
  expect(inside.rigHidden).toBe(true);
  expect(swung).toBe(false);
  await qa(page, 'asleep=0;sleepInside=0');
  await until(page, (h) => {
    if (!still(h)) swung = true;
    return h.phase === 'out' && !h.rigHidden;
  });
  expect(swung).toBe(false);
  // it came back where it was (no walk to the door)
  const after = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.petScreen());
  expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeLessThan(0.02);
  expect(errors).toEqual([]);
});
