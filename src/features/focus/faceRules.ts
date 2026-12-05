/**
 * Time you can see (b9 time): the sun face's rules, pure (the drawing is TimeFace.tsx).
 *
 * A little island under a sky arc. The sun starts on the left horizon and travels the arc to the right horizon as the
 * time passes. The time left is the arc ahead of the sun, drawn as a band, so how much is left reads at a glance with
 * no numbers; halfway is a small mark at the top of the arc. In the last part (the quick timer's heads-up minute, or the
 * last fifth of a timer shorter than five minutes) the sky warms to gold: a gentle sign that nothing flashes or depends
 * on. At the end the sun rests on the right horizon under a gold sky. Paused, the sun stays where it is.
 *
 * The face is redrawn as the time passes and has no animation of its own; under reduced motion and Calm mode's low
 * stimulation the sun moves in plain steps (`STEPS` from horizon to horizon) and the sky warms in `WARM_STEPS`.
 *
 * How the time shows is the person's choice (stores/focusStore.ts `showTimeAs`): the picture and the minutes (the
 * default), the picture only, or the minutes only. Screen readers always get the minutes (`minutesLabel`).
 */
import type { ShowTimeAs } from '@/stores/focusStore';

/** The face's drawing box (viewBox units): the sky arc's centre sits on the horizon. */
export const FACE = { w: 240, h: 150, cx: 120, cy: 116, r: 98 } as const;
/** The small face ("Do it together"'s sheet): the same arc and sun, a tiny island, no words. */
export const MINI = { w: 64, h: 40, cx: 32, cy: 33, r: 25 } as const;

export type Arc = { readonly cx: number; readonly cy: number; readonly r: number };

/** The warm part lasts at most the quick timer's heads-up minute (quickTimer.ts `HEADS_UP_MS`)… */
export const WARM_MAX_MS = 60_000;
/** …and at most this share of the timer (a 2-minute timer warms for its last 24 seconds; from 5 minutes, its last one). */
export const WARM_SHARE = 0.2;
/** Under reduced motion and low stimulation the sun moves in this many plain steps from horizon to horizon… */
export const STEPS = 24;
/** …and the sky warms in this many. */
export const WARM_STEPS = 3;

const clamp01 = (v: number) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
const n = (v: number) => Number(v.toFixed(2));

/** The share of the time left: 1 at the start, 0 at the end. */
export function shareLeft(leftMs: number, plannedMs: number): number {
  return plannedMs > 0 ? clamp01(leftMs / plannedMs) : 0;
}

/**
 * The share left as drawn: exact, or in plain steps (`stepped`). A step is taken only once its time has passed, so the
 * sun never runs ahead of the time; the start and the end are always exact.
 */
export function drawnShare(left: number, stepped: boolean, steps = STEPS): number {
  const f = clamp01(left);
  if (!stepped || f <= 0 || f >= 1) return f;
  return 1 - Math.floor((1 - f) * steps + 1e-9) / steps;
}

/** The sun on the arc for a share left: on the left horizon at 1, at the top at 0.5, on the right horizon at 0. */
export function sunAt(left: number, arc: Arc = FACE): { x: number; y: number } {
  const a = Math.PI * clamp01(left);
  return { x: arc.cx + arc.r * Math.cos(a), y: arc.cy - arc.r * Math.sin(a) };
}

/** The band for the time left: the arc ahead of the sun, from the sun to the right horizon ('' once it is all gone). */
export function bandPath(left: number, arc: Arc = FACE): string {
  const f = clamp01(left);
  if (f <= 0) return '';
  const s = sunAt(f, arc);
  return `M ${n(s.x)} ${n(s.y)} A ${arc.r} ${arc.r} 0 0 1 ${n(arc.cx + arc.r)} ${n(arc.cy)}`;
}

/** The way the sun has come: from the left horizon to the sun ('' at the start). */
export function trailPath(left: number, arc: Arc = FACE): string {
  const f = clamp01(left);
  if (f >= 1) return '';
  const s = sunAt(f, arc);
  return `M ${n(arc.cx - arc.r)} ${n(arc.cy)} A ${arc.r} ${arc.r} 0 0 1 ${n(s.x)} ${n(s.y)}`;
}

/** The halfway mark: a short tick across the arc at its top. */
export function halfwayMark(arc: Arc = FACE, reach = 9): { x: number; y1: number; y2: number } {
  return { x: arc.cx, y1: arc.cy - arc.r - reach, y2: arc.cy - arc.r + reach };
}

/** How long the warm part of a timer lasts. */
export const warmMs = (plannedMs: number): number => Math.max(0, Math.min(WARM_MAX_MS, plannedMs * WARM_SHARE));

/** How warm the sky is: 0 until the last part, then up to 1 (gold) at the end; in plain steps when `stepped`. */
export function warmthAt(leftMs: number, plannedMs: number, stepped = false): number {
  const w = warmMs(plannedMs);
  if (w <= 0) return 0;
  const left = Math.max(0, leftMs);
  if (left >= w) return 0;
  const k = 1 - left / w;
  return stepped ? Math.ceil(k * WARM_STEPS - 1e-9) / WARM_STEPS : k;
}

export type FacePhase = 'running' | 'warm' | 'paused' | 'end';

/** What the face shows: running, the warm last part, paused (the sun stays), or the end. */
export function facePhase({ leftMs, plannedMs, paused = false, ended = false }: { leftMs: number; plannedMs: number; paused?: boolean; ended?: boolean }): FacePhase {
  if (ended || leftMs <= 0) return 'end';
  if (paused) return 'paused';
  return leftMs < warmMs(plannedMs) ? 'warm' : 'running';
}

