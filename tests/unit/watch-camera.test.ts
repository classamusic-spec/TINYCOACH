/**
 * Watch mode's camera (flavor pass, watch track): the drift's path (continuity, bounds, a seamless loop, never faster
 * than a slow walk), and the blender that bends Home's framing (in, out, reduced motion, low stimulation, cinematics).
 */
import { describe, expect, it } from 'vitest';
import {
  AZ_SWING_DEG,
  CALM_SWING,
  DIST_RANGE,
  EL_BASE_DEG,
  EL_SWING_DEG,
  ENTER_S,
  ENTER_SPEED,
  FOLLOW_SHARE,
  FRAME_SHARE,
  LEAVE_S,
  WATCH_FOLLOW,
  WATCH_FOLLOW_WIDE,
  WATCH_LENS,
  WATCH_LOOP_CALM_S,
  WATCH_LOOP_S,
  WATCH_MAX_SPEED,
  WatchCamera,
  poseToOffset,
  swingFit,
  watchDistance,
  watchPose,
  type WatchCamInput,
  type WatchPose,
} from '@/game/scene/watchCamera';
import { fitDistance } from '@/game/scene/cameraFit';

const DEG = Math.PI / 180;
const HEIGHTS = [0.8, 1.0, 1.25, 1.6, 2.0, 2.4];
const pose = (): WatchPose => ({ az: 0, el: 0, dist: 0, aimY: 0 });

/** The camera's world position for a pose (aim point straight above the companion's feet at the origin). */
function camAt(p: WatchPose) {
  const o = poseToOffset(p, { x: 0, y: 0, z: 0 });
  return { x: o.x, y: p.aimY + o.y, z: o.z };
}

/** Walk the drift through `seconds` at 60 fps and report the fastest step and the largest one-frame jump. */
function walk(o: { portrait: boolean; height: number; swing?: number }, loopS: number, seconds: number) {
  const dt = 1 / 60;
  let prev = camAt(watchPose(0, o, pose()));
  let peak = 0;
  let jump = 0;
  let azMax = 0;
  let elMin = Infinity;
  let elMax = -Infinity;
  for (let i = 1; i <= Math.round(seconds / dt); i += 1) {
    const p = watchPose(((i * dt) / loopS) * Math.PI * 2, o, pose());
    const c = camAt(p);
    const d = Math.hypot(c.x - prev.x, c.y - prev.y, c.z - prev.z);
    peak = Math.max(peak, d / dt);
    jump = Math.max(jump, d);
    azMax = Math.max(azMax, Math.abs(p.az));
    elMin = Math.min(elMin, p.el);
    elMax = Math.max(elMax, p.el);
    prev = c;
  }
  return { peak, jump, azMax, elMin, elMax };
}

