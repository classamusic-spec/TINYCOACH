/**
 * b7 fix-layout (the audit's layout findings), the parts a unit test can hold:
 * - "Do it together"'s props grow on phones by the care props' rule (world/careProps.ts `carePropScale`: Mallow's
 *   height on screen against a desktop's, at most 1.5×), as the care props do — it was 60 % of it — and a play that
 *   began under a much bigger Mallow (the opening shot) settles to the view's scale while its props are out. On every
 *   form, at a desktop's size, 1.39× and 1.5×, no prop of any clip covers an eye or the top of the head on a phone's
 *   view; a held cup or berry grows from its top down (no higher than on a desktop) and rests in front of the chest
 *   between sips (it sank into it).
 * - The morning reveal asked for with "Show me what changed" waits while the open Today sheet covers the island on a
 *   phone (moments/islandCovered.ts); Home resting it, or a wide screen, doesn't count.
 * - The tiny-step moment's glance on a wide screen judges the HUD as tall as it is (a pill under its card), and while
 *   doing it together it keeps Mallow whole in the frame and out from under the HUD, there and back (stepMoment.ts
 *   `petCap`): the audit saw it half off-screen with the pill over its ear.
 * (The rest is layout: the e2e spec layout-b7 measures it.)
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { MIMIC, type MimicVariant, type MimicWant } from '@/game/rules/together';
import { CARE_PROP_MAX, carePropScale } from '@/game/world/careProps';
import { MIMIC_PROPS, MimicKit } from '@/game/world/mimicProps';
import { isMimicClip } from '@/game/pet/mimicClips';
import { islandCovered, WIDE_HOME } from '@/features/home/moments/islandCovered';
import { gaitFor } from '@/game/pet/gait';
import { groundHeight } from '@/game/world/island';
import { PlantLayer, PLANT_SPOTS } from '@/game/world/rooted';
import { useStage } from '@/game/scene/stageStore';
import { HUD_WIDE, hudRect, StepMoment } from '@/game/scene/stepMoment';
import type { WorldDirector } from '@/game/scene/WorldDirector';

const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  // (a 2D context that draws nothing: the rig's textures and the plants' name tags)
  const gradient = { addColorStop: () => undefined };
  HTMLCanvasElement.prototype.getContext = (() =>
    new Proxy({} as Record<string | symbol, unknown>, {
      get: (o, k) => (k in o ? o[k] : k === 'measureText' ? () => ({ width: 10 }) : k === 'createRadialGradient' || k === 'createLinearGradient' ? () => gradient : () => undefined),
    })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

/** The director's stage scale per form (WorldDirector STAGE_SCALE). */
const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
const DT = 1 / 30;
const ground = () => 0;
const VARIANTS = [...new Set(Object.values(MIMIC).map((m) => m.variant))] as MimicVariant[];
const WITH_PROPS = VARIANTS.filter((v) => MIMIC_PROPS[v].length > 0);
const wantFor = (variant: MimicVariant): MimicWant => {
  const m = Object.values(MIMIC).find((x) => x.variant === variant)!;
  return { ...m, still: false, amp: 1, pace: 1 };
};

function rigAt(stage: number): PetRig {
  const rig = new PetRig(stage);
  rig.root.scale.setScalar(STAGE_SCALE[stage]!);
  rig.update(DT);
  return rig;
}

function run(kit: MimicKit, rig: PetRig, want: MimicWant | null, seconds: number, each?: () => void) {
  for (let t = 0; t < seconds; t += DT) {
    kit.drive(DT, rig, want, true);
    rig.update(DT);
    kit.update(DT, rig, { idle: true, ground });
    each?.();
  }
}

