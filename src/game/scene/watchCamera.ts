/**
 * Watch mode's camera (flavor pass, watch track): while the interface is away, the camera drifts slowly around the
 * island, like looking into an aquarium. Pure path math (unit tested) and a small blender that bends the director's
 * Home framing from one hook in WorldDirector.updateCamera, the way the opening shot does (introCamera.ts).
 *
 * - **The drift.** A loop of WATCH_LOOP_S (96 s): a small orbit (±22° around the front, once per loop) and a slow
 *   rise and fall of the pitch (±3.5°, twice per loop). Both repeat a whole number of times per loop, so the loop has
 *   no seam. The swing is scaled down for a far camera (the big forms), so the camera itself never moves faster than
 *   WATCH_MAX_SPEED (0.3 world units a second: slower than the companion's own walk, 0.31–0.44).
 * - **Low stimulation** (Calm mode): a 120 s loop and 60% of each swing. **Reduced motion:** still, a calm wide view;
 *   entering and leaving cut instead of gliding, as every framing does under reduced motion.
 * - **Framing.** The companion loosely, in the middle of the screen (the interface is gone), with more island around
 *   it than Home shows: it takes about a sixth of the view's height. The follow anchor (cameraFit.ts `followStep`)
 *   keeps running with a looser tuning and is only partly applied, so the camera strolls along instead of chasing.
 * - **In and out.** Entering eases over at least ENTER_S (6 s), longer when Home's framing is far from Watch's, so the
 *   glide in is never faster than ENTER_SPEED (the companion's top pace); leaving eases over LEAVE_S (2.5 s: the person
 *   asked for the interface back). A cinematic takes over at once (evolutions wait for Watch mode to end, so that's only
 *   a safety net).
 *
 * No three.js objects are created per frame.
 */
import type { FollowTuning } from './cameraFit';
import { fitDistance } from './cameraFit';

/** Seconds per loop of the drift, and with low stimulation (slower). */
export const WATCH_LOOP_S = 96;
export const WATCH_LOOP_CALM_S = 120;
/** The orbit's swing either side of the front, and the pitch's rise and fall (degrees). */
export const AZ_SWING_DEG = 22;
export const EL_SWING_DEG = 3.5;
/** Low stimulation: this share of each swing. */
export const CALM_SWING = 0.6;
/** The camera itself never moves faster than this (world units per second; the companion walks at 0.31–0.44). */
export const WATCH_MAX_SPEED = 0.3;
/** How steeply the camera looks down at rest (degrees): phones look down more, so the island fills the tall screen. */
export const EL_BASE_DEG = { portrait: 24, wide: 19 } as const;
/**
 * The share of the view's height the companion takes (Home: about a fifth on phones, 30% on wide screens). Wide screens
 * stay a little closer than phones: the whole island still fits across, and fewer of the floating rocks around it come
 * into frame (each is its own draw call).
 */
export const FRAME_SHARE = { portrait: 0.17, wide: 0.25 } as const;
/** The camera's distance stays inside this range (world units). */
export const DIST_RANGE: readonly [number, number] = [6.5, 15];
/** Where the companion sits on screen (0..1, y from the top): the middle, a little low, with sky above. */
export const WATCH_LENS = { portrait: { x: 0.5, y: 0.56 }, wide: { x: 0.5, y: 0.55 } } as const;
/** The aim point's height on the companion (share of its height). */
export const AIM_SHARE = 0.5;
/** Seconds to ease into Watch's framing (at least), and back out of it. */
export const ENTER_S = 6;
export const LEAVE_S = 2.5;
/** The glide into Watch's framing is never faster than this (world units a second: the companion's top pace). */
export const ENTER_SPEED = 0.45;
/** The vertical field of view of the Home shot (WorldDirector VIEW_SHOTS.home). */
const FOV_DEG = 30;
/** Watch's follow: a wider dead zone and slower pans than Home's (cameraFit.ts FOLLOW / FOLLOW_WIDE). */
export const WATCH_FOLLOW: FollowTuning = { deadZone: 0.35, rate: 3, settleAfter: 2, settleRate: 0.35, settleSlack: 0.1 };
export const WATCH_FOLLOW_WIDE: FollowTuning = { deadZone: 0.9, rate: 2.5, settleAfter: 2.5, settleRate: 0.3, settleSlack: 0.45 };
/** How much of the follow anchor's walk the camera takes in Watch mode (Home takes all of it). */
export const FOLLOW_SHARE = { portrait: 0.85, wide: 0.6 } as const;

