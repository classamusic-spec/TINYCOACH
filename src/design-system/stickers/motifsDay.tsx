/**
 * Stamp motifs, part 4: the day sky (sun, cloud, rainbow, kite). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Line, Sticker, circle, poly, puffs, sparkle, type StickerComponent, type StickerProps } from './core';
import { TinyFace, softStar } from './motifsNight';

/* -------------------------------------------------------------------- sun */

const RAYS = softStar(32, 32, 27, 19.8, 8, -90, 5.2, 2.4);

export function SunSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={RAYS} fill="#ffb347" shade="#f3962c" off={[-1.8, -2.2]} />
      <Blob d={circle(32, 32, 17.5)} fill="#ffd23f" shade="#f5b829" off={[-2, -2.4]} sw={2.4} />
      <TinyFace x={32} y={32.5} gap={4.8} />
      <Gloss x={24.6} y={24.2} rx={3.4} ry={1.9} rot={-40} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ cloud */

const CLOUD = puffs([
  [13.5, 40, 7.5],
  [21.5, 30.5, 9.5],
  [33.5, 24, 12],
  [46, 30, 9.5],
  [51.5, 40, 7],
  [41, 45, 8.5],
  [25, 45.5, 8.5],
]);

export function CloudSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={CLOUD} fill="#ffffff" shade="#dfe7f5" />
      <TinyFace x={32} y={37} gap={5} />
      <Gloss x={24.5} y={25} rx={3.6} ry={1.9} rot={-35} o={0.9} />
      <Gloss x={30} y={16.4} rx={1.7} ry={1.05} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- rainbow */

const ARCH_R = 24.5;
const ARCH_IN = 9.5;
const ARCH = `M${32 - ARCH_R} 46V43A${ARCH_R} ${ARCH_R} 0 0 1 ${32 + ARCH_R} 43V46H${32 + ARCH_IN}V43A${ARCH_IN} ${ARCH_IN} 0 0 0 ${32 - ARCH_IN} 43V46Z`;
const BANDS = ['#ff9aa8', '#ffc77a', '#fff08a', '#a8eeb0', '#9fd2ff'];
const FOOT_L = puffs([
  [10, 45.5, 5],
  [15, 39.5, 6.2],
  [22, 41.5, 5.6],
  [23, 48, 4.8],
  [15.5, 50, 5.4],
]);
const FOOT_R = puffs([
  [42, 41.5, 5.6],
  [49, 39.5, 6.2],
  [54, 45.5, 5],
  [48.5, 50, 5.4],
  [41, 48, 4.8],
]);

export function RainbowSticker(p: StickerProps) {
  const step = (ARCH_R - ARCH_IN) / BANDS.length;
  return (
    <Sticker {...p}>
      {/* the space under the arch stays part of the die-cut */}
      <Blob d={`M${32 - ARCH_IN} 48V43A${ARCH_IN} ${ARCH_IN} 0 0 1 ${32 + ARCH_IN} 43V48Z`} fill="none" sw={0} />
      <Blob d={ARCH} fill={BANDS[2]!}>
        {BANDS.map((c, i) => {
          const r = ARCH_R - step * (i + 0.5);
          return <path key={c} d={`M${32 - r} 47V43A${r} ${r} 0 0 1 ${32 + r} 43V47`} fill="none" stroke={c} strokeWidth={step + 0.4} />;
        })}
      </Blob>
      <Blob d={FOOT_L} fill="#ffffff" shade="#dfe7f5" off={[-1.6, -2]} sw={2.4} />
      <Blob d={FOOT_R} fill="#ffffff" shade="#dfe7f5" off={[-1.6, -2]} sw={2.4} />
      <Gloss x={15.6} y={27} rx={1.3} ry={3.8} rot={42} o={0.75} />
      <Gloss x={12.6} y={38.6} rx={1.8} ry={1.1} rot={-35} o={0.9} />
      <Gloss x={46.6} y={38.6} rx={1.8} ry={1.1} rot={-35} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- kite */

const KITE_AT = [28, 25, -16] as const;
const kite = (pts: readonly (readonly [number, number])[]) => poly(pts, ...KITE_AT);
const KITE = kite([
  [0, -19],
  [14, -5],
  [0, 23],
  [-14, -5],
]);
const KITE_PANELS = [
  { c: '#ff9fbb', d: kite([[0, -19], [0, -5], [-14, -5]]) },
  { c: '#7fd0ee', d: kite([[0, -19], [14, -5], [0, -5]]) },
  { c: '#f27aa0', d: kite([[14, -5], [0, 23], [0, -5]]) },
  { c: '#a8e6f7', d: kite([[0, 23], [-14, -5], [0, -5]]) },
];
/** A little bow on the tail string, centred on (x, y). */
const bow = (x: number, y: number) =>
  `M${x} ${y}L${x - 3.8} ${y - 2.7}Q${x - 5} ${y} ${x - 3.8} ${y + 2.7}ZM${x} ${y}L${x + 3.8} ${y - 2.7}Q${x + 5} ${y} ${x + 3.8} ${y + 2.7}Z`;
const TAIL = 'M34.3 47.1C35.5 52 38 54 41 52.5C44 51 45.5 49 48.5 50C51.5 51 51.5 54 54.6 53.8';
const BOWS = [
  [41, 52.5, '#ffe27a'],
  [48.5, 50, '#ff8fb0'],
  [54.6, 53.8, '#9fe0f5'],
] as const;

export function KiteSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={sparkle(50.5, 13, 4.2)} fill="#fff6c8" sw={1.6} />
      <Line d={TAIL} w={1.8} />
      {BOWS.map(([x, y, c]) => (
        <Blob key={x} d={bow(x, y)} fill={c} sw={1.5} />
      ))}
      <Blob d={KITE} fill="#ff9fbb">
        {KITE_PANELS.map((q) => (
          <path key={q.c} d={q.d} fill={q.c} />
        ))}
        <path d={kite([[0, -19], [0, 23]]).replace('Z', '')} fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
        <path d={kite([[-14, -5], [14, -5]]).replace('Z', '')} fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      </Blob>
      <Detail>
        {BOWS.map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r={1.1} fill={INK} />
        ))}
      </Detail>
      <Gloss x={19.6} y={19.4} rx={1.5} ry={3.6} rot={34} o={0.8} />
    </Sticker>
  );
}

/** Keyed by PostcardStamp. */
export const DAY_STAMPS = {
  sun: SunSticker,
  cloud: CloudSticker,
  rainbow: RainbowSticker,
  kite: KiteSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
