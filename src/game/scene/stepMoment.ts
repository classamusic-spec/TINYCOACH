/**
 * The tiny-step moment (moment batch, retention 3), the world side. A checked habit (`pet:react` 'step', from
 * habitService) on Home:
 *
 * | time | what happens |
 * |---|---|
 * | 0 – 0.22 s | Mallow stops where it is and turns to face you, quickly and off the ground (wander.ts `interrupt(true)`) |
 * | 0 – 1.0 s | a short glad beat, never the same twice in a row: a small hop, a pleased squint, a leaf wiggle (stepClips.ts) |
 * | 0.95 s | it turns a little toward the habit's plant (a three-quarter view at most) and waves; a short trail of sparkles crosses to it |
 * | 1.45 s | the plant grows: a growth pop with a soft puff (world/rooted.ts `grow`), or its new stage pops up; a soft growth sound |
 * | 1.85 s | it turns back to you |
 * | 2.5 s | over; Mallow lingers a moment, then carries on (it may stroll over to the plant later: plantsBridge.ts) |
 *
 * If the plant isn't comfortably on screen (phones show little of the island's rim), the camera glances: a two-shot of
 * Mallow and the plant from 0.85 s, held through the pop, and back by 2.35 s (1.5 s in all), then the usual framing.
 * The Today row's plant chip grows in time with the pop too (features/plants/PlantChip.tsx): the growth stays in view
 * where its row is on screen, also in Calm mode and under reduced motion, which never move the camera.
 *
 * Never blocking the next tap: a check during a moment starts a new beat at once (the next clip), the earlier plant
 * still pops on time, and only one glance runs (a quick series doesn't swing the camera about). Low stimulation (Calm
 * mode): the same beat at half the motion, no wave or sparkle trail, no camera glance, a gentler pop with no puff.
 * Reduced motion: the face alone (happy eyes, a blush), no turn, no camera move, and the plant fades in a soft pulse.
 * Asleep: Mallow keeps sleeping (a sleepy stir) and the plant still grows, quietly. Not in Watch mode, a cinematic or
 * off Home (nothing to see there). No per-frame allocation: reused vectors.
 */
import * as THREE from 'three';
import { GLAD_CLIPS, STEP_STYLE, type StepClip } from '@/game/pet/stepClips';
import { wrapAngle } from '@/game/pet/wander';
import { groundHeight } from '@/game/world/island';
import { gameEvents } from '@/game/core/events';
import { useStage } from './stageStore';
import { sound } from '@/sound/soundEngine';
import type { FocusBand } from './focusCamera';
import type { WorldDirector } from './WorldDirector';

/** The moment's timeline (seconds after the check). */
export const STEP_TIMES = { send: 0.95, trail: 1.13, pop: 1.45, back: 1.85, end: 2.5 } as const;
/** The camera glance (seconds): starts, eases in, holds through the pop, eases back: 1.5 s in all. */
export const GLANCE = { start: 0.85, in: 0.42, hold: 0.58, out: 0.5 } as const;
const GLANCE_LEN = GLANCE.in + GLANCE.hold + GLANCE.out;
/** Turning toward the plant stops at a three-quarter view (radians from facing you). */
const MAX_TOWARD = 0.85;
/**
 * The glance is a two-shot: the view's own direction, aimed between Mallow and the plant, pulled back only as far as
 * both need to fit in the free band (on a phone its width is the limit, beside the care column), at most MAX_PULL
 * further than the view was.
 */
