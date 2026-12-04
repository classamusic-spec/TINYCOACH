/**
 * The monthly time-lapse's camera (batch b7, marks track): while the island replays a month, the camera looks at the
 * whole island from a little higher than Home, so every mark can be seen arriving. One hook in
 * WorldDirector.updateCamera bends the view's framing, as Watch mode's drift does (watchCamera.ts).
 *
 * - **Cuts, never sweeps in or out.** The time-lapse opens and closes behind a soft veil (features/marks), and the
 *   camera jumps there and back while it is up (`snap`): no glide across the island.
 * - **The drift.** While the month plays, a slow turn round the front (from −TL_AZ_SWING_DEG to +TL_AZ_SWING_DEG) and
 *   a gentle push in. **Calm mode** (low stimulation) and **reduced motion**: a still view, no sweep.
 * - **Framing.** The island fills the screen's width on a phone held upright (its far rims just past the edges as it
 *   turns) and the middle of the view on wide screens; the companion is wherever it is (the camera doesn't follow).
 *
 * Pure path math (unit tested); no allocation per frame.
 */

/** How steeply it looks down (degrees): phones a little more, so the tall screen holds more of the lawn. */
export const TL_EL_DEG = { portrait: 47, wide: 34 } as const;
/** The drift's turn either side of the front (degrees) over the whole replay. */
export const TL_AZ_SWING_DEG = 9;
/** The point it looks at: the island's middle, a little toward the front lawn. */
export const TL_AIM = { x: 0, y: 0.2, z: 0.3 } as const;
/** The island's half-width it fits across the screen (phones crop the far rims a little), and its height on screen. */
export const TL_HALF_W = { portrait: 2.55, wide: 3.75 } as const;
export const TL_HEIGHT = 5.2;
export const TL_HEIGHT_SHARE = 0.62;
/**
 * Where the island's middle sits on screen (0..1, y from the top): phones, the middle with the day counter above; wide
 * screens, left of the middle, so the end card docks in the right-hand column (as Home's panel does) and covers none of it.
 */
export const TL_LENS = { portrait: { x: 0.5, y: 0.47 }, wide: { x: 0.4, y: 0.52 } } as const;

const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : Number.isFinite(x) ? x : 0);
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** The camera's distance from the aim point for this screen (the island fits its width and the middle of its height). */
export function timelapseDistance(aspect: number, fovDeg: number): number {
  const t = Math.tan(rad(fovDeg) / 2);
  const portrait = aspect < 0.95;
  const byWidth = (portrait ? TL_HALF_W.portrait : TL_HALF_W.wide) / (t * Math.max(0.3, aspect));
  const byHeight = TL_HEIGHT / (2 * TL_HEIGHT_SHARE * t);
  return Math.min(32, Math.max(byWidth, byHeight));
}

export interface TimelapsePose {
  /** Round the island (radians; 0 = the front). */
  az: number;
  /** Looking down (radians). */
  el: number;
  dist: number;
}

/** The pose `progress` (0..1) through the replay. `still`: Calm mode or reduced motion (no sweep). */
export function timelapsePose(progress: number, aspect: number, fovDeg: number, still: boolean, out: TimelapsePose): TimelapsePose {
  const portrait = aspect < 0.95;
  const p = clamp01(progress);
  out.az = still ? 0 : rad(TL_AZ_SWING_DEG) * Math.sin((p - 0.5) * Math.PI);
  out.el = rad(portrait ? TL_EL_DEG.portrait : TL_EL_DEG.wide);
  out.dist = timelapseDistance(aspect, fovDeg) * (still ? 1 : 1.035 - 0.035 * ease(p));
  return out;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export class TimelapseCamera {
  /** 1 while it frames the island, 0 otherwise (it only ever cuts). */
  weight = 0;
  /** True on the frame the camera must jump there or back (the director skips its glide). */
  snap = false;
  private on = false;
  private snapN = 0;
  private lastSnap = 0;
  private progress = 0;
  private calm = false;
  private readonly pose: TimelapsePose = { az: 0, el: 0, dist: 0 };

  /** From the time-lapse (marksBridge.ts, once a frame): framing or not, the cut count, how far it has played, calm. */
  drive(on: boolean, snap: number, progress: number, calm: boolean): void {
    this.on = on;
    this.snapN = snap;
    this.progress = progress;
    this.calm = calm;
  }

  /** Bend this frame's framing (target, offset from it, lens focus: changed in place). */
  shape(input: { aspect: number; reduced: boolean }, fovDeg: number, target: Vec3, offset: Vec3, lens: { x: number; y: number }): void {
    this.snap = this.snapN !== this.lastSnap;
    this.lastSnap = this.snapN;
    this.weight = this.on ? 1 : 0;
    if (!this.on) return;
    const portrait = input.aspect < 0.95;
    const p = timelapsePose(this.progress, input.aspect, fovDeg, this.calm || input.reduced, this.pose);
    target.x = TL_AIM.x;
    target.y = TL_AIM.y;
    target.z = TL_AIM.z;
    const c = Math.cos(p.el) * p.dist;
    offset.x = Math.sin(p.az) * c;
    offset.y = Math.sin(p.el) * p.dist;
    offset.z = Math.cos(p.az) * c;
    const l = portrait ? TL_LENS.portrait : TL_LENS.wide;
    lens.x = l.x;
    lens.y = l.y;
  }

  /** How much of Home's follow (the companion) to keep: none while it frames the island. */
  followShare(): number {
    return this.weight > 0 ? 0 : 1;
  }

  info() {
    return { on: this.on, weight: this.weight, progress: +this.progress.toFixed(3), az: +((this.pose.az * 180) / Math.PI).toFixed(2), el: +((this.pose.el * 180) / Math.PI).toFixed(2), dist: +this.pose.dist.toFixed(3) };
  }
}
