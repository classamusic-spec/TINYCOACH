/**
 * Stamp motifs, part 3: little critters (ladybug, bee, firefly, snail, shell). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Line, Sticker, circle, ellipse, poly, puffs, sparkle, type StickerComponent, type StickerProps } from './core';

const f = (n: number) => Number(n.toFixed(2));

/** An ellipse rotated by `rot` degrees (SVG space), as one closed path. */
export function oval(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const a = (rot * Math.PI) / 180;
  const dx = Math.cos(a) * rx;
  const dy = Math.sin(a) * rx;
  return `M${f(cx - dx)} ${f(cy - dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx + dx)} ${f(cy + dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx - dx)} ${f(cy - dy)}Z`;
}

/**
 * The kit's tiny face (the mushroom's): ink dot eyes with a glint, a small smile and blush. (x, y) is the
 * middle of the eye line, `gap` the distance between the eyes, `k` scales everything.
 */
export function CritterFace({ x, y, gap, k = 1, blush = '#ffb2a8' }: { x: number; y: number; gap: number; k?: number; blush?: string }) {
  const g = gap / 2;
  return (
    <Detail>
      <ellipse cx={x - g - 2.3 * k} cy={y + 2.9 * k} rx={1.75 * k} ry={1.05 * k} fill={blush} />
      <ellipse cx={x + g + 2.3 * k} cy={y + 2.9 * k} rx={1.75 * k} ry={1.05 * k} fill={blush} />
      <circle cx={x - g} cy={y} r={1.45 * k} fill={INK} />
      <circle cx={x + g} cy={y} r={1.45 * k} fill={INK} />
      <circle cx={x - g - 0.45 * k} cy={y - 0.5 * k} r={0.5 * k} fill="#fff" />
      <circle cx={x + g - 0.45 * k} cy={y - 0.5 * k} r={0.5 * k} fill="#fff" />
      <path d={`M${f(x - 1.6 * k)} ${f(y + 2.5 * k)}Q${f(x)} ${f(y + 3.9 * k)} ${f(x + 1.6 * k)} ${f(y + 2.5 * k)}`} fill="none" stroke={INK} strokeWidth={1.3 * k} strokeLinecap="round" />
    </Detail>
  );
}

/* ----------------------------------------------------------------- ladybug */

const LADY_DARK = '#34433c';
const LADY_SPOTS = [
  [22.6, 35.6, 3.1],
  [41.4, 35.6, 3.1],
  [20.8, 45.2, 2.7],
  [43.2, 45.2, 2.7],
  [26.8, 51.4, 2.4],
  [37.2, 51.4, 2.4],
  [32, 42.6, 2.9],
] as const;

export function LadybugSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M27.5 14.5 C26.4 11.8 24.6 10 22 9.3" w={2} />
      <Line d="M36.5 14.5 C37.6 11.8 39.4 10 42 9.3" w={2} />
      <Blob d={circle(20.9, 9, 2.3)} fill={LADY_DARK} sw={1.8} />
      <Blob d={circle(43.1, 9, 2.3)} fill={LADY_DARK} sw={1.8} />
      <Blob d={circle(32, 39.5, 17.5)} fill="#f2615a" shade="#d8443f">
        <path d="M32 22 V58" stroke={INK} strokeWidth={1.9} />
        <g fill={INK}>
          {LADY_SPOTS.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
      </Blob>
      <Blob d={ellipse(32, 21.8, 11.6, 9.6)} fill={LADY_DARK} shade="#283530" off={[-1.4, -1.8]}>
        <ellipse cx={23.6} cy={25.4} rx={1.9} ry={1.1} fill="#ff8f9e" opacity={0.9} />
        <ellipse cx={40.4} cy={25.4} rx={1.9} ry={1.1} fill="#ff8f9e" opacity={0.9} />
        <circle cx={27.3} cy={21.4} r={2.5} fill="#fff" />
        <circle cx={36.7} cy={21.4} r={2.5} fill="#fff" />
        <circle cx={27.6} cy={21.8} r={1.45} fill={INK} />
        <circle cx={36.4} cy={21.8} r={1.45} fill={INK} />
        <circle cx={27.1} cy={21.2} r={0.5} fill="#fff" />
        <circle cx={35.9} cy={21.2} r={0.5} fill="#fff" />
        <path d="M30.3 25.4 Q32 27 33.7 25.4" fill="none" stroke="#fff8ec" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Gloss x={19.4} y={31.4} rx={2.8} ry={1.6} rot={-50} o={0.8} />
      <Gloss x={25.8} y={15.8} rx={2.1} ry={1.1} rot={-25} o={0.35} />
    </Sticker>
  );
}

