/**
 * Touch (gestures on the companion): real pointer drags on the 3D canvas over the companion's screen position
 * (`__THREE_GAME_DIAGNOSTICS__.petScreen`), sent through the browser's own input pipeline — touch on the phone
 * project (so `touch-action` applies), the mouse on desktop. A flick spins, a swipe up jumps, a tap still pats (its
 * care:done grows the bond's pat count), a drag that starts anywhere else is no gesture (the Today sheet still drags),
 * and the trick book records a first find whose Try it plays it again.
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';
import { openIsland } from './island-nav';

test.use({ timezoneId: 'UTC' });

type Diag = {
  petScreen: () => { x: number; y: number; r: number };
  touch: { last: { kind: string; reaction: string | null; clip: string | null; source: string; turns: number } | null; count: number; sane: boolean };
  wander: { clip: string | null };
};
type QaWindow = { __THREE_GAME_DIAGNOSTICS__?: Diag; __THREE_GAME_TEST_HOOKS__?: { setState: (s: string) => void } };

const VISITORS = ['frog', 'owl', 'hedgehog', 'songbird', 'bunny', 'ladybug', 'snail'];

/** A Sprout's garden, with every once-ever moment (visitors' hellos, the season's arrival) already behind it. */
function garden(stage = 1): Record<string, string> {
  // (b4 integrate: 2 days, so a Sprout's garden has no evolution due — Budling comes on the 3rd day showed up, D-118)
  const e = seedEntries({ days: 2, stage, env: 'env-meadow' });
  e['tc.visitors.v1'] = JSON.stringify({ state: { firstVisits: Object.fromEntries(VISITORS.map((v) => [v, '2026-11-20'])), greeted: VISITORS }, version: 2 });
  e['tc.seasons.v1'] = JSON.stringify({ state: { island: true, arrivals: ['2026-autumn', '2026-winter'], solstices: ['2026-12'], fullMoons: [], trees: [] }, version: 1 });
  return e;
}

async function home(page: Page, stage = 1) {
  await openSeeded(page, garden(stage));
  await page.waitForFunction(() => {
    const w = window as unknown as QaWindow;
    return !!w.__THREE_GAME_TEST_HOOKS__ && typeof w.__THREE_GAME_DIAGNOSTICS__?.petScreen === 'function';
  }, null, { timeout: 30_000 });
  // standing still (it strolls otherwise; the hit target walks with it either way)
  await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState('wander=off'));
  await page.waitForTimeout(1800);
}

/** Where the companion's body is on screen now (CSS px). */
async function body(page: Page) {
  const vp = page.viewportSize()!;
  const p = await page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.petScreen());
  return { x: p.x * vp.width, y: p.y * vp.height, r: p.r };
}

const touchInfo = (page: Page) => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.touch);
const clip = (page: Page) => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.wander.clip);
const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1000) < 700;

/**
 * A quick drag along `points` through the browser's input pipeline (CDP): touch on the phone, the mouse elsewhere.
 * Every event is sent at once, like a real quick flick.
 */
async function drag(page: Page, points: [number, number][]) {
  const cdp = await page.context().newCDPSession(page);
  const touch = isPhone(page);
  const sends: Promise<unknown>[] = [];
  points.forEach(([x, y], i) => {
    if (touch) {
      sends.push(cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }] }));
    } else {
      if (!i) sends.push(cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }));
      sends.push(cdp.send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed', x, y, button: 'left', buttons: 1, clickCount: 1 }));
    }
  });
  const [lx, ly] = points.at(-1)!;
  sends.push(
    touch
      ? cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      : cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: lx, y: ly, button: 'left', buttons: 0, clickCount: 1 }),
  );
  await Promise.all(sends);
  await cdp.detach();
}

/** A point on the bare 3D canvas (the sky or the lawn), well away from the companion. */
// (b4 integrate, round 2: the farthest bare-canvas point on a 16 px grid, at least 2.4 radii away. Fixed offsets assumed
// one framing: with the phone camera's round-2 framing they left a 390 px screen or met the HUD and the care button)
async function offCompanion(page: Page, b: { x: number; y: number; r: number }) {
  return page.evaluate(({ x, y, r }) => {
    let best: { x: number; y: number; d: number } | null = null;
    for (let py = 24; py <= innerHeight - 24; py += 16) {
      for (let px = 24; px <= innerWidth - 24; px += 16) {
        const d = Math.hypot(px - x, py - y);
        if (d < 2.4 * r || (best && d <= best.d)) continue;
        if (document.elementFromPoint(px, py)?.tagName === 'CANVAS') best = { x: px, y: py, d };
      }
    }
    return best && { x: best.x, y: best.y };
  }, b);
}

const along = (x: number, y: number, dx: number, dy: number, n = 3): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => [x + (dx * i) / n, y + (dy * i) / n]);