const MAX_PULL = 1.2;
/** Air around the two (world units), and the share of the band's half-width they may use (phones: the care column). */
const AIR = 0.3;
const WIDE_USE = 0.82;
const PORTRAIT_USE = 0.66;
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
  /** Mallow's ground position, and its height (scaled). */
  pet: THREE.Vector3;
  petHeight: number;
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
  private glanceT = 0;
  private glanceDelay = 0;
  /** The plant the glance shows (its ground x, z and height). */
  private readonly glancePlant = { x: 0, z: 0, top: 0.3 };
  private readonly aim = new THREE.Vector3();
  private readonly out = { x: 0.5, y: 0.5 };
  private readonly fwd = new THREE.Vector3();
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private static readonly WORLD_UP = new THREE.Vector3(0, 1, 0);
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
    if (this.stats.last) this.stats.last.habitId = habitId;
    // the glance: only when the plant is off to the side or behind the interface, the motion allows it, and no glance
    // (or quick series) is under way
    if (this.mode === 'full' && !o.tour && !this.glancing && !series && !this.planted(p, o.band, o.portrait)) {
      this.glancePlant.x = p.x;
      this.glancePlant.z = p.z;
      this.glancePlant.top = p.top;
      this.glancing = true;
      this.glanceT = 0;
      this.glanceDelay = Math.max(0, GLANCE.start - this.t);
      this.stats.glances += 1;
      if (this.stats.last) this.stats.last.glance = true;
    }
    return true;
  }

  /** The plant is comfortably on screen now (its middle inside the free band). */
  private planted(p: { x: number; z: number; top: number }, band: FocusBand | null, portrait: boolean): boolean {
    const v = this.v1.set(p.x, groundHeight(p.x, p.z) + p.top * 0.5, p.z).project(this.camera);
    return inBand({ x: (v.x + 1) / 2, y: (1 - v.y) / 2, z: v.z }, band, portrait);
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
        const cam = this.camera.position;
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
   * WorldDirector.updateCamera, after "Show me on the island": while the glance runs, blend the view's framing toward a
   * two-shot of Mallow and the plant (see MAX_PULL). `pet` is Mallow's ground position and height; `follow` is what the
   * director adds on top for the companion. Returns the screen focus (a reused object); the director glides fast while
   * `glancing`.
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
    const w = glanceWeight(this.glanceT);
    const q = this.glancePlant;
    const P = o.pet;
    const pMid = P.y + o.petHeight * 0.5;
    const qMid = groundHeight(q.x, q.z) + q.top * 0.5;
    // the camera's own axes for this view (looking along −offset)
    const fwd = this.fwd.copy(offset).negate().normalize();
    const right = this.right.crossVectors(fwd, StepMoment.WORLD_UP).normalize();
    const up = this.up.crossVectors(right, fwd);
    // how far apart the two are across the screen and up it (world units), and the room each half of the band gives
    const dx = (q.x - P.x) * right.x + (q.z - P.z) * right.z;
    const dy = (q.x - P.x) * up.x + (qMid - pMid) * up.y + (q.z - P.z) * up.z;
    const b = o.band ?? { top: 0.08, bottom: 0.92, left: 0, right: 1 };
    const tanV = Math.tan(THREE.MathUtils.degToRad(o.fov / 2));
    const halfW = tanV * o.aspect * (b.right - b.left) * (o.portrait ? PORTRAIT_USE : WIDE_USE);
    const halfH = tanV * (b.bottom - b.top) * 0.85;
    const needW = (Math.abs(dx) / 2 + AIR) / Math.max(1e-3, halfW);
    const needH = (Math.abs(dy) / 2 + o.petHeight * 0.5 + AIR) / Math.max(1e-3, halfH);
    const len0 = offset.length();
    const len = Math.min(len0 * MAX_PULL, Math.max(len0, needW, needH));
    // aimed halfway between them (in the follow's frame: the director adds the follow on top)
    this.aim.set((P.x + q.x) / 2, (pMid + qMid) / 2, (P.z + q.z) / 2).sub(o.follow);
    target.lerp(this.aim, w);
    offset.setLength(THREE.MathUtils.lerp(len0, len, w));
    // both centred in the band (on a phone, its part left of the care column)
    const cx = o.portrait ? b.left + (b.right - b.left) * 0.42 : (b.left + b.right) / 2;
    const cy = b.top + (b.bottom - b.top) * 0.52;
    this.out.x = THREE.MathUtils.lerp(fx, cx, w);
    this.out.y = THREE.MathUtils.lerp(fy, cy, w);
    return this.out;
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
    };
  }
}
