/**
 * Touch: the gesture recognizer (game/pet/gestures.ts) with synthetic pointer samples — every gesture, its thresholds
 * scaled by the screen, and the edge cases (a tap stays a tap; nothing starts without a finger landing on the
 * companion; another finger is ignored; a pinch the browser takes is nothing).
 */
import { describe, expect, it } from 'vitest';
import { GESTURE, GestureTracker, recognizePoints, slopPx, spinTurns, type GestureFrame } from '@/game/pet/gestures';

type P = [number, number, number];

/** A phone (390 × 664) with the companion's body at (195, 200), r 64, and its head a little higher. */
const PHONE: GestureFrame = { width: 390, height: 664, body: { x: 195, y: 200, r: 64 }, head: { x: 195, y: 186, r: 40 } };
/** A desktop (1280 × 800): everything twice the size. */
const DESKTOP: GestureFrame = { width: 1280, height: 800, body: { x: 400, y: 420, r: 130 }, head: { x: 400, y: 392, r: 80 } };

/** A straight line from (x0, y0) to (x1, y1) in `ms`, sampled every 16 ms (a 60 Hz finger). */
function line(x0: number, y0: number, x1: number, y1: number, ms: number, t0 = 0): P[] {
  const n = Math.max(1, Math.round(ms / 16));
  return Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, t0 + (ms * i) / n] as P);
}

/** A loop around (cx, cy) of radius r, turning `deg` degrees (positive = clockwise on screen), in `ms`. */
function loop(cx: number, cy: number, r: number, deg: number, ms: number, start = -90): P[] {
  const n = Math.max(8, Math.round(ms / 16));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((start + (deg * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, (ms * i) / n] as P;
  });
}

const still = (x: number, y: number, ms: number, jitter = 0): P[] =>
  Array.from({ length: Math.round(ms / 16) + 1 }, (_, i) => [x + (i % 2 ? jitter : -jitter), y + (i % 3 ? jitter : 0), i * 16] as P);

const kind = (pts: P[], frame = PHONE) => recognizePoints(pts, frame)?.kind ?? null;

describe('taps and holds', () => {
  it('a quick, still touch is a tap; a tap that wobbles a few pixels stays a tap', () => {
    expect(kind(still(195, 200, 110))).toBe('tap');
    expect(kind(still(195, 200, 140, 5))).toBe('tap');
    // a slow press that lets go before the long press is still a tap
    expect(kind(still(195, 200, 450, 3))).toBe('tap');
  });

  it('the still zone scales with the screen, between 10 and 18 px', () => {
    expect(slopPx(390, 664)).toBeCloseTo(11.7);
    expect(slopPx(1280, 800)).toBe(18);
    expect(slopPx(240, 320)).toBe(10);
    // 15 px of wobble is a drag on a phone, still a tap on a desktop
    const wobble = (x: number, y: number) => [[x, y, 0], [x + 15, y, 50], [x, y, 100]] as P[];
    expect(kind(wobble(195, 200))).not.toBe('tap');
    expect(kind(wobble(400, 420), DESKTOP)).toBe('tap');
  });

  it('still for 600 ms is a long press (a hug)', () => {
    expect(kind(still(195, 200, GESTURE.longPressMs + 40, 2))).toBe('long-press');
  });

  it('a second tap soon after and close by is a double tap; late or far away it is another tap', () => {
    const t = new GestureTracker();
    const tap = (x: number, y: number, at: number) => {
      t.down(1, x, y, at, PHONE);
      return t.up(1, x, y, at + 90)?.kind;
    };
    expect(tap(195, 200, 0)).toBe('tap');
    expect(tap(198, 203, 290)).toBe('double-tap');
    // a third quick tap starts again (a boop and a tap, never two boops in a row)
    expect(tap(198, 203, 500)).toBe('tap');
    // too late
    expect(tap(195, 200, 500 + 90 + GESTURE.doubleTapMs + 40)).toBe('tap');
    // too far (more than 8% of the shorter side)
    expect(tap(195 + 60, 200, 1300)).toBe('tap');
  });

  it('holding(): a long press is known while the finger is still down, and a finger that leaves the body lets it go', () => {
    const t = new GestureTracker();
    t.down(1, 195, 200, 0, PHONE);
    expect(t.holding(300)).toBe(false);
    t.move(1, 197, 201, 300);
    expect(t.holding(GESTURE.longPressMs)).toBe(true);
    // a hug may sway with the finger…
    t.move(1, 230, 210, 900);
    expect(t.holding(900)).toBe(true);
    expect(t.up(1, 232, 210, 1000)?.kind).toBe('long-press');
    // …but dragged off the body it is a pull again
    t.down(2, 195, 200, 2000, PHONE);
    expect(t.holding(GESTURE.longPressMs + 10)).toBe(true);
    t.move(2, 195 + 140, 160, 2900);
    expect(t.holding(900)).toBe(false);
    expect(t.up(2, 195 + 150, 150, 3000)?.kind).toBe('pull');
  });
});

