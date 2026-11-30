/**
 * Gaits — how each form gets about the island. Pure (no three.js): the wander brain moves the companion's root
 * with these profiles and the rig poses the body from the same phase, so steps and travel stay in lockstep.
 *
 *   0 Seedling Pod  still   never moves
 *   1 Sprout        hop     springy hops: crouch, sail, squash on landing, a breath between hops
 *   2 Budling       waddle  little rocking steps with a tiny lift on each one
 *   3 Blossom       skip    a light skip on every step
 *   4 Starbloom     drift   floats low, bobbing, leaning into the drift
 *   5 Prism         glide   hovers a touch higher and glides, banking into turns
 *
 * Feet never slide: over each step (s = 0..1) a stepping form travels by `advance(kind, s)`, which is flat while a
 * foot is planted (crouch, contact, landing) and only rises while it is lifted. Turning on the spot uses the same
 * profile, so the body only rotates while it is off the ground. Floating forms move continuously.
 */
export type GaitKind = 'still' | 'hop' | 'waddle' | 'skip' | 'drift' | 'glide';

export interface Gait {
  kind: GaitKind;
  /** Cruising speed (world units per second). */
  speed: number;
  /** Steps (hops) per second; floating gaits use it for their bob. */
  cadence: number;
  /** Stepping: the largest turn (rad) one step on the spot makes. Floating: turn rate on the spot (rad/s). */
  turnStep: number;
  /** Turns sharper than this (rad) are made on the spot before setting off (and at a corner). */
  turnOnSpot: number;
  /** Turn rate while walking (rad/s): the heading eases toward the way it is going. */
  turnRate: number;
  /** Body clearance (world units, scaled form, ink included): props, visitors and the pond stay this far away. */
  body: number;
  /**
   * Crown span per height band (0.75–1.0, 1.0–1.25, 1.25–1.5, 1.5–1.75): leaves, ears, crystals, gems. Measured from
   * the rig in the browser (max over its idle motion) plus 0.06 for the gait's roll and the activities' lean.
   */
  crown: readonly number[];
}

const STILL: Gait = { kind: 'still', speed: 0, cadence: 0, turnStep: 0, turnOnSpot: 0, turnRate: 0, body: 0.4, crown: [0, 0, 0, 0] };

/** Per form (stage index). Speeds sit in the calm 0.3–0.45 range; strides follow (speed / cadence). */
export const GAITS: readonly Gait[] = [
  STILL,
  { kind: 'hop', speed: 0.38, cadence: 1.5, turnStep: 1.25, turnOnSpot: 0.6, turnRate: 2.4, body: 0.5, crown: [0.5, 0.55, 0, 0] },
  { kind: 'waddle', speed: 0.31, cadence: 2.5, turnStep: 0.62, turnOnSpot: 0.6, turnRate: 2.2, body: 0.5, crown: [0.59, 0.74, 0.73, 0.24] },
  { kind: 'skip', speed: 0.42, cadence: 2.2, turnStep: 0.75, turnOnSpot: 0.6, turnRate: 2.4, body: 0.49, crown: [0.68, 0.93, 1.05, 1.02] },
  { kind: 'drift', speed: 0.36, cadence: 0.8, turnStep: 1.5, turnOnSpot: 0.95, turnRate: 1.6, body: 0.5, crown: [0.78, 0.91, 0.83, 0.54] },
  { kind: 'glide', speed: 0.44, cadence: 0.6, turnStep: 1.7, turnOnSpot: 0.95, turnRate: 1.8, body: 0.51, crown: [0.72, 0.84, 0.84, 0.32] },
];

export function gaitFor(stage: number): Gait {
  return GAITS[Math.max(0, Math.min(GAITS.length - 1, Math.round(stage)))] ?? STILL;
}

export function isStepping(kind: GaitKind): boolean {
  return kind === 'hop' || kind === 'waddle' || kind === 'skip';
}

/** Hop cycle (Sprout): crouch → air → landing squash → a short rest before the next hop. */
export const HOP = { air0: 0.2, air1: 0.68, land1: 0.84 } as const;
/** Skip cycle (Blossom): a quick dip, a light airborne skip, a soft landing. */
export const SKIP = { air0: 0.16, air1: 0.78 } as const;

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * How far through its stride a step has carried the body at step phase s (0..1). Flat whenever a foot is on the
 * ground, so the feet never slide: linear in the air for hops and skips (ballistic), a smooth bell for the waddle's
 * lifted shuffle (zero speed at each contact, fastest mid-step).
 */
export function advance(kind: GaitKind, s: number): number {
  const t = clamp01(s);
  switch (kind) {
    case 'hop':
      return clamp01((t - HOP.air0) / (HOP.air1 - HOP.air0));
    case 'skip':
      return clamp01((t - SKIP.air0) / (SKIP.air1 - SKIP.air0));
    case 'waddle':
      return t - Math.sin(2 * Math.PI * t) / (2 * Math.PI);
    default:
      return t;
  }
}

/** Progress over a run of steps: whole steps done plus the current step's advance (monotonic in phi ≥ 0). */
export function stepProgress(kind: GaitKind, phi: number): number {
  const i = Math.floor(phi);
  return i + advance(kind, phi - i);
}

/** Is the body off the ground (or lifted for the waddle's shuffle) at step phase s? Used by tests and the rig. */
export function lifted(kind: GaitKind, s: number): boolean {
  const t = s - Math.floor(s);
  if (kind === 'hop') return t > HOP.air0 && t < HOP.air1;
  if (kind === 'skip') return t > SKIP.air0 && t < SKIP.air1;
  if (kind === 'waddle') return t > 0.08 && t < 0.92;
  return kind === 'drift' || kind === 'glide';
}

/** Number of whole steps for a distance (at least one), so a walk always ends on a planted foot. */
export function stepsFor(g: Gait, distance: number): number {
  const stride = g.speed / Math.max(1e-6, g.cadence);
  return Math.max(1, Math.round(distance / stride));
}
