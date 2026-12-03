/**
 * b4 light, round 3, through the real app on both projects (the mobile one is the short phone, 390×664):
 * - Honey bloom by day: far billows rise behind the island, so little of the frame is the dome's plain haze, and the
 *   season shows in its sky;
 * - the Starlight grove: every hour has its own haze and light, every season its own dressing (one mesh);
 * - Prism isle: the floating diamond never sits behind the companion's crown from the Home camera, for every form.
 * Measured like the round's reviewer: the three.js scene is captured as the app creates it, and rays are cast through a
 * grid of screen points (points where the interface paints over the canvas don't count).
 */
import { expect, test, type Page } from '@playwright/test';
import { calmSave, NOW, TZ } from './calmSeed';
import { openSeeded } from './momentsSeed';

test.use({ timezoneId: TZ });

type QaWindow = {
  __THREE_GAME_TEST_HOOKS__?: { setState: (spec: string) => void };
  __THREE_GAME_DIAGNOSTICS__?: {
    grade: { sky: { below: string; horizon: string; cloudShade: string } };
    petBox: () => { left: number; right: number; top: number; bottom: number };
  };
  __probe?: { scenes: unknown[] };
};

/** Capture three.js scenes as they are created (three's devtools hook), before the app loads. */
async function captureScenes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __probe?: { scenes: unknown[] }; __THREE_DEVTOOLS__?: EventTarget };
    if (w.__probe) return;
    w.__probe = { scenes: [] };
    const et = new EventTarget();
    et.addEventListener('observe', (e) => {
      const o = (e as CustomEvent).detail as { isScene?: boolean };
      if (o?.isScene) w.__probe!.scenes.push(o);
    });
    w.__THREE_DEVTOOLS__ = et;
  });
}

async function open(page: Page, stage: number, spec: string) {
  await captureScenes(page);
  await openSeeded(page, NOW, calmSave({ stage }));
  await page.waitForFunction(() => !!(window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__, null, { timeout: 30_000 });
  await page.waitForTimeout(2500);
  // close whatever the save opens on load (a card turns the camera to frame it)
  for (let i = 0; i < 4; i += 1) {
    const d = page.getByRole('dialog').or(page.getByRole('alertdialog'));
    if ((await d.count()) === 0) break;
    const b = d.first().getByRole('button', { name: /^(Close|Done|Got it|Not now|Later|Thanks|Okay|OK|Lovely!?|Thank you.*|Keep my plan|Wonderful!?)$/ });
    if ((await b.count()) === 0) await page.keyboard.press('Escape');
    else await b.first().click();
    await page.waitForTimeout(600);
  }
  await qa(page, spec);
  await page.waitForTimeout(3500);
}
const qa = (page: Page, spec: string) => page.evaluate((s) => (window as unknown as QaWindow).__THREE_GAME_TEST_HOOKS__!.setState(s), spec);
const grade = (page: Page) => page.evaluate(() => (window as unknown as QaWindow).__THREE_GAME_DIAGNOSTICS__!.grade);

/**
 * The share of the frame where a ray meets nothing but the sky dome (the plain sky), on a 24×52 grid; a point where the
 * interface paints over the canvas counts as interface, not sky. Also the share where the ray meets a named mesh.
 */
function frameShares(page: Page, named = '') {
  return page.evaluate((name) => {
    type O = { isMesh?: boolean; name: string; parent: O | null; visible: boolean; material?: unknown; geometry?: { boundingSphere: { radius: number } | null; computeBoundingSphere: () => void }; scale: { x: number; y: number; z: number } };
    const w = window as unknown as { __probe: { scenes: { __r3f?: { root: { getState: () => { camera: unknown; raycaster: { constructor: new () => { setFromCamera: (v: { x: number; y: number }, c: unknown) => void; intersectObjects: (o: O[], r: boolean) => { object: O }[] } }; gl: { domElement: HTMLCanvasElement } } } }; updateMatrixWorld: (f: boolean) => void; traverseVisible: (f: (o: O) => void) => void }[] } };
    const scene = w.__probe.scenes.find((s) => s.__r3f?.root)!;
    const st = scene.__r3f!.root.getState();
    const rc = new st.raycaster.constructor();
    const canvas = st.gl.domElement;
    const cr = canvas.getBoundingClientRect();
    scene.updateMatrixWorld(true);
    const meshes: O[] = [];
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry) return;
      const m = o.material as { visible?: boolean; transparent?: boolean; opacity?: number } | undefined;
      if (!m || m.visible === false || /-hit$/.test(o.name)) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      if ((o.geometry.boundingSphere?.radius ?? 0) * Math.max(o.scale.x, o.scale.y, o.scale.z) >= 50) return; // the dome
      if (m.transparent && (m.opacity ?? 1) < 0.05) return;
      meshes.push(o);
    });
    const paints = (el: Element) => {
      if (el === document.documentElement || el === document.body) return false;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || Number(cs.opacity) < 0.15) return false;
      const m = /rgba?\(([^)]+)\)/.exec(cs.backgroundColor);
      const alpha = m ? (m[1]!.split(',').length === 4 ? Number(m[1]!.split(',')[3]) : 1) : 0;
      if (alpha > 0.35 || (cs.backgroundImage && cs.backgroundImage !== 'none')) return true;
      if (/^(IMG|SVG|svg|BUTTON|INPUT)$/.test(el.tagName)) return true;
      return [...el.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim());
    };
    let sky = 0, named = 0, ui = 0;
    const nx = 24, ny = 52;
    for (let j = 0; j < ny; j += 1) {
      for (let i = 0; i < nx; i += 1) {
        const x = ((i + 0.5) * innerWidth) / nx, y = ((j + 0.5) * innerHeight) / ny;
        let covered = false;
        for (const el of document.elementsFromPoint(x, y)) {
          if (el === canvas) break;
          if (paints(el)) { covered = true; break; }
        }
        if (covered) { ui += 1; continue; }
        rc.setFromCamera({ x: ((x - cr.left) / cr.width) * 2 - 1, y: -(((y - cr.top) / cr.height) * 2 - 1) }, st.camera);
        const hit = rc.intersectObjects(meshes, false)[0];
        if (!hit) sky += 1;
        else if (name && hit.object.name === name) named += 1;
      }
    }
    const n = nx * ny;
    return { sky: sky / n, named: named / n, ui: ui / n };
  }, named);
}

