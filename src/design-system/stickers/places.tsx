/**
 * Place stickers — a round "porthole" badge per Garden place and evolution realm, each with its own sky
 * and signature pieces (palettes from src/game/world/palette.ts and the realm table in ART_BIBLE.md).
 * Asset names: ui__sticker__{key}.
 */
import type { ReactNode } from 'react';
import { Blob, Detail, INK, Sticker, bloom, circle, crescent, crystal, puffs, sparkle, useSvgId, type StickerProps } from './core';

const BADGE = circle(32, 32, 25);
const ink = { stroke: INK, strokeWidth: 1.8, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** The porthole: a sky gradient, the scene clipped inside, a glassy highlight on top. */
function Badge({ sky, children }: { sky: readonly [string, string]; children: ReactNode }) {
  const g = useSvgId('sky');
  return (
    <>
      <Detail>
        <defs>
          <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0.1" stopColor={sky[0]} />
            <stop offset="0.85" stopColor={sky[1]} />
          </linearGradient>
        </defs>
      </Detail>
      <Blob d={BADGE} fill={`url(#${g})`} sw={2.8}>
        {children}
        <path d="M13.5 23 A20.5 20.5 0 0 1 24.5 12.4" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" opacity={0.55} />
      </Blob>
    </>
  );
}

/** A little pine: three tiers on a stub trunk. */
function pine(cx: number, top: number, bottom: number, w: number): string {
  const H = bottom - top;
  const y1 = top + H * 0.4;
  const y2 = top + H * 0.7;
  const P = (x: number, y: number) => `${(cx + x * w).toFixed(2)} ${y.toFixed(2)}`;
  return `M${P(0, top)}L${P(0.55, y1)}L${P(0.3, y1)}L${P(0.82, y2)}L${P(0.5, y2)}L${P(1, bottom)}L${P(-1, bottom)}L${P(-0.5, y2)}L${P(-0.82, y2)}L${P(-0.3, y1)}L${P(-0.55, y1)}Z`;
}

const drop = (x: number, y: number, s: number) =>
  `M${x} ${y - s}C${x + s * 0.55} ${y - s * 0.25} ${x + s * 0.7} ${y + s * 0.2} ${x + s * 0.7} ${y + s * 0.45}A${s * 0.7} ${s * 0.7} 0 0 1 ${x - s * 0.7} ${y + s * 0.45}C${x - s * 0.7} ${y + s * 0.2} ${x - s * 0.55} ${y - s * 0.25} ${x} ${y - s}Z`;

/* ------------------------------------------------------------ sunny meadow */

export function SunnyMeadowSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#9fd6f7', '#e4f6ff']}>
        <circle cx={20.5} cy={20.5} r={10} fill="#fff6c8" opacity={0.75} />
        <circle cx={20.5} cy={20.5} r={5.6} fill="#ffd23f" {...ink} />
        <circle cx={19} cy={19} r={1.6} fill="#fff6c8" />
        <path d={puffs([[37.5, 22.5, 3.6], [41.5, 18.5, 4.6], [47, 20.5, 4], [46, 25, 3.2], [40, 25.6, 3.2]])} fill="#fff" {...ink} />
        <path d="M4 42 C14 33.5 24 33.5 33 39 C41 32.5 52 31.5 62 37 V64 H4 Z" fill="#a8db7a" {...ink} />
        <path d="M46.5 41 V35.5" stroke={INK} strokeWidth={3.8} strokeLinecap="round" />
        <path d="M46.5 41 V35.5" stroke="#a8754a" strokeWidth={1.6} strokeLinecap="round" />
        <path d={puffs([[42.5, 31, 3.4], [45, 27.2, 3.6], [49.5, 27.6, 3.4], [50.6, 31.4, 3.2], [46.5, 33.4, 3.4]])} fill="#6cb04a" {...ink} />
        <path d="M4 50 C16 43.5 34 44.5 62 49.5 V64 H4 Z" fill="#7bc043" {...ink} />
        <g>
          <circle cx={16.5} cy={52} r={1.8} fill="#ffb3c7" />
          <circle cx={25.5} cy={54.5} r={1.7} fill="#fff6dc" />
          <circle cx={36} cy={52.5} r={1.8} fill="#ffd23f" />
          <circle cx={45} cy={55} r={1.6} fill="#ffb3c7" />
          <path d="M9 48 Q20 44.5 30 45.5" fill="none" stroke="#c4ea9a" strokeWidth={1.6} strokeLinecap="round" />
        </g>
      </Badge>
    </Sticker>
  );
}

