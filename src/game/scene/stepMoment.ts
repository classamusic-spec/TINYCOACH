/**
 * The tiny-step moment (moment batch, retention 3), the world side. A checked habit (`pet:react` 'step', from
 * habitService) on Home:
 *
 * | time | what happens |
 * |---|---|
 * | 0 – 0.22 s | Mallow stops where it is and turns to face you, quickly and off the ground (wander.ts `interrupt(true)`) |
 * | 0 – 1.0 s | a short glad beat, never the same twice in a row: a small hop, a pleased squint, a leaf wiggle (stepClips.ts) |
 * | 0.95 s | it turns a little toward the habit's plant (a three-quarter view at most) and waves; a short trail of sparkles crosses to it |
 * | 1.45 s | the plant grows: a growth pop to 1.4× and a small burst of leaves (world/rooted.ts `grow`), or its new stage pops up; a soft growth sound |
 * | 1.85 s | it turns back to you |
 * | 2.5 s | over; Mallow lingers a moment, then carries on (it may stroll over to the plant later: plantsBridge.ts) |
 *
 * The camera glances at the plant whenever it is small on screen or off the free band — on phones it always is (the
 * island is the hero there, the plant a few pixels): from 0.75 s it glides in close, so the plant stands about a seventh
 * of the screen's height (at least MIN_PLANT_SHARE, before the pop's stretch), seen from its own side of the island and
 * left of the care buttons; it holds through the pop and glides back by 2.25 s (1.5 s in all), the look leading both
 * ways (nothing between the plant and Mallow sweeps across the lens). The shot is chosen once,
 * when the glance starts (`plantShot`): a turn and a look-down angle whose line of sight is clear of props and of
 * Mallow, preferring one where Mallow (in the background) doesn't stand behind the plant.
 * The Today row's plant chip grows in time with the pop too (features/plants/PlantChip.tsx): the growth stays in view
 * where its row is on screen, also in Calm mode and under reduced motion, which never move the camera.
 *
 * Never blocking the next tap: a check during a moment starts a new beat at once (the next clip), the earlier plant
 * still pops on time, and only one glance runs (a quick series doesn't swing the camera about). Low stimulation (Calm
 * mode): the same beat at half the motion, no wave or sparkle trail, no camera glance, a gentler pop (1.2×) and a few
 * leaves.
 * Reduced motion: the face alone (happy eyes, a blush), no turn, no camera move, and the plant fades in a soft pulse.
 * Asleep: Mallow keeps sleeping (a sleepy stir) and the plant still grows, quietly. Not in Watch mode, a cinematic or
 * off Home (nothing to see there). No per-frame allocation: reused vectors.
 */
import * as THREE from 'three';
import { GLAD_CLIPS, STEP_STYLE, type StepClip } from '@/game/pet/stepClips';
import { wrapAngle } from '@/game/pet/wander';
import { groundHeight } from '@/game/world/island';
import type { Obstacle } from '@/game/world/walkMap';
import { plantTagAz } from '@/game/world/rooted';
import { gameEvents } from '@/game/core/events';
import { useStage } from './stageStore';
import { sound } from '@/sound/soundEngine';
import type { FocusBand } from './focusCamera';
import type { WorldDirector } from './WorldDirector';

/** The moment's timeline (seconds after the check). */
export const STEP_TIMES = { send: 0.95, trail: 1.13, pop: 1.45, back: 1.85, end: 2.5 } as const;
/** The camera glance (seconds): starts, eases in, holds through the pop, eases back: 1.5 s in all. */
export const GLANCE = { start: 0.75, in: 0.45, hold: 0.63, out: 0.42 } as const;
const GLANCE_LEN = GLANCE.in + GLANCE.hold + GLANCE.out;
/** Turning toward the plant stops at a three-quarter view (radians from facing you). */
const MAX_TOWARD = 0.85;
/**
 * b4 r2 (Rewards 3): the glance is a close shot of the plant. It stands about this share of the screen's height at rest
 * (the pop stretches it 1.4×); a plant shorter than MIN_PLANT_SHARE on screen, or off the free band, gets the glance.
 */
