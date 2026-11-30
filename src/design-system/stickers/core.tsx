/**
 * Sticker kit core (original art). Every sticker is one 64-unit SVG drawn in three passes from the same
 * JSX: a soft drop shadow, a cream die-cut rim (#fff8ec, keeps the ink crisp on dark tiles) and the art
 * itself — #244b3a ink, two-tone fills (a shade crescent toward the lower right, light from the upper
 * left like every reference sheet) and a soft gloss.
 *
 * Shapes that make the silhouette use <Blob>, <Line> or <Tube> (they draw in all three passes); inner
 * details go inside a Blob (clipped to it) or in <Detail> (art pass only). Asset names: ui__sticker__{key}.
 */
import { createContext, useContext, useId, type ReactNode } from 'react';

export const INK = '#244b3a';
export const CREAM = '#fff8ec';
/** Main outline width, in viewBox units (64 units → 1.3 px at 32 px, 2.6 px at 64 px). */
export const INK_W = 2.6;
/** Die-cut rim beyond the ink, in viewBox units (3 px at 64 px). */
export const RIM = 3;

type Pass = 'shadow' | 'rim' | 'art';
const PassContext = createContext<Pass>('art');
const usePass = () => useContext(PassContext);

export interface StickerProps {
  /** Width and height in px. */
  size?: number;
  className?: string;
  /** Accessible name. Set it when the art carries meaning on its own; without it the art is decorative (aria-hidden). */
  title?: string;
}

export type StickerComponent = (props: StickerProps) => ReactNode;

/** A unique, url()-safe id for gradients and clip paths. */
export function useSvgId(prefix: string): string {
  return `${prefix}${useId().replace(/[^A-Za-z0-9_-]/g, '')}`;
}

/** The die-cut frame: shadow, cream rim, then the art, all from `children`. */
export function Sticker({ size = 48, className, title, children }: StickerProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <g transform="translate(0 1.6)" opacity={0.2}>
        <PassContext.Provider value="shadow">{children}</PassContext.Provider>
      </g>
      <PassContext.Provider value="rim">{children}</PassContext.Provider>
      <PassContext.Provider value="art">{children}</PassContext.Provider>
    </svg>
  );
}

const silhouette = (pass: Pass, width: number) => {
  const c = pass === 'rim' ? CREAM : INK;
  return { stroke: c, strokeWidth: width + 2 * RIM, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
};

/**
 * A filled, inked shape. `shade` draws the two-tone crescent (the fill shifted by `off`, so the shade shows
 * toward the lower right) or, with `shadeD`, a shade region of its own. Children are details clipped to the shape.
 */
export function Blob({
  d,
  fill,
  shade,
  shadeD,
  off = [-2.4, -3],
  sw = INK_W,
  ink = INK,
  children,
}: {
  d: string;
  fill: string;
  shade?: string;
  shadeD?: string;
  off?: readonly [number, number];
  sw?: number;
  ink?: string;
  children?: ReactNode;
}) {
  const pass = usePass();
  const clip = useSvgId('sc');
  if (pass !== 'art') {
    const c = pass === 'rim' ? CREAM : INK;
    return <path d={d} fill={c} {...silhouette(pass, sw)} />;
  }
  const clipped = !!shade || !!children;
  return (
    <g>
      <path d={d} fill={shade && !shadeD ? shade : fill} />
      {clipped && (
        <>
          <clipPath id={clip}>
            <path d={d} />
          </clipPath>
          <g clipPath={`url(#${clip})`}>
            {shade && !shadeD && <path d={d} fill={fill} transform={`translate(${off[0]} ${off[1]})`} />}
            {shade && shadeD && <path d={shadeD} fill={shade} />}
            {children}
          </g>
        </>
      )}
      {sw > 0 && <path d={d} fill="none" stroke={ink} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />}
    </g>
  );
}

/** An open ink stroke that is part of the silhouette (a stem, a string). */
export function Line({ d, w = INK_W, color = INK }: { d: string; w?: number; color?: string }) {
  const pass = usePass();
  if (pass !== 'art') return <path d={d} fill="none" {...silhouette(pass, w)} />;
  return <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />;
}

/** A coloured stroke with ink edges (a vine, a band, a stalk). `w` is the full width including the ink. */
export function Tube({ d, w, fill, edge = 1.9 }: { d: string; w: number; fill: string; edge?: number }) {
  const pass = usePass();
  if (pass !== 'art') return <path d={d} fill="none" {...silhouette(pass, w)} />;
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth={w} />
      <path d={d} stroke={fill} strokeWidth={Math.max(0.6, w - 2 * edge)} />
    </g>
  );
}

