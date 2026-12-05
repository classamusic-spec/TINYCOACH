/**
 * "Show me on the island" — the camera side (plants; the request store and resolvers are in islandFocus.ts, which any
 * screen may import). When a page asks to see a thing (a habit's plant, explore's finds), Home's camera — or the
 * Island screen's — frames it, holds it for about FOCUS_HOLD seconds, then lets go and glides back.
 *
 * - The shot: from outside the island, looking in at the spot from its own side, swung toward the front so the island
 *   stands behind it; close enough that the thing and a little ground around it fill part of the free band the UI
 *   leaves (Home: between the HUD and the Today sheet or panel; the Island screen: above its sheet).
 * - It is the director's ordinary glide that carries the camera there and back; under reduced motion every framing
 *   snaps, so this is a cut. Home's follow (the companion) steps aside while it holds (`active`).
 * - Never during a cinematic, the first-run tour or Watch mode; leaving the screen it started on lets go. A request
 *   that can't be shown within STALE_MS (nothing there, another screen) is dropped, so nothing moves later by surprise.
 * - Letting go clears the request (`setIslandFocus(null)`), so asking again is a new request.
 * - moment (b4 r2): the companion never blocks it. When the framing starts, a stroll under way stops, and it tries
 *   the thing's own view first, then views turned a little either way (`AVOID_TURNS`), and keeps the cheapest: the
 *   companion out of the picture (off the thing, off all but a sliver of the screen), never under the lens, and the
 *   glide there never close by it nor (wide screens) its face under the care dock. The look leads that glide (and the
 *   one back), so the companion slips out of the frame while still small. If no view clears it, it steps aside first
 *   (`takeAside`: the nearest walkable spot outside the frame, briskly) and the camera waits ASIDE_WAIT before it
 *   glides. On wide screens the thing sits a little left of the band's middle, clear of the care dock.
 *
 * No per-frame allocation: one shot vector pair and one screen-focus object are reused (the clear view is worked out
 * once, when a framing starts).
 */
import * as THREE from 'three';
import { groundHeight } from '@/game/world/island';
import { walkable, type Obstacle, type WalkMap } from '@/game/world/walkMap';
import { insideProp, sightBlockedTo, type SightRock } from '@/game/world/sightBounds';
import { isWatching } from '@/features/watch/watchStore';
import { resolveFocus, setIslandFocus, useIslandFocus, type FocusTarget, type IslandFocus } from './islandFocus';

/** How long a framing holds before it lets go (seconds). */
export const FOCUS_HOLD = 6;
/** A request that couldn't be shown within this long (ms) is dropped. */
export const STALE_MS = 4000;
/** The shot looks down this much (radians, ≈ 29°). */
const ELEVATION = 0.5;
/**
 * Small targets (a find): b4 r3 (moment) frames them lower (≈ 35°, was 52°: the top half of the shot was bare lawn), so
 * the find and its neighbours — rim stones, the pond, a post — fill the shot; where a rock or a prop stands in the way
 * from there, a steeper view is taken (`SMALL_UPS`, judged by the line of sight to the find itself).
 */
const SMALL_ELEVATION = 0.62;
/** (b4 r3) Small targets: the look-downs tried above SMALL_ELEVATION (radians), gentlest first. */
const SMALL_UPS = [0, 0.28, 0.56, 0.73] as const;

/** (b4 r3) Small targets fill a little more of the screen (the frame circle's share of its height: phones, wide). */
const SMALL_SHARE = { portrait: 0.3, wide: 0.34 } as const;
/** (b4 r3) A view whose line of sight to the find runs through a rock or a prop costs this much. */
const SIGHT_COST = 2.5;
/** (b4 r3) Where a find is looked at for that line of sight: this far above its ground (about its top). */
export const FIND_SIGHT_Y = 0.04;
/** (b4 r3) The last stretch of that line of sight that is the find itself (world units). */
export const FIND_SIGHT_KEEP = 0.05;