export const PLANT_SHARE = { portrait: 0.155, wide: 0.15 } as const;
export const MIN_PLANT_SHARE = 0.12;
/** The shot's distance limits (world units). */
const SHOT_NEAR = 1.2;
const SHOT_FAR = 6.5;
/** Look-down angles tried, gentlest first (radians: ≈ 37°, 49°, 62°): over the lawn's grass, never under the rim. */
const SHOT_ELEVS = [0.64, 0.86, 1.08] as const;
/** Extra turns tried around the shot's own direction (radians), smallest first. */
const SHOT_TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9] as const;
/** The plant's name tag reads best beside it: between these angles (radians) from the camera's side. */
const TAG_SIDE = [0.85, 2.0] as const;
/** From the view's direction the shot turns toward the plant's own side of the island by this share, at most SWING_MAX. */
const SWING_K = 0.55;
const SWING_MAX = 0.65;
/** Where the plant lands across the free band: phones keep it clear of the care button, wide screens of the care dock. */
const SHOT_X = { portrait: 0.47, wide: 0.42 } as const;
const SHOT_Y = 0.56;
const NO_BAND: FocusBand = { top: 0.08, bottom: 0.92, left: 0, right: 1 };
/** A check within this long of the last one is part of a quick series: no new glance (seconds). */
const SERIES_S = 1.2;
const TRAIL_S = 0.3;
const TRAIL_FLIGHT = 0.42;
const TRAIL_COLORS = ['#fff6c8', '#d8f5a8', '#ffffff'];

/** How the moment plays, from the settings and the companion right now. */
export type StepMode = 'full' | 'calm' | 'still' | 'asleep';

export function stepMode(o: { reduced: boolean; lowStim: boolean; asleep: boolean }): StepMode {
  return o.asleep ? 'asleep' : o.reduced ? 'still' : o.lowStim ? 'calm' : 'full';
}

/** The glad beat after `last` (never the same twice in a row; reduced motion: the pleased squint, the face alone). */
export function nextGladClip(last: StepClip | null, mode: StepMode): StepClip {
  if (mode === 'still') return 'squint';
  const i = last ? GLAD_CLIPS.indexOf(last) : -1;
  return GLAD_CLIPS[(i + 1) % GLAD_CLIPS.length]!;
}

/** The glance's weight at `t` seconds since it started (0 → 1 → 0, smooth). */
export function glanceWeight(t: number): number {
  if (t <= 0 || t >= GLANCE_LEN) return 0;
  const s = (x: number) => x * x * (3 - 2 * x);
  if (t < GLANCE.in) return s(t / GLANCE.in);
  if (t < GLANCE.in + GLANCE.hold) return 1;
  return 1 - s((t - GLANCE.in - GLANCE.hold) / GLANCE.out);
}

/**
 * Is a point (normalized screen x, y from the top, and its depth z) comfortably inside the free band? On phones the
 * care column covers the right edge, so it counts for less there.
 */
export function inBand(p: { x: number; y: number; z: number }, band: FocusBand | null, portrait: boolean): boolean {
  if (p.z >= 1) return false;
  const b = band ?? { top: 0.08, bottom: 0.92, left: 0, right: 1 };
  return p.x >= b.left + 0.06 && p.x <= b.right - (portrait ? 0.2 : 0.06) && p.y >= b.top + 0.04 && p.y <= b.bottom - 0.05;
}

/** What the glance reads from the director each frame (one object, reused: no per-frame allocation). */
export interface StepCameraInput {
  band: FocusBand | null;
  portrait: boolean;
  fov: number;
  aspect: number;
  /** What the director adds on top of the framing for the companion (its follow). */
  follow: THREE.Vector3;
  /** Mallow's ground position, its height (scaled) and its body's reach. */
  pet: THREE.Vector3;
  petHeight: number;
  petRadius: number;
  /** What stands on the island (the walk map's obstacles: props, trees, the cottage, the plants), for a clear view. */
  obstacles: readonly Pick<Obstacle, 'x' | 'z' | 'r' | 'rTop' | 'top'>[];
}

