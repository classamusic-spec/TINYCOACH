/**
 * Island journal stickers (flavor pass, journal track): one drawn sticker per journal page, shown on the landing's
 * tiles and at the top of each page. Same kit as the rest of the set (core.tsx: #244b3a ink, two-tone fills, a white
 * gloss, the cream #fff8ec die-cut rim), drawn for 40–64 px. Shapes are drawn here from the core helpers rather than
 * imported from other sticker modules, so this chunk never drags a whole motif module along.
 * Asset names: ui__sticker__journal-{page}.
 *
 * Loaded lazily through `LazyJournalArt` (./journalLazy.tsx), in its own small chunk.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, bloom, circle, ellipse, leaf, midrib, rrect, sparkle, star, type StickerProps } from './core';

const f = (n: number) => Number(n.toFixed(2));

/** The kit's plump heart (centre of the lobes at cx, cy). */
function heart(cx: number, cy: number, s = 1): string {
  const P = (x: number, y: number) => `${f(cx + x * s)} ${f(cy + y * s)}`;
  return `M${P(0, 8.2)}C${P(-4.4, 5.2)} ${P(-9, 1.6)} ${P(-9, -3)}C${P(-9, -6)} ${P(-6.8, -8.2)} ${P(-4, -8.2)}C${P(-2.2, -8.2)} ${P(-0.8, -7.2)} ${P(0, -5.6)}C${P(0.8, -7.2)} ${P(2.2, -8.2)} ${P(4, -8.2)}C${P(6.8, -8.2)} ${P(9, -6)} ${P(9, -3)}C${P(9, 1.6)} ${P(4.4, 5.2)} ${P(0, 8.2)}Z`;
}

const LEAF = { fill: '#a0cc68', shade: '#77a656', vein: '#5f9e3e' } as const;

/* ------------------------------------------------------------------ plants: a sprout in a pot, with a name tag */

const POT = 'M19.5 43 H44.5 L41.6 55.4 C41.2 57 40 57.8 38.4 57.8 H25.6 C24 57.8 22.8 57 22.4 55.4 Z';

export function PlantsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M47.5 44 L47.5 31" w={3.4} fill="#c99a63" />
      <Tube d="M31 38 C31 33 30.6 28.5 31 24" w={4.4} fill="#8cc65a" />
      <Blob d={leaf(30, 26, -152, 17, 5.4)} fill={LEAF.fill} shade={LEAF.shade} off={[-1.2, -1.6]}>
        <path d={midrib(30, 26, -152, 17, 1)} fill="none" stroke={LEAF.vein} strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(32, 24.5, -34, 19, 5.8)} fill={LEAF.fill} shade={LEAF.shade} off={[-1.2, -1.6]}>
        <path d={midrib(32, 24.5, -34, 19, -1)} fill="none" stroke={LEAF.vein} strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(40.5, 24.5, 14, 9.5, 2.2)} fill="#f6e2b8" shade="#e2c48e" off={[-1, -1.2]} sw={2.2}>
        <path d="M43.6 28.4 H51.4 M43.6 31 H49" fill="none" stroke="#b08a52" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Blob d={POT} fill="#de7f50" shade="#bd6136" off={[-2, -1.6]} />
      <Blob d={rrect(16.5, 37, 31, 7.5, 2.6)} fill="#ec9566" shade="#cf7347" off={[-1.4, -1.6]} />
      <Gloss x={21} y={39.6} rx={2.6} ry={1.1} rot={-6} o={0.75} />
      <Gloss x={19.5} y={20.5} rx={2.2} ry={1.1} rot={-28} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ finds: a glass marble and a twinkle */

export function FindsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(29, 37, 17)} fill="#86ccf2" shade="#4e98d6" off={[-2.4, -2.8]}>
        <path d="M17 41 C21 33 29 31 35 34 C40 36.5 43 33 44.5 29" fill="none" stroke="#e8f7ff" strokeWidth={3.4} strokeLinecap="round" />
        <path d="M18.5 47 C24 41.5 31 41 36.5 44 C40 46 43.5 44.5 45.5 41.5" fill="none" stroke="#ffd96a" strokeWidth={2.6} strokeLinecap="round" />
      </Blob>
      <Blob d={sparkle(49.5, 15.5, 8.5)} fill="#ffe27a" shade="#f5b829" off={[-0.8, -1]} sw={2.2} />
      <Blob d={sparkle(12.5, 18, 4.5)} fill="#ffe27a" sw={1.8} />
      <Gloss x={21} y={28.5} rx={4} ry={2.2} rot={-38} />
      <Gloss x={27.5} y={24.6} rx={1.4} ry={0.8} rot={-30} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ keepsakes & stories: a little trip backpack */

