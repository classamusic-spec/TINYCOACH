/**
 * Touch reactions (touch scope): one-shot clips for gestures on the companion, in PetRig's pose vocabulary and the
 * kit's squash-and-stretch style, so every form plays them in its own shape. PetRig spreads `TOUCH_ACTIONS` into its
 * ACTIONS (new keys only; the clips before them are unchanged).
 *
 * | Clip | Gesture | What it does |
 * |---|---|---|
 * | spin-left / spin-right | flick | winds up, spins like a top that way (1–4 turns: a faster flick spins more), then a happy hop, or a dizzy wobble after 3+ turns |
 * | jump | swipe up | crouch, a high stretched jump (a twirl too, right after a squish: spring-loaded), a squashy landing and a happy hop |
 * | squish | swipe down | flat as a pancake, holds a beat, pops back with a boing (wobbly after a spin) |
 * | dizzy | circle | sways in a spiral with rolling eyes (stars circle its head: touchBridge), then shakes it off |
 * | giggle | rub | wiggles and giggles, eyes squeezed, leaves shaking |
 * | hug | long press | while held it leans toward the finger (`touchHold`); on release a squeeze, hearts, a hop |
 * | boop | double tap | knocked back a touch, a surprised blink, a nose-and-forehead wiggle |
 * | content | slow stroke | eyes close, a slow sway, a hum (notes: touchBridge) |
 * | boing | pull and release | while pulled it stretches toward the finger (`touchHold`); let go, it boings back with a wobble |
 * | sleepy | anything but a tap, asleep | stirs, a sleepy peek, a mumble; it stays asleep (PetRig lets this one play then) |
 * | wobble | anything but a tap, the seed | rocks like an egg, or rolls a little for a flick |
 * | nod / slow-blink / lean | reduced motion, low stimulation | a small nod, a slow happy blink, a small lean |
 *
 * `TOUCH_STYLE` carries what a clip needs to know about this play (turns, direction, the form's bounce, the clip it cut
 * in on, the pull it was let go from); the bridge sets it right before playing. Clips start and end in the resting
 * pose, except hug and boing, which start exactly where the held pose was (the same `hugPose` / `pullPose`).
 * `touchCarry` eases the body over for a few frames when one reaction cuts in on another, so a chain never pops.
 */
import type * as THREE from 'three';
import type { ActionDef, Pose } from './PetRig';
import type { TouchClip } from '@/game/rules/touch';

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

/**
 * One hop (PetRig's shape): crouch → stretch in the air → land squash. The squash-to-stretch snap at take-off and the
 * stretch back to round at touch-down each take a few frames here instead of one, so a hop inside a chain never pops.
 */
function hop(hk: number, height: number): { y: number; sy: number } {
  if (hk <= 0 || hk >= 1) return HOP_REST;
  if (hk < 0.2) return set(0, 1 - 0.16 * Math.sin((hk / 0.2) * (Math.PI / 2)));
  if (hk < 0.8) {
    const f = (hk - 0.2) / 0.6;
    const air = 1 + 0.12 * (1 - 2 * f);
    const launched = 0.84 + (air - 0.84) * Math.min(1, f / 0.2);
    return set(height * 4 * f * (1 - f), 1 + (launched - 1) * Math.min(1, (1 - f) / 0.2));
  }
  return set(0, 1 - 0.16 * Math.sin(((hk - 0.8) / 0.2) * Math.PI));
}
const HOP_REST = { y: 0, sy: 1 };
const HOP_OUT = { y: 0, sy: 1 };
/** (one reused result: clips run every frame) */
function set(y: number, sy: number) {
  HOP_OUT.y = y;
  HOP_OUT.sy = sy;
  return HOP_OUT;
}

/** What the next touch clip needs to know (the bridge sets it right before playing). */
export const TOUCH_STYLE = {
  /** Spin turns, 1–4 (3 or more ends in a dizzy wobble). */
  turns: 2,
  /** Which way: −1 left, 1 right (spins, the content lean, the seed's roll); 1 = clockwise for the dizzy spiral. */
  dir: 1 as -1 | 1,
  /** The form's spring: the Sprout is bouncy (1.3), the rest 1. */
  bounce: 1,
  /** The form's height (rig units): a jump is about 40% of it, whatever the form. */
  size: 1.25,
  /** The touch clip this one cut in on ('' when none): a chain plays a variant (a squish after a spin wobbles). */
  after: '' as string,
  /** Let go from a pull or a hug: where the finger was (x right, y up, −1..1), how stretched (0..1), how hugged (0..1). */
  pullX: 0,
  pullY: 0,
  stretch: 0,
  hold: 0,
  /** Amplitude of the held pose it continues (1, or less with reduced motion). */
  amp: 1,
};

