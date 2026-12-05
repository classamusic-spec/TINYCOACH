/**
 * Island decor stickers — one per piece in the Garden's Island shelf (features/garden/decorCatalog.ts), in the 3D
 * pieces' own colours (src/game/world/decor.ts): benches, lanterns, flower beds, cottage paints, the little extras and
 * the six framed postcard sets. Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, Line, Sticker, Tube, bloom, circle, ellipse, leaf, rrect, sparkle, star, type StickerProps } from './core';

/** A bloom with its centre dot. */
function Flower({ x, y, r, petal, shade, center = '#ffd84a', n = 5 }: { x: number; y: number; r: number; petal: string; shade: string; center?: string; n?: number }) {
  return (
    <>
      <Blob d={bloom(x, y, r, n)} fill={petal} shade={shade} off={[-1, -1.2]} sw={2} />
      <Detail>
        <circle cx={x} cy={y} r={r * 0.32} fill={center} />
      </Detail>
    </>
  );
}

const heart = (x: number, y: number, s: number) =>
  `M${x} ${y + s}C${x - s * 0.35} ${y + s * 0.62} ${x - s * 1.05} ${y + s * 0.18} ${x - s * 0.92} ${y - s * 0.32}C${x - s * 0.8} ${y - s * 0.78} ${x - s * 0.22} ${y - s * 0.86} ${x} ${y - s * 0.42}C${x + s * 0.22} ${y - s * 0.86} ${x + s * 0.8} ${y - s * 0.78} ${x + s * 0.92} ${y - s * 0.32}C${x + s * 1.05} ${y + s * 0.18} ${x + s * 0.35} ${y + s * 0.62} ${x} ${y + s}Z`;

/* ---------------------------------------------------------------- benches */

/** Seat + two backrest slats + legs, in the bench's colours. */
function BenchBody({ slat, slatShade, leg, legShade, finials }: { slat: string; slatShade: string; leg: string; legShade: string; finials?: boolean }) {
  return (
    <>
      {/* back legs behind the backrest */}
      <Blob d={rrect(14, 16, 5.5, 34, 2.6)} fill={leg} shade={legShade} off={[-1, -1]} sw={2.2} />
      <Blob d={rrect(44.5, 16, 5.5, 34, 2.6)} fill={leg} shade={legShade} off={[-1, -1]} sw={2.2} />
      {finials && (
        <>
          <Blob d={circle(16.75, 15, 3.4)} fill={leg} shade={legShade} off={[-0.8, -0.8]} sw={2} />
          <Blob d={circle(47.25, 15, 3.4)} fill={leg} shade={legShade} off={[-0.8, -0.8]} sw={2} />
        </>
      )}
      <Blob d={rrect(9.5, 19, 45, 7.2, 3.4)} fill={slat} shade={slatShade} off={[-1.2, -1.4]} />
      <Blob d={rrect(9.5, 28, 45, 7.2, 3.4)} fill={slat} shade={slatShade} off={[-1.2, -1.4]} />
      {/* front legs and the seat */}
      <Blob d={rrect(15, 40, 5.2, 14, 2.4)} fill={leg} shade={legShade} off={[-1, -1]} sw={2.2} />
      <Blob d={rrect(43.8, 40, 5.2, 14, 2.4)} fill={leg} shade={legShade} off={[-1, -1]} sw={2.2} />
      <Blob d={rrect(6, 37, 52, 7.6, 3.6)} fill={slat} shade={slatShade} off={[-1.2, -1.6]}>
        <path d="M10 40.5 H54" stroke={slatShade} strokeWidth={1.3} opacity={0.6} />
      </Blob>
      <Gloss x={16} y={21.5} rx={4} ry={1.1} rot={0} o={0.7} />
      <Gloss x={13} y={39.2} rx={3.6} ry={1} rot={0} o={0.7} />
    </>
  );
}

export function GardenBenchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <BenchBody slat="#cf9660" slatShade="#ad7442" leg="#8a5a36" legShade="#6e4528" />
    </Sticker>
  );
}

export function PaintedBenchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <BenchBody slat="#82c6ee" slatShade="#5ba6d8" leg="#fbf4e6" legShade="#e2d6bf" finials />
      <Blob d={heart(32, 27.5, 4.6)} fill="#ff8fb0" shade="#ec6f95" off={[-0.8, -1]} sw={2} />
      <Gloss x={30.4} y={25.6} rx={1.3} ry={0.8} rot={-30} />
    </Sticker>
  );
}

export function LogBenchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* forked posts and the branch backrest */}
      <Tube d="M15 47 L15.5 20" w={5.4} fill="#7c4f2e" />
      <Tube d="M49 47 L48.5 20" w={5.4} fill="#7c4f2e" />
      <Tube d="M15.4 22 L11 15.5" w={4} fill="#7c4f2e" />
      <Tube d="M48.6 22 L53 15.5" w={4} fill="#7c4f2e" />
      <Blob d={rrect(8, 18.5, 48, 7.4, 3.7)} fill="#a5784b" shade="#86592f" off={[-1, -1.2]}>
        <path d="M14 21.4 H22 M30 22.5 H40" stroke="#74482a" strokeWidth={1.2} strokeLinecap="round" opacity={0.7} />
      </Blob>
      {/* two stumps */}
      <Blob d={rrect(14.5, 42, 10.5, 12, 3)} fill="#8c5b34" shade="#6f4426" off={[-1, -1]} />
      <Blob d={rrect(39, 42, 10.5, 12, 3)} fill="#8c5b34" shade="#6f4426" off={[-1, -1]} />
      {/* the split log: bark below, pale sawn top, rings at the end */}
      <Blob d="M7 35.5 Q7 31.5 11 31.5 H53 Q57 31.5 57 35.5 V39 Q57 46 50 46 H14 Q7 46 7 39 Z" fill="#8a5a36" shade="#6e4528" off={[-1.2, -1.5]}>
        <rect x={6} y={31} width={52} height={4.6} fill="#ecca94" />
        <path d="M14 40 H28 M34 42 H48" stroke="#a77446" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={ellipse(53.5, 38.6, 4, 6.6)} fill="#ecca94" shade="#d7ac70" off={[-0.6, -0.6]} sw={2}>
        <ellipse cx={53.5} cy={38.6} rx={2} ry={3.6} fill="none" stroke="#c99a62" strokeWidth={1.1} />
      </Blob>
      <Blob d={ellipse(13, 31.6, 5, 2.4)} fill="#7cbc5a" shade="#5f9e44" off={[-0.6, -0.6]} sw={2} />
      <Blob d={ellipse(43, 31.3, 4, 2)} fill="#7cbc5a" shade="#5f9e44" off={[-0.6, -0.6]} sw={2} />
      <Gloss x={22} y={33.2} rx={4.6} ry={0.9} rot={0} o={0.75} />
    </Sticker>
  );
}