/** The free band the UI leaves (normalized 0..1, y from the top), as stageStore publishes it. */
export interface FocusBand {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

/** moment (b4 r2): the companion as a framing sees it — its ground position, height and body reach. */
export interface FramePet {
  x: number;
  y: number;
  z: number;
  h: number;
  /** Its body's reach, and its crown's (leaves, ears, crystals: the widest span above the body). */
  r: number;
  crown?: number;
  /** How fast it steps aside (world units per second). */
  speed?: number;
}

export interface FocusFrameInput {
  view: string;
  portrait: boolean;
  band: FocusBand | null;
  /** The view's field of view (degrees). */
  fov: number;
  /** moment (b4 r2): the view's aspect, the companion, and the camera now (its position, its aim, its screen focus). */
  aspect?: number;
  pet?: FramePet | null;
  from?: { pos: THREE.Vector3; aim: THREE.Vector3; focus: { x: number; y: number } } | null;
  /** moment (b4 r2): what stands on the island (the walk map's obstacles), so the camera never stands in a crown. */
  obstacles?: readonly Pick<Obstacle, 'x' | 'z' | 'r' | 'rTop' | 'top' | 'crown'>[] | null;
  /** (b4 r3, moment) The island's small rocks (rim and stepping stones, world/sightBounds.ts): a find is seen past them. */
  rocks?: readonly SightRock[] | null;
}

/** Extra turns tried (radians) when the companion (or a crown) stands in the thing's own view: smallest first. */
export const AVOID_TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4] as const;
/**
 * (b4 r3, moment) Small targets in a crowded corner (a woodland pine, a grove crystal beside them): the turns tried
 * after AVOID_TURNS, round to the far side, each dearer by its size.
 */
const SMALL_TURNS: readonly number[] = [...AVOID_TURNS, 1.75, -1.75, 2.1, -2.1, 2.45, -2.45, Math.PI];
/** Then the same turns from higher up (radians more look-down), never past STEEPEST. */
const STEEPER = 0.32;
const STEEPEST = 1.35;
/** The glide there may not bring the companion closer than this to the lens (it would fill the view as it passes). */
const PASS_CLEAR = 2.6;
/** On wide screens, the care dock stands along the free band's right edge (this share of the screen's width). */
export const DOCK_W = 0.085;
/**
 * The look leads the glide for this long (seconds) after a framing starts or lets go: the camera turns to the thing
 * (or back to the companion) quickly and then travels, so the companion slips out of the frame while it is still far
 * away and small, never sweeping past the lens or under the care dock. `LOOK_RATE` is that turn's pace (1/s).
 */
export const LEAD_S = 1.3;
export const LOOK_RATE = 6;
/** The director's ordinary glide pace (1/s), for working out the way there. */
const GLIDE_RATE = 2.2;
/**
 * When no view clears the companion, it steps aside first: the camera waits at least this long (seconds) before it
 * glides — longer for a longer walk (until it has nearly got there), never past ASIDE_WAIT_MAX.
 */
export const ASIDE_WAIT = 1.2;
export const ASIDE_WAIT_MAX = 2;
/** A view costing this much or more (the companion over a twentieth of the screen, say) asks it to step aside. */
const ASIDE_COST = 0.3;
/** Where it may step aside to: these distances from where it stands (world units), sixteen ways round each. */
const ASIDE_RINGS: readonly number[] = [0.7, 1.0, 1.3, 1.6, 1.9, 2.2, 2.6];
/** b10: and, when none of those is out of the frame, these, forty-eight ways round (see `takeAside`). */
const ASIDE_RINGS_FINE: readonly number[] = [0.7, 0.85, 1.0, 1.15, 1.3, 1.45, 1.6, 1.75, 1.9, 2.05, 2.2, 2.4, 2.6];
const NO_BAND: FocusBand = { top: 0.08, bottom: 0.92, left: 0, right: 1 };

/**
 * moment (b4 r2): where world points land on screen (0..1, y down) for a camera at `aim + offset` looking at `aim`,
 * the aim lens-shifted to (fx, fy) — the director's projection (WorldDirector.applyLensShift) in closed form. Reused
 * vectors: no allocation.
 */
export class ShotProjector {
  readonly cam = new THREE.Vector3();
  private readonly f = new THREE.Vector3();
  private readonly r = new THREE.Vector3();
  private readonly u = new THREE.Vector3();
  private fx = 0.5;
  private fy = 0.5;
  private tanV = 0.27;
  private aspect = 1;
  readonly p = { x: 0, y: 0, depth: 0 };

  set(aim: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number, fovDeg: number, aspect: number): this {
    return this.look(this.cam.copy(aim).add(offset), aim, fx, fy, fovDeg, aspect);
  }

  /** A camera at `cam` (copied) looking at `aim`. */
  look(cam: { x: number; y: number; z: number }, aim: { x: number; y: number; z: number }, fx: number, fy: number, fovDeg: number, aspect: number): this {
    this.cam.set(cam.x, cam.y, cam.z);
    this.f.set(aim.x - cam.x, aim.y - cam.y, aim.z - cam.z).normalize();
    this.r.set(-this.f.z, 0, this.f.x).normalize();
    this.u.crossVectors(this.r, this.f);
    this.fx = fx;
    this.fy = fy;
    this.tanV = Math.tan(THREE.MathUtils.degToRad(fovDeg / 2));
    this.aspect = aspect;
    return this;
  }