const PACK = 'M15.5 30 C15.5 24 19.5 20.5 26 20.5 H38 C44.5 20.5 48.5 24 48.5 30 V51 C48.5 54.5 46 57 42.5 57 H21.5 C18 57 15.5 54.5 15.5 51 Z';
const FLAP = 'M15.5 31 C15.5 24.5 20 20.5 26.5 20.5 H37.5 C44 20.5 48.5 24.5 48.5 31 V33.5 C41.5 37.6 22.5 37.6 15.5 33.5 Z';

export function KeepsakesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M25.5 21.5 C25.5 13 38.5 13 38.5 21.5" w={4.2} fill="#c96f2c" />
      <Blob d={PACK} fill="#f2a45a" shade="#d9803a" />
      <Blob d={FLAP} fill="#e98b44" shade="#ca6e2d" off={[-1.4, -1.8]} />
      <Blob d={rrect(22.5, 41, 19, 11.5, 3.6)} fill="#f8c088" shade="#e9a463" off={[-1, -1.4]} sw={2.2}>
        <path d={star(32, 46.8, 4, 1.8)} fill="#ffe27a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      </Blob>
      <Blob d={rrect(29.5, 31.5, 5, 6.5, 1.4)} fill="#ffd23f" shade="#f5b829" off={[-0.6, -0.8]} sw={1.8} />
      <Gloss x={21} y={26.5} rx={3} ry={1.5} rot={-30} />
      <Gloss x={19.6} y={44} rx={1.1} ry={3.4} rot={4} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ postcards: a card with a stamp */

export function PostcardsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 35)">
        <Blob d={rrect(7.5, 17.5, 49, 34, 4.2)} fill="#fff6e4" shade="#efe0c4" off={[-2, -2.4]}>
          <path d="M33 23 V46" fill="none" stroke="#e2cfa8" strokeWidth={1.6} strokeLinecap="round" />
          <path d="M12.5 27.5 H28 M12.5 33 H27 M12.5 38.5 H24.5" fill="none" stroke="#cdb88e" strokeWidth={1.9} strokeLinecap="round" />
          <path d="M37 39.5 H51 M37 44.5 H48" fill="none" stroke="#cdb88e" strokeWidth={1.7} strokeLinecap="round" />
        </Blob>
        <Blob d={rrect(39.5, 21.5, 12.5, 14.5, 1.6)} fill="#8fd3f4" shade="#5ab8e8" off={[-1, -1.2]} sw={2}>
          <circle cx={45.8} cy={27} r={3} fill="#ffd23f" />
          <path d="M39.5 33.6 C42.5 31.4 45 31.4 48 33 C49.6 33.8 51 33.6 52 33" fill="#9fd468" stroke="#5f9e3e" strokeWidth={1} />
        </Blob>
        <Detail>
          <g fill="#fff6e4">
            {[23.2, 26.6, 30, 33.4].map((y) => (
              <circle key={`l${y}`} cx={39.5} cy={y} r={0.9} />
            ))}
            {[23.2, 26.6, 30, 33.4].map((y) => (
              <circle key={`r${y}`} cx={52} cy={y} r={0.9} />
            ))}
          </g>
        </Detail>
        <Gloss x={14} y={22.5} rx={2.8} ry={1.3} rot={-12} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------------ pressed flowers: a flower flat on taped paper */

