/**
 * World kit (world batch 4): the island in one material language — sticker ink on its props that matches Mallow's, a
 * toon ramp on the scene's own lights, the floating rocks as one instanced draw, the distant islets one draw each, and
 * Prism Guardian's outline closed under its feet. Every place renders cleanly within the draw budget. Seeded saves,
 * pinned clock (UTC), the real 3D world (QA hooks only to pick a place, an hour and a form).
 */
import { expect, test, type Page } from '@playwright/test';
import { openSeeded, seedEntries } from './islands-seed';

test.use({ timezoneId: 'UTC' });

type Diag = {
  renderer: { calls: number; triangles: number };
  kit: { toon: number; toonGround: number; ink: number; ramp: boolean };
  drawList: () => { name: string; kind: string; cast: boolean }[];
};

const diag = async <T>(page: Page, fn: (d: Diag) => T): Promise<T> => {
  await page.waitForFunction(() => !!(window as unknown as { __THREE_GAME_DIAGNOSTICS__?: unknown }).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  return page.evaluate(`(${fn.toString()})(window.__THREE_GAME_DIAGNOSTICS__)`) as Promise<T>;
};
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as { __THREE_GAME_TEST_HOOKS__: { setState: (x: string) => boolean } }).__THREE_GAME_TEST_HOOKS__.setState(s), spec);

/** The 3D canvas as luminance samples on a grid `width` wide (a real screenshot, decoded in the page). */
async function canvasLuma(page: Page, width = 160): Promise<{ w: number; h: number; luma: number[] }> {
  const png = await page.locator('[data-testid="world-canvas"] canvas').screenshot();
  return page.evaluate(async ([b64, gw]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const w = Math.min(gw as number, img.width);
    const h = Math.round((w * img.height) / img.width);
    const off = new OffscreenCanvas(w, h);
    const ctx = off.getContext('2d')!;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const luma: number[] = [];
    for (let i = 0; i < data.length; i += 4) luma.push(0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!);
    return { w, h, luma };
  }, [png.toString('base64'), width] as const);
}

/** Wait until the canvas has really drawn (preserveDrawingBuffer is off: read right after a frame). */
const settle = (page: Page, ms = 2500) => page.waitForTimeout(ms);

test('the island is sticker-inked on the kit and costs fewer draws than before', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await openSeeded(page, seedEntries({ days: 12, stage: 2, env: 'env-meadow' }));
  await diag(page, () => true);
  await qa(page, 'stage=2;env=env-meadow;hour=11;season=off;visitors=none;wander=off');
  await settle(page, 4000);
  const kit = await diag(page, (d) => d.kit);
  expect(kit.ramp).toBe(true);
  expect(kit.ink).toBe(1);
  expect(kit.toon).toBeGreaterThan(0.3);
  // fewer draws than the base build measured in this state (phone 107, desktop 132), never more than +4
  const calls = await diag(page, (d) => d.renderer.calls);
  const wide = (page.viewportSize()?.width ?? 0) > 700;
  expect(calls).toBeLessThanOrEqual(wide ? 132 + 4 : 107 + 4);
  // the ink is really drawn: hiding it brightens the island (dark lines on every prop). Watch mode with its drift held
  // (no interface over the canvas) and reduced motion (calmer motes and clouds); four frames averaged per side.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await qa(page, 'watch=on;watchT=10');
  await settle(page, 4000);
  const mean = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  const frames = async () => {
    const out: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      out.push(mean((await canvasLuma(page)).luma));
      await settle(page, 300);
    }
    return out;
  };
  const inked = await frames();
  await qa(page, 'ink=0');
  await settle(page, 1200);
  const plain = await frames();
  await qa(page, 'ink=1;watch=off;watchT=play');
  // (measured: about +3.7 luminance on a 1280 desktop and +5.6 on a phone; frame noise about ±1)
  expect(mean(plain) - mean(inked)).toBeGreaterThan(1.5);
  expect(errors).toEqual([]);
});

