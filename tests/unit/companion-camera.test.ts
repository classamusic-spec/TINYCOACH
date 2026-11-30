/**
 * Companion polish (2026-11-29): camera fit math for onboarding and cinematics, and the welded chibi body whose feet
 * are carved into one surface (one ink hull).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  bandFocus,
  clampPitch,
  fitDistance,
  minDistanceInBand,
  ONBOARDING_ZOOM,
  onboardingZoom,
  pitchDeg,
  tiltDown,
} from '@/game/scene/cameraFit';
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
