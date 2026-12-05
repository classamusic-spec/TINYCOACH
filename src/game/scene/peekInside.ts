/**
 * b11 (Mallow's house, track "interior"): the peek inside — the camera and the roof. One hook in
 * WorldDirector.updateCamera bends the view's framing (as the time-lapse's does, timelapseCamera.ts) and one in its
 * update moves the cottage's lid (props.ts `COTTAGE_LID`).
 *
 * - **The camera** eases to a calm three-quarter view above the cottage, from the room's back (houseRoom.ts PEEK_AZ),
 *   looking down PEEK_EL_DEG, the room in the middle of the free band the peek's controls leave (`band`): the whole round
 *   room fits its height and width. It doesn't follow Mallow while it frames the house (the follow eases out, so
 *   nothing jumps). **Reduced motion:** a cut there and back, no glide.
 * - **The roof** lifts straight up, then tilts aside like a toy's lid (the chimney with it), leaning away from the
 *   camera beyond the far wall, once the room inside is built (`ready`). On close it settles back, then the camera eases
 *   home. **Reduced motion:** a cut — the lid is off, then on again, never in between.
 *
 * Pure path math (unit tested) and a small timeline class; no allocation per frame.
 */
import { COTTAGE_SCALE, COTTAGE_YAW, HOUSE } from '@/game/world/layout';
import { PEEK_AZ } from '@/game/world/houseRoom';

/** How steeply the peek looks down (degrees): steep enough to see the floor over the near wall. */
export const PEEK_EL_DEG = 64;
/** The point it looks at, in the cottage's frame (its middle, a little above the floor), and its height above the ground. */
export const PEEK_AIM_Y = 0.5;
/** The room's size as the framing fits it (the cottage's frame): its width across, and its height on screen. */
export const PEEK_FIT = { width: 1.22, height: 1.42 } as const;
/** How much of the band's height and width the room fills. */
export const PEEK_SHARE = { height: 0.94, width: 0.96 } as const;
/** The lid's timeline (seconds): lifting off, settling back; and the wait before it lifts (the camera under way). */
export const PEEK_T = { lift: 1.15, settle: 0.85, wait: 0.35 } as const;
/** The camera lets go once the lid is this far down again (it settles while the camera starts home). */
export const PEEK_RELEASE = 0.4;
/** How fast Home's follow eases out and back (per second). */
export const PEEK_FOLLOW_RATE = 3.2;
/**
 * The lid's rest-to-lifted move (the cottage's frame): straight up `rise` first, then out beyond the far wall by `out`
 * toward `side` radians round from straight away from the camera, up to `up` in all, tilted `tilt` radians away.
 */
export const LID_MOVE = { rise: 0.42, up: 0.62, out: 0.7, side: -0.12, tilt: 0.8 } as const;

export interface PeekBand {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : Number.isFinite(x) ? x : 0);
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** The whole screen, when the controls haven't said where they are. */
export const FULL_BAND: PeekBand = { top: 0.12, bottom: 0.78, left: 0, right: 1 };

/** The lid's offset from where it rests (the cottage's frame) `t` (0…1) through its lift: position and tilt. */
export interface LidPose {
  x: number;
  y: number;
  z: number;
  /** Tilt (radians) about the horizontal axis across its way out (its top leans away from the camera). */
  tilt: number;
  /** The way out (radians round from the door, the cottage's frame). */
  dir: number;
}

export function lidPose(t: number, out: LidPose): LidPose {
  const p = clamp01(t);
  const a = smooth(p / 0.5);
  const b = smooth((p - 0.32) / 0.68);
  const dir = PEEK_AZ + Math.PI + LID_MOVE.side;
  const r = LID_MOVE.out * b;
  out.dir = dir;
  out.x = Math.sin(dir) * r;
  out.z = Math.cos(dir) * r;
  out.y = LID_MOVE.rise * a + (LID_MOVE.up - LID_MOVE.rise) * b;
  out.tilt = LID_MOVE.tilt * b;
  return out;
}

/** The peek's framing for this screen: the camera's distance from the aim point, and where the aim lands (0..1). */
export interface PeekShot {
  dist: number;
  fx: number;
  fy: number;
}

