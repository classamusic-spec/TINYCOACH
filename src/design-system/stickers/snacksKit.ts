/**
 * Path helpers for the snack stickers (snacksA.tsx, snacksB.tsx): drops, ovals, softened polygons, smooth curves,
 * dot clusters and cups, all in the 64-unit sticker space. Pure strings, no React.
 */
import { circle } from './core';

export type Pt = readonly [number, number];
export type Dot = readonly [number, number, number];

export const f = (n: number) => Number(n.toFixed(2));

/** A teardrop: a round bottom of radius `r` centred at (cx, cy), the tip `h` above the centre. */
export function drop(cx: number, cy: number, r: number, h: number): string {
  return (
    `M${f(cx)} ${f(cy - h)}` +
    `C${f(cx + r * 0.32)} ${f(cy - h * 0.62)} ${f(cx + r)} ${f(cy - r * 0.7)} ${f(cx + r)} ${f(cy)}` +
    `A${f(r)} ${f(r)} 0 0 1 ${f(cx - r)} ${f(cy)}` +
    `C${f(cx - r)} ${f(cy - r * 0.7)} ${f(cx - r * 0.32)} ${f(cy - h * 0.62)} ${f(cx)} ${f(cy - h)}Z`
  );
}

/** An ellipse rotated by `rot` degrees, as one closed path. */
export function oval(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const a = (rot * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  return `M${f(cx - dx)} ${f(cy - dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx + dx)} ${f(cy + dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx - dx)} ${f(cy - dy)}Z`;
}

/** A closed shape through `pts` with every corner rounded (each corner curve starts `k` along its edges). */
export function soft(pts: readonly Pt[], k = 0.5): string {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i += 1) {
    const [px, py] = pts[(i + n - 1) % n]!;
    const [x, y] = pts[i]!;
    const [nx, ny] = pts[(i + 1) % n]!;
    d += `${i ? 'L' : 'M'}${f(x + (px - x) * k)} ${f(y + (py - y) * k)}Q${f(x)} ${f(y)} ${f(x + (nx - x) * k)} ${f(y + (ny - y) * k)}`;
  }
  return `${d}Z`;
}

/** A smooth open curve through `pts` (Catmull-Rom as cubic Béziers). */
export function smooth(pts: readonly Pt[]): string {
  let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, ay] = pts[Math.max(0, i - 1)]!;
    const [bx, by] = pts[i]!;
    const [cx, cy] = pts[i + 1]!;
    const [ex, ey] = pts[Math.min(pts.length - 1, i + 2)]!;
    d += `C${f(bx + (cx - ax) / 6)} ${f(by + (cy - ay) / 6)} ${f(cx - (ex - bx) / 6)} ${f(cy - (ey - by) / 6)} ${f(cx)} ${f(cy)}`;
  }
  return d;
}

/** The same curve, closed (the last point joins the first smoothly). */
export function smoothLoop(pts: readonly Pt[]): string {
  const n = pts.length;
  let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
  for (let i = 0; i < n; i += 1) {
    const [ax, ay] = pts[(i + n - 1) % n]!;
    const [bx, by] = pts[i]!;
    const [cx, cy] = pts[(i + 1) % n]!;
    const [ex, ey] = pts[(i + 2) % n]!;
    d += `C${f(bx + (cx - ax) / 6)} ${f(by + (cy - ay) / 6)} ${f(cx - (ex - bx) / 6)} ${f(cy - (ey - by) / 6)} ${f(cx)} ${f(cy)}`;
  }
  return `${d}Z`;
}

/** Many small dots as one path (seeds, specks, bubbles). */
export const dots = (list: readonly Dot[]) => list.map(([x, y, r]) => circle(x, y, r)).join('');

/** A wobbly round outline (cookies, berries): `n` points on a circle, each pushed by a fixed little wobble. */
export function wobble(cx: number, cy: number, r: number, amount: readonly number[], rot = 0): string {
  const n = amount.length;
  return smoothLoop(
    amount.map((a, i) => {
      const t = ((rot + (i * 360) / n) * Math.PI) / 180;
      return [cx + Math.cos(t) * r * (1 + a), cy + Math.sin(t) * r * (1 + a)] as const;
    }),
  );
}

/**
 * A cup or bowl seen a little from above: the rim ellipse (cx, top, rx, ry) and a rounded body `depth` deep,
 * narrowing to `foot` of the rim's width at the bottom.
 */
export function cupBody(cx: number, top: number, rx: number, ry: number, depth: number, foot = 0.62): string {
  const b = top + depth;
  const fx = rx * foot;
  return (
    `M${f(cx - rx)} ${f(top)}` +
    `C${f(cx - rx)} ${f(top + depth * 0.62)} ${f(cx - fx - rx * 0.12)} ${f(b)} ${f(cx - fx)} ${f(b)}` +
    `L${f(cx + fx)} ${f(b)}` +
    `C${f(cx + fx + rx * 0.12)} ${f(b)} ${f(cx + rx)} ${f(top + depth * 0.62)} ${f(cx + rx)} ${f(top)}` +
    `A${f(rx)} ${f(ry)} 0 0 0 ${f(cx - rx)} ${f(top)}Z`
  );
}
