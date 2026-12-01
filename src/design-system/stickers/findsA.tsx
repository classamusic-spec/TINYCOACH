/**
 * Daily find art, part A: blue marble, acorn cap, speckled feather, tiny key, sea glass, seed pod, thimble, red
 * button, snail shell, lavender sprig, pinecone, wishing stone, maple key, blue eggshell, pencil stub, sunset crayon,
 * rubber duck and lace leaf. Every find a trip brings home (rules/finds.ts) has one drawn sticker; the Curiosity
 * cabinet and the find card draw them through FIND_STICKERS (finds.tsx). Asset names: ui__sticker__find-{key}.
 */
import type { FindId } from '@/game/rules/finds';
import {
  Blob,
  Detail,
  Gloss,
  INK,
  Line,
  Sticker,
  Tube,
  circle,
  ellipse,
  poly,
  puffs,
  rrect,
  sparkle,
  useSvgId,
  type StickerComponent,
  type StickerProps,
} from './core';

type Pt = readonly [number, number];
type Dot = readonly [number, number, number];

const f = (n: number) => Number(n.toFixed(2));

/** Maps local (u, v) points to sticker points: origin (x, y), u along `angle` degrees (SVG space). */
const frameXY = (x: number, y: number, angle: number) => {
  const a = (angle * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
};

/** The same frame, as "x y" path text. */
const frameAt = (x: number, y: number, angle: number) => {
  const P = frameXY(x, y, angle);
  return (u: number, v: number) => {
    const [px, py] = P(u, v);
    return `${f(px)} ${f(py)}`;
  };
};

/** A shade offset meant on screen, given in the frame of a group turned by `angle` degrees. */
const offIn = (angle: number, dx: number, dy: number) => {
  const a = (-angle * Math.PI) / 180;
  return [f(dx * Math.cos(a) - dy * Math.sin(a)), f(dx * Math.sin(a) + dy * Math.cos(a))] as const;
};

/** An ellipse rotated by `rot` degrees (SVG space), as one closed path (drawn counter-clockwise). */
const oval = (cx: number, cy: number, rx: number, ry: number, rot = 0) => {
  const a = (rot * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  return `M${f(cx - dx)} ${f(cy - dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx + dx)} ${f(cy + dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx - dx)} ${f(cy - dy)}Z`;
};

/** A closed shape through `pts` with every corner rounded: each corner curve starts and ends `k` along its edges. */
const soft = (pts: readonly Pt[], k = 0.5) => {
  const n = pts.length;
  let d = '';
  for (let i = 0; i < n; i += 1) {
    const [px, py] = pts[(i + n - 1) % n]!;
    const [x, y] = pts[i]!;
    const [nx, ny] = pts[(i + 1) % n]!;
    d += `${i ? 'L' : 'M'}${f(x + (px - x) * k)} ${f(y + (py - y) * k)}Q${f(x)} ${f(y)} ${f(x + (nx - x) * k)} ${f(y + (ny - y) * k)}`;
  }
  return `${d}Z`;
};

/** A smooth open curve through `pts` (Catmull-Rom as cubic Béziers). */
const smooth = (pts: readonly Pt[]) => {
  let d = `M${f(pts[0]![0])} ${f(pts[0]![1])}`;
  for (let i = 0; i < pts.length - 1; i += 1) {
    const [ax, ay] = pts[Math.max(0, i - 1)]!;
    const [bx, by] = pts[i]!;
    const [cx, cy] = pts[i + 1]!;
    const [ex, ey] = pts[Math.min(pts.length - 1, i + 2)]!;
    d += `C${f(bx + (cx - ax) / 6)} ${f(by + (cy - ay) / 6)} ${f(cx - (ex - bx) / 6)} ${f(cy - (ey - by) / 6)} ${f(cx)} ${f(cy)}`;
  }
  return d;
};

/** A ribbon along the cubic Bézier a→b→c→d: `w` wide in the middle, tapering to a point at both ends. */
const taper = (a: Pt, b: Pt, c: Pt, d: Pt, w: number, n = 14) => {
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const m = 1 - t;
    const at = (k: 0 | 1) => m * m * m * a[k] + 3 * m * m * t * b[k] + 3 * m * t * t * c[k] + t * t * t * d[k];
    const dt = (k: 0 | 1) => 3 * m * m * (b[k] - a[k]) + 6 * m * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
    const s = ((w / 2) * Math.sin(Math.PI * t)) / (Math.hypot(dt(0), dt(1)) || 1);
    left.push([at(0) - dt(1) * s, at(1) + dt(0) * s]);
    right.push([at(0) + dt(1) * s, at(1) - dt(0) * s]);
  }
  return `${smooth(left)}L${smooth(right.reverse()).slice(1)}Z`;
};

/** Many small dots as one path (speckles, dimples, holes). */
const dots = (list: readonly Dot[]) => list.map(([x, y, r]) => circle(x, y, r)).join('');

/** A plump heart: lobes at `top`, half width `w`, the tip `tip`·w below the lobes (drawn clockwise). */
const heart = (cx: number, top: number, w: number, tip = 1.78) => {
  const P = (u: number, v: number) => `${f(cx + u * w)} ${f(top + v * w)}`;
  return (
    `M${P(0, tip)}C${P(-0.52, tip - 0.32)} ${P(-1.03, tip - 0.68)} ${P(-1.03, 0.6)}` +
    `C${P(-1.03, 0.24)} ${P(-0.75, 0)} ${P(-0.43, 0)}C${P(-0.22, 0)} ${P(-0.07, 0.11)} ${P(0, 0.27)}` +
    `C${P(0.07, 0.11)} ${P(0.22, 0)} ${P(0.43, 0)}C${P(0.75, 0)} ${P(1.03, 0.24)} ${P(1.03, 0.6)}` +
    `C${P(1.03, tip - 0.68)} ${P(0.52, tip - 0.32)} ${P(0, tip)}Z`
  );
};

/** A little pale twinkle beside a find (its own small shape, so it gets the die-cut rim). */
const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;

/* ------------------------------------------------------------- blue marble */

const SWIRL_BAND = taper([12.4, 45.4], [21, 26], [41, 48], [50.6, 22.6], 8.4);
const SWIRL_CORE = taper([15.4, 41.6], [23.4, 29], [38.4, 45.6], [47.6, 25.8], 3);

/** A whole swirl of sky: deep blue glass, a twisting white-and-aqua ribbon inside, light pooling on the far side. */
export function BlueMarbleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(31, 34.4, 20.6)} fill="#5ebbf0" shade="#3c9ce0" off={[-3, -3.6]}>
        <path d={SWIRL_BAND} fill="#b8f1e8" />
        <path d={SWIRL_CORE} fill="#fff" />
        <path d="M36.6 51.2 C42.4 49.6 47 45.4 48.8 39.6" fill="none" stroke="#a9e4fb" strokeWidth={2.4} strokeLinecap="round" />
      </Blob>
      <Gloss x={22.4} y={24.4} rx={5.2} ry={2.6} rot={-40} o={0.9} />
      <Gloss x={15.8} y={32.4} rx={1.5} ry={1.5} o={0.8} />
      <Twinkle x={52.6} y={12.2} s={4.6} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- acorn cap */