/* -------------------------------------------------------- moonlight garden */

function GlowCap({ x, y, w, h, cap, glow }: { x: number; y: number; w: number; h: number; cap: string; glow: string }) {
  return (
    <g>
      {/* a soft halo hugging the cap (a wider one washed over the hills) */}
      <circle cx={x} cy={y - w * 0.28} r={w * 0.66} fill={glow} opacity={0.3} />
      <rect x={x - w * 0.16} y={y - 1} width={w * 0.32} height={h} rx={w * 0.14} fill="#f4ecff" {...ink} />
      <path d={`M${x - w / 2} ${y + 0.5}C${x - w / 2} ${y - w * 0.42} ${x - w * 0.25} ${y - w * 0.6} ${x} ${y - w * 0.6}C${x + w * 0.25} ${y - w * 0.6} ${x + w / 2} ${y - w * 0.42} ${x + w / 2} ${y + 0.5}Z`} fill={cap} {...ink} />
      <circle cx={x - w * 0.18} cy={y - w * 0.3} r={w * 0.08} fill="#fff" opacity={0.85} />
      <circle cx={x + w * 0.16} cy={y - w * 0.18} r={w * 0.06} fill="#fff" opacity={0.8} />
    </g>
  );
}

function Firefly({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={3.2} fill="#fff27a" opacity={0.35} />
      <circle cx={x} cy={y} r={1.25} fill="#fff6a8" />
    </g>
  );
}

export function MoonlightGardenSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#1f2150', '#4b3f8f']}>
        {[
          [15.5, 22, 2],
          [26, 13.5, 1.5],
          [30, 25, 1.1],
          [12, 33, 1.2],
          [53, 37, 1.3],
        ].map(([x, y, s]) => (
          <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#fff6c8" />
        ))}
        <path d="M4 46 C16 40 29 41 41 45 C49 41.5 57 41.5 62 43 V64 H4 Z" fill="#2f5e4a" {...ink} />
        <GlowCap x={22} y={43} w={13} h={9} cap="#a98bf0" glow="#b9a2ff" />
        <GlowCap x={40.5} y={46} w={10} h={6.5} cap="#6fe0d8" glow="#8ff0e6" />
        <Firefly x={31} y={33} />
        <Firefly x={47.5} y={30.5} />
        <Firefly x={13} y={41} />
        {/* the moon sits fully inside the porthole */}
        <Blob d={crescent(41, 21, 7, 3.9, 5.5, -37)} fill="#ffe9a0" shade="#f5c84a" off={[1.2, -1.2]} sw={1.8} />
      </Badge>
    </Sticker>
  );
}

/* -------------------------------------------------------- rainy greenhouse */

const HOUSE = 'M19 51 V39.5 C19 32.5 25 29 32 29 C39 29 45 32.5 45 39.5 V51 Z';