export function FlowersSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(5 32 34)">
        <Blob d={rrect(13, 11.5, 38, 46, 3.2)} fill="#fbf3e1" shade="#efdcb0" off={[-2, -2.2]}>
          <path d="M32 52 C30.6 46 31.4 40 32 33" fill="none" stroke="#77a656" strokeWidth={2.2} strokeLinecap="round" />
          <path d={leaf(31.4, 46, -150, 9, 2.8)} fill="#a0cc68" stroke="#5f9e3e" strokeWidth={1.2} strokeLinejoin="round" />
          <path d={leaf(32, 42, -28, 8.5, 2.6)} fill="#a0cc68" stroke="#5f9e3e" strokeWidth={1.2} strokeLinejoin="round" />
        </Blob>
        <Blob d={bloom(32, 27.5, 14, 5, -90, 0.42, 0.58)} fill="#f7a9c2" shade="#e486a6" off={[-1.2, -1.4]} sw={2.2}>
          <circle cx={32} cy={27.5} r={3.6} fill="#ffd23f" stroke="#e0a21e" strokeWidth={1} />
        </Blob>
        <Blob d={rrect(23, 7.5, 18, 7, 1.2)} fill="#fff1b8" shade="#f1d98a" off={[-0.8, -1]} sw={2} />
        <Gloss x={18} y={20} rx={1.2} ry={3.2} rot={6} o={0.6} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------------ visitors: the snail (Mallow's neighbour) */

const FOOT = 'M7.5 51 C7.5 47.6 10.5 46 14.5 46 H42.5 C46 46 48.2 44 49.2 40.2 C49.8 37.6 52 36 54.6 36.5 C57.4 37 58.6 39.6 58 42.8 C56.8 49.4 51.6 53.2 44.6 53.2 H10.4 C8.7 53.2 7.5 52.4 7.5 51 Z';
const SPIRAL = 'M28.6 37.2 C26.4 37.2 25.6 34.6 27.4 33.4 C29.8 31.8 33 34 32.2 37.2 C31.2 41 26 41.4 23.6 38.4 C20.6 34.6 23.4 28.6 28.6 28.4 C34.4 28.2 37.6 33.4 36.2 38.8';

export function VisitorsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M51.6 37.4 L48.8 27.6" w={2.4} />
      <Line d="M55.2 37.6 L56.8 28.2" w={2.4} />
      <Blob d={circle(48.6, 26.4, 2.7)} fill="#cfe9a6" sw={2} />
      <Blob d={circle(57, 27, 2.7)} fill="#cfe9a6" sw={2} />
      <Blob d={FOOT} fill="#cfe9a6" shade="#a7cd7c" off={[-1.6, -1.8]}>
        <path d="M51.4 44.6 Q53.6 46.4 55.6 44.4" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
        <ellipse cx={50.4} cy={47.4} rx={1.7} ry={1} fill="#f4a0a0" />
      </Blob>
      <Blob d={circle(29.5, 36, 15)} fill="#f4b46c" shade="#d68a40" off={[-2, -2.4]}>
        <path d={SPIRAL} fill="none" stroke="#b46a26" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <Detail>
        <circle cx={48.6} cy={26.4} r={1.1} fill={INK} />
        <circle cx={57} cy={27} r={1.1} fill={INK} />
      </Detail>
      <Gloss x={21.5} y={27.5} rx={3.2} ry={1.7} rot={-40} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ snacks: a bowl with berries and a leaf */

const BOWL = 'M10 35 H54 C54 47 45.5 55 32 55 C18.5 55 10 47 10 35 Z';

export function SnacksSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(33, 24, -58, 14, 4)} fill={LEAF.fill} shade={LEAF.shade} off={[-1, -1.2]} sw={2.2}>
        <path d={midrib(33, 24, -58, 14, -0.8)} fill="none" stroke={LEAF.vein} strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Blob d={circle(24.5, 29, 7.8)} fill="#f37c8e" shade="#d9556c" off={[-1.2, -1.4]} sw={2.2}>
        <g fill="#ffd0d8">
          <circle cx={22.5} cy={27} r={0.8} />
          <circle cx={26.6} cy={30} r={0.8} />
          <circle cx={23.2} cy={32} r={0.8} />
        </g>
      </Blob>
      <Blob d={circle(39.5, 30.5, 6.4)} fill="#9b84e0" shade="#7660c6" off={[-1, -1.2]} sw={2.2}>
        <path d="M38 27.6 L39.5 29 L41 27.6" fill="none" stroke="#4f3c92" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
      </Blob>
      <Blob d={BOWL} fill="#a6dcf2" shade="#6fc0e4" off={[-2, -2.4]}>
        <path d="M14 43.5 C24 46.5 40 46.5 50 43.5" fill="none" stroke="#e3f6fd" strokeWidth={2.4} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(7.5, 32, 49, 6, 3)} fill="#d4f0fb" shade="#a6dcf2" off={[-1, -1.2]} sw={2.2} />
      <Gloss x={21} y={25.6} rx={2} ry={1.1} rot={-35} />
      <Gloss x={15.2} y={41} rx={1.1} ry={2.6} rot={-20} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ ways to play: a spinning top */