// The cap on its own (no nut, no leaf: unlike the acorn stamp), tipped back so the dark hollow shows under the
// scaly dome, its stalk on top: a hat for a very small someone. The dome wears the acorn stamp's lattice.
const CAP = 'M11 34.4 C10 22.8 19.4 14.4 32 14.4 C44.6 14.4 54 22.8 53 34.4 A21 8.2 0 0 1 11 34.4 Z';
const CAP_LATTICE = Array.from({ length: 10 }, (_, i) => {
  const x = -8 + i * 7.4;
  return `M${f(x)} 38L${f(x + 16)} 12M${f(x + 16)} 38L${f(x)} 12`;
}).join('');
const CAP_ROT = -14;

/** A hat for a very small someone: an empty acorn cap, scaly dome and stalk, tipped to show its hollow. */
export function AcornCapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${CAP_ROT} 32 32)`}>
        <Tube d="M32 15.4 C32 11.2 33.6 8.4 36.8 7" w={4.8} fill="#8a5a32" />
        <Blob d={CAP} fill="#a8754a" shade="#8a5a32" off={offIn(CAP_ROT, -1.8, -2.4)}>
          <path d={CAP_LATTICE} fill="none" stroke="#8a5a32" strokeWidth={1.5} strokeLinecap="round" />
          <path d={ellipse(32, 34.4, 21, 8.2)} fill="#c99560" stroke={INK} strokeWidth={1.8} />
          <path d={ellipse(32, 35.2, 16.8, 5.4)} fill="#7a4e2c" />
          <path d={ellipse(33.4, 37.6, 14, 3.2)} fill="#9c6a3e" />
        </Blob>
      </g>
      <Gloss x={20.4} y={22.2} rx={3} ry={1.6} rot={-40} o={0.75} />
      <Gloss x={14.4} y={30} rx={1} ry={2.2} rot={10} o={0.6} />
    </Sticker>
  );
}

/* -------------------------------------------------------- speckled feather */

const VANE =
  'M30.8 46 C25.4 43 22.2 36 22.6 27 C22.9 16.4 27.9 8.8 33.4 6.4 C33.9 6.2 34.5 6.2 35 6.6 C39.2 9.6 42.2 16.8 41.9 25.4 C41.8 28.2 41.3 30.6 40.6 32.6 L37 34.4 L39.8 36.2 C38.3 41 35.6 44.6 32.9 46 Z';
const DOWN = puffs([
  [32, 43.4, 3],
  [35.8, 45.6, 2.3],
  [34, 48.4, 2.3],
  [30, 48.4, 2.3],
  [28.2, 45.6, 2.3],
]);
// Owl barring: soft chevrons that follow the barbs, pointing toward the tip.
const BARS = [13, 19.6, 26.2, 32.8, 39.4].map((y) => `M19 ${y + 4.6} L32.4 ${y} L45 ${y + 4.2}`).join('');
const FEATHER_SPECKS = dots([
  [27, 22.4, 1.1],
  [37, 21, 1],
  [28.1, 30, 1.15],
  [37.3, 28.4, 1],
  [26.5, 36.6, 1],
  [34.8, 42.4, 1],
  [29.6, 14.6, 0.95],
]);
const FEATHER_ROT = -26;
const CREAM = { fill: '#fbe8c8', shade: '#ebc894' } as const;

/** Spotted like toast, soft as a yawn: a cream owl feather, toasty bars and speckles, downy fluff, a curved quill. */
export function SpeckledFeatherSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${FEATHER_ROT} 32 32)`}>
        <Tube d="M30.8 57.4 C31.4 53.4 31.8 49.4 32 45" w={4} fill="#f8e6c6" edge={1.5} />
        <Blob d={DOWN} {...CREAM} off={offIn(FEATHER_ROT, -1, -1.2)} sw={2.2} />
        <Blob d={VANE} {...CREAM} off={offIn(FEATHER_ROT, -2.2, -2.2)}>
          <path d={BARS} fill="none" stroke="#e2b277" strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
          <path d={FEATHER_SPECKS} fill="#a8754a" />
          <path d="M32 46 C31.6 34 32.2 20 34.4 9.6" fill="none" stroke="#b98448" strokeWidth={1.8} strokeLinecap="round" />
        </Blob>
      </g>
      <Gloss x={21.4} y={25} rx={1.5} ry={4.4} rot={10} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- tiny key */

const KEY_ROT = -42;
// Drawn upright (bow on top, teeth to the left), then turned: the shaft runs down to the right, the teeth hang below.
const KEY_BIT = poly([
  [29.2, 21],
  [34.8, 21],
  [34.8, 55.4],
  [22, 55.4],
  [22, 49.6],
  [29.2, 49.6],
  [29.2, 45],
  [23.2, 45],
  [23.2, 39.4],
  [29.2, 39.4],
]);
// The heart runs clockwise and circle() counter-clockwise, so the round hole is cut right through.
const KEY_BOW = heart(32, 5.4, 10, 1.62) + circle(32, 12.6, 3.6);

/** Nobody knows what it opens: an old gold key with a heart bow and two chunky teeth. */
export function TinyKeySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`translate(3 0.6) rotate(${KEY_ROT} 32 32)`}>
        <Blob d={KEY_BIT} fill="#ffd45e" shade="#e2a325" off={offIn(KEY_ROT, -1, -1.3)} />
        <Blob d={KEY_BOW} fill="#ffd45e" shade="#e2a325" off={offIn(KEY_ROT, -1.8, -2.4)} />
        <Blob d={rrect(26, 20, 12, 5.2, 2.4)} fill="#f4b63f" shade="#e2a325" off={offIn(KEY_ROT, -0.8, -1)} sw={2.3} />
      </g>
      <Gloss x={21.4} y={11.8} rx={2.2} ry={1.1} rot={-40} o={0.9} />
      <Gloss x={13.4} y={20.4} rx={1} ry={2} rot={30} o={0.8} />
      <Twinkle x={51.6} y={14} s={4.4} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- sea glass */

