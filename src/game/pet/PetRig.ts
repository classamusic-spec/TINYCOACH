/**
 * PetRig — the procedural, fully animated 3D companion.
 *
 * Hierarchy:  root → yaw → hop → squash(pivot at feet) → body(tilt) → {mesh, face, head attachments, arms}
 * Animation = base state (idle / sleep / focus) + one-shot action clip
 * (happy, celebrate, tap, water, sunlight, play, comfort, curious, excited,
 * wave, yawn, wake; bond tricks adore, twirl, peekaboo, sniff, bow; care's eat and nibble) + blink + look-at + spring-driven secondary motion on
 * every leaf/ear/flower/crystal. Evolution uses `setCharge`/`flash`.
 *
 * (b11 looks) Every form is built from its classic colors in pet/looks.ts (`CLASSIC`), each part tagged with its
 * name there; `setFormLook` recolors those same materials for a season or the night (a 0.4 s cross-fade of the
 * colors, a cut under reduced motion): no rebuild, nothing new allocated per change.
 */
import * as THREE from 'three';
import type { PetAction } from '@/game/core/events';
import {
  createOutline,
  createSticker,
  createToonGloss,
  PET_GLOBALS,
  type OutlineMaterial,
  type ToonGlossMaterial,
  type ToonGlossOptions,
} from './materials';
import {
  arcGeometry,
  carveFeet,
  chibiHeadY,
  chibiHullGeometry,
  chibiProfile,
  chibiTopY,
  crystalGeometry,
  FEET_CARVE,
  gemGeometry,
  HULL_DETAIL,
  hullGeometry,
  latheBody,
  leafGeometry,
  openMouthGeometry,
  placeOnSurface,
  profileBody,
  puffyFlowerGeometry,
  radialTexture,
  smileGeometry,
  sphereBody,
  type BodyShape,
  type ChibiSpec,
  type FeetCarve,
  type LeafOptions,
} from './geometry';
import { createSparkleField, type SparkleField } from './sparkles';
import { buildHat, STAGE_SCALE as HAT_SCALE } from './hats';
import { gaitFor, HOP, SKIP, type GaitKind } from './gait';
import type { Activity } from '@/game/world/walkMap';
// touch (gestures on the companion): its reaction clips, the held pose and the ease-over between reactions
import { createTouchRig, TOUCH_ACTIONS, touchCarry, touchHold, type TouchRig } from './touchClips';
// moment batch: the tiny-step moment's glad beats (stepClips.ts)
import { STEP_ACTIONS } from './stepClips';
// b7 together: Mallow's small version of your task (mimicClips.ts), played like a stroll's held activity
import { isMimicClip, MIMIC_ACTIONS, type MimicAction } from './mimicClips';
// b7 energy: a slow day's calmer idle (slowDay.ts)
import { SLOW_IDLE } from './slowDay';
import { isTouchClip } from '@/game/rules/touch';
// b11 looks: the forms' colors for every look (one table), and how a look moves the numbers and glows
import type { FormLook } from '@/game/rules/looks';
import { CLASSIC, formPalette, LOOK_FADE, LOOK_TUNE, lookGlow, type FormPalette, type Swatch } from './looks';

export type BaseState = 'idle' | 'sleep' | 'focus';
export type EyeState = 'open' | 'happy' | 'closed' | 'wide' | 'half';
export type MouthState = 'smile' | 'open' | 'o' | 'small' | 'grin';

export interface Pose {
  hop: number;
  sx: number;
  sy: number;
  tiltX: number;
  tiltZ: number;
  yaw: number;
  offsetX: number;
  armL: number;
  armR: number;
  armFwd: number;
  perk: number;
  eyes: EyeState;
  mouth: MouthState;
  mouthScale: number;
  blush: number;
  lookX: number;
  lookY: number;
  glow: number;
  float: number;
  /** Uniform scale (breathing seed, held breath). */
  swell: number;
  /** Care (feed): puffed cheeks while chewing, 0..1 (the blush grows into round full cheeks). */
  cheeks: number;
}

interface Appendage {
  pivot: THREE.Group;
  rest: THREE.Euler;
  x: number;
  vx: number;
  z: number;
  vz: number;
  stiffness: number;
  damping: number;
  floppiness: number;
  perkScale: number;
  phase: number;
}

export interface ActionDef {
  duration: number;
  /** k = progress 0..1, s = seconds in, d = this play's length (held activities last as long as the visit). */
  apply: (k: number, s: number, p: Pose, d: number) => void;
  events?: [number, string][];
}

export type RigEventHandler = (name: string, rig: PetRig) => void;

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const seg = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));

/** One hop: crouch → stretch/air → land squash. Returns hop height + vertical scale. */
function hop(hk: number, height: number): { y: number; sy: number; air: number } {
  if (hk <= 0 || hk >= 1) return { y: 0, sy: 1, air: 0 };
  if (hk < 0.2) return { y: 0, sy: 1 - 0.16 * Math.sin((hk / 0.2) * (Math.PI / 2)), air: 0 };
  if (hk < 0.8) {
    const f = (hk - 0.2) / 0.6;
    return { y: height * 4 * f * (1 - f), sy: 1 + 0.12 * (1 - 2 * f), air: Math.sin(f * Math.PI) };
  }
  const g = (hk - 0.8) / 0.2;
  return { y: 0, sy: 1 - 0.16 * Math.sin(g * Math.PI), air: 0 };
}

type CoreClip = Exclude<PetAction, 'sleep' | 'focus' | 'evolve' | 'step'>;