  project(x: number, y: number, z: number): { x: number; y: number; depth: number } {
    const vx = x - this.cam.x;
    const vy = y - this.cam.y;
    const vz = z - this.cam.z;
    const p = this.p;
    p.depth = vx * this.f.x + vy * this.f.y + vz * this.f.z;
    const d = Math.max(1e-3, p.depth);
    const nx = (vx * this.r.x + vy * this.r.y + vz * this.r.z) / (d * this.tanV * this.aspect) + (2 * this.fx - 1);
    const ny = (vx * this.u.x + vy * this.u.y + vz * this.u.z) / (d * this.tanV) + (1 - 2 * this.fy);
    p.x = (nx + 1) / 2;
    p.y = (1 - ny) / 2;
    return p;
  }

  /** The companion's box on screen (feet to crown, side to side); false when it is behind the camera. */
  petBox(pet: FramePet, out: FocusBand): boolean {
    out.left = Infinity;
    out.right = -Infinity;
    out.top = Infinity;
    out.bottom = -Infinity;
    let seen = false;
    for (let i = 0; i < 4; i += 1) {
      const k = i === 0 ? 0 : i === 1 ? 0.5 : i === 2 ? 0.8 : 1;
      const reach = i < 2 ? pet.r : Math.max(pet.r, pet.crown ?? 0);
      for (let side = -1; side <= 1; side += 2) {
        const p = this.project(pet.x + this.r.x * reach * side, pet.y + pet.h * k, pet.z + this.r.z * reach * side);
        if (p.depth < 0.15) continue;
        seen = true;
        out.left = Math.min(out.left, p.x);
        out.right = Math.max(out.right, p.x);
        out.top = Math.min(out.top, p.y);
        out.bottom = Math.max(out.bottom, p.y);
      }
    }
    return seen;
  }
}

/** The obstacles' ground heights, worked out once per walk map (it is rebuilt rarely). */
let groundOf: readonly unknown[] | null = null;
let groundAt = new Float32Array(0);
function obstacleGround(obstacles: NonNullable<FocusFrameInput['obstacles']>): Float32Array {
  if (groundOf !== obstacles) {
    groundOf = obstacles;
    groundAt = new Float32Array(obstacles.length);
    for (let i = 0; i < obstacles.length; i += 1) groundAt[i] = groundHeight(obstacles[i]!.x, obstacles[i]!.z);
  }
  return groundAt;
}

/**
 * moment (b4 r2): is the point (x, y, z) inside something standing on the island — its body (up to 0.75 high) or its
 * crown (above, up to its top)? Index `skipNear` keeps the thing's own spot out of it (a find under a bench).
 */
function insideScenery(obstacles: NonNullable<FocusFrameInput['obstacles']>, ground: Float32Array, x: number, y: number, z: number, margin = 0): boolean {
  for (let j = 0; j < obstacles.length; j += 1) {
    const ob = obstacles[j]!;
    const reach = Math.max(ob.r, ob.rTop) + margin;
    if (Math.abs(x - ob.x) > reach || Math.abs(z - ob.z) > reach) continue;
    // (b4 r3, moment: crowns as measured per height band and side — sightBounds.ts — not their widest reach all round)
    if (insideProp(ob, ground[j]!, x, y, z, margin)) return true;
  }
  return false;
}

/** Distance from point `p` to the segment a→b. */
function segmentDistance(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, px: number, py: number, pz: number): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const len2 = abx * abx + aby * aby + abz * abz;
  const t = len2 > 1e-9 ? Math.max(0, Math.min(1, ((px - a.x) * abx + (py - a.y) * aby + (pz - a.z) * abz) / len2)) : 0;
  return Math.hypot(a.x + abx * t - px, a.y + aby * t - py, a.z + abz * t - pz);
}

/**
 * Pure: the camera's aim, offset and screen focus to show `t` (no three.js state beyond the output vectors). The aim
 * is a little above the ground at the spot; the offset points from it to the camera.
 */
