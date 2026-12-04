/**
 * "Do it together" (batch b7, together track): Mallow as a body double. While a session runs (features/together), Mallow
 * does a small version of your task on the island: one mimic clip per kind of task, in PetRig's pose vocabulary
 * (game/pet/mimicClips.ts), with small procedural props in the care kit (game/world/mimicProps.ts). Pure: no stores,
 * no DOM, no three.js.
 *
 * Eight clips cover the sixteen categories; the variant says which prop (or which kind of breath) it uses:
 *
 * | Clip | Variant | Categories | What Mallow does |
 * |---|---|---|---|
 * | sip | cup, berry | hydration, nourish | sips from a dewdrop cup; nibbles a berry |
 * | stretch | stretch | movement | stretches up, bends side to side, two little hops |
 * | breathe | glow, sway, hum | mindfulness, sensory, other | slow glowing breaths; a slow sway; hums (a few notes) |
 * | rest | rest | rest | lies down on its side in the grass, breathing slowly |
 * | sweep | broom | household | sweeps the doorstep with a twig broom |
 * | tidy | pebbles, letters, snail | organization, admin, pets | stacks pebbles; sorts leaf-letters; pats the snail |
 * | scribe | read, write, letter, paint | learning, work, connection, creative | reads a leaf; writes on one; writes a little letter; paints with a petal |
 * | wash | wash | personal-care | washes its leaves with dew |
 *
 * The seed (stage 0, before hatching) has no arms or props: it only breathes. Reduced motion plays no clip (a calm pose
 * and the face: `still`), low stimulation halves the motion (`amp`), and a low-energy day slows the pace (`pace`).
 */
import type { HabitCategory } from '@/stores/habitStore';

export type MimicClip = 'sip' | 'stretch' | 'breathe' | 'rest' | 'sweep' | 'tidy' | 'scribe' | 'wash';
export type MimicVariant =
  | 'cup'
  | 'berry'
  | 'stretch'
  | 'glow'
  | 'sway'
  | 'hum'
  | 'rest'
  | 'broom'
  | 'pebbles'
  | 'letters'
  | 'snail'
  | 'read'
  | 'write'
  | 'letter'
  | 'paint'
  | 'wash';

export interface Mimic {
  clip: MimicClip;
  variant: MimicVariant;
}

export const MIMIC_CLIPS: readonly MimicClip[] = ['sip', 'stretch', 'breathe', 'rest', 'sweep', 'tidy', 'scribe', 'wash'];

/** Every category's clip and variant (an unknown category does what "other" does). */
export const MIMIC: Readonly<Record<HabitCategory, Mimic>> = {
  hydration: { clip: 'sip', variant: 'cup' },
  nourish: { clip: 'sip', variant: 'berry' },
  movement: { clip: 'stretch', variant: 'stretch' },
  mindfulness: { clip: 'breathe', variant: 'glow' },
  sensory: { clip: 'breathe', variant: 'sway' },
  rest: { clip: 'rest', variant: 'rest' },
  household: { clip: 'sweep', variant: 'broom' },
  organization: { clip: 'tidy', variant: 'pebbles' },
  admin: { clip: 'tidy', variant: 'letters' },
  'personal-care': { clip: 'wash', variant: 'wash' },
  learning: { clip: 'scribe', variant: 'read' },
  work: { clip: 'scribe', variant: 'write' },
  connection: { clip: 'scribe', variant: 'letter' },
  creative: { clip: 'scribe', variant: 'paint' },
  pets: { clip: 'tidy', variant: 'snail' },
  other: { clip: 'breathe', variant: 'hum' },
};

/** The clip and variant for a habit's category. */
export function mimicFor(category: string | null | undefined): Mimic {
  return MIMIC[category as HabitCategory] ?? MIMIC.other;
}

/** Each clip's length at the normal pace (seconds): long and slow, never busy. */
export const MIMIC_SECONDS: Readonly<Record<MimicClip, number>> = {
  sip: 7,
  stretch: 6.4,
  breathe: 9,
  rest: 11,
  sweep: 7.2,
  tidy: 7.6,
  scribe: 8,
  wash: 6.8,
};

/** The calm pause between two plays of a clip (seconds, at the normal pace): it just keeps you company. */
export const MIMIC_REST: readonly [number, number] = [1.6, 3.2];
/** A low-energy day's pace: every clip plays this much slower, and the pauses grow by the same amount. */
export const LOW_PACE = 0.7;
/** Low stimulation's share of the motion. */
export const LOW_STIM_AMP = 0.5;

/** What the 3D world needs to know (WorldCanvas builds it each frame from the stores). */
export interface MimicWantInput {
  /** The category of the habit being done together, or null when no session runs. */
  category: string | null;
  view: string;
  /** Watch mode: the companion potters on its own (and Watch's year-in triangle budget stays as it was). */
  watching: boolean;
  /** The first-run tour hasn't finished (it comes first). */
  tour: boolean;
  asleep: boolean;
  reduced: boolean;
  lowStim: boolean;
  /** Today's energy is low (stores/energyStore.ts `energyOn(today) === 'low'`). */
  lowEnergy: boolean;
  stage: number;
}

export interface MimicWant extends Mimic {
  /** Reduced motion: no clip and no props, only a calm pose and the face. */
  still: boolean;
  /** Motion amplitude: 1, or half with low stimulation. */
  amp: number;
  /** Tempo: 1, or LOW_PACE on a low-energy day. */
  pace: number;
}

/**
 * The mimic the world should play now, or null (no session, not on Home, Watch mode, the first-run tour, asleep). The
 * seed only breathes.
 */
export function mimicWant(i: MimicWantInput): MimicWant | null {
  if (!i.category || i.view !== 'home' || i.watching || i.tour || i.asleep) return null;
  const m: Mimic = i.stage <= 0 ? { clip: 'breathe', variant: 'glow' } : mimicFor(i.category);
  return { ...m, still: i.reduced, amp: i.lowStim ? LOW_STIM_AMP : 1, pace: i.lowEnergy ? LOW_PACE : 1 };
}

/** Seconds one play of a clip lasts at this pace. */
export const mimicSeconds = (clip: MimicClip, pace = 1) => MIMIC_SECONDS[clip] / Math.max(0.2, pace);

/** The pause before play `n` (seconds; it varies a little, in a fixed order, so it never feels like a loop). */
export function mimicRest(n: number, pace = 1): number {
  const [a, b] = MIMIC_REST;
  const f = [0.35, 0.8, 0.15, 0.6, 1, 0.45][Math.abs(Math.floor(n)) % 6]!;
  return (a + (b - a) * f) / Math.max(0.2, pace);
}
