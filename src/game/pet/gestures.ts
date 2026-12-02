/**
 * Gestures on the companion (touch scope). Pure: pointer samples in (x, y in CSS px, t in ms), one gesture out.
 *
 * A session starts only on the companion (the 3D hit target, or the 2D portrait on the no-WebGL sky): a finger that
 * lands anywhere else (the Today sheet, a scroll, the sky) never reaches `down`, and `move`/`up` without a `down`
 * do nothing. Every distance scales with the screen's shorter side, so a flick is the same flick on a phone and on a
 * desktop. What it recognizes, in the order it checks:
 *
 * - **tap**: the finger stays put (within `slop`) and lets go before a long press. **double tap**: a second tap within
 *   300 ms and close to the first (the first tap already patted; the second upgrades it to a boop).
 * - **long press**: still for 600 ms (the companion leans into a hug while it is held; `holding()` says when).
 * - **circle**: the path turns at least 300° around its own middle (a loop drawn around the companion).
 * - **rub**: at least 3 back-and-forth reversals, mostly over the body.
 * - **flick** left / right and **swipe** up / down: straight, quick and long enough; a flick's speed is kept (a faster
 *   flick spins more).
 * - **slow stroke**: a slow, sideways pass across the head.
 * - **pull and release**: dragged away from the body and let go out there.
 *
 * Sample times are the input events' own time stamps (`event.timeStamp`), so a busy frame never makes a quick flick
 * look slow. The tracker keeps its samples in fixed typed arrays (no allocation per pointer move); a very long drag
 * keeps every other sample. Unit tests: tests/unit/touch-gestures.test.ts.
 */

export type GestureKind = 'tap' | 'double-tap' | 'long-press' | 'flick' | 'swipe-up' | 'swipe-down' | 'circle' | 'rub' | 'stroke' | 'pull';

export interface Gesture {
  kind: GestureKind;
  /** flick, stroke, pull: −1 toward the left, 1 toward the right. circle: 1 clockwise on screen, −1 counter-clockwise. */
  dir: -1 | 1;
  /** flick and swipe: speed in screen sides per second (the shorter side); otherwise 0. */
  speed: number;
  /** circle: degrees turned; rub: reversals; otherwise 0. */
  amount: number;
  /** Where the finger let go, from where it went down, in screen sides (x right, y down). */
  dx: number;
  dy: number;
  /** How long the finger was down (ms). */
  ms: number;
}

/** A circle on screen (CSS px). */
export interface ScreenCircle {
  x: number;
  y: number;
  r: number;
}

/** Where the companion is on screen when the finger goes down, and the screen's size (CSS px). */
export interface GestureFrame {
  width: number;
  height: number;
  /** The body (the whole hit target). */
  body: ScreenCircle;
  /** The head (strokes pass across it). */
  head: ScreenCircle;
}

/** Thresholds. Distances are fractions of the screen's shorter side unless noted. */
export const GESTURE = {
  /** A finger that moves less than this is still (× shorter side, kept between the two px bounds). */
  slop: 0.03,
  slopMinPx: 10,
  slopMaxPx: 18,
  /** Held still this long (ms): a long press. */
  longPressMs: 600,
  /** A second tap this soon after the first ends (ms), and this close to it, is a double tap. */
  doubleTapMs: 300,
  doubleTapDist: 0.08,
  /** Flicks and swipes: at least this far, straight (displacement ÷ path), with one axis this much stronger. */
  quickMin: 0.1,
  straight: 0.75,
  axis: 1.4,
  /** A flick: at most this long (ms), at least this fast (sides per second). */
  flickMaxMs: 450,
  flickSpeed: 0.6,
  /** A swipe: at most this long (ms), at least this fast (sides per second). */
  swipeMaxMs: 650,
  swipeSpeed: 0.6,
  /** A circle: turns at least this far (degrees) around its middle, at least this big, roughly round. */
  circleDeg: 300,
  circleMinR: 0.035,
  circleRoundness: 0.5,
  /** A rub: this many reversals, each at least this long, with this share of the path over the body (× its radius). */
  rubReversals: 3,
  rubStep: 0.02,
  rubOnBody: 0.7,
  rubBodyScale: 1.3,
  /** A slow stroke: a path at least this long (× the head's width), at least this long in time (ms), slower than this. */
  strokeMin: 0.7,
  strokeMinMs: 350,
  strokeMaxSpeed: 1.2,
  strokeOnHead: 0.6,
  /** A pull: let go at least this far from the start, outside the body. */
  pullMin: 0.12,
} as const;

