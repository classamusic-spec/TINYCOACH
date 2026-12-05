/**
 * The tiny-step moment (moment batch, retention 3), the world side. A checked habit (`pet:react` 'step', from
 * habitService) on Home:
 *
 * | time | what happens |
 * |---|---|
 * | 0 – 0.22 s | Mallow stops where it is and turns to face you, quickly and off the ground (wander.ts `interrupt(true)`) |
 * | 0 – 1.0 s | a short glad beat, never the same twice in a row: a small hop, a pleased squint, a leaf wiggle (stepClips.ts) |
 * | 0.95 s | it turns a little toward the habit's plant (a three-quarter view at most) and waves; a short trail of sparkles crosses to it |
 * | 1.55 s | the plant grows: a growth pop to 1.4× and a small burst of leaves (world/rooted.ts `grow`), or its new stage pops up; a soft growth sound |
 * | 2.4 s | it turns back to you |
 * | 3.0 s | over; Mallow lingers a moment, then carries on (it may stroll over to the plant later: plantsBridge.ts) |
 *
 * The camera glances at the plant whenever it is small on screen or off the free band — on phones it always is (the
 * island is the hero there, the plant a few pixels): from 0.6 s it glides in close, so the plant stands about a sixth
 * of the screen's height (at least MIN_PLANT_SHARE, before the pop's stretch), seen from its own side of the island and
 * left of the care buttons; b4 r3: it holds there 1.4 s — the plant still for a moment, the pop, the settle — and glides
 * back by 2.95 s (≥ 12 % of the screen's height for about 1.4 s), the look leading both ways. The shot is chosen once,
 * when the glance starts (`plantShot`): a turn and a look-down angle whose line of sight is clear of props and of
 * Mallow, preferring one where Mallow (in the background) doesn't stand behind the plant, and (b4 r3) one whose glide
 * there and back never runs Mallow's face under the HUD.
 * The Today row's plant chip grows in time with the pop too (features/plants/PlantChip.tsx).
 *
 * b4 r3 (Materials): while the close-up shows the plant, the lawn's blades and meadow flowers between the lens and the
 * plant are mown short (world/lawnClear.ts), so the plant is framed by its plot, not by giant blades.
 *
 * Never blocking the next tap: a check during a moment starts a new beat at once (the next clip), the earlier plant
 * still pops on time, and only one glance runs (a quick series doesn't swing the camera about). Low stimulation (Calm
 * mode): the same beat at half the motion, no wave or sparkle trail, a gentler pop (1.2×) and a few leaves.
 * Reduced motion: the face alone (happy eyes, a blush), no turn, and the plant glows softly as it grows (no pop).
 * b4 r3: in both, the camera never moves — a soft dip cuts to a still close view of the plant for about 1.9 s while it
 * grows, and a second dip cuts back (`CUT`): two short fades and no motion at all.
 * Asleep: Mallow keeps sleeping (a sleepy stir) and the plant still grows, quietly. Not in Watch mode, a cinematic or
 * off Home (nothing to see there). No per-frame allocation: reused vectors.
 * (b4 r4, home) A check from the open Today sheet is held until the sheet has made way (the stage store's `stepHold`,
 * 1.5 s at most): the clock, the glance's or cut's start and Mallow's reaction wait, then everything above plays.
 */
import * as THREE from 'three';
import { GLAD_CLIPS, STEP_STYLE, type StepClip } from '@/game/pet/stepClips';
import { wrapAngle } from '@/game/pet/wander';
import { groundHeight } from '@/game/world/island';
import type { Obstacle } from '@/game/world/walkMap';
import { plantTagAz, plantTagFaceAz, plantTagPoints } from '@/game/world/rooted';
import { gameEvents } from '@/game/core/events';
import { stepHeld, useStage } from './stageStore';
import { sound } from '@/sound/soundEngine';
import { ShotProjector, type FocusBand } from './focusCamera';
import type { WorldDirector } from './WorldDirector';

/** The moment's timeline (seconds after the check). b4 r3: the pop at 1.55 s, the turn back at 2.4 s, over at 3 s. */
export const STEP_TIMES = { send: 0.95, trail: 1.13, pop: 1.55, back: 2.4, end: 3.0 } as const;
/**
 * The camera glance (seconds): starts, eases in, holds through the pop, eases back. b4 r3: 0.6 → 2.95 s, holding 1.4 s
 * (the plant still for a moment, its pop and its settle), so it stands ≥ 12 % of the screen's height for about 1.4 s.
 */
export const GLANCE = { start: 0.6, in: 0.5, hold: 1.4, out: 0.45 } as const;
const GLANCE_LEN = GLANCE.in + GLANCE.hold + GLANCE.out;
/**
 * b4 r3: Calm mode and reduced motion — a soft dip (to the scene's own haze) cuts to a still close view of the plant
 * and back, with no camera motion: the dip starts at `start`, each fade takes `dip`, and the close view stays `view`
 * seconds between the two cuts (fully clear for view − dip, about 1.7 s, while the plant grows).
 */
export const CUT = { start: 0.45, dip: 0.28, view: 1.96 } as const;
/** The director's glide pace while the glance runs (1/s; WorldDirector.updateCamera). */
const GLIDE_K = 9;
/**
 * How far the look leads the glide: look = 1 − (1 − w)^lead (above 1 the turn toward the plant comes first; 1 turns and
 * travels together; below 1 the camera travels first). The leading turn is preferred (nothing between the plant and
 * Mallow sweeps across the lens); b4 r3: a glance whose leading turn would run Mallow's face under the HUD (wide
 * screens: the turn down toward a plant in front of it sends it up past the top-left card) takes one of the others,
 * at a small cost each (`LEAD_COST`).
 */
export const LOOK_LEADS = [2.4, 1.0, 0.55] as const;
const LEAD_COST = [0, 0.35, 0.7] as const;
/** Turning toward the plant stops at a three-quarter view (radians from facing you). */
const MAX_TOWARD = 0.85;
/**
 * b4 r2 (Rewards 3): the glance is a close shot of the plant. It stands about this share of the screen's height at rest
 * (the pop stretches it 1.4×); a plant shorter than MIN_PLANT_SHARE on screen, or off the free band, gets the glance.
 * (b4 r3: a touch larger, so the pop's dip never takes it under MIN_PLANT_SHARE while the camera settles.)
 */
