/**
 * Postcard scenes — the picture side of a Sunbeam postcard, one per set (original art). A 200×100 inline SVG that
 * fills its box (`xMidYMid slice`): the card's postage stamp sits over the centre, the "Sunbeam post" label top
 * right and the progress pill bottom left, so the interest lives in the left and right thirds and along the
 * horizon, with key pieces kept within x 24–176 (narrow boxes crop the sides). Printed art: the same colours in
 * light and dark mode. Same language as the place badges (places.tsx). Asset names: ui__scene__{set}.
 */
import type { CSSProperties, ReactNode } from 'react';
import type { PostcardSetId } from '@/game/rules/postcards';
import { Blob, INK, Tube, bloom, crescent, ellipse, leaf, poly, puffs, sparkle, star, useSvgId } from './core';

export type SceneProps = { className?: string; style?: CSSProperties };
export type SceneComponent = (p: SceneProps) => ReactNode;

const f = (n: number) => Number(n.toFixed(2));
const ink = (w = 1.5) => ({ stroke: INK, strokeWidth: w, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const });

function Scene({ className, style, children }: SceneProps & { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 200 100"
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
      className={className}
      style={style}
      aria-hidden
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** Full-bleed vertical gradient (the sky of every scene). */
function Backdrop({ stops }: { stops: readonly (readonly [number, string])[] }) {
  const id = useSvgId('bg');
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {stops.map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect x={-2} y={-2} width={204} height={104} fill={`url(#${id})`} />
    </>
  );
}

/** A puffy cloud outline centred at (x, y); `s` scales the ~35-unit-wide base shape. */
function cloud(x: number, y: number, s: number): string {
  return puffs(
    (
      [
        [-12, 2.5, 5.2],
        [-7, -3, 6.5],
        [1, -6, 7.5],
        [9, -2.5, 6.2],
        [13, 2.8, 4.6],
        [6, 5.2, 5.2],
        [-3, 5.6, 5.6],
      ] as const
    ).map(([u, v, r]) => [x + u * s, y + v * s, r * s] as const),
  );
}

/** A round tree canopy: a ring of puffs. */
function canopy(x: number, y: number, r: number, n = 7): string {
  return puffs(
    Array.from({ length: n }, (_, i) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
      return [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.56] as const;
    }),
  );
}

/** A row of soft bumps along `y` (bushes, a far tree line). */
function scallops(x0: number, x1: number, y: number, n: number, h: number, seed = 0): string {
  const w = (x1 - x0) / n;
  let d = `M${f(x0)} ${f(y + 30)}V${f(y)}`;
  for (let i = 0; i < n; i += 1) {
    const xa = x0 + i * w;
    const xb = xa + w;
    const hh = h * (0.78 + 0.22 * Math.sin(i * 2.3 + seed));
    d += `C${f(xa + w * 0.04)} ${f(y - hh)} ${f(xb - w * 0.04)} ${f(y - hh)} ${f(xb)} ${f(y)}`;
  }
  return `${d}V${f(y + 30)}Z`;
}

/** A tiny five-petal lawn flower. */
function Floret({ x, y, r = 2.4, petal, center = '#ffd23f' }: { x: number; y: number; r?: number; petal: string; center?: string }) {
  return (
    <g>
      <path d={bloom(x, y, r)} fill={petal} {...ink(0.9)} />
      <circle cx={x} cy={y} r={r * 0.32} fill={center} />
    </g>
  );
}

/** A small round tree on a trunk (base at x, ground y). */
function RoundTree({ x, ground, top, r, fill, shade, trunk = '#a8754a', fruit }: { x: number; ground: number; top: number; r: number; fill: string; shade: string; trunk?: string; fruit?: string }) {
  const cy = top + r * 0.95;
  return (
    <g>
      <Tube d={`M${x} ${ground} V${f(cy + r * 0.4)}`} w={Math.max(3.6, r * 0.34)} fill={trunk} edge={1.25} />
      <Blob d={canopy(x, cy, r)} fill={fill} shade={shade} off={[-1.2, -1.6]} sw={1.5}>
        {fruit && (
          <g fill={fruit}>
            <circle cx={x - r * 0.42} cy={cy + r * 0.12} r={r * 0.11} />
            <circle cx={x + r * 0.3} cy={cy - r * 0.28} r={r * 0.11} />
            <circle cx={x + r * 0.5} cy={cy + r * 0.3} r={r * 0.1} />
          </g>
        )}
        <ellipse cx={x - r * 0.4} cy={cy - r * 0.45} rx={r * 0.24} ry={r * 0.13} transform={`rotate(-35 ${f(x - r * 0.4)} ${f(cy - r * 0.45)})`} fill="#fff" opacity={0.55} />
      </Blob>
    </g>
  );
}

/* ------------------------------------------------------------------ meadow */

export function MeadowScene(p: SceneProps) {
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#9fd6f7'], [0.72, '#e4f6ff']]} />
      {/* sun, upper left */}
      <circle cx={31} cy={21} r={16} fill="#fffbe6" opacity={0.6} />
      <circle cx={31} cy={21} r={11.5} fill="#fff4c2" opacity={0.7} />
      <circle cx={31} cy={21} r={7.6} fill="#ffd23f" {...ink(1.5)} />
      <circle cx={28.6} cy={18.6} r={2.2} fill="#fff6c8" />
      <Blob d={cloud(64, 15, 0.56)} fill="#ffffff" shade="#e1edf8" off={[-0.8, -1.2]} sw={1.4} />
      <Blob d={cloud(146, 28, 0.56)} fill="#ffffff" shade="#e1edf8" off={[-0.8, -1.2]} sw={1.4} />
      {/* far hill with a cottage */}
      <path d="M-2 61 C20 52 44 52 64 57 C84 52 104 51 124 55 C144 48 172 47 202 55 V102 H-2 Z" fill="#c4ea9a" {...ink(1.3)} />
      <g>
        <path d="M149.6 47 H162.4 V55.6 H149.6 Z" fill="#fff1dc" {...ink(1.2)} />
        <path d="M147.4 47.8 L156 40.2 L164.6 47.8 Z" fill="#f2615a" {...ink(1.2)} />
        <rect x={154.7} y={50.6} width={2.8} height={4.8} rx={0.8} fill="#a8754a" />
        <rect x={151.4} y={48.8} width={2.3} height={2.2} rx={0.4} fill="#ffe27a" />
        <rect x={158.6} y={48.8} width={2.3} height={2.2} rx={0.4} fill="#ffe27a" />
      </g>
      {/* middle hill, a fence and two round trees */}
      <path d="M-2 70 C24 62 48 62 70 68 C96 62 128 62 150 67 C168 62 186 62 202 66 V102 H-2 Z" fill="#a8db7a" {...ink(1.4)} />
      {/* a little picket fence */}
      <Tube d="M127.5 61.2 H148.5" w={2.5} fill="#fff1dc" edge={0.8} />
      <Tube d="M127.5 64.8 H148.5" w={2.5} fill="#fff1dc" edge={0.8} />
      {[129.5, 136.4, 143.3].map((x) => (
        <path key={x} d={`M${x - 1.5} 67.6 V58.4 L${x} 56.4 L${x + 1.5} 58.4 V67.6 Z`} fill="#fff6e8" {...ink(1.05)} />
      ))}
      <RoundTree x={44} ground={66} top={29} r={13.5} fill="#6cb04a" shade="#4f9a3a" fruit="#f2615a" />
      <RoundTree x={181} ground={64} top={41} r={9.5} fill="#7cc15a" shade="#5a9f3f" />
      {/* front hill with flowers */}
      <path d="M-2 84 C30 76 70 77 100 81 C130 77 170 76 202 81 V102 H-2 Z" fill="#7bc043" {...ink(1.5)} />
      <path d="M128 83 Q150 79 174 80" fill="none" stroke="#a8db7a" strokeWidth={1.5} strokeLinecap="round" />
      <Floret x={17} y={74} petal="#ffb3c7" />
      <Floret x={30} y={77.5} r={2} petal="#fff6dc" />
      <Floret x={60} y={73} r={2.1} petal="#ffd23f" center="#f5a83a" />
      <Floret x={138} y={89} petal="#ffb3c7" />
      <Floret x={152} y={93} r={2.1} petal="#fff6dc" />
      <Floret x={167} y={87.5} r={2.2} petal="#c3a6f0" />
      <Floret x={184} y={91} petal="#ffd23f" center="#f5a83a" />
      <Floret x={88} y={90} r={2} petal="#fff6dc" />
    </Scene>
  );
}