/** Reset the per-play fields to a plain play (Try it, QA). */
export function plainStyle(): void {
  TOUCH_STYLE.after = '';
  TOUCH_STYLE.pullX = 0;
  TOUCH_STYLE.pullY = 0;
  TOUCH_STYLE.stretch = 0;
  TOUCH_STYLE.hold = 0;
  TOUCH_STYLE.amp = 1;
}

/**
 * Pulled toward a finger (x right, y up; `s` stretch, negative = squashed back), amplitude `a`: it leans that way,
 * stretches long, its leaves stream and it looks surprised.
 */
export function pullPose(p: Pose, x: number, y: number, s: number, a: number): void {
  p.tiltZ -= x * (0.1 + 0.16 * s) * a;
  p.tiltX -= y * (0.05 + 0.1 * s) * a;
  p.sy *= 1 + 0.32 * s * a;
  p.perk += 0.8 * s * a;
  p.armL += (x < 0 ? 0.9 : 0.3) * Math.max(0, s) * a;
  p.armR += (x > 0 ? 0.9 : 0.3) * Math.max(0, s) * a;
  if (s * a > 0.3) {
    p.eyes = 'wide';
    p.mouth = 'o';
    p.mouthScale = 0.6 + 0.3 * s;
  }
}

/** Hugged by a finger at (x, y) (weight `h`, amplitude `a`): it leans in, wraps its arms round, eyes closed, blushing. */
export function hugPose(p: Pose, x: number, y: number, h: number, a: number): void {
  if (h <= 0.001) return;
  const w = h * a;
  p.tiltZ -= x * 0.12 * w;
  p.tiltX += (0.07 - y * 0.04) * w;
  p.armFwd += 1.05 * w;
  p.armL -= 0.3 * w;
  p.armR -= 0.3 * w;
  p.sy *= 1 - 0.035 * w;
  p.perk -= 0.15 * w;
  if (h > 0.4) {
    p.eyes = 'closed';
    p.mouth = 'smile';
  }
  p.blush = Math.max(p.blush, h);
}

const spin = (sign: 1 | -1): ActionDef => ({
  get duration() {
    return TOUCH_STYLE.turns >= 3 ? 1.6 : 1.1;
  },
  events: [
    [0, 'touch-spin'],
    [0.62, 'touch-spin-end'],
  ],
  apply: (_k, s, p, d) => {
    const T = TOUCH_STYLE.turns;
    const b = TOUCH_STYLE.bounce;
    const wind = 0.12;
    const end = 0.62 * d;
    if (s < wind) {
      // wind up: a crouch and a little twist the other way
      const w = Math.sin((s / wind) * (Math.PI / 2));
      p.sy *= 1 - 0.13 * b * w;
      p.yaw -= sign * 0.3 * w;
      p.armL += 0.3 * w;
      p.armR += 0.3 * w;
      p.eyes = 'happy';
      p.mouth = 'smile';
    } else if (s < end) {
      // a top: fast off the mark, slowing down; up on its toes, arms out, leaves flung by the turn
      const f = (s - wind) / (end - wind);
      p.yaw += sign * (-0.3 + (TAU * T + 0.3) * (1 - Math.pow(1 - f, 1.6)));
      const up = Math.sin(Math.PI * f);
      const crouch = Math.max(0, 1 - f / 0.15);
      p.sy *= 1 - 0.13 * b * crouch + 0.07 * up;
      p.float += 0.05 * up * b;
      p.armL += 0.3 + 1.0 * up;
      p.armR += 0.3 + 1.0 * up;
      p.perk += 0.5 * up;
      p.eyes = 'happy';
      p.mouth = 'grin';
      p.blush = 1;
    } else {
      // (the last frame may run a little past the clip's length: never a negative base below)
      const g = Math.min(1, (s - end) / Math.max(0.01, d - end));
      p.armL += 0.3 * (1 - g);
      p.armR += 0.3 * (1 - g);
      if (T >= 3) {
        // dizzy: a wobbling, rolling-eyed settle (stars circle its head: touchBridge)
        const wob = Math.pow(1 - g, 1.3) * Math.min(1, g / 0.08);
        p.tiltZ += 0.16 * Math.sin(s * 9) * wob;
        p.tiltX += 0.08 * Math.cos(s * 9) * wob;
        p.lookX += 0.7 * Math.sin(s * 10) * wob;
        p.lookY += 0.35 * Math.cos(s * 10) * wob;
        p.perk -= 0.25 * wob;
        p.eyes = g < 0.8 ? 'half' : 'happy';
        p.mouth = g < 0.8 ? 'o' : 'smile';
        p.mouthScale = 0.55;
      } else {
        const h = hop(g, 0.06 * b);
        p.hop += h.y;
        p.sy *= h.sy;
        p.eyes = 'happy';
        p.mouth = 'open';
        p.mouthScale = 0.8;
        p.blush = 1;
      }
    }
  },
});