export function focusShot(t: FocusTarget, o: FocusFrameInput, aim: THREE.Vector3, offset: THREE.Vector3, screen: { x: number; y: number }): void {
  const gy = t.y ?? groundHeight(t.x, t.z);
  aim.set(t.x, gy + t.r * 0.42, t.z);
  // outward from the island's centre, swung toward the front (+z) by up to ~36°, so the island stands behind it
  const d = Math.hypot(t.x, t.z);
  const out = d < 0.3 ? Math.PI / 2 : Math.atan2(t.z, t.x);
  let diff = Math.PI / 2 - out;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  const az = out + Math.max(-1.05, Math.min(1.05, diff)) * 0.6 + (t.turn ?? 0);
  // how much of the screen the free band offers, and where its middle is
  let fx: number;
  let fy: number;
  let bandH: number;
  if (o.view === 'home' && o.band) {
    // (moment, b4 r2: wide screens keep it clear of the care dock along the band's right edge)
    fx = o.portrait ? (o.band.left + o.band.right) / 2 : o.band.left + (o.band.right - DOCK_W - o.band.left) / 2;
    fy = o.band.top + (o.band.bottom - o.band.top) * 0.55;
    bandH = Math.max(0.15, o.band.bottom - o.band.top);
  } else if (o.view === 'garden') {
    // the Island screen: phones show the world above the sheet (its top ~40% of the height), wide screens left of it
    fx = o.portrait ? 0.5 : 0.36;
    fy = o.portrait ? 0.21 : 0.48;
    bandH = o.portrait ? 0.38 : 0.84;
  } else {
    fx = o.portrait ? 0.5 : 0.4;
    fy = o.portrait ? 0.36 : 0.5;
    bandH = o.portrait ? 0.4 : 0.8;
  }
  // close enough to see it plainly, with a little of the island around it: its framing circle (2r: the thing, its
  // tag, some ground) fills about a quarter of the screen's height, never more than the band offers (a tall plant in
  // bloom stops at the far limit)
  // (b4 r3, moment: small things — a find — fill a little more of it)
  const share = Math.min(t.r < 0.3 ? (o.portrait ? SMALL_SHARE.portrait : SMALL_SHARE.wide) : o.portrait ? 0.24 : 0.28, bandH * 0.8);
  // (small things — a find, r 0.2 — may come closer than 3.2, never nearer than 2; a plant's frame is wider than that)
  const near = THREE.MathUtils.clamp(t.r * 6, 2, 3.2);
  const dist = THREE.MathUtils.clamp((2 * t.r) / (2 * share * Math.tan(THREE.MathUtils.degToRad(o.fov / 2))), near, 9);
  // (small things sit among stems, under a bench, by the rim stones: they're seen from higher up, looking down past
  // whatever stands beside them)
  const elev = t.elev ?? (t.r < 0.3 ? SMALL_ELEVATION : ELEVATION);
  offset.set(Math.cos(az) * Math.cos(elev), Math.sin(elev), Math.sin(az) * Math.cos(elev)).multiplyScalar(dist);
  screen.x = fx;
  screen.y = fy;
}

export class IslandFocusCamera {
  /** A framing is being held (Home's follow steps aside). */
  active = false;
  private n = -1;
  private req: IslandFocus | null = null;
  private askedAt = 0;
  private target: FocusTarget | null = null;
  private view = '';
  private held = 0;
  private readonly aim = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly shot = { x: 0.5, y: 0.5 };
  private readonly out = { x: 0.5, y: 0.5 };
  /** moment (b4 r2): the extra turn (and look-down) that keeps the companion and the crowns out of this framing, and
   * whether it must step aside. */
  private turn = 0;
  private up = 0;
  private needsAside = false;
  private asideGiven = false;
  private readonly tryT: FocusTarget = { x: 0, z: 0, r: 0.3 };
  private readonly proj = new ShotProjector();
  private readonly box: FocusBand = { top: 0, bottom: 0, left: 0, right: 0 };
  private readonly mid = new THREE.Vector3();
  private readonly midAim = new THREE.Vector3();
  private lastIn: FocusFrameInput | null = null;
  /** Seconds since a framing last started or let go (the look leads the glide for LEAD_S). */
  private since = 99;
  /** A framing has just started (the director stops a stroll under way: `takeStart`). */
  private started = false;
  /** The companion steps aside first: the framing waits this long yet (seconds). */
  private wait = 0;

  /**
   * Once a frame from WorldDirector.updateCamera: while a framing holds, replaces the view's target, offset and screen
   * focus (mutated in place; returns the screen focus, a reused object). Otherwise hands the inputs back.
   */
  frame(dt: number, o: FocusFrameInput & { cinematic: boolean; tour: boolean }, target: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number): { x: number; y: number } {
    const st = useIslandFocus.getState();
    if (st.n !== this.n) {
      // a new request (or the page cleared it: let go)
      if (this.n >= 0 || st.focus) {
        this.req = st.focus;
        this.askedAt = st.at;
        this.target = null;
        this.active = false;
        this.held = 0;
      }
      this.n = st.n;
    }
    const can = (o.view === 'home' || o.view === 'garden') && !o.cinematic && !o.tour && !isWatching();
    if (this.req && !this.active) {
      if (Date.now() - this.askedAt > STALE_MS) this.letGo();
      else if (can) {
        this.target = resolveFocus(this.req);
        if (this.target) {
          this.active = true;
          this.held = 0;
          this.view = o.view;
          // (moment, b4 r2: a view the companion doesn't stand in, worked out once as the framing starts)
          this.turn = this.clearView(this.target, o);
          this.asideGiven = false;
          this.lastIn = o;
          this.since = 0;
          this.started = true;
          this.wait = this.needsAside ? ASIDE_WAIT : 0;
        }
      }
    }
    this.since += dt;
    if (this.active && this.wait > 0) {
      // (the companion stepping aside first: the camera stays a moment, then glides, the look leading)
      this.wait -= dt;
      this.since = 0;
      if (!can || o.view !== this.view) this.letGo();
    } else if (this.active) {
      this.held += dt;
      if (!can || o.view !== this.view || this.held >= (this.req?.hold ?? FOCUS_HOLD)) {
        this.letGo();
        this.since = 0;
      }
    }
    this.out.x = fx;
    this.out.y = fy;
    if (!this.active || !this.target || this.wait > 0) return this.out;
    focusShot(this.turned(this.target, this.turn, this.up), o, this.aim, this.offset, this.shot);
    target.copy(this.aim);
    offset.copy(this.offset);
    this.out.x = this.shot.x;
    this.out.y = this.shot.y;
    return this.out;
  }