export const PLANT_SHARE = { portrait: 0.165, wide: 0.158 } as const;
export const MIN_PLANT_SHARE = 0.12;
/** The shot's distance limits (world units). */
const SHOT_NEAR = 1.2;
const SHOT_FAR = 6.5;
/** (b6) …and how far it may step back to frame a tall plant and its tag in a small band (the Today sheet half up). */
const FIT_FAR = 9;
/** Look-down angles tried, gentlest first (radians: ≈ 37°, 49°, 62°): over the lawn's grass, never under the rim. */
const SHOT_ELEVS = [0.64, 0.86, 1.08] as const;
/** Extra turns tried around the shot's own direction (radians), smallest first. */
const SHOT_TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9] as const;
/** The plant's name tag reads best beside it: between these angles (radians) from the camera's side. */
const TAG_SIDE = [0.85, 2.0] as const;
/**
 * (b6) …and only from the front: the board faces the Home camera, turned a little toward this close-up's side (rooted.ts
 * `plantTagFaceAz`), so a view more than this far round from the way it faces (radians, ≈ 54°) costs FACE_COST per
 * radian (edge on, the name was a sliver).
 */
export const TAG_FACE = 0.95;
const FACE_COST = 6;
/**
 * (b6) The plant's name tag and its foot keep this much of the screen clear inside the free band (share of its height,
 * of its width); the plant's top (at its height: the pop stretches it a moment further) keeps inside the band.
 */
export const FRAME_MARGIN = { y: 0.035, x: 0.04 } as const;
const FRAME_TOP = 1;
/** (b6) Phones: the care button's column on the right of the band; wide screens: the care dock along its right edge. */
const CARE_COLUMN = 0.2;
const DOCK_LANE = 0.07;
/** (b6) Wide screens: the toast and the nav bar sit in the band's lowest part, below this. */
const WIDE_LOW = 0.78;
/** (b6) A shot whose plant and tag can't be framed in the band costs this much per screen share they stick out. */
const OVER_COST = 20;
/**
 * (b6) …and one that has to step back to frame them costs this much per share of its distance it adds (a small band —
 * the Today sheet half up — prefers the view where the tag stands beside the plant, so the plant stays big).
 */
const ZOOM_COST = 3;
/** From the view's direction the shot turns toward the plant's own side of the island by this share, at most SWING_MAX. */
const SWING_K = 0.55;
const SWING_MAX = 0.65;
/** Where the plant lands across the free band: phones keep it clear of the care button, wide screens of the care dock. */
const SHOT_X = { portrait: 0.47, wide: 0.42 } as const;
/**
 * (b4 r3) Wide screens' other places across the band for the plant (still clear of the care dock), each a little
 * dearer: taken when the usual one's glide would run Mallow's face under the HUD's card.
 */
const SHOT_X_WIDE = [SHOT_X.wide, 0.56, 0.7] as const;
const SHOT_X_COST = [0, 0.3, 0.6] as const;
const SHOT_Y = 0.56;
const NO_BAND: FocusBand = { top: 0.08, bottom: 0.92, left: 0, right: 1 };
/**
 * b4 r3: the HUD on wide screens (the greeting and Mallow's card, top left; a share of the screen, with a little air).
 * Phones: the HUD and the message lane span the top, down to the band's top.
 */
export const HUD_WIDE = { right: 0.32, bottom: 0.2 } as const;
/**
 * A view whose glide runs Mallow's face under the HUD costs this much per second it does (b6: 8, was 6 — with the name
 * tag's side and face now judged too, a readable view must not win by running the face under the HUD's card).
 */
const HUD_COST = 8;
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

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** The glance's weight at `t` seconds since it started (0 → 1 → 0, smooth). */
export function glanceWeight(t: number): number {
  if (t <= 0 || t >= GLANCE_LEN) return 0;
  if (t < GLANCE.in) return smooth(t / GLANCE.in);
  if (t < GLANCE.in + GLANCE.hold) return 1;
  return 1 - smooth((t - GLANCE.in - GLANCE.hold) / GLANCE.out);
}

/** The look's share of the way to the plant at glance weight `w` (the glance's `lead`: LOOK_LEADS). */
export function lookWeight(w: number, lead: number = LOOK_LEADS[0]): number {
  const x = Math.max(0, Math.min(1, w));
  return lead >= 1 ? 1 - Math.pow(1 - x, lead) : Math.pow(x, 1 / lead);
}

/**
 * b4 r3: the Calm / reduced-motion cut at `t` seconds since its dip began: the dip's opacity (0..1) and whether the
 * close view is on (between the two cuts, each made while the dip is full).
 */
export function cutState(t: number, out: { dip: number; shown: boolean; done: boolean } = { dip: 0, shown: false, done: false }): { dip: number; shown: boolean; done: boolean } {
  const D = CUT.dip;
  const tIn = D;
  const tOut = D + CUT.view;
  const end = tOut + D;
  out.done = t >= end;
  out.shown = t >= tIn && t < tOut;
  if (t <= 0 || out.done) out.dip = 0;
  else if (t < tIn) out.dip = smooth(t / D);
  else if (t < tIn + D) out.dip = 1 - smooth((t - tIn) / D);
  else if (t < tOut - D) out.dip = 0;
  else if (t < tOut) out.dip = smooth((t - (tOut - D)) / D);
  else out.dip = 1 - smooth((t - tOut) / D);
  return out;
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
  /** (b4 r3) The camera now, in the follow's frame (its position, its aim, its screen focus): the glide's start. */
  from?: { pos: THREE.Vector3; aim: THREE.Vector3; focus: { x: number; y: number } } | null;
  /** (b7 fix-layout) Wide screens: the HUD's bottom now (0..1), taller with a timer's or a session's pill under its card. */
  hud?: number | null;
  /** (b7 fix-layout) Mallow's crown spans (gait.ts), for its whole silhouette on screen. */
  petCrown?: readonly number[];
  /** (b7 fix-layout) Keep Mallow whole in the frame through the glance ("Do it together" on a wide screen): `petCap`. */
  keepPet?: boolean;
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
  /**
   * (b4 r3) The camera now (world: position, aim and screen focus), so a view whose glide there or back would run
   * Mallow's face under the HUD costs more (`hudTime`). Without it, no glide is judged.
   */
  from?: { pos: { x: number; y: number; z: number }; aim: { x: number; y: number; z: number }; focus: { x: number; y: number } } | null;
  /** (b7 fix-layout) Wide screens: the HUD's bottom now (0..1), when known (else HUD_WIDE's). */
  hud?: number | null;
  /** (b7 fix-layout) Mallow's crown spans (gait.ts): its silhouette for `petCap`. */
  crown?: readonly number[];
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
  /** (b4 r3) Seconds Mallow's face spends under the HUD on this shot's glide there and back (0 when not judged). */
  hud?: number;
  /** (b4 r3) How far the look leads this glance's glide (LOOK_LEADS). */
  lead?: number;
  /** (b7 fix-layout) How far toward this shot the glance goes (0..1; 1 unless Mallow must stay whole in the frame). */
  cap?: number;
  /** (b6) How much of the screen the plant and its name tag still stick out of the band by (0: framed inside it). */
  tagOut?: number;
}