const ACTIONS: Record<TouchClip, ActionDef> = {
  'spin-left': spin(-1),
  'spin-right': spin(1),

  jump: {
    duration: 1.3,
    events: [
      [0.02, 'touch-jump'],
      [0.63, 'touch-land'],
    ],
    apply: (k, _s, p) => {
      const b = TOUCH_STYLE.bounce;
      // right after a squish it is spring-loaded: higher, with a twirl
      const sup = TOUCH_STYLE.after === 'squish' ? 1 : 0;
      const c0 = (0.18 + 0.06 * sup) * b;
      if (k < 0.16) {
        const c = Math.sin((k / 0.16) * (Math.PI / 2));
        p.sy *= 1 - c0 * c;
        p.armL -= 0.2 * c;
        p.armR -= 0.2 * c;
        p.perk -= 0.3 * c;
        p.eyes = 'happy';
        p.mouth = 'smile';
      } else if (k < 0.63) {
        const f = (k - 0.16) / 0.47;
        const H = (0.4 + 0.12 * sup) * TOUCH_STYLE.size * (0.92 + 0.08 * b);
        p.hop += H * 4 * f * (1 - f);
        // stretched long on the way up, round at the top
        const launch = Math.max(0, 1 - f / 0.12);
        p.sy *= 1 - c0 * launch + 0.22 * Math.max(0, Math.cos(Math.PI * f)) * (1 - launch);
        const up = Math.sin(Math.PI * f);
        p.armL += 1.6 * up - 0.2 * launch;
        p.armR += 1.6 * up - 0.2 * launch;
        p.perk += 1.0 * up - 0.3 * launch;
        if (sup) p.yaw += TOUCH_STYLE.dir * TAU * easeInOut(f);
        p.eyes = f < 0.5 ? 'wide' : 'happy';
        p.mouth = f < 0.5 ? 'o' : 'grin';
        p.mouthScale = 0.7;
      } else if (k < 0.8) {
        // a squashy landing
        const q = Math.sin(Math.PI * ((k - 0.63) / 0.17));
        p.sy *= 1 - 0.24 * b * q;
        p.armL += 0.6 * q;
        p.armR += 0.6 * q;
        p.eyes = 'happy';
        p.mouth = 'grin';
        p.blush = 1;
      } else {
        const g = (k - 0.8) / 0.2;
        const h = hop(g, 0.05 * b);
        p.hop += h.y;
        p.sy *= h.sy;
        p.armL += 0.5 * Math.sin(Math.PI * g);
        p.armR += 0.5 * Math.sin(Math.PI * g);
        p.eyes = 'happy';
        p.mouth = 'open';
        p.blush = 1;
      }
    },
  },

  squish: {
    duration: 1.5,
    events: [
      [0, 'touch-squish'],
      [0.5, 'touch-pop'],
    ],
    apply: (k, s, p) => {
      const b = TOUCH_STYLE.bounce;
      const FLAT = 0.52;
      // right after a spin (or a dizzy spiral) it is a wobbly pancake
      const wobbly = TOUCH_STYLE.after.startsWith('spin') || TOUCH_STYLE.after === 'dizzy';
      if (k < 0.5) {
        const press = easeOut(seg(k, 0, 0.09));
        const jig = 0.025 * Math.sin(s * 24) * seg(k, 0.09, 0.15) * (1 - seg(k, 0.4, 0.5));
        p.sy *= 1 - (1 - FLAT) * press + jig;
        p.sx *= 1 + 0.06 * press;
        p.armL += 0.9 * press;
        p.armR += 0.9 * press;
        p.perk -= 0.9 * press;
        p.eyes = press > 0.3 ? 'closed' : 'wide';
        p.mouth = 'o';
        p.mouthScale = 0.5;
        if (wobbly) {
          const w = press * (1 - seg(k, 0.35, 0.5));
          p.yaw += 0.45 * Math.sin(s * 11) * w * TOUCH_STYLE.dir;
          p.tiltZ += 0.08 * Math.sin(s * 14) * w;
          p.eyes = 'half';
        }
      } else if (k < 0.62) {
        // pop! from flat to tall
        const g = (k - 0.5) / 0.12;
        p.sy *= FLAT + (1 + 0.28 * b - FLAT) * easeOut(g);
        p.sx *= 1 + 0.06 * (1 - g);
        p.hop += 0.08 * b * Math.sin((Math.PI / 2) * g);
        p.armL += 0.9 * (1 - g) + 1.2 * Math.sin((Math.PI / 2) * g);
        p.armR += 0.9 * (1 - g) + 1.2 * Math.sin((Math.PI / 2) * g);
        p.perk += -0.9 + 1.9 * g;
        p.eyes = 'wide';
        p.mouth = g < 0.5 ? 'o' : 'grin';
        p.mouthScale = 0.7;
      } else {
        // the boing: a springy settle
        const t = s - 0.62 * 1.5;
        const e = Math.exp(-6.5 * t);
        p.sy *= 1 + 0.28 * b * e * Math.cos(TAU * 2.6 * t);
        p.hop += 0.08 * b * Math.pow(Math.max(0, 1 - t / 0.12), 2);
        p.armL += 1.2 * Math.exp(-6 * t);
        p.armR += 1.2 * Math.exp(-6 * t);
        p.perk += 1.0 * Math.exp(-4 * t) * Math.cos(TAU * 2 * t);
        p.tiltZ += 0.08 * Math.exp(-4 * t) * Math.sin(TAU * 2.2 * t);
        p.eyes = 'happy';
        p.mouth = 'grin';
        p.blush = 1;
      }
    },
  },

  dizzy: {
    duration: 1.6,
    events: [
      [0.02, 'touch-dizzy'],
      [0.8, 'touch-shake'],
    ],
    apply: (k, s, p) => {
      const env = Math.sin(Math.PI * Math.min(1, k / 0.8));
      const a = s * TAU * 1.25 * TOUCH_STYLE.dir;
      p.tiltZ += 0.21 * Math.sin(a) * env;
      p.tiltX += 0.12 * Math.cos(a) * env;
      p.yaw += 0.3 * Math.sin(a * 0.5) * env;
      p.lookX += 0.8 * Math.cos(a * 1.6) * env;
      p.lookY += 0.45 * Math.sin(a * 1.6) * env;
      p.perk -= 0.35 * env;
      p.sy *= 1 - 0.03 * env;
      if (k < 0.8) {
        p.eyes = 'half';
        p.mouth = 'o';
        p.mouthScale = 0.45 + 0.12 * Math.sin(s * 7);
      } else {
        // shake it off
        const g = (k - 0.8) / 0.2;
        p.tiltZ += 0.1 * Math.sin(s * 34) * Math.sin(Math.PI * g);
        p.eyes = 'happy';
        p.mouth = 'smile';
        p.blush = 1;
      }
    },
  },

  giggle: {
    duration: 1.4,
    events: [
      [0, 'touch-giggle'],
      [0.42, 'touch-giggle-2'],
    ],
    apply: (k, s, p) => {
      const env = easeInOut(seg(k, 0, 0.1)) * (1 - easeInOut(seg(k, 0.78, 1)));
      const pulse = Math.abs(Math.sin(s * 15));
      p.tiltZ += 0.12 * Math.sin(s * 31) * env;
      p.yaw += 0.08 * Math.sin(s * 23) * env;
      p.sy *= 1 - 0.06 * pulse * env;
      p.hop += 0.018 * pulse * env * TOUCH_STYLE.bounce;
      p.armFwd += 0.55 * env;
      p.armL += 0.2 * Math.sin(s * 19) * env;
      p.armR += 0.2 * Math.sin(s * 19 + 1.7) * env;
      p.perk += 0.45 * Math.sin(s * 27) * env;
      p.eyes = 'happy';
      p.mouth = env > 0.2 ? 'grin' : 'open';
      p.blush = 1;
    },
  },

  hug: {
    duration: 1.4,
    events: [[0.08, 'touch-hearts']],
    apply: (k, _s, p) => {
      // from a held hug it lets go where it was; played on its own (Try it) it leans in first
      const held = TOUCH_STYLE.hold > 0;
      const w = held ? TOUCH_STYLE.hold * (1 - easeInOut(seg(k, 0, 0.4))) : Math.sin(Math.PI * seg(k, 0, 0.45));
      hugPose(p, TOUCH_STYLE.pullX, TOUCH_STYLE.pullY, w, held ? TOUCH_STYLE.amp : 1);
      const sq = Math.sin(Math.PI * seg(k, 0.05, 0.4));
      p.sy *= 1 - 0.05 * sq;
      p.armFwd += 0.5 * sq;
      p.glow += 0.08 * Math.sin(Math.PI * k);
      const h = hop(seg(k, 0.55, 0.92), 0.06 * TOUCH_STYLE.bounce);
      p.hop += h.y;
      p.sy *= h.sy;
      p.perk += 0.4 * Math.sin(Math.PI * seg(k, 0.4, 1));
      p.eyes = k < 0.45 ? 'closed' : 'happy';
      p.mouth = k < 0.45 ? 'smile' : 'open';
      p.mouthScale = 0.75;
      p.blush = 1;
    },
  },

  boop: {
    duration: 0.9,
    events: [[0, 'touch-boop']],
    apply: (k, s, p) => {
      // knocked back a touch, then a nose-and-forehead wiggle that settles
      const knock = Math.sin(Math.PI * seg(k, 0, 0.26));
      p.tiltX -= 0.17 * knock;
      p.sy *= 1 - 0.07 * knock;
      const wig = Math.exp(-s * 5.5);
      p.sy *= 1 + 0.045 * Math.sin(s * 40) * wig;
      p.tiltZ += 0.06 * Math.sin(s * 30) * wig;
      p.perk += 0.6 * Math.sin(s * 18) * wig;
      // a surprised blink
      p.eyes = k < 0.14 ? 'wide' : k < 0.26 ? 'closed' : k < 0.5 ? 'wide' : 'happy';
      p.mouth = k < 0.5 ? 'o' : 'smile';
      p.mouthScale = 0.55;
      p.blush = Math.max(p.blush, Math.min(1, k * 3));
    },
  },

  content: {
    duration: 1.6,
    events: [[0.1, 'touch-content']],
    apply: (k, s, p) => {
      const env = easeInOut(seg(k, 0, 0.2)) * (1 - easeInOut(seg(k, 0.8, 1)));
      // leans into the stroke, then a slow sway, breathing out
      p.tiltZ += (-TOUCH_STYLE.dir * 0.06 + 0.07 * Math.sin(s * 3.4)) * env;
      p.sy *= 1 + 0.03 * Math.sin(s * 3.4 + 0.8) * env;
      p.perk -= 0.2 * env;
      p.glow += 0.05 * env;
      p.lookY -= 0.15 * env;
      if (env > 0.25) {
        p.eyes = 'closed';
        p.mouth = 'smile';
      }
      p.blush = Math.max(p.blush, env);
    },
  },

  boing: {
    duration: 1.3,
    events: [[0, 'touch-boing']],
    apply: (_k, s, p) => {
      // from a pull it lets go where it was; played on its own (Try it) it stretches up first
      const pulled = TOUCH_STYLE.stretch > 0;
      const from = pulled ? TOUCH_STYLE.stretch : 0.7;
      const x0 = pulled ? TOUCH_STYLE.pullX : 0;
      const y0 = pulled ? TOUCH_STYLE.pullY : 1;
      const a = pulled ? TOUCH_STYLE.amp : 1;
      const pre = pulled ? 0 : 0.3;
      const t = s - pre;
      if (t < 0) {
        const e = easeInOut(s / pre);
        pullPose(p, x0 * e, y0 * e, from * e, a);
        return;
      }
      // the stretch springs back through a squash; the lean toward the finger settles with it
      const decay = Math.exp(-4.2 * t);
      pullPose(p, x0 * decay, y0 * decay, from * decay * Math.cos(TAU * 2.7 * t), a);
      p.tiltZ += 0.07 * Math.sin(TAU * 3.1 * t) * Math.exp(-3.2 * t) * TOUCH_STYLE.bounce;
      const h = hop(seg(t, 0.06, 0.42), 0.05 * TOUCH_STYLE.bounce);
      p.hop += h.y;
      p.sy *= h.sy;
      p.eyes = t < 0.35 ? 'wide' : 'happy';
      p.mouth = t < 0.35 ? 'o' : 'grin';
      p.mouthScale = 0.7;
      p.blush = 1;
    },
  },

  sleepy: {
    duration: 1.4,
    events: [[0.22, 'touch-sleepy']],
    apply: (k, s, p) => {
      // it stays asleep: a stir, one sleepy peek, a mumble
      const stir = Math.sin(Math.PI * seg(k, 0.04, 0.7));
      p.tiltZ -= 0.07 * stir;
      p.sy *= 1 + 0.03 * Math.sin(Math.PI * seg(k, 0, 0.45));
      p.armFwd += 0.25 * Math.sin(Math.PI * seg(k, 0.1, 0.6));
      p.eyes = k > 0.22 && k < 0.42 ? 'half' : 'closed';
      if (k > 0.45 && k < 0.78) {
        p.mouth = 'o';
        p.mouthScale = 0.35 + 0.15 * Math.abs(Math.sin(s * 13));
      } else {
        p.mouth = 'small';
      }
      p.blush = Math.max(p.blush, 0.7);
    },
  },

  wobble: {
    duration: 0.95,
    events: [[0, 'touch-wobble']],
    apply: (k, s, p) => {
      // the seed rocks like an egg; a flick rolls it a little that way
      const roll = TOUCH_STYLE.turns >= 2 ? 1 : 0;
      const dir = TOUCH_STYLE.dir;
      const e = Math.exp(-4.2 * s);
      p.tiltZ -= dir * (0.12 + 0.12 * roll) * Math.sin(TAU * 2.1 * s) * e;
      p.yaw += dir * 0.5 * roll * Math.sin(Math.PI * k);
      p.sy *= 1 - 0.04 * Math.sin(TAU * 2.1 * s) * e;
      p.eyes = 'happy';
      p.mouth = k < 0.6 ? 'open' : 'smile';
      p.mouthScale = 0.7;
    },
  },

  nod: {
    duration: 0.9,
    events: [[0.05, 'touch-gentle']],
    apply: (k, _s, p) => {
      const n = Math.sin(Math.PI * seg(k, 0.05, 0.7));
      p.tiltX += 0.12 * n;
      p.eyes = n > 0.35 ? 'happy' : 'open';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, n);
    },
  },

  'slow-blink': {
    duration: 1.0,
    events: [[0.05, 'touch-gentle']],
    apply: (k, _s, p) => {
      const c = seg(k, 0.2, 0.62);
      p.eyes = c > 0 && c < 1 ? 'closed' : 'open';
      p.sy *= 1 + 0.015 * Math.sin(Math.PI * k);
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, Math.sin(Math.PI * k));
    },
  },

  lean: {
    duration: 1.2,
    events: [[0.05, 'touch-gentle']],
    apply: (k, _s, p) => {
      const l = Math.sin(Math.PI * k);
      p.tiltZ -= TOUCH_STYLE.dir * 0.07 * l;
      p.eyes = l > 0.4 ? 'closed' : 'open';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, l);
    },
  },
};

