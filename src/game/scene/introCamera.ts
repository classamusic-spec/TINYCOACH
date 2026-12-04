/**
 * The opening's 3D half (opening scope, splash v4): the first-run establishing shot and the returning settle.
 *
 * - **First run.** A new person's first world reveal (the onboarding view on the intro card, the seed not hatched)
 *   right after the splash's fly-through hand-off, so the two read as one shot: the camera waits high in the clouds
 *   above the island while the splash is up, then descends in a gentle arc (a partial orbit) to today's onboarding
 *   framing over ~3 s, easing in and out. Soft cloud puffs placed ahead of the start pose pass the lens and thin out
 *   as it drops; the sleeping seed catches a soft pool of light that fades once the camera has settled.
 *   It never blocks anything: the intro card arrives as always, and any tap or key, or moving on (Next, Skip),
 *   hurries the rest (up to 5× faster, still easing out). It plays only when the splash played in this page load
 *   (index.html marks a splash already seen this session with `tc-no-boot`), once per load: a reload mid-onboarding
 *   or a remounted world never replays it.
 * - **Returning.** No flight: the camera waits a touch further out while the splash is up and settles into the Home
 *   framing in 0.7 s as it lifts (one beat, continuing the splash's push).
 * - **Reduced motion and Calm mode's low stimulation** (`settings.calm.lowStim`) get neither: today's framing.
 *
 * The director keeps its own framing (target, offset, lens focus); this only bends the offset, from one hook in
 * WorldDirector.updateCamera. The clouds and the light are one mesh (one draw call while the shot runs, none after),
 * drawn with premultiplied alpha so the soft clouds blend and the light adds in the same draw. No allocations per frame.
 */
import * as THREE from 'three';
import { PET_GLOBALS } from '@/game/pet/materials';
import { CLOUD_UNIFORMS } from '@/game/world/atmosphere';
import { useSettings } from '@/stores/settingsStore';
import { useStage, type StageView } from './stageStore';

/** What the bend reads from the director's input (a structural subset of DirectorInput). */
export interface IntroInput {
  view: StageView;
  reduced: boolean;
  stage: number;
  aspect: number;
  onboardingProgress?: number | null;
  cinematic: unknown;
}

/** A bend of the settled framing: where the camera starts, relative to where it settles. */
export interface Bend {
  /** Distance from the target at the start, × the settled distance. */
  dist: number;
  /** The start looks down at least this steeply (degrees)… */
  minPitch: number;
  /** …and at least this much more steeply than the settled framing (degrees). */
  addPitch: number;
  /** Degrees around the island the camera swings through on the way down (a partial orbit). */
  orbit: number;
}

/** First run: high in the clouds above the island, a third of the way round. */
export const SHOT: Bend = { dist: 1.75, minPitch: 52, addPitch: 0, orbit: -34 };
/** Phones start a little lower (the island is framed smaller there, so the haze would hide the seed). */
export const SHOT_PHONE_DIST = 1.55;
/** Returning: a touch further out and higher, settling in. */
export const SETTLE: Bend = { dist: 1.07, minPitch: 0, addPitch: 2.5, orbit: 0 };
/** Seconds: the descent on phones and on wide screens (more island to cross), and the returning settle. */
export const SHOT_S = 3.0;
export const SHOT_WIDE_S = 3.3;
export const SETTLE_S = 0.7;
/** Once hurried, the rest plays this many times faster (ramping in over HURRY_RAMP_S, so it never jerks). */
export const HURRY = 5;
export const HURRY_RAMP_S = 0.25;
/** How quickly the camera follows the bent framing (per second; the director's own glide is 2.2). */
const TRACK_RATE = 9;
/** The longest step the shot takes in one frame (s): after a stall (a busy main thread) it carries on, never jumps. */
export const MAX_STEP_S = 0.05;

export type OpeningKind = 'shot' | 'settle' | 'none';
export type OpeningPhase = 'pending' | 'hold' | 'run' | 'done';

const clamp01 = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : Number.isFinite(x) ? x : 0);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rad = (d: number) => (d * Math.PI) / 180;

/** The descent's shape (smoothstep): still at both ends, so it leaves the hold gently and lands softly. */
export function easeInOut(u: number): number {
  const x = clamp01(u);
  return x * x * (3 - 2 * x);
}