const ACTIONS: Record<CoreClip, ActionDef> = {
  happy: {
    duration: 1.15,
    events: [[0.05, 'chime']],
    apply: (k, _s, p) => {
      const a = hop(seg(k, 0.02, 0.48), 0.16);
      const b = hop(seg(k, 0.5, 0.96), 0.12);
      p.hop += a.y + b.y;
      p.sy *= a.sy * b.sy;
      const air = Math.max(a.air, b.air);
      p.armL += air * 1.0;
      p.armR += air * 1.0;
      p.eyes = 'happy';
      p.mouth = 'open';
      p.blush = 1;
      p.perk += 0.3;
    },
  },
  celebrate: {
    duration: 2.1,
    events: [
      [0.0, 'cheer'],
      [0.36, 'burst'],
    ],
    apply: (k, s, p) => {
      if (k < 0.12) {
        p.sy *= 1 - 0.22 * Math.sin((k / 0.12) * (Math.PI / 2));
      } else if (k < 0.62) {
        const f = (k - 0.12) / 0.5;
        p.hop += 0.55 * 4 * f * (1 - f);
        p.sy *= 1 + 0.16 * (1 - 2 * f);
        p.yaw += TAU * easeInOut(f);
        p.armL += 1.6;
        p.armR += 1.6;
      } else if (k < 0.74) {
        p.sy *= 1 - 0.2 * Math.sin(((k - 0.62) / 0.12) * Math.PI);
      } else {
        const g = (k - 0.74) / 0.26;
        p.tiltZ += 0.14 * Math.sin(s * 18) * (1 - g);
        p.armL += 1.2 + 0.5 * Math.sin(s * 20);
        p.armR += 1.2 - 0.5 * Math.sin(s * 20);
      }
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.6;
      p.glow += 0.25 * Math.sin(Math.PI * k);
    },
  },
  tap: {
    duration: 0.75,
    events: [[0.0, 'giggle']],
    apply: (k, s, p) => {
      const d = Math.pow(1 - k, 2);
      p.sy *= 1 - 0.2 * Math.sin(k * Math.PI * 3) * d;
      p.tiltZ += 0.16 * Math.sin(s * 26) * d;
      p.eyes = 'happy';
      p.mouth = 'open';
      p.mouthScale = 0.8;
      p.blush = 1;
      p.armL += 0.6 * d;
      p.armR += 0.6 * d;
    },
  },
  water: {
    duration: 2.6,
    events: [
      [0.08, 'water'],
      [0.74, 'shake'],
    ],
    apply: (k, s, p) => {
      const look = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.7, 0.8)));
      p.tiltX -= 0.28 * look;
      p.eyes = k < 0.72 ? 'closed' : 'happy';
      p.mouth = k < 0.72 ? 'o' : 'open';
      p.mouthScale = 0.75;
      p.blush = 0.9;
      p.perk += 0.9 * look;
      if (k > 0.25 && k < 0.7) p.tiltZ += 0.035 * Math.sin(s * 55);
      if (k >= 0.72 && k < 0.86) {
        const w = (k - 0.72) / 0.14;
        p.yaw += 0.35 * Math.sin(s * 42) * (1 - w);
      }
      const h = hop(seg(k, 0.84, 1), 0.12);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },
  sunlight: {
    duration: 2.8,
    events: [[0.05, 'sun']],
    apply: (k, s, p) => {
      const lean = easeInOut(seg(k, 0, 0.22)) * (1 - easeInOut(seg(k, 0.82, 1)));
      p.tiltX -= 0.22 * lean;
      p.armL += 1.25 * lean;
      p.armR += 1.25 * lean;
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.blush = 1;
      p.glow += 0.22 * lean;
      p.perk += 1.0 * lean;
      p.tiltZ += 0.06 * Math.sin(s * 2.2) * lean;
    },
  },
  play: {
    duration: 2.4,
    events: [
      [0.0, 'giggle'],
      [0.02, 'ball'],
    ],
    apply: (k, s, p) => {
      for (let i = 0; i < 4; i += 1) {
        const h = hop(seg(k, i * 0.24, i * 0.24 + 0.22), 0.13);
        p.hop += h.y;
        p.sy *= h.sy;
      }
      p.offsetX += 0.22 * Math.sin(k * TAU * 2) * Math.sin(Math.PI * k);
      p.tiltZ -= 0.12 * Math.cos(k * TAU * 2) * Math.sin(Math.PI * k);
      p.armL += 0.9 + 0.5 * Math.sin(s * 16);
      p.armR += 0.9 - 0.5 * Math.sin(s * 16);
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.4;
    },
  },
  comfort: {
    duration: 3.2,
    events: [[0.18, 'hearts']],
    apply: (k, s, p) => {
      const hug = easeInOut(seg(k, 0, 0.18)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.armFwd += 1.15 * hug;
      p.armL -= 0.35 * hug;
      p.armR -= 0.35 * hug;
      p.tiltZ += 0.09 * Math.sin(s * 2.1) * hug;
      p.sy *= 1 - 0.03 * hug;
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.blush = 0.9;
      p.perk -= 0.15 * hug;
    },
  },
  curious: {
    duration: 1.9,
    apply: (k, _s, p) => {
      const t = easeInOut(seg(k, 0, 0.18)) * (1 - easeInOut(seg(k, 0.82, 1)));
      p.tiltZ += 0.22 * t;
      p.lookX += (k < 0.5 ? 0.9 : -0.9) * t;
      p.lookY += 0.3 * t;
      p.eyes = 'wide';
      p.mouth = 'o';
      p.mouthScale = 0.7;
      p.perk += 0.5 * t;
    },
  },
  excited: {
    duration: 1.5,
    events: [[0.0, 'cheer']],
    apply: (k, s, p) => {
      for (let i = 0; i < 3; i += 1) {
        const h = hop(seg(k, i * 0.32, i * 0.32 + 0.3), 0.1);
        p.hop += h.y;
        p.sy *= h.sy;
      }
      p.armL += 1.3 + 0.45 * Math.sin(s * 22);
      p.armR += 1.3 + 0.45 * Math.sin(s * 22 + Math.PI);
      p.eyes = k % 0.5 < 0.25 ? 'wide' : 'happy';
      p.mouth = 'grin';
      p.blush = 1;
      p.perk += 0.6;
    },
  },
  wave: {
    duration: 1.8,
    apply: (k, s, p) => {
      const up = easeInOut(seg(k, 0, 0.15)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.armR += (1.9 + 0.35 * Math.sin(s * 14)) * up;
      p.tiltZ -= 0.06 * up;
      p.eyes = k > 0.3 ? 'happy' : 'open';
      p.mouth = 'open';
      p.mouthScale = 0.8;
      p.blush = 0.8;
    },
  },
  yawn: {
    duration: 2.0,
    events: [[0.1, 'yawn']],
    apply: (k, _s, p) => {
      const st = Math.sin(Math.PI * seg(k, 0.05, 0.8));
      p.sy *= 1 + 0.12 * st;
      p.armL += 1.5 * st;
      p.armR += 1.5 * st;
      p.eyes = 'closed';
      p.mouth = 'o';
      p.mouthScale = 0.6 + 0.9 * st;
      p.perk -= 0.2 * st;
    },
  },
  wake: {
    duration: 1.7,
    events: [[0.25, 'wake']],
    apply: (k, s, p) => {
      p.eyes = k < 0.25 ? 'half' : k < 0.32 ? 'closed' : 'open';
      const st = Math.sin(Math.PI * seg(k, 0.3, 0.75));
      p.sy *= 1 + 0.1 * st;
      p.armL += 1.4 * st;
      p.armR += 1.4 * st;
      if (k > 0.75) p.tiltZ += 0.08 * Math.sin(s * 30) * (1 - k);
      p.mouth = k > 0.7 ? 'open' : 'o';
      p.mouthScale = 0.8;
      p.perk += 0.6 * st;
    },
  },

  // ---- touch (gestures on the companion, game/pet/touchClips.ts): spin-left, spin-right, jump, squish, dizzy, giggle,
  // hug, boop, content, boing; sleepy (it plays while asleep), wobble (the seed); nod, slow-blink, lean (gentle).
  ...TOUCH_ACTIONS,

  // ---- moment batch: the tiny-step moment's glad beats (stepClips.ts): glad-hop, leaf-wiggle, squint, send, step-turn
  ...STEP_ACTIONS,

  // ---- Bond tricks (src/game/rules/bond.ts): unlocked by care milestones, played by name through the
  // stage queue. Same pose vocabulary as above, so every form performs them in its own shape.

  /** Favorite-care reaction: a squeezy self-hug, a happy sway, hearts, a little hop. */
  adore: {
    duration: 2.2,
    events: [
      [0.1, 'hearts'],
      [0.55, 'giggle'],
    ],
    apply: (k, s, p) => {
      const hug = easeInOut(seg(k, 0, 0.16)) * (1 - easeInOut(seg(k, 0.76, 0.92)));
      p.armFwd += 1.0 * hug;
      p.armL -= 0.3 * hug;
      p.armR -= 0.3 * hug;
      p.tiltZ += 0.14 * Math.sin(s * 7) * hug;
      p.sy *= 1 - 0.05 * hug;
      p.perk += 0.45 * hug;
      p.glow += 0.12 * hug;
      p.eyes = 'happy';
      p.mouth = k < 0.5 ? 'smile' : 'open';
      p.mouthScale = 0.75;
      p.blush = 1;
      const h = hop(seg(k, 0.8, 1), 0.1);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },
  /** Up on tiptoes, arms out, one slow dancer's turn, then a tiny curtsy. */
  twirl: {
    duration: 2.0,
    events: [
      [0.08, 'giggle'],
      [0.74, 'chime'],
    ],
    apply: (k, _s, p) => {
      const up = easeInOut(seg(k, 0, 0.14)) * (1 - easeInOut(seg(k, 0.78, 0.94)));
      const spin = easeInOut(seg(k, 0.12, 0.74));
      p.yaw += TAU * spin;
      p.float += 0.06 * up;
      p.sy *= 1 + 0.07 * up;
      p.armL += 1.35 * up;
      p.armR += 1.35 * up;
      p.tiltZ += 0.1 * Math.sin(spin * Math.PI);
      p.perk += 0.5 * up;
      p.eyes = k < 0.74 ? 'closed' : 'happy';
      p.mouth = 'smile';
      p.blush = 1;
      const curtsy = Math.sin(Math.PI * seg(k, 0.76, 1));
      p.tiltX += 0.16 * curtsy;
      p.sy *= 1 - 0.06 * curtsy;
    },
  },
  /** Crouch and hide behind both arms, one sneaky peek, then pop up wide-eyed: peekaboo! */
  peekaboo: {
    duration: 2.4,
    events: [
      [0.52, 'giggle'],
      [0.54, 'chime'],
    ],
    apply: (k, s, p) => {
      const hide = easeInOut(seg(k, 0, 0.14)) * (1 - easeInOut(seg(k, 0.48, 0.56)));
      p.armFwd += 1.35 * hide;
      p.armL += 0.55 * hide;
      p.armR += 0.55 * hide;
      p.sy *= 1 - 0.12 * hide;
      p.tiltX += 0.12 * hide;
      p.tiltZ += 0.06 * Math.sin(s * 9) * hide;
      p.perk -= 0.3 * hide;
      if (k < 0.52) {
        p.eyes = k > 0.28 && k < 0.36 ? 'half' : 'closed';
        p.lookX += k > 0.28 && k < 0.36 ? 0.5 : 0;
        p.mouth = 'small';
      } else {
        const pop = Math.sin(Math.PI * seg(k, 0.52, 0.8));
        p.armL += 1.7 * pop;
        p.armR += 1.7 * pop;
        p.perk += 0.9 * pop;
        p.eyes = k < 0.78 ? 'wide' : 'happy';
        p.mouth = 'grin';
        p.blush = 1;
      }
      const h = hop(seg(k, 0.52, 0.8), 0.13);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },
  /** Leans over to a flower at its side, one long sniff, then a dreamy, happy sigh. */
  sniff: {
    duration: 2.8,
    events: [[0.5, 'chime']],
    apply: (k, s, p) => {
      const lean = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.78, 0.98)));
      p.tiltZ -= 0.2 * lean;
      p.tiltX += 0.16 * lean;
      p.offsetX += 0.06 * lean;
      p.lookX += 0.7 * lean;
      p.lookY -= 0.6 * lean;
      p.armFwd += 0.35 * lean;
      const inhale = Math.sin(Math.PI * seg(k, 0.2, 0.48));
      p.sy *= 1 + 0.06 * inhale;
      if (k < 0.2) {
        p.mouth = 'smile';
      } else if (k < 0.5) {
        p.eyes = 'closed';
        p.mouth = 'o';
        p.mouthScale = 0.5 + 0.2 * inhale;
      } else {
        p.eyes = 'happy';
        p.mouth = 'smile';
        p.blush = 1;
        p.perk += 0.7 * lean;
        p.glow += 0.1 * lean;
        p.tiltZ += 0.05 * Math.sin(s * 5) * lean;
      }
    },
  },
  /** A deep, polite thank-you bow, then up again with both arms and a hop (hearts). */
  bow: {
    duration: 2.2,
    events: [[0.56, 'hearts']],
    apply: (k, _s, p) => {
      const bow = easeInOut(seg(k, 0.06, 0.3)) * (1 - easeInOut(seg(k, 0.46, 0.66)));
      p.tiltX += 0.42 * bow;
      p.sy *= 1 - 0.06 * bow;
      p.armFwd += 0.55 * bow;
      p.armL -= 0.2 * bow;
      p.armR -= 0.2 * bow;
      p.perk += 0.35 * bow;
      p.eyes = k < 0.5 ? 'closed' : 'happy';
      p.mouth = k < 0.5 ? 'smile' : 'open';
      p.mouthScale = 0.8;
      p.blush = k < 0.5 ? 0.8 : 1;
      const up = Math.sin(Math.PI * seg(k, 0.6, 1));
      p.armL += 1.2 * up;
      p.armR += 1.2 * up;
      const h = hop(seg(k, 0.66, 0.92), 0.1);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },

  // ---- Care (feed), care batch: a snack from the tray (features/care/feed.ts). Events drive the snack prop
  // (world/careProps.ts): 'snack' tosses it, 'catch' lands it in its hands, three 'munch' bites, 'gulp', 'yum'
  // (a favorite's hearts). New keys only; the clips above are unchanged.

  /** Catches the snack (mouth open, arms up), chews three times with puffed cheeks, swallows, a happy wiggle. */
  eat: {
    duration: 3.2,
    events: [
      [0.0, 'snack'],
      [0.19, 'catch'],
      [0.25, 'munch'],
      [0.39, 'munch-2'],
      [0.53, 'munch-3'],
      [0.67, 'gulp'],
      [0.76, 'yum'],
    ],
    apply: (k, s, p) => {
      if (k < 0.19) {
        // here it comes: a look up toward the dock's side, mouth wide open, arms ready to catch
        const a = easeInOut(seg(k, 0, 0.16));
        p.tiltX -= 0.12 * a;
        p.lookX += 0.45 * a;
        p.lookY += 0.35 * a;
        p.armFwd += 0.75 * a;
        p.armL += 0.35 * a;
        p.armR += 0.35 * a;
        p.perk += 0.45 * a;
        p.eyes = k < 0.08 ? 'wide' : 'open';
        p.mouth = 'o';
        p.mouthScale = 0.6 + 0.7 * a;
        p.blush = Math.max(p.blush, 0.8);
        return;
      }
      // caught: a little squash, then the snack held in both hands
      const caught = Math.sin(Math.PI * seg(k, 0.19, 0.26));
      p.sy *= 1 - 0.08 * caught;
      p.blush = 1;
      if (k < 0.62) {
        // three chews: cheeks puffed, the mouth working, a small bob and sway with each
        const c = (k - 0.25) / 0.123;
        const chew = k < 0.25 ? 0 : Math.max(0, Math.sin(Math.PI * (c - Math.floor(c))));
        const n = Math.max(0, Math.floor(c));
        p.cheeks = Math.min(1, seg(k, 0.22, 0.3)) * (0.9 + 0.1 * chew);
        p.sx *= 1 + 0.045 * p.cheeks;
        p.sy *= 1 - 0.035 * chew - 0.015 * p.cheeks;
        p.tiltX += 0.05 * chew;
        p.tiltZ += 0.06 * chew * (n % 2 ? -1 : 1);
        p.armFwd += 0.6;
        p.armL -= 0.12;
        p.armR -= 0.12;
        p.eyes = 'happy';
        p.mouth = chew > 0.5 ? 'o' : 'small';
        p.mouthScale = 0.35 + 0.1 * chew;
        p.perk += 0.25 * chew;
        return;
      }
      if (k < 0.74) {
        // the swallow: cheeks go down, chin up, a little gulp-stretch
        const sw = seg(k, 0.62, 0.74);
        p.cheeks = 1 - easeInOut(Math.min(1, sw * 1.6));
        p.sx *= 1 + 0.045 * p.cheeks;
        const gulp = Math.sin(Math.PI * sw);
        p.tiltX -= 0.09 * gulp;
        p.sy *= 1 - 0.05 * Math.sin(Math.PI * seg(k, 0.62, 0.68)) + 0.05 * Math.sin(Math.PI * seg(k, 0.68, 0.74));
        p.armFwd += 0.6 * (1 - sw);
        p.eyes = 'closed';
        p.mouth = 'small';
        return;
      }
      // a happy wiggle and a hop
      const w = seg(k, 0.74, 1);
      const fade = 1 - easeInOut(seg(k, 0.86, 1));
      p.tiltZ += 0.13 * Math.sin(s * 22) * fade;
      p.armL += (1.15 + 0.4 * Math.sin(s * 20)) * fade;
      p.armR += (1.15 - 0.4 * Math.sin(s * 20)) * fade;
      p.perk += 0.6 * fade;
      p.glow += 0.08 * Math.sin(Math.PI * w);
      p.eyes = 'happy';
      p.mouth = 'open';
      p.mouthScale = 0.85;
      const h = hop(seg(k, 0.82, 1), 0.1);
      p.hop += h.y;
      p.sy *= h.sy;
    },
  },
  /** The calm version (reduced motion, low stimulation): the snack fades in by the mouth, one small nod, content. */
  nibble: {
    duration: 2.4,
    events: [
      [0.0, 'snack'],
      [0.3, 'nibble'],
    ],
    apply: (k, _s, p) => {
      const nod = Math.sin(Math.PI * seg(k, 0.22, 0.62));
      p.tiltX += 0.1 * nod;
      p.cheeks = 0.45 * Math.sin(Math.PI * seg(k, 0.25, 0.85));
      p.eyes = k < 0.18 ? 'open' : 'happy';
      p.mouth = k < 0.2 ? 'o' : 'small';
      p.mouthScale = 0.5;
      p.blush = 1;
      p.lookY += 0.15 * (1 - seg(k, 0.15, 0.3));
    },
  },
};

/** Every one-shot clip, bond tricks included (the Studio previews them all). */
export const ACTION_NAMES = Object.keys(ACTIONS) as CoreClip[];

/** Ease in over the first `a` seconds of a held clip and out over its last `a` (s = seconds in, d = its length). */
const held = (s: number, d: number, a = 0.6) => easeInOut(clamp01(s / a)) * (1 - easeInOut(clamp01((s - (d - a)) / a)));

/**
 * Activities on a stroll (wander.ts): small, quiet clips (no sounds) in the same pose vocabulary, so every form does
 * them in its own shape. Kept apart from the bond tricks — the sideways "flower sniff" trick stays a milestone
 * unlock; a stroll's `smell` bends forward to the flowers in front instead. `hold` clips last as long as the visit.
 */
const ACTIVITIES: Record<Activity, ActionDef & { hold?: boolean }> = {
  /** Bend to the flowers in front, two little sniffs, a happy sigh. */
  smell: {
    duration: 3.0,
    apply: (k, s, p) => {
      const bend = easeInOut(seg(k, 0, 0.22)) * (1 - easeInOut(seg(k, 0.8, 1)));
      p.tiltX += 0.3 * bend;
      p.lookY -= 0.7 * bend;
      p.armFwd += 0.25 * bend;
      p.sy *= 1 - 0.04 * bend;
      const sniff = k > 0.25 && k < 0.6 ? Math.max(0, Math.sin(((k - 0.25) / 0.35) * Math.PI * 4)) : 0;
      p.sy *= 1 + 0.035 * sniff;
      if (k < 0.22) {
        p.mouth = 'smile';
      } else if (k < 0.62) {
        p.eyes = 'closed';
        p.mouth = 'o';
        p.mouthScale = 0.45 + 0.2 * sniff;
      } else {
        p.eyes = 'happy';
        p.blush = 1;
        p.perk += 0.6 * bend;
        p.glow += 0.08 * bend;
        p.tiltZ += 0.05 * Math.sin(s * 5) * bend;
      }
    },
  },
  /** Lean over the water, wide-eyed at the ripples, then delighted. */
  peek: {
    duration: 3.2,
    events: [[0.42, 'ripple']],
    apply: (k, s, p) => {
      const lean = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.82, 1)));
      p.tiltX += 0.26 * lean;
      p.lookY -= 0.8 * lean;
      p.sy *= 1 - 0.03 * lean;
      p.armFwd += 0.3 * lean;
      p.armL += 0.15 * lean;
      p.armR += 0.15 * lean;
      p.hop += 0.012 * Math.max(0, Math.sin(s * 6)) * lean;
      if (k < 0.45) {
        p.eyes = 'wide';
        p.mouth = 'o';
        p.mouthScale = 0.6;
      } else {
        p.eyes = 'happy';
        p.mouth = 'open';
        p.mouthScale = 0.7;
        p.blush = 1;
        p.perk += 0.4 * lean;
      }
    },
  },
  /** Gaze up at the sky (the stars at night) for a while, a slow drift of the eyes, a tiny twinkle. */
  sky: {
    duration: 5,
    hold: true,
    events: [[0.45, 'twinkle']],
    apply: (_k, s, p, d) => {
      const up = held(s, d, 0.7);
      p.tiltX -= 0.2 * up;
      p.lookY += 0.85 * up;
      p.lookX += 0.25 * Math.sin(s * 0.6) * up;
      p.sy *= 1 + 0.015 * up;
      p.eyes = up > 0.5 && Math.sin(s * 0.9) > 0.55 ? 'wide' : 'open';
      p.mouth = up > 0.5 ? 'small' : 'smile';
      p.blush = Math.max(p.blush, 0.9 * up);
      p.perk += 0.3 * up;
    },
  },
  /** Settle down for a sit, content, swaying a little. */
  sit: {
    duration: 6,
    hold: true,
    apply: (_k, s, p, d) => {
      const down = held(s, d, 0.5);
      p.sy *= 1 - 0.1 * down;
      p.armL -= 0.25 * down;
      p.armR -= 0.25 * down;
      p.armFwd += 0.15 * down;
      p.tiltZ += 0.03 * Math.sin(s * 1.1) * down;
      p.perk -= 0.2 * down;
      p.eyes = down > 0.6 ? (s % 6 < 2.5 ? 'happy' : 'half') : 'open';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, down);
    },
  },
  /**
   * (b7 morning) Sit down and watch the sky (a night of shooting stars, an aurora): the sit's settle with the gaze of
   * `sky`, eyes going wide now and then, a twinkle.
   */
  stargaze: {
    duration: 6,
    hold: true,
    events: [[0.5, 'twinkle']],
    apply: (_k, s, p, d) => {
      const down = held(s, d, 0.6);
      p.sy *= 1 - 0.09 * down;
      p.armL -= 0.22 * down;
      p.armR -= 0.22 * down;
      p.armFwd += 0.12 * down;
      p.tiltX -= 0.16 * down;
      p.lookY += 0.8 * down;
      p.lookX += 0.22 * Math.sin(s * 0.5) * down;
      p.tiltZ += 0.02 * Math.sin(s * 0.9) * down;
      p.eyes = down > 0.5 && Math.sin(s * 0.8) > 0.6 ? 'wide' : 'open';
      p.mouth = down > 0.5 ? 'small' : 'smile';
      p.blush = Math.max(p.blush, 0.8 * down);
    },
  },
  /** A big stretch: arms up, up on tiptoes, a wiggle, settle (no yawn). */
  stretch: {
    duration: 2.6,
    apply: (k, s, p) => {
      const st = Math.sin(Math.PI * seg(k, 0.05, 0.75));
      p.sy *= 1 + 0.12 * st;
      p.armL += 1.7 * st;
      p.armR += 1.7 * st;
      p.tiltX -= 0.08 * st;
      p.perk += 0.5 * st;
      p.eyes = k < 0.75 ? 'closed' : 'happy';
      p.mouth = k < 0.75 ? 'o' : 'smile';
      p.mouthScale = 0.6 + 0.5 * st;
      if (k > 0.75) p.tiltZ += 0.08 * Math.sin(s * 16) * (1 - k) * 4;
    },
  },
  /** Say hello to a visitor: a happy bounce, a wave, a few hearts. */
  greet: {
    duration: 2.6,
    events: [[0.35, 'greet-hearts']],
    apply: (k, s, p) => {
      const h = hop(seg(k, 0, 0.3), 0.08);
      p.hop += h.y;
      p.sy *= h.sy;
      const up = easeInOut(seg(k, 0.25, 0.4)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.armR += (1.9 + 0.35 * Math.sin(s * 14)) * up;
      p.tiltZ -= 0.06 * up;
      p.eyes = 'happy';
      p.mouth = 'open';
      p.mouthScale = 0.8;
      p.blush = 1;
      p.perk += 0.4;
    },
  },
  /** Look up at something lovely (a crystal, a gem, the mailbox's flag), wide-eyed, then delighted. */
  admire: {
    duration: 2.8,
    events: [[0.55, 'twinkle']],
    apply: (k, _s, p) => {
      const look = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.lookY += 0.55 * look;
      p.tiltX -= 0.1 * look;
      p.perk += 0.5 * look;
      p.glow += 0.08 * look;
      if (k < 0.5) {
        p.eyes = 'wide';
        p.mouth = 'o';
        p.mouthScale = 0.6;
      } else {
        p.eyes = 'happy';
        p.mouth = 'open';
        p.mouthScale = 0.7;
        p.blush = 1;
        p.armL += 0.4 * look;
        p.armR += 0.4 * look;
      }
    },
  },
  /** Two little taps on the door, a curious tilt, a happy hop. */
  knock: {
    duration: 2.6,
    events: [
      [0.16, 'knock'],
      [0.34, 'knock-2'],
    ],
    apply: (k, s, p) => {
      const tap = Math.sin(Math.PI * seg(k, 0.1, 0.22)) + Math.sin(Math.PI * seg(k, 0.28, 0.4));
      p.tiltX += 0.12 * tap;
      p.armFwd += 0.7 * tap;
      p.armR += 0.4 * tap;
      const tilt = easeInOut(seg(k, 0.45, 0.6)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.tiltZ += 0.18 * tilt;
      p.lookX += 0.4 * tilt;
      if (k > 0.45 && k < 0.78) {
        p.eyes = 'wide';
        p.mouth = 'o';
        p.mouthScale = 0.6;
      } else if (k >= 0.78) {
        p.eyes = 'happy';
        p.blush = 1;
      }
      const h = hop(seg(k, 0.8, 1), 0.07);
      p.hop += h.y;
      p.sy *= h.sy;
      void s;
    },
  },
  /** A gentle look around. */
  look: {
    duration: 2.2,
    apply: (k, _s, p) => {
      const t = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.85, 1)));
      p.lookX += Math.sin(k * Math.PI * 2) * 0.8 * t;
      p.lookY += 0.15 * t;
      p.tiltZ += 0.08 * Math.sin(k * Math.PI * 2) * t;
      p.mouth = 'small';
    },
  },
};