  /** The target with an extra turn on top of its own view (a reused object). */
  private turned(t: FocusTarget, d: number, up = 0): FocusTarget {
    const s = this.tryT;
    s.x = t.x;
    s.z = t.z;
    s.r = t.r;
    if (t.y === undefined) delete s.y;
    else s.y = t.y;
    if (up > 0) s.elev = Math.min(STEEPEST, (t.elev ?? (t.r < 0.3 ? SMALL_ELEVATION : ELEVATION)) + up);
    else if (t.elev === undefined) delete s.elev;
    else s.elev = t.elev;
    s.turn = (t.turn ?? 0) + d;
    return s;
  }

  /**
   * moment (b4 r2): the scenery's cost in a framing: the camera standing inside a crown or a prop (6: a wall of leaves
   * fills the view — never chosen while anything else will do), the line of sight through one on the way to the thing
   * (1.5; its own spot excepted — a find under the bench is seen past the bench), and crowns filling a good part of the
   * frame (a dark mass of leaves or trunk in a corner: their share of the screen past a twelfth, × 3, at most 1.2).
   */
  private sceneryCost(o: FocusFrameInput, t: FocusTarget): number {
    const obs = o.obstacles;
    if (!obs || !obs.length) return 0;
    const ground = obstacleGround(obs);
    const cx = this.aim.x + this.offset.x;
    const cy = this.aim.y + this.offset.y;
    const cz = this.aim.z + this.offset.z;
    if (insideScenery(obs, ground, cx, cy, cz, 0.15)) return 6;
    let cost = 0;
    for (let i = 1; i < 24; i += 1) {
      const k = i / 24;
      const x = cx + (this.aim.x - cx) * k;
      const z = cz + (this.aim.z - cz) * k;
      if (Math.hypot(x - t.x, z - t.z) < 0.35) break;
      if (insideScenery(obs, ground, x, cy + (this.aim.y - cy) * k, z)) {
        cost += 1.5;
        break;
      }
    }
    const aspect = o.aspect ?? (o.portrait ? 0.46 : 1.6);
    const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
    this.proj.set(this.aim, this.offset, this.shot.x, this.shot.y, o.fov, aspect);
    let cover = 0;
    for (let j = 0; j < obs.length; j += 1) {
      const ob = obs[j]!;
      if (ob.rTop <= 0 || ob.top < 1.2) continue;
      const p = this.proj.project(ob.x, ground[j]! + (0.75 + ob.top) / 2, ob.z);
      if (p.depth < 0.2) continue;
      const ry = Math.max(ob.rTop, (ob.top - 0.75) / 2) / (p.depth * tanV) / 2;
      const rx = ry / aspect;
      const w = Math.max(0, Math.min(p.x + rx, 1) - Math.max(p.x - rx, 0));
      const h = Math.max(0, Math.min(p.y + ry, 1) - Math.max(p.y - ry, 0));
      cover += w * h * 0.785;
    }
    return cost + Math.min(1.2, Math.max(0, cover - 0.08) * 3);
  }

  /**
   * (b4 r3, moment) A small thing (a find) must be seen, not just its spot: the line of sight from the camera to the find
   * itself (a little above its ground) through the island's small rocks and the props (world/sightBounds.ts). Big
   * targets (a plant) keep the scenery check above.
   */
  private sightCost(o: FocusFrameInput, t: FocusTarget): number {
    if (t.r >= 0.3 || (!o.rocks?.length && !o.obstacles?.length)) return 0;
    const cam = this.proj.cam.copy(this.aim).add(this.offset);
    const gy = t.y ?? groundHeight(t.x, t.z);
    this.findAt.set(t.x, gy + FIND_SIGHT_Y, t.z);
    return sightBlockedTo(cam, this.findAt, o.rocks ?? [], o.obstacles ?? [], FIND_SIGHT_KEEP) ? SIGHT_COST : 0;
  }
  private readonly findAt = new THREE.Vector3();

