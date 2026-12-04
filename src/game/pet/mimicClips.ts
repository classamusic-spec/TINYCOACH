/**
 * "Do it together" (batch b7): Mallow's small version of your task, eight clips in PetRig's pose vocabulary (the same
 * squash, tilt, arm and face channels as every other clip), so each form does them in its own shape. PetRig plays them
 * with `playMimic(name, seconds)` like a stroll's held activity (only on the idle base); the world's Mimic
 * (world/mimicProps.ts) picks the clip, replays it with a calm pause in between, and puts the props in its hands or on
 * the grass beside it, following the timelines exported here.
 *
 * | Clip | What it does |
 * |---|---|
 * | sip | holds a cup (or a berry) in front, lifts it to its mouth twice, sips (or nibbles), a small swallow |
 * | stretch | reaches up on its toes, bends left, bends right, two little hops |
 * | breathe | two slow breaths (glow: swelling and glowing; sway: side to side; hum: bobbing, four notes) |
 * | rest | sits, lies down on its side in the grass, breathes slowly, gets back up |
 * | sweep | sweeps in front of it with a twig broom, five strokes, turning a little with each |
 * | tidy | bends to the pebbles three times (a pebble on the stack each time); moves three leaf-letters from one pile to the other; pats the snail |
 * | scribe | leans over a leaf: reads it (eyes along the lines, a page turn), or writes or paints in bursts, looking up between |
 * | wash | hands up over its leaves, rubbing in the dew, a little shake |
 * | still | reduced motion: no motion at all, only the face (a calm pose, happy eyes now and then) |
 *
 * `MIMIC_STYLE` is set right before each play: `amp` (1, or half with low stimulation: body motion halves, the arms'
 * reach only to three quarters so a cup still reaches the mouth), `pace` (a low-energy day slows the periodic motion;
 * the clip's own length is stretched by the same amount) and `variant`. Never busy: one slow thing at a time.
 */
import type { ActionDef, Pose } from './PetRig';
import type { MimicClip, MimicVariant } from '@/game/rules/together';

export type MimicAction = `mimic-${MimicClip}` | 'mimic-still';

/** Set right before each play (world/mimicProps.ts); `flip`: this play goes the other way (the leaf-letters go back). */
export const MIMIC_STYLE: { amp: number; pace: number; variant: MimicVariant; flip: boolean } = { amp: 1, pace: 1, variant: 'cup', flip: false };

export const isMimicClip = (name: string | null | undefined): name is MimicAction => !!name && name.startsWith('mimic-');

const TAU = Math.PI * 2;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (k: number, a: number, b: number) => clamp01((k - a) / (b - a));
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
/** In over the first `a` seconds and out over the last `a` (s = seconds in, d = the play's length). */
const held = (s: number, d: number, a: number) => easeInOut(clamp01(s / a)) * (1 - easeInOut(clamp01((s - (d - a)) / a)));
/** The arms' share of `amp`: their reach stays useful (a cup still gets to the mouth) when the motion halves. */
const reach = (amp: number) => 0.5 + 0.5 * amp;
/** Rise up and fall back over [a, b] (0 → 1 → 0). */
const bump = (k: number, a: number, b: number) => Math.sin(Math.PI * seg(k, a, b));

/** One hop (PetRig's shape): crouch → air → land squash, scaled by `amp`; returns how far into the air (0..1). */
function hop(p: Pose, hk: number, height: number, amp: number): number {
  if (hk <= 0 || hk >= 1 || amp <= 0) return 0;
  if (hk < 0.2) {
    p.sy *= 1 - 0.12 * amp * Math.sin((hk / 0.2) * (Math.PI / 2));
    return 0;
  }
  if (hk < 0.8) {
    const f = (hk - 0.2) / 0.6;
    p.hop += height * 4 * f * (1 - f);
    p.sy *= 1 + 0.09 * amp * (1 - 2 * f);
    return Math.sin(f * Math.PI);
  }
  p.sy *= 1 - 0.12 * amp * Math.sin(((hk - 0.8) / 0.2) * Math.PI);
  return 0;
}

