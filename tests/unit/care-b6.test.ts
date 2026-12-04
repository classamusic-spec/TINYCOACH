/**
 * b6 care (the review: "care props are small on phones and tuck-in has no prop").
 * - The phone scale rule (world/careProps.ts `carePropScale`): props grow for a smaller Mallow on screen, at most 1.5×,
 *   never on a desktop; the can, the toy and the snack start at the scale measured as they start; the can and the toy
 *   stay above the form's full height (crown included) at that bigger size, on every form.
 * - The tuck-in quilt (world/tuckQuilt.ts): fitted to each form (under the face, clear of the body and the arms at rest
 *   by the form's ink and a gap), one inked geometry within its triangle budget, and its lifecycle: pulled up while
 *   wanted, taken away when not, a fade under reduced motion, at once on load, refitted when the form changes.
 * - Its moon (the owner: "clean up the blanket moon"): a crescent whose outline never crosses itself, lying on the
 *   cloth on every form (never under the shell as drawn, never far off it), inside its patch (or, on a short quilt, its
 *   padded band), facing out, its even ink drawn with the inks.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { CARE_PROP_MAX, CARE_REF_PET_PX, CareProps, buildWateringCan, carePropScale, snackScale } from '@/game/world/careProps';
import { QUILT_AHEAD, QUILT_FADE_IN, QUILT_FADE_OUT, QUILT_IN, QUILT_OUT, TuckQuilt, buildQuilt, fitQuilt, moonArcs, moonPlace } from '@/game/world/tuckQuilt';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
  })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

/** The director's stage scale per form (WorldDirector STAGE_SCALE). */
const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
const FORMS = [1, 2, 3, 4, 5];

function vfxStub() {
  const calls: { kind: string }[] = [];
  return { calls, vfx: { burst: (kind: string) => calls.push({ kind }) } as unknown as VfxSystem };
}

/** A phone-like camera: up and in front of the companion, looking down at its middle, turned a little. */
function phoneCamera(h: number): THREE.PerspectiveCamera {
  const cam = new THREE.PerspectiveCamera(30, 390 / 844, 0.1, 200);
  cam.position.set(-2.2, h * 0.5 + 4.2, 7.6);
  cam.lookAt(0, h * 0.5, 0);
  cam.updateMatrixWorld(true);
  return cam;
}

/** A pet rig asleep at rest (arms at their resting angle, the sleeping lean), its matrices current. */
function restingRig(stage: number): PetRig {
  const rig = new PetRig(stage);
  rig.setReducedMotion(true);
  rig.setBase('sleep');
  for (let i = 0; i < 4; i += 1) rig.update(1 / 60);
  rig.root.updateMatrixWorld(true);
  return rig;
}