// A worn shard: five soft corners, lopsided, its broken edges smoothed but still there.
const SEA_GLASS = soft(
  [
    [11.6, 44.2],
    [15.4, 21.2],
    [36.8, 11.2],
    [53.8, 27.6],
    [41.6, 52.8],
  ],
  0.3,
);
// Frosted glass is lighter where the light comes through: a pale, uneven plane toward the lower right, a stipple.
const FROSTED = soft(
  [
    [24.6, 42],
    [26.6, 28.6],
    [37.6, 21.4],
    [47, 29.2],
    [39.6, 45.6],
  ],
  0.5,
);
const FROST = dots([
  [29.6, 33.4, 0.75],
  [34.6, 27.6, 0.7],
  [41.2, 28.8, 0.75],
  [36.8, 35.4, 0.7],
  [42.4, 37.4, 0.75],
  [30.2, 40.6, 0.7],
  [37, 43, 0.75],
  [21.4, 33.6, 0.65],
  [44.8, 22.4, 0.6],
]);

/** Smoothed by the sea for a hundred years: a frosted aqua shard, lighter where the light comes through. */
export function SeaGlassSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={SEA_GLASS} fill="#94dcc8" shade="#5fbfa6" off={[-2.4, -3]}>
        <path d={FROSTED} fill="#c8f0e2" />
        <path d={FROST} fill="#fff" opacity={0.8} />
        <path d="M16 40.4 C16.4 33 17.4 27.4 20 23.4" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.9} />
      </Blob>
      <Gloss x={27.8} y={17.6} rx={2.6} ry={1.2} rot={-26} o={0.85} />
      <Twinkle x={53} y={11} s={4.4} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- seed pod */

const POD = 'M17.2 35 C17.2 25.6 23.4 20.4 32 20.4 C40.6 20.4 46.8 25.6 46.8 35 C46.8 44.2 40.4 50.2 32 50.2 C23.6 50.2 17.2 44.2 17.2 35 Z';
const CROWN_RING = Array.from({ length: 10 }, (_, i) => {
  const a = ((i * 36 - 90) * Math.PI) / 180;
  return [32 + Math.cos(a) * 11.6, 19.2 + Math.sin(a) * 3.8, 3.8] as const;
});
const CROWN = puffs(CROWN_RING);
const CROWN_RIDGES = CROWN_RING.map(([x, y]) => `M32 19.2L${f(32 + (x - 32) * 1.08)} ${f(19.2 + (y - 19.2) * 1.08)}`).join('');
const POD_ROT = -10;