  /**
   * moment (b4 r2): the companion's cost in a framing (0: clear). It counts when it stands over the thing on screen
   * (2), when it covers more than a sliver of the screen (its share of it, × 4: the band and the strip under the HUD
   * alike), when the camera would stand right by it (3), and when the glide there would bring it close to the lens or
   * (wide screens) under the care dock.
   */
  private petCost(o: FocusFrameInput, pet: FramePet): number {
    const aspect = o.aspect ?? (o.portrait ? 0.46 : 1.6);
    const band = o.view === 'home' && o.band ? o.band : NO_BAND;
    let cost = 0;
    const box = this.box;
    this.proj.set(this.aim, this.offset, this.shot.x, this.shot.y, o.fov, aspect);
    // (the camera itself right by it: its body fills the view, whatever the box says)
    const cam = this.proj.cam;
    if (Math.hypot(cam.x - pet.x, cam.z - pet.z) < Math.max(pet.r, pet.crown ?? 0) + 0.6 && cam.y < pet.y + pet.h + 0.8) cost += 3;
    if (this.proj.petBox(pet, box)) {
      const w = Math.max(0, Math.min(box.right, 1) - Math.max(box.left, 0));
      const h = Math.max(0, Math.min(box.bottom, 1) - Math.max(box.top, 0));
      const share = w * h;
      if (share > 0.03) cost += share * 5;
      // the thing itself: its framing circle on screen, never less than a fifth of the band's height across
      const ry = Math.max(0.1, (band.bottom - band.top) * 0.12);
      const rx = ry / aspect;
      if (box.left < this.shot.x + rx && box.right > this.shot.x - rx && box.top < this.shot.y + ry && box.bottom > this.shot.y - ry) cost += 2;
    }
    const from = o.from;
    if (from) {
      // the glide there: the director moves the camera and its aim along straight lines
      const end = this.proj.cam;
      const d = segmentDistance(from.pos, end, pet.x, pet.y + pet.h * 0.5, pet.z);
      if (d < PASS_CLEAR) cost += (PASS_CLEAR - d) * 1.5;
      const under = this.underDock(o, pet, aspect);
      if (under > 0) cost += 0.3 + under;
    }
    return cost;
  }

  /**
   * moment (b4 r2): wide screens — how long (seconds) the companion's face would sit under the care dock (the column
   * along the band's right edge) on the glide from the camera now to this framing, as the director runs it (the look
   * leading), sampled a tenth of a second at a time from its start. 0 on phones (no dock column there).
   */
  private underDock(o: FocusFrameInput, pet: FramePet, aspect: number, walkFrom?: { x: number; z: number }): number {
    const from = o.from;
    if (!from || o.portrait || o.view !== 'home' || !o.band) return 0;
    this.proj.set(this.aim, this.offset, this.shot.x, this.shot.y, o.fov, aspect);
    const ex = this.proj.cam.x;
    const ey = this.proj.cam.y;
    const ez = this.proj.cam.z;
    // (a little margin either side of the dock's column: a quick sweep past it still reads)
    const dockL = o.band.right - DOCK_W - 0.02;
    const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
    // (stepping aside: it turns, then walks there from `walkFrom` while the camera waits, then the camera glides)
    const wait = walkFrom ? ASIDE_WAIT : 0;
    const walkLen = walkFrom ? Math.max(1e-3, Math.hypot(pet.x - walkFrom.x, pet.z - walkFrom.z)) : 1;
    const speed = pet.speed ?? 0.6;
    let under = 0;
    for (let t = 0; t <= wait + LEAD_S + 1e-6; t += 0.05) {
      const tg = Math.max(0, t - wait);
      const kp = 1 - Math.exp(-GLIDE_RATE * tg);
      const kl = 1 - Math.exp(-LOOK_RATE * tg);
      this.mid.set(from.pos.x + (ex - from.pos.x) * kp, from.pos.y + (ey - from.pos.y) * kp, from.pos.z + (ez - from.pos.z) * kp);
      this.midAim.copy(from.aim).lerp(this.aim, kl);
      const fx = from.focus.x + (this.shot.x - from.focus.x) * kl;
      const fy = from.focus.y + (this.shot.y - from.focus.y) * kl;
      const w = walkFrom ? Math.min(1, (Math.max(0, t - 0.3) * speed) / walkLen) : 1;
      const px = walkFrom ? walkFrom.x + (pet.x - walkFrom.x) * w : pet.x;
      const pz = walkFrom ? walkFrom.z + (pet.z - walkFrom.z) * w : pet.z;
      const p = this.proj.look(this.mid, this.midAim, fx, fy, o.fov, aspect).project(px, pet.y + pet.h * 0.72, pz);
      if (p.depth < 0.15) continue;
      const half = pet.r / (p.depth * tanV * aspect) / 2;
      if (p.x + half > dockL && p.x - half < o.band.right && p.y > o.band.top && p.y < o.band.bottom) under += 0.05;
    }
    this.proj.set(this.aim, this.offset, this.shot.x, this.shot.y, o.fov, aspect);
    return under;
  }