/** Activity clips the Studio can preview. */
export const ACTIVITY_NAMES = Object.keys(ACTIVITIES) as Activity[];

interface FaceSpec {
  /** Eye centre height (local, on the body surface). */
  y: number;
  eyeX: number;
  eyeW: number;
  eyeH: number;
  eyeColor: string;
  /** 0 = flat eyes (ref 2), 1 = one dot upper-left (ref 1), 2 = big + small sparkle. */
  highlights: 0 | 1 | 2;
  /** Height of the smile's corners; the curve dips `smileDepth` below them. */
  mouthY: number;
  /** Half-width of the smile. */
  mouthW: number;
  smileDepth: number;
  mouthTube: number;
  mouthColor: string;
  /** Inside of the open / "o" mouths (default a deep rose). */
  openColor?: string;
  /** Outline around the open / "o" mouths, so they read on a dark body (Starbloom). */
  mouthRim?: string;
  blushX: number;
  blushY: number;
  blushW: number;
  blushH?: number;
  blushColor: string;
  /** Resting blush (0 hides it until the companion is delighted). */
  blushBase: number;
  arcTube: number;
}

/** A leaf's drawing (its colors are its part's in pet/looks.ts). */
interface LeafShape {
  rimAmount?: number;
  spec?: number;
  leafInner?: number;
  leafShift?: number;
  veinAmount?: number;
  veinRange?: [number, number];
  veinOffset?: number;
  veinBow?: number;
  sparkle?: number;
}

type Look = Omit<ToonGlossOptions, 'yMin' | 'yMax'>;

/** (b11 looks) One color a look may change: the live value, classic's, and the cross-fade's ends. */
interface LookChannel {
  live: THREE.Color;
  classic: THREE.Color;
  from: THREE.Color;
  to: THREE.Color;
  /** The color in a look's palette (undefined: classic's). */
  pick: (p: FormPalette) => string | undefined;
  /** × the picked color (the crystals' and gems' dimmed resting glow). */
  scale: number;
}
/** (b11 looks) One number a look nudges (pet/looks.ts LOOK_TUNE), as a factor on classic's. */
interface LookNumber {
  u: THREE.IUniform<number>;
  key: 'gloss' | 'rim' | 'spec' | 'pattern';
  classic: number;
  from: number;
  to: number;
}
/** Swatch color fields → the ToonGloss uniforms they set (`emissive` is the rig's base emissive). */
const LOOK_UNIFORMS: readonly [keyof Swatch, string][] = [
  ['top', 'uTop'],
  ['bottom', 'uBottom'],
  ['shade', 'uShade'],
  ['rimColor', 'uRimColor'],
  ['bandColor', 'uBandColor'],
  ['veinColor', 'uVeinColor'],
  ['innerRimColor', 'uInnerRim'],
  ['glow', 'uGlowC'],
  ['frost', 'uFrostC'],
  ['fleck', 'uFleckC'],
];
const LOOK_NUMBERS: readonly [LookNumber['key'], string][] = [
  ['gloss', 'uGloss'],
  ['rim', 'uRim'],
  ['spec', 'uSpec'],
  ['pattern', 'uPatternStrength'],
];
/** A part's color in a palette, derived the way createToonGloss derives a missing one (bottom → top, band → bottom). */
function pickField(slot: string, field: keyof Swatch): (p: FormPalette) => string | undefined {
  return (p) => {
    const sw = p.parts[slot];
    if (!sw) return undefined;
    if (field === 'bottom') return sw.bottom ?? sw.top;
    if (field === 'bandColor') return sw.bandColor ?? sw.bottom ?? sw.top;
    return sw[field] as string | undefined;
  };
}

interface LimbOptions {
  armR?: number;
  armLen?: number;
  /** The arch carved between the feet (head radii); defaults to FEET_CARVE. */
  feet?: FeetCarve;
}

/** Arm ink relative to the body's (a full-weight ring around a nub seen end-on read as a C-curl). */
const ARM_INK = 0.6;
/** The Sprout's ink, measured on sheet 1 (≈3.9% of the ball's width). */
const SPROUT_INK = 0.04;
/** Brightest the companion's own flash may get (a stronger one turned the reveal into a flat white silhouette). */
export const FLASH_CAP = 0.3;
/** Hats are inked a little lighter than the body they sit on. */
const HAT_INK = 0.7;


/** Hat placement for crowned forms: offset from the head-top anchor, tilt (x forward, z sideways), scale. */
const HAT_JAUNTY: Record<number, HatSeat> = {
  3: { x: 0.27, y: -0.15, z: 0.17, rx: 0.2, rz: -0.55, s: 1.15 },
  4: { x: 0.17, y: -0.08, z: 0.06, rx: 0.22, rz: -0.42, s: 1.3 },
  5: { x: 0.18, y: -0.08, z: 0.04, rx: 0.22, rz: -0.42, s: 1.3 },
};

const Y_AXIS = new THREE.Vector3(0, 1, 0);
/** The contact shadow is a plane laid flat (−90° about x). */
const SHADOW_FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);

interface HatSeat {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry?: number;
  rz: number;
  s: number;
}

/**
 * Hats with a seat of their own on crowned forms (art audit 2026-11-30): the little crown sat sunk into the Blossom's
 * temple (raised, brought forward, tilted less), and the ribbon bow was buried under the Prism's gems (it now clips
 * to the side of the head, below the crown, like a hair bow).
 */
const raise = (j: HatSeat): HatSeat => ({ ...j, y: j.y + 0.07, z: j.z + 0.05, rz: -0.35 });
const HAT_SEATS: Partial<Record<string, Partial<Record<number, HatSeat>>>> = {
  'hat-crown': { 3: raise(HAT_JAUNTY[3]!), 4: raise(HAT_JAUNTY[4]!), 5: raise(HAT_JAUNTY[5]!) },
  'hat-bow': {
    3: { x: -0.4, y: -0.3, z: 0.12, rx: 0.1, ry: -0.45, rz: 0.5, s: 1.05 },
    4: { x: -0.42, y: -0.26, z: 0.02, rx: 0.1, ry: -0.45, rz: 0.5, s: 1.1 },
    5: { x: -0.44, y: -0.26, z: 0.0, rx: 0.1, ry: -0.45, rz: 0.5, s: 1.1 },
  },
};

/** Contact shadow texture is shared across rigs. */
let shadowTex: THREE.CanvasTexture | null = null;
/** Feathered blush disc, shared across rigs. */
let blushTex: THREE.CanvasTexture | null = null;

export class PetRig {
  readonly root = new THREE.Group();
  readonly yawGroup = new THREE.Group();
  /**
   * b10 (Mallow's house): squash and stretch along the way it faces as it squishes through the cottage door
   * (`setSqueeze`; the house's timeline, pet/houseVisit.ts). Between the turn and the rig's own motion, so the squish
   * runs along its way whatever pose it is in.
   */
  readonly squeezeGroup = new THREE.Group();
  readonly hopGroup = new THREE.Group();
  readonly squashGroup = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  readonly faceGroup = new THREE.Group();
  readonly headGroup = new THREE.Group();
  readonly shadow: THREE.Mesh;
  stage: number;
  body!: BodyShape;
  height = 1;
  /** Ground footprint width (drives the contact shadow; crowns don't widen it). */
  footprint = 1;
  /** Main ink thickness of the current form (hats are inked to match it). */
  inkWeight = 0.03;
  headTop = new THREE.Vector3(0, 1, 0);
  onEvent: RigEventHandler | null = null;