export const TOUCH_ACTIONS: Readonly<Record<TouchClip, ActionDef>> = ACTIONS;

// ------------------------------------------------------------------ live hold + ease-over (PetRig hooks)

/** A finger on the companion, and the ease-over between reactions (one per rig; no allocation per frame). */
export interface TouchRig {
  /** Targets the bridge sets while a finger is down: lean toward it (x right, y up, −1..1), stretch, hug, amplitude. */
  tx: number;
  ty: number;
  ts: number;
  th: number;
  amp: number;
  /** Smoothed toward the targets. */
  x: number;
  y: number;
  s: number;
  h: number;
  /** Ease-over weight (1 → 0) after a reaction cut in on another, and the last frame's transforms. */
  carry: number;
  primed: boolean;
  last: Float64Array;
}

export function createTouchRig(): TouchRig {
  return { tx: 0, ty: 0, ts: 0, th: 0, amp: 1, x: 0, y: 0, s: 0, h: 0, carry: 0, primed: false, last: new Float64Array(13) };
}

/** Let go of the held pose at once (the reaction that follows starts exactly where it was). */
export function releaseHold(r: TouchRig): void {
  r.tx = r.ty = r.ts = r.th = 0;
  r.x = r.y = r.s = r.h = 0;
}

/** A number, or the resting value (NaN ≠ NaN). */
const sane = (v: number, rest: number) => (v === v && v !== Infinity && v !== -Infinity ? v : rest);

