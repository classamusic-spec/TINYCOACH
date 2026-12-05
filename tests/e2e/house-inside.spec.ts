/**
 * b11 (Mallow's house, track "interior"): a peek inside, through the real app (mobile and desktop):
 * - asleep inside at night: "Look inside" on the cue; the camera eases above the cottage, the roof lifts off, Mallow
 *   is in its bed (drawn only now), the shelf shows the seeded save's keepsakes, flowers and postcards; a kept thing's
 *   button shows its card; a real tap on Mallow in bed is the sleepy stir (it sleeps on);
 * - on a visit: Mallow by the shelf; the room row changes the room (lock off) and it's saved; with the pack's lock on
 *   (`__TC_SUPPORTER__.gate(true)`), a pack style shows the pack's label and doesn't switch;
 * - Mallow outside: from the Island journal's "Mallow's house" card, an empty made bed;
 * - Close (and Escape) puts the roof back, the room goes, and focus returns to the button that opened it;
 * - the phone's budget with the room shown on a fully dressed island (≤ 280k triangles, ≤ 150 draws);
 * - no console errors.
 * Seeded saves, pinned clock (UTC), the real 3D world (QA hooks to pick a form, an hour and where Mallow is).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded } from './islands-seed';
import { houseSave } from './houseSeed';

test.use({ timezoneId: 'UTC' });
test.setTimeout(150_000);

type Peek = {
  open: boolean;
  asked: boolean;
  roofLift: number;
  lid: { x: number; y: number; z: number; tilt: number };
  room: string;
  built: boolean;
  interior: { room: string; tokens: number; triangles: number; draws: number } | null;
  tokens: { key: string; kind: string; slot: number }[];
  tokensShown: number;
  mallow: { drawn: boolean; where: 'bed' | 'shelf' | 'none'; scale: number };
};
type House = { phase: string; reason: string | null; inside: boolean };
type Diag = { peek: Peek; house: House; touch: { last: { clip: string } | null } | null; petScreen: () => { x: number; y: number; r: number } };

const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => boolean } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);
const diag = <K extends keyof Diag>(page: Page, k: K) => page.evaluate((key) => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Record<string, unknown> }).__THREE_GAME_DIAGNOSTICS__[key], k) as Promise<Diag[K]>;
const ready = (page: Page) => page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
const renderer = (page: Page) => page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { renderer: { calls: number; triangles: number } } }).__THREE_GAME_DIAGNOSTICS__.renderer);

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

async function open(page: Page, world = 'stage=3;hour=11;season=off;weather=clear;visitors=none;wander=off', path = '/') {
  await openSeeded(page, houseSave(), path);
  await ready(page);
  await page.waitForTimeout(1500);
  await qa(page, world);
  await page.waitForTimeout(1200);
}

async function until<T>(page: Page, read: () => Promise<T>, ok: (v: T) => boolean, timeout = 20_000): Promise<T> {
  let last: T | null = null;
  await expect
    .poll(
      async () => {
        last = await read();
        return ok(last);
      },
      { timeout, intervals: [150] },
    )
    .toBe(true);
  return last!;
}

const peekOf = (page: Page) => diag(page, 'peek');
const roofOff = (page: Page) => until(page, () => peekOf(page), (p) => p.roofLift >= 0.999 && p.built);

test('asleep inside at night: Look inside lifts the roof, Mallow is in its bed, the shelf has the kept things, a card, the sleepy stir; Close puts it back', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'stage=3;hour=22;season=off;weather=clear;visitors=none;wander=off;asleep=1;sleepInside=1');
  await until(page, () => diag(page, 'house'), (h) => h.phase === 'inside' && h.reason === 'sleep', 30_000);
  const before = await peekOf(page);
  expect(before.built).toBe(false);
  expect(before.mallow.drawn).toBe(false);
  const look = page.getByRole('button', { name: 'Look inside Mallow’s house' });
  await look.click();
  await expect(page.getByRole('dialog', { name: 'Mallow’s house' })).toBeVisible();
  await expect(page.getByText('Mallow is asleep in its bed.')).toBeVisible();
  // the nav steps aside while it is open
  await expect(page.getByRole('navigation', { name: 'Main' })).toHaveAttribute('inert', '');
  const p = await roofOff(page);
  expect(p.lid.y).toBeGreaterThan(0.5);
  expect(p.mallow).toMatchObject({ drawn: true, where: 'bed' });
  expect(p.mallow.scale).toBeLessThan(0.6);
  // the seeded save's kept things: four keepsakes (of five: what fits), three flowers, three postcards
  expect(p.tokensShown).toBe(10);
  expect(p.tokens.filter((t) => t.kind === 'keepsake')).toHaveLength(4);
  // a kept thing's button shows its card
  await page.getByRole('button', { name: 'Clover button, a keepsake on the shelf' }).click();
  const card = page.getByTestId('peek-token-card');
  await expect(card).toContainText('A button that grew in the grass. Somehow.');
  await card.getByRole('button', { name: 'Back to the room' }).click();
  await expect(page.getByTestId('peek-rooms')).toBeVisible();
  // a real tap on Mallow in its bed: the sleepy stir, and it sleeps on
  const s = await page.evaluate(() => (window as unknown as { __THREE_GAME_DIAGNOSTICS__: Diag }).__THREE_GAME_DIAGNOSTICS__.petScreen());
  const vp = page.viewportSize()!;
  const touch = await page.evaluate(() => navigator.maxTouchPoints > 0);
  if (touch) await page.touchscreen.tap(s.x * vp.width, s.y * vp.height);
  else await page.mouse.click(s.x * vp.width, s.y * vp.height);
  await until(page, () => diag(page, 'touch'), (t) => t?.last?.clip === 'sleepy');
  expect((await diag(page, 'house')).reason).toBe('sleep');
  expect((await peekOf(page)).mallow.where).toBe('bed');
  // Close: the roof settles back, the room goes, focus returns to Look inside
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog', { name: 'Mallow’s house' })).toHaveCount(0);
  const back = await until(page, () => peekOf(page), (q) => q.roofLift === 0 && !q.built);
  expect(back.mallow.drawn).toBe(false);
  expect((await diag(page, 'house')).inside).toBe(true);
  await expect(look).toBeFocused();
  expect(errors).toEqual([]);
});

test('on a visit: Mallow by the shelf; the room row changes the room (lock off); with the lock on a pack style shows the label and stays', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await qa(page, 'house=in');
  await until(page, () => diag(page, 'house'), (h) => h.phase === 'inside' && h.reason === 'visit', 30_000);
  await page.getByRole('button', { name: 'Look inside Mallow’s house' }).click();
  const p = await roofOff(page);
  expect(p.mallow).toMatchObject({ drawn: true, where: 'shelf' });
  expect(p.room).toBe('room-classic');
  const rooms = page.getByTestId('peek-rooms');
  await rooms.getByRole('button', { name: 'Mossy nook' }).click();
  await until(page, () => peekOf(page), (q) => q.room === 'room-mossy' && q.interior?.room === 'room-mossy');
  await expect(rooms.getByRole('button', { name: 'Mossy nook' })).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('tc.pet.v1') ?? '{}').state?.room)).toBe('room-mossy');
  // the lock on (QA): the saved pack style shows the classic room meanwhile; a pack style says it comes with the pack
  await page.evaluate(() => (window as unknown as { __TC_SUPPORTER__: { gate: (on: boolean | null) => void } }).__TC_SUPPORTER__.gate(true));
  await until(page, () => peekOf(page), (q) => q.room === 'room-classic');
  await rooms.getByRole('button', { name: 'Sunny loft, comes with the Supporter pack' }).click();
  const note = page.getByTestId('peek-room-locked');
  await expect(note).toContainText('Sunny loft comes with the Supporter pack.');
  await expect(note.getByRole('link', { name: 'Supporter pack' })).toHaveAttribute('href', '/supporter');
  await page.waitForTimeout(400);
  expect((await peekOf(page)).room).toBe('room-classic');
  await page.evaluate(() => (window as unknown as { __TC_SUPPORTER__: { gate: (on: boolean | null) => void } }).__TC_SUPPORTER__.gate(null));
  // Escape closes it; the visit carries on (it never ran out while you looked)
  await page.keyboard.press('Escape');
  await until(page, () => peekOf(page), (q) => !q.asked && q.roofLift === 0);
  expect((await diag(page, 'house')).phase).toBe('inside');
  expect(errors).toEqual([]);
});

test('Mallow outside: from the Island journal’s card, an empty made bed', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, 'stage=3;hour=11;season=off;weather=clear;visitors=none;wander=off', '/island');
  const card = page.getByTestId('house-entry');
  await expect(card).toBeVisible();
  const look = card.getByRole('button', { name: 'Look inside Mallow’s house' });
  await look.click();
  const p = await roofOff(page);
  expect(p.mallow).toMatchObject({ drawn: false, where: 'none' });
  await expect(page.getByText('Mallow is out on the grass. The bed is made.')).toBeVisible();
  // the Island screen steps aside while it is open
  await expect(page.locator('main').first()).toHaveAttribute('inert', '');
  await page.getByRole('button', { name: 'Close' }).click();
  await until(page, () => peekOf(page), (q) => q.roofLift === 0 && !q.built);
  await expect(look).toBeFocused();
  expect(errors).toEqual([]);
});

test('the phone’s budget with the room shown on a fully dressed island (≤ 280k triangles, ≤ 150 draws)', async ({ page }) => {
  const errors = watchErrors(page);
  const save = houseSave({ stage: 4, env: 'env-woodland', days: 290 });
  await openSeeded(page, save);
  await ready(page);
  await page.waitForTimeout(2500);
  await qa(page, 'stage=4;env=env-woodland;season=winter;islets=6;finds=48;visitors=frog+owl+bunny;bed=1111111;plants=10:bloom;wander=off;hour=22;asleep=1;sleepInside=1');
  await until(page, () => diag(page, 'house'), (h) => h.phase === 'inside', 30_000);
  await qa(page, 'peek=1');
  const p = await roofOff(page);
  expect(p.mallow.where).toBe('bed');
  let calls = 0;
  let triangles = 0;
  for (let i = 0; i < 10; i += 1) {
    await page.waitForTimeout(200);
    const r = await renderer(page);
    calls = Math.max(calls, r.calls);
    triangles = Math.max(triangles, r.triangles);
  }
  const line = `peek: ${triangles} triangles, ${calls} draws (room ${p.interior?.triangles} tris, ${p.interior?.draws} draws)`;
  test.info().annotations.push({ type: 'budget', description: line });
  console.log(`[${test.info().project.name}] ${line}`);
  if ((page.viewportSize()?.width ?? 0) < 700) {
    expect(triangles).toBeLessThanOrEqual(280_000);
    expect(calls).toBeLessThanOrEqual(150);
  } else {
    expect(triangles).toBeLessThanOrEqual(750_000);
  }
  await qa(page, 'peek=0');
  await until(page, () => peekOf(page), (q) => !q.built);
  expect(errors).toEqual([]);
});