/* ------------------------------------------------------------------ the minutes */

/** Whole minutes left, rounded up, as the timers say it (2:00 and 1:01 are "2", the last minute is "1"). */
export const wholeMinutes = (ms: number): number => Math.max(0, Math.ceil(ms / 60_000));
export const minutesWord = (m: number): string => `${m} minute${m === 1 ? '' : 's'}`;
/** What screen readers get, whatever the choice: "4 minutes left" (the timer's role and politeness never change). */
export const minutesLabel = (ms: number): string => `${minutesWord(wholeMinutes(ms))} left`;

/** Whether a choice shows the picture, and whether it shows the minutes. */
export const showsPicture = (as: ShowTimeAs): boolean => as !== 'minutes';
export const showsMinutes = (as: ShowTimeAs): boolean => as !== 'picture';

/** "Show time as": the choices, in order, in plain words (interface copy). */
export const SHOW_TIME_OPTIONS: readonly { value: ShowTimeAs; label: string; body: string }[] = [
  { value: 'both', label: 'Picture and minutes', body: 'The sun on its arc and the minutes left.' },
  { value: 'picture', label: 'Picture only', body: 'The sun on its arc. No numbers.' },
  { value: 'minutes', label: 'Minutes only', body: 'The minutes left. No picture.' },
];

/* ------------------------------------------------------------------ colours */

export interface FacePalette {
  /** day or dusk (dark mode) */
  name: 'day' | 'dusk';
  skyTop: string;
  skyBottom: string;
  /** halfway to gold: a sunset's lavender and peach (a straight mix of blue and gold goes grey) */
  midTop: string;
  midBottom: string;
  warmTop: string;
  warmBottom: string;
  band: string;
  /** the horizon line, between the clouds and the island */
  horizon: string;
  trail: string;
  trailOpacity: number;
  /** the sky's edge: drawn in high contrast only */
  outline: string | null;
  /** ink width for the shapes (thicker in high contrast) */
  ink: number;
  cloud: string;
  cloudShade: string;
  grass: string;
  grassShade: string;
  grassLight: string;
  rock: string;
  rockShade: string;
  tree: string;
  treeShade: string;
  trunk: string;
  wall: string;
  wallShade: string;
  roof: string;
  roofShade: string;
  door: string;
  window: string;
  pond: string;
}

const DAY: FacePalette = {
  name: 'day',
  skyTop: '#9fd3f5',
  skyBottom: '#e4f4fd',
  midTop: '#d9c6e6',
  midBottom: '#fde2d6',
  warmTop: '#ffc457',
  warmBottom: '#ffedc2',
  band: '#fffaf0',
  horizon: '#8fb8d6',
  trail: '#244b3a',
  trailOpacity: 0.45,
  outline: null,
  ink: 2,
  cloud: '#ffffff',
  cloudShade: '#e2ebf6',
  grass: '#9ad66c',
  grassShade: '#6fb552',
  grassLight: '#c4ea9a',
  rock: '#b07a4f',
  rockShade: '#8a5a36',
  tree: '#7cc15a',
  treeShade: '#5a9f3f',
  trunk: '#a8754a',
  wall: '#fbf2df',
  wallShade: '#e6d8bd',
  roof: '#7aa7e6',
  roofShade: '#5585c8',
  door: '#9a6a45',
  window: '#cfe8f7',
  pond: '#8fd3f4',
};

const DUSK: FacePalette = {
  ...DAY,
  name: 'dusk',
  skyTop: '#2d3672',
  skyBottom: '#8c6ba6',
  midTop: '#5b3f78',
  midBottom: '#c27a92',
  warmTop: '#7d4c6c',
  warmBottom: '#f0a35c',
  band: '#fff3d6',
  horizon: '#cbb6e0',
  trail: '#fff8ec',
  trailOpacity: 0.55,
  cloud: '#cbc3ea',
  cloudShade: '#a89ed2',
  grass: '#6caa5f',
  grassShade: '#4f8b4a',
  grassLight: '#90c87d',
  rock: '#8a654b',
  rockShade: '#684935',
  tree: '#5f9f53',
  treeShade: '#467f41',
  trunk: '#8a5f3e',
  wall: '#e6dac4',
  wallShade: '#c8b99f',
  roof: '#5d82c6',
  roofShade: '#4364a2',
  door: '#7a5236',
  window: '#ffd66b',
  pond: '#5b8fd0',
};

/** The face's colours: a day sky, or dusk in dark mode; high contrast draws the sky's edge and thicker ink. */
export function facePalette({ dark, hc }: { dark: boolean; hc: boolean }): FacePalette {
  const base = dark ? DUSK : DAY;
  return hc ? { ...base, outline: dark ? '#ffffff' : '#0b140f', ink: 2.6, trailOpacity: dark ? 0.85 : 0.75 } : base;
}

/** The sky's two colours (top, horizon) at a warmth: day (or dusk) → a sunset's lavender and peach → gold. */
export function skyAt(p: FacePalette, warmth: number): { top: string; bottom: string } {
  const w = clamp01(warmth);
  if (w <= 0.5) return { top: mix(p.skyTop, p.midTop, w * 2), bottom: mix(p.skyBottom, p.midBottom, w * 2) };
  return { top: mix(p.midTop, p.warmTop, (w - 0.5) * 2), bottom: mix(p.midBottom, p.warmBottom, (w - 0.5) * 2) };
}

/** A colour between two (#rrggbb), `t` of the way from `a` to `b`. */
export function mix(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (shift: number) => {
    const x = (pa >> shift) & 255;
    const y = (pb >> shift) & 255;
    return Math.round(x + (y - x) * k)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