/** The shorter side, and how far a still finger may wander (px). */
export function slopPx(width: number, height: number): number {
  const s = Math.min(width, height);
  return Math.min(GESTURE.slopMaxPx, Math.max(GESTURE.slopMinPx, s * GESTURE.slop));
}

/** How many flick turns a speed earns: 1 for a gentle flick … 4 for a very fast one (3 or more ends dizzy). */
export function spinTurns(speed: number): number {
  return Math.max(1, Math.min(4, Math.round(1 + (speed - 1) * 0.75)));
}

const CAP = 192;

/** One finger on the companion, from down to up. */
export class GestureTracker {
  private readonly xs = new Float64Array(CAP);
  private readonly ys = new Float64Array(CAP);
  private readonly ts = new Float64Array(CAP);
  private n = 0;
  private maxDev = 0;
  private latched = false;
  /** The pointer this session follows (−1 when none). */
  pointerId = -1;
  frame: GestureFrame = { width: 390, height: 664, body: { x: 0, y: 0, r: 1 }, head: { x: 0, y: 0, r: 1 } };
  /** The last tap's end (place and time), for double taps. */
  private tapX = 0;
  private tapY = 0;
  private tapT = -Infinity;

  get active(): boolean {
    return this.pointerId !== -1;
  }

  /** The finger now (the last sample). */
  get x(): number {
    return this.n ? this.xs[this.n - 1]! : 0;
  }

  get y(): number {
    return this.n ? this.ys[this.n - 1]! : 0;
  }

  /** Where it went down. */
  get x0(): number {
    return this.xs[0]!;
  }

  get y0(): number {
    return this.ys[0]!;
  }

  get t0(): number {
    return this.ts[0]!;
  }

  /** It moved past the slop at some point. */
  get moved(): boolean {
    return this.maxDev > slopPx(this.frame.width, this.frame.height);
  }

  /** Start on the companion. `frame` is copied field by field (the caller may reuse its object). */
  down(pointerId: number, x: number, y: number, t: number, frame: GestureFrame): void {
    this.pointerId = pointerId;
    const f = this.frame;
    f.width = frame.width;
    f.height = frame.height;
    f.body.x = frame.body.x;
    f.body.y = frame.body.y;
    f.body.r = frame.body.r;
    f.head.x = frame.head.x;
    f.head.y = frame.head.y;
    f.head.r = frame.head.r;
    this.n = 0;
    this.maxDev = 0;
    this.latched = false;
    this.push(x, y, t);
  }

  /** A move of this session's pointer (others are ignored). Returns false when nothing is being tracked. */
  move(pointerId: number, x: number, y: number, t: number): boolean {
    if (pointerId !== this.pointerId || this.pointerId === -1) return false;
    const last = this.n - 1;
    if (last >= 0 && this.xs[last] === x && this.ys[last] === y) return true;
    this.push(x, y, t);
    return true;
  }

  /**
   * Is it a long press yet? Still for `longPressMs` (`heldMs`: how long the finger has been down). Once it is, it stays
   * one until the finger lifts (a hug may sway with the finger), unless the finger leaves the body: then it is a pull.
   */
  holding(heldMs: number): boolean {
    if (this.pointerId === -1) return false;
    if (!this.latched && !this.moved && heldMs >= GESTURE.longPressMs) this.latched = true;
    if (this.latched) {
      const b = this.frame.body;
      if (Math.hypot(this.x - b.x, this.y - b.y) > b.r * GESTURE.rubBodyScale) this.latched = false;
    }
    return this.latched;
  }

  /** Let go: the gesture, or null when it was nothing it knows (or not its pointer). */
  up(pointerId: number, x: number, y: number, t: number): Gesture | null {
    if (pointerId !== this.pointerId || this.pointerId === -1) return null;
    this.move(pointerId, x, y, t);
    this.holding(t - this.t0);
    const g = recognize(this.xs, this.ys, this.ts, this.n, this.frame, this.latched, { x: this.tapX, y: this.tapY, t: this.tapT });
    this.pointerId = -1;
    if (g?.kind === 'tap') {
      this.tapX = this.xs[0]!;
      this.tapY = this.ys[0]!;
      this.tapT = t;
    } else {
      // a double tap (or anything else) starts the count again: three quick taps are a boop and a tap
      this.tapT = -Infinity;
    }
    return g;
  }

  /** The browser took the pointer (a pinch, a system gesture): nothing happened. */
  cancel(): void {
    this.pointerId = -1;
    this.latched = false;
  }