  private appendages: Appendage[] = [];
  private armL: THREE.Group | null = null;
  private armR: THREE.Group | null = null;
  private armRest = 0.55;
  private eyesBy: Record<EyeState, THREE.Object3D[]> = { open: [], happy: [], closed: [], wide: [], half: [] };
  private openEyeMeshes: THREE.Object3D[] = [];
  private mouthBy: Record<MouthState, THREE.Object3D | null> = { smile: null, open: null, o: null, small: null, grin: null };
  private blushMeshes: THREE.Mesh[] = [];
  private blushBase = 0.75;
  /** The blush discs' size at rest (care's puffed cheeks scale them up). */
  private blushSize: [number, number] = [0.05, 0.03];
  private facePivotY = 0;
  /** (b6 care) The face's lowest point (the mouth's dip or the blush, whichever is lower; local): the tuck-in quilt stays under it. */
  private faceBottomY = 0;
  private facePivot = new THREE.Vector3();
  private toonMats: ToonGlossMaterial[] = [];
  private outlineMats: OutlineMaterial[] = [];
  private stickerMats: THREE.Material[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private sparkles: SparkleField | null = null;
  private halo: THREE.Object3D | null = null;
  private haloY = 1.6;
  private extras: { dispose: () => void }[] = [];
  private hat: THREE.Object3D | null = null;
  private hatId: string | null = null;
  /** (b11 looks) This form's classic colors (pet/looks.ts), which its builder reads. */
  private pal: FormPalette = CLASSIC[0]!;
  /** (b11 looks) The look worn, the parts tagged while building, each color and number a look moves, the fade (1 = done). */
  private lookV: FormLook = 'classic';
  private lookParts: { mat: ToonGlossMaterial; slot: string; scale: number }[] = [];
  private lookChannels: LookChannel[] = [];
  private lookNums: LookNumber[] = [];
  private lookK = 1;
  /** (b11 looks) The night look's glow strength, one uniform shared by every part (calm: half; reduced motion: still). */
  private readonly lookGlowU = { value: 1 };
  private lowStim = false;

  private base: BaseState = 'idle';
  private action: { def: ActionDef; name: string; start: number; fired: Set<string>; duration: number } | null = null;
  private time = 0;
  private nextBlink = 2;
  private blinkT = -1;
  private nextIdle = 6;
  private nextZ = 1.5;
  private look = new THREE.Vector2();
  private lookTarget = new THREE.Vector2();
  private prev = { hop: 0, vHop: 0, tilt: 0, vTilt: 0, yaw: 0, vYaw: 0 };
  private charge = 0;
  private flashV = 0;
  private flashCap = FLASH_CAP;
  private reducedMotion = false;
  /** Extra glow (the seed brightens as onboarding goes on) and the held breath on the hatch step (0..1). */
  private glowBoost = 0;
  private breath = 0;
  private breathSmooth = 0;
  private bodyMat: ToonGlossMaterial | null = null;
  private aura: { mat: THREE.SpriteMaterial; base: number } | null = null;
  private auraScale = 1;
  /** Fraction of the form shown by a crossfade dissolve (1 = whole). */
  private shown = 1;
  /** Facing on the island (radians about +y; 0 faces +z, the Home camera). The wander brain turns it. */
  private heading = 0;
  private headingPrev = 0;
  /** Locomotion from the wander brain: gait engaged (walking or stepping round), its phase, pace, turn rate. */
  private loco = { stepping: false, moving: false, phase: 0, pace: 0, turnRate: 0 };
  /** Smoothed: gait engagement, hover (floaters), pace and its lagged copy (the lean into starts and stops). */
  private gaitAmt = 0;
  private hover = 0;
  private paceNow = 0;
  private paceSlow = 0;
  private bank = 0;
  /** How much the pointer steers the gaze (0 while walking or busy with an activity), smoothed. */
  private lookWeight = 1;
  private lookW = 1;
  /** May the rig play its own idle bits (look around, a hop…)? Off while strolling. */
  private chatter = true;
  /** b7 energy: a slow day (today's energy is low): its idle bits come less often, and only the quiet ones. */
  private slowDay = false;
  /** Ground under the companion (the contact shadow lies on it). */
  private groundN = new THREE.Vector3(0, 1, 0);
  private shadowYawQ = new THREE.Quaternion();
  /** touch (gestures): a finger holding or pulling it, and the ease-over when a reaction cuts in (touchClips.ts). */
  readonly touch: TouchRig = createTouchRig();

  constructor(stage: number) {
    this.stage = stage;
    if (!shadowTex) shadowTex = radialTexture('rgba(30,50,35,0.55)', 'rgba(30,50,35,0)');
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, toneMapped: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.006;
    this.shadow.renderOrder = 1;
    this.root.add(this.shadow);
    this.root.add(this.yawGroup);
    this.yawGroup.add(this.squeezeGroup);
    this.squeezeGroup.add(this.hopGroup);
    this.hopGroup.add(this.squashGroup);
    this.squashGroup.add(this.bodyGroup);
    this.build(stage);
  }

  // ---------------------------------------------------------------- build
  build(stage: number): void {
    this.clear();
    this.stage = stage;
    this.pal = CLASSIC[Math.max(0, Math.min(CLASSIC.length - 1, stage))]!;
    switch (stage) {
      case 0:
        this.buildSeed();
        break;
      case 1:
        this.buildSprout();
        break;
      case 2:
        this.buildBudling();
        break;
      case 3:
        this.buildBlossom();
        break;
      case 4:
        this.buildStarbloom();
        break;
      default:
        this.buildPrism();
    }
    const s = 0.25 + this.footprint;
    this.shadow.scale.set(s, s * 0.82, 1);
    if (this.hatId) this.setHat(this.hatId);
    // (b11 looks) built in classic; the look worn goes straight on (no fade on a new form)
    this.finishLook();
    if (this.lookV !== 'classic') this.retargetLook(true);
  }

  private clear() {
    // the hat's own geometry (its materials are in the lists below)
    this.hat?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    for (const g of this.geos) g.dispose();
    for (const m of [...this.toonMats, ...this.outlineMats, ...this.stickerMats]) m.dispose();
    this.sparkles?.dispose();
    this.sparkles = null;
    for (const x of this.extras) x.dispose();
    this.extras = [];
    this.armRest = 0.55;
    this.footprint = 1;
    this.inkWeight = 0.03;
    this.geos = [];
    this.toonMats = [];
    this.outlineMats = [];
    this.stickerMats = [];
    this.appendages = [];
    this.armL = this.armR = null;
    this.lookParts = [];
    this.lookChannels = [];
    this.lookNums = [];
    this.lookK = 1;
    this.eyesBy = { open: [], happy: [], closed: [], wide: [], half: [] };
    this.openEyeMeshes = [];
    this.mouthBy = { smile: null, open: null, o: null, small: null, grin: null };
    this.blushMeshes = [];
    this.halo = null;
    this.hat = null;
    this.bodyMat = null;
    this.aura = null;
    this.shown = 1;
    this.faceGroup.visible = true;
    this.bodyGroup.clear();
    this.faceGroup.clear();
    this.headGroup.clear();
    this.faceGroup.position.set(0, 0, 0);
    this.faceGroup.rotation.set(0, 0, 0);
    this.headGroup.position.set(0, 0, 0);
    this.bodyGroup.add(this.faceGroup, this.headGroup);
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    this.geos.push(g);
    return g;
  }

  /**
   * A ToonGloss part. (b11 looks) `slot`: its name in pet/looks.ts, so a look recolors it; `emissiveScale` dims the
   * resting glow (crystals, gems). Every part shares the rig's night-glow strength.
   */
  private toon(o: ToonGlossOptions, slot?: string, emissiveScale = 1): ToonGlossMaterial {
    const m = createToonGloss(o);
    if (emissiveScale !== 1) m.uniforms.uEmissive.value.multiplyScalar(emissiveScale);
    m.uniforms.uLookGlow = this.lookGlowU;
    this.toonMats.push(m);
    if (slot) this.lookParts.push({ mat: m, slot, scale: emissiveScale });
    return m;
  }

  /** An ink line. (b11 looks) `key`: its name in the form's ink table (pet/looks.ts), so a look recolors it. */
  private ink(color: string, thickness: number, key?: string): OutlineMaterial {
    const m = createOutline(color, thickness);
    this.outlineMats.push(m);
    if (key && this.pal.ink[key]) this.lookColor(m.uniforms.uColor.value, (p) => p.ink[key]);
    return m;
  }

  /** (b11 looks) An outline's color: a key in the form's ink table (or a color as it is). */
  private inkHex(key: string): string {
    return this.pal.ink[key] ?? key;
  }

  /** (b11 looks) Tag a color a look may change (its classic value is read when the form is finished). */
  private lookColor(live: THREE.Color, pick: (p: FormPalette) => string | undefined, scale = 1): void {
    this.lookChannels.push({ live, classic: live.clone(), from: new THREE.Color(), to: new THREE.Color(), pick, scale });
  }

  /** (b11 looks) The form is built: tag every part's colors and numbers, with classic's values as they are now. */
  private finishLook(): void {
    for (const { mat, slot, scale } of this.lookParts) {
      const u = mat.uniforms as Record<string, THREE.IUniform>;
      for (const [field, name] of LOOK_UNIFORMS) this.lookColor(u[name]!.value as THREE.Color, pickField(slot, field));
      // the resting glow is the base the pose's glow is added to each frame (update): that base is what a look moves
      mat.userData.baseEmissive = (mat.uniforms.uEmissive.value as THREE.Color).clone();
      this.lookColor(mat.userData.baseEmissive as THREE.Color, pickField(slot, 'emissive'), scale);
      for (const [key, name] of LOOK_NUMBERS) {
        const v = u[name]!.value as number;
        this.lookNums.push({ u: u[name] as THREE.IUniform<number>, key, classic: v, from: v, to: v });
      }
    }
    for (const c of this.lookChannels) c.classic.copy(c.live);
  }

  /**
   * (b11 looks) Aim every tagged color and number at the look worn: from where it is now, to the look's palette
   * (classic: exactly the values it was built with). `instant` (a new form, reduced motion) skips the fade.
   */
  private retargetLook(instant: boolean): void {
    const pal = this.lookV === 'classic' ? null : formPalette(this.stage, this.lookV);
    const tuneBy = LOOK_TUNE[this.lookV];
    for (const c of this.lookChannels) {
      c.from.copy(c.live);
      const hex = pal ? c.pick(pal) : undefined;
      if (hex) c.to.set(hex).multiplyScalar(c.scale);
      else c.to.copy(c.classic);
    }
    for (const n of this.lookNums) {
      n.from = n.u.value;
      const f = tuneBy[n.key];
      n.to = n.key === 'gloss' ? Math.min(Math.max(1, n.classic), n.classic * f) : n.classic * f;
    }
    this.lookK = instant || this.reducedMotion ? 1 : 0;
    if (this.lookK >= 1) this.stepLook(1);
  }

  /** (b11 looks) The colors `k` of the way through the cross-fade (eased). */
  private stepLook(k: number): void {
    const e = easeInOut(clamp01(k));
    for (const c of this.lookChannels) c.live.lerpColors(c.from, c.to, e);
    for (const n of this.lookNums) n.u.value = n.from + (n.to - n.from) * e;
  }

  /**
   * (b11 looks) Wear a look (pet/looks.ts; rules/looks.ts `lookNow` decides which): the same materials recolored, a
   * soft 0.4 s cross-fade (a cut under reduced motion, or `instant`). The face, shape and silhouette never change.
   */
  setFormLook(look: FormLook, instant = false): void {
    if (look === this.lookV) return;
    this.lookV = look;
    this.retargetLook(instant);
  }

  /** (b11 looks) The look worn (diagnostics). */
  get formLook(): FormLook {
    return this.lookV;
  }

  /** (b11 looks) A look change is still cross-fading. */
  get lookFading(): boolean {
    return this.lookK < 1;
  }

  /** (b11 looks) Calm mode's low stimulation: the night look's glow at half. */
  setLowStim(v: boolean): void {
    this.lowStim = v;
  }

  private sticker(color: string, opacity = 1): THREE.MeshBasicMaterial {
    const m = createSticker(color, opacity);
    this.stickerMats.push(m);
    return m;
  }

  /** Mesh + one or two ink hulls (inner + outer). */
  private part(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    outlines: [string, number][] = [],
    name = 'part',
    // (b4 r3, world) the body's ink hulls come from a lighter body with the same silhouette (geometry.ts HULL_DETAIL)
    hullFrom?: THREE.BufferGeometry,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geo(geometry), material);
    mesh.name = name;
    parent.add(mesh);
    if (name === 'body') this.bodyMat = material as ToonGlossMaterial;
    // Glass parts draw in the transparent pass; their ink hulls must come after them so the hull's far
    // side (hidden by depth) never shows through the glass as a dark core.
    const glass = material.transparent && material.depthWrite;
    if (glass) mesh.renderOrder = 1;
    if (outlines.length) {
      const hull = this.geo(hullGeometry(hullFrom ?? geometry));
      hullFrom?.dispose();
      // (b11 looks: an outline names its ink in the form's table, pet/looks.ts)
      for (const [key, t] of outlines) {
        const m = this.ink(this.inkHex(key), t, key);
        const h = new THREE.Mesh(hull, m);
        h.name = `${name}-ink`;
        if (glass) {
          m.transparent = true;
          h.renderOrder = 2;
        }
        mesh.add(h);
      }
    }
    return mesh;
  }

  private addAppendage(
    parent: THREE.Object3D,
    position: [number, number, number],
    rest: [number, number, number],
    opts: Partial<Pick<Appendage, 'stiffness' | 'damping' | 'floppiness' | 'perkScale'>> = {},
  ): THREE.Group {
    const pivot = new THREE.Group();
    pivot.position.set(...position);
    pivot.rotation.set(...rest);
    parent.add(pivot);
    this.appendages.push({
      pivot,
      rest: new THREE.Euler(...rest),
      x: 0,
      vx: 0,
      z: 0,
      vz: 0,
      stiffness: opts.stiffness ?? 140,
      damping: opts.damping ?? 9,
      floppiness: opts.floppiness ?? 1,
      perkScale: opts.perkScale ?? 0.25,
      phase: Math.random() * TAU,
    });
    return pivot;
  }

  /** A leaf, colored by its part in the form's palette (`slot`, pet/looks.ts), drawn by `c`. */
  private leaf(parent: THREE.Object3D, o: LeafOptions, slot: string, c: LeafShape, outlines: [string, number][]): THREE.Mesh {
    const k = this.pal.parts[slot]!;
    const mat = this.toon(
      {
      top: k.top,
      bottom: k.bottom ?? k.top,
      yMin: 0,
      yMax: o.length,
      bandColor: k.bandColor ?? k.bottom,
      veinColor: k.veinColor,
      shade: k.shade ?? '#b9c9b0',
      rim: c.rimAmount ?? 0.14,
      rimColor: k.rimColor ?? '#f4ffd8',
      spec: c.spec ?? 0.12,
      leaf: true,
      side: THREE.DoubleSide,
      leafInner: c.leafInner ?? 0,
      leafShift: c.leafShift ?? -0.12,
      vein: c.veinAmount ?? 0.9,
      veinRange: c.veinRange ?? [0.04, 0.88],
      veinOffset: c.veinOffset ?? 0,
      veinBow: c.veinBow ?? 0.06,
      leafSparkle: c.sparkle ?? 0,
      ...(k.emissive ? { emissive: k.emissive } : {}),
      },
      slot,
    );
    return this.part(parent, leafGeometry(o), mat, outlines, 'leaf');
  }

  /** Chunky cookie flower (one outline around the silhouette) + a soft domed centre (parts `petal`, `center`; ink `inkKey`). */
  private bloom(parent: THREE.Object3D, radius: number, petal: string, inkKey: string, center: string, inkT: number, rot = 0): void {
    const p = this.pal.parts[petal]!;
    const mat = this.toon({ top: p.top, bottom: p.bottom ?? p.top, yMin: -radius, yMax: radius, shade: p.shade ?? '#ece2d2', rim: 0.12, rimColor: p.rimColor ?? '#ffffff', spec: 0.08 }, petal);
    const petals = this.part(parent, puffyFlowerGeometry(radius, radius * 0.17), mat, [[inkKey, inkT]], 'petals');
    petals.rotation.z = rot;
    const cg = new THREE.SphereGeometry(radius * 0.33, 22, 14);
    cg.scale(1, 1, 0.42);
    const c = this.pal.parts[center]!;
    const cm = this.toon({ top: c.top, bottom: c.bottom ?? c.top, yMin: -radius * 0.33, yMax: radius * 0.33, shade: c.shade ?? '#eed8a8', rim: 0.08, rimColor: c.rimColor ?? '#ffffff', spec: 0.15 }, center);
    const cMesh = new THREE.Mesh(this.geo(cg), cm);
    cMesh.position.z = radius * 0.12;
    parent.add(cMesh);
  }

  /** Soft glow card behind the companion (ref 2's golden aura). */
  private addAura(rgb: string, size: number, y: number, opacity: number): void {
    const tex = radialTexture(`rgba(${rgb},0.85)`, `rgba(${rgb},0)`, 128);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity, toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.setScalar(size);
    sprite.position.set(0, y, -0.35);
    sprite.renderOrder = -2;
    this.bodyGroup.add(sprite);
    this.extras.push(tex, mat);
    this.aura = { mat, base: opacity };
    mat.opacity = opacity * this.auraScale;
    this.lookColor(mat.color, (p) => p.aura); // (b11 looks: a tint on the gold)
  }

  /** (b11 looks) The motes round the form, in its palette's color (a look recolors them). */
  private addSparkles(o: Omit<Parameters<typeof createSparkleField>[0], 'color'>): void {
    this.sparkles = createSparkleField({ ...o, color: this.pal.sparkle });
    this.bodyGroup.add(this.sparkles.points);
    this.lookColor((this.sparkles.points.material as THREE.ShaderMaterial).uniforms.uColor!.value as THREE.Color, (p) => p.sparkle);
  }

  /** Scale the form's aura (the Honey bloom garden is already golden: Blossom's glow is softened there). */
  setAuraScale(k: number): void {
    this.auraScale = k;
    if (this.aura) this.aura.mat.opacity = this.aura.base * k * this.shown;
  }