describe('the mimic props grow on phones by the care props’ rule', () => {
  it('as the care props do: about 1.39× at 390×844, 1.5× (the most) at 390×664, none on a desktop or with no view', () => {
    for (const [px, k] of [
      [145, carePropScale(145)],
      [127, CARE_PROP_MAX],
      [231, 1],
      [0, 1],
    ] as const) {
      const kit = new MimicKit();
      if (px > 0) kit.measure = () => px;
      const rig = rigAt(3);
      run(kit, rig, wantFor('cup'), 1);
      expect(kit.info().scale, `${px} px`).toBeCloseTo(k, 3);
    }
    expect(carePropScale(145)).toBeGreaterThan(1.38);
  });

  it('a play that began under a much bigger Mallow (the opening shot) settles to the phone’s scale while its props are out', () => {
    const kit = new MimicKit();
    let px = 400;
    kit.measure = () => px;
    const rig = rigAt(3);
    kit.hold = 0.3; // (QA's held play: no new play to measure at)
    run(kit, rig, wantFor('broom'), 1);
    expect(kit.info().props.map((p) => p.id)).toEqual(['broom']);
    expect(kit.info().scale).toBe(1);
    px = 145;
    run(kit, rig, wantFor('broom'), 0.3);
    // (gently: no jump in one frame)
    expect(kit.info().scale).toBeLessThan(1.2);
    run(kit, rig, wantFor('broom'), 2.2);
    expect(kit.info().scale).toBeCloseTo(carePropScale(145), 2);
    expect(kit.info().plays).toBe(1);
  });

  /** A phone-like view of Mallow (the care tests' phone camera: from the front, a little left, looking down). */
  function phoneCamera(h: number): THREE.PerspectiveCamera {
    const cam = new THREE.PerspectiveCamera(30, 390 / 844, 0.1, 200);
    cam.position.set(-2.2, h * 0.5 + 4.2, 7.6);
    cam.lookAt(0, h * 0.5, 0);
    cam.updateMatrixWorld(true);
    return cam;
  }

  /**
   * One clip on a fresh form at a view's size: how close any prop point in front of the face comes to an eye or the top
   * of the head on the phone's view (in eye radii: under 1 covers it), how high a held cup or berry reaches, and how far
   * a held one sits in front of the skin between sips (its centre, local units).
   */
  function look(stage: number, variant: MimicVariant, px: number) {
    const rig = rigAt(stage);
    const s = STAGE_SCALE[stage]!;
    const cam = phoneCamera(rig.height * s);
    const kit = new MimicKit();
    kit.measure = () => px;
    const v = new THREE.Vector3();
    const side = new THREE.Vector3();
    let near = Infinity;
    let top = -Infinity;
    let front = Infinity;
    run(kit, rig, wantFor(variant), 9, () => {
      // (not the frame they are drawn once unseen, all at Mallow's feet, so their buffers upload early)
      if (!kit.material.colorWrite) return;
      kit.group.updateMatrixWorld(true);
      rig.root.updateMatrixWorld(true);
      // the eyes (the face's first two anchors: PetRig places them first) and the top of the head, on screen
      const marks = [...(rig.faceGroup.children as THREE.Object3D[]).slice(0, 2).map((a) => a.getWorldPosition(new THREE.Vector3())), rig.root.localToWorld(rig.headTop.clone())].map((w) => {
        const c = w.clone().project(cam);
        const r = Math.abs(side.copy(w).add(new THREE.Vector3(0.07 * s, 0, 0)).project(cam).x - c.x);
        return { x: c.x, y: c.y, z: c.z, r };
      });
      for (const m of kit.group.children as THREE.Mesh[]) {
        if (!m.visible) continue;
        const held = m.name === 'mimic-cup' || m.name === 'mimic-berry';
        if (held && !isMimicClip(rig.clip)) {
          // between sips: held out in front of the skin, not sunk into the chest
          const c = rig.bodyGroup.worldToLocal(m.position.clone());
          const r = rig.body.radiusAt(Math.min(rig.body.height, Math.max(0, c.y)));
          front = Math.min(front, c.z - Math.sqrt(Math.max(0, r * r - c.x * c.x)));
        }
        const pos = m.geometry.getAttribute('position');
        const dr = m.geometry.drawRange;
        const end = Math.min(pos.count, dr.start + dr.count);
        for (let i = dr.start; i < end; i += 2) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          if (held) top = Math.max(top, rig.bodyGroup.worldToLocal(v.clone()).y);
          v.project(cam);
          for (const k of marks) if (v.z < k.z) near = Math.min(near, Math.hypot((v.x - k.x) * (390 / 844), v.y - k.y) / (k.r * (390 / 844)));
        }
      }
    });
    return { near, top, front, scale: kit.info().scale };
  }

  it.each([1, 2, 3, 4, 5])('form %i: no prop of any clip covers an eye or the top of the head on a phone’s view, at a desktop’s size, 1.39× or 1.5×', (stage) => {
    for (const variant of WITH_PROPS)
      for (const px of [231, 145, 127]) {
        const r = look(stage, variant, px);
        expect(r.scale, `${variant} ${px}`).toBeCloseTo(carePropScale(px), 3);
        // (at most at an eye's very edge: on a desktop the Sprout's cup rim touches it, as designed; before this fix the
        // Sprout's pen stood right over an eye at 1.5×, 0.0, and its brush over one at a desktop's size, 0.04)
        expect(r.near, `form ${stage} ${variant} at ${px} px`).toBeGreaterThan(0.9);
      }
  });

  it.each([1, 2, 3, 4, 5])('form %i: a held cup or berry grows from its top down (no higher at 1.5× than on a desktop) and rests in front of the chest between sips', (stage) => {
    for (const variant of ['cup', 'berry'] as MimicVariant[]) {
      const desk = look(stage, variant, 231);
      const phone = look(stage, variant, 127);
      expect(phone.top, `form ${stage} ${variant}`).toBeLessThan(desk.top + 0.005);
      for (const r of [desk, phone]) expect(r.front, `form ${stage} ${variant}: in front of the skin between sips`).toBeGreaterThan(0.05);
    }
  });
});