  private push(x: number, y: number, t: number): void {
    if (this.n === CAP) {
      // keep every other sample (the first and the latest stay)
      let j = 1;
      for (let i = 2; i < CAP; i += 2) {
        this.xs[j] = this.xs[i]!;
        this.ys[j] = this.ys[i]!;
        this.ts[j] = this.ts[i]!;
        j += 1;
      }
      this.n = j;
    }
    this.xs[this.n] = x;
    this.ys[this.n] = y;
    this.ts[this.n] = t;
    this.n += 1;
    const d = Math.hypot(x - this.xs[0]!, y - this.ys[0]!);
    if (d > this.maxDev) this.maxDev = d;
  }
}

const TAU = Math.PI * 2;

/**
 * Recognize one finger's path (`n` samples). `held`: it already became a long press while down. `lastTap`: where and
 * when the previous tap ended (t = −Infinity for none).
 */
export function recognize(
  xs: ArrayLike<number>,
  ys: ArrayLike<number>,
  ts: ArrayLike<number>,
  n: number,
  frame: GestureFrame,
  held = false,
  lastTap: { x: number; y: number; t: number } = { x: 0, y: 0, t: -Infinity },
): Gesture | null {
  if (n < 1) return null;
  const S = Math.max(1, Math.min(frame.width, frame.height));
  const slop = slopPx(frame.width, frame.height);
  const x0 = xs[0]!;
  const y0 = ys[0]!;
  const t0 = ts[0]!;
  const xn = xs[n - 1]!;
  const yn = ys[n - 1]!;
  const ms = Math.max(0, ts[n - 1]! - t0);
  const dx = xn - x0;
  const dy = yn - y0;
  const D = Math.hypot(dx, dy);
  const out = (kind: GestureKind, dir: -1 | 1 = 1, speed = 0, amount = 0): Gesture => ({ kind, dir, speed, amount, dx: dx / S, dy: dy / S, ms });

  // ---- still: a tap, a double tap or a long press
  let maxDev = 0;
  for (let i = 1; i < n; i += 1) maxDev = Math.max(maxDev, Math.hypot(xs[i]! - x0, ys[i]! - y0));
  if (held) return out('long-press', dx < 0 ? -1 : 1);
  if (maxDev <= slop) {
    if (ms >= GESTURE.longPressMs) return out('long-press');
    const sinceTap = t0 - lastTap.t;
    if (sinceTap >= 0 && sinceTap <= GESTURE.doubleTapMs && Math.hypot(x0 - lastTap.x, y0 - lastTap.y) <= GESTURE.doubleTapDist * S) return out('double-tap');
    return out('tap');
  }

  // ---- the path: its length, its middle, how far it turned around that middle, back-and-forth reversals
  let L = 0;
  let cx = 0;
  let cy = 0;
  let minX = x0;
  let maxX = x0;
  for (let i = 0; i < n; i += 1) {
    if (i > 0) L += Math.hypot(xs[i]! - xs[i - 1]!, ys[i]! - ys[i - 1]!);
    cx += xs[i]!;
    cy += ys[i]!;
    minX = Math.min(minX, xs[i]!);
    maxX = Math.max(maxX, xs[i]!);
  }
  cx /= n;
  cy /= n;
  let meanR = 0;
  for (let i = 0; i < n; i += 1) meanR += Math.hypot(xs[i]! - cx, ys[i]! - cy);
  meanR /= n;
  let spread = 0;
  for (let i = 0; i < n; i += 1) {
    const r = Math.hypot(xs[i]! - cx, ys[i]! - cy) - meanR;
    spread += r * r;
  }
  spread = Math.sqrt(spread / n);
  let turned = 0;
  let prevA = NaN;
  for (let i = 0; i < n; i += 1) {
    const rx = xs[i]! - cx;
    const ry = ys[i]! - cy;
    if (Math.hypot(rx, ry) < meanR * 0.25) continue;
    const a = Math.atan2(ry, rx);
    if (!Number.isNaN(prevA)) {
      let d = a - prevA;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      turned += d;
    }
    prevA = a;
  }
  const deg = (turned * 180) / Math.PI;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i += 1) {
    vx += (xs[i]! - cx) ** 2;
    vy += (ys[i]! - cy) ** 2;
  }
  // a loop is roughly as wide as it is tall (a back-and-forth rub is a flat line and never turns into one)
  const round = Math.min(vx, vy) >= 0.15 * Math.max(vx, vy);
  if (round && Math.abs(deg) >= GESTURE.circleDeg && meanR >= GESTURE.circleMinR * S && spread <= meanR * GESTURE.circleRoundness) {
    // screen y points down, so a growing angle runs clockwise
    return out('circle', turned >= 0 ? 1 : -1, 0, Math.abs(deg));
  }

  // reversals along the path's main axis (its wider spread), each leg at least `rubStep` long
  const alongX = vx >= vy;
  const step = GESTURE.rubStep * S;
  let reversals = 0;
  let trend = 0;
  let ext = alongX ? x0 : y0;
  for (let i = 1; i < n; i += 1) {
    const v = alongX ? xs[i]! : ys[i]!;
    if (trend === 0) {
      if (v > ext + step) {
        trend = 1;
        ext = v;
      } else if (v < ext - step) {
        trend = -1;
        ext = v;
      }
    } else if (trend > 0) {
      if (v > ext) ext = v;
      else if (v < ext - step) {
        reversals += 1;
        trend = -1;
        ext = v;
      }
    } else if (v < ext) {
      ext = v;
    } else if (v > ext + step) {
      reversals += 1;
      trend = 1;
      ext = v;
    }
  }
  const b = frame.body;
  let onBody = 0;
  for (let i = 0; i < n; i += 1) if (Math.hypot(xs[i]! - b.x, ys[i]! - b.y) <= b.r * GESTURE.rubBodyScale) onBody += 1;
  if (reversals >= GESTURE.rubReversals && onBody / n >= GESTURE.rubOnBody) return out('rub', dx < 0 ? -1 : 1, 0, reversals);

  // ---- quick and straight: a flick or a swipe (a whole flick inside one frame counts as one frame long)
  const speed = D / S / (Math.max(ms, 8) / 1000);
  const straightness = L > 0 ? D / L : 0;
  if (straightness >= GESTURE.straight && D >= GESTURE.quickMin * S) {
    const horizontal = Math.abs(dx) >= GESTURE.axis * Math.abs(dy);
    const vertical = Math.abs(dy) >= GESTURE.axis * Math.abs(dx);
    if (horizontal && ms <= GESTURE.flickMaxMs && speed >= GESTURE.flickSpeed) return out('flick', dx < 0 ? -1 : 1, speed);
    if (vertical && ms <= GESTURE.swipeMaxMs && speed >= GESTURE.swipeSpeed) return out(dy < 0 ? 'swipe-up' : 'swipe-down', 1, speed);
  }

  // ---- dragged out and let go well past the body, still at its farthest: a pull (a stroke ends by the head)
  const endOut = Math.hypot(xn - b.x, yn - b.y);
  let farthest = 0;
  for (let i = 0; i < n; i += 1) farthest = Math.max(farthest, Math.hypot(xs[i]! - b.x, ys[i]! - b.y));
  if (D >= GESTURE.pullMin * S && endOut > b.r * 1.25 && endOut >= farthest * 0.85) return out('pull', dx < 0 ? -1 : 1);

  // ---- slow, sideways, across the head: a stroke
  const h = frame.head;
  let onHead = 0;
  for (let i = 0; i < n; i += 1) if (Math.abs(ys[i]! - h.y) <= h.r * 1.2 && Math.abs(xs[i]! - h.x) <= h.r * 2.2) onHead += 1;
  const sideways = Math.abs(dx) >= GESTURE.axis * Math.abs(dy);
  const across = minX <= h.x + h.r * 0.35 && maxX >= h.x - h.r * 0.35;
  if (
    sideways &&
    across &&
    reversals <= 1 &&
    L >= GESTURE.strokeMin * 2 * h.r &&
    ms >= GESTURE.strokeMinMs &&
    speed <= GESTURE.strokeMaxSpeed &&
    onHead / n >= GESTURE.strokeOnHead
  ) {
    return out('stroke', dx < 0 ? -1 : 1);
  }

  // ---- dragged away and let go out there: a pull
  if (D >= GESTURE.pullMin * S && Math.hypot(xn - b.x, yn - b.y) > b.r) return out('pull', dx < 0 ? -1 : 1);

  return null;
}

/** Tests and tools: recognize a list of points. */
export function recognizePoints(
  points: readonly (readonly [number, number, number])[],
  frame: GestureFrame,
  held = false,
  lastTap?: { x: number; y: number; t: number },
): Gesture | null {
  return recognize(
    points.map((p) => p[0]),
    points.map((p) => p[1]),
    points.map((p) => p[2]),
    points.length,
    frame,
    held,
    lastTap,
  );
}