export function SwingSeatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* the A-frame */}
      <Tube d="M6.5 56 L12 9.5 L17.5 56" w={5} fill="#9b6a3e" />
      <Tube d="M46.5 56 L52 9.5 L57.5 56" w={5} fill="#9b6a3e" />
      <Blob d={rrect(6, 6.5, 52, 6.4, 3.2)} fill="#c48c55" shade="#a06c3c" off={[-1, -1.2]} />
      {/* ropes */}
      <Line d="M19 12.5 V36" w={1.9} color="#b79a6c" />
      <Line d="M45 12.5 V36" w={1.9} color="#b79a6c" />
      {/* backrest + seat (cream) with a mint cushion */}
      <Blob d={rrect(15, 25, 34, 6.4, 3.1)} fill="#fff3dc" shade="#ecdcbd" off={[-1, -1.2]} />
      <Blob d={rrect(13, 35, 38, 7, 3.4)} fill="#fff3dc" shade="#ecdcbd" off={[-1, -1.4]} />
      <Blob d={rrect(31, 30, 16, 7.4, 3.5)} fill="#a6e2c8" shade="#7cc8a6" off={[-1, -1.2]} sw={2.2}>
        <circle cx={39} cy={33.7} r={1} fill="#5fae8c" />
      </Blob>
      <Gloss x={19} y={36.6} rx={3.6} ry={0.9} rot={0} o={0.75} />
      <Gloss x={14} y={8.4} rx={4} ry={0.9} rot={0} o={0.6} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- lanterns */

/** A post with a hook to the right (the lamp hangs at hx, hy). */
function Post({ color, shade, hook = '#33574a' }: { color: string; shade: string; hook?: string }) {
  return (
    <>
      <Tube d="M22 14 Q22 9 27 9 H39 Q43.5 9 43.5 13" w={4.4} fill={hook} />
      <Blob d={rrect(18.5, 11, 7, 44, 3.4)} fill={color} shade={shade} off={[-1.2, -1]} />
      <Blob d="M14 58 Q14 52.5 22 52.5 Q30 52.5 30 58 Z" fill={shade} shade={shade} sw={2.4} />
    </>
  );
}

const Glow = ({ x, y, r, color }: { x: number; y: number; r: number; color: string }) => (
  <Detail>
    <circle cx={x} cy={y} r={r} fill={color} opacity={0.28} />
  </Detail>
);

export function GlassLanternSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Glow x={43.5} y={29} r={13} color="#ffd68c" />
      <Post color="#8a5a36" shade="#6e4528" />
      <Blob d={rrect(37, 21.5, 13, 16, 5.5)} fill="#ffe9b8" shade="#ffcf7a" off={[-1, -1]}>
        <path d="M43.5 21 V38 M37 29.5 H50" stroke="#33574a" strokeWidth={1.4} />
      </Blob>
      <Blob d="M35.5 22.5 Q43.5 13.5 51.5 22.5 Z" fill="#33574a" shade="#244236" sw={2.2} />
      <Blob d={rrect(38.5, 37.5, 10, 3.2, 1.6)} fill="#33574a" shade="#244236" sw={2.2} />
      <Blob d={circle(43.5, 15.8, 1.8)} fill="#ffd23f" sw={1.8} />
      <Gloss x={40.6} y={26} rx={1.2} ry={2.6} rot={10} />
    </Sticker>
  );
}

export function PaperLanternSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Glow x={43.5} y={30} r={14} color="#ffb48a" />
      <Post color="#c7b067" shade="#a48f4c" hook="#c7b067" />
      <Line d="M43.5 12 V19" w={1.6} />
      <Blob d={rrect(39, 17.5, 9, 3.4, 1.4)} fill="#3d2b2b" sw={2} />
      <Blob d={ellipse(43.5, 29.5, 10, 9)} fill="#ffb48f" shade="#f28c62" off={[-1.2, -1.2]}>
        <path d="M33.5 26 Q43.5 23 53.5 26 M33 30 H54 M33.5 33.6 Q43.5 36.6 53.5 33.6" fill="none" stroke="#d8503f" strokeWidth={1.3} />
      </Blob>
      <Blob d={rrect(39, 38, 9, 3.4, 1.4)} fill="#3d2b2b" sw={2} />
      <Tube d="M43.5 41.5 V48" w={3.2} fill="#e0574a" />
      <Gloss x={38.6} y={26} rx={1.5} ry={3} rot={20} />
    </Sticker>
  );
}

export function MushroomLampSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Glow x={32} y={26} r={22} color="#ff9fb0" />
      <Blob d="M25 56 Q24 40 27 33 H37 Q40 40 39 56 Z" fill="#fff3df" shade="#ecdcc0" off={[-1.2, -1]}>
        <rect x={29.5} y={45} width={5} height={8} rx={2.5} fill="#b27a4c" />
        <circle cx={33.4} cy={49} r={0.8} fill="#ffd23f" />
      </Blob>
      <Blob d="M9 33.5 C9 17 20 9 32 9 C44 9 55 17 55 33.5 Q32 38.5 9 33.5 Z" fill="#ff8fa3" shade="#f06f88" off={[-1.6, -1.8]}>
        <ellipse cx={22} cy={22} rx={4} ry={3} fill="#fff8ec" />
        <ellipse cx={36} cy={16} rx={3.2} ry={2.4} fill="#fff8ec" />
        <ellipse cx={45} cy={26} rx={3.6} ry={2.6} fill="#fff8ec" />
        <ellipse cx={31} cy={28} rx={2.6} ry={1.9} fill="#fff8ec" />
      </Blob>
      <Blob d="M44 56 Q44 50 46 48.5 H49 Q51 50 50.5 56 Z" fill="#fff3df" sw={2} />
      <Blob d="M41.5 49.5 Q47.5 42 53.5 49.5 Z" fill="#ef5f57" sw={2} />
      <Gloss x={18} y={17} rx={4} ry={2.2} rot={-35} />
    </Sticker>
  );
}

