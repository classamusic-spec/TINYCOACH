/**
 * Stamp motifs, part 5: treats (honey jar, heart, strawberry, balloon). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, leaf, poly, sparkle, type StickerComponent, type StickerProps } from './core';

const f = (n: number) => Number(n.toFixed(2));

/** A plump heart: lobes `top`, half width `w`, tip `tip`·w below the lobes. */
export function heart(cx: number, top: number, w: number, tip = 1.78): string {
  const P = (u: number, v: number) => `${f(cx + u * w)} ${f(top + v * w)}`;
  return (
    `M${P(0, tip)}C${P(-0.52, tip - 0.32)} ${P(-1.03, tip - 0.68)} ${P(-1.03, 0.6)}` +
    `C${P(-1.03, 0.24)} ${P(-0.75, 0)} ${P(-0.43, 0)}C${P(-0.22, 0)} ${P(-0.07, 0.11)} ${P(0, 0.27)}` +
    `C${P(0.07, 0.11)} ${P(0.22, 0)} ${P(0.43, 0)}C${P(0.75, 0)} ${P(1.03, 0.24)} ${P(1.03, 0.6)}` +
    `C${P(1.03, tip - 0.68)} ${P(0.52, tip - 0.32)} ${P(0, tip)}Z`
  );
}

/** Flat-topped hexagon (a honeycomb cell). */
const hexagon = (cx: number, cy: number, r: number) =>
  poly(Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r] as const), cx, cy);

/* -------------------------------------------------------------- honey jar */

const JAR = 'M20 26 C14 27.5 11 33 11 41 C11 50.5 16 56 24 56 H40 C48 56 53 50.5 53 41 C53 33 50 27.5 44 26 Z';
const CLOTH =
  'M22 21.5 C19.5 16 24 11 32 11 C40 11 44.5 16 42 21.5 C46.5 23 49.5 26.5 50.5 30.5 Q47 33 43.5 31 Q39.5 33.6 35.5 31.4 Q32 34 28.5 31.4 Q24.5 33.6 20.5 31 Q17 33 13.5 30.5 C14.5 26.5 17.5 23 22 21.5 Z';
const DRIP_L = 'M15.5 29.5 C16.4 34 17 38 17.3 41.4 A2.9 2.9 0 0 0 23.1 41.4 C23.1 37.6 23.6 33.6 24.8 29.5 Z';
const DRIP_R = 'M40.5 30 C40.8 31.6 41 32.6 41.1 33.6 A2.1 2.1 0 0 0 45.3 33.6 C45.3 32.4 45.6 31.2 46.4 30 Z';

export function HoneySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={JAR} fill="#f5b829" shade="#e2961c" />
      <Blob d={DRIP_L} fill="#ffd35a" shade="#f5b829" off={[-0.8, -1]} sw={2} />
      <Blob d={DRIP_R} fill="#ffd35a" shade="#f5b829" off={[-0.8, -1]} sw={2} />
      <Blob d={hexagon(32, 46.4, 6.6)} fill="#fff6dc" shade="#efdcae" off={[-0.8, -1]} sw={1.9}>
        <path d={heart(32, 43.6, 3.1, 1.7)} fill="#f37c8e" />
      </Blob>
      <Blob d={CLOTH} fill="#fff1dc" shade="#efd6b2">
        <path d="M27.5 13.5 Q29.5 17 28.6 20.8 M36.5 13.5 Q34.5 17 35.4 20.8" fill="none" stroke="#e6cba3" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Tube d="M21.6 21.8 Q32 24.6 42.4 21.8" w={3.8} fill="#f37c8e" />
      {/* a little bow at the front of the string */}
      <Blob d={leaf(32, 23.3, 196, 8.2, 2.5)} fill="#f37c8e" shade="#e2596e" off={[-0.6, -0.9]} sw={1.8} />
      <Blob d={leaf(32, 23.3, -16, 8.2, 2.5)} fill="#f37c8e" shade="#e2596e" off={[-0.6, -0.9]} sw={1.8} />
      <Detail>
        <circle cx={32} cy={23.3} r={2} fill="#e2596e" stroke={INK} strokeWidth={1.4} />
      </Detail>
      <Gloss x={15.6} y={46} rx={1.8} ry={3.8} rot={10} o={0.75} />
      <Gloss x={19.6} y={38.6} rx={0.9} ry={0.9} o={0.9} />
      <Gloss x={26} y={14.4} rx={2.6} ry={1.4} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ heart */