describe('the tiny step’s glance on a wide screen (stepMoment.ts)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'Date'] });
    vi.setSystemTime(new Date('2026-12-04T10:00:00Z'));
    useStage.setState({ view: 'home' });
  });
  afterEach(() => vi.useRealTimers());

  /** 1280×800's band, and its HUD's bottom with a session's pill under the card (194 px of 800). */
  const WIDE = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 };
  const HUD_PILL = 194 / 800;

  it('judges the HUD as tall as it is: a pill under the card counts, a shorter HUD keeps the card’s own', () => {
    const out = { top: 0, bottom: 0, left: 0, right: 0 };
    expect(hudRect(WIDE, false, out, HUD_PILL).bottom).toBeCloseTo(HUD_PILL, 5);
    expect(hudRect(WIDE, false, out, 0.15).bottom).toBe(HUD_WIDE.bottom);
    expect(hudRect(WIDE, false, out).bottom).toBe(HUD_WIDE.bottom);
    // (phones: the strip above the band, as before)
    expect(hudRect({ top: 0.2, bottom: 0.8, left: 0, right: 1 }, true, out, 0.5).bottom).toBe(0.2);
  });

  /** Every plant spot, the moment as the director glides it: how much of Mallow's silhouette was ever off screen or under the HUD. */
  function glance(keepPet: boolean) {
    const g = gaitFor(3);
    const res: { spot: number; worst: number; under: number; cap: number; glanced: boolean; popped: number }[] = [];
    for (const spot of PLANT_SPOTS.keys()) {
      const layer = new PlantLayer();
      layer.set([{ habitId: 'h', name: 'Drink a glass of water', species: 'birch', spot, stage: 'seedling' }], 'env-meadow', [], false);
      const camera = new THREE.PerspectiveCamera(30, 1.6, 0.1, 200);
      const home = { target: new THREE.Vector3(0, 0.55, 0), offset: new THREE.Vector3(0, 2.6, 9.2) };
      const camPos = home.target.clone().add(home.offset);
      const camTarget = home.target.clone();
      const focus = { x: 0.33, y: 0.57 };
      const pet = { root: { position: new THREE.Vector3(0, groundHeight(0, 0), 0) }, height: 1, getBase: () => 'idle', play: () => undefined };
      const brain = { interrupt: () => undefined, frame: { x: 0, z: 0 }, faceToward: () => undefined, faceViewerQuick: () => undefined };
      const d = { pet, wander: brain, islands: { plants: layer }, vfx: { burst: () => undefined, emit: () => undefined } } as unknown as WorldDirector;
      const m = new StepMoment(camera, { release: () => undefined, grew: () => undefined });
      const place = () => {
        camera.position.copy(camPos);
        camera.lookAt(camTarget);
        camera.updateMatrixWorld();
        camera.updateProjectionMatrix();
        const e = camera.projectionMatrix.elements;
        e[8] = 1 - 2 * focus.x;
        e[9] = -(1 - 2 * focus.y);
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      };
      place();
      const h = 1.15;
      const input = { band: WIDE, portrait: false, fov: 30, aspect: 1.6, follow: new THREE.Vector3(), pet: pet.root.position, petHeight: h, petRadius: g.body, obstacles: [], from: { pos: camPos, aim: camTarget, focus }, hud: HUD_PILL, petCrown: g.crown, keepPet };
      m.beat(d, { reduced: false, lowStim: false, view: 'home', watching: false, cinematic: false });
      m.plant(d, 'h', false, { band: WIDE, portrait: false, tour: false, reduced: false, lowStim: false });
      const dt = 1 / 60;
      const k = 1 - Math.exp(-9 * dt);
      const right = new THREE.Vector3();
      const v = new THREE.Vector3();
      const P = pet.root.position;
      // Mallow's silhouette (the director's pet box: its feet and body, its crown's spans, its top)
      const levels: [number, number][] = [[0, g.body], [Math.min(h, 0.6), g.body], ...g.crown.map((r, j) => [Math.min(h, 0.75 + 0.25 * j + 0.125), r] as [number, number]), [h, 0.1]];
      let worst = 0;
      let under = 0;
      let cap = 1;
      for (let t = 0; t < 3.4; t += dt) {
        vi.advanceTimersByTime(1000 / 60);
        m.update(dt, d, { view: 'home', reduced: false });
        layer.update(dt, 0, false);
        const target = home.target.clone();
        const offset = home.offset.clone();
        const f = m.shapeCamera(dt, input, target, offset, 0.33, 0.57);
        camPos.lerp(target.clone().add(offset), m.glancing ? k : 1 - Math.exp(-2.2 * dt));
        camTarget.lerp(target, m.glancing ? k : 1 - Math.exp(-2.2 * dt));
        focus.x += (f.x - focus.x) * k;
        focus.y += (f.y - focus.y) * k;
        place();
        cap = Math.min(cap, m.info().shot?.cap ?? 1);
        right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
        let x0 = Infinity;
        let x1 = -Infinity;
        let y0 = Infinity;
        let y1 = -Infinity;
        for (const [y, r] of levels)
          for (const side of [-1, 1]) {
            v.copy(P).addScaledVector(right, side * r);
            v.y += y;
            v.project(camera);
            x0 = Math.min(x0, (v.x + 1) / 2);
            x1 = Math.max(x1, (v.x + 1) / 2);
            y0 = Math.min(y0, (1 - v.y) / 2);
            y1 = Math.max(y1, (1 - v.y) / 2);
          }
        // the share of its box off the screen, and whether it overlaps the HUD (the card, the pill under it)
        const w = x1 - x0;
        const hh = y1 - y0;
        const off = 1 - (Math.max(0, Math.min(x1, 1) - Math.max(x0, 0)) * Math.max(0, Math.min(y1, 1) - Math.max(y0, 0))) / (w * hh);
        worst = Math.max(worst, off);
        if (x0 < HUD_WIDE.right && y0 < HUD_PILL && x1 > 0 && y1 > 0) under += dt;
      }
      res.push({ spot, worst: +worst.toFixed(3), under: +under.toFixed(2), cap, glanced: m.info().glances > 0, popped: m.info().popped });
    }
    return res;
  }

  it('doing it together: Mallow stays whole in the frame and out from under the HUD (its pill included), there and back, and the plant still grows', () => {
    const res = glance(true);
    expect(res).toHaveLength(PLANT_SPOTS.length);
    for (const r of res) {
      expect(r.worst, `spot ${r.spot}: off screen`).toBe(0);
      expect(r.under, `spot ${r.spot}: under the HUD`).toBe(0);
      expect(r.popped, `spot ${r.spot}`).toBeGreaterThanOrEqual(1);
    }
    // (the camera still looks toward most plants: only as far as keeps Mallow whole)
    expect(res.filter((r) => r.glanced && r.cap > 0).length).toBeGreaterThanOrEqual(Math.ceil(res.length / 2));
    // and without the rule (no session), the full glance takes Mallow out of the frame for some plants, as designed
    expect(glance(false).some((r) => r.worst > 0.5)).toBe(true);
  });
});