export function BluebellLampSticker(p: StickerProps) {
  const bell = (x: number, y: number, s: number) =>
    `M${x - 3.2 * s} ${y}C${x - 3.6 * s} ${y + 5 * s} ${x - 5.4 * s} ${y + 7.6 * s} ${x - 6.4 * s} ${y + 9.4 * s}Q${x} ${y + 11.4 * s} ${x + 6.4 * s} ${y + 9.4 * s}C${x + 5.4 * s} ${y + 7.6 * s} ${x + 3.6 * s} ${y + 5 * s} ${x + 3.2 * s} ${y}Q${x} ${y - 2.2 * s} ${x - 3.2 * s} ${y}Z`;
  return (
    <Sticker {...p}>
      <Glow x={44} y={26} r={12} color="#b3c2ff" />
      <Glow x={18} y={34} r={9} color="#b3c2ff" />
      <Tube d="M30 56 C29 40 31 26 34 18 C37 11 45 9.5 47.5 15 L47.5 18" w={4.4} fill="#4f9a45" />
      <Tube d="M30.4 38 C25 34 19 33.5 18 37" w={3.2} fill="#4f9a45" />
      <Blob d={leaf(30, 55, -150, 16, 3.4)} fill="#6cbf52" shade="#4f9a45" off={[-0.8, -0.8]} sw={2} />
      <Blob d={leaf(31, 55, -35, 15, 3.2)} fill="#6cbf52" shade="#4f9a45" off={[-0.8, -0.8]} sw={2} />
      <Blob d={bell(47.5, 18, 1.15)} fill="#c9d4ff" shade="#9aa9f0" off={[-1, -1]} />
      <Blob d={bell(18, 36.5, 0.92)} fill="#c9d4ff" shade="#9aa9f0" off={[-1, -1]} />
      <Gloss x={44.6} y={22} rx={1} ry={2.6} rot={20} />
    </Sticker>
  );
}

export function StarLampSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Glow x={32} y={20} r={16} color="#ffd96a" />
      <Blob d={rrect(29, 26, 6, 28, 3)} fill="#34457f" shade="#24315f" off={[-1, -1]}>
        <rect x={28} y={33} width={8} height={2.4} fill="#ffd23f" />
        <rect x={28} y={44} width={8} height={2.4} fill="#ffd23f" />
      </Blob>
      <Blob d="M22 58 Q22 52.5 32 52.5 Q42 52.5 42 58 Z" fill="#34457f" shade="#24315f" sw={2.4} />
      <Blob d={star(32, 19, 14, 6.6, 5, -90)} fill="#ffe48a" shade="#f5c23a" off={[-1.2, -1.2]} />
      <Blob d="M48.5 9.5 A8 8 0 1 0 51.5 24 A6 6 0 1 1 48.5 9.5 Z" fill="#fff1c4" shade="#efd98f" off={[-0.6, -0.6]} sw={2.2} />
      <Detail>
        <path d={sparkle(12, 12, 2.6)} fill="#ffd23f" />
        <path d={sparkle(15, 31, 1.8)} fill="#ffe48a" />
      </Detail>
      <Gloss x={27.5} y={15} rx={1.8} ry={1} rot={-30} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- flower beds */

export function WildflowerPatchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M5 50 C5 40 18 36 32 36 C46 36 59 40 59 50 C59 55 47 57 32 57 C17 57 5 55 5 50 Z" fill="#7bc556" shade="#5aa845" off={[-1.2, -1.6]} />
      <Line d="M17 47 L16 33" w={1.8} color="#4f9a45" />
      <Line d="M28 45 L29 27" w={1.8} color="#4f9a45" />
      <Line d="M39 47 L41 31" w={1.8} color="#4f9a45" />
      <Line d="M49 48 L50 37" w={1.8} color="#4f9a45" />
      <Flower x={16} y={31} r={6.6} petal="#fffaf0" shade="#efe6d2" />
      <Flower x={29} y={24.5} r={7} petal="#7aa6f2" shade="#5b86da" center="#f4f0ff" n={6} />
      <Flower x={41} y={29} r={6.4} petal="#ffd84a" shade="#f2b22e" center="#f2a73a" />
      <Flower x={50.5} y={35.5} r={5.6} petal="#ff9a8a" shade="#ec7b6c" center="#ffe08a" />
      <Flower x={8.5} y={44} r={4.6} petal="#c9a8f0" shade="#a989dc" center="#fff3c2" />
    </Sticker>
  );
}

export function HerbPlanterSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* lavender, rosemary and basil peeking over the box */}
      <Line d="M14 36 V18" w={1.8} color="#6f9a5a" />
      <Line d="M19 36 V21" w={1.8} color="#6f9a5a" />
      {[[14, 17], [14, 22], [14, 27], [19, 20.5], [19, 25.5]].map(([x, y]) => (
        <Blob key={`${x}-${y}`} d={ellipse(x!, y!, 2.3, 3.2)} fill="#a98be0" shade="#8e70cf" off={[-0.5, -0.5]} sw={1.8} />
      ))}
      <Blob d={leaf(29, 36, -100, 15, 2.6)} fill="#4f8f4a" shade="#3c7639" off={[-0.6, -0.6]} sw={1.8} />
      <Blob d={leaf(31, 36, -75, 13, 2.4)} fill="#4f8f4a" shade="#3c7639" off={[-0.6, -0.6]} sw={1.8} />
      <Blob d={ellipse(44, 30, 5.6, 4)} fill="#6cc24f" shade="#52a83c" off={[-0.8, -0.8]} sw={2} />
      <Blob d={ellipse(50.5, 33, 5, 3.6)} fill="#5fb444" shade="#4a9a36" off={[-0.8, -0.8]} sw={2} />
      <Blob d={ellipse(39, 34, 4.6, 3.2)} fill="#5fb444" shade="#4a9a36" off={[-0.8, -0.8]} sw={2} />
      {/* the planter box */}
      <Blob d={rrect(6, 34, 52, 21, 4)} fill="#c08756" shade="#9c693e" off={[-1.4, -1.8]}>
        <path d="M6 44.5 H58" stroke="#8d5b37" strokeWidth={1.6} />
        <path d="M17 34 V55 M47 34 V55" stroke="#a87346" strokeWidth={1.2} opacity={0.7} />
      </Blob>
      <Blob d={rrect(25.5, 37.5, 13, 5.6, 1.4)} fill="#f3e2c2" sw={1.8} />
      <Gloss x={12} y={37.6} rx={3.6} ry={1} rot={0} o={0.7} />
    </Sticker>
  );
}