export function RainyGreenhouseSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#b3cadb', '#e6f0f4']}>
        {[
          [14.5, 30, 2.2],
          [21.5, 36, 2],
          [46, 33, 2.2],
          [52, 27, 2],
          [50.5, 41, 1.8],
          [13.5, 41.5, 1.8],
        ].map(([x, y, s]) => (
          <path key={`${x}-${y}`} d={drop(x!, y!, s!)} fill="#4fb3e8" />
        ))}
        <path d={puffs([[23.5, 19.5, 4.6], [28.5, 14.5, 5.4], [35.5, 14.5, 5], [40.5, 19, 4.4], [32.5, 22, 4.6]])} fill="#f2f6fa" {...ink} />
        <path d="M4 50 C18 47 46 47 62 50 V64 H4 Z" fill="#8fcf5a" {...ink} />
        <path d={HOUSE} fill="#d6f2f0" />
        <path d="M38 51 V31.5 C42.5 33.5 45 36.5 45 39.5 V51 Z" fill="#bfe3e6" />
        <path d={puffs([[22.5, 48.5, 3.2], [25, 45, 3.2], [28.5, 47.5, 3]])} fill="#7bc043" stroke={INK} strokeWidth={1.4} />
        <path d={puffs([[36, 48, 3], [39, 44.5, 3.4], [42, 47.5, 3]])} fill="#5aa84a" stroke={INK} strokeWidth={1.4} />
        <circle cx={31.5} cy={47} r={2.2} fill="#ffb3c7" stroke={INK} strokeWidth={1.2} />
        <path d="M25.5 51 V31.2 M32 51 V29 M38.5 51 V31.2 M19 41 H45 M20.5 34 H43.5" fill="none" stroke="#fff" strokeWidth={1.5} strokeLinecap="round" />
        <path d={HOUSE} fill="none" {...ink} />
        <path d="M23 35.5 L27.5 31.5" stroke="#fff" strokeWidth={1.8} strokeLinecap="round" opacity={0.9} />
      </Badge>
    </Sticker>
  );
}

/* -------------------------------------------------------- magical woodland */

export function MagicalWoodlandSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#a8e6cf', '#e8f8ef']}>
        <path d="M14 6 L30 52 L38 52 L22 6 Z M36 6 L44 52 L49 52 L42 6 Z" fill="#fff" opacity={0.28} />
        <path d={pine(13.5, 26, 47, 7)} fill="#9fd8b4" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        <path d="M4 48 C16 44 46 44 62 48 V64 H4 Z" fill="#5fae6a" {...ink} />
        <path d={pine(46, 22, 47, 8.5)} fill="#3f9a6e" {...ink} />
        <path d="M30.6 52 V47 H33.4 V52 Z" fill="#8a5a32" {...ink} />
        <path d={pine(32, 12, 48.5, 11)} fill="#2f8a5e" {...ink} />
        <path d="M27 24 L30 21.2 M24.5 35.5 L28 32.6" stroke="#9fe0b8" strokeWidth={1.6} strokeLinecap="round" />
        {[
          [21, 20, 1.3],
          [41.5, 15.5, 1.1],
          [22.5, 40.5, 1.2],
          [53.5, 31, 1.2],
          [38, 34.5, 1],
        ].map(([x, y, r]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r={r! * 2.8} fill="#f6ffb8" opacity={0.35} />
            <circle cx={x} cy={y} r={r} fill="#fbffd8" />
          </g>
        ))}
      </Badge>
    </Sticker>
  );
}

/* ------------------------------------------------------ honey bloom garden */

function Cookie({ x, y, r, petal, rim }: { x: number; y: number; r: number; petal: string; rim: string }) {
  return (
    <g>
      <path d={bloom(x, y, r)} fill={petal} {...ink} />
      <path d={bloom(x, y, r * 0.62)} fill="none" stroke={rim} strokeWidth={1.1} opacity={0.6} />
      <circle cx={x} cy={y} r={r * 0.3} fill="#ffd63c" stroke={INK} strokeWidth={1.2} />
    </g>
  );
}