describe('the island hidden behind the open Today sheet (moments/islandCovered.ts)', () => {
  const realMatchMedia = window.matchMedia;
  const wide = (on: boolean) => {
    window.matchMedia = ((q: string) => ({ matches: q === WIDE_HOME ? on : false, media: q, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  };
  const home = (attrs: Record<string, string>) => {
    document.body.innerHTML = '<main aria-label="Home"><section aria-label="Today’s tiny steps"></section></main>';
    const s = document.querySelector('section')!;
    for (const [k, val] of Object.entries(attrs)) s.setAttribute(k, val);
  };
  afterEach(() => {
    window.matchMedia = realMatchMedia;
    document.body.innerHTML = '';
  });

  it('on a phone: covered while the sheet is open; not at its peek, nor while Home rests it (a moment, a card)', () => {
    wide(false);
    home({});
    expect(islandCovered()).toBe(false);
    home({ 'data-open': 'true' });
    expect(islandCovered()).toBe(true);
    home({ 'data-open': 'true', 'data-rest': 'peek' });
    expect(islandCovered()).toBe(false);
    home({ 'data-open': 'true', 'data-rest': 'way' });
    expect(islandCovered()).toBe(false);
  });

  it('wide screens keep the sheet beside the island; off Home nothing covers it', () => {
    wide(true);
    home({ 'data-open': 'true' });
    expect(islandCovered()).toBe(false);
    wide(false);
    document.body.innerHTML = '<main aria-label="Settings"><section data-open="true"></section></main>';
    expect(islandCovered()).toBe(false);
  });
});