test('a flick spins, and a swipe up jumps', async ({ page }) => {
  await home(page);
  let b = await body(page);
  // nothing in the UI covers the companion: the finger lands on the 3D canvas
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.tagName, [b.x, b.y])).toBe('CANVAS');
  await drag(page, along(b.x, b.y, b.r * 2.4, 4));
  await expect.poll(async () => (await touchInfo(page)).last?.kind).toBe('flick');
  expect((await touchInfo(page)).last).toMatchObject({ reaction: 'spin-right', source: 'gesture' });
  expect(await clip(page)).toBe('spin-right');

  // a quick flick spins three or four times and ends dizzy; afterwards the companion is still all there
  await page.waitForTimeout(1900);
  expect((await touchInfo(page)).sane).toBe(true);
  b = await body(page);
  await drag(page, along(b.x, b.y, -b.r * 2.4, 2));
  await expect.poll(async () => (await touchInfo(page)).last?.reaction).toBe('spin-left');
  await page.waitForTimeout(1900);
  expect((await touchInfo(page)).sane).toBe(true);

  await page.waitForTimeout(1900);
  b = await body(page);
  await drag(page, along(b.x, b.y, 3, -b.r * 2.4));
  await expect.poll(async () => (await touchInfo(page)).last?.kind).toBe('swipe-up');
  expect((await touchInfo(page)).last?.reaction).toBe('jump');
  expect(await clip(page)).toBe('jump');
});

test('a tap still pats (care:done grows the bond’s pats), and a drag that starts off the companion is no gesture', async ({ page }) => {
  await home(page);
  const pats = () =>
    page.evaluate(() => ({
      care: Number(JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{"state":{}}').state.careCount ?? 0),
      bond: Number(JSON.parse(localStorage.getItem('tc.bond.v1') ?? '{"state":{"counts":{}}}').state.counts?.pat ?? 0),
    }));
  const before = await pats();
  const b = await body(page);
  if (isPhone(page)) await page.touchscreen.tap(b.x, b.y);
  else await page.mouse.click(b.x, b.y);
  await expect.poll(async () => (await pats()).care).toBe(before.care + 1);
  // care:done reached the bond service, which counted the pat
  await expect.poll(async () => (await pats()).bond).toBe(before.bond + 1);
  expect((await touchInfo(page)).last).toMatchObject({ kind: 'tap', clip: 'tap' });

  // a quick drag on the sky, well away from the companion, is nothing at all
  const count = (await touchInfo(page)).count;
  const sky = await offCompanion(page, b);
  expect(sky).not.toBeNull();
  await drag(page, along(sky!.x, sky!.y, 0, -b.r * 1.5));
  await page.waitForTimeout(500);
  expect((await touchInfo(page)).count).toBe(count);
  expect((await pats()).care).toBe(before.care + 1);
});

test('the Today sheet still drags, and its drag never reaches the companion', async ({ page }) => {
  await home(page);
  const count = (await touchInfo(page)).count;
  if (isPhone(page)) {
    const handle = page.getByRole('button', { name: 'Expand today' });
    await expect(handle).toBeVisible();
    const h = (await handle.boundingBox())!;
    await drag(page, along(h.x + h.width / 2, h.y + h.height / 2, 0, -140, 6));
    await expect(page.getByRole('button', { name: 'Collapse today' })).toHaveAttribute('aria-expanded', 'true');
  } else {
    // the wide screen's Today panel: a drag across it stays in the panel
    const panel = page.getByRole('region', { name: "Today's tiny steps" });
    const p = (await panel.boundingBox())!;
    await drag(page, along(p.x + p.width / 2, p.y + 200, 0, -150, 6));
  }
  await page.waitForTimeout(400);
  expect((await touchInfo(page)).count).toBe(count);
});

test('the trick book records a first find, and Try it plays it again', async ({ page }) => {
  await home(page);
  const b = await body(page);
  await drag(page, along(b.x, b.y, 2, -b.r * 2.4));
  await expect.poll(async () => (await touchInfo(page)).last?.reaction).toBe('jump');
  // a first find: a small toast once Home is calm, and it is kept with its day
  await expect(page.getByText('New way to play: Big jump!')).toBeVisible({ timeout: 15_000 });
  const book = await page.evaluate(() => JSON.parse(localStorage.getItem('tc.tricks.v1') ?? '{}').state?.found);
  expect(book).toEqual([expect.objectContaining({ id: 'jump', day: '2026-12-03' })]);

  // (journal track: Ways to play is a page of the Island journal; it lists the ways found, with no total)
  await openIsland(page, 'play');
  const card = page.getByRole('region', { name: 'Ways to play' });
  await card.scrollIntoViewIfNeeded();
  await expect(card).toContainText('Big jump');
  await expect(card).not.toContainText('of 9');
  await card.getByRole('button', { name: 'Big jump' }).click();
  await expect(card).toContainText('How: Drag quickly upward from Mallow.');
  await page.waitForFunction(() => typeof (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__?.petScreen === 'function');
  await card.getByRole('button', { name: 'Try it: Big jump' }).click();
  await expect.poll(async () => (await touchInfo(page)).last?.source).toBe('try');
  expect((await touchInfo(page)).last?.reaction).toBe('jump');
  await expect.poll(() => clip(page)).toBe('jump');
});
