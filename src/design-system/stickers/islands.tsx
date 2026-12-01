/**
 * Islands stickers (original art, the kit's look: #244b3a ink, two-tone fills, a white gloss, the cream die-cut rim):
 * the six islets that drift close after Prism (game/rules/islets.ts) and the six plants rooted habits become, rooted
 * and in bloom (game/rules/rooted.ts) — the same pieces the 3D world builds (world/islets.ts, world/rooted.ts).
 * Only lazy screens import this module (Home's island moments, the Garden), so it stays out of the first load.
 * Asset names: ui__sticker__islet-{id}, ui__sticker__plant-{species}[-bloom].
 */
import type { ReactNode } from 'react';
import type { IsletId } from '@/game/rules/islets';
import type { PlantSpecies } from '@/game/rules/rooted';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, bloom, circle, ellipse, leaf, puffs, rrect, sparkle, star, type StickerProps } from './core';

const ink = { stroke: INK, strokeWidth: 1.7, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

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

/* ------------------------------------------------------------------ plants */

const MOUND = 'M12 54.5 C14.5 47.5 21.5 45 32 45 C42.5 45 49.5 47.5 52 54.5 Z';

/** The turned-soil mound and the little wooden name tag; the plant goes in `children` (drawn between them). */
function Planted({ children, title, size, className }: StickerProps & { children: ReactNode }) {
  return (
    <Sticker size={size} className={className} title={title}>
      <Blob d={MOUND} fill="#7c5539" shade="#5f3f29" off={[-1.6, -1.2]}>
        <path d="M18 50 Q24 48.2 30 48.6" fill="none" stroke="#9b7153" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      {children}
      <Tube d="M49 58 V50" w={2.6} fill="#8a5a36" />
      <Blob d={rrect(42.5, 43.5, 13, 7.6, 1.6)} fill="#d8b07a" shade="#c29660" off={[-1, -0.8]} sw={1.6}>
        <path d="M45.5 46.5 H52.5 M45.5 48.8 H50.5" fill="none" stroke="#6b4a30" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
    </Sticker>
  );
}

function ReedsArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  return (
    <Planted {...p}>
      {[
        [36, 26],
        [40, 20],
        [44, 28],
      ].map(([x, y]) => (
        <g key={x}>
          <Tube d={`M${x} 48 Q${Number(x) - 1} ${(48 + Number(y)) / 2} ${Number(x) + 1} ${y}`} w={2.6} fill="#78b84e" />
          {bloomed && <Blob d={rrect(Number(x) - 0.6, Number(y) - 5.5, 3.6, 7, 1.8)} fill="#8a5a36" sw={1.3} />}
        </g>
      ))}
      <Blob d={ellipse(27, 48.5, 13, 4.4)} fill="#8fd3f4" shade="#5fb6e0" off={[-1, -0.6]}>
        <path d="M18 47.5 Q23 46 28 46.6" fill="none" stroke="#c9f0ff" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d="M20 48 A5.5 2.6 0 1 0 31 48 A5.5 2.6 0 0 0 26.5 45.6 L25.5 48 L24 45.5 A5.5 2.6 0 0 0 20 48 Z" fill="#5fb24e" sw={1.4} />
      {bloomed ? (
        <Blob d={bloom(25.5, 44.2, 5.2, 7, -90, 0.4, 0.62)} fill="#ff9fbf" shade="#ef7fa6" off={[-0.6, 0.8]} sw={1.5}>
          <circle cx={25.5} cy={44.4} r={1.6} fill="#ffd23f" />
        </Blob>
      ) : (
        <Blob d={ellipse(30, 45, 1.8, 2.6)} fill="#f6c4d4" sw={1.3} />
      )}
    </Planted>
  );
}

function BirchArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  return (
    <Planted {...p}>
      <Tube d="M30.5 47 V20" w={4.6} fill="#f3efe6" />
      <Detail>
        <path d="M29.2 41 H31.8 M29.4 34.5 H32 M29.3 28 H31.6 M29.6 23 H31.6" stroke="#3d3630" strokeWidth={1.3} strokeLinecap="round" />
      </Detail>
      <Tube d="M30.5 30 Q35 27.5 37.5 24" w={2.6} fill="#efe9df" />
      <Blob d={puffs([[22.5, 20, 6.4], [30.5, 13.5, 7.4], [39, 19, 6.4], [35.5, 25.5, 5.6], [25.5, 26, 5.6]])} fill="#bfe88a" shade="#7cbf5a" off={[-1.6, -2]}>
        <path d="M24.5 15.5 Q28 12.5 32 13" fill="none" stroke="#e2f8c0" strokeWidth={1.5} strokeLinecap="round" />
        {bloomed &&
          [
            [23.5, 27],
            [29, 29.5],
            [36, 28],
            [40.5, 23],
          ].map(([x, y]) => <path key={x} d={`M${x} ${Number(y) - 3} q1.2 3 0 6`} fill="none" stroke="#e8c25a" strokeWidth={2.2} strokeLinecap="round" />)}
      </Blob>
    </Planted>
  );
}

function LavenderArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  const tips: [number, number][] = [
    [21, 24],
    [26, 17],
    [32, 14],
    [38, 18],
    [43, 25],
  ];
  return (
    <Planted {...p}>
      {tips.map(([x, y]) => (
        <g key={x}>
          <Line d={`M32 47 Q${(32 + x) / 2} ${(47 + y) / 2 + 4} ${x} ${y}`} w={1.5} color="#7f9e7a" />
          {(bloomed ? [0, 3.4, 6.8, 10] : [0, 3.4]).map((dy) => (
            <Blob key={dy} d={ellipse(x, y + dy - (bloomed ? 4 : 0), bloomed ? 2.2 : 1.7, bloomed ? 2.4 : 1.9)} fill={bloomed ? '#a585e0' : '#a8a3c4'} sw={1.2} />
          ))}
        </g>
      ))}
      <Blob d={ellipse(32, 46.5, 9, 3.4)} fill="#a8c4a0" shade="#7f9e7a" sw={1.5} />
    </Planted>
  );
}