/** What `plantShot` needs: the plant, the view's direction, the screen, Mallow and what stands on the island. */
export interface PlantShotInput {
  plant: { x: number; z: number; top: number };
  /** Azimuth of the view's camera from its target (radians, atan2(x, z): 0 = in front, +z). */
  viewAz: number;
  portrait: boolean;
  band: FocusBand | null;
  fov: number;
  aspect: number;
  /** Mallow: ground position, height and body reach. */
  pet: { x: number; y: number; z: number; h: number; r: number };
  obstacles: readonly Pick<Obstacle, 'x' | 'z' | 'r' | 'rTop' | 'top'>[];
}

/** The close shot of a plant: aim (the plant's middle), the camera's offset from it, the plant's spot on screen. */
export interface PlantShot {
  aim: THREE.Vector3;
  offset: THREE.Vector3;
  fx: number;
  fy: number;
  /** A clear line of sight was found (else: the steepest look down). */
  clear: boolean;
  /** Mallow stands behind the plant on screen in this shot. */
  petBehind: boolean;
}

const sp = { x: 0, y: 0, depth: 0 };
const camV = new THREE.Vector3();
const fwdV = new THREE.Vector3();
const rightV = new THREE.Vector3();
const upV = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Where a world point lands (0..1, y down) for a camera at `cam` looking at `aim`, the aim lens-shifted to (fx, fy). */
function shotProject(px: number, py: number, pz: number, cam: THREE.Vector3, fx: number, fy: number, tanV: number, aspect: number): typeof sp {
  const vx = px - cam.x;
  const vy = py - cam.y;
  const vz = pz - cam.z;
  sp.depth = vx * fwdV.x + vy * fwdV.y + vz * fwdV.z;
  const d = Math.max(1e-3, sp.depth);
  const nx = (vx * rightV.x + vy * rightV.y + vz * rightV.z) / (d * tanV * aspect) + (2 * fx - 1);
  const ny = (vx * upV.x + vy * upV.y + vz * upV.z) / (d * tanV) + (1 - 2 * fy);
  sp.x = (nx + 1) / 2;
  sp.y = (1 - ny) / 2;
  return sp;
}

/** Does anything stand between the camera and the plant's middle: a prop, a crown, the ground, Mallow? */
/** The obstacles' ground heights, worked out once per walk map (it is rebuilt rarely): the line-of-sight test runs
 * thousands of times as a glance picks its view. */
let groundOf: readonly unknown[] | null = null;
let groundAt = new Float32Array(0);
/** The island's ground never rises above this (world units): higher up, no need to ask how high it is. */
const GROUND_TOP = 0.45;

function obstacleGround(obstacles: PlantShotInput['obstacles']): Float32Array {
  if (groundOf !== obstacles) {
    groundOf = obstacles;
    groundAt = new Float32Array(obstacles.length);
    for (let i = 0; i < obstacles.length; i += 1) groundAt[i] = groundHeight(obstacles[i]!.x, obstacles[i]!.z);
  }
  return groundAt;
}

function sightBlocked(cam: THREE.Vector3, aim: THREE.Vector3, o: PlantShotInput): boolean {
  const n = 32;
  const ground = obstacleGround(o.obstacles);
  // (from the lens itself: a camera inside a crown or a prop sees nothing)
  for (let i = 0; i < n; i += 1) {
    const s = i / n;
    const px = cam.x + (aim.x - cam.x) * s;
    const py = cam.y + (aim.y - cam.y) * s;
    const pz = cam.z + (aim.z - cam.z) * s;
    // (the plant itself, its tag and the ground at its feet are what we came to see)
    if (Math.hypot(px - o.plant.x, pz - o.plant.z) < 0.24) break;
    if (py < GROUND_TOP && py < groundHeight(px, pz) + 0.02) return true;
    const P = o.pet;
    if (py < P.y + P.h && Math.hypot(px - P.x, pz - P.z) < P.r) return true;
    for (let j = 0; j < o.obstacles.length; j += 1) {
      const ob = o.obstacles[j]!;
      const reach = Math.max(ob.r, ob.rTop);
      if (Math.abs(px - ob.x) > reach || Math.abs(pz - ob.z) > reach) continue;
      // (the plant's own walk-map footprint)
      if (Math.hypot(ob.x - o.plant.x, ob.z - o.plant.z) < 0.05) continue;
      const above = py - ground[j]!;
      if (above >= ob.top) continue;
      const r = above < 0.75 || ob.rTop <= 0 ? ob.r : ob.rTop;
      if (Math.hypot(px - ob.x, pz - ob.z) < r) return true;
    }
  }
  return false;
}

