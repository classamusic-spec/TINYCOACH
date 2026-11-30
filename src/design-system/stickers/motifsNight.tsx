/**
 * Stamp motifs, part 3: the night sky (moon, gold star, pearly star, shooting star, ringed planet).
 * Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Sticker, Tube, circle, crescent, sparkle, useSvgId, type StickerComponent, type StickerProps } from './core';

/** The clip id for the half of a ring that passes in front. */
const useFrontClip = () => useSvgId('front');

const f = (n: number) => Number(n.toFixed(2));

/**
 * A chubby star: the n points (radius R, inner radius r) are rounded off `round` units back from each tip and
 * `inner` units into each notch, so the silhouette reads soft and kawaii.
 */
export function softStar(cx: number, cy: number, R: number, r: number, n = 5, rot = -90, round = 3.2, inner = 1.4): string {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = ((rot + (i * 180) / n) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
  });
  let d = '';
  pts.forEach(([x, y], i) => {
    const [px, py] = pts[(i + pts.length - 1) % pts.length]!;
    const [nx, ny] = pts[(i + 1) % pts.length]!;
    const t = i % 2 ? inner : round;
    const l1 = Math.hypot(px - x, py - y);
    const l2 = Math.hypot(nx - x, ny - y);
    d += `${i ? 'L' : 'M'}${f(x + ((px - x) / l1) * t)} ${f(y + ((py - y) / l1) * t)}Q${f(x)} ${f(y)} ${f(x + ((nx - x) / l2) * t)} ${f(y + ((ny - y) / l2) * t)}`;
  });
  return `${d}Z`;
}

/** A tiny kawaii face (art pass only): eyes `gap` apart from the middle, a small smile and blush; turned by `rot`. */
export function TinyFace({
  x,
  y,
  gap = 4,
  eyes = 'open',
  rot = 0,
  blush = '#ffb2a8',
  ink = INK,
}: {
  x: number;
  y: number;
  gap?: number;
  eyes?: 'open' | 'sleepy' | 'happy';
  rot?: number;
  blush?: string;
  ink?: string;
}) {
  const line = { fill: 'none', stroke: ink, strokeWidth: 1.3, strokeLinecap: 'round' as const };
  return (
    <Detail>
      <g transform={`translate(${x} ${y}) rotate(${rot})`}>
        {[-1, 1].map((sd) => (
          <g key={sd}>
            {eyes === 'open' && <circle cx={sd * gap} cy={0} r={1.45} fill={ink} />}
            {eyes === 'sleepy' && <path d={`M${sd * gap - 1.9} -0.5Q${sd * gap} 1.6 ${sd * gap + 1.9} -0.5`} {...line} />}
            {eyes === 'happy' && <path d={`M${sd * gap - 1.8} 0.7Q${sd * gap} -1.5 ${sd * gap + 1.8} 0.7`} {...line} />}
            <ellipse cx={sd * (gap + 2.3)} cy={2.7} rx={1.8} ry={1.05} fill={blush} />
          </g>
        ))}
        <path d="M-1.5 2.3Q0 3.8 1.5 2.3" {...line} />
      </g>
    </Detail>
  );
}

/* ------------------------------------------------------------------- moon */

const MOON = crescent(31, 31, 24, 15, 17.5, -60);

export function MoonSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={softStar(46.5, 15, 7.2, 3.5, 5, -84, 1.6, 0.8)} fill="#fff6c8" shade="#f5d77a" off={[-0.9, -1.1]} sw={1.8} />
      <Blob d={MOON} fill="#ffe9a0" shade="#f5c84a" off={[-2.2, -2.6]}>
        <circle cx={40.5} cy={47.5} r={2.4} fill="#f7d77e" />
        <circle cx={48.5} cy={39} r={1.7} fill="#f7d77e" />
      </Blob>
      <TinyFace x={24.6} y={41.6} gap={4.4} eyes="sleepy" rot={30} />
      <Gloss x={12.6} y={25} rx={1.7} ry={4.6} rot={28} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ stars */

const STAR = softStar(32, 34, 24.5, 13.2, 5, -90, 3.4, 1.4);

export function StarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={sparkle(52, 11.5, 4.6)} fill="#fff6c8" sw={1.6} />
      <Blob d={STAR} fill="#ffd23f" shade="#f5b829" />
      <TinyFace x={32} y={34} gap={4.6} />
      <Gloss x={29.6} y={18} rx={1.4} ry={3.8} rot={28} o={0.85} />
      <Gloss x={16} y={28.4} rx={2.2} ry={1.1} rot={-8} o={0.7} />
    </Sticker>
  );
}