/* ------------------------------------------------------------------ timelines the props follow (k = 0..1 through a play) */

/** sip: the cup (or berry) held in front of the chest. */
export const sipHold = (k: number) => easeInOut(seg(k, 0, 0.12)) * (1 - easeInOut(seg(k, 0.93, 1)));
/** sip: how far it is lifted toward the mouth (two lifts, the second smaller). */
export const sipLift = (k: number) =>
  Math.max(easeInOut(seg(k, 0.14, 0.3)) * (1 - easeInOut(seg(k, 0.5, 0.64))), 0.8 * easeInOut(seg(k, 0.74, 0.82)) * (1 - easeInOut(seg(k, 0.86, 0.93))));
/** sip: the sip itself (the cup tipped, the berry bitten). */
export const sipTip = (k: number) =>
  Math.max(easeInOut(seg(k, 0.3, 0.36)) * (1 - easeInOut(seg(k, 0.44, 0.5))), 0.8 * easeInOut(seg(k, 0.82, 0.84)) * (1 - easeInOut(seg(k, 0.85, 0.87))));
/** sweep: the stroke, −1 (left) … 1 (right), five strokes, easing in and out. */
export const sweepSwing = (k: number) => Math.sin(TAU * 2.5 * seg(k, 0.1, 0.9)) * easeInOut(seg(k, 0.05, 0.14)) * (1 - easeInOut(seg(k, 0.86, 0.95)));
/** tidy: the three bends (pebbles and the snail), centred on these moments. */
export const TIDY_AT = [0.22, 0.48, 0.74] as const;
const TIDY_HALF = 0.1;
export const tidyBend = (k: number) => Math.max(bump(k, TIDY_AT[0] - TIDY_HALF, TIDY_AT[0] + TIDY_HALF), bump(k, TIDY_AT[1] - TIDY_HALF, TIDY_AT[1] + TIDY_HALF), bump(k, TIDY_AT[2] - TIDY_HALF, TIDY_AT[2] + TIDY_HALF));
/** tidy (the snail): how far through the bend under way (0..1), or −1 between bends. */
export function tidyIn(k: number): number {
  for (const c of TIDY_AT) if (k >= c - TIDY_HALF && k < c + TIDY_HALF) return seg(k, c - TIDY_HALF, c + TIDY_HALF);
  return -1;
}
/** tidy (pebbles): how many pebbles are on the stack (the bottom one stays; the others are put back on, one at a time). */
export const pebblesShown = (k: number) => 1 + (k >= TIDY_AT[0] ? 1 : 0) + (k >= TIDY_AT[1] ? 1 : 0);
/** tidy (letters): the three moves, each a pick at the left pile and a place at the right one. */
export const LETTER_MOVES = [[0.06, 0.34], [0.36, 0.64], [0.66, 0.94]] as const;
/** tidy (letters): which move is under way (`i`, −1: none) and how far through it (`m`, 0..1); one reused object. */
const moveOut = { i: -1, m: 0 };
export function letterMove(k: number): { readonly i: number; readonly m: number } {
  moveOut.i = -1;
  moveOut.m = 0;
  for (let i = 0; i < LETTER_MOVES.length; i += 1) {
    const [a, b] = LETTER_MOVES[i]!;
    if (k >= a && k < b) {
      moveOut.i = i;
      moveOut.m = (k - a) / (b - a);
    }
  }
  return moveOut;
}
/** tidy (letters): letters on the right pile (the left pile has the rest of three); one lands at 72 % of each move. */
export function lettersMoved(k: number): number {
  let n = 0;
  for (const [a, b] of LETTER_MOVES) if (k >= a + (b - a) * 0.72) n += 1;
  return n;
}
/** tidy (letters): the moving letter is in the hands from the pick until it lands (`m` through a move). */
export const letterHeld = (m: number) => m >= 0.3 && m < 0.72;
/** tidy (letters): where the moving letter is between the left pile (0) and the right one (1). */
export const letterT = (m: number) => easeInOut(seg(m, 0.34, 0.66));
/** scribe: writing (or painting) in three bursts, looking up between them. */
export const writeBurst = (k: number) =>
  Math.max(
    easeInOut(seg(k, 0.08, 0.13)) * (1 - easeInOut(seg(k, 0.29, 0.34))),
    easeInOut(seg(k, 0.4, 0.45)) * (1 - easeInOut(seg(k, 0.59, 0.64))),
    easeInOut(seg(k, 0.7, 0.75)) * (1 - easeInOut(seg(k, 0.87, 0.92))),
  );
