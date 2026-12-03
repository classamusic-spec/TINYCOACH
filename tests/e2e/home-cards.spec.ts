/**
 * b4 r2 (home, UI 3): no card ever covers Mallow's face. Representative Home cards open on both phone sizes (390×664
 * and 390×844): each rests low, and the camera frames Mallow in the band above it, so Mallow's box (`petBox()`) and the
 * card's panel never overlap and no point of the face is under the card. Wide screens dock the cards on the right, left
 * of nothing but the Today panel. Seeded saves, pinned clocks.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { buildSave, nyAt, openSeeded } from './momentsSeed';
import { calmSave, NOW as CALM_NOW } from './calmSeed';
import { plantsSeed } from './plantsSeed';
import { openSeeded as openIslands } from './islands-seed';

const PHONES = [
  { width: 390, height: 664 },
  { width: 390, height: 844 },
] as const;

interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/**
 * Mallow's box and the open card's panel (px), and how many of 49 points over the face something opaque covers. (Null
 * while the world is still loading: a story can open on a cold start before it.)
 */
async function faceAndCard(page: Page): Promise<{ pet: Rect; card: Rect | null; faceCovered: number } | null> {
  return page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const pb = (window as unknown as { __THREE_GAME_DIAGNOSTICS__?: { petBox: () => { left: number; right: number; top: number; bottom: number } } }).__THREE_GAME_DIAGNOSTICS__?.petBox();
    if (!pb) return null;
    const pet = { top: pb.top * vh, bottom: pb.bottom * vh, left: pb.left * vw, right: pb.right * vw };
    const el = document.querySelector('[data-home-card]');
    const r = el?.getBoundingClientRect();
    // the face: the upper 60% of the box, a little in from its sides (the reviewer's measure)
    const face = { l: pet.left + (pet.right - pet.left) * 0.15, r: pet.right - (pet.right - pet.left) * 0.15, t: pet.top, b: pet.top + (pet.bottom - pet.top) * 0.6 };
    const canvas = document.querySelector('canvas');
    let faceCovered = 0;
    for (let i = 0; i <= 6; i += 1)
      for (let j = 0; j <= 6; j += 1) {
        const x = face.l + ((face.r - face.l) * i) / 6;
        const y = face.t + ((face.b - face.t) * j) / 6;
        if (x < 0 || y < 0 || x > vw || y > vh) continue;
        const top = document.elementFromPoint(x, y);
        if (!top || top === canvas || (canvas && top.contains(canvas))) continue;
        const m = /rgba?\(([^)]+)\)/.exec(getComputedStyle(top).backgroundColor);
        const parts = m ? m[1]!.split(',') : [];
        const alpha = m ? (parts.length === 4 ? Number(parts[3]) : 1) : 0;
        if (alpha > 0.35 || top.tagName === 'svg' || top.tagName === 'path' || top.tagName === 'BUTTON' || (top.textContent ?? '').trim()) faceCovered += 1;
      }
    return { pet, card: r ? { top: r.top, bottom: r.bottom, left: r.left, right: r.right } : null, faceCovered };
  });
}

const apart = (a: Rect, b: Rect) => a.top >= b.bottom || a.bottom <= b.top || a.left >= b.right || a.right <= b.left;

/** Once the card has come to rest (and the camera with it), Mallow's box and the card's panel are apart. */
async function expectFaceClear(page: Page, card: Locator, name: string) {
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(page.locator('[data-home-card]')).toHaveCount(1);
  await expect
    .poll(
      async () => {
        const m = await faceAndCard(page);
        return !!m?.card && apart(m.pet, m.card) && m.faceCovered === 0;
      },
      { timeout: 30_000, intervals: [250] },
    )
    .toBe(true);
  // …and it stays so (no drift back under the card)
  await page.waitForTimeout(1200);
  const m = (await faceAndCard(page))!;
  expect(m.card).not.toBeNull();
  expect(apart(m.pet, m.card!), `${name}: Mallow ${JSON.stringify(m.pet)} vs card ${JSON.stringify(m.card)}`).toBe(true);
  expect(m.faceCovered).toBe(0);
  // Mallow is still a fair size above the card (never a speck)
  expect(m.pet.bottom - m.pet.top).toBeGreaterThan(page.viewportSize()!.height * 0.09);
  await page.screenshot({ path: `artifacts/e2e/${test.info().project.name}-home-card-${name}-${page.viewportSize()!.height}.png` });
}