/**
 * b4 r2: the close shot of a plant for the tiny-step moment's glance (pure apart from its reused scratch vectors). The
 * camera turns from the view's direction part of the way toward the plant's own side of the island (so the island,
 * and often Mallow, stand behind it), comes close enough that the plant stands PLANT_SHARE of the screen's height, and
 * tries a few turns and look-down angles (gentlest first) for a line of sight clear of props and of Mallow, preferring
 * one where Mallow doesn't stand right behind the plant on screen. Writes `out` and returns it.
 */
export function plantShot(o: PlantShotInput, out: PlantShot): PlantShot {
  const gy = groundHeight(o.plant.x, o.plant.z);
  const h = Math.max(0.12, o.plant.top);
  out.aim.set(o.plant.x, gy + h * 0.5, o.plant.z);
  const b = o.band ?? NO_BAND;
  out.fx = b.left + (b.right - b.left) * (o.portrait ? SHOT_X.portrait : SHOT_X.wide);
  out.fy = b.top + (b.bottom - b.top) * SHOT_Y;
  const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
  const share = o.portrait ? PLANT_SHARE.portrait : PLANT_SHARE.wide;
  const azOut = Math.atan2(o.plant.x, o.plant.z);
  const base = o.viewAz + Math.max(-SWING_MAX, Math.min(SWING_MAX, wrapAngle(azOut - o.viewAz) * SWING_K));
  const tagAz = plantTagAz(o.plant.x, o.plant.z);
  let best = Infinity;
  out.clear = false;
  out.petBehind = false;
  for (let e = 0; e < SHOT_ELEVS.length; e += 1) {
    const elev = SHOT_ELEVS[e]!;
    // (a plant seen from above is foreshortened: come closer the steeper the look)
    const dist = Math.max(SHOT_NEAR, Math.min(SHOT_FAR, (h * Math.cos(elev)) / (2 * share * tanV)));
    for (let k = 0; k < SHOT_TURNS.length; k += 1) {
      const turn = SHOT_TURNS[k]!;
      const az = base + turn;
      // (its name tag beside it, not standing in front of it nor seen from behind)
      const tag = Math.abs(wrapAngle(az - tagAz));
      const tagCost = Math.max(0, TAG_SIDE[0] - tag) * 2.5 + Math.max(0, tag - TAG_SIDE[1]);
      const cheap = e * 1.5 + Math.abs(turn) * 1.2 + tagCost;
      // (no better than the view already found, whatever its line of sight: skip the costly part)
      if (cheap >= best) continue;
      camV.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)).multiplyScalar(dist).add(out.aim);
      if (sightBlocked(camV, out.aim, o)) continue;
      // is Mallow right behind the plant on screen? (its box against the plant's, the pop's stretch included)
      fwdV.copy(out.aim).sub(camV).normalize();
      rightV.crossVectors(fwdV, UP).normalize();
      upV.crossVectors(rightV, fwdV);
      const P = o.pet;
      let behind = false;
      const pb = shotProject(o.plant.x, gy, o.plant.z, camV, out.fx, out.fy, tanV, o.aspect);
      const plantBottom = pb.y;
      const plantTop = shotProject(o.plant.x, gy + h * 1.45, o.plant.z, camV, out.fx, out.fy, tanV, o.aspect).y;
      const half = (plantBottom - plantTop) * 0.6 + 0.02;
      const pp = shotProject(P.x, P.y + P.h * 0.5, P.z, camV, out.fx, out.fy, tanV, o.aspect);
      if (pp.depth > 0.1) {
        const petHalfH = (P.h * 0.5) / (pp.depth * tanV) / 2;
        const petHalfW = P.r / (pp.depth * tanV * o.aspect) / 2;
        behind = Math.abs(pp.x - out.fx) < petHalfW + half / o.aspect && pp.y + petHalfH > plantTop && pp.y - petHalfH < plantBottom;
      }
      const score = cheap + (behind ? 1 : 0);
      if (score < best) {
        best = score;
        out.offset.copy(camV).sub(out.aim);
        out.clear = true;
        out.petBehind = behind;
      }
    }
    if (out.clear && !out.petBehind && best < (e + 1) * 1.5) break;
  }
  if (!out.clear) {
    // nowhere clear: from right above it, the steepest look down
    const elev = SHOT_ELEVS[SHOT_ELEVS.length - 1]!;
    const dist = Math.max(SHOT_NEAR, Math.min(SHOT_FAR, (h * Math.cos(elev)) / (2 * share * tanV)));
    out.offset.set(Math.sin(base) * Math.cos(elev), Math.sin(elev), Math.cos(base) * Math.cos(elev)).multiplyScalar(dist);
  }
  return out;
}