describe('the drift', () => {
  it('frames the companion loosely: it takes about a sixth of the view, the distance clamped', () => {
    for (const h of HEIGHTS) {
      const d = watchDistance(h, true);
      expect(d).toBeGreaterThanOrEqual(DIST_RANGE[0]);
      expect(d).toBeLessThanOrEqual(DIST_RANGE[1]);
      if (d > DIST_RANGE[0] && d < DIST_RANGE[1]) expect(d).toBeCloseTo(fitDistance(h, FRAME_SHARE.portrait, 30), 6);
    }
    // wider screens frame it a little larger than phones do (more width to see the island by)
    expect(watchDistance(1, false)).toBeLessThan(watchDistance(1, true));
  });

  it('is a seamless loop: the same pose at the end as at the start', () => {
    for (const portrait of [true, false]) {
      for (const h of HEIGHTS) {
        const a = watchPose(0, { portrait, height: h }, pose());
        const b = watchPose(Math.PI * 2, { portrait, height: h }, pose());
        expect(b.az).toBeCloseTo(a.az, 9);
        expect(b.el).toBeCloseTo(a.el, 9);
        expect(b.dist).toBeCloseTo(a.dist, 9);
        expect(b.aimY).toBeCloseTo(a.aimY, 9);
      }
    }
  });

  it('stays inside its small orbit and pitch range, and never jumps between frames', () => {
    for (const portrait of [true, false]) {
      const base = portrait ? EL_BASE_DEG.portrait : EL_BASE_DEG.wide;
      for (const h of HEIGHTS) {
        const r = walk({ portrait, height: h }, WATCH_LOOP_S, WATCH_LOOP_S);
        expect(r.azMax / DEG).toBeLessThanOrEqual(AZ_SWING_DEG + 1e-6);
        expect(r.elMin / DEG).toBeGreaterThanOrEqual(base - EL_SWING_DEG - 1e-6);
        expect(r.elMax / DEG).toBeLessThanOrEqual(base + EL_SWING_DEG + 1e-6);
        // a whole loop at 60 fps: no step is bigger than a slow walk covers in one frame
        expect(r.jump).toBeLessThanOrEqual(WATCH_MAX_SPEED / 60 + 1e-6);
      }
    }
  });

  it('never moves faster than a slow walk (0.3 units/s), however big the form', () => {
    for (const portrait of [true, false]) {
      for (const h of HEIGHTS) {
        const r = walk({ portrait, height: h }, WATCH_LOOP_S, WATCH_LOOP_S);
        expect(r.peak).toBeLessThanOrEqual(WATCH_MAX_SPEED + 1e-3);
        // (and it does drift: a visible fraction of that)
        expect(r.peak).toBeGreaterThan(WATCH_MAX_SPEED * 0.4);
      }
    }
    // the swing is fitted to the distance: a far camera swings less
    expect(swingFit(15, 24 * DEG)).toBeLessThan(swingFit(9, 24 * DEG));
    expect(swingFit(6.5, 24 * DEG)).toBe(1);
  });

  it('low stimulation: a slower loop and a smaller swing', () => {
    expect(WATCH_LOOP_CALM_S).toBeGreaterThan(WATCH_LOOP_S);
    expect(WATCH_LOOP_S).toBeGreaterThanOrEqual(60);
    expect(WATCH_LOOP_CALM_S).toBeLessThanOrEqual(120);
    for (const h of HEIGHTS) {
      const full = walk({ portrait: true, height: h }, WATCH_LOOP_S, WATCH_LOOP_S);
      const calm = walk({ portrait: true, height: h, swing: CALM_SWING }, WATCH_LOOP_CALM_S, WATCH_LOOP_CALM_S);
      expect(calm.peak).toBeLessThan(full.peak * 0.6);
      expect(calm.azMax).toBeLessThan(full.azMax * 0.65);
      expect(calm.elMax - calm.elMin).toBeLessThan((full.elMax - full.elMin) * 0.65);
    }
  });

  it('with no swing (reduced motion) it is still: the base pose, from the front', () => {
    for (const t of [0, 0.7, 2.1, 4.4]) {
      const p = watchPose(t, { portrait: true, height: 1.2, swing: 0 }, pose());
      expect(Math.abs(p.az)).toBe(0);
      expect(p.el / DEG).toBeCloseTo(EL_BASE_DEG.portrait, 9);
    }
  });
});

/** A Home-like framing for the blender: phones frame through the band (about 10 units out, 16° down). */
function homeFrame(portrait: boolean) {
  const dist = portrait ? 9.8 : 6.2;
  const el = 16 * DEG;
  return {
    target: { x: 0, y: 0.46, z: 0 },
    offset: { x: 0, y: Math.sin(el) * dist, z: Math.cos(el) * dist },
    lens: portrait ? { x: 0.5, y: 0.38 } : { x: 0.31, y: 0.57 },
  };
}

const input = (o: Partial<WatchCamInput> = {}): WatchCamInput => ({ watching: true, view: 'home', reduced: false, lowStim: false, aspect: 0.46, cinematic: null, ...o });