/** A dried poppy pod (shake it: a tiny maraca): a round sage pod, a flat star-ribbed crown, a short stem. */
export function PoppyPodSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${POD_ROT} 32 36)`}>
        <Tube d="M32 49.4 C32 53 31.4 55.4 29.4 57.4" w={4.6} fill="#8fb276" />
        <Blob d={POD} fill="#b8d6a0" shade="#8fb87a" off={offIn(POD_ROT, -2.4, -3)}>
          <path d="M25 21.6 C20.6 30 20.6 40.6 25 48.6 M32 21 V50 M39 21.6 C43.4 30 43.4 40.6 39 48.6" fill="none" stroke="#9fc488" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
        <Blob d={CROWN} fill="#dbe9c6" shade="#b6cf9c" off={offIn(POD_ROT, -0.8, -1.2)} sw={2.3}>
          <path d={CROWN_RIDGES} fill="none" stroke="#7fa566" strokeWidth={1.4} strokeLinecap="round" />
          <circle cx={32} cy={19.2} r={1.6} fill="#7fa566" />
        </Blob>
      </g>
      <Gloss x={22.4} y={30.6} rx={3} ry={1.6} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- thimble */

const THIMBLE = 'M17.4 47 C16.8 35 18.2 24.4 22 18.8 C24.6 15 28.2 13 32 13 C35.8 13 39.4 15 42 18.8 C45.8 24.4 47.2 35 46.6 47 Z';
const DIMPLE_ROWS: readonly (readonly [number, readonly number[]])[] = [
  [17.8, [-2.7, 2.7]],
  [22.6, [-5.4, 0, 5.4]],
  [27.4, [-8.1, -2.7, 2.7, 8.1]],
  [32.2, [-10.8, -5.4, 0, 5.4, 10.8]],
  [37, [-8.1, -2.7, 2.7, 8.1]],
  [41.8, [-10.8, -5.4, 0, 5.4, 10.8]],
];
const DIMPLES = dots(DIMPLE_ROWS.flatMap(([y, xs]) => xs.map((x) => [32 + x, y, 1.35] as const)));
const THIMBLE_BAND = 'M15.2 46.4 Q32 42.4 48.8 46.4 V50.2 C48.8 52.6 47 54 44.6 54 H19.4 C17 54 15.2 52.6 15.2 50.2 Z';

/** A teacup for a ladybug (or a hat): a rose-pink thimble, dimpled all over, a gold band round the rim. */
export function ThimbleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 36)">
        <Blob d={THIMBLE} fill="#ffb8cc" shade="#f08fae" off={offIn(-8, -2.2, -2.6)}>
          <path d={DIMPLES} fill="#ec88a9" />
        </Blob>
        <Blob d={THIMBLE_BAND} fill="#ffd45e" shade="#e2a325" off={offIn(-8, -1.2, -1.6)} />
      </g>
      <Gloss x={23.4} y={22} rx={1.6} ry={4} rot={18} o={0.85} />
      <Twinkle x={51.4} y={13.4} s={4.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ button */

const BTN_X = 32;
const BTN_Y = 33.4;
const BTN_HOLES = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
].map(([a, b]) => {
  const t = (14 * Math.PI) / 180;
  return [BTN_X + 4.8 * (a! * Math.cos(t) - b! * Math.sin(t)), BTN_Y + 4.8 * (a! * Math.sin(t) + b! * Math.cos(t))] as const;
});
/** The thread stops a little short of each hole's centre, so every hole shows. */
const btnThread = (i: number, j: number) => {
  const [ax, ay] = BTN_HOLES[i]!;
  const [bx, by] = BTN_HOLES[j]!;
  const k = 0.12;
  return `M${f(ax + (bx - ax) * k)} ${f(ay + (by - ay) * k)}L${f(bx + (ax - bx) * k)} ${f(by + (ay - by) * k)}`;
};
const BTN_THREAD = btnThread(0, 2) + btnThread(1, 3);

/** Four little holes, ready for a coat: a red button with a raised rim and a cream thread cross. */
export function ButtonSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(BTN_X, BTN_Y, 21)} fill="#ff8379" shade="#e65a55" off={[-2.6, -3.2]}>
        <circle cx={BTN_X + 0.4} cy={BTN_Y + 0.5} r={14.4} fill="#e2574f" />
        <circle cx={BTN_X + 1.4} cy={BTN_Y + 1.7} r={13.4} fill="#f26b63" />
      </Blob>
      <Detail>
        <circle cx={BTN_X + 0.4} cy={BTN_Y + 0.5} r={14.4} fill="none" stroke="#c9443f" strokeWidth={1.4} />
        <path d={dots(BTN_HOLES.map(([x, y]) => [x, y, 2.6] as const))} fill={INK} />
        <path d={BTN_THREAD} fill="none" stroke={INK} strokeWidth={3.6} strokeLinecap="round" />
        <path d={BTN_THREAD} fill="none" stroke="#fff1dc" strokeWidth={1.9} strokeLinecap="round" />
      </Detail>
      <Gloss x={20.6} y={22.4} rx={4.2} ry={2} rot={-42} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- snail shell */

// A garden-snail shell lying mouth-forward: a low spire of whorls stacked up to the apex (each lower whorl's ink
// edge is a suture), the plump body whorl with its caramel bands, and the wide-open mouth with a pale lip. Plump
// and three-quarter on purpose, so it never reads as a flat spiral (the snail stamp's shell, the spiral fossil).
const SNAIL_ROT = -22;
const SNAIL_BODY = ellipse(31.6, 38.4, 18.8, 16.2);
const SNAIL_WHORL = ellipse(28.4, 24.6, 12.4, 8);
const SNAIL_APEX = ellipse(25.8, 17.2, 6.6, 4.4);
const SNAIL_SHELL = { fill: '#ffe6b8', shade: '#efc98e' } as const;
const SNAIL_BAND = '#dc9c56';

/** Its snail moved somewhere roomier: an empty garden-snail shell, cream and caramel bands, the open door. */
export function SnailShellSticker(p: StickerProps) {
  const off = (dx: number, dy: number) => offIn(SNAIL_ROT, dx, dy);
  return (
    <Sticker {...p}>
      <g transform={`rotate(${SNAIL_ROT} 32 34)`}>
        <Blob d={SNAIL_APEX} {...SNAIL_SHELL} off={off(-0.8, -1)} sw={2.3} />
        <Blob d={SNAIL_WHORL} {...SNAIL_SHELL} off={off(-1.4, -1.8)}>
          <path d="M16.8 24.4 C19.8 31.2 37 31.6 40.6 24.2" fill="none" stroke={SNAIL_BAND} strokeWidth={3} strokeLinecap="round" />
        </Blob>
        <Blob d={SNAIL_BODY} {...SNAIL_SHELL} off={off(-2.4, -3)}>
          <path d="M13 34.6 C17 47 44 49.6 50.6 36.4" fill="none" stroke={SNAIL_BAND} strokeWidth={4.2} strokeLinecap="round" />
          <path d="M14.6 27.6 C19.6 34.6 41 36 48.6 28.4" fill="none" stroke={SNAIL_BAND} strokeWidth={2.6} strokeLinecap="round" />
        </Blob>
        <Blob d={oval(39.8, 43.6, 9.6, 11.4, 16)} fill="#fffaf0" shade="#efdcc0" off={off(-1, -1.2)} sw={2.4}>
          <path d={oval(41, 44.6, 6.2, 8, 16)} fill="#6b4428" />
          <path d={oval(42.4, 46.6, 3.6, 5, 16)} fill="#8a5a32" />
        </Blob>
      </g>
      <Gloss x={20.2} y={24} rx={2.4} ry={1.2} rot={-40} o={0.85} />
      <Gloss x={18.6} y={34} rx={1.2} ry={3} rot={20} o={0.75} />
      <Twinkle x={51.6} y={14.4} s={4.2} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- lavender */

/** A slim bud spike: buds alternating up a stalk to a tip bud, as one bumpy outline; base (x, y), along `angle`. */
const spike = (x: number, y: number, angle: number, len: number, w: number) => {
  const a = (angle * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const at = (u: number, v: number, r: number) => [x + u * ux - v * uy, y + u * uy + v * ux, r] as const;
  const step = (len - w) / 5;
  const left: Dot[] = [];
  const right: Dot[] = [];
  for (let k = 0; k < 5; k += 1) {
    const wk = w * (1 - 0.08 * k);
    left.push(at(1.6 + k * step, -wk * 0.36, wk * 0.5));
    right.push(at(1.6 + (k + 0.5) * step, wk * 0.36, wk * 0.5));
  }
  return puffs([...left, at(len - w * 0.42, 0, w * 0.44), ...right.reverse()]);
};
const SPIKES = [
  [25.4, 32, -114, 20, 5.6],
  [31.8, 30, -88, 21.4, 5.8],
  [38.2, 32.4, -64, 19.6, 5.6],
] as const;
/** A ribbon loop: from the knot at (x, y) out along `angle`, rounded at the far end. */
const bowLoop = (x: number, y: number, angle: number, len: number, w: number) => {
  const P = frameAt(x, y, angle);
  return `M${P(0, 0)}C${P(len * 0.35, -w * 1.5)} ${P(len * 1.05, -w * 1.2)} ${P(len, 0)}C${P(len * 1.05, w * 1.2)} ${P(len * 0.35, w * 1.5)} ${P(0, 0)}Z`;
};
const RIBBON = { fill: '#fff1dc', shade: '#efd6b2' } as const;
const STEMS =
  'M25.6 32.6 C28 38.4 30.2 42 30.6 46 C30.8 49.6 29.6 53.4 27.6 56.6' +
  'M31.8 30.6 C31.6 36 31.4 41 31.4 46 C31.4 49.8 32 53.4 32.8 57' +
  'M37.8 33 C35.4 38.4 33 42 32.4 46 C32 49.6 33.6 53.2 36.4 56.2';

/** It smells like a long, lovely nap: three slim lavender spikes tied with a cream bow. */
export function LavenderSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d={STEMS} w={4.2} fill="#9cbf86" edge={1.4} />
      {SPIKES.map(([x, y, a, l, w]) => (
        <Blob key={a} d={spike(x, y, a, l, w)} fill="#b49be8" shade="#8f74d6" off={[-1, -1.3]} sw={2.2} />
      ))}
      <Blob d={bowLoop(31.6, 46, 196, 8.4, 2.7) + bowLoop(31.6, 46, -16, 8.4, 2.7)} {...RIBBON} off={[-0.8, -1]} sw={2.1} />
      <Blob d={circle(31.6, 46.2, 2.6)} {...RIBBON} sw={2} />
      <Gloss x={29.8} y={15.6} rx={0.9} ry={2.4} rot={0} o={0.8} />
      <Gloss x={22.4} y={19.6} rx={0.9} ry={2.2} rot={-24} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- pinecone */

// Rows of scales from the stem down to the tip: [y, count, spacing, radius]. The outermost scale of every row
// makes the bumpy outline; inside, each scale shows as a shingle (its lower edge) over the one below.
const CONE_ROWS = [
  [15.6, 2, 7.2, 5],
  [21.2, 3, 7.4, 5.2],
  [27.2, 4, 7, 5],
  [33.2, 3, 7.4, 5.2],
  [39, 3, 6.6, 4.8],
  [44.6, 2, 6.6, 4.6],
  [49.8, 1, 0, 4.2],
] as const;
const scaleDots = (row: (typeof CONE_ROWS)[number], dx = 0, dy = 0): Dot[] => {
  const [y, n, s, r] = row;
  return Array.from({ length: n }, (_, j) => [32 + (j - (n - 1) / 2) * s + dx, y + dy, r] as const);
};
const coneOutline = (dx = 0, dy = 0) => {
  const rows = CONE_ROWS.map((row) => scaleDots(row, dx, dy));
  const right = rows.slice(1, 6).map((r) => r[r.length - 1]!);
  const left = rows.slice(1, 6).map((r) => r[0]!).reverse();
  return puffs([rows[0]![0]!, rows[0]![1]!, ...right, rows[6]![0]!, ...left]);
};
const CONE = coneOutline();
const CONE_SCALES = CONE_ROWS.flatMap((row) => scaleDots(row));
// Shingles: the lower edge of every scale (a U), and a pale lip just inside it where the scale tip catches light.
const CONE_EDGES = CONE_SCALES.map(([x, y, r]) => `M${f(x - r)} ${f(y)}A${f(r)} ${f(r)} 0 0 0 ${f(x + r)} ${f(y)}`).join('');
const CONE_LIPS = CONE_SCALES.map(([x, y, r]) => {
  const k = r - 1.8;
  return `M${f(x - k * 0.78)} ${f(y + k * 0.62)}A${f(k)} ${f(k)} 0 0 0 ${f(x + k * 0.78)} ${f(y + k * 0.62)}`;
}).join('');
const CONE_ROT = 16;

/** Every scale is a tiny door: a brown pinecone, rows of shingled scales, a little pine sprig at the stem. */
export function PineconeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${CONE_ROT} 32 32)`}>
        <Tube d="M35 8 L44.6 5.4 M35 8 L44.4 11.4 M35 8 L41.4 15" w={3.6} fill="#6aa84a" edge={1.1} />
        <Tube d="M32.4 11.6 C32.6 9 33.6 7.4 35.4 6.4" w={4.2} fill="#8a5a32" />
        <Blob d={CONE} fill="#cf8f4f" shade="#a86d38" off={offIn(CONE_ROT, -2.2, -2.8)}>
          <path d={CONE_LIPS} fill="none" stroke="#ebb679" strokeWidth={1.4} strokeLinecap="round" />
          <path d={CONE_EDGES} fill="none" stroke="#7a4e2a" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
      </g>
      <Gloss x={21} y={23.6} rx={1.4} ry={3.4} rot={20} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- hag stone */