interface Pop {
  habitId: string;
  stageUp: boolean;
  /** Moment time it pops at. */
  at: number;
}

export interface StepMomentHooks {
  /** A new stage the plant was keeping until now may show (plantsBridge's hold). */
  release: (habitId: string) => void;
  /** It grew: Home may say a line about it (plantsBridge → features/plants/tendState). */
  grew: (habitId: string, stageUp: boolean) => void;
}

export class StepMoment {
  /** Seconds since the last check's beat (−1: idle). */
  private t = -1;
  private mode: StepMode = 'full';
  private clip: StepClip | null = null;
  private lastClip: StepClip | null = null;
  /** The plant this beat waves to (the latest check's), and the timeline marks already passed. */
  private plantId: string | null = null;
  private sent = false;
  private trailUntil = -1;
  private turnedToward = false;
  private back = false;
  private readonly pops: Pop[] = [];
  /** Performance-clock seconds of the last check (a quick series doesn't glance again). */
  private lastCheck = -Infinity;
  /** The glance: active while its weight runs; `glanceT` seconds since it started. */
  glancing = false;
  /**
   * home (b4 r3): the moment is playing — from a check until it is over (`t` back to −1). WorldCanvas publishes it to the
   * stage store, and the open Today sheet rests at its peek until it ends (features/home/sheetRest.ts).
   */
  get active(): boolean {
    return this.t >= 0;
  }
  private glanceT = 0;
  private glanceDelay = 0;
  /** The plant the glance shows (its ground x, z and height), and its close shot (worked out when the glance starts). */
  private readonly glancePlant = { x: 0, z: 0, top: 0.3 };
  private readonly shot: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0.5, fy: 0.5, clear: true, petBehind: false };
  private shotReady = false;
  private readonly shotIn: PlantShotInput = {
    plant: { x: 0, z: 0, top: 0.3 },
    viewAz: 0,
    portrait: true,
    band: null,
    fov: 30,
    aspect: 1,
    pet: { x: 0, y: 0, z: 0, h: 1, r: 0.4 },
    obstacles: [],
  };
  /** The plant last shown in a moment (QA: its size on screen). */
  private lastPlant: string | null = null;
  /** Where the Home camera stood when the check came (the glance moves the real one away). */
  private readonly homeCam = new THREE.Vector3();
  private readonly out = { x: 0.5, y: 0.5 };
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  /** (QA) what happened last. */
  private stats = { beats: 0, pops: 0, glances: 0, last: null as null | { clip: StepClip | null; mode: StepMode; habitId: string | null; glance: boolean } };

  /** An Undo before the plant's pop: it doesn't grow after all. */
  private readonly offUndo: () => void;

  constructor(
    private readonly camera: THREE.Camera,
    private readonly hooks: StepMomentHooks,
  ) {
    this.offUndo = gameEvents.on('habit:undone', ({ habitId }) => {
      for (let i = this.pops.length - 1; i >= 0; i -= 1) if (this.pops[i]!.habitId === habitId) this.pops.splice(i, 1);
    });
  }

  dispose(): void {
    this.offUndo();
  }

  /** The check's beat (`pet:react` 'step'): Mallow stops, faces you and has a glad beat. Home only. */
  beat(d: WorldDirector, o: { reduced: boolean; lowStim: boolean; view: string; watching: boolean; cinematic: boolean }): void {
    // (the screen showing now: a check on another screen, with the world paused, never leaves a beat waiting for Home)
    if (o.view !== 'home' || useStage.getState().view !== 'home' || o.watching || o.cinematic) return;
    const asleep = d.pet.getBase() === 'sleep';
    this.mode = stepMode({ reduced: o.reduced, lowStim: o.lowStim, asleep });
    // (an earlier check's plant still pops when it was due: its time moves with the new beat's clock)
    if (this.t > 0) for (const p of this.pops) p.at = Math.max(0, p.at - this.t);
    this.t = 0;
    this.sent = false;
    this.turnedToward = false;
    this.back = false;
    this.trailUntil = -1;
    this.plantId = null;
    this.stats.beats += 1;
    if (!this.glancing) this.homeCam.copy(this.camera.position);
    if (this.mode === 'asleep') {
      // it keeps sleeping: a sleepy stir (touch's clip that plays while asleep)
      d.pet.play('sleepy');
      this.clip = null;
    } else {
      // (any reaction stops a stroll: it turns to you; this one quickly, off the ground)
      d.wander.interrupt(true);
      STEP_STYLE.amp = this.mode === 'still' ? 0 : this.mode === 'calm' ? 0.5 : 1;
      this.clip = nextGladClip(this.lastClip, this.mode);
      this.lastClip = this.clip;
      d.pet.play(this.clip);
      if (this.clip === 'leaf-wiggle') sound.play('pet_leaf_rustle');
    }
    this.stats.last = { clip: this.clip, mode: this.mode, habitId: null, glance: false };
  }

  /**
   * The check's plant (plantsBridge, the frame after the check): it grows at STEP_TIMES.pop; this beat waves to it,
   * and the camera glances at it when it isn't comfortably on screen. Without a beat (none on its way) it still grows,
   * quietly. Returns false when the habit has no plant on the island here.
   */
  plant(d: WorldDirector, habitId: string, stageUp: boolean, o: { band: FocusBand | null; portrait: boolean; tour: boolean; reduced: boolean; lowStim: boolean }): boolean {
    const p = d.islands.plants.where(habitId);
    if (!p) return false;
    const now = performance.now() / 1000;
    const series = now - this.lastCheck < SERIES_S;
    this.lastCheck = now;
    if (this.t < 0) {
      // no beat (asleep before it began, QA): the plant still grows, quietly, a beat from now
      this.mode = stepMode({ reduced: o.reduced, lowStim: o.lowStim, asleep: d.pet.getBase() === 'sleep' });
      this.t = 0;
      this.sent = true;
      this.back = true;
      this.turnedToward = false;
      this.clip = null;
    }
    this.pops.push({ habitId, stageUp, at: this.t + Math.max(0.05, STEP_TIMES.pop - this.t) });
    this.plantId = habitId;
    this.lastPlant = habitId;
    if (this.stats.last) this.stats.last.habitId = habitId;
    // the glance: whenever the plant is small on screen (b4 r2: phones always) or off the free band, the motion allows
    // it, and no glance (or quick series) is under way
    if (this.mode === 'full' && !o.tour && !this.glancing && !series && !this.planted(p, o.band, o.portrait)) {
      this.glancePlant.x = p.x;
      this.glancePlant.z = p.z;
      this.glancePlant.top = p.top;
      this.glancing = true;
      this.shotReady = false;
      this.glanceT = 0;
      this.glanceDelay = Math.max(0, GLANCE.start - this.t);
      this.stats.glances += 1;
      if (this.stats.last) this.stats.last.glance = true;
    }
    return true;
  }

  /** The plant is plainly in view now: its middle inside the free band, and at least MIN_PLANT_SHARE of the height. */
  private planted(p: { x: number; z: number; top: number }, band: FocusBand | null, portrait: boolean): boolean {
    const gy = groundHeight(p.x, p.z);
    const v = this.v1.set(p.x, gy + p.top * 0.5, p.z).project(this.camera);
    if (!inBand({ x: (v.x + 1) / 2, y: (1 - v.y) / 2, z: v.z }, band, portrait)) return false;
    return this.share(p.x, gy, p.z, p.top) >= MIN_PLANT_SHARE;
  }

  /** How much of the screen's height a plant `top` tall at (x, gy, z) stands, through the live camera. */
  private share(x: number, gy: number, z: number, top: number): number {
    const base = this.v1.set(x, gy, z).project(this.camera).y;
    const tip = this.v1.set(x, gy + top, z).project(this.camera).y;
    return Math.abs(tip - base) / 2;
  }

  /** Once a frame (WorldDirector.update, after the strolls): the wave, the trail, the pops, the turn back. */
  update(dt: number, d: WorldDirector, o: { view: string; reduced: boolean; lowStim?: boolean }): void {
    if (this.t < 0) return;
    if (o.view !== 'home') {
      // left Home mid-moment: what was due pops now where it stands (nothing to see), the camera lets go
      for (const pop of this.pops) this.popNow(d, pop, o, false);
      this.pops.length = 0;
      this.t = -1;
      this.glancing = false;
      return;
    }
    this.t += dt;
    const moves = this.mode === 'full';
    const plant = this.plantId ? d.islands.plants.where(this.plantId) : null;
    if (!this.sent && this.t >= STEP_TIMES.send) {
      this.sent = true;
      if (plant && moves) {
        // a three-quarter turn toward the plant at most (it never turns its back on you), a little lift and a wave
        const f = d.wander.frame;
        // (from where the Home camera stood: the glance is already on its way to the plant)
        const cam = this.homeCam;
        const toViewer = Math.atan2(cam.x - f.x, cam.z - f.z);
        const toPlant = Math.atan2(plant.x - f.x, plant.z - f.z);
        const off = wrapAngle(toPlant - toViewer);
        d.wander.faceToward(toViewer + Math.max(-MAX_TOWARD, Math.min(MAX_TOWARD, off)));
        d.pet.play('send');
        this.turnedToward = true;
        this.trailUntil = STEP_TIMES.trail + TRAIL_S;
      }
    }
    if (this.trailUntil > 0 && this.t >= STEP_TIMES.trail && this.t < this.trailUntil && plant) this.trail(d, plant);
    for (let i = this.pops.length - 1; i >= 0; i -= 1) {
      const pop = this.pops[i]!;
      if (this.t < pop.at) continue;
      this.pops.splice(i, 1);
      this.popNow(d, pop, o);
    }
    if (!this.back && this.t >= STEP_TIMES.back) {
      this.back = true;
      if (this.turnedToward) {
        d.wander.faceViewerQuick();
        d.pet.play('step-turn');
      }
    }
    // over (the glance ended by now too: 0.85 + 1.5 s; and when no camera drives it, it simply stops here)
    if (this.t >= STEP_TIMES.end && this.pops.length === 0) {
      this.t = -1;
      this.glancing = false;
    }
  }

  /** The plant grows now: its new stage pops up (the hold lets go), or a growth pop; a soft growth sound. */
  private popNow(d: WorldDirector, pop: Pop, o: { reduced: boolean; lowStim?: boolean }, heard = true): void {
    if (pop.stageUp) this.hooks.release(pop.habitId);
    else d.islands.plants.grow(pop.habitId, { reduced: o.reduced, lowStim: !!o.lowStim });
    if (heard && this.mode !== 'asleep') sound.play('plant_grow');
    this.stats.pops += 1;
    this.hooks.grew(pop.habitId, pop.stageUp);
  }

  /** One sparkle of the trail from Mallow's raised paw toward the plant (reused vectors). */
  private trail(d: WorldDirector, p: { x: number; z: number; top: number }): void {
    const P = d.pet.root.position;
    const from = this.v2.set(P.x, P.y + d.pet.height * 0.62, P.z);
    const vel = this.v3.set(p.x, groundHeight(p.x, p.z) + p.top * 0.7 + 0.05, p.z).sub(from).multiplyScalar(1 / TRAIL_FLIGHT);
    d.vfx.emit('sparkle', from, vel, { color: TRAIL_COLORS, size: 0.075, life: TRAIL_FLIGHT + 0.05 });
  }

  /**
   * WorldDirector.updateCamera, after "Show me on the island": while the glance runs, blend the view's framing toward
   * the plant's close shot (worked out once, as the glance starts: `plantShot`). `follow` is what the director adds on
   * top for the companion (the shot is aimed in that frame). Returns the screen focus (a reused object); the director
   * glides fast while `glancing`.
   */
  shapeCamera(
    dt: number,
    o: StepCameraInput,
    target: THREE.Vector3,
    offset: THREE.Vector3,
    fx: number,
    fy: number,
  ): { x: number; y: number } {
    this.out.x = fx;
    this.out.y = fy;
    if (!this.glancing) return this.out;
    if (this.glanceDelay > 0) {
      this.glanceDelay -= dt;
      return this.out;
    }
    this.glanceT += dt;
    if (this.glanceT >= GLANCE_LEN) {
      this.glancing = false;
      return this.out;
    }
    if (!this.shotReady) {
      const i = this.shotIn;
      i.plant.x = this.glancePlant.x;
      i.plant.z = this.glancePlant.z;
      i.plant.top = this.glancePlant.top;
      i.viewAz = Math.atan2(offset.x, offset.z);
      i.portrait = o.portrait;
      i.band = o.band;
      i.fov = o.fov;
      i.aspect = o.aspect;
      i.pet.x = o.pet.x;
      i.pet.y = o.pet.y;
      i.pet.z = o.pet.z;
      i.pet.h = o.petHeight;
      i.pet.r = o.petRadius;
      i.obstacles = o.obstacles;
      plantShot(i, this.shot);
      this.shotReady = true;
    }
    const w = glanceWeight(this.glanceT);
    // the look leads the move: it turns to the plant early on the way in and stays on it while the camera pulls back
    // (so nothing between the plant and Mallow — the mailbox, a lantern — sweeps across the lens)
    const look = 1 - (1 - w) * (1 - w);
    const s = this.shot;
    // (aimed in the follow's frame: the director adds the follow on top)
    target.lerp(this.v1.copy(s.aim).sub(o.follow), look);
    offset.lerp(s.offset, w);
    this.out.x = THREE.MathUtils.lerp(fx, s.fx, look);
    this.out.y = THREE.MathUtils.lerp(fy, s.fy, look);
    return this.out;
  }

  /**
   * QA: a plant's size on screen right now through the live camera — the moment's plant, or the last one shown —
   * its middle (0..1, y down) and its height as a share of the screen's, at its current size (the pop included).
   */
  measure(d: WorldDirector, habitId?: string): { habitId: string; x: number; y: number; share: number } | null {
    const id = habitId ?? this.plantId ?? this.lastPlant;
    // (info() brings each plant's size up to date: the pop's stretch)
    const p = id ? (d.islands.plants.info().find((q) => q.habitId === id) ?? null) : null;
    if (!id || !p) return null;
    const gy = groundHeight(p.x, p.z);
    const v = this.v1.set(p.x, gy + p.top * 0.5, p.z).project(this.camera);
    const x = (v.x + 1) / 2;
    const y = (1 - v.y) / 2;
    return { habitId: id, x: +x.toFixed(4), y: +y.toFixed(4), share: +this.share(p.x, gy, p.z, p.top * (p.size ?? 1)).toFixed(4) };
  }

  /** QA / diagnostics: the moment's time, its clip and mode, the glance, what's due, and counts. */
  info() {
    return {
      t: +this.t.toFixed(3),
      clip: this.clip,
      mode: this.mode,
      plant: this.plantId,
      glance: this.glancing ? +glanceWeight(this.glanceT).toFixed(3) : 0,
      pops: this.pops.map((p) => p.habitId),
      beats: this.stats.beats,
      popped: this.stats.pops,
      glances: this.stats.glances,
      last: this.stats.last ? { ...this.stats.last } : null,
      shot: this.shotReady ? { clear: this.shot.clear, petBehind: this.shot.petBehind, dist: +this.shot.offset.length().toFixed(3), fx: +this.shot.fx.toFixed(3), fy: +this.shot.fy.toFixed(3) } : null,
    };
  }
}