/** The returning settle (cubic ease-out). */
export function easeOut(u: number): number {
  const x = clamp01(u);
  return 1 - (1 - x) * (1 - x) * (1 - x);
}

/**
 * Bend a settled camera offset (target → camera) toward its start pose: `s` 0 = the start, 1 = the settled offset
 * exactly (returned untouched). Distance moves in log space (a steady push), pitch and azimuth linearly (an arc).
 * Mutates and returns `offset`.
 */
export function bendOffset<T extends { x: number; y: number; z: number }>(offset: T, s: number, b: Bend): T {
  const k = clamp01(s);
  if (k >= 1) return offset;
  const r1 = Math.hypot(offset.x, offset.y, offset.z);
  if (!(r1 > 1e-6)) return offset;
  const el1 = Math.asin(Math.max(-1, Math.min(1, offset.y / r1)));
  const az1 = Math.atan2(offset.x, offset.z);
  const el0 = Math.max(el1 + rad(b.addPitch), rad(b.minPitch));
  const el = el0 + (el1 - el0) * k;
  const az = az1 + rad(b.orbit) * (1 - k);
  const r = r1 * Math.pow(b.dist, 1 - k);
  const c = Math.cos(el);
  offset.x = r * c * Math.sin(az);
  offset.y = r * Math.sin(el);
  offset.z = r * c * Math.cos(az);
  return offset;
}

/** Advance the descent's clock: real time, or up to HURRY× once hurried `hurriedFor` seconds ago (null = not). */
export function stepClock(clock: number, dt: number, hurriedFor: number | null): number {
  const rate = hurriedFor === null ? 1 : 1 + (HURRY - 1) * clamp01(hurriedFor / HURRY_RAMP_S);
  return clock + Math.min(MAX_STEP_S, Math.max(0, dt)) * rate;
}

/** The pool of light on the seed: it gathers as the camera arrives and fades away after it settles. */
export function poolLight(s: number, after: number): number {
  return smooth(0.45, 0.95, s) * (1 - smooth(0.5, 2.1, after));
}

/** The clouds thin as the camera drops, and clear at once (0.3 s) when it's hurried. */
export function cloudFade(s: number, hurriedFor: number | null = null): number {
  return (1 - smooth(0.15, 0.62, s)) * (hurriedFor === null ? 1 : 1 - smooth(0, 0.3, hurriedFor));
}

/** Calm mode's low stimulation (calm scope: `settings.calm.lowStim`), read loosely so this compiles before it merges. */
export function lowStim(): boolean {
  return !!(useSettings.getState() as { calm?: { lowStim?: boolean } }).calm?.lowStim;
}

/** The splash played in this page load (index.html adds `tc-no-boot` when it was already seen this session). */
function splashThisLoad(): boolean {
  return typeof document !== 'undefined' && !document.documentElement.classList.contains('tc-no-boot');
}

/** One opening per page load: a remounted world (or a second director) never replays it. */
let decided = false;
/** Tests: forget that this page load already had its opening. */
export function __resetOpening(): void {
  decided = false;
}

/** Which opening this first visible frame gets. */
export function decideOpening(input: IntroInput, splashUp: boolean, splashPlayed: boolean, calm: boolean): OpeningKind {
  if (input.reduced || calm) return 'none';
  if (input.view === 'onboarding' && input.stage === 0 && !((input.onboardingProgress ?? 0) > 0) && splashPlayed) return 'shot';
  if (input.view === 'home' && splashUp) return 'settle';
  return 'none';
}

/*
 * The clouds the camera flies through, laid out ahead of the start pose: [u, v, depth, size, alpha]. u/v run across
 * the start view (±1 = its edges), depth is in world units ahead of it, size in half-view-heights at that depth.
 * Near puffs frame the edges like the splash's near clouds; mid and far ones ring a gap over the island, so it shows
 * from the first frame and the ring parts past the lens as the camera pushes through. Far first (drawn first).
 */