// The stone runs clockwise and its hole counter-clockwise, so the hole is cut right through the silhouette (nonzero
// fill): the background shows in it, inside the die-cut rim.
const STONE = soft([
  [13.6, 31],
  [21.4, 14.8],
  [38.6, 11.6],
  [51.8, 22],
  [54.6, 38.6],
  [45, 52.4],
  [25.6, 54.2],
  [12, 45.4],
]);
// A worn, irregular hole near the top (counter-clockwise).
const HOLE_PTS: readonly Pt[] = [
  [33.4, 17.4],
  [25.6, 27.2],
  [36.6, 34.4],
  [43.6, 24.2],
];
const holeAt = (grow: number, dx: number, dy: number) => {
  const cx = HOLE_PTS.reduce((s, q) => s + q[0], 0) / HOLE_PTS.length;
  const cy = HOLE_PTS.reduce((s, q) => s + q[1], 0) / HOLE_PTS.length;
  return soft(HOLE_PTS.map(([x, y]) => [cx + (x - cx) * grow + dx, cy + (y - cy) * grow + dy] as const));
};
const HAG_HOLE = holeAt(1.12, 0, 0);
const HAG_STONE = STONE + HAG_HOLE;
// Through the hole: its inner wall, in shadow along the upper-left (the hole minus itself nudged down-right).
const HAG_TUNNEL = holeAt(1.12, 1.7, 2.1);