const sp = { x: 0, y: 0, depth: 0 };
const camV = new THREE.Vector3();
const fwdV = new THREE.Vector3();
const rightV = new THREE.Vector3();
const upV = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const offV = new THREE.Vector3();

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
 * The HUD's rectangle on screen (0..1, y down): phones the strip above the free band, wide screens the top-left card —
 * (b7 fix-layout) down to the HUD's real bottom when it is taller (`hud`: a timer's or a "Do it together" pill under it;
 * the glance ran Mallow's ears under the pill).
 */
export function hudRect(band: FocusBand | null, portrait: boolean, out: FocusBand, hud?: number | null): FocusBand {
  out.left = 0;
  out.top = 0;
  out.right = portrait ? 1 : HUD_WIDE.right;
  out.bottom = portrait ? Math.max(0.08, (band ?? NO_BAND).top) : Math.max(HUD_WIDE.bottom, hud ?? 0);
  return out;
}

const hudProj = new ShotProjector();
const hudBox: FocusBand = { top: 0, bottom: 0, left: 0, right: 0 };
const simCam = new THREE.Vector3();
const simAim = new THREE.Vector3();
const simDesired = new THREE.Vector3();
const simTarget = new THREE.Vector3();
const simFocus = { x: 0.5, y: 0.5 };

/**
 * b4 r3: how long (seconds) Mallow's face sits under the HUD — on screen and overlapping it — as the glance glides from
 * the camera now (`o.from`) to this shot and back, the way the director runs it: the desired camera blends by the
 * glance's weight, the look leading (`lookWeight`), the camera and its aim following at GLIDE_K. Sampled at 30 Hz, once
 * per candidate view (never per frame).
 */
export function hudTime(o: PlantShotInput, aim: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number, lead: number = LOOK_LEADS[0]): number {
  const f = o.from;
  if (!f) return 0;
  const hud = hudRect(o.band, o.portrait, hudBox, o.hud);
  const P = o.pet;
  const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
  const dt = 1 / 30;
  const k = 1 - Math.exp(-GLIDE_K * dt);
  const faceY = P.y + P.h * 0.72;
  const ox = f.pos.x - f.aim.x;
  const oy = f.pos.y - f.aim.y;
  const oz = f.pos.z - f.aim.z;
  let under = 0;
  // there (the in phase and the camera's settle), then back (the out phase from the shot, and the settle home)
  for (let leg = 0; leg < 2; leg += 1) {
    const len = (leg === 0 ? GLANCE.in : GLANCE.out) + 0.35;
    if (leg === 0) {
      simCam.set(f.pos.x, f.pos.y, f.pos.z);
      simAim.set(f.aim.x, f.aim.y, f.aim.z);
      simFocus.x = f.focus.x;
      simFocus.y = f.focus.y;
    } else {
      simCam.copy(aim).add(offset);
      simAim.copy(aim);
      simFocus.x = fx;
      simFocus.y = fy;
    }
    for (let t = dt; t <= len + 1e-6; t += dt) {
      const w = leg === 0 ? smooth(t / GLANCE.in) : 1 - smooth(t / GLANCE.out);
      const look = lookWeight(w, lead);
      simTarget.set(f.aim.x + (aim.x - f.aim.x) * look, f.aim.y + (aim.y - f.aim.y) * look, f.aim.z + (aim.z - f.aim.z) * look);
      simDesired.set(ox + (offset.x - ox) * w, oy + (offset.y - oy) * w, oz + (offset.z - oz) * w).add(simTarget);
      simCam.lerp(simDesired, k);
      simAim.lerp(simTarget, k);
      simFocus.x += (f.focus.x + (fx - f.focus.x) * look - simFocus.x) * k;
      simFocus.y += (f.focus.y + (fy - f.focus.y) * look - simFocus.y) * k;
      const p = hudProj.look(simCam, simAim, simFocus.x, simFocus.y, o.fov, o.aspect).project(P.x, faceY, P.z);
      if (p.depth < 0.15) continue;
      const ry = (P.r * 0.8) / (p.depth * tanV) / 2;
      const rx = ry / o.aspect;
      const onScreen = p.x + rx > 0 && p.x - rx < 1 && p.y + ry > 0 && p.y - ry < 1;
      if (onScreen && p.x - rx < hud.right && p.x + rx > hud.left && p.y - ry < hud.bottom && p.y + ry > hud.top) under += dt;
    }
  }
  return under;
}

/** (b7 fix-layout) How far toward the plant a glance that keeps Mallow whole may go: the first of these that does. */
export const PET_CAPS = [1, 0.85, 0.7, 0.55, 0.4, 0.25, 0.1] as const;
/** (b7 fix-layout) …Mallow's silhouette keeping this far inside the screen's edges (share of the screen). */
export const PET_EDGE = 0.015;
const petBoxNow = { x0: 0, x1: 0, y0: 0, y1: 0 };

/**
 * (b7 fix-layout) Mallow's silhouette on screen through `hudProj` as it looks now (its feet, its body's reach, its crown's
 * spans and its top, as the director's pet box has them), into `petBoxNow`.
 */
function petBoxSeen(o: PlantShotInput): typeof petBoxNow {
  const P = o.pet;
  const b = petBoxNow;
  b.x0 = Infinity;
  b.x1 = -Infinity;
  b.y0 = Infinity;
  b.y1 = -Infinity;
  // (the camera's right, level)
  const rx = -(simAim.z - simCam.z);
  const rz = simAim.x - simCam.x;
  const rl = Math.hypot(rx, rz) || 1;
  const crown = o.crown ?? NO_CROWN;
  const levels = 3 + crown.length;
  for (let l = 0; l < levels; l += 1) {
    const y = l === 0 ? 0 : l === 1 ? Math.min(P.h, 0.6) : l === levels - 1 ? P.h : Math.min(P.h, 0.75 + 0.25 * (l - 2) + 0.125);
    const r = l < 2 ? P.r : l === levels - 1 ? 0.1 : Math.max(P.r * 0.5, crown[l - 2]!);
    for (let side = -1; side <= 1; side += 2) {
      const p = hudProj.project(P.x + (side * r * rx) / rl, P.y + y, P.z + (side * r * rz) / rl);
      b.x0 = Math.min(b.x0, p.x);
      b.x1 = Math.max(b.x1, p.x);
      b.y0 = Math.min(b.y0, p.y);
      b.y1 = Math.max(b.y1, p.y);
    }
  }
  return b;
}
const NO_CROWN: readonly number[] = [];

