/**
 * Companion polish (2026-11-29): camera fit math for onboarding and cinematics, and the welded chibi body whose feet
 * are carved into one surface (one ink hull). Strolls (2026-11-30): the Home camera follows with a dead-zone.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  bandFocus,
  clampPitch,
  fitDistance,
  FOLLOW,
  FOLLOW_WIDE,
  followStep,
  minDistanceInBand,
  ONBOARDING_ZOOM,
  ONBOARDING_ZOOM_WIDE,
  onboardingZoom,
  pitchDeg,
  tiltDown,
} from '@/game/scene/cameraFit';
import { gaitFor } from '@/game/pet/gait';
import { WanderBrain } from '@/game/pet/wander';
import { buildWalkMap } from '@/game/world/walkMap';
import { carveFeet, chibiProfile, chibiTopY, FEET_CARVE, feetLift, profileBody, type ChibiSpec } from '@/game/pet/geometry';

describe('onboarding dolly', () => {
  it('pushes in steadily from the intro (2.1×) to the hatch (0.84×), never pumping back out', () => {
    expect(onboardingZoom(0)).toBeCloseTo(2.1);
    expect(onboardingZoom(1)).toBeCloseTo(0.84);
    expect(onboardingZoom(0.2)).toBeCloseTo(1.7);
    expect(onboardingZoom(0.6)).toBeCloseTo(1.35);
    let prev = Infinity;
    for (let i = 0; i <= 70; i += 1) {
      const z = onboardingZoom(i / 70);
      expect(z).toBeLessThanOrEqual(prev + 1e-9);
      prev = z;
    }
    expect(ONBOARDING_ZOOM).toEqual([2.1, 1.7, 1.5, 1.35, 0.95, 0.84]);
  });

  it('ends further out on wide screens (the desktop close-up filled the foreground with props)', () => {
    expect(ONBOARDING_ZOOM_WIDE).toEqual([2.1, 1.7, 1.5, 1.35, 1.05, 1.0]);
    expect(onboardingZoom(1, ONBOARDING_ZOOM_WIDE)).toBeCloseTo(1.0);
    expect(onboardingZoom(0, ONBOARDING_ZOOM_WIDE)).toBeCloseTo(onboardingZoom(0));
    let prev = Infinity;
    for (let i = 0; i <= 50; i += 1) {
      const z = onboardingZoom(i / 50, ONBOARDING_ZOOM_WIDE);
      expect(z).toBeLessThanOrEqual(prev + 1e-9);
      expect(z).toBeGreaterThanOrEqual(onboardingZoom(i / 50) - 1e-9);
      prev = z;
    }
  });

  it('clamps progress outside 0..1 (and ignores NaN)', () => {
    expect(onboardingZoom(-1)).toBeCloseTo(2.1);
    expect(onboardingZoom(3)).toBeCloseTo(0.84);
    expect(onboardingZoom(Number.NaN)).toBeCloseTo(2.1);
  });
});

describe('band framing', () => {
  const band = { top: 0.08, bottom: 0.3, left: 0, right: 1 };

  it('puts the face at 55% of the free band, centred across it', () => {
    const f = bandFocus(band, 0.55);
    expect(f.x).toBeCloseTo(0.5);
    expect(f.y).toBeCloseTo(0.08 + 0.22 * 0.55);
    expect(bandFocus({ top: 0.1, bottom: 0.9, left: 0.02, right: 0.6 }).x).toBeCloseTo(0.31);
  });

  it('keeps the whole seed inside the band (375×667: a tall card used to hide its face)', () => {
    const fov = 30;
    const f = bandFocus(band, 0.55);
    const aimY = 0.34;
    const topY = 0.9;
    const d = minDistanceInBand({ band, focusY: f.y, aimY, topY, bottomY: 0, fovDeg: fov, margin: 0.03 });
    // at that distance the top and bottom of the seed land inside the band (small-angle projection)
    const viewH = 2 * d * Math.tan((fov * Math.PI) / 360);
    const topOnScreen = f.y - (topY - aimY) / viewH;
    const bottomOnScreen = f.y + aimY / viewH;
    expect(topOnScreen).toBeGreaterThanOrEqual(band.top + 0.03 - 1e-6);
    expect(bottomOnScreen).toBeLessThanOrEqual(band.bottom - 0.03 + 1e-6);
    // and a roomier band needs a smaller distance
    const roomy = { top: 0.08, bottom: 0.6, left: 0, right: 1 };
    const g = bandFocus(roomy, 0.55);
    expect(minDistanceInBand({ band: roomy, focusY: g.y, aimY, topY, bottomY: 0, fovDeg: fov })).toBeLessThan(d);
  });

  it('fits a span to a fraction of the view height', () => {
    const d = fitDistance(1.2, 0.5, 30);
    expect(2 * d * Math.tan((30 * Math.PI) / 360) * 0.5).toBeCloseTo(1.2);
  });
});

describe('camera pitch', () => {
  it('never looks down less than the floor (the island underside must not fill the frame)', () => {
    const low = new THREE.Vector3(0.3, 0.2, 3.5);
    const len = low.length();
    clampPitch(low, 9);
    expect(pitchDeg(low)).toBeCloseTo(9, 5);
    expect(low.length()).toBeCloseTo(len, 6);
    // already steep enough: untouched
    const steep = new THREE.Vector3(0, 1.75, 6.1);
    clampPitch(steep, 9);
    expect(steep.toArray()).toEqual([0, 1.75, 6.1]);
  });

  it('tilts phones a little further down without changing the distance', () => {
    const o = new THREE.Vector3(0, 0.95, 4.4);
    const before = pitchDeg(o);
    tiltDown(o, 6);
    expect(pitchDeg(o)).toBeCloseTo(before + 6, 5);
    expect(o.length()).toBeCloseTo(Math.hypot(0.95, 4.4), 6);
  });
});

describe('chibi body with carved feet', () => {
  const spec: ChibiSpec = { rx: 0.54, ryTop: 0.824, ryBot: 0.7, neckY: 0.85, neckR: 0.68, hipR: 0.62, hipY: 0.45, baseY: 0 };

  it('opens an arch between the feet that peaks at the centre and fades by the hips', () => {
    const rx = spec.rx;
    expect(feetLift(0, 0, rx)).toBeCloseTo(FEET_CARVE.amp * rx);
    expect(feetLift(0.45 * rx, 0, rx)).toBeLessThan(0.01 * rx); // the feet themselves stay on the floor
    expect(feetLift(0, FEET_CARVE.height * rx, rx)).toBe(0);
    expect(feetLift(0, 0.6 * rx, rx)).toBe(0);
  });

  it('is one welded surface: no open seams, smooth normals, the head untouched', () => {
    const lathe = profileBody(chibiProfile(spec));
    const geo = carveFeet(lathe.geometry, spec.rx);
    // welded: every edge is shared by exactly two triangles (a closed surface; degenerate pole fans aside)
    const idx = geo.getIndex()!;
    const pos = geo.getAttribute('position');
    const edges = new Map<string, number>();
    for (let i = 0; i < idx.count; i += 3) {
      const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
      for (let e = 0; e < 3; e += 1) {
        const a = t[e]!;
        const b = t[(e + 1) % 3]!;
        const key = a < b ? `${a}-${b}` : `${b}-${a}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    const open = [...edges.values()].filter((n) => n !== 2).length;
    expect(open).toBe(0);
    // the top of the head is where the spec puts it, and the feet stand on the floor
    geo.computeBoundingBox();
    expect(geo.boundingBox!.max.y).toBeCloseTo(chibiTopY(spec), 3);
    expect(geo.boundingBox!.min.y).toBeGreaterThanOrEqual(-1e-6);
    // normals exist and are unit length
    const n = geo.getAttribute('normal');
    for (let i = 0; i < n.count; i += 97) {
      expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 3);
    }
    // the notch: the lowest body point at the centre plane is lifted, the feet are not
    let centreMin = Infinity;
    let footMin = Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      const x = Math.abs(pos.getX(i));
      if (x < 0.02) centreMin = Math.min(centreMin, pos.getY(i));
      if (x > 0.4 * spec.rx && x < 0.5 * spec.rx) footMin = Math.min(footMin, pos.getY(i));
    }
    expect(centreMin).toBeGreaterThan(0.15 * spec.rx);
    expect(footMin).toBeLessThan(0.01);
    lathe.geometry.dispose();
    geo.dispose();
  });
});

describe('Home camera follows a strolling companion (2026-11-30)', () => {
  const dt = 1 / 30;

  it('never pans for small steps', () => {
    const a = { x: 0, z: 0 };
    for (let i = 0; i < 300; i += 1) followStep(a, 0.1, -0.08, 0, dt);
    expect(a).toEqual({ x: 0, z: 0 });
  });

  it('trails a walking companion just past the dead-zone, never faster than it, then settles onto it slowly', () => {
    const a = { x: 0, z: 0 };
    let x = 0;
    let maxOff = 0;
    let maxStep = 0;
    for (let i = 0; i < 120; i += 1) {
      x += 0.45 / 30;
      const before = a.x;
      followStep(a, x, 0, 0, dt);
      maxOff = Math.max(maxOff, x - a.x);
      maxStep = Math.max(maxStep, a.x - before);
    }
    expect(maxOff).toBeLessThan(FOLLOW.deadZone + 0.1);
    expect(maxStep).toBeLessThanOrEqual(0.45 / 30 + 1e-9);
    // just stopped: it closes in to the dead-zone's edge, then holds still for a moment…
    for (let i = 0; i < 20; i += 1) followStep(a, x, 0, FOLLOW.settleAfter * 0.5, dt);
    expect(x - a.x).toBeLessThan(FOLLOW.deadZone + 0.01);
    const held = a.x;
    followStep(a, x, 0, FOLLOW.settleAfter * 0.9, dt);
    expect(a.x).toBeCloseTo(held, 3);
    // …then glides onto it over a few seconds, never in one jump
    let idle = FOLLOW.settleAfter;
    let biggest = 0;
    for (let i = 0; i < 6 * 30; i += 1) {
      idle += dt;
      const before = a.x;
      followStep(a, x, 0, idle, dt);
      biggest = Math.max(biggest, a.x - before);
    }
    expect(x - a.x).toBeLessThan(0.01);
    expect(biggest).toBeLessThan(0.01);
  });

  it('keeps a strolling companion close to the framing centre (the band fit keeps working)', () => {
    for (let stage = 1; stage <= 5; stage += 1) {
      const g = gaitFor(stage);
      const map = buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown, bedBlooms: 3 });
      const brain = new WanderBrain(map, stage, 3);
      const anchor = { x: 0, z: 0 };
      let idle = 0;
      let maxOff = 0;
      const input = { want: 'roam' as const, busy: false, faceHeading: 0, night: 0 };
      for (let t = 0; t < 15 * 60; t += dt) {
        const f = brain.update(dt, input);
        idle = f.moving || f.state === 'turn' ? 0 : idle + dt;
        followStep(anchor, f.x, f.z, idle, dt);
        maxOff = Math.max(maxOff, Math.hypot(f.x - anchor.x, f.z - anchor.z));
      }
      // ≤ 0.3 units off its framing point while it walks: on the narrowest phone view (≈2.7 units across at the
      // companion) that is ≤ 11% of the screen, so the form never runs out of the free band
      expect(maxOff, `stage ${stage}`).toBeLessThan(0.3);
    }
  });

  it('pans less on wide screens: it strolls across the frame and the framing never fully re-centres', () => {
    const a = { x: 0, z: 0 };
    let x = 0;
    let maxOff = 0;
    for (let i = 0; i < 150; i += 1) {
      x += 0.4 / 30;
      followStep(a, x, 0, 0, dt, FOLLOW_WIDE);
      maxOff = Math.max(maxOff, x - a.x);
    }
    // ≤ 0.7 units off: on a 1280×800 view (≈6 units across at the companion) about 11% of the screen
    expect(maxOff).toBeLessThan(FOLLOW_WIDE.deadZone + 0.15);
    for (let i = 0; i < 10 * 30; i += 1) followStep(a, x, 0, 2 + i * dt, dt, FOLLOW_WIDE);
    expect(x - a.x).toBeCloseTo(FOLLOW_WIDE.settleSlack, 2);
    // and it never pans for a step inside the dead-zone
    const b = { x: 0, z: 0 };
    for (let i = 0; i < 60; i += 1) followStep(b, 0.5, 0, 0, dt, FOLLOW_WIDE);
    expect(b.x).toBe(0);
  });
});

describe('the little crown hat (art audit 2026-11-30)', () => {
  it('is two meshes with one outline each — the gold band with its points, and the gems — not 13 + 13', async () => {
    const { buildHat } = await import('@/game/pet/hats');
    const hat = buildHat('hat-crown', 3)!;
    let meshes = 0;
    let inks = 0;
    hat.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.parent && (m.parent as THREE.Mesh).isMesh) inks += 1;
      else meshes += 1;
    });
    expect(meshes).toBe(2);
    expect(inks).toBe(2);
    // the gems keep their two-tone colours in vertex colours
    const gems = hat.children.find((c) => ((c as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.getAttribute('color'));
    expect(gems).toBeTruthy();
  });
});