const TOP = 'M32 57.5 L16.4 36 C14.8 31.6 21 27.5 32 27.5 C43 27.5 49.2 31.6 47.6 36 Z';

export function PlaySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M7.5 30 C9.5 35 12 38.5 16 41" w={2.2} />
      <Line d="M56.5 30 C54.5 35 52 38.5 48 41" w={2.2} />
      <Tube d="M32 28.5 L32 12.5" w={5.4} fill="#8fd3f4" />
      <Blob d={TOP} fill="#ff9f6a" shade="#e8774a" off={[-2, -2.2]}>
        <path d="M14 39.5 C24 42.5 40 42.5 50 39.5 L49 44.5 C39.5 47.5 24.5 47.5 15 44.5 Z" fill="#ffe27a" />
        <path d="M20 49 C27 50.6 37 50.6 44 49 L42.2 52.6 C36 54 28 54 21.8 52.6 Z" fill="#ffe27a" />
      </Blob>
      <Blob d={ellipse(32, 31.5, 15.6, 4.2)} fill="#ffc29a" shade="#ff9f6a" off={[-1, -1.2]} sw={2.2} />
      <Blob d={sparkle(51.5, 14, 5.5)} fill="#ffe27a" shade="#f5b829" off={[-0.6, -0.8]} sw={1.8} />
      <Gloss x={22.5} y={36.6} rx={2.6} ry={1.3} rot={-24} />
      <Gloss x={30.4} y={16} rx={0.9} ry={2.6} rot={0} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ forms: the Sprout, Mallow's first form */

const SPROUT_BODY = 'M32 26 C43.5 26 50.5 33 50.5 41.5 C50.5 50.5 42.5 56.5 32 56.5 C21.5 56.5 13.5 50.5 13.5 41.5 C13.5 33 20.5 26 32 26 Z';

export function FormsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(31, 27.5, -141, 18.5, 5.6)} fill="#a0cc68" shade="#77a656" off={[-1, -1.4]}>
        <path d={leaf(31, 27.5, -141, 12, 3)} fill="#c2e08c" />
      </Blob>
      <Blob d={leaf(33, 27.5, -39, 18.5, 5.6)} fill="#a0cc68" shade="#77a656" off={[-1, -1.4]}>
        <path d={leaf(33, 27.5, -39, 12, 3)} fill="#c2e08c" />
      </Blob>
      <Blob d={SPROUT_BODY} fill="#e8f8b0" shade="#d2ec98" off={[-2.4, -2.6]}>
        <path d="M12 49.5 C20 53.5 44 53.5 52 49.5 V60 H12 Z" fill="#a6cd7a" />
        <path d="M13.5 49.8 C21 53.4 43 53.4 50.5 49.8" fill="none" stroke="#f0ffcc" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Detail>
        <circle cx={25.4} cy={40.4} r={2.5} fill="#2a3d2c" />
        <circle cx={38.6} cy={40.4} r={2.5} fill="#2a3d2c" />
        <circle cx={24.6} cy={39.5} r={0.85} fill="#fff" />
        <circle cx={37.8} cy={39.5} r={0.85} fill="#fff" />
        <path d="M29.4 44.6 Q32 46.6 34.6 44.6" fill="none" stroke="#2a3d2c" strokeWidth={1.7} strokeLinecap="round" />
        <ellipse cx={20.8} cy={45} rx={2.6} ry={1.5} fill="#ffb2a8" />
        <ellipse cx={43.2} cy={45} rx={2.6} ry={1.5} fill="#ffb2a8" />
      </Detail>
      <Gloss x={22} y={32.4} rx={3.6} ry={2} rot={-34} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ friendship: two hearts */