const heart = (x: number, y: number, s: number) => `M${x} ${y + s} C${x - s * 1.6} ${y} ${x - s * 1.2} ${y - s * 1.3} ${x} ${y - s * 0.5} C${x + s * 1.2} ${y - s * 1.3} ${x + s * 1.6} ${y} ${x} ${y + s} Z`;

function MoonflowerArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  return (
    <Planted {...p}>
      <Tube d="M18 48 V30 Q18 15 32 15 Q46 15 46 30 V48" w={2.8} fill="#a8794e" />
      <Line d="M18.5 47 Q22 40 19 34 Q17 27 24 21.5 Q30 17 36.5 18.5" w={1.6} color="#4f9a45" />
      <Blob d={heart(21.5, 40, 3)} fill="#6fbf54" sw={1.3} />
      <Blob d={heart(19, 29, 3)} fill="#4f9a45" sw={1.3} />
      <Blob d={heart(29.5, 18.5, 3)} fill="#6fbf54" sw={1.3} />
      {bloomed ? (
        <>
          <Detail>
            <circle cx={24} cy={24} r={8} fill="#fffbe0" opacity={0.45} />
          </Detail>
          <Blob d={bloom(24, 24, 6, 5, -90, 0.48, 0.55)} fill="#fcfcff" shade="#d9f0c8" off={[-0.8, -0.6]} sw={1.5}>
            <circle cx={24} cy={24} r={1.8} fill="#fff6b8" />
          </Blob>
          <Blob d={bloom(37.5, 17.5, 4.6, 5, -90, 0.48, 0.55)} fill="#fcfcff" shade="#d9f0c8" off={[-0.6, -0.5]} sw={1.4}>
            <circle cx={37.5} cy={17.5} r={1.4} fill="#fff6b8" />
          </Blob>
        </>
      ) : (
        <>
          <Blob d={ellipse(25, 24, 1.8, 3)} fill="#e6f2d6" sw={1.2} />
          <Blob d={ellipse(37, 18, 1.6, 2.6)} fill="#e6f2d6" sw={1.2} />
        </>
      )}
    </Planted>
  );
}

const BUSH = puffs([[20.5, 37, 7.6], [26, 27, 8.4], [36.5, 25.5, 8.6], [44, 34.5, 7.6], [37, 42, 6.6], [26.5, 42, 6.6]]);

function BerryArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  const dots: [number, number, string][] = bloomed
    ? [
        [22, 34, '#ef4f5f'],
        [29, 29, '#5a6fd8'],
        [37, 31, '#ef4f5f'],
        [41, 37, '#5a6fd8'],
        [30, 38, '#ef4f5f'],
        [24, 41, '#5a6fd8'],
      ]
    : [
        [25, 33, '#b5dc86'],
        [36, 34, '#b5dc86'],
        [30, 40, '#b5dc86'],
      ];
  return (
    <Planted {...p}>
      <Blob d={BUSH} fill="#7cc35a" shade="#3f8f45" off={[-2, -2]}>
        <path d="M22 26 Q26 22.5 31 22.6" fill="none" stroke="#b5e48c" strokeWidth={1.6} strokeLinecap="round" />
        {dots.map(([x, y, c]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r={2.3} fill={c} stroke={INK} strokeWidth={1.1} />
            <circle cx={x - 0.7} cy={y - 0.7} r={0.7} fill="#fff" opacity={0.9} />
          </g>
        ))}
      </Blob>
    </Planted>
  );
}

function ShrubArt({ bloomed, ...p }: StickerProps & { bloomed?: boolean }) {
  return (
    <Planted {...p}>
      <Blob d={BUSH} fill="#9ad66c" shade="#4f9a45" off={[-2, -2]}>
        <path d="M22 26 Q26 22.5 31 22.6" fill="none" stroke="#d2f0a8" strokeWidth={1.6} strokeLinecap="round" />
        {bloomed &&
          (
            [
              [23, 31, '#ffd0e0'],
              [33, 27.5, '#fff4e0'],
              [40, 34, '#c9b3f2'],
              [28, 39, '#ffe27a'],
            ] as const
          ).map(([x, y, c]) => (
            <g key={x}>
              <path d={bloom(x, y, 3.4, 5)} fill={c} {...ink} strokeWidth={1.1} />
              <circle cx={x} cy={y} r={1.1} fill="#ffcf3a" />
            </g>
          ))}
      </Blob>
    </Planted>
  );
}

const PLANT_ART: Readonly<Record<PlantSpecies, (p: StickerProps & { bloomed?: boolean }) => ReactNode>> = {
  reeds: ReedsArt,
  birch: BirchArt,
  lavender: LavenderArt,
  moonflower: MoonflowerArt,
  berry: BerryArt,
  shrub: ShrubArt,
};

/** A rooted habit's plant (in bloom at 66 days). Decorative unless given a `title`. */
export function PlantArt({ species, bloomed, ...p }: StickerProps & { species: PlantSpecies; bloomed?: boolean }) {
  const Art = PLANT_ART[species];
  return <Art {...p} bloomed={bloomed} />;
}