/** Pearly star: each arm cut in two facets (the clockwise half a touch lilac), like a little mirror-ball star. */
export function StarWhiteSticker(p: StickerProps) {
  const cx = 32;
  const cy = 34;
  const tip = (i: number, rr: number) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    return `${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`;
  };
  return (
    <Sticker {...p}>
      <Blob d={sparkle(52, 11.5, 4.6)} fill="#e6dcff" sw={1.6} />
      <Blob d={sparkle(10.5, 47, 3.4)} fill="#fff6c8" sw={1.5} />
      <Blob d={STAR} fill="#fffaf0" shade="#d9dcf5">
        <g fill="#e9e8f8">
          {[0, 2, 4, 6, 8].map((i) => (
            <path key={i} d={`M${cx} ${cy}L${tip(i, 26)}L${tip(i + 1, 13.2)}Z`} />
          ))}
        </g>
        <path d={STAR} fill="none" stroke="#fff" strokeWidth={1.4} opacity={0.6} transform="translate(-0.9 -1.1)" />
      </Blob>
      <Detail>
        <path d={sparkle(32, 33.5, 3.2)} fill="#c9c3ee" />
      </Detail>
      <Gloss x={29.6} y={18} rx={1.4} ry={3.8} rot={28} o={0.95} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- shooting star */

type Pt = readonly [number, number];

/**
 * A tapered, curved trail along the quadratic p0 → p1 → p2, `w0` wide at p0 and `w1` at p2: its outline and
 * `k` equal strips across it (from the left of the direction of travel to the right).
 */
function trail(p0: Pt, p1: Pt, p2: Pt, w0: number, w1: number, k: number, n = 22) {
  const rows = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const x = u * u * p0[0] + 2 * u * t * p1[0] + t * t * p2[0];
    const y = u * u * p0[1] + 2 * u * t * p1[1] + t * t * p2[1];
    const dx = 2 * u * (p1[0] - p0[0]) + 2 * t * (p2[0] - p1[0]);
    const dy = 2 * u * (p1[1] - p0[1]) + 2 * t * (p2[1] - p1[1]);
    const l = Math.hypot(dx, dy) || 1;
    const w = w0 + (w1 - w0) * Math.pow(t, 0.85);
    return { x, y, nx: -dy / l, ny: dx / l, w };
  });
  const side = (s: number) => rows.map((r) => `${f(r.x + r.nx * r.w * s)} ${f(r.y + r.ny * r.w * s)}`);
  const strip = (a: number, b: number) => `M${side(a).join('L')}L${side(b).reverse().join('L')}Z`;
  return {
    outline: strip(-0.5, 0.5),
    strips: Array.from({ length: k }, (_, j) => strip(-0.5 + j / k, -0.5 + (j + 1) / k)),
  };
}

const COMET = trail([6.5, 49.5], [21, 47.5], [38, 26], 3.2, 19.5, 3);
const COMET_STAR = softStar(39.5, 24, 16, 8.9, 5, -78, 2.8, 1.2);

export function ShootingStarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={sparkle(15, 26, 4.2)} fill="#fff6c8" sw={1.6} />
      <Blob d={sparkle(52.5, 46, 3.4)} fill="#e6dcff" sw={1.5} />
      <Blob d={COMET.outline} fill="#f9a8c0" sw={2.4}>
        {['#ffb98a', '#f9a8c0', '#b9a3ee'].map((c, i) => (
          <path key={c} d={COMET.strips[i]} fill={c} />
        ))}
        <circle cx={21} cy={44.6} r={1.1} fill="#fff" opacity={0.85} />
        <circle cx={28.5} cy={37.8} r={0.9} fill="#fff" opacity={0.8} />
      </Blob>
      <Blob d={COMET_STAR} fill="#ffd23f" shade="#f5b829" off={[-1.6, -2]} />
      <TinyFace x={39.9} y={24.6} gap={3.5} eyes="happy" rot={10} />
      <Gloss x={40.4} y={13.8} rx={1} ry={2.7} rot={40} o={0.85} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- planet */

const RING = 'M6.5 34A25.5 8.4 0 1 1 57.5 34A25.5 8.4 0 1 1 6.5 34Z';
const RING_TURN = 'rotate(-16 32 34)';

export function PlanetSticker(p: StickerProps) {
  const front = useFrontClip();
  return (
    <Sticker {...p}>
      <g transform={RING_TURN}>
        <Tube d={RING} w={7.2} fill="#c9b5f5" />
      </g>
      <Blob d={circle(32, 32.5, 16.5)} fill="#f8c49a" shade="#eb9d72">
        <path d="M14 30.5 Q32 37 50 27.5" fill="none" stroke="#f2ad84" strokeWidth={3.2} strokeLinecap="round" />
        <circle cx={37.5} cy={22.5} r={2.6} fill="#fbd9bc" />
        <circle cx={25.5} cy={41} r={1.9} fill="#efa47c" />
      </Blob>
      <Detail>
        <g transform={RING_TURN}>
          <clipPath id={front}>
            <rect x={0} y={34} width={64} height={30} />
          </clipPath>
          <g clipPath={`url(#${front})`}>
            <Tube d={RING} w={7.2} fill="#c9b5f5" />
            <path d="M12 38.6 Q32 45.6 52 38.6" fill="none" stroke="#e6dcfb" strokeWidth={1.2} strokeLinecap="round" />
          </g>
        </g>
      </Detail>
      <Gloss x={24.6} y={23.6} rx={3.4} ry={2} rot={-38} />
    </Sticker>
  );
}

/** Keyed by PostcardStamp. */
export const NIGHT_STAMPS = {
  moon: MoonSticker,
  star: StarSticker,
  'star-white': StarWhiteSticker,
  'shooting-star': ShootingStarSticker,
  planet: PlanetSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