/**
 * (b7 fix-layout) "Do it together" on a wide screen: Mallow is doing your task beside you, so the tiny-step moment's
 * glance keeps it whole in the frame — on screen, PET_EDGE inside its edges, and out from under the HUD (its pills
 * included) — all the way there and back, as the director glides it. The glance goes only as far toward the plant's
 * close shot as that allows (PET_CAPS: the first that does; 0 when none: the plant grows where it stands). The camera
 * starts where it is now (`o.from`); without it, the whole way.
 */
/** (b8) The air petCap keeps round the HUD (a share of the screen). */
const HUD_AIR = 0.012;

export function petCap(o: PlantShotInput, shot: PlantShot): number {
  const f = o.from;
  if (!f) return 1;
  const hud = hudRect(o.band, o.portrait, hudBox, o.hud);
  const dt = 1 / 30;
  const k = 1 - Math.exp(-GLIDE_K * dt);
  const ox = f.pos.x - f.aim.x;
  const oy = f.pos.y - f.aim.y;
  const oz = f.pos.z - f.aim.z;
  const lead = shot.lead ?? LOOK_LEADS[0];
  for (const cap of PET_CAPS) {
    simCam.set(f.pos.x, f.pos.y, f.pos.z);
    simAim.set(f.aim.x, f.aim.y, f.aim.z);
    simFocus.x = f.focus.x;
    simFocus.y = f.focus.y;
    let whole = true;
    for (let t = dt; whole && t <= GLANCE_LEN + 0.35 + 1e-6; t += dt) {
      const w = glanceWeight(t) * cap;
      const look = lookWeight(w, lead);
      simTarget.set(f.aim.x + (shot.aim.x - f.aim.x) * look, f.aim.y + (shot.aim.y - f.aim.y) * look, f.aim.z + (shot.aim.z - f.aim.z) * look);
      simDesired.set(ox + (shot.offset.x - ox) * w, oy + (shot.offset.y - oy) * w, oz + (shot.offset.z - oz) * w).add(simTarget);
      simCam.lerp(simDesired, k);
      simAim.lerp(simTarget, k);
      simFocus.x += (f.focus.x + (shot.fx - f.focus.x) * look - simFocus.x) * k;
      simFocus.y += (f.focus.y + (shot.fy - f.focus.y) * look - simFocus.y) * k;
      hudProj.look(simCam, simAim, simFocus.x, simFocus.y, o.fov, o.aspect);
      const b = petBoxSeen(o);
      if (b.x0 < PET_EDGE || b.x1 > 1 - PET_EDGE || b.y0 < PET_EDGE || b.y1 > 1 - PET_EDGE) whole = false;
      // (b8: a little air round the HUD — this walk is at 30 frames a second, the screen's often twice that, and a taller
      // plant's shot can graze the HUD between two of these steps)
      else if (b.x0 < hud.right + HUD_AIR && b.x1 > hud.left - HUD_AIR && b.y0 < hud.bottom + HUD_AIR && b.y1 > hud.top - HUD_AIR) whole = false;
    }
    if (whole) return cap;
  }
  return 0;
}

/** (b6) Scratch for the plant's frame: the name tag's corners and foot, the extent on screen, the fit. */
const tagPts = Array.from({ length: 5 }, () => new THREE.Vector3());
const extent = { x0: 0, x1: 0, y0: 0, y1: 0 };
const fitted = { dist: 0, fx: 0, fy: 0, over: 0 };
const dirV = new THREE.Vector3();

/**
 * (b6) The plant (its foot and its top) and its name tag (`tagPts`, filled by the caller) on screen, for the camera at
 * `cam` (the basis in fwdV / rightV / upV) lens-shifted to (fx, fy).
 */
function frameExtent(o: PlantShotInput, gy: number, h: number, cam: THREE.Vector3, fx: number, fy: number, tanV: number): typeof extent {
  extent.x0 = Infinity;
  extent.y0 = Infinity;
  extent.x1 = -Infinity;
  extent.y1 = -Infinity;
  const add = (x: number, y: number, z: number) => {
    const p = shotProject(x, y, z, cam, fx, fy, tanV, o.aspect);
    extent.x0 = Math.min(extent.x0, p.x);
    extent.x1 = Math.max(extent.x1, p.x);
    extent.y0 = Math.min(extent.y0, p.y);
    extent.y1 = Math.max(extent.y1, p.y);
  };
  add(o.plant.x, gy, o.plant.z);
  for (const p of tagPts) add(p.x, p.y, p.z);
  // (the plant's top may come right up to the band's top: the margin is the name tag's and the foot's)
  const top = shotProject(o.plant.x, gy + h * FRAME_TOP, o.plant.z, cam, fx, fy, tanV, o.aspect);
  extent.y0 = Math.min(extent.y0, top.y + FRAME_MARGIN.y);
  extent.x0 = Math.min(extent.x0, top.x);
  extent.x1 = Math.max(extent.x1, top.x);
  return extent;
}

/**
 * (b6) The part of the screen the plant and its name tag keep to: the free band less FRAME_MARGIN all round, less the
 * care button's column on phones, and on wide screens less the care dock and the lane the toast and the nav sit in.
 */
export function frameBox(band: FocusBand | null, portrait: boolean, out: FocusBand = { top: 0, bottom: 0, left: 0, right: 0 }): FocusBand {
  const b = band ?? NO_BAND;
  out.top = b.top + FRAME_MARGIN.y;
  out.bottom = (portrait ? b.bottom : Math.min(b.bottom, WIDE_LOW)) - FRAME_MARGIN.y;
  out.left = b.left + FRAME_MARGIN.x;
  out.right = b.right - (portrait ? CARE_COLUMN : DOCK_LANE);
  return out;
}
const box: FocusBand = { top: 0, bottom: 0, left: 0, right: 0 };

/**
 * (b6) Frames the plant and its name tag inside `frameBox`: from farther away when they don't fit (the camera along
 * `dir`, the unit way from the aim to it), then moved across or up the band just enough (a lens shift moves everything
 * on screen alike; centred if it is still too big). Leaves the camera in camV; returns its distance, the screen focus
 * and how much still sticks out (0 when it all fits).
 */