describe('the phone scale rule', () => {
  it('is 1 at a desktop’s Mallow or bigger, and with no view', () => {
    expect(carePropScale(CARE_REF_PET_PX)).toBe(1);
    expect(carePropScale(231)).toBe(1);
    expect(carePropScale(480)).toBe(1);
    expect(carePropScale(0)).toBe(1);
    expect(carePropScale(Number.NaN)).toBe(1);
    expect(carePropScale(-20)).toBe(1);
    expect(carePropScale(Number.POSITIVE_INFINITY)).toBe(1);
  });

  it('grows the props for the phones’ smaller Mallow (measured on Home), at most 1.5×', () => {
    // 390×844 frames Mallow at 145 px, 390×664 at 127 px (the pet box's height)
    expect(carePropScale(145)).toBeGreaterThan(1.38);
    expect(carePropScale(145)).toBeLessThan(1.45);
    expect(carePropScale(127)).toBe(CARE_PROP_MAX);
    expect(carePropScale(40)).toBe(CARE_PROP_MAX);
    expect(CARE_PROP_MAX).toBe(1.5);
  });

  it('never shrinks as Mallow shrinks on screen', () => {
    let last = 0;
    for (let px = 600; px >= 20; px -= 7) {
      const k = carePropScale(px);
      expect(k).toBeGreaterThanOrEqual(last);
      last = k;
    }
  });

  it('grows the snack a little less (it is held by the mouth)', () => {
    expect(snackScale(1)).toBe(1);
    expect(snackScale(0.5)).toBe(1);
    expect(snackScale(1.5)).toBeCloseTo(1.4, 5);
    expect(snackScale(1.5)).toBeLessThan(1.5);
  });

  it('builds the watering can as one inked geometry, its rose at the spout’s end', () => {
    const { geometry, bodyCount, nozzle } = buildWateringCan();
    expect(geometry.groups.length).toBe(0);
    expect(geometry.getAttribute('position').count).toBeGreaterThan(bodyCount);
    expect(geometry.getAttribute('color')).toBeTruthy();
    geometry.computeBoundingBox();
    const b = geometry.boundingBox!;
    expect(b.max.x - b.min.x).toBeGreaterThan(0.5);
    expect(b.max.x - b.min.x).toBeLessThan(0.7);
    // the rose is the can's rightmost, upper part
    expect(nozzle.x).toBeGreaterThan(b.max.x - 0.06);
    expect(nozzle.y).toBeGreaterThan(0.1);
    geometry.dispose();
  });

  it.each(FORMS)('form %i: the props start at the view’s scale, and the can and the toy stay above the crown', (stage) => {
    const rig = restingRig(stage);
    const scale = STAGE_SCALE[stage]!;
    rig.root.scale.setScalar(scale);
    rig.root.updateMatrixWorld(true);
    const top = rig.height * scale;
    const { vfx } = vfxStub();
    for (const px of [231, 145, 127]) {
      const cam = phoneCamera(top);
      const care = new CareProps(cam);
      care.measure = () => px;
      const k = carePropScale(px);
      const box = new THREE.Box3();
      // the can: its whole moment, its lowest point never below the form's full height; on phones from the left of
      // the head, on wide screens (Mallow's speech bubble up and to the left) from the right, mirrored
      const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
      for (const canRight of [false, true]) {
        care.canRight = canRight;
        care.pour();
        expect(care.info().can.scale).toBeCloseTo(k, 3);
        expect(care.info().can.side).toBe(canRight ? 'right' : 'left');
        let lowest = Infinity;
        let sideMin = Infinity;
        let sideMax = -Infinity;
        for (let t = 0; t < 2.05; t += 1 / 30) {
          care.update(1 / 30, rig, scale, false, vfx);
          if (!care.info().can.visible) continue;
          care.group.updateMatrixWorld(true);
          const can = care.group.getObjectByName('care-watering-can')!;
          box.setFromObject(can, true);
          lowest = Math.min(lowest, box.min.y);
          const along = can.getWorldPosition(new THREE.Vector3()).dot(right);
          sideMin = Math.min(sideMin, along);
          sideMax = Math.max(sideMax, along);
        }
        expect(lowest, `can at ${px}px${canRight ? ', right' : ''}`).toBeGreaterThan(top);
        if (canRight) expect(sideMin).toBeGreaterThan(0.2);
        else expect(sideMax).toBeLessThan(-0.2);
        expect(care.info().can.visible).toBe(false);
      }
      // the toy: the keepy-uppy (before the throw away) stays above the full height too
      care.throwToy();
      expect(care.info().toy.scale).toBeCloseTo(k, 3);
      let ballLow = Infinity;
      for (let t = 0; t < 2.4 * 0.84; t += 1 / 30) {
        care.update(1 / 30, rig, scale, false, vfx);
        care.group.updateMatrixWorld(true);
        box.setFromObject(care.group.getObjectByName('care-toy-ball')!, true);
        ballLow = Math.min(ballLow, box.min.y);
      }
      expect(ballLow, `toy at ${px}px`).toBeGreaterThan(top - 0.01);
    }
    rig.dispose();
  });
});