export function HoneyBloomGardenSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#ffd273', '#fff2cf']}>
        <circle cx={33} cy={23} r={15} fill="#fff8de" opacity={0.7} />
        {[
          'M20.5 50 C20.5 43 21 36 21 29',
          'M44 50 C44 42 44 33 44 24',
          'M34.5 50 C34.5 46 34.8 43 35 39.5',
        ].map((d) => (
          <g key={d}>
            <path d={d} stroke={INK} strokeWidth={3.8} fill="none" strokeLinecap="round" />
            <path d={d} stroke="#8cc65a" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          </g>
        ))}
        <path d="M21 42 C16 41 13 37.5 12.5 34 C17 34.5 20 37.5 21 42 Z" fill="#fbc624" {...ink} />
        <path d="M44 38 C49 37 52 33.5 52.5 30 C48 30.5 45 33.5 44 38 Z" fill="#fbc624" {...ink} />
        <path d="M4 49 C18 45.5 46 45.5 62 49 V64 H4 Z" fill="#c9e07a" {...ink} />
        <Cookie x={21} y={27.5} r={10} petal="#fff6dc" rim="#e8cf90" />
        <Cookie x={44} y={22.5} r={8.6} petal="#f38d9a" rim="#d8607a" />
        <Cookie x={35} y={38.5} r={6.4} petal="#a47bca" rim="#7a52a8" />
        <ellipse cx={12} cy={23} rx={1.8} ry={1.1} transform="rotate(-30 12 23)" fill="#f38d9a" />
        <ellipse cx={53} cy={40} rx={1.7} ry={1} transform="rotate(25 53 40)" fill="#f38d9a" />
        <ellipse cx={29} cy={13} rx={1.5} ry={0.9} transform="rotate(-20 29 13)" fill="#82d9f4" />
      </Badge>
    </Sticker>
  );
}

/* --------------------------------------------------------- starlight grove */

/** A crystal spire with Starbloom's double ink (gold outside, dark inside). */
function Spire({ d, main }: { d: string; main: string }) {
  return (
    <g>
      <path d={d} fill="#c69713" stroke="#c69713" strokeWidth={3.8} strokeLinejoin="round" />
      <path d={d} fill={main} stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  );
}

export function StarlightGroveSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#0d1640', '#3b3f9c']}>
        <path d="M2 25 C14 15.5 26 26 38 19 C46 14.5 56 15.5 66 12" fill="none" stroke="#7ff0d4" strokeWidth={5} opacity={0.3} strokeLinecap="round" />
        <path d="M2 31 C14 23 28 30.5 40 25 C48 21 56 22 66 19" fill="none" stroke="#f09ae0" strokeWidth={3} opacity={0.28} strokeLinecap="round" />
        {[
          [14, 26, 1.8, '#fff6c8'],
          [22, 14, 1.4, '#fff'],
          [49, 18, 2, '#ffe27a'],
          [53, 32, 1.3, '#fff'],
          [12, 37, 1.2, '#fff'],
        ].map(([x, y, s, c]) => (
          <path key={`${x}-${y}`} d={sparkle(x as number, y as number, s as number)} fill={c as string} />
        ))}
        <Spire d={crystal(24.5, 47, -30, 17, 4)} main="#d152d3" />
        <Spire d={crystal(39.5, 47, 30, 17, 4)} main="#37d4e0" />
        <Spire d={crystal(32, 46, 0, 27, 5.4)} main="#3986de" />
        <path d="M28.6 44 L28.6 25.8 L32 19.6 Z" fill="#8ccaf8" opacity={0.9} />
        <path d="M35.4 44 L35.4 25.8 L32 19.6 Z" fill="#1e4fb0" opacity={0.45} />
        <path d="M22 36.5 L19.3 39.6" stroke="#f6a6ee" strokeWidth={1.4} strokeLinecap="round" />
        <path d="M42 36.5 L44.7 39.6" stroke="#b4f4f3" strokeWidth={1.4} strokeLinecap="round" />
        <path d="M8 51 C14 44 22 43 32 44 C42 43 50 44 56 51 V64 H8 Z" fill="#46507a" {...ink} />
        <path d="M14 48.5 C19 46 24 45.6 28 46" fill="none" stroke="#6b77a6" strokeWidth={1.4} strokeLinecap="round" />
        <path d="M32 45 C27 45.5 22.5 43.5 21 40 C25.5 39.5 29.5 41.5 32 45 Z" fill="#52a442" {...ink} />
        <path d="M32 45 C37 45.5 41.5 43.5 43 40 C38.5 39.5 34.5 41.5 32 45 Z" fill="#52a442" {...ink} />
      </Badge>
    </Sticker>
  );
}