function fitFrame(o: PlantShotInput, gy: number, h: number, aim: THREE.Vector3, dist: number, fx: number, fy: number, tanV: number): typeof fitted {
  frameBox(o.band, o.portrait, box);
  const H = box.bottom - box.top;
  const W = box.right - box.left;
  let d = dist;
  camV.copy(dirV).multiplyScalar(d).add(aim);
  let e = frameExtent(o, gy, h, camV, fx, fy, tanV);
  const k = Math.max((e.y1 - e.y0) / H, (e.x1 - e.x0) / W);
  if (k > 1) {
    d = Math.min(FIT_FAR, d * k * 1.03);
    camV.copy(dirV).multiplyScalar(d).add(aim);
    e = frameExtent(o, gy, h, camV, fx, fy, tanV);
  }
  const dy = e.y1 - e.y0 > H ? (box.top + box.bottom - e.y0 - e.y1) / 2 : Math.max(0, box.top - e.y0) + Math.min(0, box.bottom - e.y1);
  const dx = e.x1 - e.x0 > W ? (box.left + box.right - e.x0 - e.x1) / 2 : Math.max(0, box.left - e.x0) + Math.min(0, box.right - e.x1);
  fitted.dist = d;
  fitted.fx = fx + dx;
  fitted.fy = fy + dy;
  fitted.over = Math.max(0, e.y1 - e.y0 - H) + Math.max(0, e.x1 - e.x0 - W);
  return fitted;
}

/**
 * b4 r2: the close shot of a plant for the tiny-step moment's glance (pure apart from its reused scratch vectors). The
 * camera turns from the view's direction part of the way toward the plant's own side of the island (so the island,
 * and often Mallow, stand behind it), comes close enough that the plant stands PLANT_SHARE of the screen's height, and
 * tries a few turns and look-down angles (gentlest first) for a line of sight clear of props and of Mallow, preferring
 * one where Mallow doesn't stand right behind the plant on screen — and (b4 r3) one whose glide there and back never
 * runs Mallow's face under the HUD (`hudTime`, when `o.from` is given). Writes `out` and returns it.
 * (b6, Materials) The name tag is part of the shot: the view keeps within TAG_FACE of the way the board faces (seen
 * from the side its name was a sliver), and the plant and the board are framed inside the free band with a margin
 * (`fitFrame`: a small band, the Today sheet half up, takes the shot from farther away; nothing covers the board).
 */