/** Drawn in the art pass only (details that sit inside the silhouette). */
export function Detail({ children }: { children: ReactNode }) {
  return usePass() === 'art' ? <>{children}</> : null;
}

/** The soft white gloss oval every sticker wears (upper left). */
export function Gloss({ x, y, rx, ry, rot = -35, o = 0.85 }: { x: number; y: number; rx: number; ry: number; rot?: number; o?: number }) {
  return (
    <Detail>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${rot} ${x} ${y})`} fill="#fff" opacity={o} />
    </Detail>
  );
}

/* ----------------------------------------------------------------- path helpers */

const f = (n: number) => Number(n.toFixed(2));

export function circle(cx: number, cy: number, r: number): string {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
}

export function ellipse(cx: number, cy: number, rx: number, ry: number): string {
  return `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`;
}

export function rrect(x: number, y: number, w: number, h: number, r: number): string {
  const q = Math.min(r, w / 2, h / 2);
  return `M${f(x + q)} ${f(y)}H${f(x + w - q)}a${f(q)} ${f(q)} 0 0 1 ${f(q)} ${f(q)}V${f(y + h - q)}a${f(q)} ${f(q)} 0 0 1 ${f(-q)} ${f(q)}H${f(x + q)}a${f(q)} ${f(q)} 0 0 1 ${f(-q)} ${f(-q)}V${f(y + q)}a${f(q)} ${f(q)} 0 0 1 ${f(q)} ${f(-q)}Z`;
}

/** A plump n-point star (points slightly rounded by the ink join). */
export function star(cx: number, cy: number, R: number, r: number, n = 5, rot = -90): string {
  let d = '';
  for (let i = 0; i < n * 2; i += 1) {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    d += `${i ? 'L' : 'M'}${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
  }
  return `${d}Z`;
}

/** Four-point twinkle. */
export function sparkle(x: number, y: number, s: number): string {
  const k = s * 0.2;
  return `M${f(x)} ${f(y - s)}Q${f(x + k)} ${f(y - k)} ${f(x + s)} ${f(y)}Q${f(x + k)} ${f(y + k)} ${f(x)} ${f(y + s)}Q${f(x - k)} ${f(y + k)} ${f(x - s)} ${f(y)}Q${f(x - k)} ${f(y - k)} ${f(x)} ${f(y - s)}Z`;
}

/**
 * The outline of a ring of overlapping circles, listed clockwise (clouds, canopies, pom-poms, blooms): one
 * path, so it takes a single ink line and rim.
 */
export function puffs(c: readonly (readonly [number, number, number])[]): string {
  const n = c.length;
  const gx = c.reduce((s, p) => s + p[0], 0) / n;
  const gy = c.reduce((s, p) => s + p[1], 0) / n;
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i += 1) {
    const [x1, y1, r1] = c[i]!;
    const [x2, y2, r2] = c[(i + 1) % n]!;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const d = Math.hypot(dx, dy) || 1e-6;
    const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
    const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
    const mx = x1 + (a * dx) / d;
    const my = y1 + (a * dy) / d;
    const p: [number, number] = [mx + (h * dy) / d, my - (h * dx) / d];
    const q: [number, number] = [mx - (h * dy) / d, my + (h * dx) / d];
    pts.push(Math.hypot(p[0] - gx, p[1] - gy) >= Math.hypot(q[0] - gx, q[1] - gy) ? p : q);
  }
  let d = `M${f(pts[n - 1]![0])} ${f(pts[n - 1]![1])}`;
  for (let i = 0; i < n; i += 1) {
    const [x, y, r] = c[i]!;
    const from = pts[(i + n - 1) % n]!;
    const to = pts[i]!;
    const a1 = Math.atan2(from[1] - y, from[0] - x);
    const a2 = Math.atan2(to[1] - y, to[0] - x);
    let sweep = a2 - a1;
    while (sweep < 0) sweep += Math.PI * 2;
    d += `A${f(r)} ${f(r)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${f(to[0])} ${f(to[1])}`;
  }
  return `${d}Z`;
}