/* --------------------------------------------------------------- prism isle */

export function PrismIsleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#a9b9ff', '#ffdcea']}>
        {['#ff9aa8', '#ffc77a', '#fff08a', '#a8eeb0', '#9fd2ff'].map((c, i) => {
          const r = 21 - i * 2.7;
          return <path key={c} d={`M${32 - r} 44 A${r} ${r} 0 0 1 ${32 + r} 44`} fill="none" stroke={c} strokeWidth={2.8} opacity={0.9} />;
        })}
        <path d="M17 45.5 C19 52 25 56.5 32 56.5 C39 56.5 45 52 47 45.5 Z" fill="#cdbff2" {...ink} />
        <path d="M23 50.5 L26 54 M37 51 L35 54.5" stroke="#a99ae0" strokeWidth={1.3} strokeLinecap="round" />
        <ellipse cx={32} cy={45} rx={15.5} ry={4.4} fill="#bdeee2" {...ink} />
        <path d="M40.6 44 V38.5" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
        <path d="M40.6 44 V38.5" stroke="#b08a6a" strokeWidth={1.4} strokeLinecap="round" />
        <path d={puffs([[37, 35.5, 3.4], [40, 31.6, 3.6], [44.4, 33, 3.4], [44.6, 37.2, 3], [40.4, 38.6, 3.2]])} fill="#a8ecd4" {...ink} />
        <circle cx={38.6} cy={34} r={1} fill="#f2a6c8" />
        <circle cx={42.6} cy={36} r={0.9} fill="#ffd27a" />
        <path d="M24 39.5 L26.2 41.4 L26.2 44 L24 45.4 L21.8 44 L21.8 41.4 Z" fill="#ffd27a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M30.4 40.8 L32.4 42.4 L32.4 44.6 L30.4 45.8 L28.4 44.6 L28.4 42.4 Z" fill="#f2a6c8" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M20 15.5 L24.2 21.5 L20 27.5 L15.8 21.5 Z" fill="#fffbe8" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
        <path d="M20 15.5 L21.4 21.5 L20 27.5" fill="none" stroke="#e8dfb8" strokeWidth={1.1} />
        <path d={sparkle(27.5, 15.5, 2.2)} fill="#fff" />
        <path d={sparkle(51, 25, 1.8)} fill="#fff" />
      </Badge>
    </Sticker>
  );
}

/* -------------------------------------------------------- (b11) cherry hillside */

/** A round cherry tree: a short trunk under a pink puff crown with a few lighter blossoms. */
function CherryTree({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g>
      <path d={`M${x} ${y} V${y - 7 * s}`} stroke={INK} strokeWidth={3.6 * s} strokeLinecap="round" />
      <path d={`M${x} ${y} V${y - 7 * s}`} stroke="#8e6140" strokeWidth={1.6 * s} strokeLinecap="round" />
      <path d={puffs([[x - 5 * s, y - 9 * s, 4.2 * s], [x - 2 * s, y - 14 * s, 4.6 * s], [x + 3.5 * s, y - 13.5 * s, 4.4 * s], [x + 5.5 * s, y - 8.5 * s, 3.8 * s], [x, y - 7 * s, 4 * s]])} fill="#ffc2d4" {...ink} />
      <circle cx={x - 2.6 * s} cy={y - 12.5 * s} r={1.3 * s} fill="#fff0f5" />
      <circle cx={x + 2.4 * s} cy={y - 9.5 * s} r={1.1 * s} fill="#f59ab8" />
      <circle cx={x - 4.4 * s} cy={y - 8.4 * s} r={1 * s} fill="#f59ab8" />
    </g>
  );
}