const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : Number.isFinite(x) ? x : 0);
/** Smoothstep: still at both ends, so the framing leaves gently and lands softly. */
export const easeWatch = (w: number) => {
  const x = clamp01(w);
  return x * x * (3 - 2 * x);
};
/** Wrap an angle to (−π, π]. */
const wrap = (a: number) => {
  let x = a % TAU;
  if (x <= -Math.PI) x += TAU;
  else if (x > Math.PI) x -= TAU;
  return x;
};

export interface DriftOptions {
  /** A phone held upright (aspect < 0.95). */
  portrait: boolean;
  /** The companion's height (world units, its form's scale applied). */
  height: number;
  /** Low stimulation's share of each swing (1 = full, CALM_SWING = calm). */
  swing?: number;
}

/** One point of the drift, relative to the aim point (the companion, loosely). */
export interface WatchPose {
  /** Around the island (radians; 0 = the Home camera's front, + toward +x). */
  az: number;
  /** Looking down (radians). */
  el: number;
  /** From the aim point (world units). */
  dist: number;
  /** The aim point's height above the companion's feet (world units). */
  aimY: number;
}

/** The camera's distance for a companion this tall: it takes FRAME_SHARE of the view's height. */
export function watchDistance(height: number, portrait: boolean): number {
  const d = fitDistance(Math.max(0.5, height), portrait ? FRAME_SHARE.portrait : FRAME_SHARE.wide, FOV_DEG);
  return Math.min(DIST_RANGE[1], Math.max(DIST_RANGE[0], d));
}

/**
 * The share of the full swing a camera this far away may take, so that it never moves faster than WATCH_MAX_SPEED on
 * the normal loop (the calm loop is slower and swings less, so it stays slower still). The speed's upper bound: the
 * orbit and the pitch at their fastest together.
 */
export function swingFit(dist: number, elBase: number): number {
  const w = TAU / WATCH_LOOP_S;
  const az = rad(AZ_SWING_DEG) * Math.cos(elBase - rad(EL_SWING_DEG));
  const el = 2 * rad(EL_SWING_DEG);
  const peak = dist * w * Math.hypot(az, el);
  return peak > WATCH_MAX_SPEED ? WATCH_MAX_SPEED / peak : 1;
}

/** The drift at `phase` (radians through the loop: 0 … 2π, then again). Pure; writes into and returns `out`. */
export function watchPose(phase: number, o: DriftOptions, out: WatchPose): WatchPose {
  const elBase = rad(o.portrait ? EL_BASE_DEG.portrait : EL_BASE_DEG.wide);
  const dist = watchDistance(o.height, o.portrait);
  const k = (o.swing ?? 1) * swingFit(dist, elBase);
  const u = Number.isFinite(phase) ? phase : 0;
  out.az = rad(AZ_SWING_DEG) * k * Math.sin(u);
  out.el = elBase + rad(EL_SWING_DEG) * k * Math.sin(2 * u + 1.1);
  out.dist = dist;
  out.aimY = Math.max(0.5, o.height) * AIM_SHARE;
  return out;
}

/** Where the camera stands for a pose (aim point at the origin's height `aimY`; x/z around the aim point). */
export function poseToOffset<T extends { x: number; y: number; z: number }>(p: WatchPose, out: T): T {
  const c = Math.cos(p.el) * p.dist;
  out.x = Math.sin(p.az) * c;
  out.y = Math.sin(p.el) * p.dist;
  out.z = Math.cos(p.az) * c;
  return out;
}

/** What the blender reads each frame (a structural subset of DirectorInput). */
export interface WatchCamInput {
  watching?: boolean;
  view: string;
  reduced: boolean;
  lowStim?: boolean;
  aspect: number;
  /** A cinematic is starting or playing (any truthy value: the director passes its own input as it is). */
  cinematic: unknown;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/**
 * Bends the Home framing toward Watch's drift. The director calls `shape` once per frame, after its own Home framing
 * and before the cinematic and the camera's glide, then asks for the follow tuning and share.
 */
export class WatchCamera {
  /** How far over to Watch's framing (eased 0..1; 0 = Home exactly). */
  weight = 0;
  /** The linear weight (moves at 1/ENTER_S or 1/LEAVE_S per second). */
  private w = 0;
  /** Radians through the loop. */
  private phase = 0;
  /** The current swing share (eases between 1 and CALM_SWING if low stimulation changes mid-watch). */
  private swing = 1;
  private loopS = WATCH_LOOP_S;
  private portrait = true;
  /** QA: hold the drift at this many seconds into the loop (stills), null = play. */
  private frozen: number | null = null;
  private readonly pose: WatchPose = { az: 0, el: 0, dist: 0, aimY: 0 };
  private readonly opts: DriftOptions = { portrait: true, height: 1, swing: 1 };