/** A transform for local (u, v) points: origin (x, y), rotated by `angle` degrees. */
function frame(x: number, y: number, angle: number) {
  const a = (angle * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u: number, v: number) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
}

/** Closed polygon through local points, placed at (x, y) and rotated by `angle`. */
export function poly(pts: readonly (readonly [number, number])[], x = 0, y = 0, angle = 0): string {
  const P = frame(x, y, angle);
  return `${pts.map(([u, v], i) => `${i ? 'L' : 'M'}${P(u, v)}`).join('')}Z`;
}

/** Almond leaf from (x, y) along `angle` (degrees, SVG space); `w` is the half width. */
export function leaf(x: number, y: number, angle: number, len: number, w: number): string {
  const P = frame(x, y, angle);
  return `M${P(0, 0)}Q${P(len / 2, -w * 2)} ${P(len, 0)}Q${P(len / 2, w * 2)} ${P(0, 0)}Z`;
}

/** A leaf's midrib, from the stem toward the tip. */
export function midrib(x: number, y: number, angle: number, len: number, bow = 0): string {
  const P = frame(x, y, angle);
  return `M${P(len * 0.08, 0)}Q${P(len * 0.45, bow)} ${P(len * 0.82, 0)}`;
}

/** Upright six-sided crystal (Starbloom's crown): base at (x, y), tip `h` away along `angle` (0 = up). */
export function crystal(x: number, y: number, angle: number, h: number, r: number): string {
  return poly(
    [
      [-r, 1],
      [-r, -h * 0.7],
      [0, -h],
      [r, -h * 0.7],
      [r, 1],
    ],
    x,
    y,
    angle,
  );
}

/**
 * A crescent: the disc (cx, cy, r) minus a disc of radius `r2` whose centre sits `bite` away toward
 * `angle` (degrees, SVG space; -45 = upper right).
 */
export function crescent(cx: number, cy: number, r: number, bite: number, r2: number, angle = -45): string {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const m = (r * r - r2 * r2 + bite * bite) / (2 * bite);
  const h = Math.sqrt(Math.max(0, r * r - m * m));
  const mx = cx + ux * m;
  const my = cy + uy * m;
  const p1: [number, number] = [mx - uy * h, my + ux * h];
  const p2: [number, number] = [mx + uy * h, my - ux * h];
  // the outer arc goes the long way round (away from the bite); the inner arc follows the bite's edge
  return `M${f(p2[0])} ${f(p2[1])}A${f(r)} ${f(r)} 0 1 0 ${f(p1[0])} ${f(p1[1])}A${f(r2)} ${f(r2)} 0 ${m < bite ? 0 : 1} 1 ${f(p2[0])} ${f(p2[1])}Z`;
}

/** A chunky n-petal bloom outline (petals on a ring, one silhouette). */
export function bloom(cx: number, cy: number, r: number, n = 5, rot = -90, petal = 0.44, ring = 0.56): string {
  return puffs(
    Array.from({ length: n }, (_, i) => {
      const a = ((rot + (i * 360) / n) * Math.PI) / 180;
      return [cx + Math.cos(a) * r * ring, cy + Math.sin(a) * r * ring, r * petal] as const;
    }),
  );
}