/** A mesh in the captured scene, by name: whether it shows (it and every parent visible), and its triangles. */
function meshInfo(page: Page, name: string) {
  return page.evaluate((nm) => {
    type O = { name: string; visible: boolean; parent: O | null; geometry?: { index: { count: number } | null; getAttribute: (a: string) => { count: number } | undefined } };
    const w = window as unknown as { __probe: { scenes: { __r3f?: unknown; traverse: (f: (o: O) => void) => void }[] } };
    const scene = w.__probe.scenes.find((s) => s.__r3f)!;
    let out: { visible: boolean; tris: number } | null = null;
    scene.traverse((o) => {
      if (o.name !== nm || !o.geometry) return;
      let shown = true;
      for (let p: O | null = o; p; p = p.parent) if (!p.visible) shown = false;
      const n = o.geometry.index ? o.geometry.index.count : (o.geometry.getAttribute('position')?.count ?? 0);
      out = { visible: shown, tris: n / 3 };
    });
    return out as { visible: boolean; tris: number } | null;
  }, name);
}

/** sRGB hex → CIE76 ΔE (enough to tell two looks apart). */
function dE(a: string, b: string): number {
  const lab = (hex: string) => {
    const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92));
    const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    const [r, g, bl] = v as [number, number, number];
    const x = f((r * 0.4124 + g * 0.3576 + bl * 0.1805) / 0.95047), y = f(r * 0.2126 + g * 0.7152 + bl * 0.0722), z = f((r * 0.0193 + g * 0.1192 + bl * 0.9505) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  };
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b);
  return Math.hypot(l1! - l2!, a1! - a2!, b1! - b2!);
}

test('Honey bloom by day: far billows fill the view of the haze, and the season shows in its sky', async ({ page }, info) => {
  test.slow();
  await open(page, 3, 'stage=3;env=env-blossom;season=summer;hour=12;wander=off');
  const billows = await meshInfo(page, 'honey-billows');
  expect(billows?.visible).toBe(true);
  expect(billows!.tris).toBeLessThanOrEqual(1200);
  const summer = await frameShares(page, 'honey-billows');
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-light-r3-honey-summer.png` });
  // phones: the billows are in view, and at most 15% of the frame is plain sky (it was 21–24%); desktop sees the
  // horizon (its painted rows) and keeps more sky
  if (info.project.name === 'mobile') {
    expect(summer.named).toBeGreaterThan(0.03);
    expect(summer.sky).toBeLessThanOrEqual(0.15);
  } else {
    expect(summer.sky).toBeLessThan(0.45);
  }
  const looks: Record<string, string> = { summer: (await grade(page)).sky.below };
  for (const season of ['spring', 'autumn', 'winter']) {
    await qa(page, `stage=3;env=env-blossom;season=${season};hour=12;wander=off`);
    await page.waitForTimeout(2500);
    looks[season] = (await grade(page)).sky.below;
    if (info.project.name === 'mobile') expect((await frameShares(page)).sky, season).toBeLessThanOrEqual(0.15);
  }
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-light-r3-honey-winter.png` });
  const names = Object.keys(looks);
  for (let i = 0; i < names.length; i += 1) for (let j = i + 1; j < names.length; j += 1) expect(dE(looks[names[i]!]!, looks[names[j]!]!), `${names[i]}/${names[j]}`).toBeGreaterThan(4);
});