  /**
   * Bend this frame's Home framing (target, offset from it, lens focus; all changed in place) toward Watch's.
   * `height` is the companion's height (its form's scale applied).
   */
  shape(dt: number, input: WatchCamInput, height: number, target: Vec3, offset: Vec3, lens: { x: number; y: number }): void {
    const step = Math.min(0.1, Math.max(0, Number.isFinite(dt) ? dt : 0));
    const cinematic = !!input.cinematic;
    const on = !!input.watching && input.view === 'home' && !cinematic;
    this.portrait = input.aspect < 0.95;
    if (!on && this.w <= 0) {
      // Home as it is; the next visit starts at the front of the loop again
      this.weight = 0;
      this.phase = 0;
      return;
    }
    // the loop: slower with low stimulation; the swing eases over (never a jump if Calm mode changes mid-watch)
    const calm = !!input.lowStim;
    this.loopS = calm ? WATCH_LOOP_CALM_S : WATCH_LOOP_S;
    this.swing += ((calm ? CALM_SWING : 1) - this.swing) * (1 - Math.exp(-step / 2));
    if (this.frozen !== null) this.phase = (TAU * this.frozen) / this.loopS;
    else if (on && !input.reduced) this.phase = (this.phase + (step * TAU) / this.loopS) % TAU;

    const o = this.opts;
    o.portrait = this.portrait;
    o.height = height;
    // reduced motion: no swing at all (a still, calm wide view)
    o.swing = input.reduced ? 0 : this.swing;
    const p = watchPose(this.phase, o, this.pose);

    if (cinematic) this.w = 0;
    else if (input.reduced) this.w = on ? 1 : 0;
    else if (on) {
      // Entering glides no faster than ENTER_SPEED: a long way from Home's framing (a wide screen's close-up) takes
      // longer than ENTER_S (smoothstep's steepest slope is 1.5, at the middle).
      const gap = Math.hypot(Math.sin(p.az) * Math.cos(p.el) * p.dist - target.x - offset.x, p.aimY + Math.sin(p.el) * p.dist - target.y - offset.y, Math.cos(p.az) * Math.cos(p.el) * p.dist - target.z - offset.z);
      this.w = Math.min(1, this.w + step * Math.min(1 / ENTER_S, ENTER_SPEED / Math.max(1e-6, 1.5 * gap)));
    } else this.w = Math.max(0, this.w - step / LEAVE_S);
    this.weight = easeWatch(this.w);
    if (this.weight <= 0) {
      this.phase = 0;
      return;
    }
    const e = this.weight;
    // the offset, blended around the aim point (distance in log space, angles along the short way round)
    const r0 = Math.hypot(offset.x, offset.y, offset.z);
    if (r0 > 1e-6) {
      const el0 = Math.asin(Math.max(-1, Math.min(1, offset.y / r0)));
      const az0 = Math.atan2(offset.x, offset.z);
      const r = r0 * Math.pow(p.dist / r0, e);
      const el = el0 + (p.el - el0) * e;
      const az = az0 + wrap(p.az - az0) * e;
      const c = Math.cos(el) * r;
      offset.x = Math.sin(az) * c;
      offset.y = Math.sin(el) * r;
      offset.z = Math.cos(az) * c;
    }
    target.x *= 1 - e;
    target.z *= 1 - e;
    target.y += (p.aimY - target.y) * e;
    const l = this.portrait ? WATCH_LENS.portrait : WATCH_LENS.wide;
    lens.x += (l.x - lens.x) * e;
    lens.y += (l.y - lens.y) * e;
  }

  /** The follow tuning while Watch's framing shows (null: the view's own). */
  followTuning(portrait: boolean): FollowTuning | null {
    return this.weight > 0 ? (portrait ? WATCH_FOLLOW : WATCH_FOLLOW_WIDE) : null;
  }

  /** How much of the follow anchor to apply (1 on Home; less in Watch mode, eased with the framing). */
  followShare(portrait: boolean): number {
    const share = portrait ? FOLLOW_SHARE.portrait : FOLLOW_SHARE.wide;
    return 1 + (share - 1) * this.weight;
  }

  /** QA (`setState('watchT=…')`): hold the drift this many seconds into its loop (stills); `null` plays it again. */
  hold(seconds: number | null): void {
    this.frozen = seconds === null || !Number.isFinite(seconds) ? null : Math.max(0, seconds);
  }

  /** Diagnostics: the blend, how far through the loop, and the pose (degrees). */
  info() {
    const p = this.pose;
    return {
      weight: Number(this.weight.toFixed(3)),
      loopS: this.loopS,
      t: Number(((this.phase / TAU) * this.loopS).toFixed(2)),
      az: Number(((p.az * 180) / Math.PI).toFixed(2)),
      el: Number(((p.el * 180) / Math.PI).toFixed(2)),
      dist: Number(p.dist.toFixed(3)),
      held: this.frozen !== null,
    };
  }
}
