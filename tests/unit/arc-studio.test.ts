/**
 * b4 r3 (arc): the Design studio's framing (features/studio/studioFrame.ts). The studio publishes the free band its
 * panel leaves; the camera fits the whole form, its hop room and its widest leaves inside it, so the panel never covers
 * Mallow's face or crown, on wide screens (the panel docked on the right) and phones (the panel at the bottom).
 */
import { describe, expect, it } from 'vitest';
import { STUDIO_FRAME, StudioFit, studioScreenY, studioShot, type StudioBand } from '@/features/studio/studioFrame';
import { gaitFor } from '@/game/pet/gait';

const FOV = 30;
const T = Math.tan((FOV * Math.PI) / 360);

/** Bands like the studio publishes (header above, panel below or on the right), by screen. */
const SCREENS: { name: string; aspect: number; band: StudioBand }[] = [
  { name: 'desktop 1280×800', aspect: 1280 / 800, band: { top: 0.1, bottom: 0.97, left: 0.02, right: 0.63 } },
  { name: 'desktop 1440×900', aspect: 1440 / 900, band: { top: 0.09, bottom: 0.97, left: 0.02, right: 0.67 } },
  { name: 'phone 390×664', aspect: 390 / 664, band: { top: 0.12, bottom: 0.5, left: 0, right: 1 } },
  { name: 'phone 390×844', aspect: 390 / 844, band: { top: 0.1, bottom: 0.6, left: 0, right: 1 } },
  { name: 'phone 360×780', aspect: 360 / 780, band: { top: 0.1, bottom: 0.57, left: 0, right: 1 } },
];

/** Every form's widest half-span (as petBox measures it) and a range of heights around the forms'. */
const HALF_WIDTHS = [0, 1, 2, 3, 4, 5].map((s) => {
  const g = gaitFor(s);
  return Math.max(g.body, ...g.crown);
});
const HEIGHTS = [0.85, 1.1, 1.4, 1.7, 2.0, 2.3];

describe('studioShot: the form inside the studio’s free band', () => {
  for (const sc of SCREENS) {
    it(`${sc.name}: every form, its hop and its widest leaves stay inside the band`, () => {
      for (const h of HEIGHTS)
        for (const hw of HALF_WIDTHS) {
          const s = studioShot({ band: sc.band, aspect: sc.aspect, fovDeg: FOV, height: h, halfWidth: hw });
          // the aim lands in the band's middle
          expect(s.fx).toBeCloseTo((sc.band.left + sc.band.right) / 2, 6);
          expect(s.fy).toBeCloseTo((sc.band.top + sc.band.bottom) / 2, 6);
          // vertical: the feet and the top of a hop
          const top = studioScreenY(s, h * STUDIO_FRAME.hop, FOV);
          const feet = studioScreenY(s, 0, FOV);
          expect(top).toBeGreaterThanOrEqual(sc.band.top + STUDIO_FRAME.margin - 1e-9);
          expect(feet).toBeLessThanOrEqual(sc.band.bottom - STUDIO_FRAME.margin + 1e-9);
          // horizontal: the widest leaves
          const half = hw / (2 * s.dist * T * sc.aspect);
          expect(s.fx - half).toBeGreaterThanOrEqual(sc.band.left + STUDIO_FRAME.marginX - 1e-9);
          expect(s.fx + half).toBeLessThanOrEqual(sc.band.right - STUDIO_FRAME.marginX + 1e-9);
          // and the resting form is never bigger than the big view
          const share = h / (2 * s.dist * T);
          expect(share).toBeLessThanOrEqual((sc.aspect < 0.95 ? STUDIO_FRAME.maxSharePortrait : STUDIO_FRAME.maxShare) + 1e-9);
        }
    });
  }

  it('wide screens show the form big: about half the screen’s height in the docked panel’s free band', () => {
    const s = studioShot({ band: SCREENS[0]!.band, aspect: SCREENS[0]!.aspect, fovDeg: FOV, height: 1.6, halfWidth: HALF_WIDTHS[5]! });
    const share = 1.6 / (2 * s.dist * T);
    expect(share).toBeGreaterThan(0.45);
  });

  it('phones keep the form a fair size above the panel (never a speck)', () => {
    for (const sc of SCREENS.slice(2)) {
      const s = studioShot({ band: sc.band, aspect: sc.aspect, fovDeg: FOV, height: 1.6, halfWidth: HALF_WIDTHS[3]! });
      expect(1.6 / (2 * s.dist * T)).toBeGreaterThan(0.2);
    }
  });

  it('a wider form steps back on a narrow band; a taller one on a short band', () => {
    const band = { top: 0.1, bottom: 0.95, left: 0.02, right: 0.4 };
    const narrow = studioShot({ band, aspect: 1.6, fovDeg: FOV, height: 1.2, halfWidth: 0.5 });
    const wide = studioShot({ band, aspect: 1.6, fovDeg: FOV, height: 1.2, halfWidth: 1.05 });
    expect(wide.dist).toBeGreaterThan(narrow.dist);
    const tall = studioShot({ band: { top: 0.1, bottom: 0.4, left: 0, right: 1 }, aspect: 0.5, fovDeg: FOV, height: 2.2, halfWidth: 0.5 });
    const short = studioShot({ band: { top: 0.1, bottom: 0.4, left: 0, right: 1 }, aspect: 0.5, fovDeg: FOV, height: 1.1, halfWidth: 0.5 });
    expect(tall.dist).toBeGreaterThan(short.dist);
  });

  it('writes into the object it is given (no allocation per frame)', () => {
    const out = { dist: 0, aimY: 0, fx: 0, fy: 0 };
    const r = studioShot({ band: SCREENS[2]!.band, aspect: SCREENS[2]!.aspect, fovDeg: FOV, height: 1.4, halfWidth: 0.7 }, out);
    expect(r).toBe(out);
    expect(out.dist).toBeGreaterThan(0);
    expect(out.aimY).toBeCloseTo((1.4 * STUDIO_FRAME.hop) / 2, 6);
  });
});