/**
 * PetRig.update, after the action clip: lean, stretch or hug toward a finger that holds it (smoothed). First a safety
 * net: a clip that ever produced a NaN would poison the rig's gaze and springs for good (the companion would vanish),
 * so any channel that isn't a number rests instead.
 */
export function touchHold(p: Pose, r: TouchRig, step: number, reduced: boolean): void {
  p.hop = sane(p.hop, 0);
  p.float = sane(p.float, 0);
  p.sx = sane(p.sx, 1);
  p.sy = sane(p.sy, 1);
  p.swell = sane(p.swell, 1);
  p.tiltX = sane(p.tiltX, 0);
  p.tiltZ = sane(p.tiltZ, 0);
  p.yaw = sane(p.yaw, 0);
  p.offsetX = sane(p.offsetX, 0);
  p.armL = sane(p.armL, 0);
  p.armR = sane(p.armR, 0);
  p.armFwd = sane(p.armFwd, 0);
  p.perk = sane(p.perk, 0);
  p.lookX = sane(p.lookX, 0);
  p.lookY = sane(p.lookY, 0);
  p.glow = sane(p.glow, 0);
  p.blush = sane(p.blush, 0);
  p.mouthScale = sane(p.mouthScale, 1);
  p.cheeks = sane(p.cheeks, 0); // care's puffed cheeks (feed)
  const k = Math.min(1, step * 12);
  r.x += (r.tx - r.x) * k;
  r.y += (r.ty - r.y) * k;
  r.s += (r.ts - r.s) * k;
  r.h += (r.th - r.h) * k;
  if (Math.abs(r.x) + Math.abs(r.y) + r.s + r.h < 1e-3) return;
  const a = r.amp * (reduced ? 0.3 : 1);
  pullPose(p, r.x, r.y, r.s, a);
  hugPose(p, r.x, r.y, r.h, a);
}