const PUFFS: readonly (readonly [number, number, number, number, number])[] = [
  [0.62, 0.22, 13.2, 0.44, 0.5],
  [-0.6, -0.18, 12.4, 0.46, 0.5],
  [0.18, 0.62, 11.6, 0.42, 0.5],
  [-0.22, -0.6, 10.8, 0.44, 0.55],
  [0.05, -0.92, 9.2, 0.52, 0.7],
  [0.02, 0.92, 8.8, 0.52, 0.7],
  [0.72, -0.5, 8.2, 0.54, 0.75],
  [-0.66, -0.62, 7.6, 0.56, 0.75],
  [0.74, 0.62, 7.2, 0.56, 0.78],
  [-0.8, 0.46, 6.6, 0.58, 0.78],
  [1.36, 0.08, 4.6, 0.8, 0.92],
  [-1.42, -0.02, 4.4, 0.84, 0.92],
  [-1.0, -0.86, 3.8, 0.9, 1],
  [1.18, 0.5, 3.4, 0.96, 1],
  [1.06, -0.84, 3.2, 0.92, 1],
  [-1.14, 0.76, 2.9, 0.94, 1],
];
/** [kind, size, alpha] of the light: 1 = the pool on the ground (radius), 2 = the soft shaft above it (half-width). */
const LIGHT: readonly (readonly [number, number, number])[] = [
  [1, 1.15, 0.6],
  [2, 0.8, 0.26],
];

const VERT = /* glsl */ `
  attribute vec3 aCenter;
  attribute vec4 aInfo;
  uniform mat4 uRig;
  uniform vec3 uAnchor;
  uniform float uTanH, uSizeK, uFade, uGlow;
  varying vec2 vP, vNdc;
  varying float vKind, vA, vSeed;
  void main(){
    vP = position.xy;
    vKind = aInfo.x;
    vSeed = aInfo.z;
    vec4 mv;
    if (aInfo.x < 0.5) {
      // a cloud puff: placed in the start view (uRig), billboarded, sized to the view at its depth; it fades as it
      // nears the lens (no screen-filling sheet) and with the shot
      mv = viewMatrix * (uRig * vec4(aCenter, 1.0));
      mv.xy += position.xy * aInfo.y * uSizeK * uTanH * -aCenter.z;
      vA = aInfo.w * uFade * smoothstep(1.2, 3.6, -mv.z);
    } else if (aInfo.x < 1.5) {
      // the pool of light, flat on the ground around the seed
      mv = viewMatrix * vec4(uAnchor + vec3(position.x * aInfo.y, 0.035, position.y * aInfo.y * 0.72), 1.0);
      vA = aInfo.w * uGlow;
    } else {
      // the shaft: an upright quad through the seed, turned to the camera about the vertical
      vec2 r = vec2(viewMatrix[0][0], viewMatrix[2][0]);
      r = r / max(length(r), 1e-4);
      mv = viewMatrix * vec4(uAnchor + vec3(r.x, 0.0, r.y) * position.x * aInfo.y + vec3(0.0, (position.y * 0.5 + 0.5) * 4.6, 0.0), 1.0);
      vA = aInfo.w * uGlow;
    }
    gl_Position = projectionMatrix * mv;
    vNdc = gl_Position.xy / max(gl_Position.w, 1e-4);
  }`;