/** A wishing stone: smooth blue-grey with a hole worn right through it (look through: the world looks round). */
export function HagStoneSticker(p: StickerProps) {
  const tunnel = useSvgId('hag');
  return (
    <Sticker {...p}>
      <Detail>
        <clipPath id={tunnel}>
          <path d={HAG_HOLE} />
        </clipPath>
        <g clipPath={`url(#${tunnel})`}>
          <path d={HAG_HOLE + HAG_TUNNEL} fill="#a3b2cb" fillRule="evenodd" />
          <path d={HAG_TUNNEL} fill="none" stroke={INK} strokeWidth={1.3} />
        </g>
      </Detail>
      <Blob d={HAG_STONE} fill="#c9d4e6" shade="#a3b2cb" off={[-2.6, -3.2]}>
        {/* the hole's worn wall, in shadow just inside its upper-left edge */}
        <path d={holeAt(1.4, -0.9, -1.1)} fill="#b1bfd6" />
        <path d={holeAt(1.34, 0.5, 0.7)} fill="#c9d4e6" />
        <path d="M12 44.4 C21 40 30 46.8 40 43.2 C46 41 50.4 42.4 54.4 40.2" fill="none" stroke="#eef2fa" strokeWidth={2.4} strokeLinecap="round" />
        <path d={dots([[22.6, 36.4, 1], [44.6, 33.4, 0.9], [31.6, 49.4, 0.9], [48.6, 46.6, 0.8]])} fill="#a3b2cb" />
      </Blob>
      <Gloss x={20.4} y={23.4} rx={3.4} ry={1.7} rot={-40} o={0.9} />
      <Gloss x={15.4} y={31.6} rx={1.1} ry={1.1} o={0.8} />
      <Twinkle x={53.4} y={10.4} s={4.2} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- maple key */

/**
 * One samara from its seed at (x, y) along `angle`: a slim blade with a straight, thick leading edge and the
 * trailing edge swelling toward a rounded tip; `s` = ±1 puts the trailing edge on the lower side.
 */
const samara = (x: number, y: number, angle: number, s: number, k = 0.92) => {
  const P = frameAt(x, y, angle);
  const Q = (u: number, v: number) => P(u * k, v * s * k);
  return {
    wing: `M${Q(2.6, -3)}C${Q(9, -4)} ${Q(18, -4.6)} ${Q(25.4, -4.2)}C${Q(29.6, -4)} ${Q(31.8, -1.4)} ${Q(31.4, 2.2)}C${Q(30.8, 6.2)} ${Q(27.2, 8.4)} ${Q(22.2, 8.4)}C${Q(15.4, 8.4)} ${Q(9.2, 5.6)} ${Q(2.8, 2.8)}Z`,
    veins: `M${Q(5, 0.6)}Q${Q(9.4, 3.2)} ${Q(12.4, 6)}M${Q(5, 0)}Q${Q(12, 3.4)} ${Q(17.8, 7.6)}M${Q(5, -0.8)}Q${Q(15, 2.4)} ${Q(23.4, 7.6)}M${Q(5, -1.6)}Q${Q(18, 0.6)} ${Q(28.8, 4.4)}`,
    edge: `M${Q(4, -2.8)}C${Q(10.4, -3.8)} ${Q(18.4, -4.2)} ${Q(26, -3.8)}`,
  };
};
const MAPLE = [
  [28.4, 42.4, -136, -1],
  [35.6, 42.4, -44, 1],
] as const;

/** Let it go and it twirls all the way down: a pair of maple keys joined in a wide V, honey wings with fine veins. */
export function MapleKeySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 38)">
        <Tube d="M32 44.4 C32 48.4 31.4 51.6 29.6 54.6" w={3.8} fill="#a8754a" />
        {MAPLE.map(([x, y, a, s]) => {
          const k = samara(x, y, a, s);
          return (
            <Blob key={a} d={k.wing} fill="#fbdc9c" shade="#ecb768" off={offIn(-8, -1.4, -1.8)}>
              <path d={k.veins} fill="none" stroke="#dea45a" strokeWidth={1.3} strokeLinecap="round" />
              <path d={k.edge} fill="none" stroke="#c98a46" strokeWidth={2.2} strokeLinecap="round" />
            </Blob>
          );
        })}
        {MAPLE.map(([x, y, a, s]) => (
          <Blob key={`s${a}`} d={oval(x, y, 6.4, 4.8, a)} fill="#dc9a55" shade="#b97a3e" off={offIn(-8, -0.9, -1.2)} sw={2.4}>
            <path d={`M${frameAt(x, y, a)(-3.6, s * 0.4)}Q${frameAt(x, y, a)(0, s * 2.2)} ${frameAt(x, y, a)(3.8, s * 0.6)}`} fill="none" stroke="#b97a3e" strokeWidth={1.3} strokeLinecap="round" />
          </Blob>
        ))}
      </g>
      <Gloss x={14.8} y={31} rx={0.9} ry={3} rot={-54} o={0.75} />
      <Gloss x={25.8} y={40} rx={1.6} ry={1} rot={-30} o={0.8} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- eggshell */

// Half a robin's egg, open side up: the far rim (the pale inside shows above the near rim), zigzag cracks.
const EGG_BOTTOM = 'M13.6 30 C13.6 45 21 55.6 32 55.6 C43 55.6 50.4 45 50.4 30';
const EGG_FAR = 'L47 22.4 L43.6 25.6 L39.6 19.4 L35.6 23.4 L31.6 17.8 L27.6 22.4 L23.6 19.4 L19.6 24 L16.6 22 Z';
const EGG_NEAR = 'L47.8 34.2 L45.4 32 L41.4 36.6 L37.4 33.4 L33.4 38 L29.4 33 L25 37 L21 31.6 L17 34.6 Z';
const EGG_SPECKS = dots([
  [22.4, 42.6, 1.2],
  [27.6, 48.6, 1],
  [35, 44.6, 1.3],
  [41.6, 41, 1],
  [39.4, 50.4, 1.1],
  [18.4, 37.6, 0.9],
  [30, 41.2, 0.8],
  [45.6, 39.6, 0.9],
]);

/** Someone hatched here and flew off singing: half a sky-blue robin's egg, brown speckles, a cracked zigzag rim. */
export function EggshellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 38)">
        <Blob d={EGG_BOTTOM + EGG_FAR} fill="#dff3fc" shade="#bfe2f5" off={offIn(-8, 1.2, 1.4)} />
        <Blob d={EGG_BOTTOM + EGG_NEAR} fill="#8fd3f4" shade="#4fb3e8" off={offIn(-8, -2.4, -3)}>
          <path d={EGG_SPECKS} fill="#a8754a" />
        </Blob>
      </g>
      <Gloss x={19.6} y={40.4} rx={1.5} ry={3.8} rot={14} o={0.8} />
      <Twinkle x={52} y={13.4} s={4.2} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- pencil stub */

