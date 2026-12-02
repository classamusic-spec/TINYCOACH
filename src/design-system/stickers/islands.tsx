/**
 * Islands stickers (original art, the kit's look: #244b3a ink, two-tone fills, a white gloss, the cream die-cut rim):
 * the six islets that drift close after Prism (game/rules/islets.ts) — the same pieces the 3D world builds
 * (world/islets.ts). The habit plants (every stage) live in ./plants.tsx and are re-exported here for older callers.
 * Only lazy screens import this module (Home's island moments, the Garden), so it stays out of the first load.
 * Asset names: ui__sticker__islet-{id}.
 */
import type { ReactNode } from 'react';
import type { IsletId } from '@/game/rules/islets';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, bloom, circle, ellipse, leaf, puffs, rrect, sparkle, star, type StickerProps } from './core';

/* ------------------------------------------------------------------ islet base */

const ROCK = 'M9.5 38 C11.5 47 20 56.5 31 60 C42.5 56.5 51.5 47 54.5 38 Z';
const TOP = ellipse(32, 38, 23, 7.2);

/** The floating rock, its grassy top and a short rope bridge leaving to the left; the landmark goes in `children`. */
function Islet({ children, title, size, className }: StickerProps & { children: ReactNode }) {
  return (
    <Sticker size={size} className={className} title={title}>
      {/* the bridge's last planks and its rope, heading back toward the home island */}
      <Line d="M3.5 33.5 Q8 36.5 12.5 35" w={1.4} color="#a88a5a" />
      <Blob d={rrect(2.6, 37.2, 4.4, 2.6, 0.8)} fill="#c49464" sw={1.4} />
      <Blob d={rrect(7.4, 37.8, 4.4, 2.6, 0.8)} fill="#b98a5c" sw={1.4} />
      <Blob d={ROCK} fill="#b07a4f" shade="#8a5a36" off={[-2.4, -1.4]}>
        <g fill="none" stroke="#8a5a36" strokeWidth={1.4} strokeLinecap="round" opacity={0.75}>
          <path d="M15 46 Q24 48.5 33 47.5" />
          <path d="M27 53.5 Q34 55 40 52" />
          <path d="M37 44 Q44 45.5 50 43" />
        </g>
        <path d="M9 37.5 Q32 47 55 37.5" fill="none" stroke="#5a8f3e" strokeWidth={4.2} opacity={0.85} />
      </Blob>
      <Blob d={TOP} fill="#9ad66c" shade="#6fb552" off={[-1.6, -1.8]}>
        <path d="M16 36.6 Q24 33.8 33 34.2" fill="none" stroke="#c4ea9a" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      {children}
    </Sticker>
  );
}

function LanternRockArt(p: StickerProps) {
  return (
    <Islet {...p}>
      <Blob d={ellipse(20, 37, 4.6, 3.2)} fill="#c8bba8" shade="#a89a86" sw={1.6} />
      <Blob d={ellipse(44.5, 36.8, 3.8, 2.8)} fill="#c8bba8" shade="#a89a86" sw={1.6} />
      {/* the tower: white with two coral bands */}
      <Blob d="M26.5 37.5 L28 15.5 H36 L37.5 37.5 Z" fill="#fbf6ec" shade="#e6dcc9" off={[-1.6, 0]}>
        <path d="M27 30 H37 V25.5 H27 Z M27.6 21 H36.4 V18.4 H27.6 Z" fill="#ef7d72" />
        <path d="M30.2 37.6 V32.6 Q32 30.6 33.8 32.6 V37.6 Z" fill="#7a4e33" />
      </Blob>
      <Blob d={rrect(25.4, 13.6, 13.2, 2.8, 1)} fill="#3f6f78" sw={1.6} />
      <Blob d={rrect(28.2, 8.6, 7.6, 5.4, 1.2)} fill="#fff1b8" sw={1.6}>
        <circle cx={32} cy={11.3} r={2.2} fill="#ffd25a" />
      </Blob>
      <Blob d="M26.8 9 L32 3.6 L37.2 9 Z" fill="#e8665e" shade="#c94f48" off={[-1, 0]} sw={1.6} />
      <Detail>
        <circle cx={32} cy={11} r={6.5} fill="#fff1b8" opacity={0.25} />
      </Detail>
      <Gloss x={29.6} y={22} rx={0.9} ry={3.6} rot={2} o={0.7} />
    </Islet>
  );
}

