/**
 * Stamp motifs, part 3: pond and dew (dew drop, bubbles, pebble, gem berries). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK_W, Sticker, circle, sparkle, star, useSvgId, type StickerComponent, type StickerProps } from './core';

/** A little twinkle beside a motif (its own small shape, so it gets the die-cut rim). */
const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;

/* -------------------------------------------------------------------- dew */

const DROP = 'M32 7.5 C35.5 15 49.5 25.5 49.5 38 C49.5 48.2 41.6 55.5 32 55.5 C22.4 55.5 14.5 48.2 14.5 38 C14.5 25.5 28.5 15 32 7.5 Z';

export function DewSticker(p: StickerProps) {
  const glow = useSvgId('dew');
  return (
    <Sticker {...p}>
      <Blob d={DROP} fill="#8fd3f4" shade="#4fb3e8" off={[-2.6, -3.2]}>
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="#fff4c8" />
            <stop offset="0.5" stopColor="#ffd9a8" stopOpacity="0.85" />
            <stop offset="1" stopColor="#ffc9a4" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* a tiny sunrise inside: warm glow, the sun on a soft water line */}
        <circle cx={32} cy={46} r={13.5} fill={`url(#${glow})`} />
        <circle cx={32} cy={47} r={5.2} fill="#ffd45e" />
        <path d="M10 48.6 Q32 46.4 54 48.6 V60 H10 Z" fill="#74c6ef" />
        <path d="M24.5 51.6 H29 M35 51.6 H39.5" stroke="#bfe9fb" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Gloss x={24.6} y={31.5} rx={2.6} ry={6.6} rot={28} o={0.9} />
      <Gloss x={21.4} y={42.2} rx={1.5} ry={1.5} o={0.75} />
      <Twinkle x={50.5} y={13.5} s={4.6} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- bubbles */

/** One soap bubble: pale aqua with an iridescent lilac-pink edge (the shade) and a mint glint, glossy arc. */
function Bubble({ x, y, r }: { x: number; y: number; r: number }) {
  const sw = r > 10 ? INK_W : 2.1;
  return (
    <>
      <Blob d={circle(x, y, r)} fill="#dcf6f9" shade="#efc6ef" off={[-r * 0.15, -r * 0.19]} sw={sw}>
        <path
          d={`M${x - r * 0.8} ${y + r * 0.42} A${r * 0.9} ${r * 0.9} 0 0 1 ${x - r * 0.42} ${y - r * 0.8}`}
          fill="none"
          stroke="#bdeee2"
          strokeWidth={Math.max(1.2, r * 0.16)}
          strokeLinecap="round"
        />
        <path
          d={`M${x + r * 0.86} ${y + r * 0.1} A${r * 0.86} ${r * 0.86} 0 0 1 ${x + r * 0.1} ${y + r * 0.86}`}
          fill="none"
          stroke="#d7c4f7"
          strokeWidth={Math.max(1.1, r * 0.12)}
          strokeLinecap="round"
          opacity={0.85}
        />
      </Blob>
      <Detail>
        <path
          d={`M${x - r * 0.6} ${y - r * 0.02} A${r * 0.6} ${r * 0.6} 0 0 1 ${x - r * 0.06} ${y - r * 0.6}`}
          fill="none"
          stroke="#fff"
          strokeWidth={Math.max(1.3, r * 0.17)}
          strokeLinecap="round"
        />
        <circle cx={x + r * 0.22} cy={y - r * 0.6} r={Math.max(0.8, r * 0.1)} fill="#fff" />
      </Detail>
    </>
  );
}

export function BubblesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Bubble x={44.5} y={21.5} r={10} />
      <Bubble x={47} y={45} r={6.8} />
      <Bubble x={25} y={37.5} r={15.5} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- pebble */

const PEBBLE = 'M11 38 C10 26.5 19.5 18 32.5 17.5 C46 17 55 25 54 36.5 C53 47 43.5 53 31.5 53 C19.5 53 12 47 11 38 Z';

/** A little moon crater: the upper-left wall in shadow, the lower-right wall catching the light. */
function Crater({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill="#a3b1ca" />
      <circle cx={x + r * 0.22} cy={y + r * 0.26} r={r * 0.74} fill="#bcc7dc" />
    </g>
  );
}

export function PebbleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={PEBBLE} fill="#c9d4e6" shade="#a6b4cc" off={[-2.6, -3.4]}>
        <Crater x={37} y={39.5} r={4.4} />
        <Crater x={24.5} y={42.5} r={2.8} />
        <Crater x={45} y={28.5} r={2.5} />
      </Blob>
      <Gloss x={22} y={25.8} rx={5.4} ry={2.5} rot={-26} o={0.92} />
      <Gloss x={15.2} y={33.4} rx={1.4} ry={1.4} o={0.8} />
      <Twinkle x={52} y={11.5} s={4.6} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- berries */

/** One gem berry: blue-violet, a five-point crown, a facet glint. */
function Berry({ x, y, r }: { x: number; y: number; r: number }) {
  const cx = x + r * 0.26;
  const cy = y - r * 0.36;
  return (
    <Blob d={circle(x, y, r)} fill="#8f9fe8" shade="#6f78d0" off={[-r * 0.2, -r * 0.24]}>
      <path d={`M${x - r * 0.95} ${y - r * 0.1} L${x - r * 0.42} ${y - r * 0.62} L${x - r * 0.1} ${y - r * 0.05} Z`} fill="#b4c0f6" opacity={0.9} />
      <path d={`M${x + r * 0.2} ${y + r * 0.95} L${x + r * 0.62} ${y + r * 0.3} L${x + r * 0.98} ${y + r * 0.55} Z`} fill="#5c63bf" opacity={0.7} />
      <path d={star(cx, cy, r * 0.38, r * 0.19, 5, -90)} fill="#4a50a6" stroke="#4a50a6" strokeWidth={0.8} strokeLinejoin="round" />
      <circle cx={cx} cy={cy} r={Math.max(0.9, r * 0.1)} fill="#2f3478" />
    </Blob>
  );
}

export function BerriesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M33 19 C36 11 44 6.8 52.5 8.6 C50.5 16.5 43 21.5 33 19 Z" fill="#a8ecd4" shade="#6cc5ae" off={[-1, -1.4]} sw={2.2}>
        <path d="M35.5 17.8 C40.5 15.6 45 12.6 49 10" fill="none" stroke="#5aaf98" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Berry x={36} y={27} r={10.5} />
      <Berry x={22.5} y={40} r={11.5} />
      <Berry x={42} y={43} r={11} />
      <Detail>
        <path d={sparkle(18.6, 35.4, 2.6)} fill="#fff" />
        <path d={sparkle(38.2, 38.6, 2.2)} fill="#fff" />
      </Detail>
      <Gloss x={31.8} y={22.6} rx={2.2} ry={1.3} rot={-35} o={0.9} />
      <Twinkle x={12} y={16.5} s={4.6} />
    </Sticker>
  );
}

/** Keyed by the postcard `stamp` field. */
export const WATER_STAMPS = {
  dew: DewSticker,
  bubbles: BubblesSticker,
  pebble: PebbleSticker,
  berries: BerriesSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