  private addFace(f: FaceSpec): void {
    const body = this.body;
    // keep star / glitter patterns off the face (eyes down to the blush and mouth)
    const bodyMesh = this.bodyGroup.getObjectByName('body') as THREE.Mesh | undefined;
    const bodyMat = bodyMesh?.material as ToonGlossMaterial | undefined;
    const faceClear = bodyMat?.uniforms?.uFaceClear?.value as THREE.Vector4 | undefined;
    const faceBottom = Math.min(f.mouthY - f.smileDepth * 2.5, f.blushY - (f.blushH ?? f.blushW * 0.62) * 1.6);
    this.faceBottomY = faceBottom;
    if (faceClear) {
      const top = f.y + f.eyeH * 1.5;
      faceClear.set((top + faceBottom) / 2, (f.blushX + f.blushW) * 1.25, (top - faceBottom) / 2 + 0.02, 1);
    }
    const eyeMat = this.sticker(f.eyeColor);
    const hiMat = this.sticker('#ffffff');
    const arcMat = this.sticker(f.eyeColor);
    const eyeGeo = this.geo(new THREE.SphereGeometry(1, 28, 18));
    const hiGeo = this.geo(new THREE.SphereGeometry(1, 12, 8));
    for (const side of [-1, 1]) {
      const anchor = new THREE.Group();
      placeOnSurface(anchor, body, side * f.eyeX, f.y, 0.002);
      this.faceGroup.add(anchor);
      // open eye: a flat dark oval (plus the sparkle the reference has, if any)
      const open = new THREE.Group();
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.scale.set(f.eyeW, f.eyeH, f.eyeW * 0.42);
      open.add(eye);
      if (f.highlights === 1) {
        const h = new THREE.Mesh(hiGeo, hiMat);
        h.scale.setScalar(f.eyeW * 0.37);
        h.position.set(-f.eyeW * 0.24, f.eyeH * 0.4, f.eyeW * 0.34);
        open.add(h);
      } else if (f.highlights === 2) {
        const h1 = new THREE.Mesh(hiGeo, hiMat);
        h1.scale.setScalar(f.eyeW * 0.36);
        h1.position.set(f.eyeW * 0.32, f.eyeH * 0.34, f.eyeW * 0.4);
        const h2 = new THREE.Mesh(hiGeo, hiMat);
        h2.scale.setScalar(f.eyeW * 0.16);
        h2.position.set(-f.eyeW * 0.3, -f.eyeH * 0.32, f.eyeW * 0.38);
        open.add(h1, h2);
      }
      anchor.add(open);
      this.eyesBy.open.push(open);
      this.eyesBy.wide.push(open);
      this.eyesBy.half.push(open);
      this.openEyeMeshes.push(open);
      // happy eyes ∩
      const happy = new THREE.Mesh(this.geo(arcGeometry(f.eyeW * 0.95, f.arcTube)), arcMat);
      happy.position.set(0, -f.eyeH * 0.25, f.arcTube * 0.9); // sit on the skin, not half inside it
      anchor.add(happy);
      this.eyesBy.happy.push(happy);
      // closed eyes ∪
      const closed = new THREE.Mesh(this.geo(arcGeometry(f.eyeW * 0.95, f.arcTube)), arcMat);
      closed.rotation.z = Math.PI;
      closed.position.set(0, f.eyeH * 0.1, f.arcTube * 0.9);
      anchor.add(closed);
      this.eyesBy.closed.push(closed);
    }
    // blush (hidden at rest when blushBase is 0 — ref 2 only blushes when delighted)
    const blushGeo = this.geo(new THREE.CircleGeometry(1, 28));
    // soft-edged blush (a feathered disc), drawn after the body so glass forms keep it
    blushTex ??= radialTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)', 64, 0.55);
    const blushMat = this.sticker(f.blushColor, 0.75);
    this.lookColor(blushMat.color, (p) => p.blush); // (b11 looks: winter's rosy cheeks, autumn's warmer ones)
    blushMat.alphaMap = blushTex;
    blushMat.transparent = true;
    blushMat.depthWrite = false;
    for (const side of [-1, 1]) {
      const b = new THREE.Mesh(blushGeo, blushMat);
      b.renderOrder = 3;
      placeOnSurface(b, body, side * f.blushX, f.blushY, 0.01);
      b.scale.set(f.blushW, f.blushH ?? f.blushW * 0.62, 1);
      this.faceGroup.add(b);
      this.blushMeshes.push(b);
    }
    this.blushSize = [f.blushW, f.blushH ?? f.blushW * 0.62];
    this.blushBase = f.blushBase;
    this.facePivotY = f.y;
    // mouths — the resting smile is a shallow curve hugging the face, like the refs
    const mouthAnchor = new THREE.Group();
    placeOnSurface(mouthAnchor, body, 0, f.mouthY, 0.003);
    this.faceGroup.add(mouthAnchor);
    const mouthMat = this.sticker(f.mouthColor);
    const bend = Math.max(0.2, body.radiusAt(f.mouthY));
    const smile = new THREE.Mesh(this.geo(smileGeometry(f.mouthW * 2, f.smileDepth, f.mouthTube, bend)), mouthMat);
    mouthAnchor.add(smile);
    this.mouthBy.smile = smile;
    const small = new THREE.Group();
    small.add(smile.clone());
    small.scale.setScalar(0.62);
    small.position.y = -f.smileDepth * 0.25;
    mouthAnchor.add(small);
    this.mouthBy.small = small;
    const openColor = f.openColor ?? '#7a2f3a';
    const rimW = f.mouthTube * 1.1;
    const openG = new THREE.Group();
    const openM = new THREE.Mesh(this.geo(openMouthGeometry(f.mouthW * 0.9, f.mouthW * 0.95)), this.sticker(openColor));
    const tongue = new THREE.Mesh(this.geo(new THREE.CircleGeometry(1, 20)), this.sticker('#f48a9a'));
    tongue.scale.set(f.mouthW * 0.45, f.mouthW * 0.24, 1);
    tongue.position.set(0, -f.mouthW * 0.62, 0.002);
    openM.renderOrder = 3;
    tongue.renderOrder = 4;
    if (f.mouthRim) {
      const rim = new THREE.Mesh(this.geo(openMouthGeometry(f.mouthW * 0.9 + rimW, f.mouthW * 0.95 + rimW)), this.sticker(f.mouthRim));
      rim.position.set(0, rimW * 0.55, -0.0012);
      rim.renderOrder = 2;
      openG.add(rim);
    }
    openG.add(openM, tongue);
    openG.position.y = -f.smileDepth * 0.2;
    mouthAnchor.add(openG);
    this.mouthBy.open = openG;
    const grin = openG.clone();
    grin.scale.set(1.25, 1.2, 1);
    mouthAnchor.add(grin);
    this.mouthBy.grin = grin;
    const o = new THREE.Mesh(this.geo(new THREE.CircleGeometry(1, 24)), this.sticker(openColor));
    o.scale.set(f.mouthW * 0.36, f.mouthW * 0.44, 1);
    o.renderOrder = 3;
    // Wrap so animated mouth scaling multiplies the base size instead of replacing it.
    const oG = new THREE.Group();
    if (f.mouthRim) {
      const ring = new THREE.Mesh(this.geo(new THREE.CircleGeometry(1, 24)), this.sticker(f.mouthRim));
      ring.scale.set(f.mouthW * 0.36 + rimW, f.mouthW * 0.44 + rimW, 1);
      ring.position.z = -0.0012;
      ring.renderOrder = 2;
      oG.add(ring);
    }
    oG.add(o);
    oG.position.y = -f.smileDepth;
    mouthAnchor.add(oG);
    this.mouthBy.o = oG;
  }

  /**
   * The Sprout's face (owner ref 1): round eyes with one sparkle upper-left, a shallow smile and
   * pink blush. Measured on the Sprout's 0.5-radius ball and scaled to any head of half-width `rx`
   * whose widest line is at `headY`. The owner asked for it on Budling, Starbloom and Prism too.
   */
  private sproutFace(rx: number, headY: number, o: Partial<FaceSpec> = {}): FaceSpec {
    const k = rx / 0.5;
    return {
      y: headY + 0.021 * k,
      eyeX: 0.186 * k,
      eyeW: 0.056 * k,
      eyeH: 0.061 * k,
      eyeColor: '#2a3d2c',
      highlights: 1,
      mouthY: headY - 0.032 * k,
      mouthW: 0.07 * k,
      smileDepth: 0.034 * k,
      mouthTube: 0.0095 * k,
      mouthColor: '#2a3d2c',
      blushX: 0.28 * k,
      blushY: headY - 0.053 * k,
      blushW: 0.049 * k,
      blushH: 0.035 * k,
      blushColor: this.pal.blush,
      blushBase: 0.95,
      arcTube: 0.011 * k,
      ...o,
    };
  }

  /**
   * Shared chibi build for the evolved forms (refs 2–5 all share it): a wide, slightly
   * squashed head, a neck crease where stubby arms sprout, and two stub feet with a notch.
   */
  private chibi(spec: ChibiSpec, look: Look, ink: [string, number][], limbs: Look, o: LimbOptions = {}): void {
    const rx = spec.rx;
    const lathe = profileBody(chibiProfile(spec));
    // feet: carved into the welded lathe (a rounded arch between two stubs), so torso and feet share one
    // surface and ONE ink hull — separate foot spheres drew the torso's bottom line across them
    const carved = carveFeet(lathe.geometry, rx, o.feet ?? FEET_CARVE);
    lathe.geometry.dispose();
    this.body = { ...lathe, geometry: carved };
    // (soft underside occlusion: 0.4 drew a dark belt under the head)
    // (b4 r3, world: the ink hulls from the same profile and feet at hull detail — about a third of the triangles)
    const hullFrom = ink.length ? chibiHullGeometry(spec, o.feet ?? FEET_CARVE) : undefined;
    this.part(this.bodyGroup, carved, this.toon({ occ: 0.12, ...look, yMin: 0, yMax: lathe.height }, 'body'), ink, 'body', hullFrom);
    // arms: chunky nubs right under the crease, pointing down and out (~35°). Their ink is lighter than the
    // body's: a full-weight ring around a nub seen end-on (three-quarter view, spins) read as a C-curl.
    const armR = (o.armR ?? 0.13) * rx;
    const armLen = (o.armLen ?? 0.24) * rx;
    const y = (spec.neckY - 0.12) * rx;
    const geo = new THREE.CapsuleGeometry(armR, armLen, 6, 16);
    geo.translate(0, -armLen / 2, 0);
    const armMat = this.toon({ occ: 0.12, ...limbs, yMin: -armLen - armR, yMax: armR }, 'arm');
    const armInk = ink.map(([c, t]) => [c, t * ARM_INK] as [string, number]);
    for (const side of [-1, 1] as const) {
      const r = this.body.radiusAt(y) * 0.86;
      const ang = 1.3;
      const pivot = new THREE.Group();
      pivot.position.set(side * Math.sin(ang) * r, y, Math.cos(ang) * r);
      this.bodyGroup.add(pivot);
      const arm = this.part(pivot, side === -1 ? geo : geo.clone(), armMat, armInk, side === -1 ? 'armL' : 'armR');
      // a double ink's outer line (Starbloom's gold) belongs to the silhouette only: sink it behind the body so it
      // never draws a gold ring where the arm crosses in front of the torso (it read as a C-curl in three-quarter)
      if (armInk.length > 1) {
        const outer = arm.children[arm.children.length - 1] as THREE.Mesh | undefined;
        const m = outer?.material as OutlineMaterial | undefined;
        if (m?.uniforms.uDepthPush) m.uniforms.uDepthPush.value = 0.14;
      }
      if (side === -1) this.armL = pivot;
      else this.armR = pivot;
    }
    this.armRest = 0.72;
    this.footprint = 2 * rx;
    this.inkWeight = ink[0]?.[1] ?? 0.03;
  }

  // ---------------------------------------------------------------- stages
  private buildSeed() {
    const seedProfile: [number, number][] = [
      [0, 0],
      [0.2, 0.012],
      [0.3, 0.08],
      [0.355, 0.22],
      [0.35, 0.38],
      [0.315, 0.54],
      [0.25, 0.68],
      [0.15, 0.78],
      [0, 0.82],
    ];
    this.body = latheBody(seedProfile);
    this.height = 0.95;
    this.footprint = 0.72;
    // (b11 looks: every color from the form's palette, pet/looks.ts CLASSIC[0])
    const P = this.pal.parts;
    const mat = this.toon(
      {
        ...P.body!,
        yMax: 0.82,
        rim: 0.35,
        band: 0.35,
        gloss: 1,
        glossPos: [-0.38, 0.5],
        glossSize: [0.17, 0.09],
        pattern: 3,
      },
      'body',
    );
    // (b4 r3, world: its ink hull from the same profile at hull detail)
    this.part(this.bodyGroup, this.body.geometry, mat, [['main', 0.022]], 'body', latheBody(seedProfile, ...HULL_DETAIL.lathe).geometry);
    // tiny curled sprout on top
    const stem = new THREE.CapsuleGeometry(0.022, 0.07, 4, 10);
    stem.translate(0, 0.05, 0);
    const stemMat = this.toon({ ...P.stem!, yMax: 0.1 }, 'stem');
    const top = new THREE.Group();
    top.position.set(0, 0.8, 0);
    this.headGroup.add(top);
    this.part(top, stem, stemMat, [['main', 0.016]], 'stem');
    const lp = this.addAppendage(top, [0.01, 0.09, 0], [0.1, 0, -0.9], { stiffness: 120, floppiness: 1.4 });
    this.leaf(lp, { length: 0.17, width: 0.075, cup: 0.4, curl: 0.12 }, 'leaf', { leafInner: 0.75, leafShift: -0.3 }, [['main', 0.014]]);
    this.addFace({
      y: 0.36,
      eyeX: 0.11,
      eyeW: 0.036,
      eyeH: 0.044,
      eyeColor: '#1e2b1c',
      highlights: 2,
      mouthY: 0.3,
      mouthW: 0.026,
      smileDepth: 0.013,
      mouthTube: 0.0075,
      mouthColor: '#1e2b1c',
      blushX: 0.2,
      blushY: 0.3,
      blushW: 0.045,
      blushColor: this.pal.blush,
      blushBase: 0.9,
      arcTube: 0.0085,
    });
    this.headTop.set(0, 0.95, 0);
  }

  /** Owner ref 1 (measured): lime jelly ball, thick forest ink, oval gloss, jelly band, two long almond leaves. */
  private buildSprout() {
    const R = 0.5;
    const SQ = 0.913;
    this.body = sphereBody(R, SQ);
    const H = 2 * R * SQ;
    const body = this.pal.parts.body!;
    const mat = this.toon(
      {
        // (the palette's colors, pet/looks.ts CLASSIC[1]) flat sticker shading like sheet 1 (the jelly crescent, not
        // the light falloff, darkens the bottom); ref 1: a crisp jelly crescent along the bottom and a pale rim just
        // inside the ink
        ...body,
        yMax: H,
        rim: 0.16,
        band: 1,
        bandCrescent: 0.15,
        innerRim: [body.innerRimColor!, 0.5],
        occ: 0.12,
        spec: 0.15,
        gloss: 1,
        glossPos: [-0.5, 0.58],
        glossSize: [0.2, 0.1],
        glossAngle: -0.55,
      },
      'body',
    );
    // (b4 r3, world: its ink hull from the same sphere at hull detail)
    this.part(this.bodyGroup, this.body.geometry, mat, [['main', SPROUT_INK]], 'body', sphereBody(R, SQ, ...HULL_DETAIL.sphere).geometry);
    this.inkWeight = SPROUT_INK;
    const crown = new THREE.Group();
    crown.position.set(0, H - 0.03, -0.015);
    this.headGroup.add(crown);
    const leafA = 0.89;
    const leafL = 0.58;
    for (const side of [-1, 1]) {
      const p = this.addAppendage(crown, [side * 0.045, 0, 0], [-0.02, side * 0.1, -side * leafA], { stiffness: 150, floppiness: 1.2 });
      this.leaf(
        p,
        { length: leafL, width: 0.122, cup: 0.16, curl: 0.03, taper: 0.3, flipU: side > 0 },
        'leaf',
        { leafInner: 1, leafShift: -0.2, veinAmount: 0.7, veinRange: [0.14, 0.84], veinOffset: 0.74, veinBow: 0.04 },
        [['main', SPROUT_INK * 0.85]],
      );
    }
    this.addFace(this.sproutFace(R, R * SQ));
    this.addSparkles({ count: 8, radius: 0.62, height: [0.6, 1.2], size: 0.045 });
    this.height = H - 0.03 + leafL * Math.cos(leafA);
    this.footprint = 2 * R;
    this.headTop.set(0, H - 0.02, 0.02);
  }

  /** Owner ref (added 2026-11-28, measured): lime chibi, deep-green ink, two broad leaves, one cream flower, the Sprout's face. */
  private buildBudling() {
    const spec: ChibiSpec = { rx: 0.5, ryTop: 0.8, ryBot: 0.77, neckY: 0.92, neckR: 0.7, hipR: 0.66, hipY: 0.45, baseY: 0 };
    const rx = spec.rx;
    const P = this.pal.parts; // (b11 looks: pet/looks.ts CLASSIC[2])
    const ink: [string, number][] = [['main', 0.032]];
    this.chibi(
      spec,
      { ...P.body!, rim: 0.12, spec: 0.03, gloss: 0.85, glossPos: [-0.6, 0.48], glossSize: [0.15, 0.09], glossAngle: -0.6 },
      ink,
      { ...P.arm!, rim: 0.1, spec: 0.02 },
      { armR: 0.13, armLen: 0.24 },
    );
    const topY = chibiTopY(spec);
    const leafA = 0.91;
    const leafL = 1.2 * rx;
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.36 * rx, topY - 0.07, -0.05], [-0.1, side * 0.1, -side * leafA], {
        stiffness: 130,
        floppiness: 1.3,
      });
      this.leaf(
        p,
        { length: leafL, width: 0.26 * rx, cup: 0.14, curl: 0.03, taper: 0.3, flipU: side > 0 },
        'leaf',
        { leafInner: 0.55, leafShift: -0.45, veinAmount: 1, veinRange: [0.05, 0.8], veinOffset: 0.04, veinBow: 0.16 },
        ink,
      );
    }
    // one cream flower on a short pale stalk, nodding gently
    const stalk = this.addAppendage(this.headGroup, [0, topY - 0.04, 0.0], [-0.06, 0, 0], { stiffness: 150, floppiness: 0.9, perkScale: 0.18 });
    const stemGeo = new THREE.CapsuleGeometry(0.045 * rx, 0.62 * rx, 4, 10);
    stemGeo.translate(0, 0.31 * rx, 0);
    this.part(stalk, stemGeo, this.toon({ ...P.stem!, yMax: 0.7 * rx, rim: 0.1, spec: 0.05 }, 'stem'), [['main', 0.016]], 'stem');
    const bloom = new THREE.Group();
    bloom.position.set(0, 0.71 * rx + 0.04, 0.02);
    bloom.rotation.x = -0.12;
    stalk.add(bloom);
    this.bloom(bloom, 0.49 * rx, 'petal', 'main', 'center', 0.022);
    this.addFace(this.sproutFace(rx, chibiHeadY(spec)));
    this.addSparkles({ count: 8, radius: 0.75, height: [0.5, 1.6], size: 0.05 });
    this.height = topY + 1.2 * rx;
    this.headTop.set(0, topY - 0.02, 0.06);
  }

  /** Owner ref 2 (measured): golden chibi, long leaf ears, daisy + pink/lilac/sky blooms, brown face. */
  private buildBlossom() {
    const spec: ChibiSpec = { rx: 0.52, ryTop: 0.84, ryBot: 0.76, neckY: 0.82, neckR: 0.68, hipR: 0.6, hipY: 0.42, baseY: 0 };
    const rx = spec.rx;
    const P = this.pal.parts; // (b11 looks: pet/looks.ts CLASSIC[3])
    const ink: [string, number][] = [['main', 0.04]];
    this.chibi(spec, { ...P.body!, rim: 0.28, spec: 0.03, gloss: 0 }, ink, { ...P.arm!, rim: 0.22, spec: 0.02 }, { armR: 0.13, armLen: 0.24 });
    const headY = chibiHeadY(spec);
    const topY = chibiTopY(spec);
    // long leaf ears flung out in a wide V, a crease line down the middle
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.54 * rx, headY + 0.72 * rx, -0.1], [-0.12, side * 0.08, -side * 0.83], {
        stiffness: 90,
        damping: 7,
        floppiness: 1.5,
        perkScale: 0.3,
      });
      this.leaf(
        p,
        { length: 2.0 * rx, width: 0.36 * rx, cup: 0.1, curl: -0.02, taper: 0.25, flipU: side > 0 },
        'ear',
        { veinAmount: 0.95, veinRange: [0.0, 0.74], veinOffset: 0.12, veinBow: 0.06, rimAmount: 0.2 },
        ink,
      );
    }
    // flower crown: pink, lilac (in front) and sky-blue blooms fanned above a cream daisy
    const crown = new THREE.Group();
    crown.position.set(0, topY, 0);
    this.headGroup.add(crown);
    const stalkMat = this.toon({ ...P.stalk!, yMax: 1, rim: 0.08, spec: 0.05 }, 'stalk');
    // (each bloom's petals and ink are its part in the palette: pink, sky, lilac)
    const back: [number, number, number, string, number, number][] = [
      [-0.64, 1.12, 0.43, 'pink', -0.08, 0.22],
      [0.59, 1.07, 0.46, 'sky', -0.08, -0.18],
      [0, 1.3, 0.45, 'lilac', -0.035, 0],
    ];
    for (const [x, y, r, petal, z, rot] of back) {
      const pivot = this.addAppendage(crown, [x * 0.25 * rx, -0.04, z], [0, 0, 0], { stiffness: 150, floppiness: 0.8, perkScale: 0.12 });
      const tip = new THREE.Vector3(x * 0.75 * rx, y * rx + 0.04, 0);
      const len = tip.length();
      const sg = new THREE.CylinderGeometry(0.02 * rx, 0.026 * rx, len, 8);
      sg.translate(0, len / 2, 0);
      const stalk = new THREE.Mesh(this.geo(sg), stalkMat);
      stalk.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().normalize());
      pivot.add(stalk);
      const b = new THREE.Group();
      b.position.copy(tip);
      b.rotation.x = -0.1;
      pivot.add(b);
      this.bloom(b, r * rx, petal, petal, 'center', 0.024, rot);
    }
    const daisy = this.addAppendage(crown, [0, -0.02, 0.1], [-0.18, 0, 0], { stiffness: 190, floppiness: 0.6, perkScale: 0.12 });
    const dg = new THREE.Group();
    dg.position.set(0, 0.4 * rx, 0);
    daisy.add(dg);
    this.bloom(dg, 0.49 * rx, 'daisy', 'daisy', 'daisyCenter', 0.027);
    this.addFace({
      y: headY + 0.065 * rx,
      eyeX: 0.345 * rx,
      eyeW: 0.14 * rx,
      eyeH: 0.175 * rx,
      eyeColor: '#76490e',
      highlights: 0,
      mouthY: headY - 0.087 * rx,
      mouthW: 0.17 * rx,
      smileDepth: 0.08 * rx,
      mouthTube: 0.034 * rx,
      mouthColor: '#76490e',
      blushX: 0.56 * rx,
      blushY: headY - 0.1 * rx,
      blushW: 0.1 * rx,
      blushH: 0.065 * rx,
      blushColor: this.pal.blush,
      blushBase: 0,
      arcTube: 0.028 * rx,
    });
    this.addAura('255,206,60', 3.0, headY, 0.42);
    this.addSparkles({ count: 14, radius: 1.0, height: [0.3, 2.0], size: 0.085 });
    this.height = topY + 1.84 * rx;
    this.headTop.set(0, topY, 0.1);
  }

  /** Owner ref 3 (measured): midnight-blue starry chibi, double ink, crystal crown, green leaves; the Sprout's face in white. */
  private buildStarbloom() {
    const spec: ChibiSpec = { rx: 0.54, ryTop: 0.824, ryBot: 0.7, neckY: 0.85, neckR: 0.68, hipR: 0.62, hipY: 0.45, baseY: 0 };
    const rx = spec.rx;
    const P = this.pal.parts; // (b11 looks: pet/looks.ts CLASSIC[4])
    // sheet 3: a dark green line (~3.5% of the head) inside an equally bold gold one (art audit 2026-11-30: at 0.03
    // the dark line measured 2.5% of the head's width)
    const ink: [string, number][] = [
      ['main', 0.042],
      ['gold', 0.084],
    ];
    this.chibi(
      spec,
      { ...P.body!, rim: 0.3, spec: 0.04, gloss: 1, glossPos: [-0.6, 0.46], glossSize: [0.17, 0.11], glossAngle: -0.45, pattern: 1, patternStrength: 1.05 },
      ink,
      { ...P.arm!, rim: 0.25, spec: 0.03, pattern: 1, patternStrength: 0.9 },
      { armR: 0.14, armLen: 0.24 },
    );
    const topY = chibiTopY(spec);
    // crystal crown: magenta + aqua leaning out, the sapphire spire in the middle (each its part and inner ink)
    const crystals: [number, number, number, number, string, number][] = [
      [-0.42, 1.5, 0.27, 0.62, 'crystalL', -0.12],
      [0.42, 1.5, 0.27, -0.62, 'crystalR', -0.12],
      [0, 1.66, 0.38, 0, 'crystalC', -0.06],
    ];
    for (const [x, h, r, tilt, slot, z] of crystals) {
      const p = this.addAppendage(this.headGroup, [x * rx, topY - (x === 0 ? 0.26 : 0.2) * rx, z], [0, 0, tilt], {
        stiffness: 240,
        floppiness: 0.3,
        perkScale: 0.06,
      });
      // (the resting glow is the crystal's deep color × 0.12)
      const mat = this.toon({ ...P[slot]!, yMax: h * rx, rim: 0.45, spec: 0.8, flat: true, pattern: 1, patternStrength: 0.35 }, slot, 0.12);
      // (the gold band around the crown matches the body's: one sticker outline around the whole silhouette)
      this.part(p, crystalGeometry(h * rx, r * rx), mat, [[slot, 0.022], ['gold', 0.062]], 'crystal');
    }
    // broad green leaves, nearly level, in front of the side crystals
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.5 * rx, topY - 0.12 * rx, 0.06], [-0.04, side * 0.15, -side * 1.1], {
        stiffness: 120,
        floppiness: 1.2,
      });
      this.leaf(
        p,
        { length: 1.34 * rx, width: 0.24 * rx, cup: 0.18, curl: 0.04, taper: 0.35, flipU: side > 0 },
        'leaf',
        { veinAmount: 1, veinRange: [0.0, 0.8], veinOffset: 0.0, veinBow: 0.25 },
        [
          ['main', 0.022],
          ['gold', 0.062],
        ],
      );
    }
    // the Sprout's face, white so it reads on the night sky (no sparkle: white on white)
    this.addFace(
      this.sproutFace(rx, chibiHeadY(spec), {
        eyeColor: '#ffffff',
        highlights: 0,
        mouthColor: '#ffffff',
        openColor: '#2a1a4e',
        mouthRim: '#ffffff',
        blushColor: this.pal.blush,
      }),
    );
    this.addSparkles({ count: 22, radius: 1.05, height: [0.4, 2.3], size: 0.075 });
    this.height = topY + 1.4 * rx;
    this.headTop.set(0, topY - 0.04, 0.2);
  }

  /**
   * Owner ref 4 (measured silhouette): chibi body, rainbow arch, three gems, pale diamond, leaves, the Sprout's face.
   * Made of clear crystal glass at the owner's request (D-039) instead of the sheet's honey gold: a clear centre,
   * cool periwinkle edges, a prismatic fringe and a rainbow refracted inside, arching over the eyes.
   */
  private buildPrism() {
    const spec: ChibiSpec = { rx: 0.56, ryTop: 0.82, ryBot: 0.745, neckY: 0.825, neckR: 0.66, hipR: 0.63, hipY: 0.47, baseY: 0 };
    const rx = spec.rx;
    const headY = chibiHeadY(spec);
    const topY = chibiTopY(spec);
    const P = this.pal.parts; // (b11 looks: pet/looks.ts CLASSIC[5]; the cool periwinkle ink is `main`)
    const ink: [string, number][] = [['main', 0.04]];
    const glass = {
      rim: 0.5,
      spec: 0.6,
      pattern: 5 as const,
      // a clear centre at 0.9 (0.76 read as a clear plastic bag)
      opacity: 0.9,
      transparent: true,
    };
    this.chibi(
      spec,
      {
        ...P.body!,
        ...glass,
        gloss: 1,
        glossPos: [-0.56, 0.55],
        glossSize: [0.18, 0.1],
        glossAngle: -0.5,
        rainbow: [0, headY - 0.28 * rx, 0.78 * rx, 0.09 * rx],
      },
      ink,
      { ...P.arm!, ...glass, rainbow: [0, -9, 0.01, 0.001] },
      { armR: 0.15, armLen: 0.26 },
    );
    // big pale diamond floating behind the gems
    const haloGeo = new THREE.OctahedronGeometry(1, 0);
    haloGeo.scale(0.72 * rx, 0.77 * rx, 0.1 * rx);
    const haloMat = this.toon(
      {
        ...P.diamond!,
        yMin: -0.77 * rx,
        yMax: 0.77 * rx,
        rim: 0.85,
        spec: 0.9,
        flat: true,
        opacity: 0.85,
        transparent: true,
        depthWrite: false,
      },
      'diamond',
    );
    // a thin pale-gold rim like the sheet's diamond (one extra draw)
    const halo = this.part(this.headGroup, haloGeo, haloMat, [['diamond', 0.014]], 'diamond');
    this.haloY = topY + 0.87 * rx;
    halo.position.set(0, this.haloY, -0.3);
    halo.renderOrder = -1;
    this.halo = halo;
    // broad teal leaves fanning out behind the gems, glittering
    for (const side of [-1, 1]) {
      const p = this.addAppendage(this.headGroup, [side * 0.6 * rx, topY - 0.14 * rx, -0.14], [0.04, side * 0.1, -side * 0.85], {
        stiffness: 120,
        floppiness: 1.2,
      });
      // icy aqua crystal leaves to match the glass body
      this.leaf(
        p,
        { length: 1.28 * rx, width: 0.34 * rx, cup: 0.16, curl: 0.04, taper: 0.2, flipU: side > 0 },
        'leaf',
        { leafInner: 0.6, leafShift: -0.4, veinAmount: 0.45, veinRange: [0.05, 0.85], veinOffset: 0.05, veinBow: 0.05, sparkle: 0.5, rimAmount: 0.35 },
        [['leaf', 0.03]],
      );
    }
    // three faceted gems sitting in the crown: amber, rose-lilac (centre), periwinkle
    const gems: [number, number, number, number, number, string][] = [
      [-0.65, 0.3, 0.95, 0.27, 0.2, 'gemL'],
      [0.64, 0.33, 0.95, 0.27, -0.2, 'gemR'],
      [0, 0.54, 1.19, 0.38, 0, 'gemC'],
    ];
    for (const [x, yc, h, r, tilt, slot] of gems) {
      const p = this.addAppendage(this.headGroup, [x * rx, topY + (yc - h / 2) * rx, x === 0 ? 0.02 : -0.03], [0, 0, tilt], {
        stiffness: 240,
        floppiness: 0.3,
        perkScale: 0.06,
      });
      // (the resting glow is the gem's top color × 0.1)
      const mat = this.toon({ ...P[slot]!, yMax: h * rx, rim: 0.5, spec: 1, flat: true }, slot, 0.1);
      this.part(p, gemGeometry(h * rx, r * rx, 0.27, 0.2), mat, [['main', 0.028]], 'gem');
    }
    this.addFace(this.sproutFace(rx, headY));
    this.addSparkles({ count: 30, radius: 1.05, height: [0.3, 2.3], size: 0.08, rainbow: true });
    this.height = this.haloY + 0.77 * rx;
    this.headTop.set(0, topY - 0.04, 0.22);
  }

  // ---------------------------------------------------------------- accessories
  setHat(id: string | null): void {
    this.hatId = id;
    if (this.hat) {
      this.headGroup.remove(this.hat);
      const gone = new Set<THREE.Material>();
      this.hat.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => {
            gone.add(x);
            x.dispose();
          });
        }
      });
      this.toonMats = this.toonMats.filter((m) => !gone.has(m));
      this.outlineMats = this.outlineMats.filter((m) => !gone.has(m));
      this.hat = null;
    }
    if (!id || this.stage === 0) return;
    // Crowned forms (blooms, crystals, gems on top): wear the hat bigger and at a jaunty tilt on the front
    // of the head, in front of the crown, instead of buried in it.
    const jaunty: HatSeat | undefined = HAT_SEATS[id]?.[this.stage] ?? HAT_JAUNTY[this.stage];
    // Ink like every body part (same hull path), a little lighter than the form's own line, in hat units.
    const hatScale = (HAT_SCALE[this.stage] ?? 1) * (jaunty?.s ?? 1);
    const hat = buildHat(id, this.stage, (mesh, color, weight) => {
      const hull = new THREE.Mesh(hullGeometry(mesh.geometry), this.ink(color, (weight * HAT_INK * this.inkWeight) / hatScale));
      hull.name = 'hat-ink';
      mesh.add(hull);
    });
    if (!hat) return;
    if (jaunty) {
      hat.position.copy(this.headTop).add(new THREE.Vector3(jaunty.x, jaunty.y, jaunty.z));
      hat.rotation.set(jaunty.rx, jaunty.ry ?? 0, jaunty.rz);
      hat.scale.multiplyScalar(jaunty.s);
    } else {
      // keep the hat's own seat (a beanie sits a touch lower, the bow on the front-left of the head)
      hat.position.add(this.headTop);
    }
    // the hat flashes, glows and crossfades with the form
    hat.traverse((o) => {
      const mat = (o as THREE.Mesh).material as ToonGlossMaterial | undefined;
      if (mat?.uniforms?.uDissolve && mat.uniforms.uCrack) {
        this.toonMats.push(mat);
        mat.uniforms.uDissolve.value.set(this.shown, 0);
      } else if (mat?.uniforms?.uDissolve) {
        mat.uniforms.uDissolve.value.set(this.shown, 0);
      }
    });
    this.headGroup.add(hat);
    this.hat = hat;
  }

  // ---------------------------------------------------------------- control
  setBase(base: BaseState): void {
    this.base = base;
  }

  getBase(): BaseState {
    return this.base;
  }

  setReducedMotion(v: boolean): void {
    this.reducedMotion = v;
  }

  /** b7 energy: a slow day (today's energy is low): calmer idle bits (slowDay.ts). */
  setSlowDay(v: boolean): void {
    this.slowDay = v;
  }

  /** Height of the eyes on the body (local units, before the stage scale): the camera aims here. */
  get faceY(): number {
    return this.facePivotY;
  }

  /** (b6 care) The face's lowest point (local units): the tuck-in quilt (world/tuckQuilt.ts) is pulled up to just under it. */
  get faceBottom(): number {
    return this.faceBottomY;
  }

  /** (b6 care) The arms' resting angle out from the body (radians; 0 when the form has none): the quilt covers them there. */
  get armRestAngle(): number {
    return this.armL ? this.armRest : 0;
  }

  play(name: PetAction): boolean {
    if (name === 'sleep') {
      this.setBase('sleep');
      return true;
    }
    if (name === 'focus') {
      this.setBase('focus');
      return true;
    }
    if (name === 'wake' && this.base === 'sleep') this.base = 'idle';
    const def = ACTIONS[name as keyof typeof ACTIONS];
    if (!def) return false;
    // (touch: the sleepy stir plays while asleep, without waking it)
    if (this.base === 'sleep' && name !== 'wake' && name !== 'sleepy') return false;
    // touch: a reaction that cuts in on another eases over from where the body was (touchClips.ts touchCarry); (b7) so
    // does anything that cuts in on a mimic clip (the tiny-step moment's beat after "We did it")
    if (this.action && (isTouchClip(name) || isTouchClip(this.action.name) || isMimicClip(this.action.name))) this.touch.carry = 1;
    this.action = { def, name, start: this.time, fired: new Set(), duration: def.duration };
    return true;
  }

  /** A stroll's activity (wander.ts); held ones (`sky`, `sit`) last `hold` seconds. Never while asleep. */
  playActivity(name: Activity, hold = 0): boolean {
    const def = ACTIVITIES[name];
    if (!def || this.base !== 'idle') return false;
    const duration = def.hold && hold > 0 ? Math.max(1.6, hold) : def.duration;
    this.action = { def, name, start: this.time, fired: new Set(), duration };
    return true;
  }

  /**
   * (b7 together) A mimic clip (mimicClips.ts), `seconds` long (a low-energy day's slower pace stretches it): like a
   * stroll's activity, only on the idle base. A mimic already playing eases over into it.
   */
  playMimic(name: MimicAction, seconds: number): boolean {
    const def = MIMIC_ACTIONS[name];
    if (!def || this.base !== 'idle') return false;
    if (this.action) this.touch.carry = 1;
    this.action = { def, name, start: this.time, fired: new Set(), duration: Math.max(1, seconds) };
    return true;
  }

  /** (b7 together) Stop a mimic clip (the session ended): it eases back to rest from where it was. */
  stopMimic(): void {
    if (!this.action || !isMimicClip(this.action.name)) return;
    this.action = null;
    this.touch.carry = 1;
  }

  /** (b7 together, QA) Hold the clip playing at `seconds` in (screenshots of a mimic at a set moment). */
  seekClip(seconds: number): void {
    if (this.action) this.action.start = this.time - Math.max(0, seconds);
  }

  /** (b7 together) Seconds into the clip playing, and its length (the mimic props follow its timeline); 0 when none. */
  get clipSeconds(): number {
    return this.action ? this.time - this.action.start : 0;
  }

  get clipLength(): number {
    return this.action?.duration ?? 0;
  }

  /** Name of the clip playing (QA / diagnostics), or null. */
  get clip(): string | null {
    return this.action?.name ?? null;
  }

  /** Facing on the island (radians about +y; 0 faces +z). */
  setHeading(h: number): void {
    this.heading = h;
  }

  getHeading(): number {
    return this.heading;
  }

  /**
   * Locomotion input (wander.ts): `stepping` while walking or turning on the spot, the gait `phase` in steps (the
   * brain moves the root with the same profile, so feet never slide), `pace` 0..1, `turnRate` rad/s.
   */
  setLocomotion(stepping: boolean, moving: boolean, phase: number, pace: number, turnRate: number): void {
    const l = this.loco;
    l.stepping = stepping;
    l.moving = moving;
    l.phase = phase;
    l.pace = pace;
    l.turnRate = turnRate;
  }

  /** How much the pointer may steer the gaze (0..1). */
  setLookWeight(w: number): void {
    this.lookWeight = clamp01(w);
  }

  /** Allow the rig's own idle bits (look around, a hop, a curious tilt). */
  setChatter(on: boolean): void {
    this.chatter = on;
  }

  /** Ground normal under the companion (unit, y up): the contact shadow lies flat on slopes. */
  setGroundNormal(x: number, y: number, z: number): void {
    this.groundN.set(x, y, z).normalize();
  }

  get busy(): boolean {
    return this.action !== null;
  }

  setLook(x: number, y: number): void {
    this.lookTarget.set(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
  }

  /** Evolution charge 0..1 (spin, float, glow). */
  setCharge(v: number): void {
    this.charge = v;
  }

  flash(v: number): void {
    // Capped so the reveal never becomes a flat white silhouette.
    this.flashV = Math.min(this.flashCap, v);
  }

  /** Lower the flash ceiling (reduced motion keeps the hatch at ≤ 0.2). */
  setFlashCap(v: number): void {
    this.flashCap = Math.min(FLASH_CAP, v);
    this.flashV = Math.min(this.flashV, this.flashCap);
  }

  /** Seed shell cracks: `web` spreads light over the shell while hatching; `steps` (0..3) draws one crack per breath. */
  setCrack(web: number, steps?: number): void {
    const m = this.bodyMat;
    if (!m) return;
    m.uniforms.uCrack.value = web;
    if (steps !== undefined) m.uniforms.uCrackSteps.value = steps;
  }

  /** Extra glow on top of the pose (onboarding brightens the seed step by step). */
  setGlowBoost(v: number): void {
    this.glowBoost = Math.max(0, v);
  }

  /** The held breath on the hatch step (0..1): the seed swells up to +6% and its cracks glow. */
  setBreath(v: number): void {
    this.breath = Math.min(1, Math.max(0, v));
  }

  /**
   * b10 (Mallow's house): squish across (x), up (y) and along the way it faces (z) — 1, 1, 1 is its own shape. The
   * contact shadow stays as it is (the squish is brief, through a doorway).
   */
  setSqueeze(x: number, y: number, z: number): void {
    this.squeezeGroup.scale.set(x, y, z);
  }

  /**
   * Screen-space dissolve for crossfading two forms without transparency sorting. `progress` runs 0 → 1 over the
   * crossfade; the incoming form shows on a `progress` fraction of pixels and the outgoing one (`outgoing`) on
   * exactly the complementary pixels. Face stickers and motes switch over at the midpoint.
   */
  setDissolve(progress: number, outgoing = false): void {
    const a = Math.min(1, Math.max(0, progress));
    this.shown = outgoing ? 1 - a : a;
    for (const m of this.toonMats) m.uniforms.uDissolve.value.set(this.shown, outgoing ? 1 : 0);
    for (const m of this.outlineMats) m.uniforms.uDissolve.value.set(this.shown, outgoing ? 1 : 0);
    this.faceGroup.visible = this.shown > 0.5;
    if (this.sparkles) this.sparkles.points.visible = this.shown > 0.5;
    if (this.aura) this.aura.mat.opacity = this.aura.base * this.auraScale * this.shown;
  }

  // ---------------------------------------------------------------- update
  update(dt: number): void {
    // (world batch 4, outline code: the lawn under the companion, where the ink under its feet is lifted to)
    PET_GLOBALS.uGroundY.value = this.root.position.y;
    // (b4 integrate: a bad or empty frame time moves nothing — see the springs below)
    const step = Number.isFinite(dt) && dt > 0 ? Math.min(dt, 1 / 20) : 0;
    this.time += step;
    const t = this.time;
    // (b11 looks) a look change's cross-fade, and the night look's glow (it breathes slowly; calm halves it)
    if (this.lookK < 1) {
      this.lookK = this.reducedMotion ? 1 : Math.min(1, this.lookK + step / LOOK_FADE);
      this.stepLook(this.lookK);
    }
    this.lookGlowU.value = lookGlow(t, { lowStim: this.lowStim, reduced: this.reducedMotion });
    const p: Pose = {
      hop: 0,
      sx: 1,
      sy: 1,
      tiltX: 0,
      tiltZ: 0,
      yaw: 0,
      offsetX: 0,
      armL: 0,
      armR: 0,
      armFwd: 0,
      perk: 0,
      eyes: 'open',
      mouth: 'smile',
      mouthScale: 1,
      blush: this.blushBase,
      lookX: 0,
      lookY: 0,
      glow: 0,
      float: 0,
      swell: 1,
      cheeks: 0,
    };
    const calm = this.reducedMotion ? 0.35 : 1;

    // Base state
    if (this.base === 'sleep' && this.stage === 0) {
      // the seed dozes upright: a slow, even breath (1 → 1.03 at 0.25 Hz), eyes closed, a "z" now and then
      p.swell *= 1 + 0.015 * (1 - Math.cos(t * TAU * 0.25)) * (this.reducedMotion ? 0.5 : 1);
      p.eyes = 'closed';
      p.mouth = 'small';
      p.blush = Math.max(p.blush, 0.6);
      if (t > this.nextZ) {
        this.nextZ = t + 2.6;
        this.onEvent?.('zzz', this);
      }
    } else if (this.base === 'sleep') {
      p.sy *= 1 + 0.035 * Math.sin(t * 1.25) * calm;
      p.tiltZ += 0.1;
      p.tiltX += 0.05;
      p.eyes = 'closed';
      p.mouth = 'small';
      p.perk -= 0.6;
      p.blush = Math.max(p.blush, 0.6);
      if (t > this.nextZ) {
        this.nextZ = t + 2.4;
        this.onEvent?.('zzz', this);
      }
    } else if (this.base === 'focus') {
      p.float += 0.14 + 0.035 * Math.sin(t * 1.3) * calm;
      p.sy *= 1 + 0.015 * Math.sin(t * 1.3);
      p.eyes = 'closed';
      p.mouth = 'smile';
      p.armFwd += 0.5;
      p.armL -= 0.2;
      p.armR -= 0.2;
      p.glow += 0.12 + 0.08 * Math.sin(t * 1.3);
    } else {
      p.sy *= 1 + 0.022 * Math.sin(t * 2.3) * calm;
      p.tiltZ += 0.028 * Math.sin(t * 0.85) * calm;
      p.armL += 0.1 * Math.sin(t * 1.7) * calm;
      p.armR += 0.1 * Math.sin(t * 1.7 + 1.3) * calm;
    }

    // Getting about the island (wander.ts): the form's own gait, blended in and out
    this.applyGait(p, t, step);

    // Action clip
    if (!this.chatter) this.nextIdle = Math.max(this.nextIdle, t + 4);
    if (this.action) {
      const a = this.action;
      const s = t - a.start;
      const k = Math.min(1, s / a.duration);
      for (const [at, name] of a.def.events ?? []) {
        if (k >= at && !a.fired.has(name)) {
          a.fired.add(name);
          this.onEvent?.(name, this);
        }
      }
      a.def.apply(k, s, p, a.duration);
      if (k >= 1) this.action = null;
    } else if (this.base === 'idle' && t > this.nextIdle && !this.reducedMotion && this.chatter) {
      // (b7 energy: a slow day's are rarer and quiet — a look around or a small wiggle, never a hop: slowDay.ts)
      const [a, b] = this.slowDay ? SLOW_IDLE.every : ([7, 15] as const);
      this.nextIdle = t + a + Math.random() * (b - a);
      const pick = Math.random() * (this.slowDay ? SLOW_IDLE.quiet : 1);
      if (pick < 0.35) this.lookTarget.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.3) * 0.8);
      else if (pick < 0.6) this.kickAppendages(2.5);
      else if (pick < 0.8) this.play('curious');
      else this.play('happy');
    }
    // touch (gestures): lean, stretch or hug toward a finger that holds it (touchClips.ts)
    touchHold(p, this.touch, step, this.reducedMotion);

    // Evolution charge (spin up + float + glow; reduced motion keeps only the glow)
    if (this.charge > 0) {
      if (!this.reducedMotion) {
        p.float += 0.35 * this.charge;
        p.yaw += t * 14 * this.charge * this.charge;
      }
      // Modest body glow: the light should come from cracks/stardust, not a white blob.
      p.glow += (this.stage === 0 ? 0.25 : 0.55) * this.charge;
      p.eyes = 'closed';
      p.mouth = 'small';
      p.perk += 0.8 * this.charge;
    }

    // Onboarding glow and the held breath (the seed swells up to +6% as you breathe in)
    p.glow += this.glowBoost;
    this.breathSmooth += (this.breath - this.breathSmooth) * Math.min(1, step * 8);
    p.swell *= 1 + 0.06 * this.breathSmooth;
    if (this.bodyMat) this.bodyMat.uniforms.uCrackGlow.value = this.breathSmooth;

    // Blink
    if (p.eyes === 'open' || p.eyes === 'wide' || p.eyes === 'half') {
      if (this.blinkT < 0 && t > this.nextBlink) {
        this.blinkT = 0;
        this.nextBlink = t + 2 + Math.random() * 4 + (Math.random() < 0.2 ? -1.7 : 0);
      }
    }
    let lid = 1;
    if (this.blinkT >= 0) {
      this.blinkT += step;
      const b = this.blinkT / 0.14;
      lid = b < 0.5 ? 1 - b * 1.8 : 0.1 + (b - 0.5) * 1.8;
      if (b >= 1) {
        this.blinkT = -1;
        lid = 1;
      }
    }

    // Look-at smoothing (the pointer only steers the gaze while it isn't walking or busy with something)
    const lt = this.lookTarget;
    this.lookW += (this.lookWeight - this.lookW) * Math.min(1, step * 4);
    this.look.x += (lt.x * this.lookW + p.lookX - this.look.x) * Math.min(1, step * 6);
    this.look.y += (lt.y * this.lookW + p.lookY - this.look.y) * Math.min(1, step * 6);
    if (this.base !== 'idle') this.look.multiplyScalar(0.9);

    // Apply transforms
    const sx = 1 / Math.sqrt(p.sy);
    this.hopGroup.position.set(p.offsetX, p.hop + p.float, 0);
    this.squashGroup.scale.set(sx * p.sx * p.swell, p.sy * p.swell, sx * p.sx * p.swell);
    this.bodyGroup.rotation.set(p.tiltX - this.look.y * 0.08, 0, p.tiltZ);
    this.yawGroup.rotation.y = this.heading + p.yaw + this.look.x * 0.28;
    // The face follows the gaze by turning around the head's axis (decals stay on the curved skin);
    // sliding it sideways pushed blush and eye arcs into the head at three-quarter angles.
    this.faceGroup.rotation.set(-this.look.y * 0.04, this.look.x * 0.055, 0);
    this.facePivot.set(0, this.facePivotY, 0).applyEuler(this.faceGroup.rotation);
    this.faceGroup.position.set(-this.facePivot.x, this.facePivotY - this.facePivot.y, -this.facePivot.z);
    this.headGroup.rotation.z = -this.look.x * 0.03;

    if (this.armL && this.armR) {
      const rest = this.armRest;
      this.armL.rotation.set(-p.armFwd, 0, -rest - p.armL + p.armFwd * 0.6);
      this.armR.rotation.set(-p.armFwd, 0, rest + p.armR - p.armFwd * 0.6);
    }
    // touch (gestures): ease over from the last frame when a reaction cut in on another (no pops)
    touchCarry(this.touch, step, this.hopGroup, this.squashGroup, this.bodyGroup, this.yawGroup, this.armL, this.armR);

    // Expression
    const eyes = p.eyes;
    for (const key of Object.keys(this.eyesBy) as EyeState[]) {
      for (const o of this.eyesBy[key]) o.visible = false;
    }
    const show = eyes === 'wide' || eyes === 'half' ? 'open' : eyes;
    for (const o of this.eyesBy[show]) o.visible = true;
    for (const o of this.openEyeMeshes) {
      const sc = eyes === 'wide' ? 1.18 : 1;
      o.scale.set(sc, sc * (eyes === 'half' ? 0.5 : 1) * lid, sc);
    }
    for (const key of Object.keys(this.mouthBy) as MouthState[]) {
      const m = this.mouthBy[key];
      if (m) m.visible = key === p.mouth;
    }
    const m = this.mouthBy[p.mouth];
    if (m && (p.mouth === 'o' || p.mouth === 'open')) m.scale.setScalar(p.mouthScale);
    // (care: puffed cheeks grow the blush into round, full cheeks)
    const puff = 1 + 0.6 * clamp01(p.cheeks);
    for (const b of this.blushMeshes) {
      const op = Math.min(1, 0.85 * clamp01(p.blush) + 0.12 * p.cheeks);
      (b.material as THREE.MeshBasicMaterial).opacity = op;
      b.visible = op > 0.01;
      b.scale.set(this.blushSize[0] * puff, this.blushSize[1] * (1 + 0.85 * (puff - 1)), 1);
    }

    // Glow + flash
    const flash = this.flashV;
    for (const mat of this.toonMats) {
      mat.uniforms.uFlash.value = flash;
      if (!mat.userData.baseEmissive) mat.userData.baseEmissive = (mat.uniforms.uEmissive.value as THREE.Color).clone();
      const be = mat.userData.baseEmissive as THREE.Color;
      (mat.uniforms.uEmissive.value as THREE.Color).setRGB(
        be.r + p.glow * 0.22,
        be.g + p.glow * 0.19,
        be.b + p.glow * 0.12,
      );
    }
    for (const o of this.outlineMats) o.uniforms.uFlash.value = flash;

    // Secondary motion springs
    // (b4 integrate: a frame with no time in it — two updates inside one tick, or the clock restarting when rendering
    // resumes — divided by zero here and left every leaf, ear and crystal NaN for good, so they vanished. Such a frame
    // moves nothing, and a spring that is somehow not finite starts again from rest.)
    if (step > 1e-4) {
      const pv = this.prev;
      if (!Number.isFinite(pv.hop + pv.vHop + pv.tilt + pv.vTilt + pv.yaw + pv.vYaw)) {
        pv.hop = p.hop + p.float;
        pv.tilt = p.tiltZ;
        pv.yaw = p.yaw;
        pv.vHop = pv.vTilt = pv.vYaw = 0;
      }
      const vHop = (p.hop + p.float - this.prev.hop) / step;
      const aHop = (vHop - this.prev.vHop) / step;
      const vTilt = (p.tiltZ - this.prev.tilt) / step;
      const aTilt = (vTilt - this.prev.vTilt) / step;
      // (turning on the island swings the leaves too)
      const dHeading = this.heading - this.headingPrev;
      const turned = dHeading - Math.round(dHeading / TAU) * TAU;
      this.headingPrev = this.heading;
      // (whole turns ending a spin are no swing at all: touch spins end on a multiple of a turn)
      const dYaw = p.yaw - this.prev.yaw;
      const vYaw = (dYaw - Math.round(dYaw / TAU) * TAU + turned) / step;
      this.prev.hop = p.hop + p.float;
      this.prev.vHop = vHop;
      this.prev.tilt = p.tiltZ;
      this.prev.vTilt = vTilt;
      this.prev.yaw = p.yaw;
      this.prev.vYaw = vYaw;
      for (const ap of this.appendages) {
        if (!Number.isFinite(ap.x + ap.vx + ap.z + ap.vz)) ap.x = ap.vx = ap.z = ap.vz = 0;
        const wind = 0.05 * Math.sin(t * 1.6 + ap.phase) * calm;
        const targetX = -p.perk * ap.perkScale;
        const fx = -ap.stiffness * (ap.x - targetX) - ap.damping * ap.vx + aHop * 0.012 * ap.floppiness;
        const fz = -ap.stiffness * (ap.z - wind) - ap.damping * ap.vz - aTilt * 0.02 * ap.floppiness - vYaw * 0.05 * ap.floppiness;
        ap.vx += fx * step;
        ap.vz += fz * step;
        ap.x += ap.vx * step;
        ap.z += ap.vz * step;
        ap.x = Math.max(-0.9, Math.min(0.9, ap.x));
        ap.z = Math.max(-0.9, Math.min(0.9, ap.z));
        const side = Math.sign(ap.rest.z) || 1;
        ap.pivot.rotation.set(ap.rest.x + ap.x, ap.rest.y, ap.rest.z + ap.z * side);
      }
    }

    // Halo + sparkles
    if (this.halo) {
      this.halo.rotation.y = Math.sin(t * 0.55) * 0.32;
      this.halo.rotation.z = Math.sin(t * 0.4) * 0.05;
      this.halo.position.y = this.haloY + 0.035 * Math.sin(t * 1.4);
      const pulse = 1 + 0.03 * Math.sin(t * 2.1);
      this.halo.scale.setScalar(pulse);
    }
    this.sparkles?.update(t, (0.6 + p.glow * 0.8) * this.shown);

    // Contact shadow follows the hop, turns with the body and lies flat on the slope under it
    const lift = p.hop + p.float;
    const ss = Math.max(0.45, 1 - lift * 0.9);
    const base = 0.25 + this.footprint;
    this.shadow.scale.set(base * ss, base * 0.82 * ss, 1);
    const yaw = this.yawGroup.rotation.y;
    this.shadow.position.set(p.offsetX * Math.cos(yaw), 0.006, -p.offsetX * Math.sin(yaw));
    this.shadowYawQ.setFromAxisAngle(Y_AXIS, yaw).multiply(SHADOW_FLAT);
    this.shadow.quaternion.setFromUnitVectors(Y_AXIS, this.groundN).multiply(this.shadowYawQ);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = Math.max(0.25, 1 - lift * 1.2) * this.shown;
  }

  /**
   * The form's gait, from the wander brain's phase (gait.ts): Sprout hops, Budling waddles, Blossom skips, Starbloom
   * drifts low, Prism glides. Blended by how engaged the gait is, with a lean into starts and stops. Stepping on the
   * spot (turning) uses the same steps a little smaller.
   */
  private applyGait(p: Pose, t: number, step: number): void {
    const l = this.loco;
    const kind: GaitKind = gaitFor(this.stage).kind;
    const on = l.stepping && this.base === 'idle' && kind !== 'still';
    // engage briskly, let go a touch slower (a hop in flight still lands)
    this.gaitAmt += ((on ? 1 : 0) - this.gaitAmt) * Math.min(1, step * (on ? 10 : 6));
    this.paceNow += ((on && l.moving ? l.pace : 0) - this.paceNow) * Math.min(1, step * 8);
    this.paceSlow += (this.paceNow - this.paceSlow) * Math.min(1, step * 2.2);
    this.bank += (l.turnRate - this.bank) * Math.min(1, step * 5);
    const floater = kind === 'drift' || kind === 'glide';
    // floaters lift off gently while they travel (and settle back down)
    const hoverTarget = floater && on ? (kind === 'drift' ? 0.12 : 0.08) : 0;
    this.hover += (hoverTarget - this.hover) * Math.min(1, step * 2.5);
    const w = this.gaitAmt;
    if (w < 1e-3 && this.hover < 1e-3 && Math.abs(this.paceSlow) < 1e-3) return;
    const calm = this.reducedMotion ? 0 : 1;
    // lean forward while walking, more while getting going, back a little while stopping
    const lean = 0.05 * this.paceNow + 0.14 * (this.paceNow - this.paceSlow);
    p.tiltX += lean * calm;
    const phi = l.phase;
    const s = phi - Math.floor(phi);
    const amp = w * (l.moving ? 1 : 0.7) * calm;
    const rock = Math.sin(Math.PI * phi); // + on even steps, − on odd: rolls onto the planted foot
    switch (kind) {
      case 'hop': {
        let y = 0;
        let sy = 1;
        if (s < HOP.air0) {
          sy = 1 - 0.14 * Math.sin((s / HOP.air0) * (Math.PI / 2));
          p.tiltX += 0.05 * amp;
        } else if (s < HOP.air1) {
          const f = (s - HOP.air0) / (HOP.air1 - HOP.air0);
          y = 0.12 * 4 * f * (1 - f) * (l.moving ? 1 : 0.6);
          sy = 1 + 0.1 * (1 - 2 * f);
          p.tiltX += 0.1 * Math.sin(Math.PI * f) * amp;
        } else if (s < HOP.land1) {
          sy = 1 - 0.16 * Math.sin(((s - HOP.air1) / (HOP.land1 - HOP.air1)) * Math.PI);
        }
        p.hop += y * amp;
        p.sy *= 1 + (sy - 1) * amp;
        p.perk += 0.15 * amp;
        break;
      }
      case 'waddle': {
        p.tiltZ += 0.11 * rock * amp;
        p.yaw += 0.07 * rock * amp;
        p.hop += 0.026 * Math.sin(Math.PI * s) * amp;
        p.sy *= 1 - 0.035 * Math.cos(2 * Math.PI * s) * amp;
        p.armL += 0.22 * Math.max(0, rock) * amp;
        p.armR += 0.22 * Math.max(0, -rock) * amp;
        p.offsetX += 0.012 * rock * amp;
        break;
      }
      case 'skip': {
        let y = 0;
        let sy = 1;
        if (s < SKIP.air0) {
          sy = 1 - 0.08 * Math.sin((s / SKIP.air0) * (Math.PI / 2));
        } else if (s < SKIP.air1) {
          const f = (s - SKIP.air0) / (SKIP.air1 - SKIP.air0);
          y = 0.07 * 4 * f * (1 - f) * (l.moving ? 1 : 0.6);
          sy = 1 + 0.06 * (1 - 2 * f);
        } else {
          sy = 1 - 0.08 * Math.sin(((s - SKIP.air1) / (1 - SKIP.air1)) * Math.PI);
        }
        p.hop += y * amp;
        p.sy *= 1 + (sy - 1) * amp;
        p.tiltZ += 0.07 * rock * amp;
        p.yaw += 0.05 * rock * amp;
        p.armL += (0.1 + 0.45 * Math.max(0, rock)) * amp;
        p.armR += (0.1 + 0.45 * Math.max(0, -rock)) * amp;
        p.perk += 0.2 * amp;
        break;
      }
      case 'drift': {
        const bob = Math.sin(t * TAU * 0.8);
        p.float += this.hover + 0.025 * bob * w * calm;
        p.tiltX += 0.06 * this.paceNow * calm;
        p.tiltZ += (0.04 * Math.sin(t * TAU * 0.4) * w - 0.12 * this.bank) * calm;
        p.armFwd -= 0.25 * w * calm;
        p.armL += 0.15 * w * calm;
        p.armR += 0.15 * w * calm;
        p.sy *= 1 + 0.015 * bob * w * calm;
        break;
      }
      case 'glide': {
        p.float += this.hover + 0.012 * Math.sin(t * TAU * 0.6) * w * calm;
        p.tiltX += 0.04 * this.paceNow * calm;
        p.tiltZ -= 0.15 * this.bank * calm;
        p.armL += 0.25 * w * calm;
        p.armR += 0.25 * w * calm;
        p.perk += 0.1 * w;
        break;
      }
      default:
        break;
    }
  }

  kickAppendages(strength: number): void {
    for (const ap of this.appendages) {
      ap.vz += (Math.random() - 0.5) * strength * 4;
      ap.vx += (Math.random() - 0.5) * strength * 2;
    }
  }

  dispose(): void {
    this.setHat(null);
    this.clear();
    this.shadow.geometry.dispose();
    (this.shadow.material as THREE.Material).dispose();
  }
}