test('the Starlight grove: every hour its own haze, every season its own dressing', async ({ page }, info) => {
  test.slow();
  await open(page, 4, 'stage=4;env=env-starbloom;season=spring;hour=8;wander=off');
  const below: string[] = [];
  for (const hour of [8, 12, 18, 22]) {
    await qa(page, `stage=4;env=env-starbloom;season=spring;hour=${hour};wander=off`);
    await page.waitForTimeout(2500);
    below.push((await grade(page)).sky.below);
  }
  for (let i = 0; i < 4; i += 1) for (let j = i + 1; j < 4; j += 1) expect(dE(below[i]!, below[j]!), `${[8, 12, 18, 22][i]}/${[8, 12, 18, 22][j]}`).toBeGreaterThan(12);
  const tris: Record<string, number> = {};
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    await qa(page, `stage=4;env=env-starbloom;season=${season};hour=22;wander=off`);
    await page.waitForTimeout(2500);
    const m = await meshInfo(page, 'grove-season');
    expect(m?.visible, season).toBe(true);
    tris[season] = m!.tris;
    expect(m!.tris, season).toBeGreaterThan(200);
    expect(m!.tris, season).toBeLessThanOrEqual(2500);
    await page.screenshot({ path: `artifacts/e2e/${info.project.name}-light-r3-grove-${season}.png` });
  }
  // each season dresses the grove differently
  expect(new Set(Object.values(tris)).size).toBe(4);
  // other places have no grove dressing showing
  await qa(page, 'stage=4;env=env-meadow;season=spring;hour=12;wander=off');
  await page.waitForTimeout(1500);
  expect((await meshInfo(page, 'grove-season'))?.visible ?? false).toBe(false);
});

test('Prism isle: the floating diamond never sits behind the crown, for every form', async ({ page }, info) => {
  test.slow();
  await open(page, 5, 'stage=5;env=env-prism;season=summer;hour=12;wander=off');
  for (const stage of [0, 1, 2, 3, 4, 5]) {
    await qa(page, `stage=${stage};env=env-prism;season=summer;hour=12;wander=off`);
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      type O = { isMesh?: boolean; name: string; parent: O | null; visible: boolean; matrixWorld: unknown; geometry?: { type: string; getAttribute: (a: string) => { count: number; getX: (i: number) => number; getY: (i: number) => number; getZ: (i: number) => number } } };
      const w = window as unknown as QaWindow & { __probe: { scenes: { __r3f?: { root: { getState: () => { camera: { position: { constructor: new (x?: number, y?: number, z?: number) => { applyMatrix4: (m: unknown) => { project: (c: unknown) => { x: number; y: number } } } } } } } }; updateMatrixWorld: (f: boolean) => void; traverse: (f: (o: O) => void) => void }[] } };
      const scene = w.__probe.scenes.find((s) => s.__r3f?.root)!;
      const cam = scene.__r3f!.root.getState().camera;
      scene.updateMatrixWorld(true);
      const V = cam.position.constructor;
      let box: { l: number; r: number; t: number; b: number } | null = null;
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible || o.geometry?.type !== 'OctahedronGeometry') return;
        let inPrism = false;
        for (let p: O | null = o; p; p = p.parent) if (p.name === 'realm-prism') inPrism = true;
        if (!inPrism) return;
        const pos = o.geometry.getAttribute('position');
        const b = { l: 9, r: -9, t: 9, b: -9 };
        for (let i = 0; i < pos.count; i += 1) {
          const v = new V(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(o.matrixWorld).project(cam);
          const sx = (v.x + 1) / 2, sy = (1 - v.y) / 2;
          b.l = Math.min(b.l, sx); b.r = Math.max(b.r, sx); b.t = Math.min(b.t, sy); b.b = Math.max(b.b, sy);
        }
        box = b;
      });
      const pb = w.__THREE_GAME_DIAGNOSTICS__!.petBox();
      const h = pb.bottom - pb.top, wd = pb.right - pb.left;
      // the crown: the top 45% of the companion's box, a little wider
      const crown = { l: pb.left - wd * 0.05, r: pb.right + wd * 0.05, t: pb.top - h * 0.02, b: pb.top + h * 0.45 };
      return { box, crown };
    });
    expect(r.box, `form ${stage}`).toBeTruthy();
    const d = r.box!;
    const apart = d.r < r.crown.l || d.l > r.crown.r || d.b < r.crown.t || d.t > r.crown.b;
    expect(apart, `form ${stage}: diamond ${JSON.stringify(d)} crown ${JSON.stringify(r.crown)}`).toBe(true);
  }
  await page.screenshot({ path: `artifacts/e2e/${info.project.name}-light-r3-prism.png` });
});