export function FriendshipSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={heart(41, 25.5, 1.02)} fill="#ffc2d1" shade="#ff99b4" off={[-1.2, -1.4]} sw={2.4} />
      <Blob d={heart(25, 38, 1.42)} fill="#ff8fb0" shade="#e85d88" off={[-1.6, -2]}>
        <path d={heart(25, 38.4, 0.86)} fill="none" stroke="#ffc2d1" strokeWidth={1.4} />
      </Blob>
      <Blob d={sparkle(52, 44, 4.6)} fill="#ffe27a" sw={1.8} />
      <Gloss x={18.4} y={31} rx={2.8} ry={1.5} rot={-38} />
      <Gloss x={36.6} y={20.5} rx={1.6} ry={0.9} rot={-35} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ firsts: a rosette with a star */

const TAIL_L = 'M23 37.5 L31.5 40.5 L25.8 57 L22 53.4 L16.2 55.4 Z';
const TAIL_R = 'M41 37.5 L32.5 40.5 L38.2 57 L42 53.4 L47.8 55.4 Z';

export function FirstsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TAIL_L} fill="#7fd0a6" shade="#4fae80" off={[-1.6, -1.6]} />
      <Blob d={TAIL_R} fill="#7fd0a6" shade="#4fae80" off={[1.6, -1.6]} />
      <Blob d={bloom(32, 27, 20.5, 12, -90, 0.24, 0.79)} fill="#ffd23f" shade="#f5b829" off={[-1.8, -2.2]} />
      <Blob d={circle(32, 27, 12.6)} fill="#fff6d2" shade="#ffe27a" off={[-1.4, -1.8]} sw={2.2}>
        <path d={star(32, 27.6, 7.4, 3.3)} fill="#ffb347" stroke={INK} strokeWidth={1.6} strokeLinejoin="round" />
      </Blob>
      <Gloss x={18.6} y={15.6} rx={3} ry={1.7} rot={-40} />
      <Gloss x={25.4} y={20.4} rx={1.5} ry={0.9} rot={-35} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ memories: a jar of little papers */

const JAR = 'M20.5 19 H43.5 C43.5 22 46.5 24 47.5 28 V50.5 C47.5 54.8 44.5 57.5 40 57.5 H24 C19.5 57.5 16.5 54.8 16.5 50.5 V28 C17.5 24 20.5 22 20.5 19 Z';

export function MemoriesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={JAR} fill="#e6f5fc" shade="#c6e4f3" off={[-2, -2.4]}>
        <ellipse cx={32} cy={44} rx={12} ry={9} fill="#fff3c4" opacity={0.85} />
        <g stroke={INK} strokeWidth={1.3} strokeLinejoin="round">
          <path d={rrect(20.5, 41.5, 10, 7, 1.2)} fill="#fff1b8" transform="rotate(-14 25.5 45)" />
          <path d={rrect(31.5, 44, 10, 7, 1.2)} fill="#ffd0dc" transform="rotate(10 36.5 47.5)" />
          <path d={rrect(26, 33.5, 10, 7, 1.2)} fill="#d6f0c0" transform="rotate(6 31 37)" />
          <path d={rrect(24.5, 49.5, 10, 6, 1.2)} fill="#cfe6ff" transform="rotate(4 29.5 52.5)" />
        </g>
      </Blob>
      <Blob d={rrect(18.5, 11, 27, 8.5, 2.6)} fill="#d3a46a" shade="#b0844a" off={[-1.2, -1.4]} />
      <Blob d={sparkle(52.5, 18, 4.6)} fill="#ffe27a" sw={1.8} />
      <Gloss x={21.2} y={30.5} rx={1.3} ry={4.2} rot={4} o={0.85} />
      <Gloss x={22.5} y={13.4} rx={2.2} ry={0.9} rot={-6} o={0.7} />
    </Sticker>
  );
}

/** Keyed by journal page id (features/garden/journal/pages.ts). */
export const JOURNAL_STICKERS = {
  plants: PlantsSticker,
  finds: FindsSticker,
  keepsakes: KeepsakesSticker,
  postcards: PostcardsSticker,
  flowers: FlowersSticker,
  visitors: VisitorsSticker,
  snacks: SnacksSticker,
  play: PlaySticker,
  forms: FormsSticker,
  friendship: FriendshipSticker,
  firsts: FirstsSticker,
  memories: MemoriesSticker,
} as const;

export type JournalSticker = keyof typeof JOURNAL_STICKERS;