const FRAG = /* glsl */ `
  uniform vec3 uCloud, uShade, uLight;
  uniform vec4 uClear;
  uniform float uNight;
  varying vec2 vP, vNdc;
  varying float vKind, vA, vSeed;
  float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h12(i), h12(i + vec2(1.0, 0.0)), f.x), mix(h12(i + vec2(0.0, 1.0)), h12(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main(){
    if (vA < 0.002) discard;
    vec2 p = vP;
    // sunlight gold by day, a softer moonlight silver at night
    vec3 tint = mix(vec3(1.0, 0.88, 0.64), vec3(0.47, 0.5, 0.62), uNight);
    if (vKind < 0.5) {
      // a cumulus like the splash's: lumps on a level base, its edge eroded by noise, lit from above in the hour's
      // cloud colours (each puff mirrored and proportioned by its seed)
      vec2 q = vec2(p.x * (fract(vSeed * 3.7) > 0.5 ? -1.0 : 1.0), p.y);
      float w = 0.85 + 0.3 * fract(vSeed * 5.3);
      float d = min(min(length(q - vec2(-0.42 * w, -0.16)) - 0.38, length(q - vec2(0.4 * w, -0.2)) - 0.34),
                    min(length(q - vec2(-0.04, 0.12)) - 0.5 * w, length(q - vec2(0.0, -0.3)) - 0.32));
      d = max(d, -(q.y + 0.52));
      // (the quad's corners are well outside the silhouette: skip them before any noise or blending)
      if (d > 0.24) discard;
      float nn = n2(q * 3.4 + vSeed * 13.0);
      d += (nn - 0.5) * 0.2;
      // the clouds part around the seed: the hero is never veiled while it's introduced
      float clear = smoothstep(uClear.z * 0.35, uClear.z, length((vNdc - uClear.xy) * vec2(1.0, uClear.w)));
      float a = (1.0 - smoothstep(-0.08, 0.14, d)) * vA * clear;
      vec3 c = mix(uShade, uCloud, smoothstep(-0.5, 0.42, q.y + (nn - 0.5) * 0.3));
      // by night the clouds are moonlit, with a soft silver lift (never murky smoke, never daytime-bright)
      c = mix(c, c * 0.75 + vec3(0.12, 0.14, 0.22), uNight * 0.6);
      gl_FragColor = vec4(c * a, a);
    } else if (vKind < 1.5) {
      float a = 1.0 - min(1.0, length(p));
      gl_FragColor = vec4(uLight * tint * (a * a * vA), 0.0);
    } else {
      float across = pow(max(0.0, 1.0 - abs(p.x)), 2.2);
      float along = smoothstep(-1.0, -0.6, p.y) * (1.0 - smoothstep(-0.1, 1.0, p.y));
      gl_FragColor = vec4(uLight * tint * (across * along * vA), 0.0);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function buildGeometry(): THREE.BufferGeometry {
  const n = PUFFS.length + LIGHT.length;
  const pos = new Float32Array(n * 12);
  const center = new Float32Array(n * 12);
  const info = new Float32Array(n * 16);
  const index: number[] = [];
  const corners = [-1, -1, 1, -1, 1, 1, -1, 1];
  // the light first (additive: order-free), then the puffs far → near so nearer ones blend over farther ones
  const quads = [...LIGHT.map(([kind, size, a], i) => ({ c: [0, 0, 0], i: [kind, size, i, a] })), ...PUFFS.map(([u, v, d, size, a], i) => ({ c: [u * d, v * d, -d], i: [0, size, i * 0.37 + 0.11, a] }))];
  quads.forEach((q, k) => {
    for (let j = 0; j < 4; j += 1) {
      pos.set([corners[j * 2]!, corners[j * 2 + 1]!, 0], (k * 4 + j) * 3);
      center.set(q.c, (k * 4 + j) * 3);
      info.set(q.i, (k * 4 + j) * 4);
    }
    const b = k * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aCenter', new THREE.BufferAttribute(center, 3));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setIndex(index);
  return g;
}

export class IntroCamera {
  /** The clouds the camera flies through and the light on the seed (one draw while the shot runs). */
  readonly mesh: THREE.Mesh;
  private kind: OpeningKind | null = null;
  private phase: OpeningPhase = 'pending';
  /** Curve time (s), the eased progress, seconds since a hurry (null = none), seconds since the shot settled. */
  private clock = 0;
  private s = 0;
  private hurriedFor: number | null = null;
  private after = -1;
  private snap = false;
  private listening = false;
  /** QA: hold the shot at this progress (stills), null = play. */
  private frozen: number | null = null;
  private readonly lastTarget = new THREE.Vector3();
  private readonly ax = new THREE.Vector3();
  private readonly ay = new THREE.Vector3();
  private readonly az = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly sv = new THREE.Vector3();
  /** The start pose's offset (the settled one, bent all the way back). */
  private readonly start = new THREE.Vector3();
  private readonly ndc = new THREE.Vector3();
  private readonly u = {
    uRig: { value: new THREE.Matrix4() },
    uAnchor: { value: new THREE.Vector3() },
    uTanH: { value: Math.tan(rad(15)) },
    uSizeK: { value: 1 },
    uFade: { value: 1 },
    uGlow: { value: 0 },
    /** The seed on screen (NDC x, y), how wide a gap the clouds leave around it (in NDC widths), and 1 / aspect. */
    uClear: { value: new THREE.Vector4(0, 0, 0.4, 1) },
    uCloud: CLOUD_UNIFORMS.uCloud,
    uShade: CLOUD_UNIFORMS.uCloudShade,
    uLight: PET_GLOBALS.uLightColor,
    uNight: PET_GLOBALS.uNight,
  };

  constructor() {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      premultipliedAlpha: true,
      // (always in front: the clouds hang between the lens and the island, and the light falls over the grass blades
      // and the seed itself)
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(buildGeometry(), mat);
    this.mesh.name = 'opening-clouds';
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 8;
    this.mesh.visible = false;
  }

  /**
   * The first-run shot, for the screen's cards (published as `useStage.opening`): null until this director has decided
   * its opening, true while the shot waits under the splash or plays, false once it has landed (or when none plays).
   */
  get playing(): boolean | null {
    if (this.kind === null) return null;
    return this.kind === 'shot' && this.phase !== 'done';
  }

  /** A tap or a key while the camera descends hurries the rest. */
  private readonly onInput = () => {
    if (this.phase === 'run' && this.hurriedFor === null) this.hurriedFor = 0;
  };

  private listen(on: boolean) {
    if (on === this.listening || typeof window === 'undefined') return;
    this.listening = on;
    const opts = { capture: true, passive: true } as const;
    if (on) {
      window.addEventListener('pointerdown', this.onInput, opts);
      window.addEventListener('keydown', this.onInput, opts);
    } else {
      window.removeEventListener('pointerdown', this.onInput, opts);
      window.removeEventListener('keydown', this.onInput, opts);
    }
  }

  private finish(abort: boolean) {
    this.phase = 'done';
    this.s = 1;
    this.listen(false);
    this.after = abort || this.kind !== 'shot' ? -1 : 0;
    if (this.after < 0) this.mesh.visible = false;
  }

  /**
   * Bend this frame's framing (the director's settled offset from its target, changed in place; the lens focus is
   * kept, so the island stays in the free band all the way down) and return how fast the camera should follow it this
   * frame (0..1), or -1 for the director's own glide.
   */
  shape(dt: number, input: IntroInput, pet: THREE.Vector3, target: THREE.Vector3, offset: THREE.Vector3, camera?: THREE.Camera): number {
    if (this.kind === null) {
      if (input.view === 'hidden') return -1;
      this.kind = decided ? 'none' : decideOpening(input, useStage.getState().splashUp, splashThisLoad(), lowStim());
      decided = true;
      if (this.kind === 'none') this.phase = 'done';
      else {
        this.phase = 'hold';
        this.snap = true;
      }
    }
    if (this.phase === 'done') {
      this.paintAfter(dt, pet);
      return -1;
    }
    const shot = this.kind === 'shot';
    // Leaving the view or turning motion down ends it at once (and the settle steps aside for a cinematic).
    if (input.view !== (shot ? 'onboarding' : 'home') || input.reduced || lowStim() || (!shot && !!input.cinematic)) {
      this.finish(true);
      return -1;
    }
    if (this.phase === 'hold') {
      // the clouds wait where the start pose looks, and stay put in the world once the camera moves off
      if (shot) this.placeClouds(target, bendOffset(this.start.copy(offset), 0, this.bend(input)), input.aspect);
      if (!useStage.getState().splashUp && this.frozen === null) {
        this.phase = 'run';
        if (shot) this.listen(true);
      }
    } else {
      // moving on (Next, Skip, the hatch) hurries it like a tap does
      if (shot && this.hurriedFor === null && ((input.onboardingProgress ?? 0) > 0 || !!input.cinematic)) this.hurriedFor = 0;
      if (this.hurriedFor !== null) this.hurriedFor += dt;
      this.clock = stepClock(this.clock, dt, this.hurriedFor);
    }
    const u = this.frozen ?? this.clock / (shot ? (input.aspect < 0.95 ? SHOT_S : SHOT_WIDE_S) : SETTLE_S);
    this.s = shot ? easeInOut(u) : easeOut(u);
    bendOffset(offset, this.s, shot ? this.bend(input) : SETTLE);
    this.lastTarget.copy(target);
    if (shot) {
      this.u.uAnchor.value.copy(pet);
      this.u.uFade.value = cloudFade(this.s, this.hurriedFor);
      this.u.uGlow.value = poolLight(this.s, 0);
      // where the seed is on screen (last frame's camera is close enough for a soft gap in the clouds)
      if (camera) {
        const c = this.ndc.set(pet.x, pet.y + 0.4, pet.z).project(camera);
        this.u.uClear.value.set(c.x, c.y, 0.4, 1 / Math.max(0.3, input.aspect));
      }
      // Drawn from the lift on (QA stills aside): under the splash it can't be seen, and keeping it out of the world's
      // first frames keeps its shader compile off the frame that tells the splash the world is ready.
      this.mesh.visible = this.phase === 'run' || this.frozen !== null;
    }
    if (u >= 1 && this.frozen === null) this.finish(false);
    const k = this.snap ? 1 : 1 - Math.exp(-dt * TRACK_RATE);
    this.snap = false;
    return k;
  }

  /** The first-run start pose: phones start a little lower than wide screens. */
  private bend(input: IntroInput): Bend {
    return input.aspect < 0.95 ? this.phoneShot : SHOT;
  }
  private readonly phoneShot: Bend = { ...SHOT, dist: SHOT_PHONE_DIST };

  /** After the shot: the pool of light fades out, then the mesh hides (no draw call). */
  private paintAfter(dt: number, pet: THREE.Vector3) {
    if (this.after < 0) return;
    this.after += dt;
    this.u.uAnchor.value.copy(pet);
    this.u.uFade.value = 0;
    this.u.uGlow.value = poolLight(1, this.after);
    if (this.u.uGlow.value <= 0.001) {
      this.after = -1;
      this.mesh.visible = false;
    }
  }

  /** The start view's frame (camera basis at the start pose, scaled to the view's half-extents per unit of depth). */
  private placeClouds(target: THREE.Vector3, offset: THREE.Vector3, aspect: number) {
    const z = this.az.copy(offset).normalize();
    const x = this.ax.set(0, 1, 0).cross(z);
    if (x.lengthSq() < 1e-8) x.set(1, 0, 0);
    x.normalize();
    const y = this.ay.copy(z).cross(x);
    const tanH = this.u.uTanH.value;
    this.u.uRig.value
      .makeBasis(x, y, z)
      .setPosition(this.at.copy(target).add(offset))
      .scale(this.sv.set(tanH * Math.max(0.3, aspect), tanH, 1));
    // phones: the puffs are sized to the view's height, so a narrow view gets slimmer ones
    this.u.uSizeK.value = Math.min(1, Math.max(0.62, Math.sqrt(aspect)));
  }

  /**
   * QA (`setState('intro=…')`): `replay` plays the first-run shot again from the start pose on the onboarding view (as
   * if the splash had just lifted), `hold` waits at the start pose, a number 0..1 freezes it there (stills), `off` ends it.
   */
  qa(v: string | undefined): void {
    if (v === 'off') {
      this.frozen = null;
      if (this.kind !== null && this.phase !== 'done') this.finish(true);
      return;
    }
    const at = Number(v);
    this.kind = 'shot';
    this.phase = 'hold';
    this.frozen = v === 'replay' ? null : v === 'hold' || !Number.isFinite(at) ? 0 : clamp01(at);
    this.clock = 0;
    this.hurriedFor = null;
    this.after = -1;
    this.snap = true;
  }

  /** QA diagnostics (`__THREE_GAME_DIAGNOSTICS__.intro`): what plays, how far along, and where the camera is. */
  info(camera: THREE.Camera) {
    const p = camera.position;
    return {
      kind: this.kind ?? 'pending',
      phase: this.phase,
      progress: Number(this.s.toFixed(3)),
      hurried: this.hurriedFor !== null,
      clouds: Number(this.u.uFade.value.toFixed(3)),
      light: Number(this.u.uGlow.value.toFixed(3)),
      drawn: this.mesh.visible,
      camera: { x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)), z: Number(p.z.toFixed(3)) },
      distance: Number(p.distanceTo(this.lastTarget).toFixed(3)),
    };
  }

  dispose(): void {
    this.listen(false);
  }
}