describe('the props compile ahead', () => {
  it('compiles every prop’s program once, about a second after the world first draws (the quilt’s too)', () => {
    const care = new CareProps(new THREE.PerspectiveCamera());
    const quilt = new TuckQuilt();
    const calls: THREE.Object3D[] = [];
    const renderer = { compileAsync: (o: THREE.Object3D) => (calls.push(o), Promise.resolve()) } as unknown as THREE.WebGLRenderer;
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera();
    for (let f = 0; f < 60; f += 1) care.warm(renderer, scene, cam, [quilt.mesh.material as THREE.Material]);
    expect(calls.length).toBe(0);
    for (let f = 0; f < 200; f += 1) care.warm(renderer, scene, cam, [quilt.mesh.material as THREE.Material]);
    expect(calls.length).toBe(1);
    const meshes = calls[0]!.children as THREE.Mesh[];
    const mats = meshes.map((m) => m.material);
    // the toy, the can, the snack (transparent) and the quilt; the toy and the snack cast shadows, as the real ones do
    expect(mats).toContain(quilt.mesh.material);
    expect(meshes.length).toBe(4);
    expect(meshes.filter((m) => m.castShadow).length).toBe(2);
    expect(meshes.every((m) => !!m.geometry.getAttribute('color'))).toBe(true);
    // then the toy and the can are drawn once with no colour, depth or shadow (their buffers go up), then hidden
    const rig = restingRig(3);
    const toy = care.group.getObjectByName('care-toy-ball') as THREE.Mesh;
    const can = care.group.getObjectByName('care-watering-can') as THREE.Mesh;
    care.update(1 / 60, rig, 0.86, false);
    expect(can.visible).toBe(true);
    expect((can.material as THREE.Material).colorWrite).toBe(false);
    expect((toy.material as THREE.Material).depthWrite).toBe(false);
    expect(toy.castShadow).toBe(false);
    care.update(1 / 60, rig, 0.86, false);
    expect(can.visible).toBe(false);
    expect(care.info().toy.visible).toBe(false);
    expect((can.material as THREE.Material).colorWrite).toBe(true);
    expect((toy.material as THREE.Material).depthWrite).toBe(true);
    expect(toy.castShadow).toBe(true);
    rig.dispose();
    quilt.dispose();
  });
});

describe('the tuck-in quilt fits every form', () => {
  it.each([0, 1, 2, 3, 4, 5])('form %i: under the face, clear of the body and the arms at rest', (stage) => {
    const rig = restingRig(stage);
    const fit = fitQuilt(rig);
    // the cuff's top stays under the face's lowest point (the mouth's dip, the blush)
    expect(fit.top + fit.cuff * 1.1).toBeLessThanOrEqual(rig.faceBottom);
    expect(fit.top).toBeGreaterThan(0.15);
    // rows rise from the grass to the top; every row at least what it needs
    expect(fit.rows[0]!.y).toBeLessThan(0.02);
    expect(fit.rows[fit.rows.length - 1]!.y).toBeCloseTo(fit.top, 6);
    fit.rows.forEach((row, j) => expect(row.r).toBeGreaterThanOrEqual(fit.need[j]! - 1e-9));
    // checked against the rig itself (its real pose asleep): every vertex of the body and the arms under the quilt's
    // top is inside the quilt by the form's ink and some gap
    const bg = rig.bodyGroup;
    const inv = new THREE.Matrix4().copy(bg.matrixWorld).invert();
    const v = new THREE.Vector3();
    const radiusAt = (y: number) => {
      const rows = fit.rows;
      for (let j = 1; j < rows.length; j += 1) if (y <= rows[j]!.y) return rows[j - 1]!.r + ((rows[j]!.r - rows[j - 1]!.r) * (y - rows[j - 1]!.y)) / (rows[j]!.y - rows[j - 1]!.y);
      return rows[rows.length - 1]!.r;
    };
    let checked = 0;
    let worst = Infinity;
    for (const name of ['body', 'armL', 'armR']) {
      const m = bg.getObjectByName(name) as THREE.Mesh | undefined;
      if (!m) continue;
      const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld);
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(rel);
        if (v.y < fit.rows[0]!.y || v.y > fit.top) continue;
        worst = Math.min(worst, radiusAt(v.y) - Math.hypot(v.x, v.z));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(worst).toBeGreaterThan(fit.ink);
    rig.dispose();
  });

  it.each([1, 3, 5])('form %i: one inked geometry within its budget', (stage) => {
    const rig = restingRig(stage);
    const { geometry, bodyCount } = buildQuilt(fitQuilt(rig));
    const n = geometry.getAttribute('position').count;
    expect(geometry.groups.length).toBe(0);
    expect(bodyCount).toBeGreaterThan(0);
    expect(n).toBeGreaterThan(bodyCount);
    for (const name of ['position', 'normal', 'color']) {
      const a = geometry.getAttribute(name);
      expect(a, name).toBeTruthy();
      for (let i = 0; i < a.array.length; i += 1) expect(Number.isFinite(a.array[i] as number)).toBe(true);
    }
    // body + ink: about 2,360 triangles (the phone's heaviest Watch state had 3.3k to spare under 300k)
    expect(n / 3).toBeLessThan(2600);
    geometry.dispose();
    rig.dispose();
  });
});

