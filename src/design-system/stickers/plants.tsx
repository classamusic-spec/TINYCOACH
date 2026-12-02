/**
 * Habit plants (original art, the kit's look: #244b3a ink, two-tone fills, a white gloss, the cream die-cut rim): every
 * stage of the plant a habit grows (game/rules/rooted.ts) — a seedling with its first two leaves, a leafy plant with
 * five, a bud in its kind's colour (the same young look as the 3D plant: rules YOUNG_COLORS), then the six kinds rooted
 * and in bloom — the pieces the 3D world builds (world/rooted.ts). Only lazy modules import this one (the Today row's
 * plant chip, the habit page, the journal's Plants page, Home's island moments), so it stays out of the first load.
 * Asset names: ui__sticker__plant-{stage}-{species}, ui__sticker__plant-{species}[-bloom].
 */
import type { ReactNode } from 'react';
import { LEAFY_LEAVES, SEEDLING_LEAVES, YOUNG_COLORS, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
import { Blob, Detail, INK, Line, Sticker, Tube, bloom, ellipse, leaf, midrib, puffs, rrect, type StickerProps } from './core';

const ink = { stroke: INK, strokeWidth: 1.7, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

/** Plant stickers can leave their name tag off (`tag={false}`: small sizes). */
export interface PlantProps extends StickerProps {
  tag?: boolean;
}

/* ------------------------------------------------------------------ young (seedling, leafy, bud) */

/** A leaf on the stem: an almond with its midrib, in the kind's young colours. */
function YoungLeaf({ x, y, angle, len, w, species }: { x: number; y: number; angle: number; len: number; w: number; species: PlantSpecies }) {
  const c = YOUNG_COLORS[species];
  return (
    <Blob d={leaf(x, y, angle, len, w)} fill={c.leaf} shade={c.dark} off={[-1, 1.2]} sw={1.6}>
      <path d={midrib(x, y, angle, len, 0.4)} fill="none" stroke={c.dark} strokeWidth={1.1} strokeLinecap="round" opacity={0.85} />
    </Blob>
  );
}

/** A seedling: a short stem and its first two round leaves held up like hands. */
function SeedlingArt({ species, ...p }: PlantProps & { species: PlantSpecies }) {
  const c = YOUNG_COLORS[species];
  const leaves = Array.from({ length: SEEDLING_LEAVES }, (_, i) => (i % 2 ? -32 : -148));
  return (
    <Planted {...p}>
      <Tube d="M31.5 47 Q31 41 32 35.5" w={3.6} fill={c.dark} />
      {leaves.map((a) => (
        <Blob key={a} d={leaf(32, 35.5, a, 13, 4.6)} fill={c.leaf} shade={c.dark} off={[-1, 1.4]} sw={1.7}>
          <path d={midrib(32, 35.5, a, 13, 0.5)} fill="none" stroke={c.dark} strokeWidth={1.1} strokeLinecap="round" opacity={0.8} />
        </Blob>
      ))}
      <Blob d={ellipse(32.2, 33.4, 1.9, 2.6)} fill={c.leaf} sw={1.4} />
      <Detail>
        <ellipse cx={26.5} cy={30.4} rx={2} ry={0.9} transform="rotate(-30 26.5 30.4)" fill="#fff" opacity={0.7} />
      </Detail>
    </Planted>
  );
}

/** The leaves up a young stem (LEAFY_LEAVES of them, smaller toward the top), left and right by turns. */
const LEAFY_AT: readonly (readonly [number, number, number, number, number])[] = [
  // x, y, angle, length, half width
  [31.6, 42, -165, 14, 4.2],
  [31.4, 37, -18, 14, 4.2],
  [31.2, 31.5, -158, 12, 3.8],
  [31.2, 27, -28, 11, 3.5],
  [31.3, 22.5, -122, 8.5, 3],
];

/** Leafy: a small plant with five leaves. */
function LeafyArt({ species, ...p }: PlantProps & { species: PlantSpecies }) {
  const c = YOUNG_COLORS[species];
  return (
    <Planted {...p}>
      <Tube d="M31.8 47 Q30.6 34 31.4 20.5" w={3.4} fill={c.dark} />
      {LEAFY_AT.slice(0, LEAFY_LEAVES).map(([x, y, a, len, w]) => (
        <YoungLeaf key={`${x}-${y}`} x={x} y={y} angle={a} len={len} w={w} species={species} />
      ))}
    </Planted>
  );
}

/** In bud: taller and fuller, a closed bud at the top in its kind's colour (long for a catkin or a spike). */
function BudArt({ species, ...p }: PlantProps & { species: PlantSpecies }) {
  const c = YOUNG_COLORS[species];
  const tip = c.long ? 'M31.6 18 C28.6 14 29.4 8.6 31.6 4.6 C33.8 8.6 34.6 14 31.6 18 Z' : 'M31.6 18 C27.4 16.6 27 11.4 31.6 7.4 C36.2 11.4 35.8 16.6 31.6 18 Z';
  return (
    <Planted {...p}>
      <Tube d="M31.8 47 Q30.4 32 31.6 17" w={3.4} fill={c.dark} />
      {LEAFY_AT.slice(0, LEAFY_LEAVES).map(([x, y, a, len, w]) => (
        <YoungLeaf key={`${x}-${y}`} x={x} y={y + 2} angle={a} len={len * 1.12} w={w * 1.08} species={species} />
      ))}
      <Blob d={tip} fill={c.bud} shade={c.budTip} off={[-1.4, 1]} sw={1.7}>
        <path d={c.long ? 'M30.4 8.8 Q31.6 12 30.6 15.6' : 'M29.6 12.4 Q31 10.4 32.6 9.6'} fill="none" stroke="#fff" strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
      </Blob>
      <Blob d={leaf(31.6, 18.2, -128, 6, 1.9)} fill={c.dark} sw={1.3} />
      <Blob d={leaf(31.6, 18.2, -52, 6, 1.9)} fill={c.dark} sw={1.3} />
    </Planted>
  );
}

/* ------------------------------------------------------------------ rooted and in bloom */

const MOUND = 'M12 54.5 C14.5 47.5 21.5 45 32 45 C42.5 45 49.5 47.5 52 54.5 Z';

/**
 * The turned-soil mound and the little wooden name tag; the plant goes in `children` (drawn between them). `tag={false}`
 * leaves the tag off (small sizes: the Today row's chip).
 */
function Planted({ children, title, size, className, tag = true }: PlantProps & { children: ReactNode }) {
  return (
    <Sticker size={size} className={className} title={title}>
      <Blob d={MOUND} fill="#7c5539" shade="#5f3f29" off={[-1.6, -1.2]}>
        <path d="M18 50 Q24 48.2 30 48.6" fill="none" stroke="#9b7153" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      {children}
      {tag && (
        <>
          <Tube d="M49 58 V50" w={2.6} fill="#8a5a36" />
          <Blob d={rrect(42.5, 43.5, 13, 7.6, 1.6)} fill="#d8b07a" shade="#c29660" off={[-1, -0.8]} sw={1.6}>
            <path d="M45.5 46.5 H52.5 M45.5 48.8 H50.5" fill="none" stroke="#6b4a30" strokeWidth={1.2} strokeLinecap="round" />
          </Blob>
        </>
      )}
    </Sticker>
  );
}

function ReedsArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

function BirchArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

function LavenderArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

function MoonflowerArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

function BerryArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

function ShrubArt({ bloomed, ...p }: PlantProps & { bloomed?: boolean }) {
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

const PLANT_ART: Readonly<Record<PlantSpecies, (p: PlantProps & { bloomed?: boolean }) => ReactNode>> = {
  reeds: ReedsArt,
  birch: BirchArt,
  lavender: LavenderArt,
  moonflower: MoonflowerArt,
  berry: BerryArt,
  shrub: ShrubArt,
};

/** A rooted habit's plant (in bloom at 66 days). Decorative unless given a `title`. */
export function PlantArt({ species, bloomed, ...p }: PlantProps & { species: PlantSpecies; bloomed?: boolean }) {
  const Art = PLANT_ART[species];
  return <Art {...p} bloomed={bloomed} />;
}

/**
 * A habit's plant in any stage (young ones tinted by kind; rooted and in bloom, the kind itself). Decorative unless
 * given a `title`.
 */
export function PlantStageArt({ species, stage, ...p }: PlantProps & { species: PlantSpecies; stage: PlantStage }) {
  if (stage === 'seedling') return <SeedlingArt species={species} {...p} />;
  if (stage === 'leafy') return <LeafyArt species={species} {...p} />;
  if (stage === 'bud') return <BudArt species={species} {...p} />;
  return <PlantArt species={species} bloomed={stage === 'bloom'} {...p} />;
}