export function TulipBedSticker(p: StickerProps) {
  const tulip = (x: number, y: number, c: string, sh: string) => (
    <g key={`${x}-${y}`}>
      <Line d={`M${x} ${y + 3} V${y + 15}`} w={1.8} color="#5fa64a" />
      <Blob d={`M${x - 4.4} ${y - 3.4}L${x - 2.2} ${y - 0.8}L${x} ${y - 4.2}L${x + 2.2} ${y - 0.8}L${x + 4.4} ${y - 3.4}Q${x + 4.6} ${y + 4.4} ${x} ${y + 4.4}Q${x - 4.6} ${y + 4.4} ${x - 4.4} ${y - 3.4}Z`} fill={c} shade={sh} off={[-0.8, -0.8]} sw={2} />
    </g>
  );
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 47, 27, 9.5)} fill="#7c5638" shade="#664430" off={[-1, -1.4]}>
        <ellipse cx={32} cy={45.4} rx={22} ry={5.6} fill="#8a6141" opacity={0.6} />
      </Blob>
      <Blob d={leaf(14, 46, -120, 10, 2.2)} fill="#6cbf52" shade="#4f9a45" off={[-0.5, -0.5]} sw={1.8} />
      <Blob d={leaf(50, 46, -60, 10, 2.2)} fill="#6cbf52" shade="#4f9a45" off={[-0.5, -0.5]} sw={1.8} />
      {tulip(16, 31, '#ff5f74', '#e14459')}
      {tulip(26, 26, '#ffd24a', '#efb22a')}
      {tulip(38, 26, '#ff9ab8', '#ec7b9c')}
      {tulip(48, 31, '#ff7a5a', '#e65f40')}
      {tulip(32, 33, '#ff5f74', '#e14459')}
      {[[8, 47], [14, 53], [24, 56], [36, 56.5], [47, 54], [55, 48], [52, 41], [12, 41]].map(([x, y]) => (
        <Blob key={`${x}-${y}`} d={ellipse(x!, y!, 3.6, 2.6)} fill="#d4cbb9" shade="#bdb19c" off={[-0.5, -0.5]} sw={1.8} />
      ))}
    </Sticker>
  );
}

/* ---------------------------------------------------------------- (b11) the decor sets' pieces */

export function DriftwoodBenchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* uprights and the two branches of the back */}
      <Tube d="M14.5 50 L15 18" w={5} fill="#c9bda6" />
      <Tube d="M49.5 50 L49 18" w={5} fill="#c9bda6" />
      <Tube d="M8 20.5 C20 18.5 40 22 56 19.5" w={6.4} fill="#d8cdb8" />
      <Tube d="M9 29.5 C22 28 42 31 55 28.5" w={4.6} fill="#cfc4ae" />
      {/* crossed legs at each end, lashed with rope */}
      <Tube d="M10 55 L22 41" w={4.4} fill="#c9bda6" />
      <Tube d="M22 55 L10 41" w={4.4} fill="#c9bda6" />
      <Tube d="M42 55 L54 41" w={4.4} fill="#c9bda6" />
      <Tube d="M54 55 L42 41" w={4.4} fill="#c9bda6" />
      <Blob d={rrect(5.5, 36, 53, 7.6, 3.6)} fill="#ddd3c0" shade="#bfb29a" off={[-1.2, -1.6]}>
        <path d="M11 39.5 H24 M30 40.5 H44 M48 39 H54" stroke="#b9ab92" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(14, 45, 3.6, 4, 1.4)} fill="#e2cfa6" sw={1.6} />
      <Blob d={rrect(46.4, 45, 3.6, 4, 1.4)} fill="#e2cfa6" sw={1.6} />
      <Blob d={star(45, 34, 5.4, 2.4)} fill="#ff9a7a" shade="#ec7a5a" off={[-0.6, -0.6]} sw={1.9} />
      <Gloss x={16} y={19} rx={4} ry={1} rot={-4} o={0.7} />
      <Gloss x={13} y={38.2} rx={3.6} ry={1} rot={0} o={0.7} />
    </Sticker>
  );
}

export function ToadstoolBenchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* the spotted red cap behind, on two cream stems */}
      <Blob d={rrect(19, 24, 5, 14, 2.4)} fill="#fff3df" sw={2.1} />
      <Blob d={rrect(40, 24, 5, 14, 2.4)} fill="#fff3df" sw={2.1} />
      <Blob d="M6 30 C6 17 18 10 32 10 C46 10 58 17 58 30 Q32 34 6 30 Z" fill="#e6534a" shade="#c63c3c" off={[-1.8, -1.8]}>
        <ellipse cx={18} cy={21} rx={3.4} ry={2.6} fill="#fff8ec" />
        <ellipse cx={30} cy={16} rx={3} ry={2.3} fill="#fff8ec" />
        <ellipse cx={43} cy={18.5} rx={3.4} ry={2.6} fill="#fff8ec" />
        <ellipse cx={51} cy={26} rx={2.4} ry={1.8} fill="#fff8ec" />
        <ellipse cx={36} cy={26} rx={2.2} ry={1.7} fill="#fff8ec" />
        <ellipse cx={11} cy={27} rx={2} ry={1.5} fill="#fff8ec" />
      </Blob>
      {/* the stems under the seat */}
      <Blob d="M13 56 Q12 50 15.5 47 V41 H23.5 V47 Q27 50 26 56 Z" fill="#fff3df" shade="#ecdcc0" off={[-1, -1]} sw={2.2} />
      <Blob d="M38 56 Q37 50 40.5 47 V41 H48.5 V47 Q52 50 51 56 Z" fill="#fff3df" shade="#ecdcc0" off={[-1, -1]} sw={2.2} />
      <Blob d={rrect(7, 35, 50, 7.6, 3.6)} fill="#ecd2a8" shade="#cfae7e" off={[-1.2, -1.6]} />
      <Blob d="M54 57 Q54 53 55.5 52 H57.5 Q59 53 58.6 57 Z" fill="#fff3df" sw={1.8} />
      <Blob d="M52.2 52.6 Q56.5 47.5 60.8 52.6 Z" fill="#ef5f57" sw={1.8} />
      <Gloss x={17} y={15} rx={4} ry={2} rot={-25} />
      <Gloss x={13} y={37.4} rx={3.6} ry={1} rot={0} o={0.7} />
    </Sticker>
  );
}

export function BuoyLanternSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Glow x={43.5} y={31} r={14} color="#ffd08a" />
      <Post color="#a89a84" shade="#8c7e68" hook="#a89a84" />
      <Detail>
        <path d="M18.5 22 H25.5 M18.5 25 H25.5 M18.5 40 H25.5" stroke="#e2cfa6" strokeWidth={1.8} />
      </Detail>
      <Line d="M43.5 12 V19.5" w={1.6} color="#4a4a52" />
      <Blob d={circle(43.5, 19.5, 2.2)} fill="none" sw={1.6} />
      <Blob d="M35 26 Q35 21.5 43.5 21.5 Q52 21.5 52 26 Z" fill="#e8524a" shade="#c8403a" sw={2.2} />
      <Blob d={rrect(35, 25.5, 17, 10, 2)} fill="#fff3dc" shade="#ffd68c" off={[-1, -1]} />
      <Blob d="M35 35 H52 Q51 42 43.5 44 Q36 42 35 35 Z" fill="#e8524a" shade="#c8403a" sw={2.2} />
      <Gloss x={38.6} y={29.5} rx={1.2} ry={2.4} rot={10} />
    </Sticker>
  );
}