export function CherryHillsideSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Badge sky={['#a9d4f6', '#ffe2ea']}>
        {/* a soft morning sun low on the left */}
        <circle cx={17} cy={27} r={9} fill="#fff4cc" opacity={0.7} />
        <circle cx={17} cy={27} r={4.6} fill="#ffe27a" {...ink} />
        <path d="M4 44 C14 35 26 34 36 39 C44 34.5 54 33.5 62 38 V64 H4 Z" fill="#b6e08a" {...ink} />
        <CherryTree x={44} y={41} s={1.05} />
        <CherryTree x={27} y={44.5} s={0.85} />
        <path d="M4 51 C18 45.5 36 46 62 50.5 V64 H4 Z" fill="#8fcc5e" {...ink} />
        {/* petals in the air and on the grass */}
        {[
          [34, 18, 20],
          [52, 24, -30],
          [12, 40, 40],
          [37, 30, -10],
          [22, 54, 15],
          [41, 56, -25],
        ].map(([x, y, r]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={1.9} ry={1.1} transform={`rotate(${r} ${x} ${y})`} fill="#ff9fbe" />
        ))}
      </Badge>
    </Sticker>
  );
}

/* -------------------------------------------------------- (b11) lantern cove */

export function LanternCoveSticker(p: StickerProps) {
  const lanterns: readonly (readonly [number, number, string])[] = [
    [17, 26.5, '#ff8a5c'],
    [26.5, 30, '#ffc24a'],
    [37, 30, '#ff8a5c'],
    [46.5, 26.5, '#ffc24a'],
  ];
  return (
    <Sticker {...p}>
      <Badge sky={['#6f6fbe', '#ffbf96']}>
        {[
          [21, 14, 1.4],
          [44, 13, 1.6],
          [53, 21, 1.1],
        ].map(([x, y, s]) => (
          <path key={`${x}-${y}`} d={sparkle(x!, y!, s!)} fill="#fff1c4" />
        ))}
        {/* the sea, a sandy shore curving across, a pebble */}
        <path d="M4 40 C18 37.5 40 37.5 62 40 V64 H4 Z" fill="#4f9fc4" {...ink} />
        <path d="M10 43.5 Q18 42 26 43.5 M36 42.5 Q44 41 52 42.5" fill="none" stroke="#a6dcef" strokeWidth={1.3} strokeLinecap="round" />
        <path d="M4 50 C16 44 34 44.5 62 49 V64 H4 Z" fill="#f2d39a" {...ink} />
        <ellipse cx={44} cy={53} rx={3.4} ry={2} fill="#c9bfae" {...ink} />
        {/* a string of paper lanterns between two poles */}
        <path d="M10 49 V20 M54 49 V20" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
        <path d="M10 49 V20 M54 49 V20" stroke="#a87c4f" strokeWidth={1.4} strokeLinecap="round" />
        <path d="M10 21 Q32 34 54 21" fill="none" stroke={INK} strokeWidth={1.2} />
        {lanterns.map(([x, y, c]) => (
          <g key={x}>
            <circle cx={x} cy={y + 3} r={5.4} fill={c} opacity={0.3} />
            <ellipse cx={x} cy={y + 3} rx={3.4} ry={3.9} fill={c} {...ink} strokeWidth={1.4} />
            <path d={`M${x - 3} ${y + 3} H${x + 3}`} stroke="#d8503f" strokeWidth={0.9} />
          </g>
        ))}
      </Badge>
    </Sticker>
  );
}

/** Keyed by the catalog's `sticker` field. */
export const PLACE_STICKERS = {
  'sunny-meadow': SunnyMeadowSticker,
  'moonlight-garden': MoonlightGardenSticker,
  'rainy-greenhouse': RainyGreenhouseSticker,
  'magical-woodland': MagicalWoodlandSticker,
  'honey-bloom-garden': HoneyBloomGardenSticker,
  'starlight-grove': StarlightGroveSticker,
  'prism-isle': PrismIsleSticker,
  // (b11) the Supporter pack's island themes
  'cherry-hillside': CherryHillsideSticker,
  'lantern-cove': LanternCoveSticker,
} as const;

export type PlaceSticker = keyof typeof PLACE_STICKERS;