/** scribe: marks on the page (or dabs of paint) so far, 0…`n`, growing through the bursts. */
export function marksShown(k: number, n: number): number {
  const done = seg(k, 0.1, 0.32) * 0.34 + seg(k, 0.42, 0.62) * 0.33 + seg(k, 0.72, 0.9) * 0.33;
  return Math.min(n, Math.floor(done * n + 0.0001));
}
/** scribe (read): the page turn. */
export const pageTurn = (k: number) => bump(k, 0.47, 0.57);

/* ------------------------------------------------------------------ the clips */

export const MIMIC_ACTIONS: Record<MimicAction, ActionDef> = {
  'mimic-sip': {
    duration: 7,
    apply: (k, s, p) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      const berry = MIMIC_STYLE.variant === 'berry';
      const hold = sipHold(k);
      const lift = sipLift(k);
      const tip = sipTip(k);
      // the hands meet in front of the chest with it, then lift it to the mouth
      p.armFwd += (0.95 * hold + 0.7 * lift) * R;
      p.armL += (-0.34 * hold + 0.18 * lift) * R;
      p.armR += (-0.34 * hold + 0.18 * lift) * R;
      // a sip tips the head back a little; a nibble leans in
      if (berry) p.tiltX += 0.07 * lift * A;
      else p.tiltX -= (0.03 * lift + 0.08 * tip) * A;
      p.lookY += -0.38 * hold * (1 - lift) + 0.08 * lift;
      // content between sips: a small sway
      p.tiltZ += 0.035 * Math.sin(s * 1.6 * MIMIC_STYLE.pace) * hold * (1 - lift) * A;
      // a small swallow after each
      p.sy *= 1 - 0.03 * (bump(k, 0.5, 0.57) + bump(k, 0.87, 0.92)) * A;
      if (tip > 0.25) {
        p.eyes = 'closed';
        p.mouth = berry ? 'small' : 'o';
        p.mouthScale = 0.36;
        if (berry) p.cheeks = 0.55 * tip;
      } else if (k > 0.5 && k < 0.74) {
        p.eyes = 'happy';
        p.mouth = 'smile';
      } else {
        p.mouth = 'smile';
      }
      p.blush = Math.max(p.blush, 0.55 + 0.45 * hold);
    },
  },

  'mimic-stretch': {
    duration: 6.4,
    apply: (k, s, p) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      // arms up, up on its toes
      const up = easeInOut(seg(k, 0.04, 0.22)) * (1 - easeInOut(seg(k, 0.62, 0.72)));
      p.armL += 1.75 * up * R;
      p.armR += 1.75 * up * R;
      p.sy *= 1 + 0.09 * bump(k, 0.04, 0.32) * A + 0.03 * up * A;
      p.perk += 0.5 * up * A;
      p.tiltX -= 0.05 * up * A;
      // bend left, then right
      const side = easeInOut(seg(k, 0.27, 0.36)) * (1 - easeInOut(seg(k, 0.4, 0.48))) - easeInOut(seg(k, 0.46, 0.55)) * (1 - easeInOut(seg(k, 0.59, 0.67)));
      p.tiltZ += 0.2 * side * A;
      p.offsetX -= 0.025 * side * A;
      // two little hops
      const air = Math.max(hop(p, seg(k, 0.73, 0.85), 0.07 * A, A), hop(p, seg(k, 0.86, 0.98), 0.055 * A, A));
      p.armL += 0.55 * air * A;
      p.armR += 0.55 * air * A;
      if (up > 0.4) {
        p.eyes = 'closed';
        p.mouth = 'o';
        p.mouthScale = 0.5 + 0.2 * up;
      } else {
        p.eyes = k > 0.7 ? 'happy' : 'open';
        p.mouth = 'smile';
      }
      if (k > 0.7) p.blush = Math.max(p.blush, 1);
      void s;
    },
  },

  'mimic-breathe': {
    duration: 9,
    events: [
      [0.25, 'mimic-breath'],
      [0.75, 'mimic-breath'],
      [0.1, 'mimic-note'],
      [0.35, 'mimic-note'],
      [0.6, 'mimic-note'],
      [0.85, 'mimic-note'],
    ],
    apply: (k, s, p, d) => {
      const A = MIMIC_STYLE.amp;
      const env = held(s, d, 0.9);
      // two slow breaths: in, out, in, out
      const b = (0.5 - 0.5 * Math.cos(TAU * 2 * k)) * env;
      const sway = Math.sin((TAU * s * MIMIC_STYLE.pace) / 4.5) * env;
      if (MIMIC_STYLE.variant === 'sway') {
        p.tiltZ += 0.08 * sway * A;
        p.offsetX += 0.012 * sway * A;
        p.swell *= 1 + 0.02 * b * A;
        p.armL += 0.16 * (0.5 + 0.5 * sway) * A;
        p.armR += 0.16 * (0.5 - 0.5 * sway) * A;
        p.eyes = env > 0.3 ? 'closed' : 'happy';
        p.mouth = 'smile';
        p.blush = Math.max(p.blush, 0.85);
      } else if (MIMIC_STYLE.variant === 'hum') {
        const note = Math.max(0, Math.sin(TAU * 4 * k)) * env;
        p.tiltZ += 0.06 * sway * A;
        p.sy *= 1 + 0.02 * Math.sin((TAU * s * MIMIC_STYLE.pace) / 1.5) * env * A;
        p.perk += 0.2 * note * A;
        p.eyes = 'happy';
        p.mouth = note > 0.3 ? 'o' : 'smile';
        p.mouthScale = 0.3 + 0.12 * note;
        p.blush = Math.max(p.blush, 0.9);
      } else {
        // glow: swelling with each breath in, the arms lifting a little, a soft glow
        p.swell *= 1 + 0.04 * b * A;
        p.armL += 0.3 * b * A;
        p.armR += 0.3 * b * A;
        p.tiltX -= 0.05 * b * A;
        p.perk += 0.25 * b * A;
        p.glow += 0.22 * b * A;
        p.eyes = env > 0.3 ? 'closed' : 'happy';
        p.mouth = b > 0.55 ? 'small' : 'smile';
        p.blush = Math.max(p.blush, 0.8);
      }
    },
  },

  'mimic-rest': {
    duration: 11,
    apply: (k, s, p) => {
      const A = MIMIC_STYLE.amp;
      // sits, then lies down on its side in the grass (its side kept on the grass, not under it), then gets up
      const lie = easeInOut(seg(k, 0.05, 0.2)) * (1 - easeInOut(seg(k, 0.85, 0.97)));
      const th = 0.9 * lie * A;
      p.sy *= 1 - 0.08 * bump(k, 0.02, 0.12) * A - 0.05 * lie * A;
      p.tiltZ += th;
      p.hop += 0.42 * (1 - Math.cos(th));
      p.offsetX += 0.2 * Math.sin(th);
      // slow breaths while it lies there
      p.swell *= 1 + 0.025 * Math.sin((TAU * s * MIMIC_STYLE.pace) / 4) * lie;
      p.armL -= 0.25 * lie * A;
      p.armR += 0.3 * lie * A;
      p.perk -= 0.3 * lie * A;
      p.eyes = lie > 0.45 ? 'closed' : 'happy';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, 0.6 + 0.35 * lie);
    },
  },

  'mimic-sweep': {
    duration: 7.2,
    events: [
      [0.2, 'mimic-dust'],
      [0.4, 'mimic-dust'],
      [0.6, 'mimic-dust'],
      [0.8, 'mimic-dust'],
    ],
    apply: (k, s, p, d) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      const env = held(s, d, 0.7);
      const sw = sweepSwing(k);
      // the broom hand forward and down, swinging with each stroke; a lean in, a little turn with it
      p.armFwd += (0.55 + 0.12 * Math.abs(sw)) * env * R;
      p.armR += (-0.1 + 0.25 * sw) * env * R;
      p.armL += 0.12 * env * A;
      p.tiltX += 0.12 * env * A;
      p.tiltZ += 0.05 * sw * A;
      p.yaw += 0.12 * sw * A;
      p.sy *= 1 + 0.02 * Math.abs(sw) * A;
      p.lookY -= 0.42 * env;
      p.lookX += (0.25 + 0.15 * sw) * env;
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, 0.8);
    },
  },

  'mimic-tidy': {
    duration: 7.6,
    events: [
      [0.02, 'mimic-unstack'],
      [TIDY_AT[0], 'mimic-place'],
      [TIDY_AT[1], 'mimic-place'],
      [TIDY_AT[2], 'mimic-place'],
    ],
    apply: (k, s, p) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      const v = MIMIC_STYLE.variant;
      let bend: number;
      let side: number;
      if (v === 'letters') {
        // three moves: bend to the left pile and pick one up, bend to the right pile and put it down
        const { i, m } = letterMove(k);
        const pick = i < 0 ? 0 : bump(m, 0.08, 0.42);
        const place = i < 0 ? 0 : bump(m, 0.56, 0.9);
        bend = Math.max(pick, place);
        side = (place > pick ? 1 : -1) * (MIMIC_STYLE.flip ? -1 : 1);
      } else {
        bend = tidyBend(k);
        side = 1;
      }
      p.tiltX += 0.24 * bend * A;
      p.tiltZ -= 0.1 * side * bend * A;
      p.yaw -= 0.18 * side * bend * A;
      p.armFwd += 0.95 * bend * R;
      if (side > 0) p.armR += -0.12 * bend * R;
      else p.armL += -0.12 * bend * R;
      p.lookY -= 0.5 * bend;
      p.lookX += 0.4 * side * bend;
      if (v === 'snail') {
        // three soft pats each time
        const m = tidyIn(k);
        const pat = m < 0 ? 0 : Math.max(0, Math.sin(TAU * 3 * m)) * bend;
        p.armFwd += 0.16 * pat * R;
        p.armR -= 0.1 * pat * R;
        p.eyes = bend > 0.4 ? 'happy' : 'open';
        p.blush = Math.max(p.blush, 0.6 + 0.4 * bend);
      } else {
        // pleased with each one: a happy blink and a small nod as it straightens
        const after = Math.max(bump(k, TIDY_AT[0] + 0.06, TIDY_AT[0] + 0.16), bump(k, TIDY_AT[1] + 0.06, TIDY_AT[1] + 0.16), bump(k, TIDY_AT[2] + 0.06, TIDY_AT[2] + 0.16));
        p.eyes = after > 0.4 ? 'happy' : 'open';
        p.tiltX += 0.04 * after * A;
        p.blush = Math.max(p.blush, 0.6 + 0.3 * after);
      }
      p.mouth = 'smile';
      void s;
    },
  },

  'mimic-scribe': {
    duration: 8,
    events: [
      [0.28, 'mimic-scribble'],
      [0.52, 'mimic-scribble'],
      [0.52, 'mimic-page'],
      [0.82, 'mimic-scribble'],
    ],
    apply: (k, s, p, d) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      const env = held(s, d, 0.8);
      const T = s * MIMIC_STYLE.pace;
      // leaning over the leaf on the grass in front of it
      p.tiltX += 0.2 * env * A;
      p.lookY -= 0.55 * env;
      if (MIMIC_STYLE.variant === 'read') {
        // both hands toward the leaf, eyes along the lines, a page turn half way
        p.armFwd += 0.6 * env * R;
        p.armL -= 0.2 * env * R;
        p.armR -= 0.2 * env * R;
        p.lookX += 0.3 * Math.sin((TAU * T) / 2.6) * env;
        const turn = pageTurn(k);
        p.armR += 0.45 * turn * R;
        p.tiltX += 0.05 * turn * A;
        p.eyes = turn > 0.3 ? 'happy' : 'open';
        p.mouth = 'small';
      } else {
        // writing (or painting, in broader strokes) in bursts, with the hand on the viewer's right; a look up between
        const burst = writeBurst(k);
        const wide = MIMIC_STYLE.variant === 'paint' ? 2.2 : 1;
        p.armFwd += (0.9 + 0.06 * wide * Math.sin(TAU * T * 2.4) * burst) * env * R;
        p.armR += (-0.18 + 0.07 * wide * Math.sin(TAU * T * 1.2) * burst) * env * R;
        p.armL += 0.06 * env * A;
        p.tiltZ -= 0.04 * env * A;
        p.lookX += 0.18 * env;
        const think = (1 - burst) * env;
        p.lookY += 0.38 * think;
        p.tiltX -= 0.06 * think * A;
        p.mouth = burst > 0.5 ? 'small' : 'smile';
        // a little letter is held up to look at, once it is written
        if (MIMIC_STYLE.variant === 'letter' && k > 0.9) p.eyes = 'happy';
      }
      p.blush = Math.max(p.blush, 0.75);
    },
  },

  'mimic-wash': {
    duration: 6.8,
    events: [
      [0.14, 'mimic-dew'],
      [0.3, 'mimic-dew'],
      [0.46, 'mimic-dew'],
      [0.75, 'mimic-shake'],
    ],
    apply: (k, s, p) => {
      const A = MIMIC_STYLE.amp;
      const R = reach(A);
      // hands up over its leaves, rubbing the dew in
      const up = easeInOut(seg(k, 0.04, 0.16)) * (1 - easeInOut(seg(k, 0.6, 0.7)));
      const rub = Math.sin(TAU * s * MIMIC_STYLE.pace * 1.6);
      p.armL += (1.4 + 0.25 * rub) * up * R;
      p.armR += (1.4 - 0.25 * rub) * up * R;
      p.armFwd += 0.25 * up * R;
      p.perk += (0.3 + 0.35 * rub) * up * A;
      p.tiltX -= 0.06 * up * A;
      // a little shake (smaller than the watering can's)
      const sh = bump(k, 0.72, 0.86);
      p.tiltZ += 0.1 * Math.sin(s * 24) * sh * A;
      p.perk += 0.4 * sh * A;
      p.eyes = up > 0.3 ? 'closed' : 'happy';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, 0.9);
    },
  },

  /** Reduced motion: no clip, only the face — a calm pose, happy eyes now and then. */
  'mimic-still': {
    duration: 8,
    apply: (k, _s, p) => {
      p.eyes = k > 0.4 && k < 0.7 ? 'happy' : 'open';
      p.mouth = 'smile';
      p.blush = Math.max(p.blush, 0.85);
    },
  },
};