// Drawn from the point (u = 0) back to the worn eraser, pointing down to the right.
const STUB_X = 50;
const STUB_Y = 37.6;
const STUB_A = -152;
const SP = frameAt(STUB_X, STUB_Y, STUB_A);
const SXY = frameXY(STUB_X, STUB_Y, STUB_A);
const stub = (pts: readonly Pt[]) => poly(pts, STUB_X, STUB_Y, STUB_A);
// The yellow paint ends in little scallops on the sharpened wood.
const STUB_BODY = `M${SP(24.5, 7.2)}L${SP(11, 7.2)}A2.4 2.4 0 0 1 ${SP(11, 2.4)}A2.4 2.4 0 0 1 ${SP(11, -2.4)}A2.4 2.4 0 0 1 ${SP(11, -7.2)}L${SP(24.5, -7.2)}Z`;
const STUB_ERASER = soft(
  (
    [
      [30, -6.8],
      [34.4, -6.8],
      [36, -3],
      [35.6, 4.2],
      [33.4, 6.8],
      [30, 6.8],
    ] as const
  ).map(([u, v]) => SXY(u, v)),
  0.3,
);

/** Just long enough for one more doodle: a well-used yellow pencil, a worn pink eraser, a fresh loop of line. */
export function PencilStubSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M47.2 41.8 C46.4 46.6 42.4 49.2 39.8 47.6 C37.2 46 39.2 42.6 41.8 44 C44.4 45.6 42.8 50.6 38 52.2 C35.6 53 32.8 52.8 30.4 51.8" w={2} color="#6b7a8f" />
      <Blob d={stub([[0, 0], [11.6, -7.2], [11.6, 7.2]])} fill="#f6d9a8" shade="#e2b97c" off={[-0.6, -0.8]} sw={2.3}>
        <path d={stub([[0, 0], [4.6, -2.9], [4.6, 2.9]])} fill={INK} />
      </Blob>
      <Blob d={STUB_BODY} fill="#ffd23f" shade="#f0b52a" off={[-1, -1.2]}>
        <path d={`M${SP(10, -2.4)}L${SP(25, -2.4)}M${SP(10, 2.4)}L${SP(25, 2.4)}`} stroke="#f0b52a" strokeWidth={1.3} />
      </Blob>
      <Blob d={stub([[24.5, -7.6], [30, -7.6], [30, 7.6], [24.5, 7.6]])} fill="#d7e0ee" shade="#aebbd2" off={[-0.6, -0.8]} sw={2.3}>
        <path d={`M${SP(26.4, -7.6)}L${SP(26.4, 7.6)}M${SP(28.2, -7.6)}L${SP(28.2, 7.6)}`} stroke="#aebbd2" strokeWidth={1.2} />
      </Blob>
      <Blob d={STUB_ERASER} fill="#ff9fbb" shade="#f07aa0" off={[-0.6, -0.8]} sw={2.3} />
      <Gloss x={30.6} y={23.6} rx={1} ry={3.6} rot={62} o={0.8} />
      <Twinkle x={50.4} y={13.4} s={4.2} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ crayon */

// Drawn from the flat end (u = 0) up to the worn tip, pointing up to the right.
const CRAY_X = 18;
const CRAY_Y = 50.6;
const CRAY_A = -50;
const CP = frameAt(CRAY_X, CRAY_Y, CRAY_A);
const CRAY_TIP = frameXY(CRAY_X, CRAY_Y, CRAY_A)(40, -0.2);
const cray = (pts: readonly Pt[]) => poly(pts, CRAY_X, CRAY_Y, CRAY_A);
const CRAY_ZIG = `M${CP(10, 0)}L${CP(11.8, -3)}L${CP(13.6, 0)}L${CP(15.4, -3)}L${CP(17.2, 0)}L${CP(19, -3)}L${CP(20.8, 0)}`;

/** The exact color of a sunset, slightly used: an orange wax crayon in its paper wrapper, the tip worn flat. */
export function CrayonSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob
        d={cray([
          [0, -6.2],
          [30.5, -6.2],
          [39.6, -2.8],
          [41, -0.6],
          [40.2, 2.4],
          [30.5, 6.2],
          [0, 6.2],
        ])}
        fill="#ff9f6b"
        shade="#ef7b48"
        off={[-1.2, -1.5]}
      >
        <path d={oval(CRAY_TIP[0], CRAY_TIP[1], 1.6, 2.8, CRAY_A)} fill="#ffc49a" />
      </Blob>
      <Blob
        d={cray([
          [3.4, -6.9],
          [27, -6.9],
          [27, 6.9],
          [3.4, 6.9],
        ])}
        fill="#ffd3ae"
        shade="#f5ad7c"
        off={[-1, -1.3]}
      >
        <path d={`M${CP(6.6, -7)}L${CP(6.6, 7)}M${CP(23.8, -7)}L${CP(23.8, 7)}`} stroke="#ef7b48" strokeWidth={2.6} />
        <path d={CRAY_ZIG} fill="none" stroke="#ef7b48" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round" />
      </Blob>
      <Gloss x={22.8} y={38.4} rx={1} ry={4.4} rot={40} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- rubber duck */

const DUCK_BODY =
  'M16.6 52 H44.6 C50.8 52 54.6 47.6 54.4 41.8 C54.2 36.8 51 33.2 46.6 32.6 C40.6 31.8 33.2 34.6 26.8 34 C20.6 33.4 15.6 30.6 12 25.8 C9.2 29.6 8.4 35.4 9.2 40.8 C10 46.8 12.4 52 16.6 52 Z';
const DUCK_BEAK = 'M46.8 19.8 C50.4 18 55.2 18.6 56.6 21.6 C57.4 23.6 55.8 25.8 52.6 26.4 C50 26.9 47.6 26.4 46.6 24.6 Z';
const DUCK_WING = 'M38 41.5 C35.6 37 26.4 36 19.6 38.6 C22 44 28.8 47.8 34.4 46.8 C37.4 46.2 38.6 43.8 38 41.5 Z';
const TOY_YELLOW = { fill: '#ffd23f', shade: '#f0b52a' } as const;

/** It floats, that's its whole talent: a bright yellow bath toy, flat bottom, orange beak, one ink-dot eye. */
export function RubberDuckSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={DUCK_BODY} {...TOY_YELLOW}>
        <path d={DUCK_WING} fill="#ffc72e" stroke="#e9a21f" strokeWidth={1.5} strokeLinejoin="round" />
      </Blob>
      <Blob d={circle(37.4, 22.4, 11.6)} {...TOY_YELLOW} off={[-2, -2.4]} />
      <Blob d={DUCK_BEAK} fill="#ff9b3d" shade="#ea7426" off={[-0.8, -1]} sw={2.3}>
        <path d="M47.4 23.4 Q51.6 23.8 56.4 22.6" fill="none" stroke="#d9661f" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Detail>
        <circle cx={40.4} cy={19.6} r={1.7} fill={INK} />
      </Detail>
      <Gloss x={31.6} y={16} rx={2.8} ry={1.6} rot={-40} o={0.9} />
      <Gloss x={15.6} y={37.6} rx={1.3} ry={3} rot={20} o={0.75} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- lace leaf */