export function plantShot(o: PlantShotInput, out: PlantShot): PlantShot {
  const gy = groundHeight(o.plant.x, o.plant.z);
  const h = Math.max(0.12, o.plant.top);
  out.aim.set(o.plant.x, gy + h * 0.5, o.plant.z);
  plantTagPoints(o.plant.x, o.plant.z, gy, tagPts);
  const b = o.band ?? NO_BAND;
  const fy0 = b.top + (b.bottom - b.top) * SHOT_Y;
  out.fy = fy0;
  const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
  const share = o.portrait ? PLANT_SHARE.portrait : PLANT_SHARE.wide;
  const azOut = Math.atan2(o.plant.x, o.plant.z);
  const base = o.viewAz + Math.max(-SWING_MAX, Math.min(SWING_MAX, wrapAngle(azOut - o.viewAz) * SWING_K));
  const tagAz = plantTagAz(o.plant.x, o.plant.z);
  const faceAz = plantTagFaceAz(o.plant.x, o.plant.z);
  let best = Infinity;
  out.fx = b.left + (b.right - b.left) * (o.portrait ? SHOT_X.portrait : SHOT_X.wide);
  out.clear = false;
  out.petBehind = false;
  out.hud = 0;
  out.lead = LOOK_LEADS[0];
  out.tagOut = 0;
  const off = offV;
  // (b4 r3) wide screens may set the plant a little further right in the band (still clear of the care dock), which
  // moves Mallow's way out of the frame right of the HUD's card; only judged when there is a glide to judge
  const xs = o.portrait || !o.from ? 1 : SHOT_X_WIDE.length;
  for (let xi = 0; xi < xs; xi += 1) {
    const fx0 = b.left + (b.right - b.left) * (o.portrait ? SHOT_X.portrait : SHOT_X_WIDE[xi]!);
    const xCost = o.portrait ? 0 : SHOT_X_COST[xi]!;
    if (xCost >= best) break;
    for (let e = 0; e < SHOT_ELEVS.length; e += 1) {
      const elev = SHOT_ELEVS[e]!;
      // (a plant seen from above is foreshortened: come closer the steeper the look)
      const dist0 = Math.max(SHOT_NEAR, Math.min(SHOT_FAR, (h * Math.cos(elev)) / (2 * share * tanV)));
      let found = false;
      for (let k = 0; k < SHOT_TURNS.length; k += 1) {
        const turn = SHOT_TURNS[k]!;
        const az = base + turn;
        // (its name tag beside it, not standing in front of it nor seen from behind; b6: nor edge on)
        const tag = Math.abs(wrapAngle(az - tagAz));
        const face = Math.abs(wrapAngle(az - faceAz));
        const tagCost = Math.max(0, TAG_SIDE[0] - tag) * 2.5 + Math.max(0, tag - TAG_SIDE[1]) + Math.max(0, face - TAG_FACE) * FACE_COST;
        const cheap = xCost + e * 1.5 + Math.abs(turn) * 1.2 + tagCost;
        // (no better than the view already found, whatever its line of sight: skip the costly part)
        if (cheap >= best) continue;
        dirV.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev));
        camV.copy(dirV).multiplyScalar(dist0).add(out.aim);
        if (sightBlocked(camV, out.aim, o)) continue;
        fwdV.copy(out.aim).sub(camV).normalize();
        rightV.crossVectors(fwdV, UP).normalize();
        upV.crossVectors(rightV, fwdV);
        // (b6) the plant and its name tag inside the band, with a margin (farther back if the band is small)
        const fit = fitFrame(o, gy, h, out.aim, dist0, fx0, fy0, tanV);
        if (fit.dist > dist0 && sightBlocked(camV, out.aim, o)) continue;
        const fx = fit.fx;
        const fy = fit.fy;
        // is Mallow right behind the plant on screen? (its box against the plant's, the pop's stretch included)
        const P = o.pet;
        let behind = false;
        const pb = shotProject(o.plant.x, gy, o.plant.z, camV, fx, fy, tanV, o.aspect);
        const plantBottom = pb.y;
        const plantTop = shotProject(o.plant.x, gy + h * 1.45, o.plant.z, camV, fx, fy, tanV, o.aspect).y;
        const half = (plantBottom - plantTop) * 0.6 + 0.02;
        const pp = shotProject(P.x, P.y + P.h * 0.5, P.z, camV, fx, fy, tanV, o.aspect);
        if (pp.depth > 0.1) {
          const petHalfH = (P.h * 0.5) / (pp.depth * tanV) / 2;
          const petHalfW = P.r / (pp.depth * tanV * o.aspect) / 2;
          behind = Math.abs(pp.x - fx) < petHalfW + half / o.aspect && pp.y + petHalfH > plantTop && pp.y - petHalfH < plantBottom;
        }
        let score = cheap + (behind ? 1 : 0) + fit.over * OVER_COST + (fit.dist / dist0 - 1) * ZOOM_COST;
        // (b4 r3) the glide there and back keeps Mallow's face out from under the HUD: the leading look first, then
        // the others (each a little dearer) when it doesn't
        let hud = 0;
        let lead: number = LOOK_LEADS[0];
        if (o.from && score < best) {
          off.copy(camV).sub(out.aim);
          let bestLead = Infinity;
          for (let l = 0; l < LOOK_LEADS.length; l += 1) {
            if (LEAD_COST[l]! >= bestLead) break;
            const ht = hudTime(o, out.aim, off, fx, fy, LOOK_LEADS[l]!);
            const c = ht * HUD_COST + LEAD_COST[l]!;
            if (c < bestLead) {
              bestLead = c;
              hud = ht;
              lead = LOOK_LEADS[l]!;
            }
            if (ht === 0) break;
          }
          score += bestLead;
        }
        if (score < best) {
          best = score;
          out.offset.copy(camV).sub(out.aim);
          out.fx = fx;
          out.fy = fy;
          out.clear = true;
          out.petBehind = behind;
          out.hud = hud;
          out.lead = lead;
          out.tagOut = fit.over;
          found = true;
        }
      }
      if (found && !out.petBehind && !out.hud && out.lead === LOOK_LEADS[0] && best < xCost + (e + 1) * 1.5) break;
    }
  }
  if (!out.clear) {
    // nowhere clear: from right above it, the steepest look down (b6: still framing the plant and its tag in the band)
    const elev = SHOT_ELEVS[SHOT_ELEVS.length - 1]!;
    const dist = Math.max(SHOT_NEAR, Math.min(SHOT_FAR, (h * Math.cos(elev)) / (2 * share * tanV)));
    dirV.set(Math.sin(base) * Math.cos(elev), Math.sin(elev), Math.cos(base) * Math.cos(elev));
    camV.copy(dirV).multiplyScalar(dist).add(out.aim);
    fwdV.copy(out.aim).sub(camV).normalize();
    rightV.crossVectors(fwdV, UP).normalize();
    upV.crossVectors(rightV, fwdV);
    const fit = fitFrame(o, gy, h, out.aim, dist, out.fx, fy0, tanV);
    out.offset.copy(camV).sub(out.aim);
    out.fx = fit.fx;
    out.fy = fit.fy;
    out.tagOut = fit.over;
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

/** b4 r3: the dip's full-screen veil (a clip-space quad, drawn last; one draw only while it shows). */
function dipVeil(): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color('#dfe9ef') }, uAlpha: { value: 0 } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
    fragmentShader: 'uniform vec3 uColor; uniform float uAlpha;\nvoid main() {\n  gl_FragColor = vec4(uColor, uAlpha);\n  #include <tonemapping_fragment>\n  #include <colorspace_fragment>\n}',
    transparent: true,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.name = 'step-dip';
  mesh.frustumCulled = false;
  mesh.renderOrder = 10000;
  mesh.visible = false;
  mesh.raycast = () => undefined;
  return mesh;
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
  /**
   * (b4 r4, home) Held: a check from the open Today sheet waits for the sheet to make way (the stage store's `stepHold`,
   * STEP_HOLD_MS at most). The moment's clock and the glance's or cut's start wait; Mallow's reaction plays once it has.
   */
  private holding = false;
  private glanceT = 0;
  private glanceDelay = 0;
  /**
   * b4 r3: the Calm / reduced-motion cut: active while it runs (`cutT` seconds since its dip began); the camera snaps
   * while it does (`snap`), and `dip` is the veil's opacity now.
   */
  cutting = false;
  private cutT = 0;
  private cutDelay = 0;
  private readonly cutNow = { dip: 0, shown: false, done: false };
  dip = 0;
  /** (b4 r3) The camera must snap, not glide, this frame (the cut's two cuts and the still view between them). */
  get snap(): boolean {
    return this.cutting;
  }
  /** (b4 r3) The veil the dip draws (WorldDirector adds it to the scene). */
  readonly veil = dipVeil();
  /** (b4 r3) The lawn's close-up clearing for this moment (world/lawnClear.ts): the plant's middle, strength `w`. */
  readonly lawn = { x: 0, y: 0, z: 0, w: 0 };
  /** The plant the glance shows (its ground x, z and height), and its close shot (worked out when the glance starts). */
  private readonly glancePlant = { x: 0, z: 0, top: 0.3 };
  private readonly shot: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0.5, fy: 0.5, clear: true, petBehind: false, hud: 0 };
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
    from: null,
  };
  /** (b4 r3) The camera now in world space, for the glide check (reused). */
  private readonly fromW = { pos: new THREE.Vector3(), aim: new THREE.Vector3(), focus: { x: 0.5, y: 0.5 } };
  /** The plant last shown in a moment (QA: its size on screen). */
  private lastPlant: string | null = null;
  /** Where the Home camera stood when the check came (the glance moves the real one away). */
  private readonly homeCam = new THREE.Vector3();
  private readonly out = { x: 0.5, y: 0.5 };
  private readonly v1 = new THREE.Vector3();
  private readonly v2 = new THREE.Vector3();
  private readonly v3 = new THREE.Vector3();
  /** (QA) what happened last. */
  private stats = { beats: 0, pops: 0, glances: 0, cuts: 0, last: null as null | { clip: StepClip | null; mode: StepMode; habitId: string | null; glance: boolean; cut: boolean } };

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
    this.veil.geometry.dispose();
    this.veil.material.dispose();
  }

  /** The check's beat (`pet:react` 'step'): Mallow stops, faces you and has a glad beat. Home only. */
  beat(d: WorldDirector, o: { reduced: boolean; lowStim: boolean; view: string; watching: boolean; cinematic: boolean }): void {
    // (the screen showing now: a check on another screen, with the world paused, never leaves a beat waiting for Home)
    if (o.view !== 'home' || useStage.getState().view !== 'home' || o.watching || o.cinematic) return;
    // (b10: inside the cottage — asleep or on a visit — it is out of sight: the plant still grows, quietly)
    const asleep = d.pet.getBase() === 'sleep' || !!d.house?.busy;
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
    this.stats.last = { clip: null, mode: this.mode, habitId: null, glance: false, cut: false };
    // (b4 r4, home) the open Today sheet is making way: Mallow's reaction waits for it (update() plays it once it has)
    if (stepHeld()) {
      this.holding = true;
      this.clip = null;
      return;
    }
    this.react(d);
  }

  /** The beat's reaction: Mallow stops, faces you and has its glad beat (asleep: a sleepy stir). */
  private react(d: WorldDirector): void {
    if (!this.glancing && !this.cutting) this.homeCam.copy(this.camera.position);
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
    if (this.stats.last) this.stats.last.clip = this.clip;
  }

  /**
   * The check's plant (plantsBridge, the frame after the check): it grows at STEP_TIMES.pop; this beat waves to it,
   * and the camera glances at it (Calm and reduced motion: cuts to it) when it isn't comfortably on screen. Without a
   * beat (none on its way) it still grows, quietly. Returns false when the habit has no plant on the island here.
   */
  plant(d: WorldDirector, habitId: string, stageUp: boolean, o: { band: FocusBand | null; portrait: boolean; tour: boolean; reduced: boolean; lowStim: boolean }): boolean {
    const p = d.islands.plants.where(habitId);
    if (!p) return false;
    const now = performance.now() / 1000;
    const series = now - this.lastCheck < SERIES_S;
    this.lastCheck = now;
    if (this.t < 0) {
      // no beat (asleep before it began, QA): the plant still grows, quietly, a beat from now
      this.mode = stepMode({ reduced: o.reduced, lowStim: o.lowStim, asleep: d.pet.getBase() === 'sleep' || !!d.house?.busy });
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
    // the glance (or, b4 r3, Calm and reduced motion's cut): whenever the plant is small on screen (b4 r2: phones always)
    // or off the free band, and no glance or cut (or quick series) is under way
    const shows = this.mode === 'full' || this.mode === 'calm' || this.mode === 'still';
    if (shows && !o.tour && !this.glancing && !this.cutting && !series && !this.planted(p, o.band, o.portrait)) {
      this.glancePlant.x = p.x;
      this.glancePlant.z = p.z;
      this.glancePlant.top = p.top;
      this.shotReady = false;
      if (this.mode === 'full') {
        this.glancing = true;
        this.glanceT = 0;
        this.glanceDelay = Math.max(0, GLANCE.start - this.t);
        this.stats.glances += 1;
        if (this.stats.last) this.stats.last.glance = true;
      } else {
        this.cutting = true;
        this.cutT = 0;
        this.cutDelay = Math.max(0, CUT.start - this.t);
        this.stats.cuts += 1;
        if (this.stats.last) this.stats.last.cut = true;
      }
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
      this.holding = false;
      this.endShots();
      return;
    }
    // (b4 r4, home) held while the open Today sheet makes way: the clock waits; once it has rested, the reaction plays
    if (this.holding) {
      if (stepHeld()) return;
      this.holding = false;
      this.react(d);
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
    // (b4 r3) the dip's veil takes the scene's own haze (its fog), so the cut softens into the place it is in
    if (this.cutting) {
      const fog = (d.root?.parent as THREE.Scene | null | undefined)?.fog;
      if (fog) {
        const c = this.veil.material.uniforms.uColor.value as THREE.Color;
        c.copy(fog.color);
        // (b4 r3, lead) A dark haze (night) is toned toward its own grey and dimmed: night fogs are saturated blues
        // that would flash full-screen while the frame around them is dim. Day and dusk hazes stay as they are.
        const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
        const k = 1 - THREE.MathUtils.smoothstep(l, 0.08, 0.35);
        if (k > 0) {
          const s = 0.65 * k;
          const b = 1 - 0.3 * k;
          c.setRGB((c.r + (l - c.r) * s) * b, (c.g + (l - c.g) * s) * b, (c.b + (l - c.b) * s) * b);
        }
      }
    }
    // over (the glance and the cut have ended by now too — a frame late at most; when no camera drives them, they
    // simply stop here)
    if (this.t >= STEP_TIMES.end && this.pops.length === 0 && ((!this.glancing && !this.cutting) || this.t >= STEP_TIMES.end + 0.6)) {
      this.t = -1;
      this.endShots();
    }
  }

  /** The glance and the cut let go (the veil hides, the lawn grows back). */
  private endShots(): void {
    this.glancing = false;
    this.cutting = false;
    this.dip = 0;
    this.veil.visible = false;
    this.veil.material.uniforms.uAlpha.value = 0;
    this.lawn.w = 0;
  }

  /**
   * The plant grows now: the hold lets go, so its new stage pops up, or (b8) the day's own piece grows out under a growth
   * pop; a soft growth sound.
   */
  private popNow(d: WorldDirector, pop: Pop, o: { reduced: boolean; lowStim?: boolean }, heard = true): void {
    this.hooks.release(pop.habitId);
    if (!pop.stageUp) d.islands.plants.grow(pop.habitId, { reduced: o.reduced, lowStim: !!o.lowStim });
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

  /** Work out the close shot once (the glance's first frame, or the cut's dip). */
  private readyShot(o: StepCameraInput, offset: THREE.Vector3): void {
    if (this.shotReady) return;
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
    // (b7 fix-layout) the HUD as tall as it is now, and Mallow's crown for its whole silhouette
    i.hud = o.hud ?? null;
    i.crown = o.petCrown;
    // (b4 r3: the glide starts from the camera now, in world space; the cut never glides)
    if (this.glancing && o.from) {
      this.fromW.pos.copy(o.from.pos).add(o.follow);
      this.fromW.aim.copy(o.from.aim).add(o.follow);
      this.fromW.focus.x = o.from.focus.x;
      this.fromW.focus.y = o.from.focus.y;
      i.from = this.fromW;
    } else i.from = null;
    plantShot(i, this.shot);
    // (b7 fix-layout) "Do it together" on a wide screen: only as far toward the plant as keeps Mallow whole in the frame
    this.shot.cap = this.glancing && o.keepPet ? petCap(i, this.shot) : 1;
    this.shotReady = true;
  }

  /**
   * WorldDirector.updateCamera, after "Show me on the island": while the glance runs, blend the view's framing toward
   * the plant's close shot (worked out once, as the glance starts: `plantShot`); b4 r3: while the Calm / reduced cut
   * runs, hold the view or the close shot outright (the director snaps: `snap`) and set the dip. `follow` is what the
   * director adds on top for the companion (the shot is aimed in that frame). Returns the screen focus (a reused
   * object); the director glides fast while `glancing`.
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
    if (this.cutting) return this.shapeCut(dt, o, target, offset);
    if (!this.glancing) return this.out;
    if (this.glanceDelay > 0) {
      if (!this.holding) this.glanceDelay -= dt; // (b4 r4, home: its start waits while the moment is held)
      return this.out;
    }
    this.glanceT += dt;
    if (this.glanceT >= GLANCE_LEN) {
      this.glancing = false;
      this.lawn.w = 0;
      return this.out;
    }
    this.readyShot(o, offset);
    const s = this.shot;
    // (b7 fix-layout: `cap`, how far toward the plant this glance goes: all the way unless Mallow must stay whole)
    const w = glanceWeight(this.glanceT) * (s.cap ?? 1);
    // the look leads the move: it turns to the plant early on the way in and stays on it while the camera pulls back
    // (so nothing between the plant and Mallow — the mailbox, a lantern — sweeps across the lens)
    const look = lookWeight(w, s.lead);
    // (aimed in the follow's frame: the director adds the follow on top)
    target.lerp(this.v1.copy(s.aim).sub(o.follow), look);
    offset.lerp(s.offset, w);
    this.out.x = THREE.MathUtils.lerp(fx, s.fx, look);
    this.out.y = THREE.MathUtils.lerp(fy, s.fy, look);
    // (b4 r3) the lawn between the lens and the plant is mown as the camera comes close (by how close it really is)
    this.setLawn(s);
    return this.out;
  }

  /** b4 r3: the Calm / reduced cut — the dip, then the still close view, then the dip back (no camera motion). */
  private shapeCut(dt: number, o: StepCameraInput, target: THREE.Vector3, offset: THREE.Vector3): { x: number; y: number } {
    if (this.cutDelay > 0) {
      if (!this.holding) this.cutDelay -= dt; // (b4 r4, home: its start waits while the moment is held)
      return this.out;
    }
    this.cutT += dt;
    const c = cutState(this.cutT, this.cutNow);
    this.dip = c.dip;
    this.veil.visible = c.dip > 0.002;
    this.veil.material.uniforms.uAlpha.value = c.dip;
    if (c.done) {
      this.cutting = false;
      this.lawn.w = 0;
      return this.out;
    }
    this.readyShot(o, offset);
    const s = this.shot;
    if (c.shown) {
      target.copy(s.aim).sub(o.follow);
      offset.copy(s.offset);
      this.out.x = s.fx;
      this.out.y = s.fy;
    }
    this.lawn.x = s.aim.x;
    this.lawn.y = s.aim.y;
    this.lawn.z = s.aim.z;
    this.lawn.w = c.shown ? 1 : 0;
    return this.out;
  }

  /** The lawn's clearing for the glance: full once the camera is within 1.15× the shot's distance, none past 2.6×. */
  private setLawn(s: PlantShot): void {
    const dist = s.offset.length();
    const now = this.camera.position.distanceTo(s.aim);
    this.lawn.x = s.aim.x;
    this.lawn.y = s.aim.y;
    this.lawn.z = s.aim.z;
    this.lawn.w = 1 - smooth((now - dist * 1.15) / (dist * 1.45));
  }

  /**
   * QA: a plant's size on screen right now through the live camera — the moment's plant, or the last one shown —
   * its middle (0..1, y down) and its height as a share of the screen's, at its current size (the pop included).
   * (b6) `tag`: its name tag's box on screen (0..1, y down: the board's corners and the stake's foot), and `facing`,
   * how squarely the board faces the lens (1 = straight on, 0 = edge on).
   */
  measure(d: WorldDirector, habitId?: string): { habitId: string; x: number; y: number; share: number; tag: { x0: number; x1: number; y0: number; y1: number }; facing: number } | null {
    const id = habitId ?? this.plantId ?? this.lastPlant;
    // (info() brings each plant's size up to date: the pop's stretch)
    const p = id ? (d.islands.plants.info().find((q) => q.habitId === id) ?? null) : null;
    if (!id || !p) return null;
    const gy = groundHeight(p.x, p.z);
    const v = this.v1.set(p.x, gy + p.top * 0.5, p.z).project(this.camera);
    const x = (v.x + 1) / 2;
    const y = (1 - v.y) / 2;
    const tag = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity };
    for (const q of plantTagPoints(p.x, p.z, gy, tagPts)) {
      const s = this.v1.copy(q).project(this.camera);
      tag.x0 = Math.min(tag.x0, (s.x + 1) / 2);
      tag.x1 = Math.max(tag.x1, (s.x + 1) / 2);
      tag.y0 = Math.min(tag.y0, (1 - s.y) / 2);
      tag.y1 = Math.max(tag.y1, (1 - s.y) / 2);
    }
    for (const k of ['x0', 'x1', 'y0', 'y1'] as const) tag[k] = +tag[k].toFixed(4);
    const az = plantTagFaceAz(p.x, p.z);
    const c = this.camera.position;
    const facing = Math.max(0, (Math.sin(az) * (c.x - p.x) + Math.cos(az) * (c.z - p.z)) / (Math.hypot(c.x - p.x, c.z - p.z) || 1));
    return { habitId: id, x: +x.toFixed(4), y: +y.toFixed(4), share: +this.share(p.x, gy, p.z, p.top * (p.size ?? 1)).toFixed(4), tag, facing: +facing.toFixed(3) };
  }

  /** QA / diagnostics: the moment's time, its clip and mode, the glance or cut, what's due, and counts. */
  info() {
    return {
      t: +this.t.toFixed(3),
      held: this.holding, // (b4 r4, home)
      clip: this.clip,
      mode: this.mode,
      plant: this.plantId,
      glance: this.glancing ? +glanceWeight(this.glanceT).toFixed(3) : 0,
      // (b4 r3) the Calm / reduced cut: running, the dip's opacity, the close view on; the lawn's clearing
      cut: this.cutting,
      dip: +this.dip.toFixed(3),
      cutShown: this.cutting && cutState(this.cutT).shown,
      lawn: +this.lawn.w.toFixed(3),
      pops: this.pops.map((p) => p.habitId),
      beats: this.stats.beats,
      popped: this.stats.pops,
      glances: this.stats.glances,
      cuts: this.stats.cuts,
      last: this.stats.last ? { ...this.stats.last } : null,
      shot: this.shotReady ? { clear: this.shot.clear, petBehind: this.shot.petBehind, hud: +(this.shot.hud ?? 0).toFixed(2), lead: this.shot.lead ?? LOOK_LEADS[0], dist: +this.shot.offset.length().toFixed(3), fx: +this.shot.fx.toFixed(3), fy: +this.shot.fy.toFixed(3), tagOut: +(this.shot.tagOut ?? 0).toFixed(3), cap: this.shot.cap ?? 1 } : null,
    };
  }
}