  /** moment (b4 r2): the turn (radians) whose framing keeps the companion clear; asks it to step aside if none does. */
  private clearView(t: FocusTarget, o: FocusFrameInput): number {
    this.needsAside = false;
    this.up = 0;
    this.sightOk = true;
    const pet = o.pet;
    if (!pet && !o.obstacles?.length) return 0;
    let best = 0;
    let bestUp = 0;
    let bestCost = Infinity;
    // (b4 r3, moment: a find is framed lower, then from higher up where a rock or a prop stands in its way)
    const small = t.r < 0.3;
    const ups: readonly number[] = small ? SMALL_UPS : [0, STEEPER];
    const turns: readonly number[] = small ? SMALL_TURNS : AVOID_TURNS;
    search: for (const up of ups) {
      for (const d of turns) {
        // (b4 r3: the cheap parts first; a view that can't beat the best so far skips the costly ones)
        let cost = Math.abs(d) * 0.25 + (up > 0 ? (small ? up : 0.4) : 0);
        if (cost >= bestCost - 1e-6) continue;
        focusShot(this.turned(t, d, up), o, this.aim, this.offset, this.shot);
        cost += pet ? this.petCost(o, pet) : 0;
        if (cost < bestCost - 1e-6) cost += this.sceneryCost(o, t);
        if (cost < bestCost - 1e-6) cost += this.sightCost(o, t);
        if (cost < bestCost - 1e-6) {
          bestCost = cost;
          best = d;
          bestUp = up;
        }
        // (its own view, already clear)
        if (d === 0 && up === 0 && cost < 0.05) break search;
      }
    }
    this.up = bestUp;
    focusShot(this.turned(t, best, bestUp), o, this.aim, this.offset, this.shot);
    this.needsAside = !!pet && this.petCost(o, pet) >= ASIDE_COST;
    // (b4 r3, QA) the chosen view's line of sight to a find is clear of rocks and props
    this.sightOk = this.sightCost(o, t) === 0;
    return best;
  }

  /**
   * moment (b4 r2): once per framing, when no view cleared the companion: where it steps aside to — a walkable spot
   * (on the walk map, not under the lens nor by the thing), the nearest wholly outside the frame whose face never
   * sweeps under the care dock as the camera glides over (wide screens); failing that, the nearest outside the frame;
   * failing that, the one that leaves the least of it on screen. Null otherwise. A few dozen spots, once, never per
   * frame.
   */
  takeAside(map: Pick<WalkMap, 'obstacles' | 'body' | 'crown' | 'crownMax'>, pet: FramePet): { x: number; z: number; face: number } | null {
    if (!this.active || !this.needsAside || this.asideGiven || !this.target || !this.lastIn) return null;
    this.asideGiven = true;
    const o = this.lastIn;
    const aspect = o.aspect ?? (o.portrait ? 0.46 : 1.6);
    focusShot(this.turned(this.target, this.turn, this.up), o, this.aim, this.offset, this.shot);
    this.proj.set(this.aim, this.offset, this.shot.x, this.shot.y, o.fov, aspect);
    const camX = this.proj.cam.x;
    const camZ = this.proj.cam.z;
    const at: FramePet = { ...pet };
    const reach = Math.max(pet.r, pet.crown ?? 0);
    // the best so far: [rank (0 out of the frame and clear of the dock, 1 out of the frame, 2 the least on screen), its
    // measure (distance; dock time then distance; share on screen), x, z]
    // (written by `consider` below: declared wide so the checks after it see what it found)
    let best = null as [number, number, number, number] | null;
    const target = this.target;
    const consider = (d: number, a: number) => {
      const x = pet.x + Math.sin(a) * d;
      const z = pet.z + Math.cos(a) * d;
      if (!walkable(map, x, z)) return;
      // (never under the lens, never by the thing itself)
      if (Math.hypot(camX - x, camZ - z) < reach + 0.6 || Math.hypot(target.x - x, target.z - z) < reach + 0.35) return;
      at.x = x;
      at.z = z;
      at.y = groundHeight(x, z);
      const b = this.box;
      const seen = this.proj.petBox(at, b);
      const share = seen ? Math.max(0, Math.min(b.right, 1) - Math.max(b.left, 0)) * Math.max(0, Math.min(b.bottom, 1) - Math.max(b.top, 0)) : 0;
      const out = !seen || b.right < -0.03 || b.left > 1.03 || b.bottom < -0.03 || b.top > 1.03;
      let rank = 2;
      let measure = share * 10 + d * 0.1;
      if (out) {
        // (wide screens: standing there, its face never sweeps under the care dock as the camera glides over)
        const dock = o.portrait ? 0 : this.underDock(o, at, aspect, pet);
        rank = dock > 0 ? 1 : 0;
        measure = dock * 10 + d;
      }
      if (!best || rank < best[0] || (rank === best[0] && measure < best[1] - 1e-9)) best = [rank, measure, x, z];
    };
    for (const d of ASIDE_RINGS) for (let k = 0; k < 16; k += 1) consider(d, (k / 16) * Math.PI * 2);
    // b10 (Mallow's house): where the lawn beside it is narrow (the bigger cottage and its week bed stand right of
    // home), sixteen ways round can all miss the strip that is out of the frame: before settling for a spot on screen,
    // it looks again between them and between the rings (once, and only then)
    if (!best || best[0] === 2) for (const d of ASIDE_RINGS_FINE) for (let k = 0; k < 48; k += 1) if (k % 3 !== 0 || !ASIDE_RINGS.includes(d)) consider(d, (k / 48) * Math.PI * 2);
    if (!best) return null;
    // the camera waits until it has nearly got there (its little turn, then the walk), never past ASIDE_WAIT_MAX
    const walk = 0.3 + Math.hypot(best[2] - pet.x, best[3] - pet.z) / Math.max(0.1, pet.speed ?? 0.6);
    this.wait = Math.max(this.wait, Math.min(ASIDE_WAIT_MAX, walk - 0.45));
    return { x: best[2], z: best[3], face: Math.atan2(this.target.x - best[2], this.target.z - best[3]) };
  }