export function HeartSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={heart(32, 13.5, 21.5)} fill="#ff8fb0" shade="#e85d88" off={[-2.6, -3.2]} />
      <Blob d={sparkle(52.5, 10.5, 4.6)} fill="#fff6c8" sw={1.7} />
      <Gloss x={19.5} y={22.5} rx={4.4} ry={2.6} rot={-48} />
      <Gloss x={25.8} y={17.6} rx={1.3} ry={1.1} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- strawberry */

const BERRY = 'M32 56 C22 54 12.5 44.5 12.5 32 C12.5 24.5 18 20 25 20 C28 20 30 21 32 22 C34 21 36 20 39 20 C46 20 51.5 24.5 51.5 32 C51.5 44.5 42 54 32 56 Z';
const CALYX =
  'M14.5 25.5 Q20 20 24.5 21.2 Q21.5 17 22.5 15 Q28.5 15.4 32 19 Q35.5 15.4 41.5 15 Q42.5 17 39.5 21.2 Q44 20 49.5 25.5 Q42.5 27.8 37.5 24.8 Q35.5 29.4 32 30.4 Q28.5 29.4 26.5 24.8 Q21.5 27.8 14.5 25.5 Z';
const SEEDS = [
  [20.5, 34],
  [28, 35.5],
  [36, 35.5],
  [43.5, 34],
  [24, 42],
  [32, 43],
  [40, 42],
  [20.5, 48.5],
  [28, 49.8],
  [36, 49.8],
  [43.5, 48.5],
] as const;

export function StrawberrySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32.4 20 C32.4 15.6 33.4 12 36.6 9.4" w={4.2} fill="#6aa84a" />
      <Blob d={BERRY} fill="#f2615a" shade="#d8443f">
        <g fill="#fff3c4">
          {SEEDS.map(([x, y]) => (
            <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={1.2} ry={1.75} />
          ))}
        </g>
      </Blob>
      <Blob d={CALYX} fill="#7bc043" shade="#5a9a35" off={[-1.2, -1.6]} sw={2.3} />
      <Gloss x={18.6} y={38} rx={1.9} ry={4.2} rot={18} o={0.8} />
      <Gloss x={21.4} y={19.6} rx={1.7} ry={1} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- balloon */

const BALLOON = 'M32 43 C21.5 43 14 34 14 23.5 C14 13 22 6.5 32 6.5 C42 6.5 50 13 50 23.5 C50 34 42.5 43 32 43 Z';
const KNOT = 'M28.4 42 H35.6 L33.7 46.8 Q32 47.8 30.3 46.8 Z';

export function BalloonSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M32 46.8 C28.4 49.4 35.4 51.6 32 54.6 C29.8 56.5 31 58.2 33.6 58" w={2} />
      <Blob d={KNOT} fill="#ec6478" sw={1.9} />
      <Blob d={BALLOON} fill="#ff8e94" shade="#ec6478" off={[-2.6, -3]} />
      {/* humming: one little note */}
      <Line d="M54.6 14.4 V6.6 Q57 7.4 57.6 10" w={1.8} />
      <Blob d="M50 14.9 C50 13.4 51.6 12.3 53.2 12.6 C54.6 12.9 55.2 14.2 54.6 15.4 C53.9 16.7 52 17.3 50.9 16.6 C50.3 16.2 50 15.6 50 14.9 Z" fill={INK} sw={1.2} />
      <Gloss x={22.8} y={17} rx={2.6} ry={5.8} rot={30} />
      <Gloss x={28} y={11} rx={1.3} ry={1.05} o={0.9} />
    </Sticker>
  );
}

/** Keyed by PostcardStamp. */
export const TREAT_STAMPS = {
  honey: HoneySticker,
  heart: HeartSticker,
  strawberry: StrawberrySticker,
  balloon: BalloonSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
