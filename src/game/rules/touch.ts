/**
 * Touch (pure rules): what a gesture on the companion does, and the trick book of ways to play it.
 *
 * - **Reactions.** A flick spins (left or right), a swipe up jumps, a swipe down squishes, a circle makes it dizzy,
 *   a rub giggles, a long press hugs, a double tap boops, a slow stroke across the head makes it content, a pull
 *   and release boings. Each is a one-shot clip in the vinyl-toy kit (`game/pet/touchClips.ts`, PetRig ACTIONS).
 * - **Who reacts how.** The seed only wobbles or rolls a little; asleep, it stirs, blinks sleepily and mumbles
 *   (only a plain tap wakes it, as before); reduced motion and Calm's low stimulation get a gentle nod, slow blink
 *   or small lean. In the Studio only a tap counts (drags orbit the camera).
 * - **Care, no new economy.** A gesture counts as the existing pat at most once per the pat's cooldown (`gesturePats`);
 *   the bond grows only through that pat. A plain tap keeps its own behaviour: it pats every time, as it always has.
 * - **The trick book** (`tc.tricks.v1`): nine ways to play, each remembered with the day it was first found. Nothing
 *   expires; every trick is equal; there is no order to find them in.
 *
 * Wiring: 3D `game/scene/touchBridge.ts`, 2D `app/skyTouch.ts`, shared side effects `game/services/touch.ts`.
 * Tests: tests/unit/touch-rules.test.ts, touch-gestures.test.ts.
 */
import { careAvailable } from './care';
import type { DateKey } from '@/utils/time';

/** The ten reactions a gesture plays (also the QA hook's `gesture=` names). */
export const TOUCH_REACTIONS = ['spin-left', 'spin-right', 'jump', 'squish', 'dizzy', 'giggle', 'hug', 'boop', 'content', 'boing'] as const;
export type TouchReaction = (typeof TOUCH_REACTIONS)[number];

/**
 * Every touch clip (PetRig ACTIONS keys, PetAction members): the reactions, the sleepy stir, the seed's wobble and
 * the three gentle ones (reduced motion, low stimulation).
 */
export const TOUCH_CLIPS = [...TOUCH_REACTIONS, 'sleepy', 'wobble', 'nod', 'slow-blink', 'lean'] as const;
export type TouchClip = (typeof TOUCH_CLIPS)[number];

export function isTouchClip(v: unknown): v is TouchClip {
  return typeof v === 'string' && (TOUCH_CLIPS as readonly string[]).includes(v);
}

export function isTouchReaction(v: unknown): v is TouchReaction {
  return typeof v === 'string' && (TOUCH_REACTIONS as readonly string[]).includes(v);
}

/** The nine ways to play (a flick either way is one trick: Spin). */
export const TRICK_IDS = ['spin', 'jump', 'squish', 'dizzy', 'giggle', 'hug', 'boop', 'content', 'boing'] as const;
export type TrickId = (typeof TRICK_IDS)[number];

export function isTrickId(v: unknown): v is TrickId {
  return typeof v === 'string' && (TRICK_IDS as readonly string[]).includes(v);
}

export interface TrickDef {
  id: TrickId;
  /** Its name in the book and the toast ("New way to play: Spin!"). */
  name: string;
  /** What the companion does, in plain words. */
  does: string;
  /** How to do it (literal; `{pet}` is the companion's name). Shown as the hint before it's found. */
  how: string;
  /** What "Try it" plays. */
  reaction: TouchReaction;
}

export const TRICKS: Record<TrickId, TrickDef> = {
  spin: { id: 'spin', name: 'Spin', does: 'Spins like a top. A faster flick spins more.', how: 'Drag quickly sideways across {pet}.', reaction: 'spin-right' },
  jump: { id: 'jump', name: 'Big jump', does: 'Jumps up high and lands happy.', how: 'Drag quickly upward from {pet}.', reaction: 'jump' },
  squish: { id: 'squish', name: 'Squish', does: 'Squishes flat like a pancake, then pops back.', how: 'Drag quickly downward on {pet}.', reaction: 'squish' },
  dizzy: { id: 'dizzy', name: 'Dizzy spiral', does: 'Wobbles in a spiral while little stars circle its head.', how: 'Draw a circle around {pet}.', reaction: 'dizzy' },
  giggle: { id: 'giggle', name: 'Giggles', does: 'Wiggles and giggles. It tickles!', how: 'Rub {pet} back and forth a few times.', reaction: 'giggle' },
  hug: { id: 'hug', name: 'Hug', does: 'Leans in for a hug while you hold, then sends hearts.', how: 'Press and hold on {pet} for a moment.', reaction: 'hug' },
  boop: { id: 'boop', name: 'Boop', does: 'A surprised blink and a little nose wiggle.', how: 'Tap {pet} twice, quickly.', reaction: 'boop' },
  content: { id: 'content', name: 'Head stroke', does: 'Closes its eyes, sways slowly and hums.', how: 'Stroke slowly across the top of {pet}’s head.', reaction: 'content' },
  boing: { id: 'boing', name: 'Boing', does: 'Stretches toward you, then boings back with a wobble.', how: 'Press on {pet}, drag away, then let go.', reaction: 'boing' },
};

/** "{pet}" → the companion's name. */
export function fillPet(text: string, pet: string): string {
  return text.replace(/\{pet\}/g, pet || 'Mallow');
}