  /** Let go: the camera glides back, and the request is cleared so asking again is new. */
  private letGo(): void {
    this.active = false;
    this.req = null;
    this.target = null;
    this.held = 0;
    this.wait = 0;
    if (useIslandFocus.getState().focus) setIslandFocus(null);
    this.n = useIslandFocus.getState().n;
  }

  /** moment (b4 r2): true once when a framing has just started (a stroll under way stops where it is). */
  takeStart(): boolean {
    const s = this.started;
    this.started = false;
    return s;
  }

  /** moment (b4 r2): the look leads the glide now (just after a framing started or let go). */
  get leading(): boolean {
    return this.since < LEAD_S;
  }

  /**
   * (b4 r3, moment) The lawn's close-up clearing while a framing holds (world/lawnClear.ts): the thing's middle, and
   * how strongly the blades between the lens and it are mown — full once the camera is within 1.15× the framing's
   * distance, none past 2.6× (so nothing changes until the camera is close). A reused object.
   */
  lawn(camera: { x: number; y: number; z: number }): { x: number; y: number; z: number; w: number } {
    const l = this.lawnAt;
    l.w = 0;
    if (!this.active || !this.target || this.wait > 0) return l;
    const dist = this.offset.length();
    const now = Math.hypot(camera.x - this.aim.x, camera.y - this.aim.y, camera.z - this.aim.z);
    const x = Math.max(0, Math.min(1, (now - dist * 1.15) / (dist * 1.45)));
    l.x = this.aim.x;
    l.y = this.aim.y;
    l.z = this.aim.z;
    l.w = 1 - x * x * (3 - 2 * x);
    return l;
  }
  private readonly lawnAt = { x: 0, y: 0, z: 0, w: 0 };

  /** The request being held, and what it frames (null when nothing holds); no copies, for per-frame readers. */
  get heldRequest(): IslandFocus | null {
    return this.active ? this.req : null;
  }
  get heldTarget(): FocusTarget | null {
    return this.active ? this.target : null;
  }

  /**
   * (b4 r3, QA and tests) The framing this request holds (or will hold, once Mallow has stepped aside): writes its
   * target and offset; false when nothing is framed. No clock is advanced.
   */
  framing(target: THREE.Vector3, offset: THREE.Vector3): boolean {
    if (!this.active || !this.target || !this.lastIn) return false;
    focusShot(this.turned(this.target, this.turn, this.up), this.lastIn, target, offset, this.shot);
    return true;
  }

  /** (b4 r3, QA) The framing's line of sight to a find is clear (true for a plant or nothing). */
  private sightOk = true;

  /** QA / diagnostics. */
  info(): { active: boolean; request: IslandFocus | null; target: FocusTarget | null; held: number; turn: number; up: number; aside: boolean; sight: boolean } {
    return { active: this.active, request: this.req ? { ...this.req } : null, target: this.target ? { ...this.target } : null, held: +this.held.toFixed(2), turn: +this.turn.toFixed(2), up: +this.up.toFixed(2), aside: this.needsAside, sight: this.sightOk };
  }
}