describe('the quilt’s ink stays clean (the owner: tidy its jagged outline)', () => {
  it.each([1, 3, 5])('form %i: the cloth’s ink is the cloth pushed straight out by one width everywhere (no spikes where the hem flares)', (stage) => {
    const rig = restingRig(stage);
    const fit = fitQuilt(rig);
    const q = buildQuilt(fit);
    const pos = q.geometry.getAttribute('position');
    const key = (x: number, y: number, z: number) => `${Math.atan2(x, z).toFixed(5)}|${y.toFixed(5)}`;
    const cloth = new Map<string, number>();
    for (let v = 0; v < q.shellCount; v += 1) cloth.set(key(pos.getX(v), pos.getY(v), pos.getZ(v)), Math.hypot(pos.getX(v), pos.getZ(v)));
    const width = 0.02 * fit.size;
    let checked = 0;
    for (let v = q.bodyCount; v < q.bodyCount + q.shellCount; v += 1) {
      const r = Math.hypot(pos.getX(v), pos.getZ(v));
      const under = cloth.get(key(pos.getX(v), pos.getY(v), pos.getZ(v)));
      expect(under, `ink vertex ${v} has cloth at its angle and height`).toBeDefined();
      expect(r - under!).toBeCloseTo(width, 6);
      checked += 1;
    }
    expect(checked).toBe(q.shellCount);
    q.geometry.dispose();
    rig.dispose();
  });

  it.each([1, 3, 5])('form %i: the cuff’s eight petals are alike (each drawn the same, so its outline is an even scallop)', (stage) => {
    const rig = restingRig(stage);
    const fit = fitQuilt(rig);
    const q = buildQuilt(fit);
    const pos = q.geometry.getAttribute('position');
    // the roll's outermost ring (at the cuff's own height): its radius round the quilt
    const rim = new Map<number, number>();
    for (let v = q.cuff[0]; v < q.cuff[0] + q.cuff[1]; v += 1) {
      if (Math.abs(pos.getY(v) - fit.top) > 1e-6) continue;
      const a = Math.round((((Math.atan2(pos.getX(v), pos.getZ(v)) * 180) / Math.PI + 360) % 360) * 1000) / 1000;
      rim.set(a % 360, Math.max(rim.get(a % 360) ?? 0, Math.hypot(pos.getX(v), pos.getZ(v))));
    }
    const ring = [...rim.entries()].sort((x, y) => x[0] - y[0]).map(([, r]) => r);
    const peaks: number[] = [];
    const dips: number[] = [];
    ring.forEach((r, i) => {
      const before = ring[(i + ring.length - 1) % ring.length]!;
      const after = ring[(i + 1) % ring.length]!;
      if (r > before && r >= after) peaks.push(r);
      if (r < before && r <= after) dips.push(r);
    });
    expect(peaks).toHaveLength(8);
    expect(dips).toHaveLength(8);
    for (const r of peaks) expect(r).toBeCloseTo(peaks[0]!, 6);
    for (const r of dips) expect(r).toBeCloseTo(dips[0]!, 6);
    q.geometry.dispose();
    rig.dispose();
  });

  it.each([1, 2, 3, 4, 5])('form %i: the cloth tucks in under the cuff (the row under it never puffs out past the cuff’s ink line)', (stage) => {
    const rig = restingRig(stage);
    const fit = fitQuilt(rig);
    const q = buildQuilt(fit);
    const pos = q.geometry.getAttribute('position');
    const n = fit.rows.length - 1;
    const below = fit.rows[n - 1]!.y;
    // round the quilt, the row under the cuff against the quilt's top edge at the same angle
    const top = new Map<string, number>();
    const under = new Map<string, number>();
    for (let v = 0; v < q.shellCount; v += 1) {
      const a = Math.atan2(pos.getX(v), pos.getZ(v)).toFixed(4);
      const r = Math.hypot(pos.getX(v), pos.getZ(v));
      if (Math.abs(pos.getY(v) - fit.top) < 1e-6) top.set(a, r);
      if (Math.abs(pos.getY(v) - below) < 1e-6) under.set(a, r);
    }
    let worst = -Infinity;
    for (const [a, r] of under) worst = Math.max(worst, r - top.get(a)!);
    expect(under.size).toBeGreaterThan(30);
    // (it puffed out by 0.026 there before: in front of the cuff's lower ink, which then showed only at the seams)
    expect(worst / fit.size).toBeLessThan(0.015);
    q.geometry.dispose();
    rig.dispose();
  });
});