export function GlowcapLanternSticker(p: StickerProps) {
  const cap = (x: number, y: number, s: number) => `M${x - 7 * s} ${y + 4 * s}C${x - 7 * s} ${y - 3 * s} ${x - 3.5 * s} ${y - 6 * s} ${x} ${y - 6 * s}C${x + 3.5 * s} ${y - 6 * s} ${x + 7 * s} ${y - 3 * s} ${x + 7 * s} ${y + 4 * s}Q${x} ${y + 2 * s} ${x - 7 * s} ${y + 4 * s}Z`;
  return (
    <Sticker {...p}>
      <Glow x={36} y={14} r={11} color="#9ff0e6" />
      <Glow x={18} y={27} r={9} color="#9ff0e6" />
      <Glow x={48} y={34} r={8} color="#9ff0e6" />
      <Tube d="M31 46 C31 34 33 22 36 15" w={3.8} fill="#f4ead6" />
      <Tube d="M28 46 C26 38 22 32 18.5 28" w={3.4} fill="#f4ead6" />
      <Tube d="M34 46 C38 42 44 38 47.5 35" w={3.2} fill="#f4ead6" />
      <Blob d={cap(36, 14, 1.15)} fill="#c4f6ef" shade="#7fe0d4" off={[-1, -1]} />
      <Blob d={cap(18.5, 27.5, 0.95)} fill="#c4f6ef" shade="#7fe0d4" off={[-1, -1]} />
      <Blob d={cap(47.5, 34.5, 0.82)} fill="#c4f6ef" shade="#7fe0d4" off={[-1, -1]} />
      <Blob d="M18 57 V49 Q18 44.5 32 44.5 Q46 44.5 46 49 V57 Q32 59.5 18 57 Z" fill="#8c5b34" shade="#6f4426" off={[-1.2, -1.2]}>
        <ellipse cx={32} cy={47} rx={12} ry={2.4} fill="#ecca94" />
      </Blob>
      <Blob d={ellipse(21, 46.5, 4.6, 2.2)} fill="#79b85a" shade="#5f9e44" off={[-0.6, -0.6]} sw={1.9} />
      <Blob d={ellipse(42, 47, 3.8, 1.9)} fill="#79b85a" shade="#5f9e44" off={[-0.6, -0.6]} sw={1.9} />
      <Gloss x={32.4} y={10.6} rx={1.8} ry={1} rot={-30} />
    </Sticker>
  );
}

export function ShellBedSticker(p: StickerProps) {
  const shell = (x: number, y: number, c: string, sh: string) => (
    <Blob key={`${x}-${y}`} d={`M${x - 4} ${y + 1.6}Q${x - 4.4} ${y - 3.6} ${x} ${y - 3.8}Q${x + 4.4} ${y - 3.6} ${x + 4} ${y + 1.6}L${x + 1.2} ${y + 1.6}L${x} ${y + 3}L${x - 1.2} ${y + 1.6}Z`} fill={c} shade={sh} off={[-0.6, -0.6]} sw={1.7}>
      <path d={`M${x} ${y + 1.5} V${y - 3} M${x - 2.2} ${y + 1.2} L${x - 2.8} ${y - 2.4} M${x + 2.2} ${y + 1.2} L${x + 2.8} ${y - 2.4}`} stroke={sh} strokeWidth={0.8} />
    </Blob>
  );
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 46, 26, 10)} fill="#f2dcae" shade="#e2c48e" off={[-1, -1.4]}>
        <circle cx={22} cy={45} r={0.7} fill="#d8b878" />
        <circle cx={38} cy={48} r={0.7} fill="#d8b878" />
        <circle cx={30} cy={51} r={0.6} fill="#d8b878" />
      </Blob>
      <Blob d={leaf(16, 44, -115, 13, 1.8)} fill="#b6c27a" shade="#9fb26a" off={[-0.5, -0.5]} sw={1.7} />
      <Blob d={leaf(48, 44, -65, 13, 1.8)} fill="#b6c27a" shade="#9fb26a" off={[-0.5, -0.5]} sw={1.7} />
      {[
        [22, 30, '#ff9fc2'],
        [32, 25, '#ffc1d8'],
        [42, 30, '#ff9fc2'],
        [27, 36, '#ffc1d8'],
        [38, 36.5, '#ff9fc2'],
      ].map(([x, y, c]) => (
        <g key={`${x}-${y}`}>
          <Line d={`M${x} ${Number(y) + 3} V${Number(y) + 12}`} w={1.6} color="#6f9a5a" />
          <Blob d={circle(Number(x), Number(y), 4)} fill={String(c)} shade="#ec7ba2" off={[-0.6, -0.6]} sw={1.9} />
        </g>
      ))}
      {shell(10, 47, '#fff3e4', '#e8d4bc')}
      {shell(19, 54, '#ffc9c2', '#eea69e')}
      {shell(32, 56.5, '#ffd9b0', '#ecb884')}
      {shell(45, 54, '#fff3e4', '#e8d4bc')}
      {shell(54, 47, '#ffc9c2', '#eea69e')}
      <Blob d={star(33, 46.5, 4.2, 1.8)} fill="#ffb08a" sw={1.7} />
    </Sticker>
  );
}