// A leaf skeleton along local u (stem at 0, tip at LACE_LEN): cream threads (the leaf's own colour) and, between
// them, little pale-gold openings laid out between the veins, so the net follows the leaf like real lace.
// Leaning the other way from the kit's leaf stamps: stem at the lower right, tip to the upper left.
const LACE_X = 45.4;
const LACE_Y = 49.4;
const LACE_A = -128;
const LP = frameAt(LACE_X, LACE_Y, LACE_A);
const LXY = frameXY(LACE_X, LACE_Y, LACE_A);
const LACE_LEN = 46;
const LACE_C1 = [0.4, 17] as const;
const LACE_C2 = [24, 20] as const;
const LACE_LEAF = `M${LP(0, 0)}C${LP(LACE_C1[0], -LACE_C1[1])} ${LP(LACE_C2[0], -LACE_C2[1])} ${LP(LACE_LEN, 0)}C${LP(LACE_C2[0], LACE_C2[1])} ${LP(LACE_C1[0], LACE_C1[1])} ${LP(0, 0)}Z`;
/** The leaf's half width at u, sampled from its outline curve. */
const laceHalf = (() => {
  const pts: Pt[] = [];
  for (let i = 0; i <= 60; i += 1) {
    const t = i / 60;
    const m = 1 - t;
    pts.push([3 * m * m * t * LACE_C1[0] + 3 * m * t * t * LACE_C2[0] + t * t * t * LACE_LEN, 3 * m * m * t * LACE_C1[1] + 3 * m * t * t * LACE_C2[1]]);
  }
  return (u: number) => {
    for (let i = 1; i < pts.length; i += 1) {
      const [u0, v0] = pts[i - 1]!;
      const [u1, v1] = pts[i]!;
      if (u <= u1) return u1 === u0 ? v1 : v0 + ((v1 - v0) * (u - u0)) / (u1 - u0);
    }
    return 0;
  };
})();
/** Side veins: from the midrib at u out to the margin, angled toward the tip. */
const LACE_VEIN_U = [4.6, 11.2, 17.8, 24.4, 31, 37.4];
const veinEnd = (u: number, s: number): Pt => {
  const e = Math.min(u + 8.6, LACE_LEN - 2);
  return [e, s * Math.max(1.4, laceHalf(e) - 2.2)];
};
/** The openings: each band between two side veins split into two lanes, each lane into roundish cells. */
const LACE_HOLES = (() => {
  let d = '';
  const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const s of [1, -1]) {
    for (let i = 0; i < LACE_VEIN_U.length - 1; i += 1) {
      const a0: Pt = [LACE_VEIN_U[i]!, 0];
      const b0: Pt = [LACE_VEIN_U[i + 1]!, 0];
      const a1 = veinEnd(LACE_VEIN_U[i]!, s);
      const b1 = veinEnd(LACE_VEIN_U[i + 1]!, s);
      const at = (t: number, l: number) => lerp(lerp(a0, a1, t), lerp(b0, b1, t), l);
      const n = Math.max(2, Math.round(Math.hypot(a1[0] - a0[0], a1[1] - a0[1]) / 3.6));
      for (const [l0, l1] of [
        [0, 0.5],
        [0.5, 1],
      ] as const) {
        for (let k = 0; k < n; k += 1) {
          const quad = [at(k / n, l0), at(k / n, l1), at((k + 1) / n, l1), at((k + 1) / n, l0)];
          const cu = quad.reduce((acc, q) => acc + q[0], 0) / 4;
          const cv = quad.reduce((acc, q) => acc + q[1], 0) / 4;
          d += soft(
            quad.map(([u, v]) => LXY(cu + (u - cu) * 0.76, cv + (v - cv) * 0.76)),
            0.5,
          );
        }
      }
    }
  }
  return d;
})();
const LACE_VEINS = LACE_VEIN_U.flatMap((u) => [1, -1].map((s) => `M${LP(u, 0)}L${LP(...veinEnd(u, s))}`)).join('');

/** A leaf that slowly turned into lace: a cream leaf skeleton, midrib and side veins, little openings between. */
export function LaceLeafSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d={`M${LP(-6, -1.4)}Q${LP(-2.6, -0.5)} ${LP(1, 0)}`} w={4.2} fill="#ecc98c" />
      <Blob d={LACE_LEAF} fill="#fff4de" shade="#efd6ae" off={[-2, -2.4]}>
        <path d={LACE_HOLES} fill="#ddb46e" />
        <path d={LACE_VEINS} fill="none" stroke="#fff4de" strokeWidth={1.8} strokeLinecap="round" />
        <path d={`M${LP(0.6, 0)}L${LP(43.4, 0)}`} stroke="#fff4de" strokeWidth={2.8} strokeLinecap="round" />
        <path d={`M${LP(1, 0)}L${LP(42.6, 0)}`} stroke="#e2bd7a" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Gloss x={21.6} y={34.6} rx={1.2} ry={3.8} rot={-38} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ registry */

/** Keyed by FindId; finds.tsx merges this half with part B into FIND_STICKERS. */
export const FIND_ART_A = {
  'blue-marble': BlueMarbleSticker,
  'acorn-cap': AcornCapSticker,
  'speckled-feather': SpeckledFeatherSticker,
  'tiny-key': TinyKeySticker,
  'sea-glass': SeaGlassSticker,
  'poppy-pod': PoppyPodSticker,
  thimble: ThimbleSticker,
  button: ButtonSticker,
  'snail-shell': SnailShellSticker,
  lavender: LavenderSticker,
  pinecone: PineconeSticker,
  'hag-stone': HagStoneSticker,
  'maple-key': MapleKeySticker,
  eggshell: EggshellSticker,
  'pencil-stub': PencilStubSticker,
  crayon: CrayonSticker,
  'rubber-duck': RubberDuckSticker,
  'lace-leaf': LaceLeafSticker,
} as const satisfies Partial<Record<FindId, StickerComponent>>;