/* --------------------------------------------------------------------- bee */

const BEE_BROWN = '#5a3a22';

export function BeeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={poly([[48.5, 35.2], [57, 38.4], [48.5, 41.8]])} fill={BEE_BROWN} sw={1.8} />
      <Blob d={oval(38, 19.6, 6.2, 9, 24)} fill="#dff1fb" shade="#b8dcf2" off={[-1.2, -1.6]} sw={2.2} />
      <Blob d={oval(28.6, 18.6, 6.8, 9.8, -16)} fill="#dff1fb" shade="#b8dcf2" off={[-1.2, -1.6]} sw={2.2} />
      <Line d="M17.6 26 C16.2 22 14.2 19.4 11.8 18" w={2} />
      <Line d="M22.6 24 C22.2 20 21.2 17.2 19.4 14.8" w={2} />
      <Blob d={circle(10.9, 17.4, 2.1)} fill={BEE_BROWN} sw={1.6} />
      <Blob d={circle(18.9, 14, 2.1)} fill={BEE_BROWN} sw={1.6} />
      <Blob d={ellipse(31, 38, 19.5, 15.5)} fill="#ffd23f" shade="#f0b52a">
        <g fill="none" stroke={BEE_BROWN} strokeWidth={4.6} strokeLinecap="round">
          <path d="M35.6 21 C32.6 30 32.6 46 35.6 55" />
          <path d="M44.6 23 C42.2 31 42.2 45 44.6 53" />
        </g>
      </Blob>
      <CritterFace x={22.6} y={37.4} gap={7.4} />
      <Gloss x={18.6} y={28.6} rx={3.6} ry={2} rot={-30} />
      <Gloss x={25.4} y={14} rx={1.4} ry={2.6} rot={-16} o={0.9} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- firefly */

const GLOW = puffs(
  Array.from({ length: 9 }, (_, i) => {
    const a = ((-90 + i * 40) * Math.PI) / 180;
    return [42 + Math.cos(a) * 9.4, 41.6 + Math.sin(a) * 9.4, 5.4] as const;
  }),
);

export function FireflySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={GLOW} fill="#fff8c4" ink="#e6c94a" sw={1.6} />
      <Blob d={sparkle(55.4, 21.6, 3.6)} fill="#fff27a" sw={1.5} />
      <Blob d={oval(33.6, 21, 4.4, 7.6, 18)} fill="#e6eeff" shade="#c6d3f4" off={[-1, -1.2]} sw={1.9} />
      <Blob d={oval(40.4, 24.6, 4.2, 7.2, 50)} fill="#e6eeff" shade="#c6d3f4" off={[-1, -1.2]} sw={1.9} />
      <Blob d={circle(42.4, 42, 8.6)} fill="#fff27a" shade="#e2ee5a" off={[-1.6, -2]}>
        <path d="M33.6 44.8 Q39.6 41.6 41.8 34" fill="none" stroke="#d9e04e" strokeWidth={1.5} strokeLinecap="round" />
        <circle cx={45} cy={44.2} r={3} fill="#fffde0" opacity={0.9} />
      </Blob>
      <Blob d={oval(31, 31.6, 11.6, 8.2, 40)} fill="#5d6bb0" shade="#47549a" off={[-1.6, -2]}>
        <path d="M24 26 Q31 32.4 37.6 38.4" fill="none" stroke="#47549a" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Line d="M16.2 15.6 C14.8 12.6 12.8 10.6 10.6 9.8" w={1.8} />
      <Line d="M21.8 14.8 C22.4 11.8 23.8 9.6 25.8 8.4" w={1.8} />
      <Blob d={circle(9.8, 9.4, 1.9)} fill="#5d6bb0" sw={1.5} />
      <Blob d={circle(26.6, 7.9, 1.9)} fill="#5d6bb0" sw={1.5} />
      <Blob d={circle(19.4, 23.2, 9.3)} fill="#ffd9a6" shade="#f5bd7c" off={[-1.6, -2]} />
      <CritterFace x={19.2} y={23.4} gap={6.6} k={0.95} />
      <Gloss x={15.6} y={18.4} rx={2.2} ry={1.2} rot={-35} o={0.9} />
      <Gloss x={39.4} y={37.8} rx={1.9} ry={1.1} rot={-35} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- snail */