export function MossBedSticker(p: StickerProps) {
  const shroom = (x: number, y: number, s: number, c: string) => (
    <g key={`${x}-${y}`}>
      <Blob d={rrect(x - 1.4 * s, y - 1, 2.8 * s, 6 * s, 1.2 * s)} fill="#fff3df" sw={1.7} />
      <Blob d={`M${x - 4.6 * s} ${y + 0.6}Q${x} ${y - 6 * s} ${x + 4.6 * s} ${y + 0.6}Z`} fill={c} sw={1.8} />
    </g>
  );
  return (
    <Sticker {...p}>
      {/* two ferns behind */}
      {[-150, -120, -95, -70, -40].map((a) => (
        <Blob key={a} d={leaf(23, 42, a, 14, 2.4)} fill="#5fae4e" shade="#4f9a45" off={[-0.5, -0.5]} sw={1.8} />
      ))}
      {[-130, -100, -75, -50].map((a) => (
        <Blob key={a} d={leaf(44, 43, a, 11, 2.2)} fill="#5fae4e" shade="#4f9a45" off={[-0.5, -0.5]} sw={1.8} />
      ))}
      <Blob d="M5 50 C5 41 18 37 32 37 C46 37 59 41 59 50 C59 55.5 47 57.5 32 57.5 C17 57.5 5 55.5 5 50 Z" fill="#6fae4a" shade="#5a9a3c" off={[-1.2, -1.6]}>
        <circle cx={16} cy={45} r={2.4} fill="#93cc62" />
        <circle cx={40} cy={42} r={2} fill="#93cc62" />
        <circle cx={48} cy={50} r={2.4} fill="#93cc62" />
        <circle cx={26} cy={52} r={2} fill="#93cc62" />
      </Blob>
      <Blob d={ellipse(13, 49, 4.4, 3)} fill="#b5b1a8" shade="#9a968e" off={[-0.6, -0.6]} sw={1.8} />
      <Blob d={ellipse(50, 45.5, 3.6, 2.6)} fill="#a6a29a" shade="#8e8a82" off={[-0.6, -0.6]} sw={1.8} />
      {shroom(25, 43, 1.1, '#ef5f57')}
      {shroom(34, 47, 0.9, '#ef5f57')}
      {shroom(42, 50.5, 0.85, '#d9a36a')}
      {shroom(19, 50.5, 0.8, '#d9a36a')}
      <Gloss x={14} y={41.5} rx={3.4} ry={1} rot={-8} o={0.6} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- cottage paints */

interface Look {
  wall: string;
  wallShade: string;
  roof: string;
  roofShade: string;
  door: string;
  doorShade: string;
  /** (b11) The seaside paint: a band of waves round the wall's foot, and a pale middle row on the roof. */
  band?: string;
  roofStripe?: string;
  /** (b11) The toadstool paint: spots on the roof. */
  roofSpots?: string;
}

function Cottage({ look }: { look: Look }) {
  const scallops = (y: number, x0: number, x1: number, n: number) => {
    const w = (x1 - x0) / n;
    let d = '';
    for (let i = 0; i < n; i += 1) d += `A${(w / 2).toFixed(2)} ${(w / 2.2).toFixed(2)} 0 0 0 ${(x1 - (i + 1) * w).toFixed(2)} ${y}`;
    return d;
  };
  return (
    <>
      <Blob d={rrect(39, 9, 6.5, 14, 1.6)} fill="#cf8061" shade="#b56a4f" off={[-0.8, -0.8]} sw={2.2} />
      <Blob d="M14.5 33 H49.5 L48.5 53 Q32 57.5 15.5 53 Z" fill={look.wall} shade={look.wallShade} off={[-1.6, -1.2]}>
        {look.band && <path d="M12 52 V46.5 Q15 44 18 46.5 Q21 49 24 46.5 Q27 44 30 46.5 Q33 49 36 46.5 Q39 44 42 46.5 Q45 49 48 46.5 Q51 44 54 46.5 V52 Z" fill={look.band} />}
        <path d="M12 51 Q32 56 52 51 V60 H12 Z" fill="#cfc5b3" />
        <path d="M15 51.2 Q32 55.8 49 51.2" fill="none" stroke="#a99c86" strokeWidth={1.2} />
      </Blob>
      <Blob d="M20 52.5 V44 Q20 38.5 25 38.5 Q30 38.5 30 44 V53.5 Z" fill={look.door} shade={look.doorShade} off={[-0.8, -0.8]} sw={2.2}>
        <path d="M25 38.5 V54" stroke={look.doorShade} strokeWidth={1.1} />
        <circle cx={28} cy={47} r={0.9} fill="#ffd23f" />
      </Blob>
      <Blob d={circle(40, 42.5, 4.3)} fill="#ffe9b0" sw={2.2}>
        <path d="M40 38 V47 M35.5 42.5 H44.5" stroke="#8a5a36" strokeWidth={1.2} />
      </Blob>
      <Blob d={`M32 8 L54 33 ${scallops(33, 10, 54, 5)} Z`} fill={look.roof} shade={look.roofShade} off={[-2, -1.6]}>
        {look.roofStripe && <path d="M10 17 H54 V25.5 Q51 28.5 48 25.5 Q45 22.5 42 25.5 Q39 28.5 36 25.5 Q33 22.5 30 25.5 Q27 28.5 24 25.5 Q21 22.5 18 25.5 Q15 28.5 10 25.5 Z" fill={look.roofStripe} />}
        <path d={`M21.5 22.5 ${'Q24.5 26 27.5 22.5 Q30.5 26 33.5 22.5 Q36.5 26 39.5 22.5 Q42.5 26 45 22.5'}`} fill="none" stroke={look.roofShade} strokeWidth={1.4} />
        {look.roofSpots && (
          <g fill={look.roofSpots}>
            <ellipse cx={26} cy={20} rx={2.4} ry={1.8} />
            <ellipse cx={38} cy={21} rx={2.2} ry={1.7} />
            <ellipse cx={19} cy={28.5} rx={2.8} ry={2} />
            <ellipse cx={31.5} cy={28} rx={2.6} ry={1.9} />
            <ellipse cx={44.5} cy={29} rx={2.8} ry={2} />
            <ellipse cx={32} cy={14.5} rx={1.6} ry={1.2} />
          </g>
        )}
      </Blob>
      <Blob d={circle(32, 8.2, 1.9)} fill="#ffd23f" sw={1.8} />
      <Gloss x={24} y={20} rx={1.4} ry={4.2} rot={40} o={0.7} />
    </>
  );
}

const LOOKS: Record<string, Look> = {
  classic: { wall: '#fff3dc', wallShade: '#ecd9b6', roof: '#6f9be0', roofShade: '#4f78c4', door: '#99633b', doorShade: '#7a4c2b' },
  sage: { wall: '#e2edcd', wallShade: '#c8d8ab', roof: '#7fae6c', roofShade: '#5f9050', door: '#b97d4f', doorShade: '#97603a' },
  butter: { wall: '#ffe9a6', wallShade: '#f1cf78', roof: '#ec8e6a', roofShade: '#d06f4e', door: '#7eaedb', doorShade: '#5d8fc2' },
  rose: { wall: '#ffdade', wallShade: '#f2bcc4', roof: '#dc7492', roofShade: '#bd5676', door: '#a6dcc4', doorShade: '#80c2a6' },
  sky: { wall: '#d9ecfb', wallShade: '#b8d4ec', roof: '#5070bd', roofShade: '#3a579e', door: '#f6c95c', doorShade: '#dcaa3c' },
  // (b11) the decor sets' paints
  seaside: { wall: '#f8fbff', wallShade: '#dce8f2', roof: '#3d78c2', roofShade: '#2c5fa4', door: '#7fcfc4', doorShade: '#5fb3a6', band: '#5b9be0', roofStripe: '#f2f6fb' },
  toadstool: { wall: '#fff4e2', wallShade: '#efdcbe', roof: '#e6534a', roofShade: '#c63c3c', door: '#a5704a', doorShade: '#87562f', roofSpots: '#fff6e8' },
};

const paintSticker = (look: Look) =>
  function PaintSticker(p: StickerProps) {
    return (
      <Sticker {...p}>
        <Cottage look={look} />
      </Sticker>
    );
  };

/* ---------------------------------------------------------------- little extras */

export function WindChimeSticker(p: StickerProps) {
  const tubes: [number, number, string, string][] = [
    [19, 22, '#cfe9ff', '#a6cff0'],
    [26, 28, '#ffd9e8', '#f2b6cc'],
    [33, 24, '#dff5d0', '#b9e0a4'],
    [40, 30, '#fff0c0', '#ecd290'],
    [47, 21, '#e3d9ff', '#c2b3f2'],
  ];
  return (
    <Sticker {...p}>
      <Line d="M33 4.5 V10" w={1.8} />
      {tubes.map(([x]) => (
        <Line key={x} d={`M${x} 13 V16`} w={1.4} />
      ))}
      <Blob d={rrect(13, 9, 40, 5.6, 2.8)} fill="#b8854f" shade="#97663a" off={[-0.8, -1]} sw={2.2} />
      {tubes.map(([x, len, c, sh]) => (
        <Blob key={x} d={rrect(x - 2.4, 16, 4.8, len, 2.4)} fill={c} shade={sh} off={[-0.6, -0.8]} sw={2} />
      ))}
      <Line d="M33 14.5 V45" w={1.4} />
      <Blob d={circle(33, 41, 2.8)} fill="#ffd23f" sw={1.8} />
      <Blob d={heart(33, 52.5, 5.4)} fill="#ff9fb6" shade="#ef7d9a" off={[-0.8, -1]} sw={2} />
      <Gloss x={18.2} y={21} rx={0.7} ry={2.4} rot={0} />
      <Gloss x={39.2} y={21} rx={0.7} ry={2.4} rot={0} />
    </Sticker>
  );
}

export function BuntingSticker(p: StickerProps) {
  const flags: [number, number, string, string][] = [
    [10.5, 21.5, '#ff8f8f', '#e86f72'],
    [21, 27, '#ffd86a', '#efbd42'],
    [32, 29, '#8fd3f4', '#66b8e2'],
    [43, 27, '#a8e6a0', '#82cd79'],
    [53.5, 21.5, '#c9a8f0', '#a989dc'],
  ];
  return (
    <Sticker {...p}>
      <Tube d="M3.5 15 Q32 34 60.5 15" w={2.6} fill="#f6efe2" />
      {flags.map(([x, y, c, sh], i) => (
        <Blob
          key={x}
          d={`M${x - 5.2} ${y - 1.2}L${x + 5.2} ${y + (i < 2 ? 1.4 : i > 2 ? -1.4 : 0)}L${x + (i < 2 ? 1 : i > 2 ? -1 : 0)} ${y + 13}Z`}
          fill={c}
          shade={sh}
          off={[-0.6, -0.8]}
          sw={2.1}
        />
      ))}
      <Blob d={circle(3.5, 15, 2.4)} fill="#b8854f" sw={1.8} />
      <Blob d={circle(60.5, 15, 2.4)} fill="#b8854f" sw={1.8} />
    </Sticker>
  );
}

export function BirdbathSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M21 57 Q21 51.5 27 50 L28.5 33 H35.5 L37 50 Q43 51.5 43 57 Z" fill="#e2dccf" shade="#c8bfae" off={[-1.2, -1]} />
      <Blob d="M7 22 Q7 20 10 20 H54 Q57 20 57 22 Q55 33 32 34 Q9 33 7 22 Z" fill="#e2dccf" shade="#c8bfae" off={[-1.6, -1.8]} />
      <Blob d={ellipse(32, 21.4, 22, 3.6)} fill="#8fd3f0" sw={2}>
        <ellipse cx={25} cy={20.6} rx={7} ry={1.2} fill="#c9f0ff" />
      </Blob>
      <Blob d={ellipse(44.5, 52.5, 6, 2.6)} fill="#78b65a" shade="#5f9e44" off={[-0.5, -0.5]} sw={1.8} />
      <Detail>
        <path d={sparkle(48, 12, 2.6)} fill="#c9f0ff" />
        <path d={sparkle(16, 11.5, 1.8)} fill="#c9f0ff" />
      </Detail>
      <Gloss x={14} y={25} rx={3.4} ry={1.1} rot={10} />
    </Sticker>
  );
}

