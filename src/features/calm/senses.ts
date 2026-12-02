/**
 * The sensory check-in (calm batch): after a mood check-in, an optional second question — "How is it around you
 * right now?" — and one or two short resets for the answer. Every word is literal: it says what to do and what the
 * app will do. The answer is kept with the mood entry as a plain fact, on this device (stores/moodStore.ts `sense`).
 */
import type { MoodSense } from '@/stores/moodStore';
import type { ResetId } from '@/stores/prefsStore';

export const SENSE_COPY = {
  question: 'How is it around you right now?',
  hint: 'Optional. Pick one, or skip.',
  skip: 'Skip',
  saved: 'Saved with today’s check-in.',
  right: 'Good. Nothing to change.',
  ideasTitle: 'Ideas that may help',
  doNow: 'Do it now',
  addToday: 'Add to today',
  added: 'Added to Today on Home.',
  todayKicker: 'From your check-in',
  remove: 'Remove',
} as const;

export const SENSES: readonly { id: MoodSense; label: string }[] = [
  { id: 'loud', label: 'Too loud' },
  { id: 'bright', label: 'Too bright' },
  { id: 'busy', label: 'Too busy' },
  { id: 'right', label: 'Just right' },
];

export interface ResetIdea {
  id: ResetId;
  /** The idea, as an instruction. */
  title: string;
  /** One more plain sentence: what to do, or what the app does. */
  body: string;
  /** How long the guided reset runs (2 minutes at most). */
  seconds: number;
  /** What the guide says while it runs. */
  guide: string;
  /** The guide shows the slow breathing circle (4 s in, 6 s out). */
  breathe: boolean;
}

export const RESETS: Readonly<Record<ResetId, ResetIdea>> = {
  ears: {
    id: 'ears',
    title: 'Put on headphones or cover your ears',
    body: 'Less sound for 1 minute, with slow breaths.',
    seconds: 60,
    guide: 'Cover your ears or put on headphones. Breathe with the circle.',
    breathe: true,
  },
  dim: {
    id: 'dim',
    title: 'Dim the screen',
    body: 'Turns on Low stimulation and the dark theme until you close the app.',
    seconds: 60,
    guide: 'The screen is darker now. Rest your eyes and breathe with the circle.',
    breathe: true,
  },
  quiet: {
    id: 'quiet',
    title: 'Find a quiet spot for 2 minutes',
    body: 'Go somewhere with less going on. The ring keeps time.',
    seconds: 120,
    guide: 'Go to a quieter place if you can. Stay there while the ring fills.',
    breathe: false,
  },
  water: {
    id: 'water',
    title: 'Cold water on your wrists',
    body: 'Run cold water over your wrists for 30 seconds.',
    seconds: 30,
    guide: 'Run cold water over the inside of your wrists. Stop when the ring is full.',
    breathe: false,
  },
  breathe: {
    id: 'breathe',
    title: 'Breathe with Mallow for 1 minute',
    body: 'Breathe in while the circle grows. Breathe out while it shrinks.',
    seconds: 60,
    guide: 'Breathe in while the circle grows. Breathe out while it shrinks.',
    breathe: true,
  },
};

/** One or two resets for an answer ("Just right" needs none). */
export const IDEAS_FOR: Readonly<Record<MoodSense, readonly ResetId[]>> = {
  loud: ['ears', 'breathe'],
  bright: ['dim', 'breathe'],
  busy: ['quiet', 'water'],
  right: [],
};

/** The idea's words with the companion's name (it's "Mallow" unless the person named it). */
export function ideaTitle(idea: ResetIdea, petName: string): string {
  return idea.title.replace('Mallow', petName || 'Mallow');
}

/** The breathing pattern: 4 s in, 6 s out (a slow, even pace). */
export const BREATH_IN_MS = 4000;
export const BREATH_OUT_MS = 6000;

/** Where in the breath `elapsedMs` falls: 'in' or 'out', and how far through that half (0..1). */
export function breathAt(elapsedMs: number): { phase: 'in' | 'out'; k: number } {
  const t = ((elapsedMs % (BREATH_IN_MS + BREATH_OUT_MS)) + BREATH_IN_MS + BREATH_OUT_MS) % (BREATH_IN_MS + BREATH_OUT_MS);
  return t < BREATH_IN_MS ? { phase: 'in', k: t / BREATH_IN_MS } : { phase: 'out', k: (t - BREATH_IN_MS) / BREATH_OUT_MS };
}