/** Run the blender for `seconds` at 60 fps on a fresh Home framing each frame; returns the camera path. */
function run(cam: WatchCamera, seconds: number, inp: WatchCamInput, height = 1) {
  const portrait = inp.aspect < 0.95;
  const out: { x: number; y: number; z: number; w: number; lens: { x: number; y: number } }[] = [];
  for (let i = 0; i < Math.round(seconds * 60); i += 1) {
    const f = homeFrame(portrait);
    cam.shape(1 / 60, inp, height, f.target, f.offset, f.lens);
    out.push({ x: f.target.x + f.offset.x, y: f.target.y + f.offset.y, z: f.target.z + f.offset.z, w: cam.weight, lens: f.lens });
  }
  return out;
}

const peakSpeed = (path: { x: number; y: number; z: number }[]) => {
  let peak = 0;
  for (let i = 1; i < path.length; i += 1) {
    const a = path[i - 1]!;
    const b = path[i]!;
    peak = Math.max(peak, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 60);
  }
  return peak;
};

describe('the blender', () => {
  it('leaves Home exactly as it is when not watching', () => {
    const cam = new WatchCamera();
    const f = homeFrame(true);
    const before = JSON.stringify(f);
    for (let i = 0; i < 120; i += 1) cam.shape(1 / 60, input({ watching: false }), 1, f.target, f.offset, f.lens);
    expect(JSON.stringify(f)).toBe(before);
    expect(cam.weight).toBe(0);
    // nor on another screen
    const g = homeFrame(true);
    cam.shape(1 / 60, input({ view: 'garden' }), 1, g.target, g.offset, g.lens);
    expect(JSON.stringify(g)).toBe(before);
  });

  it('eases in over at least ENTER_S, never faster than ENTER_SPEED, and lands on Watch’s framing', () => {
    for (const aspect of [0.46, 0.59, 1.6]) {
      const cam = new WatchCamera();
      const path = run(cam, 30, input({ aspect }));
      // weight rises smoothly and steadily, still at the start
      for (let i = 1; i < path.length; i += 1) expect(path[i]!.w).toBeGreaterThanOrEqual(path[i - 1]!.w);
      expect(path[Math.round(ENTER_S * 60 * 0.5)]!.w).toBeLessThan(0.75);
      expect(path[path.length - 1]!.w).toBe(1);
      // the glide in and the drift together stay under the companion's top pace
      expect(peakSpeed(path)).toBeLessThanOrEqual(ENTER_SPEED + WATCH_MAX_SPEED * 0.5);
      const lens = aspect < 0.95 ? WATCH_LENS.portrait : WATCH_LENS.wide;
      expect(path[path.length - 1]!.lens.x).toBeCloseTo(lens.x, 6);
      expect(path[path.length - 1]!.lens.y).toBeCloseTo(lens.y, 6);
    }
  });

  it('a framing far from Watch’s (a close-up) glides in for longer, so the glide never speeds up', () => {
    const glide = (dist: number) => {
      const cam = new WatchCamera();
      const el = 16 * DEG;
      const path: { x: number; y: number; z: number; w: number }[] = [];
      for (let i = 0; i < 60 * 40; i += 1) {
        const target = { x: 0, y: 0.46, z: 0 };
        const offset = { x: 0, y: Math.sin(el) * dist, z: Math.cos(el) * dist };
        cam.shape(1 / 60, input({ aspect: 1.6 }), 1, target, offset, { x: 0.31, y: 0.57 });
        path.push({ x: target.x + offset.x, y: target.y + offset.y, z: target.z + offset.z, w: cam.weight });
      }
      return { full: path.findIndex((p) => p.w >= 1) / 60, peak: peakSpeed(path) };
    };
    const near = glide(8);
    const far = glide(3.5);
    expect(near.full).toBeGreaterThanOrEqual(ENTER_S - 0.05);
    expect(far.full).toBeGreaterThan(near.full + 1);
    expect(far.peak).toBeLessThanOrEqual(ENTER_SPEED + WATCH_MAX_SPEED * 0.5);
  });

  it('eases back out over LEAVE_S to Home exactly', () => {
    const cam = new WatchCamera();
    run(cam, 30, input());
    expect(cam.weight).toBe(1);
    const back = run(cam, LEAVE_S + 0.1, input({ watching: false }));
    expect(back[Math.round((LEAVE_S / 2) * 60)]!.w).toBeGreaterThan(0.2);
    expect(back[back.length - 1]!.w).toBe(0);
    const f = homeFrame(true);
    const before = JSON.stringify(f);
    cam.shape(1 / 60, input({ watching: false }), 1, f.target, f.offset, f.lens);
    expect(JSON.stringify(f)).toBe(before);
  });

  it('reduced motion: cuts in, then holds perfectly still (a calm wide view)', () => {
    const cam = new WatchCamera();
    const path = run(cam, 12, input({ reduced: true }));
    expect(path[0]!.w).toBe(1);
    for (const p of path) {
      expect(p.x).toBeCloseTo(path[0]!.x, 9);
      expect(p.y).toBeCloseTo(path[0]!.y, 9);
      expect(p.z).toBeCloseTo(path[0]!.z, 9);
    }
    // and cuts back out
    const back = run(cam, 1 / 60, input({ reduced: true, watching: false }));
    expect(back[0]!.w).toBe(0);
  });

  it('low stimulation: a slower, smaller drift once in', () => {
    const full = new WatchCamera();
    const calm = new WatchCamera();
    run(full, 25, input());
    run(calm, 25, input({ lowStim: true }));
    const a = peakSpeed(run(full, WATCH_LOOP_S, input()));
    const b = peakSpeed(run(calm, WATCH_LOOP_CALM_S, input({ lowStim: true })));
    expect(b).toBeLessThan(a * 0.6);
    expect(calm.info().loopS).toBe(WATCH_LOOP_CALM_S);
  });

  it('a cinematic takes over at once (the framing is Home’s again)', () => {
    const cam = new WatchCamera();
    run(cam, 30, input());
    const f = homeFrame(true);
    const before = JSON.stringify(f);
    cam.shape(1 / 60, input({ cinematic: { kind: 'evolve' } }), 1, f.target, f.offset, f.lens);
    expect(cam.weight).toBe(0);
    expect(JSON.stringify(f)).toBe(before);
  });

  it('a looser, partial follow while Watch’s framing shows', () => {
    const cam = new WatchCamera();
    expect(cam.followTuning(true)).toBeNull();
    expect(cam.followShare(true)).toBe(1);
    run(cam, 30, input());
    expect(cam.followTuning(true)).toBe(WATCH_FOLLOW);
    expect(cam.followTuning(false)).toBe(WATCH_FOLLOW_WIDE);
    expect(cam.followShare(true)).toBeCloseTo(FOLLOW_SHARE.portrait, 9);
    expect(cam.followShare(false)).toBeCloseTo(FOLLOW_SHARE.wide, 9);
    expect(WATCH_FOLLOW.deadZone).toBeGreaterThan(0.15);
  });

  it('QA can hold the drift at a moment (stills), and play it again', () => {
    const cam = new WatchCamera();
    cam.hold(24);
    // (once the glide in is over: at 24 s the orbit is at its widest, a long way from Home's framing)
    const a = run(cam, 30, input());
    expect(cam.weight).toBe(1);
    const b = run(cam, 2, input());
    expect(b[b.length - 1]!.x).toBeCloseTo(a[a.length - 1]!.x, 6);
    expect(cam.info().t).toBeCloseTo(24, 1);
    cam.hold(null);
    const c = run(cam, 2, input());
    expect(Math.abs(c[c.length - 1]!.x - b[b.length - 1]!.x)).toBeGreaterThan(1e-4);
  });

  it('starts each visit at the front of the loop', () => {
    const cam = new WatchCamera();
    run(cam, 40, input());
    expect(cam.info().t).toBeGreaterThan(30);
    run(cam, LEAVE_S + 0.2, input({ watching: false }));
    run(cam, 1 / 60, input());
    expect(cam.info().t).toBeLessThan(0.05);
  });
});