export function PicnicBlanketSticker(p: StickerProps) {
  const cloth = 'M4 40 L22 25 L60 30 L46 50 Z';
  return (
    <Sticker {...p}>
      <Blob d={cloth} fill="#fff7f0">
        {/* gingham: soft pink bands both ways, deeper where they cross */}
        <g opacity={0.9}>
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={`a${i}`} d={`M${8 + i * 9.6} ${36.6 + i * 1.1} L${23 + i * 7.6} ${26.4 + i * 1}`} stroke="#f9bcbc" strokeWidth={4.4} />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <path key={`b${i}`} d={`M${8 + i * 4.5} ${37 - i * 3.6} L${50 + i * 2.8} ${46 - i * 4}`} stroke="#f37f86" strokeWidth={3.6} opacity={0.75} />
          ))}
        </g>
      </Blob>
      <Blob d={rrect(34, 22, 17, 11, 3)} fill="#d9a55c" shade="#c08a44" off={[-1, -1.2]}>
        <path d="M34 26 H51 M34 29.5 H51" stroke="#b8803e" strokeWidth={1.2} />
      </Blob>
      <Tube d="M36.5 23 Q42.5 12 48.5 23" w={3} fill="#c08a44" />
      <Blob d={rrect(33, 20.5, 19, 3.6, 1.8)} fill="#f4c2c2" sw={1.8} />
      <Blob d="M14 38 L14.6 44 Q17.5 46 20.4 44 L21 38 Z" fill="#fffaf3" sw={2}>
        <rect x={13} y={39.6} width={9} height={1.8} fill="#8fd3f4" />
      </Blob>
      <Blob d={ellipse(26, 40.5, 4.4, 1.8)} fill="#fffaf3" sw={1.8} />
      <Detail>
        <circle cx={25} cy={39.8} r={1.3} fill="#d94f6a" />
        <circle cx={27.4} cy={40.2} r={1.2} fill="#7a5cc8" />
      </Detail>
    </Sticker>
  );
}