describe('the quilt’s moon', () => {
  it('is a crescent whose outline never crosses itself (the old one’s upper tip looped back on itself)', () => {
    const { outer, inner, hollow } = moonArcs();
    const T = outer.length - 1;
    // the tips are shared and lie on both circles; every outer point on the moon's circle, every inner one on the hollow's
    expect(inner[0]!.distanceTo(outer[0]!)).toBe(0);
    expect(inner[T]!.distanceTo(outer[T]!)).toBe(0);
    const k = inner[0]!.distanceTo(hollow);
    for (const p of outer) expect(p.length()).toBeCloseTo(1, 9);
    for (const p of inner) expect(p.distanceTo(hollow)).toBeCloseTo(k, 9);
    expect(k).toBeGreaterThan(0.5);
    expect(k).toBeLessThan(0.8);
    // the tips point up and to the right (the Tuck-in button's moon)
    expect(outer[0]!.y).toBeGreaterThan(0.9);
    expect(outer[T]!.x).toBeGreaterThan(0.9);
    // walked once round (the outer arc out, the hollow's back) it is a simple loop, counter-clockwise
    const loop = [...outer, ...inner.slice(1, T).reverse()];
    const cross = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const crosses = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, d: THREE.Vector2) =>
      cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
    const m = loop.length;
    let area = 0;
    for (let i = 0; i < m; i += 1) {
      const a = loop[i]!;
      const b = loop[(i + 1) % m]!;
      area += a.x * b.y - a.y * b.x;
      for (let j = i + 2; j < m; j += 1) {
        if ((j + 1) % m === i) continue;
        expect(crosses(a, b, loop[j]!, loop[(j + 1) % m]!), `edges ${i} and ${j}`).toBe(false);
      }
    }
    expect(area / 2).toBeGreaterThan(0.8);
  });

  it.each([1, 2, 3, 4, 5])('form %i: it and its ink lie on the cloth, inside their patch, facing out', (stage) => {
    const rig = restingRig(stage);
    const fit = fitQuilt(rig);
    const place = moonPlace(fit);
    const q = buildQuilt(fit);
    const pos = q.geometry.getAttribute('position');
    const nor = q.geometry.getAttribute('normal');
    // the moon draws with the body, its ink with the inks (so the ink goes while the quilt is half clear)
    expect(q.moon[0] + q.moon[1]).toBeLessThanOrEqual(q.bodyCount);
    expect(q.moonInk[0]).toBeGreaterThanOrEqual(q.bodyCount);
    expect(q.moon[1]).toBeGreaterThan(100);
    expect(q.moonInk[1]).toBeGreaterThan(100);
    // big enough to read on every form (the Sprout's short quilt pads a band for it instead of shrinking it)
    expect(place.r / fit.size).toBeGreaterThanOrEqual(0.05);
    if (stage === 1) expect(place.pad).not.toBeNull();
    // the shell as drawn, near the front: how far out it is along a level ray from the axis through a point
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const front: THREE.Triangle[] = [];
    for (let v = 0; v < q.shellCount; v += 3) {
      a.fromBufferAttribute(pos, v);
      b.fromBufferAttribute(pos, v + 1);
      c.fromBufferAttribute(pos, v + 2);
      if (Math.max(a.z, b.z, c.z) > 0.1 && Math.min(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) < 0.3) front.push(new THREE.Triangle(a.clone(), b.clone(), c.clone()));
    }
    const ray = new THREE.Ray();
    const hit = new THREE.Vector3();
    const shellAt = (p: THREE.Vector3) => {
      ray.origin.set(0, p.y, 0);
      ray.direction.set(p.x, 0, p.z).normalize();
      for (const t of front) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) return Math.hypot(hit.x, hit.z);
      return NaN;
    };
    const y0 = fit.rows[0]!.y;
    const patch = (fit.top - y0) / 3;
    const lo = place.pad ? place.pad.lo : y0 + patch;
    const hi = place.pad ? place.pad.hi : y0 + patch * 2;
    const p = new THREE.Vector3();
    const n = new THREE.Vector3();
    const check = (first: number, count: number) => {
      let low = Infinity;
      let high = -Infinity;
      for (let v = first; v < first + count; v += 3) {
        a.fromBufferAttribute(pos, v);
        b.fromBufferAttribute(pos, v + 1);
        c.fromBufferAttribute(pos, v + 2);
        // the corners, the middle and the edges' midpoints of every triangle
        for (const [wa, wb, wc] of [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]] as const) {
          p.set(0, 0, 0).addScaledVector(a, wa).addScaledVector(b, wb).addScaledVector(c, wc);
          const shell = shellAt(p);
          expect(Number.isNaN(shell)).toBe(false);
          const gap = (Math.hypot(p.x, p.z) - shell) / fit.size;
          low = Math.min(low, gap);
          high = Math.max(high, gap);
        }
        // wound to face out (the material draws front faces only)
        a.fromBufferAttribute(pos, v);
        n.crossVectors(b.sub(a), c.sub(a));
        p.set(0, 0, 0).add(a).addScaledVector(b, 1 / 3).addScaledVector(c, 1 / 3);
        if (n.length() > 1e-12) expect(n.x * p.x + n.z * p.z).toBeGreaterThan(0);
        for (let k = 0; k < 3; k += 1) {
          a.fromBufferAttribute(pos, v + k);
          // inside the front patch (or its padded band), clear of the next patches round
          expect(a.y).toBeGreaterThan(lo);
          expect(a.y).toBeLessThan(hi);
          expect(Math.abs(Math.atan2(a.x, a.z))).toBeLessThan(Math.PI / 8 - 0.02);
          // lit as facing out (the cloth's flare and puff and the moon's padded middle tilt it, never past sideways)
          n.fromBufferAttribute(nor, v + k);
          expect(n.x * a.x + n.z * a.z).toBeGreaterThan(0.2 * Math.hypot(a.x, a.z));
        }
      }
      return { low, high };
    };
    const moon = check(q.moon[0], q.moon[1]);
    const ink = check(q.moonInk[0], q.moonInk[1]);
    // never under the cloth as drawn (no shell poking through), never far off it (no card floating over the puff), and
    // the moon stands a little further out than its ink (the ink tucked under its edge stays hidden)
    expect(ink.low).toBeGreaterThan(0.001);
    expect(moon.low).toBeGreaterThan(ink.low + 0.001);
    expect(ink.high).toBeLessThan(0.015);
    expect(moon.high).toBeLessThan(0.02);
    q.geometry.dispose();
    rig.dispose();
  });
});

