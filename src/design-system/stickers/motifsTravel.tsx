/**
 * Stamp motifs, part 6: keepsakes from the road (compass, bell, map). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Sticker, Tube, circle, puffs, rrect, sparkle, type StickerComponent, type StickerProps } from './core';
import { heart } from './motifsTreats';

/* ---------------------------------------------------------------- compass */

/** The needle points up-right, at the little heart on the dial ("always points toward home"). */
const NEEDLE_ANGLE = 32;

export function CompassSticker(p: StickerProps) {
  const cx = 32;
  const cy = 36;
  const a = (NEEDLE_ANGLE * Math.PI) / 180;
  const hx = cx + Math.sin(a) * 11.6;
  const hy = cy - Math.cos(a) * 11.6;
  return (
    <Sticker {...p}>
      <Tube d={circle(32, 9.6, 3)} w={3.4} fill="#f7c84a" />
      <Blob d={rrect(28.2, 11.6, 7.6, 5.6, 1.8)} fill="#f7c84a" shade="#e2a325" off={[-0.8, -1]} sw={1.9} />
      <Blob d={circle(cx, cy, 20)} fill="#f7c84a" shade="#e2a325" />
      {/* the glass face sits a little sunk into the case */}
      <Blob d={circle(cx, cy, 14.6)} fill="#fff8ec" shade="#ecdcb8" off={[1.3, 1.5]} sw={2}>
        <path d={sparkle(cx, cy, 12.4)} fill="#f3e3bd" />
        <g fill="#d9bf8c">
          <circle cx={cx} cy={cy + 11.6} r={1.25} />
          <circle cx={cx - 11.6} cy={cy} r={1.25} />
          <circle cx={cx + 11.6} cy={cy} r={1.25} />
          <circle cx={cx} cy={cy - 11.6} r={1.25} />
        </g>
        <path d={heart(hx, hy - 2.2, 2.6, 1.7)} fill="#f37c8e" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
      </Blob>
      <Detail>
        <g transform={`rotate(${NEEDLE_ANGLE} ${cx} ${cy})`} strokeLinejoin="round">
          <path d={`M${cx} ${cy - 9.4} L${cx - 3.3} ${cy} H${cx} Z`} fill="#ff8a80" />
          <path d={`M${cx} ${cy - 9.4} L${cx + 3.3} ${cy} H${cx} Z`} fill="#e04a45" />
          <path d={`M${cx} ${cy + 9.4} L${cx - 3.3} ${cy} H${cx} Z`} fill="#a9d4f7" />
          <path d={`M${cx} ${cy + 9.4} L${cx + 3.3} ${cy} H${cx} Z`} fill="#6fa6e0" />
          <path d={`M${cx} ${cy - 9.4} L${cx + 3.3} ${cy} L${cx} ${cy + 9.4} L${cx - 3.3} ${cy} Z`} fill="none" stroke={INK} strokeWidth={1.6} />
        </g>
        <circle cx={cx} cy={cy} r={2.1} fill="#f7c84a" stroke={INK} strokeWidth={1.3} />
      </Detail>
      <Gloss x={24.6} y={29} rx={3.6} ry={1.9} rot={-42} o={0.8} />
      <Gloss x={16.2} y={30.4} rx={1.4} ry={3.6} rot={22} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- bell */

const BELL =
  'M32 17 C23.5 17 19 23 18.5 31 C18 38 16.4 42.2 13 45.2 C11.5 46.5 12.2 48.8 14.3 49.1 C20.3 50 26.2 50.4 32 50.4 C37.8 50.4 43.7 50 49.7 49.1 C51.8 48.8 52.5 46.5 51 45.2 C47.6 42.2 46 38 45.5 31 C45 23 40.5 17 32 17 Z';
const BOW_L = 'M30.6 14.6 C27 9 20.6 6.8 19.1 11.2 C17.9 15 21.6 18.2 30.6 16.8 Z';
const BOW_R = 'M33.4 14.6 C37 9 43.4 6.8 44.9 11.2 C46.1 15 42.4 18.2 33.4 16.8 Z';
const TAIL_L = 'M30.4 16.6 L25.4 24.6 L28.4 24 L29.8 26.8 L33 17.6 Z';
const TAIL_R = 'M33.6 16.6 L38.6 24.6 L35.6 24 L34.2 26.8 L31 17.6 Z';

export function BellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={sparkle(9.6, 28, 3.6)} fill="#fff6c8" sw={1.6} />
      <Blob d={sparkle(55, 33, 3)} fill="#fff6c8" sw={1.6} />
      <Blob d={circle(32, 52.4, 4)} fill="#f0b52a" shade="#d6961c" off={[-0.8, -1]} sw={2.2} />
      <Blob d={BELL} fill="#ffe27a" shade="#f0b52a" off={[-2.4, -2.6]}>
        <path d="M15.6 43.4 Q32 47.6 48.4 43.4" fill="none" stroke="#f0b52a" strokeWidth={1.8} strokeLinecap="round" />
      </Blob>
      <Blob d={TAIL_L} fill="#ff8fb0" shade="#e85d88" off={[-0.8, -0.8]} sw={1.8} />
      <Blob d={TAIL_R} fill="#ff8fb0" shade="#e85d88" off={[0.8, -0.8]} sw={1.8} />
      <Blob d={BOW_L} fill="#ff8fb0" shade="#f06a92" off={[-1, -1.2]} sw={2} />
      <Blob d={BOW_R} fill="#ff8fb0" shade="#f06a92" off={[-1, -1.2]} sw={2} />
      <Blob d={rrect(28.6, 12.3, 6.8, 6.6, 2.6)} fill="#ff9fbb" shade="#f06a92" off={[-0.8, -1]} sw={2} />
      <Gloss x={24.4} y={28.6} rx={2.3} ry={5.4} rot={16} o={0.85} />
      <Gloss x={22.2} y={11.6} rx={1.8} ry={1} rot={-30} o={0.8} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- map */

/** Three folded panels (the middle one turned away from the light). */
const MAP = 'M8.5 17 L24 12.5 L40 17 L55.5 12.5 V47.5 L40 52 L24 47.5 L8.5 52 Z';
const TRAIL = 'M13 45 C16.5 38.6 21.6 42.6 26 37 C30 32 35.6 40 40 32.6 C42.6 28.2 45 29.4 47 26.6';

export function MapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={MAP} fill="#fff1dc" shade="#efd6b2" off={[-1.4, -1.8]}>
        <path d="M24 12.5 L40 17 V52 L24 47.5 Z" fill="#f2dcb4" />
        <path d="M40 52 C42.4 46.4 46.6 43.2 51.4 43.6 C53.4 43.8 54.8 44.6 55.5 45.4 V52 Z" fill="#b8dd8e" />
        <path d="M24 47.5 C26.6 44.8 30 44 33 44.6 C35.6 45.2 37.6 46.6 38.6 48.4 L40 52 Z" fill="#c7e6a4" />
        <path d={TRAIL} fill="none" stroke="#e07a5f" strokeWidth={2.3} strokeDasharray="0.1 3.7" strokeLinecap="round" />
        <path d="M24 12.5 V47.5 M40 17 V52" stroke="#d2ad78" strokeWidth={1.5} />
      </Blob>
      <Detail>
        <rect x={14.8} y={25.4} width={2.6} height={8.2} rx={1} fill="#a8754a" stroke={INK} strokeWidth={1.2} />
        <path d={puffs([[12.6, 23, 3.3], [16, 19.2, 3.7], [19.6, 22.8, 3.3], [16.1, 25.4, 2.9]])} fill="#7bc043" stroke={INK} strokeWidth={1.3} />
        <circle cx={14.2} cy={20.8} r={1} fill="#c4ea9a" />
        <path d={heart(49.4, 20.6, 3.4, 1.7)} fill="#ff8fb0" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Detail>
      <Gloss x={13.6} y={19.4} rx={2.6} ry={1.2} rot={-16} o={0.7} />
    </Sticker>
  );
}

/** Keyed by PostcardStamp. */
export const TRAVEL_STAMPS = {
  compass: CompassSticker,
  bell: BellSticker,
  map: MapSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