function TeaIsletArt(p: StickerProps) {
  return (
    <Islet {...p}>
      <Tube d="M43.5 27.5 Q48.5 26 50.5 20.5" w={4.6} fill="#fbf2df" />
      <Line d="M50.5 17.5 Q48.6 14 51 11.5" w={1.4} color="#c9d6e2" />
      <Tube d="M19.6 22.5 Q13.5 23 14.5 29 Q15.3 32.6 20.5 32" w={3.6} fill="#fbf2df" />
      <Blob d={ellipse(32, 28.5, 13.5, 10.2)} fill="#fbf2df" shade="#e9dcc3">
        <path d="M17 27 Q32 31.5 47 27 V30.5 Q32 35 17 30.5 Z" fill="#6fbdb6" />
        <circle cx={24} cy={22.5} r={1.4} fill="#6fbdb6" />
        <circle cx={38.5} cy={21.8} r={1.4} fill="#6fbdb6" />
        <path d="M29 38.5 V33.4 Q32 30.2 35 33.4 V38.5 Z" fill="#9a6a45" />
        <circle cx={40.5} cy={26} r={2.3} fill="#ffe1a0" stroke="#5bb0aa" strokeWidth={1} />
      </Blob>
      <Blob d="M21 19.5 Q32 9.5 43 19.5 Q32 22 21 19.5 Z" fill="#5bb0aa" shade="#3f938d" off={[-1, 0.8]} sw={1.7} />
      <Blob d={circle(32, 11.8, 2.4)} fill="#f2c94c" sw={1.5} />
      <Gloss x={24.5} y={25} rx={1.4} ry={3} rot={30} o={0.75} />
    </Islet>
  );
}

function ChimeArchArt(p: StickerProps) {
  return (
    <Islet {...p}>
      <Tube d="M17.5 37 V27 Q17.5 12.5 32 12.5 Q46.5 12.5 46.5 27 V37" w={4.8} fill="#b9a3ee" />
      {[
        [26.5, 23, '#cfe3f2'],
        [32, 26, '#f6d97a'],
        [37.5, 22.5, '#e9b8d8'],
      ].map(([x, y, c]) => (
        <g key={String(x)}>
          <Line d={`M${x} 15.5 V${Number(y) - 7}`} w={1} color="#7a6a58" />
          <Blob d={rrect(Number(x) - 1.6, Number(y) - 7.5, 3.2, 8, 1.4)} fill={String(c)} sw={1.4} />
        </g>
      ))}
      <Blob d={leaf(18, 21, -110, 6, 1.8)} fill="#7bc96b" sw={1.4} />
      <Blob d={leaf(46, 18, -60, 6, 1.8)} fill="#7bc96b" sw={1.4} />
      <Blob d={bloom(15.5, 35.5, 4.2, 5)} fill="#ffb3c7" sw={1.4}>
        <circle cx={15.5} cy={35.5} r={1.5} fill="#ffcf3a" />
      </Blob>
      <Blob d={bloom(48.5, 35.5, 4, 5)} fill="#9fd8f5" sw={1.4}>
        <circle cx={48.5} cy={35.5} r={1.4} fill="#ffcf3a" />
      </Blob>
      <Detail>
        <path d={sparkle(53, 14, 2.6)} fill="#fff6c8" />
      </Detail>
    </Islet>
  );
}

function CloudOrchardArt(p: StickerProps) {
  const tree = (x: number, s: number, fill: string, shade: string, fruit: string) => (
    <g key={x}>
      <Tube d={`M${x} 37 V${30 - s * 4}`} w={3.4} fill="#8a5a36" />
      <Blob d={puffs([[x - 5.5 * s, 22 - s * 2, 4.6 * s], [x, 17.5 - s * 3, 5.4 * s], [x + 5.6 * s, 22 - s * 2, 4.5 * s], [x + 2.5 * s, 26 - s, 4 * s], [x - 3 * s, 26.5 - s, 4 * s]])} fill={fill} shade={shade} off={[-1.2, -1.6]}>
        <circle cx={x - 3 * s} cy={25 - s} r={1.6} fill={fruit} stroke={INK} strokeWidth={1} />
        <circle cx={x + 3.4 * s} cy={23 - s} r={1.6} fill={fruit} stroke={INK} strokeWidth={1} />
      </Blob>
    </g>
  );
  return (
    <Islet {...p}>
      {tree(22, 1, '#ffffff', '#d6e4f0', '#ffb48a')}
      {tree(42, 0.85, '#fff6fb', '#ecc8dc', '#ff9fb6')}
      <Gloss x={19} y={16.5} rx={2.2} ry={1.2} rot={-30} o={0.9} />
    </Islet>
  );
}