/** The trick a reaction belongs to. */
export function trickOf(r: TouchReaction): TrickId {
  return r === 'spin-left' || r === 'spin-right' ? 'spin' : r;
}

/** The gentle version for reduced motion and Calm's low stimulation: a nod, a slow blink or a small lean. */
export function gentleClip(r: TouchReaction): TouchClip {
  if (r === 'giggle' || r === 'boop') return 'slow-blink';
  if (r === 'hug' || r === 'content') return 'lean';
  return 'nod';
}

/** Gesture kinds, as the recognizer names them (game/pet/gestures.ts). */
export type TouchGestureKind = 'tap' | 'double-tap' | 'long-press' | 'flick' | 'swipe-up' | 'swipe-down' | 'circle' | 'rub' | 'stroke' | 'pull';

/** The reaction a gesture asks for (a tap has none: it pats, wakes or breathes as before). */
export function reactionFor(kind: TouchGestureKind, dir: -1 | 1): TouchReaction | null {
  switch (kind) {
    case 'flick':
      return dir < 0 ? 'spin-left' : 'spin-right';
    case 'swipe-up':
      return 'jump';
    case 'swipe-down':
      return 'squish';
    case 'circle':
      return 'dizzy';
    case 'rub':
      return 'giggle';
    case 'long-press':
      return 'hug';
    case 'double-tap':
      return 'boop';
    case 'stroke':
      return 'content';
    case 'pull':
      return 'boing';
    default:
      return null;
  }
}

/** What is going on with the companion when a gesture lands. */
export interface TouchMoment {
  /** The form on screen (0 = the seed). */
  stage: number;
  /** Hatched for real (onboarding's seed and the replayed welcome are not). */
  hatched: boolean;
  asleep: boolean;
  view: string;
  /** Another form or look is being previewed (Garden, Studio, onboarding): reactions only, nothing counted. */
  preview: boolean;
  /** Reduced motion or Calm's low stimulation. */
  gentle: boolean;
}

export type TouchLineKey = 'spin' | 'dizzy' | 'jump' | 'squish' | 'giggle' | 'hug' | 'boop' | 'content' | 'boing' | 'sleepy';

export type TouchPlan =
  /** The tap, exactly as before: a pat (awake), a wake (asleep), a breath (the hatch step) or a wiggle (the seed). */
  | { kind: 'tap' }
  | {
      kind: 'react';
      clip: TouchClip;
      /** The reaction asked for (null for the seed's wobble and the sleepy stir). */
      reaction: TouchReaction | null;
      /** A trick found by doing this (null when nothing counts: the seed, asleep, a preview). */
      trick: TrickId | null;
      /** It may count as a pat (still only once per the pat's cooldown, `gesturePats`). */
      care: boolean;
      line: TouchLineKey | null;
    };

/** What a recognized gesture does. null: nothing (the Studio orbits on drags). */
export function planTouch(kind: TouchGestureKind, dir: -1 | 1, m: TouchMoment): TouchPlan | null {
  if (kind === 'tap') return { kind: 'tap' };
  const seed = !m.hatched || m.stage === 0;
  // a double tap is a boop only for a companion that is up and about; otherwise it is simply another tap
  if (kind === 'double-tap' && (seed || m.asleep || m.view === 'studio' || m.view === 'onboarding')) return { kind: 'tap' };
  if (m.view === 'studio' || m.view === 'hidden') return null;
  const reaction = reactionFor(kind, dir);
  if (!reaction) return null;
  if (seed) return { kind: 'react', clip: 'wobble', reaction: null, trick: null, care: false, line: null };
  if (m.asleep) return { kind: 'react', clip: 'sleepy', reaction: null, trick: null, care: false, line: 'sleepy' };
  const trick = trickOf(reaction);
  return {
    kind: 'react',
    clip: m.gentle ? gentleClip(reaction) : reaction,
    reaction,
    trick: m.preview ? null : trick,
    care: !m.preview,
    line: trick === 'spin' ? 'spin' : trick,
  };
}

/**
 * Does this gesture count as a pat? At most once per the pat's cooldown (care.ts), measured from the last pat that
 * counted (a tap's too), so a flurry of spins is always welcome but is care once.
 */
export function gesturePats(lastPatAt: number | undefined, now: number): boolean {
  return careAvailable(lastPatAt, 'pat', now);
}

/** About one gesture in three brings a line. */
export const LINE_CHANCE = 1 / 3;

// ------------------------------------------------------------------ the trick book

export interface FoundTrick {
  id: TrickId;
  /** The logical day it was first found. */
  day: DateKey;
  /** When (ms), for ordering. */
  at: number;
}

export interface TricksData {
  /** In the order they were found; each trick at most once (the first find wins). */
  found: FoundTrick[];
}

export function emptyTricks(): TricksData {
  return { found: [] };
}

export function hasTrick(data: TricksData, id: TrickId): boolean {
  return data.found.some((f) => f.id === id);
}

/** Found for the first time: added with its day. Already in the book: the same object back. */
export function discoverTrick(data: TricksData, id: TrickId, day: DateKey, at: number): TricksData {
  if (hasTrick(data, id)) return data;
  return { found: [...data.found, { id, day, at }] };
}

/** "6 of 9 found". */
export function trickCount(data: TricksData): { found: number; total: number } {
  return { found: new Set(data.found.map((f) => f.id)).size, total: TRICK_IDS.length };
}
