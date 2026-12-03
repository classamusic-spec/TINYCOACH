/**
 * The tiny-step moment (moment batch, retention 3): the companion's short glad beat when a step is checked, in
 * PetRig's pose vocabulary and the kit's squash-and-stretch style, so every form plays them in its own shape. PetRig
 * spreads `STEP_ACTIONS` into its ACTIONS (new keys only). The moment itself (scene/stepMoment.ts) picks the clip and
 * turns the body; these only pose it.
 *
 * | Clip | What it does |
 * |---|---|
 * | glad-hop | a small happy hop, arms up, eyes squeezed into happy arcs |
 * | leaf-wiggle | a little shimmy in place that sets its leaves, ears or crystals fluttering |
 * | squint | a pleased squint and a small nod toward you, blushing (with no motion at all, the face alone) |
 * | send | toward the habit's plant: one arm up and a little wave (the sparkle trail leaves on `step-send`) |
 * | step-turn | a tiny lift, so a quick turn back to you happens off the ground |
 *
 * Each starts with a tiny lift (its quick turn to you happens in the air, so the feet never slide). Never hype: no
 * spin, no confetti, nothing big. `STEP_STYLE.amp` scales the motion: 1, half with low stimulation, 0 under reduced
 * motion (the face alone: happy eyes, a blush, a smile).
 */
import type { ActionDef, Pose } from './PetRig';

export type StepClip = 'glad-hop' | 'leaf-wiggle' | 'squint' | 'send' | 'step-turn';

/** The glad beats, in the order the moment takes them (it never plays the same one twice in a row). */
export const GLAD_CLIPS: readonly StepClip[] = ['glad-hop', 'squint', 'leaf-wiggle'];

/** What the next step clip needs to know (the moment sets it right before playing). */
export const STEP_STYLE = {
  /** Motion amplitude: 1, 0.5 with low stimulation, 0 under reduced motion (the face alone). */
  amp: 1,
};

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** One hop (PetRig's shape): crouch → stretch in the air → land squash, its squash scaled by `amp`; adds to the pose. */
function hop(p: Pose, hk: number, height: number, amp = 1): number {
  if (hk <= 0 || hk >= 1 || amp <= 0) return 0;
  if (hk < 0.2) {
    p.sy *= 1 - 0.14 * amp * Math.sin((hk / 0.2) * (Math.PI / 2));
    return 0;
  }
  if (hk < 0.8) {
    const f = (hk - 0.2) / 0.6;
    p.hop += height * 4 * f * (1 - f);
    p.sy *= 1 + 0.1 * amp * (1 - 2 * f);
    return Math.sin(f * Math.PI);
  }
  p.sy *= 1 - 0.14 * amp * Math.sin(((hk - 0.8) / 0.2) * Math.PI);
  return 0;
}

/** The tiny lift every clip starts with (its first `s0` seconds): the quick turn happens in the air. */
function lift(p: Pose, s: number, s0 = 0.26): void {
  hop(p, s / s0, 0.05 * STEP_STYLE.amp, STEP_STYLE.amp);
}

/** The face of a glad beat: happy arcs, a blush, an open smile. */
function gladFace(p: Pose, open = true): void {
  p.eyes = 'happy';
  p.mouth = open ? 'open' : 'smile';
  p.mouthScale = open ? 0.85 : 0.95;
  p.blush = 1;
}

export const STEP_ACTIONS: Record<StepClip, ActionDef> = {
  'glad-hop': {
    duration: 0.95,
    events: [[0.04, 'chime']],
    apply: (k, s, p) => {
      const a = STEP_STYLE.amp;
      const air = hop(p, seg(k, 0, 0.8), 0.12 * a, a);
      p.armL += (0.25 + 1.25 * air) * a;
      p.armR += (0.25 + 1.25 * air) * a;
      p.perk += (0.25 + 0.5 * air) * a;
      // settle with a small happy sway
      p.tiltZ += 0.05 * a * Math.sin(s * 11) * seg(k, 0.78, 0.86) * (1 - seg(k, 0.9, 1));
      gladFace(p);
    },
  },
  'leaf-wiggle': {
    duration: 1.0,
    events: [[0.08, 'step-rustle']],
    apply: (k, s, p) => {
      const a = STEP_STYLE.amp;
      lift(p, s);
      const env = seg(k, 0.12, 0.25) * (1 - easeInOut(seg(k, 0.72, 1)));
      // a little shimmy: the body rocks side to side and the crown flutters (perk drives the appendage springs)
      p.tiltZ += 0.085 * a * Math.sin(s * TAU * 3.2) * env;
      p.offsetX += 0.018 * a * Math.sin(s * TAU * 3.2 + 0.6) * env;
      p.sy *= 1 + 0.035 * a * Math.sin(s * TAU * 6.4) * env;
      p.perk += (0.35 + 0.75 * Math.sin(s * TAU * 5)) * a * env;
      p.armL += (0.5 + 0.35 * Math.sin(s * TAU * 3.2)) * a * env;
      p.armR += (0.5 - 0.35 * Math.sin(s * TAU * 3.2)) * a * env;
      gladFace(p, k < 0.55);
    },
  },
  squint: {
    duration: 1.0,
    apply: (k, s, p) => {
      const a = STEP_STYLE.amp;
      lift(p, s);
      // a pleased squint and a small nod toward you, up a little on its toes
      const nod = Math.sin(Math.PI * seg(k, 0.2, 0.62));
      const rise = Math.sin(Math.PI * seg(k, 0.18, 0.9));
      p.tiltX += 0.11 * a * nod;
      p.sy *= 1 + 0.035 * a * rise;
      p.armFwd += 0.3 * a * rise;
      p.perk += 0.35 * a * rise;
      gladFace(p, false);
      p.mouthScale = 0.9 + 0.1 * rise;
    },
  },
  send: {
    duration: 0.8,
    events: [[0.22, 'step-send']],
    apply: (k, s, p) => {
      const a = STEP_STYLE.amp;
      lift(p, s, 0.24);
      // one arm up toward the plant and a little wave, a lean that way
      const up = easeInOut(seg(k, 0.06, 0.26)) * (1 - easeInOut(seg(k, 0.8, 1)));
      p.armR += (1.75 + 0.3 * Math.sin(s * 15)) * up * Math.max(0.35, a);
      p.armL += 0.35 * up * a;
      p.tiltX += 0.07 * up * a;
      p.perk += 0.5 * up * a;
      p.lookY += 0.15 * up;
      gladFace(p, k > 0.2);
    },
  },
  'step-turn': {
    duration: 0.3,
    apply: (_k, s, p) => {
      lift(p, s, 0.28);
      p.eyes = 'happy';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, 0.8);
    },
  },
};