/* -------------------------------------------------------------------- pond */

/** A lily pad: an ellipse with a notch toward `notch` degrees. */
function pad(cx: number, cy: number, rx: number, ry: number, notch: number): string {
  const P = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${f(cx + Math.cos(a) * rx)} ${f(cy + Math.sin(a) * ry)}`;
  };
  return `M${f(cx)} ${f(cy)}L${P(notch - 17)}A${f(rx)} ${f(ry)} 0 1 0 ${P(notch + 17)}Z`;
}

function Reed({ x, y, h, lean = 0, head = false }: { x: number; y: number; h: number; lean?: number; head?: boolean }) {
  const tx = x + lean;
  const ty = y - h;
  return (
    <g>
      <Tube d={`M${x} ${y} Q${f(x + lean * 0.2)} ${f(y - h * 0.6)} ${f(tx)} ${f(ty)}`} w={2.8} fill="#6cb04a" edge={0.95} />
      {head && (
        <>
          <path d={`M${f(tx)} ${f(ty - 5.2)} V${f(ty - 8.6)}`} stroke={INK} strokeWidth={1.1} strokeLinecap="round" />
          <rect x={f(tx - 1.9)} y={f(ty - 5.6)} width={3.8} height={9.6} rx={1.9} fill="#a8754a" {...ink(1.1)} />
        </>
      )}
    </g>
  );
}

export function PondScene(p: SceneProps) {
  const water = useSvgId('water');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#cdeefb'], [0.4, '#eef9ff']]} />
      <defs>
        <linearGradient id={water} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8fd3f4" />
          <stop offset="1" stopColor="#5fb8e0" />
        </linearGradient>
      </defs>
      {/* far bank: a soft line of bushes */}
      <path d={scallops(-8, 208, 38, 10, 10)} fill="#8fcf6a" {...ink(1.3)} />
      <path d={scallops(10, 190, 41, 7, 5, 1.4)} fill="#a8db7a" {...ink(1.2)} />
      {/* the pond */}
      <path d="M-4 44 C40 42 160 42 204 44 V104 H-4 Z" fill={`url(#${water})`} {...ink(1.4)} />
      <g fill="none" stroke="#c9eefc" strokeWidth={1.3} strokeLinecap="round">
        <path d="M70 50 H88 M112 49 H124 M96 96 H118" />
        <path d="M58 88 H66" opacity={0.7} />
      </g>
      {/* ripples round the pads */}
      <g fill="none" stroke="#e9f9ff" strokeWidth={1} strokeLinecap="round" opacity={0.85}>
        <ellipse cx={48} cy={61.5} rx={14} ry={4.8} strokeDasharray="7 5" />
        <ellipse cx={147} cy={60} rx={15} ry={5.2} strokeDasharray="7 5" />
      </g>
      {/* lily pads and a pink lily */}
      <Blob d={pad(48, 60, 9.5, 3.6, 15)} fill="#7bc043" shade="#5f9e3e" off={[-0.6, -1]} sw={1.3}>
        <path d="M48 60 L41 58.4 M48 60 L44 62.8" stroke="#5f9e3e" strokeWidth={0.9} strokeLinecap="round" />
      </Blob>
      <Blob d={pad(63, 73.5, 6.6, 2.5, 200)} fill="#8cc65a" shade="#6aa84a" off={[-0.5, -0.8]} sw={1.2} />
      <Blob d={pad(147, 58.5, 10.5, 3.9, 160)} fill="#7bc043" shade="#5f9e3e" off={[-0.6, -1]} sw={1.3} />
      <Blob d={pad(165, 72, 7.5, 2.8, 30)} fill="#8cc65a" shade="#6aa84a" off={[-0.5, -0.8]} sw={1.2} />
      <Blob d={bloom(149.5, 55, 5.6, 6, -90, 0.42, 0.6)} fill="#ffc2d4" shade="#f28fab" off={[-0.5, -0.7]} sw={1.2} />
      <circle cx={149.5} cy={55} r={1.7} fill="#ffd23f" {...ink(0.8)} />
      {/* stepping stones toward the right bank */}
      <Blob d="M128 92.5 a6.6 2.7 0 1 0 13.2 0 a6.6 2.7 0 1 0 -13.2 0Z" fill="#d3dae3" shade="#a9b6c5" off={[-0.6, -0.9]} sw={1.3} />
      <Blob d="M143 84.5 a6.2 2.6 0 1 0 12.4 0 a6.2 2.6 0 1 0 -12.4 0Z" fill="#d3dae3" shade="#a9b6c5" off={[-0.6, -0.9]} sw={1.3} />
      <Blob d="M158.5 91.5 a6.4 2.7 0 1 0 12.8 0 a6.4 2.7 0 1 0 -12.8 0Z" fill="#d3dae3" shade="#a9b6c5" off={[-0.6, -0.9]} sw={1.3} />
      {/* left bank with cattails */}
      <Reed x={11} y={62} h={24} lean={-3} />
      <Reed x={18} y={64} h={31} lean={1} head />
      <Reed x={26} y={66} h={22} lean={4} head />
      <Reed x={31} y={70} h={15} lean={6} />
      <Blob d="M-4 58 C10 56 24 60 32 68 C38 75 36 88 30 104 H-4 Z" fill="#8fcf5a" shade="#6cb04a" off={[-1, -1.4]} sw={1.5} />
      {/* right bank */}
      <Reed x={186} y={64} h={26} lean={-4} head />
      <Reed x={193} y={63} h={20} lean={2} />
      <Reed x={180} y={67} h={16} lean={-6} />
      <Blob d="M204 61 C192 60 180 63 173 71 C167 78 169 90 175 104 H204 Z" fill="#8fcf5a" shade="#6cb04a" off={[-1, -1.4]} sw={1.5} />
      <Floret x={186} y={80} r={2.2} petal="#fff6dc" />
      <Floret x={14} y={70} r={2} petal="#ffb3c7" />
      {[
        [66, 52, 1.9],
        [124, 67, 1.5],
        [176, 50, 1.7],
      ].map(([x, y, s]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

/* --------------------------------------------------------------------- sky */

const RAINBOW = ['#ffb3bd', '#ffd39a', '#fff2a0', '#bdf0c4', '#b3dcff'] as const;

/** A pastel rainbow arch centred on (cx, cy): bands from `r` inward. */
function Rainbow({ cx, cy, r, band, colors = RAINBOW, opacity = 0.8 }: { cx: number; cy: number; r: number; band: number; colors?: readonly string[]; opacity?: number }) {
  return (
    <g fill="none" opacity={opacity}>
      {colors.map((c, i) => {
        const rr = r - i * band;
        return <path key={c} d={`M${f(cx - rr)} ${cy} A${f(rr)} ${f(rr)} 0 0 1 ${f(cx + rr)} ${cy}`} stroke={c} strokeWidth={band + 0.4} />;
      })}
    </g>
  );
}

const ISLAND_EARTH = 'M29 47 C30 54 36 61 44 66.5 C52 61 58 54 59 47 Z';
const ISLAND_GRASS = 'M27.4 47.2 C28 42.6 35 40.4 44 40.4 C53 40.4 60 42.6 60.6 47.2 C55 49.6 50 48.8 44 49.4 C38 48.8 33 49.6 27.4 47.2 Z';
const BALLOON = 'M164 29.5 C172.2 29.5 177.4 35.6 177.4 42.8 C177.4 49.8 171.4 54.6 167.4 58.2 H160.6 C156.6 54.6 150.6 49.8 150.6 42.8 C150.6 35.6 155.8 29.5 164 29.5 Z';

function Bird({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <path
      d={`M${f(x - 3.2 * s)} ${f(y - 1.2 * s)} Q${f(x - 1.6 * s)} ${f(y - 2.8 * s)} ${x} ${y} Q${f(x + 1.6 * s)} ${f(y - 2.8 * s)} ${f(x + 3.2 * s)} ${f(y - 1.2 * s)}`}
      fill="none"
      stroke={INK}
      strokeWidth={1.25}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

export function SkyScene(p: SceneProps) {
  const glow = useSvgId('dawn');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#bfe4fb'], [0.62, '#fde9e0'], [1, '#ffe6d6']]} />
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff6dc" stopOpacity={0.95} />
          <stop offset="1" stopColor="#fff6dc" stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={100} cy={92} rx={78} ry={46} fill={`url(#${glow})`} />
      <Rainbow cx={100} cy={102} r={80} band={4.4} />
      <Blob d={cloud(76, 27, 0.48)} fill="#ffffff" shade="#e6edf8" off={[-0.7, -1]} sw={1.3} />
      {/* a floating island with a round tree */}
      <Blob d={ISLAND_EARTH} fill="#dcae7c" shade="#b98656" off={[-1.2, -1.2]} sw={1.5}>
        <path d="M36 53 Q40 55 43 53.6 M47 57 Q50 58 52 56.6" fill="none" stroke="#b98656" strokeWidth={1} strokeLinecap="round" />
      </Blob>
      <RoundTree x={51} ground={45} top={26.5} r={8.4} fill="#7cc15a" shade="#5a9f3f" />
      <Blob d={ISLAND_GRASS} fill="#8fcf5a" shade="#6cb04a" off={[-0.8, -1.2]} sw={1.5} />
      <Floret x={36.5} y={44.2} r={1.9} petal="#ffb3c7" />
      <Blob d="M33.6 72.4 l2.4 -1.6 l2.2 1.4 l-0.6 2.4 l-2.6 0.6 Z" fill="#dcae7c" sw={1.1} />
      <Blob d="M50.2 75.6 l1.8 -1.2 l1.6 1 l-0.4 1.8 l-2 0.4 Z" fill="#dcae7c" sw={1} />
      {/* a little hot-air balloon */}
      <Line2 d="M161.2 58.2 L161.6 63.8 M166.8 58.2 L166.4 63.8" />
      <Blob d={BALLOON} fill="#ff9fb0" shade="#ef7f97" off={[-1.6, -1.4]} sw={1.5}>
        <path d="M159.8 30.4 C156 38 156.4 50 161.6 58.4 H166.4 C171.6 50 172 38 168.2 30.4 Z" fill="#fff4e6" />
        <path d="M162.4 29.8 C161 38 161.4 50 163.2 58.4 H164.8 C166.6 50 167 38 165.6 29.8 Z" fill="#ff9fb0" />
        <ellipse cx={156.4} cy={37.4} rx={1.6} ry={3.6} transform="rotate(22 156.4 37.4)" fill="#fff" opacity={0.75} />
      </Blob>
      <Blob d="M159.6 63.6 H168.4 L167.6 69.4 Q164 70.6 160.4 69.4 Z" fill="#d6a46c" shade="#b98656" off={[-0.6, -0.8]} sw={1.3}>
        <path d="M159.8 66.2 H168.2" stroke="#b98656" strokeWidth={0.9} />
      </Blob>
      <Bird x={134} y={27} />
      <Bird x={143.5} y={34.5} s={0.8} />
      {/* a sea of clouds along the bottom */}
      <Blob d={cloud(100, 98, 1.25)} fill="#ffffff" shade="#e6edf8" off={[-1.2, -1.6]} sw={1.5} />
      <Blob d={cloud(18, 88, 0.95)} fill="#ffffff" shade="#e6edf8" off={[-1.2, -1.6]} sw={1.5} />
      <Blob d={cloud(186, 86, 0.95)} fill="#ffffff" shade="#e6edf8" off={[-1.2, -1.6]} sw={1.5} />
      <Blob d={cloud(57, 95, 1.1)} fill="#ffffff" shade="#e6edf8" off={[-1.2, -1.6]} sw={1.5} />
      <Blob d={cloud(146, 94, 1.15)} fill="#ffffff" shade="#e6edf8" off={[-1.2, -1.6]} sw={1.5} />
      {[
        [20, 24, 1.9],
        [126, 52, 1.6],
        [188, 26, 1.7],
      ].map(([x, y, s]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

/** A thin ink line (ropes, strings). */
function Line2({ d, w = 1.1 }: { d: string; w?: number }) {
  return <path d={d} fill="none" stroke={INK} strokeWidth={w} strokeLinecap="round" />;
}

/* ------------------------------------------------------------------- honey */

/** A puffy "cookie" bloom: one ink line round the petals, a soft inner ring, a honey centre. */
function CookieBloom({ x, y, r, petal, rim, n = 5, rot = -90 }: { x: number; y: number; r: number; petal: string; rim: string; n?: number; rot?: number }) {
  return (
    <g>
      <Blob d={bloom(x, y, r, n, rot)} fill={petal} shade={rim} off={[-r * 0.07, -r * 0.1]} sw={1.5}>
        <path d={bloom(x, y, r * 0.62, n, rot)} fill="none" stroke={rim} strokeWidth={1.1} opacity={0.55} />
        <ellipse cx={x - r * 0.42} cy={y - r * 0.5} rx={r * 0.16} ry={r * 0.09} transform={`rotate(-35 ${f(x - r * 0.42)} ${f(y - r * 0.5)})`} fill="#fff" opacity={0.7} />
      </Blob>
      <circle cx={x} cy={y} r={r * 0.3} fill="#ffd63c" {...ink(1.2)} />
      <circle cx={x - r * 0.09} cy={y - r * 0.09} r={r * 0.09} fill="#fff6c8" />
    </g>
  );
}

/** A tall green stalk with gold leaves, from the ground up to a bloom. */
function Stalk({ d, leaves }: { d: string; leaves: readonly (readonly [number, number, number, number])[] }) {
  return (
    <g>
      <Tube d={d} w={3.6} fill="#8cc65a" edge={1.1} />
      {leaves.map(([x, y, a, len]) => (
        <Blob key={`${x}-${y}`} d={leaf(x, y, a, len, len * 0.27)} fill="#fbc624" shade="#e2a325" off={[-0.6, -0.8]} sw={1.3} />
      ))}
    </g>
  );
}

/** A drifting petal (a soft teardrop, no ink: it is far away). */
function Petal({ x, y, rot, c, edge }: { x: number; y: number; rot: number; c: string; edge: string }) {
  return (
    <path
      d={`M${x - 3} ${y} C${x - 1.6} ${y - 2.2} ${x + 1.8} ${y - 2} ${x + 3} ${y} C${x + 1.8} ${y + 1.4} ${x - 1.6} ${y + 1.6} ${x - 3} ${y} Z`}
      transform={`rotate(${rot} ${x} ${y})`}
      fill={c}
      stroke={edge}
      strokeWidth={0.7}
    />
  );
}

export function HoneyScene(p: SceneProps) {
  const glow = useSvgId('honeyglow');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#ffd273'], [0.85, '#fff2cf']]} />
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fffbea" stopOpacity={0.95} />
          <stop offset="0.55" stopColor="#fff6d6" stopOpacity={0.55} />
          <stop offset="1" stopColor="#fff6d6" stopOpacity={0} />
        </radialGradient>
      </defs>
      <ellipse cx={100} cy={40} rx={70} ry={52} fill={`url(#${glow})`} />
      <path d="M-2 74 C30 68 60 69 90 72 C120 68 160 67 202 72 V102 H-2 Z" fill="#dbe98e" {...ink(1.3)} />
      <Stalk d="M36 86 C37 72 34 60 34 48" leaves={[[35.4, 70, -152, 13], [35, 62, -28, 12]]} />
      <Stalk d="M61 88 C61 80 60 72 60 66" leaves={[[60.6, 79, -30, 9.5]]} />
      <Stalk d="M163 88 C164 72 163 58 164 46" leaves={[[163.6, 72, -28, 13], [163.4, 64, -150, 12]]} />
      <Stalk d="M141 90 C141 82 141 74 141 66" leaves={[[141, 80, -150, 9.5]]} />
      <Floret x={16} y={76} r={2.2} petal="#f38d9a" />
      <Floret x={80} y={77.5} r={2} petal="#fff6dc" />
      <Floret x={118} y={76} r={2} petal="#82d9f4" />
      <path d="M-2 86 C40 80 80 81 110 84 C140 81 175 80 202 84 V102 H-2 Z" fill="#c9e07a" {...ink(1.4)} />
      <CookieBloom x={34} y={34} r={15} petal="#fff6dc" rim="#e8cf90" />
      <CookieBloom x={60.5} y={57.5} r={9.6} petal="#f38d9a" rim="#d8607a" rot={-80} />
      <CookieBloom x={164} y={33.5} r={13.4} petal="#a47bca" rim="#7a52a8" rot={-100} />
      <CookieBloom x={141} y={58} r={8.8} petal="#82d9f4" rim="#3aa6d6" />
      <Floret x={124} y={92} r={2.1} petal="#a47bca" />
      <Floret x={150} y={91.5} r={2.3} petal="#fff6dc" />
      <Floret x={174} y={94} r={2.2} petal="#f38d9a" />
      <Floret x={191} y={88.5} r={2.1} petal="#82d9f4" />
      <Petal x={58} y={14} rot={-30} c="#f6a0ad" edge="#d8607a" />
      <Petal x={82} y={22} rot={20} c="#fffaf0" edge="#e0c27a" />
      <Petal x={110} y={9} rot={-15} c="#9fe0f5" edge="#3aa6d6" />
      <Petal x={131} y={30} rot={35} c="#f6a0ad" edge="#d8607a" />
      <Petal x={186} y={52} rot={-25} c="#fffaf0" edge="#e0c27a" />
      <Petal x={14} y={50} rot={15} c="#b99be0" edge="#7a52a8" />
      {[
        [18, 16, 1.8],
        [128, 46, 1.5],
        [190, 34, 1.6],
      ].map(([x, y, s]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

/* --------------------------------------------------------------- starlight */

/**
 * A crystal spire with Starbloom's double ink (gold outside, dark inside), base at (x, y), leaning `a` degrees,
 * with a light facet on the left and a shaded one on the right.
 */
function Spire({ x, y, a, h, r, main, light, dark }: { x: number; y: number; a: number; h: number; r: number; main: string; light: string; dark: string }) {
  const sh = -h * 0.7;
  const d = `M${-r} 1 L${-r} ${f(sh)} L0 ${-h} L${r} ${f(sh)} L${r} 1 Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${a})`}>
      <path d={d} fill="#c69713" stroke="#c69713" strokeWidth={3.6} strokeLinejoin="round" />
      <path d={d} fill={main} />
      <path d={`M${-r} 1 L${-r} ${f(sh)} L0 ${-h} L${f(-r * 0.3)} ${f(sh)} L${f(-r * 0.3)} 1 Z`} fill={light} opacity={0.9} />
      <path d={`M${f(r * 0.35)} 1 L${f(r * 0.35)} ${f(sh)} L0 ${-h} L${r} ${f(sh)} L${r} 1 Z`} fill={dark} opacity={0.45} />
      <path d={d} fill="none" stroke={INK} strokeWidth={1.35} strokeLinejoin="round" />
    </g>
  );
}

const MAGENTA = { main: '#d152d3', light: '#f6a6ee', dark: '#7a2a9a' } as const;
const BLUE = { main: '#3986de', light: '#8ccaf8', dark: '#163a7c' } as const;
const CYAN = { main: '#37d4e0', light: '#b4f4f3', dark: '#1e7fa8' } as const;

function SpireLeaves({ x, y }: { x: number; y: number }) {
  return (
    <>
      {[
        [-156, -1],
        [-24, 1],
      ].map(([a, side]) => (
        <Blob key={a} d={leaf(x, y, a!, 12.5, 3.1)} fill="#52a442" shade="#3b8a32" off={[-0.6, -0.9]} sw={1.3}>
          <path d={`M${x} ${y} L${f(x + Math.cos((a! * Math.PI) / 180) * 9)} ${f(y + Math.sin((a! * Math.PI) / 180) * 9 - side! * 0.2)}`} stroke="#16493a" strokeWidth={0.9} strokeLinecap="round" />
        </Blob>
      ))}
    </>
  );
}

export function StarlightScene(p: SceneProps) {
  const soft = useSvgId('aurora');
  const glowA = useSvgId('glowa');
  const glowB = useSvgId('glowb');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#0d1640'], [0.9, '#3b3f9c']]} />
      <defs>
        <filter id={soft} x="-5%" y="-60%" width="110%" height="220%">
          <feGaussianBlur stdDeviation={1.8} />
        </filter>
        <radialGradient id={glowA} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#b4f4f3" stopOpacity={0.42} />
          <stop offset="1" stopColor="#8ccaf8" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={glowB} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f6c6f2" stopOpacity={0.4} />
          <stop offset="1" stopColor="#f6a6ee" stopOpacity={0} />
        </radialGradient>
      </defs>
      <g fill="none" strokeLinecap="round" filter={`url(#${soft})`}>
        <path d="M-6 28 C26 12 58 34 100 20 C140 7 170 24 206 12" stroke="#7ff0d4" strokeWidth={8} opacity={0.36} />
        <path d="M-6 38 C30 24 64 42 104 30 C140 20 172 34 206 24" stroke="#f09ae0" strokeWidth={5} opacity={0.34} />
        <path d="M-6 47 C36 35 70 49 110 41 C150 33 176 43 206 37" stroke="#a8b8ff" strokeWidth={3.4} opacity={0.26} />
      </g>
      <g fill="#ffffff">
        {[
          [14, 14, 0.8],
          [34, 30, 0.6],
          [70, 10, 0.7],
          [88, 34, 0.6],
          [118, 26, 0.7],
          [132, 12, 0.6],
          [176, 30, 0.8],
          [196, 14, 0.6],
          [8, 52, 0.6],
          [192, 54, 0.7],
          [146, 56, 0.6],
          [62, 48, 0.6],
        ].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} opacity={0.85} />
        ))}
      </g>
      {[
        [24, 20, 2.4, '#fff6c8'],
        [80, 22, 1.6, '#ffffff'],
        [128, 42, 1.8, '#ffffff'],
        [186, 42, 2.2, '#fff6c8'],
        [12, 40, 1.4, '#ffffff'],
      ].map(([x, y, s, c]) => (
        <path key={`${x}-${y}`} d={sparkle(x as number, y as number, s as number)} fill={c as string} />
      ))}
      <path d={star(58, 17, 3.6, 1.7)} fill="#ffe27a" stroke="#c69713" strokeWidth={1.2} strokeLinejoin="round" />
      <path d={star(146, 30, 3, 1.4)} fill="#ffe27a" stroke="#c69713" strokeWidth={1.1} strokeLinejoin="round" />
      <path d="M-2 72 C26 64 56 66 82 70 C112 64 150 62 202 68 V102 H-2 Z" fill="#343d66" {...ink(1.3)} />
      {/* crystal glow */}
      <ellipse cx={40} cy={64} rx={24} ry={22} fill={`url(#${glowA})`} />
      <ellipse cx={164} cy={64} rx={23} ry={21} fill={`url(#${glowB})`} />
      {/* left cluster */}
      <Spire x={30.5} y={80} a={-27} h={22} r={4.4} {...MAGENTA} />
      <Spire x={49.5} y={80.5} a={25} h={19} r={4} {...CYAN} />
      <Spire x={40} y={80} a={0} h={34} r={5.6} {...BLUE} />
      <SpireLeaves x={40} y={80.5} />
      {/* right cluster */}
      <Spire x={176.5} y={81.5} a={30} h={16} r={3.6} {...BLUE} />
      <Spire x={154} y={81} a={-19} h={24} r={4.6} {...CYAN} />
      <Spire x={165.5} y={80.5} a={8} h={31} r={5.4} {...MAGENTA} />
      <SpireLeaves x={165} y={81} />
      {/* slate hills in front */}
      <path d="M-2 84 C30 78 70 80 100 83 C130 79 170 78 202 82 V102 H-2 Z" fill="#46507a" {...ink(1.4)} />
      <path d="M128 85.5 Q150 82 172 82.6 M12 84 Q24 81.6 38 81.4" fill="none" stroke="#6b77a6" strokeWidth={1.4} strokeLinecap="round" />
      <Spire x={190} y={90} a={14} h={9} r={2.6} {...CYAN} />
      <Spire x={120} y={91} a={-12} h={7.5} r={2.2} {...MAGENTA} />
    </Scene>
  );
}

/* ------------------------------------------------------------------- prism */

const PRISM_BANDS = ['#ff9aa8', '#ffc77a', '#fff08a', '#a8eeb0', '#9fd2ff', '#c9a6f2'] as const;

/** An elongated hexagon gem centred at (x, y), tilted `a` degrees. */
function Gem({ x, y, h, r, a = 0, fill }: { x: number; y: number; h: number; r: number; a?: number; fill: string }) {
  const t = -h / 2;
  const st = t + h * 0.27;
  const b = h / 2;
  const sb = b - h * 0.2;
  return (
    <g>
      <path d={poly([[0, t], [r, st], [r, sb], [0, b], [-r, sb], [-r, st]], x, y, a)} fill={fill} />
      <path d={poly([[0, t], [-r, st], [-r * 0.4, st + h * 0.08]], x, y, a)} fill="#fff" opacity={0.6} />
      <path d={poly([[-r * 0.4, st + h * 0.08], [0, t], [r * 0.4, st + h * 0.08], [0, sb]], x, y, a)} fill="#fff" opacity={0.2} />
      <path d={poly([[r, st], [r, sb], [0, b], [r * 0.4, st + h * 0.08]], x, y, a)} fill="#3b2a6a" opacity={0.12} />
      <path d={poly([[0, t], [r, st], [r, sb], [0, b], [-r, sb], [-r, st]], x, y, a)} fill="none" {...ink(1.3)} />
    </g>
  );
}

/** A teal glitter tree with tiny gem fruit. */
function GlitterTree({ x, ground, top, r }: { x: number; ground: number; top: number; r: number }) {
  const cy = top + r * 0.95;
  return (
    <g>
      <Tube d={`M${x} ${ground} V${f(cy + r * 0.4)}`} w={Math.max(3.4, r * 0.34)} fill="#b08a6a" edge={1.2} />
      <Blob d={canopy(x, cy, r)} fill="#a8ecd4" shade="#5fb3ae" off={[-1.2, -1.6]} sw={1.5}>
        <circle cx={x - r * 0.38} cy={cy + r * 0.12} r={r * 0.1} fill="#f2a6c8" />
        <circle cx={x + r * 0.32} cy={cy - r * 0.26} r={r * 0.1} fill="#ffd27a" />
        <circle cx={x + r * 0.46} cy={cy + r * 0.32} r={r * 0.09} fill="#aebcf5" />
        <path d={sparkle(x - r * 0.05, cy + r * 0.05, r * 0.16)} fill="#ffffff" />
        <ellipse cx={x - r * 0.4} cy={cy - r * 0.45} rx={r * 0.24} ry={r * 0.13} transform={`rotate(-35 ${f(x - r * 0.4)} ${f(cy - r * 0.45)})`} fill="#fff" opacity={0.6} />
      </Blob>
    </g>
  );
}

export function PrismScene(p: SceneProps) {
  const glow = useSvgId('prismglow');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#a9b9ff'], [0.9, '#ffdcea']]} />
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.8} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <Rainbow cx={100} cy={96} r={78} band={4.2} colors={PRISM_BANDS} opacity={0.85} />
      <ellipse cx={100} cy={84} rx={70} ry={30} fill={`url(#${glow})`} />
      {/* the floating pale diamond */}
      <circle cx={40} cy={38} r={17} fill={`url(#${glow})`} />
      <path d="M40 20.5 L51 35 L40 55.5 L29 35 Z" fill="#fffbe8" {...ink(1.4)} />
      <path d="M40 20.5 L29 35 L35 35 Z" fill="#ffffff" />
      <path d="M40 20.5 L51 35 L45 35 Z" fill="#f2e6b8" opacity={0.7} />
      <path d="M40 55.5 L45 35 L51 35 Z" fill="#efe2b0" opacity={0.6} />
      <path d="M29 35 H51 M35 35 L40 20.5 L45 35 M35 35 L40 55.5 L45 35" fill="none" stroke="#e0d4a0" strokeWidth={0.9} strokeLinejoin="round" />
      <path d="M40 20.5 L51 35 L40 55.5 L29 35 Z" fill="none" {...ink(1.4)} />
      <path d={sparkle(49, 22, 2.4)} fill="#ffffff" />
      {/* floating gems */}
      <Gem x={64} y={60} h={12} r={4} a={8} fill="#aebcf5" />
      <Gem x={147} y={40} h={15} r={5} a={12} fill="#ffd27a" />
      <Gem x={168} y={59} h={11.5} r={3.9} a={-10} fill="#f6b3cf" />
      {/* mint ground and glitter trees */}
      <GlitterTree x={21} ground={81} top={59} r={8.2} />
      <GlitterTree x={182} ground={79} top={50} r={10.5} />
      <path d="M-2 80 C30 74 70 75 100 78 C130 74 170 73 202 78 V102 H-2 Z" fill="#bdeee2" {...ink(1.4)} />
      <path d="M-2 91 C40 87 90 88 120 90 C150 88 180 87 202 89 V102 H-2 Z" fill="#a5e0d0" />
      <Gem x={133} y={87} h={6.5} r={2.3} a={-14} fill="#f6b3cf" />
      <Gem x={154} y={85} h={7} r={2.4} a={10} fill="#ffd27a" />
      {[
        [24, 18, 2.2],
        [70, 26, 1.7],
        [130, 50, 1.8],
        [190, 36, 2],
        [96, 90, 1.5],
        [176, 92, 1.6],
      ].map(([x, y, s]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

/* ------------------------------------------------------------- the seasons (arc batch) */

/** A tulip on a stem (base at x, ground y): a cup with three points, a leaf. */
function Tulip({ x, ground, h, cup, edge }: { x: number; ground: number; h: number; cup: string; edge: string }) {
  const y = ground - h;
  const head = `M${f(x - 3.4)} ${f(y)} C${f(x - 3.8)} ${f(y - 4.6)} ${f(x - 2.4)} ${f(y - 7)} ${f(x - 1.6)} ${f(y - 6.2)} L${f(x - 0.6)} ${f(y - 4.4)} L${f(x)} ${f(y - 7.4)} L${f(x + 0.6)} ${f(y - 4.4)} L${f(x + 1.6)} ${f(y - 6.2)} C${f(x + 2.4)} ${f(y - 7)} ${f(x + 3.8)} ${f(y - 4.6)} ${f(x + 3.4)} ${f(y)} Q${f(x)} ${f(y + 2.8)} ${f(x - 3.4)} ${f(y)} Z`;
  return (
    <g>
      <Tube d={`M${x} ${ground} V${f(y + 1.2)}`} w={2.1} fill="#5fae4e" edge={0.85} />
      <Blob d={leaf(x + 0.6, ground - 1.5, -62, h * 0.6, 3.6)} fill="#7cc15a" shade="#5fae4e" off={[-0.5, -0.6]} sw={0.95} />
      <Blob d={head} fill={cup} shade={edge} off={[-0.9, -0.8]} sw={1.1} />
    </g>
  );
}

/** A sunflower on a tall stem (base at x, ground y), its head facing us. */
function Sunflower({ x, ground, h, r }: { x: number; ground: number; h: number; r: number }) {
  const y = ground - h;
  return (
    <g>
      <Tube d={`M${x} ${ground} C${f(x + 1.2)} ${f(ground - h * 0.4)} ${f(x - 1)} ${f(ground - h * 0.7)} ${x} ${f(y + r * 0.6)}`} w={2.6} fill="#5fae4e" edge={0.95} />
      <Blob d={leaf(x + 0.8, ground - h * 0.42, -28, r * 1.5, r * 0.62)} fill="#7cc15a" shade="#5a9f3f" off={[-0.6, -0.7]} sw={1} />
      <Blob d={leaf(x - 0.8, ground - h * 0.62, -152, r * 1.3, r * 0.56)} fill="#7cc15a" shade="#5a9f3f" off={[-0.6, -0.7]} sw={1} />
      <path d={bloom(x, y, r, 12, -90, 0.5, 0.52)} fill="#ffcf2e" {...ink(1.1)} />
      <circle cx={x} cy={y} r={r * 0.46} fill="#9a5a2a" {...ink(1)} />
      <circle cx={x - r * 0.14} cy={y - r * 0.14} r={r * 0.16} fill="#c27a3e" />
    </g>
  );
}

/** A pumpkin sitting on the ground at (x, y). */
function Pumpkin({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <Blob d={puffs([[x - r * 0.48, y - r * 0.55, r * 0.62], [x, y - r * 0.62, r * 0.66], [x + r * 0.48, y - r * 0.55, r * 0.62]])} fill="#f59a3c" shade="#d9742a" off={[-0.9, -0.9]} sw={1.2}>
        <path d={`M${f(x - r * 0.28)} ${f(y - r * 1.1)} Q${f(x - r * 0.4)} ${f(y - r * 0.6)} ${f(x - r * 0.26)} ${f(y - r * 0.05)} M${f(x + r * 0.28)} ${f(y - r * 1.1)} Q${f(x + r * 0.4)} ${f(y - r * 0.6)} ${f(x + r * 0.26)} ${f(y - r * 0.05)}`} fill="none" stroke="#c9631f" strokeWidth={0.9} strokeLinecap="round" />
      </Blob>
      <Tube d={`M${x} ${f(y - r * 1.15)} q${f(r * 0.1)} ${f(-r * 0.36)} ${f(r * 0.34)} ${f(-r * 0.44)}`} w={Math.max(1.6, r * 0.22)} fill="#7a9a3a" edge={0.8} />
    </g>
  );
}

/** A snowy pine (base at x, ground y): three tiers, each with a cap of snow. */
function SnowPine({ x, ground, h, w }: { x: number; ground: number; h: number; w: number }) {
  const tier = (top: number, bottom: number, half: number) => `M${x} ${f(top)} L${f(x + half)} ${f(bottom)} Q${x} ${f(bottom + 1.6)} ${f(x - half)} ${f(bottom)} Z`;
  const snow = (top: number, half: number) => `M${x} ${f(top)} L${f(x + half * 0.42)} ${f(top + half * 0.62)} Q${f(x + half * 0.2)} ${f(top + half * 0.5)} ${x} ${f(top + half * 0.7)} Q${f(x - half * 0.2)} ${f(top + half * 0.5)} ${f(x - half * 0.42)} ${f(top + half * 0.62)} Z`;
  const t = [ground - h, ground - h * 0.68, ground - h * 0.38];
  return (
    <g>
      <Tube d={`M${x} ${ground} V${f(ground - h * 0.12)}`} w={Math.max(2.6, w * 0.16)} fill="#8a5a3a" edge={0.9} />
      {[0, 1, 2].map((i) => {
        const half = w * (0.44 + i * 0.2);
        const bottom = i === 2 ? ground - h * 0.08 : t[i + 1]! + h * 0.12;
        return (
          <g key={i}>
            <Blob d={tier(t[i]!, bottom, half)} fill="#3f8a63" shade="#2f6d4d" off={[-0.8, -0.8]} sw={1.2} />
            <path d={snow(t[i]!, half)} fill="#ffffff" {...ink(0.8)} />
          </g>
        );
      })}
    </g>
  );
}

/** Soft white snowflakes (dots) and a few twinkles, the same in every winter scene. */
const SNOW_DOTS: readonly (readonly [number, number, number])[] = [
  [14, 12, 1], [44, 34, 0.9], [62, 8, 1.1], [86, 20, 0.8], [96, 44, 0.9], [112, 12, 1], [124, 36, 0.8], [138, 18, 1.1],
  [156, 40, 0.9], [168, 10, 0.8], [186, 30, 1], [24, 46, 0.8], [74, 52, 0.8], [146, 56, 0.8], [192, 52, 0.9],
];

export function SpringScene(p: SceneProps) {
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#b9e3fb'], [0.68, '#f1ecfb'], [1, '#fde6ef']]} />
      <circle cx={30} cy={19} r={13} fill="#fffbe6" opacity={0.6} />
      <circle cx={30} cy={19} r={7.2} fill="#ffe27a" {...ink(1.3)} />
      <Blob d={cloud(72, 15, 0.5)} fill="#ffffff" shade="#e3ecf8" off={[-0.8, -1.2]} sw={1.3} />
      <Blob d={cloud(150, 31, 0.44)} fill="#ffffff" shade="#e3ecf8" off={[-0.8, -1.2]} sw={1.3} />
      <path d="M-2 62 C22 54 46 54 68 58 C90 53 112 53 132 57 C152 51 176 51 202 57 V102 H-2 Z" fill="#cdeea8" {...ink(1.3)} />
      {/* a blossom tree on the left */}
      <Tube d="M42 70 C41 62 43 56 42 50" w={4.4} fill="#a8754a" edge={1.2} />
      <Blob d={canopy(42, 38, 15, 8)} fill="#ffc6d8" shade="#f49dbb" off={[-1.2, -1.6]} sw={1.5}>
        {[
          [34, 34], [44, 30], [50, 40], [38, 44], [46, 46], [31, 41],
        ].map(([x, y]) => (
          <path key={`${x}-${y}`} d={bloom(x!, y!, 2.1)} fill="#ffffff" />
        ))}
        <ellipse cx={34} cy={30} rx={4} ry={2.2} transform="rotate(-35 34 30)" fill="#fff" opacity={0.55} />
      </Blob>
      <path d="M-2 72 C26 64 52 64 74 69 C100 64 130 64 152 68 C170 64 186 64 202 67 V102 H-2 Z" fill="#a9dd7f" {...ink(1.4)} />
      {/* tulips along the right */}
      <Tulip x={142} ground={82} h={13} cup="#ff8fa3" edge="#e2627e" />
      <Tulip x={151} ground={80} h={15.5} cup="#ffd23f" edge="#e8ad1f" />
      <Tulip x={160} ground={82} h={12.5} cup="#ff6f6f" edge="#d64c4c" />
      <Tulip x={169} ground={80} h={15} cup="#f3a6ff" edge="#c97ad8" />
      <Tulip x={178} ground={82} h={13} cup="#ff8fa3" edge="#e2627e" />
      <path d="M-2 86 C34 79 70 80 100 83 C130 79 168 78 202 82 V102 H-2 Z" fill="#86c95a" {...ink(1.5)} />
      <Floret x={18} y={78} r={2.1} petal="#ffffff" />
      <Floret x={60} y={81} r={1.9} petal="#ffffff" />
      <Floret x={92} y={91} r={2} petal="#ffd23f" center="#f5a83a" />
      <Floret x={124} y={93} r={2} petal="#ffffff" />
      <Floret x={186} y={92} r={2.1} petal="#ffffff" />
      <Petal x={66} y={36} rot={-25} c="#ffc6d8" edge="#e88aac" />
      <Petal x={88} y={26} rot={30} c="#ffffff" edge="#e8b8c8" />
      <Petal x={118} y={44} rot={-10} c="#ffc6d8" edge="#e88aac" />
      <Petal x={186} y={18} rot={20} c="#ffc6d8" edge="#e88aac" />
      {[
        [20, 40, 1.6],
        [130, 22, 1.5],
      ].map(([x, y, sz]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, sz!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

export function SummerScene(p: SceneProps) {
  const glow = useSvgId('summerglow');
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#6fc1f4'], [0.66, '#cdeeff'], [1, '#fff1cf']]} />
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff8d6" stopOpacity={0.95} />
          <stop offset="1" stopColor="#fff8d6" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={32} cy={22} r={24} fill={`url(#${glow})`} />
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i * 36 * Math.PI) / 180;
        return <path key={i} d={`M${f(32 + Math.cos(a) * 13)} ${f(22 + Math.sin(a) * 13)} L${f(32 + Math.cos(a) * 17)} ${f(22 + Math.sin(a) * 17)}`} stroke="#ffb21f" strokeWidth={1.8} strokeLinecap="round" />;
      })}
      <circle cx={32} cy={22} r={9.6} fill="#ffcf2e" {...ink(1.5)} />
      <circle cx={29.4} cy={19.4} r={2.6} fill="#fff3b0" />
      <Blob d={cloud(148, 24, 0.5)} fill="#ffffff" shade="#e1edf8" off={[-0.8, -1.2]} sw={1.3} />
      <Bird x={64} y={30} s={0.9} />
      <Bird x={74} y={36} s={0.7} />
      <path d="M-2 63 C22 55 48 55 70 59 C94 54 120 54 140 58 C160 52 182 52 202 58 V102 H-2 Z" fill="#9fdc6c" {...ink(1.3)} />
      <path d="M-2 73 C24 66 50 66 74 70 C100 66 128 66 150 70 C170 66 186 66 202 69 V102 H-2 Z" fill="#7cc64a" {...ink(1.4)} />
      {/* a small pond with a lily pad on the left */}
      <Blob d={ellipse(40, 84, 24, 7.2)} fill="#79c8ea" shade="#57b0d8" off={[0.8, 1]} sw={1.4}>
        <path d="M24 82 Q32 80.4 40 81 M44 86.6 Q50 86 56 86.6" fill="none" stroke="#c6ecfa" strokeWidth={1.1} strokeLinecap="round" />
      </Blob>
      <path d={pad(32, 85, 5.2, 2.2, -30)} fill="#6cb04a" {...ink(1)} />
      <circle cx={31} cy={84.2} r={1.5} fill="#ff9fc0" {...ink(0.7)} />
      {/* sunflowers on the right */}
      <Sunflower x={160} ground={86} h={36} r={7} />
      <Sunflower x={178} ground={88} h={28} r={6} />
      <Sunflower x={145} ground={88} h={22} r={4.8} />
      <path d="M60 90 C86 86 112 86 134 89 C156 86 180 85 202 88 V102 H60 Z" fill="#69b83f" {...ink(1.5)} />
      <Floret x={76} y={95} r={2} petal="#ffd23f" center="#f5a83a" />
      <Floret x={104} y={94} r={1.9} petal="#ffffff" />
      <Floret x={126} y={96} r={2} petal="#ff9fc0" />
      {[
        [110, 16, 1.6],
        [186, 46, 1.4],
      ].map(([x, y, sz]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, sz!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

export function AutumnScene(p: SceneProps) {
  const glow = useSvgId('autumnglow');
  const LEAVES: readonly (readonly [number, number, number, string, string])[] = [
    [64, 30, -30, '#f2963c', '#c9631f'],
    [86, 18, 40, '#e9b648', '#c48a1f'],
    [112, 40, -60, '#e0603a', '#b23f22'],
    [128, 20, 20, '#f2963c', '#c9631f'],
    [186, 48, -20, '#e9b648', '#c48a1f'],
    [16, 52, 30, '#e0603a', '#b23f22'],
  ];
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#f7c27e'], [0.62, '#fde1bd'], [1, '#fff0dc']]} />
      <defs>
        <radialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff2d0" stopOpacity={0.95} />
          <stop offset="1" stopColor="#fff2d0" stopOpacity={0} />
        </radialGradient>
      </defs>
      <circle cx={150} cy={44} r={26} fill={`url(#${glow})`} />
      <circle cx={150} cy={44} r={8.4} fill="#ffb347" {...ink(1.4)} />
      <Blob d={cloud(58, 14, 0.46)} fill="#fff6ea" shade="#f3dcc0" off={[-0.8, -1.2]} sw={1.3} />
      <path d={scallops(96, 202, 60, 7, 6, 1.4)} fill="#d98a4e" {...ink(1.2)} />
      <path d="M-2 62 C22 55 46 55 68 59 C90 54 114 54 134 58 C156 53 180 53 202 58 V102 H-2 Z" fill="#ecc77c" {...ink(1.3)} />
      {/* two trees in autumn colours on the left */}
      <RoundTree x={34} ground={72} top={28} r={14} fill="#f2963c" shade="#d26a2a" trunk="#8a5a3a" />
      <RoundTree x={62} ground={70} top={44} r={8.6} fill="#e9b648" shade="#c98f2a" trunk="#8a5a3a" />
      <path d="M-2 73 C26 66 52 66 76 70 C102 66 130 66 152 70 C170 66 186 66 202 69 V102 H-2 Z" fill="#d8b25e" {...ink(1.4)} />
      {/* pumpkins and a leaf pile on the right */}
      <Blob d={puffs([[158, 87, 6.4], [166, 84.6, 7.4], [175, 87.4, 6]])} fill="#e0603a" shade="#b84a2a" off={[-0.8, -0.8]} sw={1.2} />
      <Pumpkin x={146} y={90} r={6.8} />
      <Pumpkin x={186} y={91} r={5.6} />
      <path d="M-2 88 C34 82 70 82 100 85 C130 82 168 81 202 84 V102 H-2 Z" fill="#c69a4a" {...ink(1.5)} />
      {LEAVES.map(([x, y, a, c, e]) => (
        <Blob key={`${x}-${y}`} d={leaf(x, y, a, 7, 3.6)} fill={c} shade={e} off={[-0.5, -0.6]} sw={0.95} />
      ))}
      <Blob d={leaf(22, 92, -15, 6.4, 3.2)} fill="#e9b648" shade="#c48a1f" off={[-0.5, -0.6]} sw={0.95} />
      <Blob d={leaf(118, 94, 25, 6.4, 3.2)} fill="#e0603a" shade="#b23f22" off={[-0.5, -0.6]} sw={0.95} />
    </Scene>
  );
}

export function WinterScene(p: SceneProps) {
  return (
    <Scene {...p}>
      <Backdrop stops={[[0, '#9fbdf0'], [0.6, '#d9e4fb'], [1, '#f2effc']]} />
      <path d={crescent(30, 20, 8.2, 4.6, 7.4)} fill="#fff4c2" {...ink(1.3)} />
      {[
        [56, 12, 2.2], [128, 10, 1.8], [176, 30, 2], [12, 36, 1.6],
      ].map(([x, y, r]) => (
        <path key={`${x}-${y}`} d={star(x!, y!, r!, r! * 0.45)} fill="#fff8d6" {...ink(0.7)} />
      ))}
      <path d="M-2 60 C22 52 46 52 68 56 C92 51 116 51 136 55 C156 50 180 50 202 55 V102 H-2 Z" fill="#f4f8ff" {...ink(1.3)} />
      <path d="M-2 66 C24 61 50 61 72 64 C96 60 120 60 140 63 C160 59 182 59 202 62 V70 H-2 Z" fill="#dce6f7" opacity={0.7} />
      {/* snowy pines on the left */}
      <SnowPine x={30} ground={76} h={34} w={22} />
      <SnowPine x={54} ground={72} h={24} w={15} />
      <path d="M-2 74 C26 67 52 67 76 71 C102 67 130 67 152 71 C170 67 186 67 202 70 V102 H-2 Z" fill="#ffffff" {...ink(1.4)} />
      {/* the cottage with a snowy roof and a warm window, on the right */}
      <g>
        <path d="M150.6 66 H175.4 V80.4 H150.6 Z" fill="#fff1dc" {...ink(1.3)} />
        <Tube d="M170 56 V50.6" w={4.2} fill="#c9a07a" edge={1} />
        <path d="M146.4 67.2 L163 53.6 L179.6 67.2 Z" fill="#f2615a" {...ink(1.3)} />
        <path d="M147.4 66.4 L163 53.8 L178.6 66.4 Q170.8 63.4 163 64.6 Q155.2 63.4 147.4 66.4 Z" fill="#ffffff" {...ink(1)} />
        <rect x={155} y={69.4} width={6.4} height={5.8} rx={1} fill="#ffd76a" {...ink(1)} />
        <rect x={165.4} y={72.4} width={5.4} height={8} rx={1} fill="#a8754a" {...ink(1)} />
        <Blob d={cloud(173, 44, 0.24)} fill="#ffffff" shade="#e3ebf8" off={[-0.5, -0.6]} sw={0.9} />
      </g>
      {/* a small snowman by the path */}
      <circle cx={190} cy={84} r={5.2} fill="#ffffff" {...ink(1.2)} />
      <circle cx={190} cy={76.4} r={3.6} fill="#ffffff" {...ink(1.2)} />
      <path d="M190 76.8 L193.6 77.6 L190 78.2 Z" fill="#ff9a3c" />
      <path d="M-2 88 C34 82 70 82 100 85 C130 82 168 81 202 84 V102 H-2 Z" fill="#eef3fd" {...ink(1.5)} />
      <path d="M20 93 Q40 91 60 93 M120 95 Q140 93 160 95" fill="none" stroke="#d6e0f2" strokeWidth={1.4} strokeLinecap="round" />
      {SNOW_DOTS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#ffffff" />
      ))}
      {[
        [104, 28, 1.6],
        [80, 62, 1.3],
      ].map(([x, y, sz]) => (
        <path key={`${x}-${y}`} d={sparkle(x!, y!, sz!)} fill="#ffffff" />
      ))}
    </Scene>
  );
}

/** Keyed by postcard set id: each set's front. */
export const POSTCARD_SCENES = {
  meadow: MeadowScene,
  pond: PondScene,
  sky: SkyScene,
  honey: HoneyScene,
  starlight: StarlightScene,
  prism: PrismScene,
  // arc: the seasons' sets
  spring: SpringScene,
  summer: SummerScene,
  autumn: AutumnScene,
  winter: WinterScene,
} as const satisfies Record<PostcardSetId, SceneComponent>;