export function peekShot(aspect: number, fovDeg: number, band: PeekBand | null, out: PeekShot): PeekShot {
  const b = band ?? FULL_BAND;
  const t = Math.tan(rad(fovDeg) / 2);
  const bh = Math.max(0.2, b.bottom - b.top);
  const bw = Math.max(0.2, b.right - b.left);
  const H = PEEK_FIT.height * COTTAGE_SCALE;
  const W = PEEK_FIT.width * COTTAGE_SCALE;
  const byH = H / (PEEK_SHARE.height * bh * 2 * t);
  const byW = W / (PEEK_SHARE.width * bw * 2 * t * Math.max(0.3, aspect));
  out.dist = Math.min(30, Math.max(byH, byW, 2.4));
  out.fx = (b.left + b.right) / 2;
  out.fy = b.top + bh * 0.5;
  return out;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** The point the peek looks at (world), for the cottage's spot (written into `out`). */
export function peekAim(groundY: number, out: Vec3): Vec3 {
  out.x = HOUSE.x;
  out.y = groundY + PEEK_AIM_Y * COTTAGE_SCALE;
  out.z = HOUSE.z;
  return out;
}

/** The way from the aim point to the camera (a unit vector, written into `out`). */
export function peekDir(out: Vec3): Vec3 {
  const yaw = COTTAGE_YAW + PEEK_AZ;
  const el = rad(PEEK_EL_DEG);
  out.x = Math.sin(yaw) * Math.cos(el);
  out.y = Math.sin(el);
  out.z = Math.cos(yaw) * Math.cos(el);
  return out;
}

export interface PeekDrive {
  /** The person is looking inside (the peek's store, and nothing stops it here). */
  open: boolean;
  /** The room inside is built (the lid waits for it). */
  ready: boolean;
  reduced: boolean;
  band: PeekBand | null;
  /** The ground under the cottage (world y). */
  groundY: number;
}

export class PeekInside {
  /** Wanted open this frame. */
  open = false;
  /** The lid's lift: 0 on … 1 off. */
  lift = 0;
  /** 1 while the camera frames the house, 0 otherwise. */
  weight = 0;
  /** True on the frame the camera must jump there or back (reduced motion): the director skips its glide. */
  snap = false;
  /** Times it has opened (diagnostics). */
  opens = 0;
  private follow = 1;
  private wait = 0;
  private ready = false;
  private reduced = false;
  private band: PeekBand | null = null;
  private groundY = 0;
  private wasWeight = 0;
  private readonly shot: PeekShot = { dist: 6, fx: 0.5, fy: 0.5 };
  private readonly aim: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly dir: Vec3 = { x: 0, y: 0, z: 0 };
  readonly lid: LidPose = { x: 0, y: 0, z: 0, tilt: 0, dir: 0 };

  /** Once a frame, before the director moves anything (peekBridge.ts). */
  drive(d: PeekDrive): void {
    if (d.open && !this.open) {
      this.opens += 1;
      this.wait = PEEK_T.wait;
    }
    this.open = d.open;
    this.ready = d.ready;
    this.reduced = d.reduced;
    this.band = d.band;
    this.groundY = d.groundY;
  }

  /** The lid's timeline and the camera's weight (WorldDirector.update, once a frame). */
  update(dt: number): void {
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 0.1) : 0;
    if (this.open) {
      this.wait = Math.max(0, this.wait - step);
      if (this.ready && (this.reduced || this.wait <= 0)) this.lift = this.reduced ? 1 : Math.min(1, this.lift + step / PEEK_T.lift);
    } else {
      this.lift = this.reduced ? 0 : Math.max(0, this.lift - step / PEEK_T.settle);
    }
    const w = this.open || this.lift > PEEK_RELEASE ? 1 : 0;
    this.snap = this.reduced && w !== this.wasWeight;
    this.wasWeight = w;
    this.weight = w;
    // Home's follow eases out while the house is framed, and back after (a cut under reduced motion)
    const want = w > 0 ? 0 : 1;
    this.follow = this.reduced ? want : this.follow + (want - this.follow) * (1 - Math.exp(-step * PEEK_FOLLOW_RATE));
    lidPose(this.lift, this.lid);
  }

  /** The house framed, or the lid still off: Mallow drawn inside, the smoke and the winter cap off, no face fade. */
  get active(): boolean {
    return this.open || this.lift > 0;
  }

  /** Bend this frame's framing (target, offset from it, lens focus: changed in place). */
  shape(input: { aspect: number }, fovDeg: number, target: Vec3, offset: Vec3, lens: { x: number; y: number }): void {
    if (this.weight <= 0) return;
    const s = peekShot(input.aspect, fovDeg, this.band, this.shot);
    const aim = peekAim(this.groundY, this.aim);
    const dir = peekDir(this.dir);
    target.x = aim.x;
    target.y = aim.y;
    target.z = aim.z;
    offset.x = dir.x * s.dist;
    offset.y = dir.y * s.dist;
    offset.z = dir.z * s.dist;
    lens.x = s.fx;
    lens.y = s.fy;
  }

  /** How much of Home's follow (the companion) to keep: none while the house is framed (eased, never a jump). */
  followShare(): number {
    return this.follow;
  }

  info() {
    return { open: this.open, lift: +this.lift.toFixed(3), weight: this.weight, ready: this.ready, dist: +this.shot.dist.toFixed(3), lens: { x: +this.shot.fx.toFixed(3), y: +this.shot.fy.toFixed(3) }, opens: this.opens };
  }
}