describe('flicks and swipes', () => {
  it('a quick sideways flick, left or right, with its speed; a faster flick spins more', () => {
    const right = recognizePoints(line(195, 200, 300, 204, 110), PHONE)!;
    expect(right.kind).toBe('flick');
    expect(right.dir).toBe(1);
    expect(right.speed).toBeGreaterThan(2);
    const left = recognizePoints(line(195, 200, 120, 197, 160), PHONE)!;
    expect(left).toMatchObject({ kind: 'flick', dir: -1 });
    const gentle = recognizePoints(line(195, 200, 260, 200, 220), PHONE)!;
    expect(gentle.kind).toBe('flick');
    expect(spinTurns(gentle.speed)).toBeLessThan(spinTurns(right.speed));
    expect([spinTurns(0.9), spinTurns(2), spinTurns(3.2), spinTurns(9)]).toEqual([1, 2, 3, 4]);
  });

  it('swipes up and down', () => {
    expect(kind(line(195, 200, 198, 110, 140))).toBe('swipe-up');
    expect(kind(line(195, 200, 192, 290, 160))).toBe('swipe-down');
  });

  it('too short, too slow or too diagonal is no flick', () => {
    // 20 px is under 10% of the shorter side
    expect(kind(line(195, 200, 215, 200, 60))).not.toBe('flick');
    // a 45° drag is neither sideways nor up
    const diag = kind(line(195, 200, 260, 135, 120));
    expect(diag === 'flick' || diag === 'swipe-up').toBe(false);
  });

  it('a whole flick inside one frame still reads as a fast flick (no infinite speed)', () => {
    const g = recognizePoints([[195, 200, 100], [320, 202, 100]], PHONE)!;
    expect(g.kind).toBe('flick');
    expect(Number.isFinite(g.speed)).toBe(true);
    expect(spinTurns(g.speed)).toBe(4);
  });

  it('the same flick in screen terms is a flick on a desktop too', () => {
    expect(kind(line(400, 420, 600, 424, 120), DESKTOP)).toBe('flick');
    expect(kind(line(400, 420, 404, 250, 150), DESKTOP)).toBe('swipe-up');
  });
});

describe('paths', () => {
  it('a circle of at least 300° around the companion, either way round', () => {
    const cw = recognizePoints(loop(195, 200, 70, 340, 900), PHONE)!;
    expect(cw).toMatchObject({ kind: 'circle', dir: 1 });
    expect(cw.amount).toBeGreaterThanOrEqual(300);
    expect(recognizePoints(loop(195, 200, 70, -330, 900), PHONE)).toMatchObject({ kind: 'circle', dir: -1 });
    // 250° is not a circle yet
    expect(kind(loop(195, 200, 70, 250, 700))).not.toBe('circle');
    // a tiny loop (under 3.5% of the shorter side) is not one either
    expect(kind(loop(195, 200, 8, 360, 700))).not.toBe('circle');
  });

  it('a rub: back and forth over the body, at least 3 reversals', () => {
    const rub: P[] = [];
    let t = 0;
    for (let i = 0; i < 4; i += 1) {
      rub.push(...line(i ? 160 : 195, 200, 230, 202, 90, t).slice(i ? 1 : 0));
      t += 90;
      rub.push(...line(230, 202, 160, 198, 90, t).slice(1));
      t += 90;
    }
    const g = recognizePoints(rub, PHONE)!;
    expect(g.kind).toBe('rub');
    expect(g.amount).toBeGreaterThanOrEqual(3);
    // the same back and forth away from the body is no rub
    const off = rub.map(([x, y, tt]) => [x + 150, y + 200, tt] as P);
    expect(kind([[195, 200, 0], ...off.map(([x, y, tt]) => [x, y, tt + 10] as P)])).not.toBe('rub');
  });

  it('a slow stroke sideways across the head', () => {
    const stroke = line(150, 188, 240, 184, 700);
    expect(recognizePoints(stroke, PHONE)).toMatchObject({ kind: 'stroke', dir: 1 });
    expect(recognizePoints(line(240, 186, 150, 190, 650), PHONE)).toMatchObject({ kind: 'stroke', dir: -1 });
  });

  it('a pull: dragged away from the body and let go out there', () => {
    const pull = [...line(195, 200, 320, 150, 600), ...still(320, 150, 200).map(([x, y, t]) => [x, y, t + 600] as P)];
    expect(recognizePoints(pull, PHONE)).toMatchObject({ kind: 'pull', dir: 1 });
    // and straight up, slowly (a swipe up would be quick)
    expect(kind(line(195, 200, 195, 80, 900))).toBe('pull');
  });

  it('a long drag keeps every other sample and is still recognized', () => {
    // 3 seconds of circling (about 190 samples), past the tracker's fixed buffer
    const t = new GestureTracker();
    const pts = loop(195, 200, 70, 720, 3200);
    t.down(1, pts[0]![0], pts[0]![1], 0, PHONE);
    for (const [x, y, tt] of pts.slice(1)) t.move(1, x, y, tt);
    expect(t.up(1, pts.at(-1)![0], pts.at(-1)![1], 3200)?.kind).toBe('circle');
  });
});

describe('only a finger that lands on the companion', () => {
  it('moves and lifts without a landing are ignored (a scroll that started on the Today sheet, say)', () => {
    const t = new GestureTracker();
    expect(t.active).toBe(false);
    expect(t.move(1, 200, 300, 10)).toBe(false);
    expect(t.up(1, 200, 120, 80)).toBeNull();
  });

  it('a second finger is ignored, and a pointer the browser takes back (a pinch) is nothing', () => {
    const t = new GestureTracker();
    t.down(1, 195, 200, 0, PHONE);
    expect(t.move(2, 320, 200, 20)).toBe(false);
    expect(t.up(2, 330, 200, 40)).toBeNull();
    expect(t.active).toBe(true);
    t.move(1, 300, 200, 60);
    t.cancel();
    expect(t.active).toBe(false);
    expect(t.up(1, 320, 200, 80)).toBeNull();
  });

  it('copies the frame it was given (the caller reuses its object)', () => {
    const t = new GestureTracker();
    const f: GestureFrame = { width: 390, height: 664, body: { x: 195, y: 200, r: 64 }, head: { x: 195, y: 186, r: 40 } };
    t.down(1, 195, 200, 0, f);
    f.body.x = 0;
    expect(t.frame.body.x).toBe(195);
  });
});