const SNAIL_BODY =
  'M57.5 51.5 C55 53.5 50 53.5 44 53.5 H15.5 C10 53.5 7.5 49.5 7.5 44 V37 C7.5 30.5 11.5 26.5 17 26.5 C22.5 26.5 26 30.5 26 36.5 V44 H48 C52 44 55.5 46 57.5 51.5 Z';
/** A spiral of half-turns that grow by 2 units each, starting at (x, y). */
const spiral = (x: number, y: number, turns: number) => {
  let d = `M${x} ${y}`;
  for (let i = 1; i <= turns; i += 1) {
    const r = 2 * i;
    const right = i % 2 === 1;
    d += `A${r} ${r} 0 0 1 ${right ? x + 2 + r : x + 2 - r - 2} ${y}`;
  }
  return d;
};

export function SnailSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M12.6 29.6 C11.8 25.2 10.6 22.6 9.2 20.4" w={2.1} />
      <Line d="M20.6 28.8 C21.2 24.6 22.4 22 24.2 19.8" w={2.1} />
      <Blob d={circle(8.7, 19.3, 2.5)} fill="#e8f5c8" shade="#cfe6a6" off={[-0.8, -1]} sw={1.8} />
      <Blob d={circle(24.8, 18.8, 2.5)} fill="#e8f5c8" shade="#cfe6a6" off={[-0.8, -1]} sw={1.8} />
      <Blob d={SNAIL_BODY} fill="#e8f5c8" shade="#cfe6a6" off={[-1.8, -2.2]} />
      <Blob d={circle(39.5, 31, 14.6)} fill="#f6b48a" shade="#e8946a">
        <path d={spiral(38, 31, 5)} fill="none" stroke="#d47a52" strokeWidth={2.1} strokeLinecap="round" />
      </Blob>
      <CritterFace x={16.8} y={37} gap={7} />
      <Gloss x={31} y={22.4} rx={3.4} ry={1.9} rot={-40} />
      <Gloss x={11.8} y={31.2} rx={1.6} ry={1} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- shell */

const CONCH_TIP = 'M32 6.5 L36.8 15 Q32 17.4 27.2 15 Z';
const CONCH_BODY =
  'M16.5 34 C16.5 27.5 23.5 25.4 32 25.4 C40.5 25.4 47.5 27.5 47.5 34 C47.5 43 41.5 50.5 32 57 C22.5 50.5 16.5 43 16.5 34 Z';
const SHELL = { fill: '#f9cdb8', shade: '#eeaa8f' } as const;

export function ShellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(28 32 33) translate(32 33) scale(1.1) translate(-32 -33)">
        <Blob d={CONCH_TIP} {...SHELL} off={[-1.4, -0.6]} sw={2.2} />
        <Blob d={ellipse(32, 19, 8.4, 5.2)} {...SHELL} off={[-2, -0.9]} sw={2.3}>
          <path d="M26 18.4 Q32 21.6 38 18.4" fill="none" stroke="#e8a088" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
        <Blob d={ellipse(32, 26, 12.4, 6.6)} {...SHELL} off={[-2.8, -1.2]}>
          <path d="M22 25.4 Q32 30.4 42 25.4" fill="none" stroke="#e8a088" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
        <Blob d={CONCH_BODY} {...SHELL} off={[-3.5, -1.5]}>
          <g fill="none" stroke="#e8a088" strokeWidth={1.6} strokeLinecap="round">
            <path d="M17.4 37.4 Q23.4 41 29.4 40.4" />
            <path d="M19.6 44.6 Q24.6 48 30 47.6" />
            <path d="M20 31 Q25 33.4 30 33" />
          </g>
        </Blob>
        <Blob d={ellipse(35.6, 41.6, 6.4, 10.4)} fill="#ffd3de" sw={1.9}>
          <ellipse cx={36.8} cy={43} rx={3.6} ry={7.6} fill="#f6a0bb" />
          <path d="M31.4 36 Q30.4 41.6 32.6 47.4" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.85} />
        </Blob>
      </g>
      <Gloss x={21.9} y={31.2} rx={3.2} ry={1.8} rot={-55} />
      <Gloss x={37.2} y={12.9} rx={1.8} ry={1.1} rot={-30} o={0.8} />
    </Sticker>
  );
}

/** Keyed by the postcard `stamp` / keepsake `sticker` field. */
export const CRITTER_STAMPS = {
  ladybug: LadybugSticker,
  bee: BeeSticker,
  firefly: FireflySticker,
  snail: SnailSticker,
  shell: ShellSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