/* ---------------------------------------------------------------- framed postcard sets */

type Shape = { d: string; fill: string };

const FRAMES: Record<string, { bg: [string, string]; wood: string; woodShade: string; art: Shape[] }> = {
  meadow: {
    bg: ['#bfe6ff', '#e8f6ff'],
    wood: '#c48c55',
    woodShade: '#9e6b3d',
    art: [
      { d: 'M15 46 Q24 32 36 46 Z', fill: '#7cc35a' },
      { d: 'M28 46 Q40 34 50 46 Z', fill: '#5fae4e' },
      { d: circle(41, 24, 4.2), fill: '#ffd23f' },
      { d: circle(22, 41, 1.8), fill: '#fffaf0' },
    ],
  },
  pond: {
    bg: ['#d6f0ff', '#6cc3e6'],
    wood: '#9b6a3e',
    woodShade: '#7a5030',
    art: [
      { d: 'M15 46 V35 Q32 31 49 35 V46 Z', fill: '#5fb6dc' },
      { d: ellipse(27, 40, 6, 2.4), fill: '#5fb04a' },
      { d: circle(36, 39, 1.8), fill: '#ffb3cc' },
    ],
  },
  sky: {
    bg: ['#8fcdf5', '#e6f4ff'],
    wood: '#cf9660',
    woodShade: '#a8733f',
    art: [
      { d: 'M19 36 a4 4 0 0 1 6 -4 a5 5 0 0 1 9 0 a4 4 0 0 1 3 7 h-15 a3.5 3.5 0 0 1 -3 -3 Z', fill: '#ffffff' },
      { d: star(41.5, 22.5, 4, 1.9), fill: '#ffd23f' },
    ],
  },
  honey: {
    bg: ['#ffcf6a', '#fff0c4'],
    wood: '#c48c55',
    woodShade: '#9e6b3d',
    art: [
      { d: 'M15 46 Q32 36 49 46 Z', fill: '#e8a33a' },
      { d: bloom(32, 29, 8, 6), fill: '#fff6dc' },
      { d: circle(32, 29, 2.6), fill: '#ffb21f' },
    ],
  },
  starlight: {
    bg: ['#1f2f6e', '#3b3f9c'],
    wood: '#d9b33a',
    woodShade: '#b08a1c',
    art: [
      { d: star(29, 31, 7, 3.2), fill: '#ffd25a' },
      { d: circle(42, 22, 1.2), fill: '#ffffff' },
      { d: circle(20, 41, 1), fill: '#ffffff' },
      { d: circle(42, 40, 1), fill: '#cfefff' },
    ],
  },
  prism: {
    bg: ['#a9b9ff', '#ffdcea'],
    wood: '#e9c46a',
    woodShade: '#c9a040',
    art: [
      { d: 'M17 44 A15 15 0 0 1 47 44 H43 A11 11 0 0 0 21 44 Z', fill: '#ff9fb6' },
      { d: 'M21 44 A11 11 0 0 1 43 44 H39.5 A7.5 7.5 0 0 0 24.5 44 Z', fill: '#ffe27a' },
      { d: 'M24.5 44 A7.5 7.5 0 0 1 39.5 44 H36 A4 4 0 0 0 28 44 Z', fill: '#9fe0c8' },
    ],
  },
};

const frameSticker = (set: string) =>
  function FramedSetSticker(p: StickerProps) {
    const f = FRAMES[set]!;
    return (
      <Sticker {...p}>
        <Line d="M32 6.5 L20 14.5 M32 6.5 L44 14.5" w={1.6} />
        <Blob d={circle(32, 6.5, 2)} fill="#ffd23f" sw={1.8} />
        <Blob d={rrect(8, 14, 48, 40, 5)} fill={f.wood} shade={f.woodShade} off={[-1.6, -2]}>
          <rect x={14} y={20} width={36} height={28} rx={1.5} fill={f.bg[1]} />
          <rect x={14} y={20} width={36} height={14} rx={1.5} fill={f.bg[0]} opacity={0.85} />
          {f.art.map((s, i) => (
            <path key={i} d={s.d} fill={s.fill} />
          ))}
          <rect x={14} y={20} width={36} height={28} rx={1.5} fill="none" stroke={f.woodShade} strokeWidth={1.4} />
        </Blob>
        <Gloss x={14} y={17} rx={4} ry={1} rot={0} o={0.6} />
      </Sticker>
    );
  };

export const DECOR_STICKERS = {
  'garden-bench': GardenBenchSticker,
  'log-bench': LogBenchSticker,
  'painted-bench': PaintedBenchSticker,
  'swing-seat': SwingSeatSticker,
  'glass-lantern': GlassLanternSticker,
  'paper-lantern': PaperLanternSticker,
  'mushroom-lamp': MushroomLampSticker,
  'bluebell-lamp': BluebellLampSticker,
  'star-lamp': StarLampSticker,
  'wildflower-patch': WildflowerPatchSticker,
  'herb-planter': HerbPlanterSticker,
  'tulip-bed': TulipBedSticker,
  'paint-classic': paintSticker(LOOKS.classic!),
  'paint-sage': paintSticker(LOOKS.sage!),
  'paint-butter': paintSticker(LOOKS.butter!),
  'paint-rose': paintSticker(LOOKS.rose!),
  'paint-sky': paintSticker(LOOKS.sky!),
  // (b11) the decor sets
  'driftwood-bench': DriftwoodBenchSticker,
  'toadstool-bench': ToadstoolBenchSticker,
  'buoy-lantern': BuoyLanternSticker,
  'glowcap-lantern': GlowcapLanternSticker,
  'shell-bed': ShellBedSticker,
  'moss-bed': MossBedSticker,
  'paint-seaside': paintSticker(LOOKS.seaside!),
  'paint-toadstool': paintSticker(LOOKS.toadstool!),
  'wind-chime': WindChimeSticker,
  bunting: BuntingSticker,
  birdbath: BirdbathSticker,
  'picnic-blanket': PicnicBlanketSticker,
  'framed-meadow': frameSticker('meadow'),
  'framed-pond': frameSticker('pond'),
  'framed-sky': frameSticker('sky'),
  'framed-honey': frameSticker('honey'),
  'framed-starlight': frameSticker('starlight'),
  'framed-prism': frameSticker('prism'),
} as const;

export type DecorSticker = keyof typeof DECOR_STICKERS;