test.describe('phones', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone sizes');
  for (const size of PHONES) {
    test.describe(`${size.width}×${size.height}`, () => {
      test.use({ viewport: size, timezoneId: 'America/New_York', locale: 'en-US' });

      test('Week in bloom (a dialog) rests low, Mallow above it', async ({ page }) => {
        const today = '2026-12-09';
        const now = nyAt(today, 9, 30);
        await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 30, lastActive: 9, done: { 9: ['h-read'], 10: ['h-read'] }, weekSeen: false }));
        await expectFaceClear(page, page.getByRole('alertdialog', { name: 'Week in bloom' }), 'week');
      });

      test('a trip story, then its find', async ({ page }) => {
        const today = '2026-12-09';
        const now = nyAt(today, 15, 0);
        const save = buildSave({ today, now });
        const y = '2026-12-08';
        const packed = now.getTime() - 26 * 3_600_000;
        save['tc.expeditions.v1'] = JSON.stringify({
          state: {
            current: null,
            stories: [{ id: `trip-${y}-1`, kind: 'trip', world: 'env-meadow', storyId: 'trip-meadow-kite', postcardId: null, keepsakeId: null, tripNumber: 1, dateKey: y, packedAt: packed, departedAt: packed + 600_000, departedDay: y, returnedAt: now.getTime() - 3_600_000, toldAt: null }],
            history: [],
            keepsakes: [],
            tripsTaken: 1,
            tripsByWorld: { 'env-meadow': 1 },
            dreamsDreamt: 0,
            storiesSeen: [],
          },
          version: 1,
        });
        await openSeeded(page, now, save);
        const story = page.getByRole('dialog', { name: 'Mallow is home!' });
        await expectFaceClear(page, story, 'story');
        // every page keeps the card where it rests, so Mallow stays put above it
        const first = (await faceAndCard(page))!;
        await story.getByRole('button', { name: 'Next' }).click();
        await page.waitForTimeout(700);
        const second = (await faceAndCard(page))!;
        expect(Math.abs(second.card!.top - first.card!.top)).toBeLessThan(2);
        expect(apart(second.pet, second.card!)).toBe(true);
        await story.getByRole('button', { name: 'Next' }).click();
        await story.getByRole('button', { name: 'Thank you, Mallow!' }).click();
        await expect(story).toHaveCount(0);
        await expectFaceClear(page, page.getByRole('dialog', { name: 'Mallow found something' }), 'find');
      });

      test('a collection complete (a moment card)', async ({ page }) => {
        const today = '2026-12-09';
        const now = nyAt(today, 15, 0);
        await openSeeded(page, now, buildSave({ today, now }));
        await page.waitForFunction(() => !!(window as unknown as { __TC_MOMENTS__?: unknown }).__TC_MOMENTS__, null, { timeout: 30_000 });
        await page.waitForTimeout(2000);
        await page.evaluate(() => (window as unknown as { __TC_MOMENTS__: { collection: (k: string) => void } }).__TC_MOMENTS__.collection('album'));
        await expectFaceClear(page, page.getByRole('alertdialog').first(), 'collection');
      });

      test('an evolution’s reveal card', async ({ page }) => {
        await openSeeded(page, CALM_NOW, calmSave({ evolveTo: 3, stage: 2 }));
        await expectFaceClear(page, page.getByRole('dialog', { name: /evolved into/ }), 'evolve');
      });
    });
  }

  test.describe('390×664, the islands seed (UTC)', () => {
    test.use({ viewport: { width: 390, height: 664 }, timezoneId: 'UTC' });
    test('the packing card (it sat in the middle, over Mallow) and the rooted card', async ({ page }) => {
      await openIslands(page, plantsSeed({ days: 30, stage: 4, env: 'env-meadow', habits: [{ id: 'h-water', title: 'Drink water', emoji: '💧', category: 'hydration', done: 20 }] }));
      // the step from the resting sheet's peek
      const check = page.getByRole('button', { name: 'Complete Drink water' }).first();
      await expect(check).toBeVisible({ timeout: 30_000 });
      await page.waitForTimeout(1500);
      await check.click();
      const packing = page.getByRole('dialog', { name: 'Mallow packed a little bag!' });
      await expectFaceClear(page, packing, 'packing');
      await packing.getByRole('button', { name: 'Have a lovely trip' }).click();
      await expectFaceClear(page, page.getByRole('dialog', { name: '“Drink water” took root!' }), 'rooted');
    });
  });
});

test.describe('wide screens', () => {
  test.skip(({ isMobile }) => !!isMobile, 'desktop');
  test.use({ timezoneId: 'America/New_York', locale: 'en-US' });
  test('Home cards dock on the right, clear of Mallow', async ({ page }) => {
    const today = '2026-12-09';
    const now = nyAt(today, 9, 30);
    await openSeeded(page, now, buildSave({ today, now, hatchDaysAgo: 30, lastActive: 9, done: { 9: ['h-read'], 10: ['h-read'] }, weekSeen: false }));
    await expectFaceClear(page, page.getByRole('alertdialog', { name: 'Week in bloom' }), 'week');
    const m = (await faceAndCard(page))!;
    // over the Today panel, right of Mallow
    expect(m.card!.left).toBeGreaterThan(m.pet.right);
  });
});