const bellShape = (x: number, y: number, r: number) => `M${x - r * 0.55} ${y} Q${x - r * 0.65} ${y - r * 1.2} ${x} ${y - r * 1.25} Q${x + r * 0.65} ${y - r * 1.2} ${x + r * 0.55} ${y} Q${x + r} ${y + r * 0.2} ${x + r * 1.05} ${y + r * 0.45} H${x - r * 1.05} Q${x - r} ${y + r * 0.2} ${x - r * 0.55} ${y} Z`;

function BellMeadowArt(p: StickerProps) {
  return (
    <Islet {...p}>
      <Tube d="M45 37 V15" w={3.2} fill="#a8794e" />
      <Tube d="M45 16.5 H38" w={2.6} fill="#a8794e" />
      <Blob d={bellShape(38.5, 21.5, 3.6)} fill="#f2c94c" shade="#d9a426" off={[-0.8, 0]} sw={1.5} />
      {[
        [19, 37, 22, '#b9a3ee'],
        [26.5, 37.5, 17.5, '#8fd3f4'],
        [33, 37, 24, '#ffb3c7'],
      ].map(([x, y0, y1, c]) => (
        <g key={String(x)}>
          <Line d={`M${x} ${y0} Q${Number(x) - 1} ${(Number(y0) + Number(y1)) / 2} ${Number(x) + 2} ${y1}`} w={1.3} color="#5aa043" />
          <Blob d={bellShape(Number(x) + 2.6, Number(y1) + 2.6, 3.4)} fill={String(c)} sw={1.5} />
        </g>
      ))}
      <Blob d={leaf(14, 36, -40, 6, 1.8)} fill="#7bc96b" sw={1.3} />
      <Blob d={leaf(30, 37, -140, 5.5, 1.6)} fill="#7bc96b" sw={1.3} />
    </Islet>
  );
}

function StarWellArt(p: StickerProps) {
  return (
    <Islet {...p}>
      <Tube d="M21.5 34 V15" w={3.2} fill="#a8794e" />
      <Tube d="M42.5 34 V15" w={3.2} fill="#a8794e" />
      <Line d="M32 15.5 V24" w={1} color="#7a6a58" />
      <Blob d={rrect(29.4, 23.5, 5.2, 4, 1.2)} fill="#b07f52" sw={1.4} />
      <Blob d="M17 17.5 L32 7.5 L47 17.5 Q32 15.5 17 17.5 Z" fill="#6f8fd8" shade="#5675c2" off={[-1, 0.8]} sw={1.7} />
      <Blob d={star(32, 6.4, 3.4, 1.5)} fill="#ffd25a" sw={1.4} />
      <Blob d="M18.5 30 H45.5 V37.5 Q32 41 18.5 37.5 Z" fill="#dcd1c0" shade="#bfb19c" off={[-1.4, -0.8]}>
        <g fill="none" stroke="#b8a98f" strokeWidth={1.2} strokeLinecap="round">
          <path d="M24 30.5 V35 M31 31 V37 M38 30.5 V35.5 M18.5 33.6 H45.5" />
        </g>
      </Blob>
      <Blob d={ellipse(32, 30, 13.5, 3.4)} fill="#2b3a7a" sw={1.7}>
        <path d={sparkle(27, 30, 1.6)} fill="#fff1a8" />
        <path d={sparkle(35.5, 29.6, 1.3)} fill="#fff1a8" />
        <path d={sparkle(31.5, 31.2, 1)} fill="#fff1a8" />
      </Blob>
    </Islet>
  );
}

export const ISLET_ART: Readonly<Record<IsletId, (p: StickerProps) => ReactNode>> = {
  'lantern-rock': LanternRockArt,
  'tea-islet': TeaIsletArt,
  'chime-arch': ChimeArchArt,
  'cloud-orchard': CloudOrchardArt,
  'bell-meadow': BellMeadowArt,
  'star-well': StarWellArt,
};

/** An islet's drawn sticker. Decorative unless given a `title`. */
export function IsletArt({ id, ...p }: StickerProps & { id: IsletId }) {
  const Art = ISLET_ART[id];
  return <Art {...p} />;
}

// plants: the habit plants' art moved to ./plants (every stage); kept reachable from here
export { PlantArt, PlantStageArt } from './plants';