describe('the tuck-in quilt’s lifecycle', () => {
  const step = (q: TuckQuilt, rig: PetRig, seconds: number, o: Parameters<TuckQuilt['update']>[2]) => {
    for (let t = 0; t < seconds - 1e-9; t += 1 / 60) q.update(1 / 60, rig, o);
  };

  it('is pulled up while wanted, rests on the body, then slumps away with a puff of petals', () => {
    const rig = restingRig(3);
    const q = new TuckQuilt();
    const { calls, vfx } = vfxStub();
    expect(q.info().state).toBe('off');
    q.update(1 / 60, rig, { want: false, reduced: false, vfx });
    expect(q.mesh.visible).toBe(false);
    expect(q.mesh.parent).toBeNull();
    // in: a child of the body (it breathes and leans with it), rising from the grass
    step(q, rig, QUILT_IN * 0.3, { want: true, reduced: false, vfx });
    expect(q.info().state).toBe('in');
    expect(q.mesh.parent).toBe(rig.bodyGroup);
    expect(q.mesh.visible).toBe(true);
    expect(q.mesh.scale.y).toBeGreaterThan(0.04);
    expect(q.mesh.scale.y).toBeLessThan(1.1);
    step(q, rig, QUILT_IN, { want: true, reduced: false, vfx });
    expect(q.info().state).toBe('on');
    expect(q.mesh.scale.y).toBe(1);
    expect(q.mesh.scale.x).toBe(1);
    expect(q.info().opacity).toBe(1);
    expect(q.mesh.geometry.drawRange.count).toBe(Infinity);
    expect(q.info().stage).toBe(3);
    // out (woken): it slumps, petals puff once, and it is gone before the wake clip's stretch (0.5 s in)
    step(q, rig, 0.1, { want: false, reduced: false, vfx });
    expect(q.info().state).toBe('out');
    expect(q.mesh.scale.y).toBeLessThan(1);
    expect(calls.filter((c) => c.kind === 'petal').length).toBe(1);
    step(q, rig, QUILT_OUT, { want: false, reduced: false, vfx });
    expect(QUILT_OUT).toBeLessThan(0.5);
    expect(q.info().state).toBe('off');
    expect(q.mesh.visible).toBe(false);
    expect(q.mesh.parent).toBeNull();
    expect(calls.filter((c) => c.kind === 'petal').length).toBe(1);
    q.dispose();
    rig.dispose();
  });

  it('reduced motion: fades in and out where it rests, without moving or petals', () => {
    const rig = restingRig(2);
    const q = new TuckQuilt();
    const { calls, vfx } = vfxStub();
    step(q, rig, QUILT_FADE_IN * 0.5, { want: true, reduced: true, calm: true, vfx });
    expect(q.info().fades).toBe(true);
    expect(q.mesh.scale.y).toBe(1);
    expect(q.info().opacity).toBeGreaterThan(0.3);
    expect(q.info().opacity).toBeLessThan(0.7);
    // half clear: no ink (the hull would show through)
    expect(q.mesh.geometry.drawRange.count).toBeLessThan(q.mesh.geometry.getAttribute('position').count);
    step(q, rig, QUILT_FADE_IN, { want: true, reduced: true, calm: true, vfx });
    expect(q.info().state).toBe('on');
    expect(q.info().opacity).toBe(1);
    step(q, rig, QUILT_FADE_OUT * 0.5, { want: false, reduced: true, calm: true, vfx });
    expect(q.info().state).toBe('out');
    expect(q.mesh.scale.y).toBe(1);
    expect(q.info().opacity).toBeLessThan(0.7);
    step(q, rig, QUILT_FADE_OUT, { want: false, reduced: true, calm: true, vfx });
    expect(q.info().state).toBe('off');
    expect(calls.length).toBe(0);
    q.dispose();
    rig.dispose();
  });

  it('woken mid-way it turns back from where it is (no jump), and on load it is simply there', () => {
    const rig = restingRig(4);
    const q = new TuckQuilt();
    step(q, rig, QUILT_IN * 0.5, { want: true, reduced: false });
    const k = q.info().k;
    q.update(1 / 60, rig, { want: false, reduced: false });
    expect(q.info().state).toBe('out');
    expect(Math.abs(q.info().k - k)).toBeLessThan(0.1);
    step(q, rig, QUILT_OUT, { want: false, reduced: false });
    expect(q.info().state).toBe('off');
    // the scene loads with the companion already asleep: no rising
    q.update(1 / 60, rig, { want: true, reduced: false, snap: true });
    expect(q.info().state).toBe('on');
    expect(q.mesh.scale.y).toBe(1);
    q.dispose();
    rig.dispose();
  });

  it('is made ahead for a new form at a calm moment, never shown until wanted', () => {
    const rig = restingRig(3);
    const q = new TuckQuilt();
    // busy (a cinematic): nothing is made
    step(q, rig, QUILT_AHEAD + 0.5, { want: false, reduced: false, idle: false });
    expect(q.fitted(rig)).toBe(false);
    // calm for 1.5 s: made, still hidden and off the body
    step(q, rig, QUILT_AHEAD + 0.1, { want: false, reduced: false, idle: true });
    expect(q.fitted(rig)).toBe(true);
    expect(q.info().state).toBe('off');
    expect(q.mesh.visible).toBe(false);
    expect(q.mesh.parent).toBeNull();
    expect(q.info().tris).toBeGreaterThan(500);
    // made ahead, it is drawn once with no colour and no depth (its buffers go up), then hidden again
    const q2 = new TuckQuilt();
    let warmFrames = 0;
    for (let t = 0; t < QUILT_AHEAD + 0.2; t += 1 / 60) {
      q2.update(1 / 60, rig, { want: false, reduced: false, idle: true });
      const mat = q2.mesh.material as THREE.MeshStandardMaterial;
      if (q2.mesh.visible) {
        warmFrames += 1;
        expect(mat.colorWrite).toBe(false);
        expect(mat.depthWrite).toBe(false);
      } else {
        expect(mat.colorWrite).toBe(true);
      }
    }
    expect(warmFrames).toBe(1);
    q2.dispose();
    // a new form: made again after its own calm moment
    rig.build(5);
    step(q, rig, 0.5, { want: false, reduced: false, idle: true });
    expect(q.fitted(rig)).toBe(false);
    step(q, rig, QUILT_AHEAD, { want: false, reduced: false, idle: true });
    expect(q.fitted(rig)).toBe(true);
    expect(q.info().stage).toBe(5);
    q.dispose();
    rig.dispose();
  });

  it('refits when the form changes while it rests, and goes back on the rebuilt body', () => {
    const rig = restingRig(2);
    const q = new TuckQuilt();
    step(q, rig, QUILT_IN + 0.1, { want: true, reduced: false });
    const before = q.info();
    expect(before.stage).toBe(2);
    rig.build(5);
    rig.setBase('sleep');
    rig.update(1 / 60);
    rig.root.updateMatrixWorld(true);
    // the rebuild cleared the body group; the quilt refits to the new form and returns to it
    expect(q.mesh.parent).toBeNull();
    q.update(1 / 60, rig, { want: true, reduced: false });
    expect(q.info().stage).toBe(5);
    expect(q.info().top).not.toBe(before.top);
    expect(q.mesh.parent).toBe(rig.bodyGroup);
    expect(q.info().state).toBe('on');
    q.dispose();
    rig.dispose();
  });
});
