/**
 * Watch mode's rules (flavor pass, watch track), pure and unit tested: when it may start, what counts as a tap that
 * brings the interface back (a drag or a long press only shows the Done pill), how long the pill stays, when a long
 * absence ends Watch mode, and how rarely Mallow speaks. The copy is plain and literal: it says exactly what happens.
 */

/** What Watch mode needs to start: Home showing and settled, a hatched companion, no cinematic and no splash. */
export interface WatchContext {
  view: string;
  cinematic: boolean;
  splashUp: boolean;
  hatched: boolean;
}

export function canWatch(c: WatchContext): boolean {
  return c.view === 'home' && !c.cinematic && !c.splashUp && c.hatched;
}

/** A press that brings the interface back: short and still. A longer or moving press only shows the Done pill. */
export const TAP_MAX_MS = 600;
export const TAP_MAX_MOVE_PX = 12;

export interface PressPoint {
  x: number;
  y: number;
  /** Milliseconds (any clock, the same for both ends). */
  t: number;
}

export function isTap(down: PressPoint, up: PressPoint, maxMove = TAP_MAX_MOVE_PX): boolean {
  return up.t - down.t <= TAP_MAX_MS && Math.hypot(up.x - down.x, up.y - down.y) <= maxMove;
}

/** The Done pill shows on entering and on any touch, and fades this long after the last one (ms). */
export const PILL_MS = 4000;
/** A press held this long shows the pill (a tap never does: it leaves before the pill could flash). */
export const PRESS_SHOW_MS = 350;

/** Away this long (the phone set down, another app), Watch mode ends quietly when the page comes back into view. */
export const AWAY_MS = 10 * 60_000;

export function endsAfterAway(hiddenMs: number): boolean {
  return Number.isFinite(hiddenMs) && hiddenMs >= AWAY_MS;
}

/** Mallow's lines while watched: the first after FIRST_LINE_S, then one every LINE_GAP_S (Calm mode: further apart). */
export const FIRST_LINE_S: readonly [number, number] = [45, 80];
export const LINE_GAP_S: readonly [number, number] = [180, 300];
export const LINE_GAP_CALM_S: readonly [number, number] = [300, 420];

/** Milliseconds until the next line (the first one sooner). */
export function nextLineIn(rng: () => number, o: { first: boolean; lowStim: boolean }): number {
  const r = o.first ? FIRST_LINE_S : o.lowStim ? LINE_GAP_CALM_S : LINE_GAP_S;
  return Math.round((r[0] + (r[1] - r[0]) * rng()) * 1000);
}

/** How long a Watch line stays up (ms): long enough to read slowly. */
export const LINE_MS = 5200;

/** Dark out, for the lines (the island's own hour, 0–24). */
export function nightAt(hour: number): boolean {
  return hour < 6.5 || hour >= 19;
}

/** What screen readers hear on entering. */
export const WATCH_ANNOUNCEMENT = 'Watch mode. Tap anywhere or press Escape to come back.';
/** The line on the Done pill: touch screens, and a mouse. */
export const WATCH_HINT_TOUCH = 'Tap anywhere to come back.';
export const WATCH_HINT_POINTER = 'Click anywhere or press Esc to come back.';