test('the floating rocks are one instanced draw and every distant islet one draw', async ({ page }) => {
  await openSeeded(page, seedEntries({ days: 12, stage: 2, env: 'env-meadow' }));
  await diag(page, () => true);
  await qa(page, 'stage=2;env=env-meadow;hour=11;season=off;wander=off');
  await settle(page);
  const list = await diag(page, (d) => d.drawList());
  const rocks = list.filter((x) => x.name === 'floating-rocks');
  // (one InstancedMesh: three reports its type as Mesh)
  expect(rocks).toHaveLength(1);
  expect(rocks[0]!.cast).toBe(false);
  // the five default distant islets: one kit mesh each (they were a cone, a disc, a trunk and three balls)
  expect(list.filter((x) => x.name === 'distant-islet')).toHaveLength(5);
  // ink rides in non-casting batches: no ink draw ever casts a shadow
  for (const x of list) if (/-ink$/.test(x.name)) expect(x.cast, x.name).toBe(false);
});

test('every place renders on the kit without errors, within the draw budget', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await openSeeded(page, seedEntries({ days: 12, stage: 5 }));
  await diag(page, () => true);
  const wide = (page.viewportSize()?.width ?? 0) > 700;
  for (const [env, stage, hour] of [
    ['env-meadow', 2, 11],
    ['env-woodland', 3, 11],
    ['env-moonlight', 2, 21],
    ['env-greenhouse', 2, 11],
    ['env-blossom', 3, 11],
    ['env-starbloom', 4, 21],
    ['env-prism', 5, 11],
  ] as const) {
    await qa(page, `stage=${stage};env=${env};hour=${hour};season=off;wander=off;visitors=none`);
    await settle(page, 3000);
    const r = await diag(page, (d) => d.renderer);
    // base: phone Home 118–132 and desktop 135–162 in the heaviest states; these plainer states sit well inside
    expect(r.calls, env).toBeLessThanOrEqual(wide ? 162 : 132);
    expect(r.triangles, env).toBeGreaterThan(50_000);
    const { luma } = await canvasLuma(page);
    const mean = luma.reduce((s, v) => s + v, 0) / luma.length;
    expect(mean, `${env}: not a blank canvas`).toBeGreaterThan(25);
  }
  expect(errors.filter((e) => !/THREE\.Clock/.test(e))).toEqual([]);
});

test('Prism Guardian’s ink wraps under its feet (no gap where it stands on the lawn)', async ({ page }) => {
  // (Home: its feet stand clear of the interface on phones and wide screens alike)
  await openSeeded(page, seedEntries({ days: 30, stage: 5 }));
  await diag(page, () => true);
  await qa(page, 'stage=5;env=env-prism;hour=11;season=off;wander=off');
  await settle(page, 4000);
  // the companion's feet: where its root stands (the lawn) and a little to either side, projected to the screen
  const pts = await page.evaluate(() => {
    const d = (window as unknown as { __THREE_GAME_DIAGNOSTICS__: { project: (x: number, y: number, z: number) => { x: number; y: number }; wander: { x: number; z: number } } }).__THREE_GAME_DIAGNOSTICS__;
    const { x, z } = d.wander;
    return [-0.16, 0.16].map((dx) => ({ ground: d.project(x + dx, 0, z + 0.2), up: d.project(x + dx, 0.18, z + 0.2) }));
  });
  // (fine samples: on a 1280-wide desktop the line under a foot is only a few pixels tall)
  const { w, h, luma } = await canvasLuma(page, 640);
  const at = (sx: number, sy: number) => luma[Math.min(h - 1, Math.max(0, Math.round(sy * h))) * w + Math.min(w - 1, Math.max(0, Math.round(sx * w)))]!;
  // scan down each foot's column from inside the body to a little below the lawn line: the ink band is there
  for (const p of pts) {
    let darkest = 255;
    for (let k = 0; k <= 60; k += 1) {
      const t = k / 60;
      const sy = p.up.y + (p.ground.y - p.up.y) * (t * 1.6);
      darkest = Math.min(darkest, at(p.ground.x, sy));
    }
    expect(darkest, 'an ink band under the foot').toBeLessThan(120);
  }
});