/** Seconds a reaction that cuts in on another takes to ease over from where the body was. */
export const CARRY_S = 0.2;

/**
 * PetRig.update, after the transforms are set: while `carry` > 0 (a reaction just cut in on another) blend from the
 * last frame's transforms, so nothing pops; then remember this frame's. Yaw takes the short way round.
 */
export function touchCarry(
  r: TouchRig,
  step: number,
  hop: THREE.Object3D,
  squash: THREE.Object3D,
  body: THREE.Object3D,
  yaw: THREE.Object3D,
  armL: THREE.Object3D | null,
  armR: THREE.Object3D | null,
): void {
  const L = r.last;
  if (r.carry > 0 && r.primed) {
    const c = r.carry;
    const w = c * c * (3 - 2 * c);
    hop.position.x += (L[0]! - hop.position.x) * w;
    hop.position.y += (L[1]! - hop.position.y) * w;
    squash.scale.x += (L[2]! - squash.scale.x) * w;
    squash.scale.y += (L[3]! - squash.scale.y) * w;
    squash.scale.z += (L[4]! - squash.scale.z) * w;
    body.rotation.x += (L[5]! - body.rotation.x) * w;
    body.rotation.z += (L[6]! - body.rotation.z) * w;
    let d = L[7]! - yaw.rotation.y;
    d -= Math.round(d / TAU) * TAU;
    yaw.rotation.y += d * w;
    if (armL && armR) {
      armL.rotation.x += (L[8]! - armL.rotation.x) * w;
      armL.rotation.z += (L[9]! - armL.rotation.z) * w;
      armR.rotation.x += (L[10]! - armR.rotation.x) * w;
      armR.rotation.z += (L[11]! - armR.rotation.z) * w;
    }
    r.carry = Math.max(0, c - step / CARRY_S);
  }
  L[0] = hop.position.x;
  L[1] = hop.position.y;
  L[2] = squash.scale.x;
  L[3] = squash.scale.y;
  L[4] = squash.scale.z;
  L[5] = body.rotation.x;
  L[6] = body.rotation.z;
  L[7] = yaw.rotation.y;
  if (armL && armR) {
    L[8] = armL.rotation.x;
    L[9] = armL.rotation.z;
    L[10] = armR.rotation.x;
    L[11] = armR.rotation.z;
  }
  r.primed = true;
}
