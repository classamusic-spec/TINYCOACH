/**
 * b6 care (the review: "care props are small on phones and tuck-in has no prop").
 * - The phone scale rule (world/careProps.ts `carePropScale`): props grow for a smaller Mallow on screen, at most 1.5×,
 *   never on a desktop; the can, the toy and the snack start at the scale measured as they start; the can and the toy
 *   stay above the form's full height (crown included) at that bigger size, on every form.
 * - The tuck-in quilt (world/tuckQuilt.ts): fitted to each form (under the face, clear of the body and the arms at rest
 *   by the form's ink and a gap), one inked geometry within its triangle budget, and its lifecycle: pulled up while
 *   wanted, taken away when not, a fade under reduced motion, at once on load, refitted when the form changes.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { CARE_PROP_MAX, CARE_REF_PET_PX, CareProps, buildWateringCan, carePropScale, snackScale } from '@/game/world/careProps';
import { QUILT_AHEAD, QUILT_FADE_IN, QUILT_FADE_OUT, QUILT_IN, QUILT_OUT, TuckQuilt, buildQuilt, fitQuilt } from '@/game/world/tuckQuilt';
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
    // body + ink: about 2,200 triangles (the phone's heaviest Watch state had 3.3k to spare under 300k)
    expect(n / 3).toBeLessThan(2600);
    geometry.dispose();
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