describe('StudioFit: the studio camera over time', () => {
  const DIR = [0, 1.3, 5.4] as const;
  const band = SCREENS[0]!.band;
  const dist = (p: { x: number; y: number; z: number }, t: { x: number; y: number; z: number }) => Math.hypot(p.x - t.x, p.y - t.y, p.z - t.z);

  it('works the shot out again only when the band, the screen or the form changes, inside the zoom range', () => {
    const fit = new StudioFit();
    expect(fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5)).toBe(true);
    expect(fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5)).toBe(false);
    expect(fit.update({ ...band }, 1.6, FOV, 1.6, 0.84, 2.3, 25.5)).toBe(false); // same numbers, new object
    expect(fit.update({ ...band, bottom: 0.8 }, 1.6, FOV, 1.6, 0.84, 2.3, 25.5)).toBe(true);
    expect(fit.update({ ...band, bottom: 0.8 }, 1.6, FOV, 1.8, 0.84, 2.3, 25.5)).toBe(true);
    // a sliver of a band would need the camera far away: it stops at the orbit's limit
    fit.update({ top: 0.3, bottom: 0.36, left: 0, right: 1 }, 0.46, FOV, 1.8, 1.05, 2.3, 25.5);
    expect(fit.shot.dist).toBe(25.5);
  });

  it('a new form is placed from the studio’s own angle at the shot’s distance, aimed at the form', () => {
    const fit = new StudioFit();
    fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
    const pos = { x: 3, y: 9, z: -2 };
    const target = { x: 0.4, y: 0.1, z: 0.2 };
    expect(fit.place(true, 1 / 60, false, pos, target, DIR)).toBe(true);
    expect(target).toEqual({ x: 0, y: fit.shot.aimY, z: 0 });
    expect(dist(pos, target)).toBeCloseTo(fit.shot.dist, 6);
    const len = Math.hypot(...DIR);
    expect((pos.y - target.y) / fit.shot.dist).toBeCloseTo(DIR[1] / len, 6);
    expect(pos.x).toBeCloseTo(0, 6);
    // and then the camera is the person's: nothing moves it until the band changes
    expect(fit.place(false, 1 / 60, false, pos, target, DIR)).toBe(false);
  });

  it('a changed band is glided to, keeping the angle the person turned to; it arrives and lets go', () => {
    const fit = new StudioFit();
    fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
    const pos = { x: 0, y: 0, z: 0 };
    const target = { x: 0, y: 0, z: 0 };
    fit.place(true, 1 / 60, false, pos, target, DIR);
    // the person orbits to the side
    const d0 = dist(pos, target);
    pos.x = target.x + d0 * 0.6;
    pos.z = target.z + d0 * 0.8;
    pos.y = target.y;
    const dirBefore = { x: (pos.x - target.x) / d0, z: (pos.z - target.z) / d0 };
    // the evolution's card comes up: a shorter band, so the camera steps back
    fit.update({ ...band, bottom: 0.6 }, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
    const goal = fit.shot.dist;
    expect(goal).toBeGreaterThan(d0);
    expect(fit.place(false, 1 / 60, false, pos, target, DIR)).toBe(true);
    const d1 = dist(pos, target);
    expect(d1).toBeGreaterThan(d0);
    expect(d1).toBeLessThan(goal); // a glide, not a jump
    expect((pos.x - target.x) / d1).toBeCloseTo(dirBefore.x, 6);
    expect((pos.z - target.z) / d1).toBeCloseTo(dirBefore.z, 6);
    let frames = 0;
    while (fit.place(false, 1 / 60, false, pos, target, DIR) && frames < 600) frames += 1;
    expect(frames).toBeLessThan(90); // about a second at most
    expect(dist(pos, target)).toBeCloseTo(goal, 1);
    expect(target.y).toBeCloseTo(fit.shot.aimY, 2);
  });

  it('low stimulation glides more slowly', () => {
    const run = (calm: boolean) => {
      const fit = new StudioFit();
      fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
      const pos = { x: 0, y: 0, z: 0 };
      const target = { x: 0, y: 0, z: 0 };
      fit.place(true, 1 / 60, false, pos, target, DIR, calm);
      fit.update({ ...band, bottom: 0.6 }, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
      let frames = 0;
      while (fit.place(false, 1 / 60, false, pos, target, DIR, calm) && frames < 600) frames += 1;
      return frames;
    };
    expect(run(true)).toBeGreaterThan(run(false) * 1.5);
    expect(run(true)).toBeLessThan(150); // still under about two and a half seconds
  });

  it('reduced motion: the new band is reached at once', () => {
    const fit = new StudioFit();
    fit.update(band, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
    const pos = { x: 0, y: 0, z: 0 };
    const target = { x: 0, y: 0, z: 0 };
    fit.place(true, 1 / 60, true, pos, target, DIR);
    fit.update({ ...band, bottom: 0.6 }, 1.6, FOV, 1.6, 0.84, 2.3, 25.5);
    expect(fit.place(false, 1 / 60, true, pos, target, DIR)).toBe(true);
    expect(dist(pos, target)).toBeCloseTo(fit.shot.dist, 6);
    expect(fit.place(false, 1 / 60, true, pos, target, DIR)).toBe(false);
  });
});
