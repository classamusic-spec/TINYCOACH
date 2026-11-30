/**
 * Habit icons, part 1: daily care (toothbrush, bath, lotion, pill, bed, sleepy and meditating buddy, apple, salad).
 * Water, bubbles and the sunny face reuse the postcard motifs (habits.tsx). Asset names: ui__habit__{name}.
 */
import { Blob, Gloss, INK, Line, Sticker, Tube, circle, leaf, midrib, puffs, rrect, sparkle, type StickerProps } from './core';
import { BUDDY, Buddy, Limb, Twinkle, heart, zee } from './habitsKit';

/* ------------------------------------------------------------- toothbrush */

const BRUSH =
  'M11.5 37 H40 C42 37 43 38 45 38 H52.5 C54.4 38 56 39.6 56 41.5 C56 43.4 54.4 45 52.5 45 H45 C43 45 42 46 40 46 H11.5 C9 46 7 44 7 41.5 C7 39 9 37 11.5 37 Z';
const PASTE = 'M40.5 29.5 C39.5 25 43 22 47 23 C48.5 19.5 54 19 56 22.5 C58.5 23 59 27.5 56.5 29.5 Z';

export function ToothbrushSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-32 32 34)">
        <Blob d={rrect(41.5, 29.5, 14, 9, 2.2)} fill="#ffffff" shade="#dfe7f5" off={[-1, -1.2]} sw={2.2}>
          <path d="M46.2 30 V38 M50.8 30 V38" stroke="#c9d6ea" strokeWidth={1.3} />
        </Blob>
        <Blob d={BRUSH} fill="#8fd3f4" shade="#4fb3e8" off={[-1, -1.6]}>
          <rect x={12} y={39.6} width={22} height={1.9} rx={0.95} fill="#c4ebfb" />
        </Blob>
        <Blob d={PASTE} fill="#c6f0e0" shade="#94dcc4" off={[-1, -1.2]} sw={2.2}>
          <path d="M42.5 27 C45 25.5 47 26.5 49.5 25 C51.5 23.8 53.5 24 55.5 25.5" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
        <Gloss x={15} y={39.4} rx={3.6} ry={1} rot={0} o={0.8} />
      </g>
      <Twinkle x={13} y={16} s={4.4} />
      <Twinkle x={23} y={8.5} s={2.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- bath */

const TUB = 'M9 32 H55 C55 44.5 47 52 37 52 H27 C17 52 9 44.5 9 32 Z';
const FOAM = puffs([
  [13.5, 29, 5],
  [18.5, 21.5, 6],
  [27.5, 17, 6.5],
  [37, 17.5, 6.5],
  [45, 21.5, 6],
  [50.5, 28.5, 5],
  [40, 31, 6],
  [24, 31, 6],
]);

export function BathSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(13.5, 46, 6, 9, 3)} fill="#f7c84a" shade="#e2a325" off={[-0.8, -1]} sw={2.2} />
      <Blob d={rrect(44.5, 46, 6, 9, 3)} fill="#f7c84a" shade="#e2a325" off={[-0.8, -1]} sw={2.2} />
      <Blob d={FOAM} fill="#ffffff" shade="#dfe7f5" off={[-1.6, -2]} />
      <Blob d={circle(51.5, 12, 3.8)} fill="#dcf6f9" shade="#bfe0f0" off={[-0.6, -0.8]} sw={1.8}>
        <circle cx={50.2} cy={10.7} r={1.1} fill="#fff" />
      </Blob>
      <Blob d={circle(10.5, 17, 2.7)} fill="#dcf6f9" shade="#bfe0f0" off={[-0.5, -0.6]} sw={1.6} />
      <Blob d={TUB} fill="#ffb8cb" shade="#f28fab" off={[-2, -2.4]}>
        <path d="M11 41.5 Q32 45.5 53 41.5" fill="none" stroke="#ffd6e2" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(6, 28.5, 52, 7, 3.5)} fill="#ffd6e2" shade="#f6a9c0" off={[-1, -1.2]} sw={2.4} />
      <Gloss x={16.5} y={41.5} rx={1.4} ry={3.4} rot={24} o={0.85} />
      <Gloss x={21} y={20.5} rx={2.8} ry={1.5} rot={-35} o={0.9} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- lotion */

export function LotionSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M33 12 V8.4 H45" w={4.8} fill="#fff6e4" />
      <Blob d={rrect(28.5, 16.5, 9, 9, 2)} fill="#fff6e4" shade="#efe0c4" off={[-0.8, -1]} sw={2.2} />
      <Blob d={rrect(24.5, 11.5, 17, 6.5, 3.2)} fill="#fff6e4" shade="#efe0c4" off={[-0.8, -1]} sw={2.2} />
      <Blob d={rrect(17, 23.5, 32, 33, 8.5)} fill="#c3a6f0" shade="#a587e0">
        <rect x={21.5} y={32.5} width={23} height={15} rx={4.5} fill="#fff8ec" />
        <path d={heart(33, 36.2, 4.4)} fill="#ff8fb0" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Blob>
      <Gloss x={21.6} y={29.4} rx={1.5} ry={3.2} rot={12} o={0.85} />
      <Twinkle x={53} y={21} s={4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- pill */

export function PillSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-38 32 33)">
        <Blob d="M32 23 H18.5 A10 10 0 0 0 18.5 43 H32 Z" fill="#ff8fb0" shade="#e85d88" off={[-1.4, -1.8]} />
        <Blob d="M32 23 H45.5 A10 10 0 0 1 45.5 43 H32 Z" fill="#fff6e4" shade="#efd9bc" off={[-1.4, -1.8]} />
        <Gloss x={19.5} y={27.4} rx={5} ry={1.6} rot={0} />
        <Gloss x={40} y={27.4} rx={3} ry={1.2} rot={0} o={0.75} />
      </g>
      <Twinkle x={50} y={48} s={4.6} />
      <Twinkle x={14} y={15} s={3.4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- bed */

const WOOD = { fill: '#c4925e', shade: '#a8754a' } as const;
const BLANKET = 'M25 31 C34 28.6 44 28.6 53 31 V46 C44 48.4 34 48.4 24 46 Z';

export function BedSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(10, 47, 5.5, 9, 2.4)} {...WOOD} off={[-0.8, -0.8]} sw={2.2} />
      <Blob d={rrect(48.5, 47, 5.5, 9, 2.4)} {...WOOD} off={[-0.8, -0.8]} sw={2.2} />
      <Blob d="M7 25 C7 19.5 9.4 16.5 12.5 16.5 C15.6 16.5 18 19.5 18 25 V51 H7 Z" {...WOOD} off={[-1.4, -1.6]} />
      <Blob d={rrect(14, 38, 40, 12, 3)} fill="#ffffff" shade="#dfe7f5" off={[-1, -1.4]} />
      <Blob d={rrect(15, 27.5, 16, 11, 5.5)} fill="#fffaf0" shade="#e8dfcf" off={[-1, -1.4]} sw={2.4} />
      <Blob d={BLANKET} fill="#8fc6ec" shade="#5aa6dc" off={[-1.4, -1.8]}>
        <path d="M24 34.4 C34 32 44 32 54 34.4" fill="none" stroke="#c4e4fa" strokeWidth={2.8} />
        <g fill="#fff6c8">
          <path d={sparkle(33, 40.6, 2.4)} />
          <path d={sparkle(43.5, 39.4, 2)} />
          <path d={sparkle(38.6, 44.6, 1.6)} />
        </g>
      </Blob>
      <Blob d={rrect(49, 30, 8, 22, 3.5)} {...WOOD} off={[-1, -1.2]} />
      <Gloss x={19.4} y={30.2} rx={2.6} ry={1.3} rot={-20} o={0.9} />
      <Gloss x={10.4} y={24} rx={1} ry={3} rot={10} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------- sleepy (asleep) */

export function SleepySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Buddy x={28} y={37} r={17.5} eyes="closed" mouth="o" />
      <Line d={zee(44.5, 8.5, 8.5)} w={2.6} />
      <Line d={zee(51.5, 23, 5.5)} w={2.2} />
    </Sticker>
  );
}

/* ---------------------------------------------- meditate (on a lotus) */

const LOTUS = { fill: '#ffc2d4', shade: '#f29ab6' } as const;

export function MeditateSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(32, 51.5, -168, 22, 5.2)} {...LOTUS} off={[-0.8, -1.2]} sw={2.2} />
      <Blob d={leaf(32, 51.5, -12, 22, 5.2)} {...LOTUS} off={[-0.8, -1.2]} sw={2.2} />
      <Blob d={leaf(32, 52.5, -140, 20, 5.6)} {...LOTUS} off={[-0.8, -1.2]} sw={2.2} />
      <Blob d={leaf(32, 52.5, -40, 20, 5.6)} {...LOTUS} off={[-0.8, -1.2]} sw={2.2} />
      <Blob d={rrect(17, 41, 30, 10, 5)} fill={BUDDY.limb} shade={BUDDY.shade} off={[-0.8, -1.2]} sw={2.4} />
      <Buddy x={32} y={31} r={14} eyes="closed" />
      <Limb d="M20 35 C15.5 38 15 42.5 19.5 45.5" w={5} />
      <Limb d="M44 35 C48.5 38 49 42.5 44.5 45.5" w={5} />
      <Twinkle x={11} y={18} s={4} />
      <Twinkle x={53} y={16} s={3.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ apple */

const APPLE =
  'M32 21 C28 17 20 16.5 15 20.5 C9.5 25 9.5 35.5 13 43.5 C16.5 51.5 22 56.5 27.5 56 C29.5 55.8 30.6 54.9 32 54.9 C33.4 54.9 34.5 55.8 36.5 56 C42 56.5 47.5 51.5 51 43.5 C54.5 35.5 54.5 25 49 20.5 C44 16.5 36 17 32 21 Z';

export function AppleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 22 C32 17.5 32.8 14 35 10.8" w={4.2} fill="#a8754a" />
      <Blob d={leaf(34.6, 13.4, -24, 16, 4.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1.2]} sw={2.2}>
        <path d={midrib(34.6, 13.4, -24, 16, 0.6)} fill="none" stroke="#5f9e3e" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={APPLE} fill="#f2615a" shade="#d8443f" off={[-2.4, -3]} />
      <Gloss x={20.4} y={31} rx={2.2} ry={5.2} rot={22} />
      <Gloss x={23.5} y={23.6} rx={1.3} ry={1.1} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ salad */

const GREENS = puffs([
  [12.5, 34, 5.5],
  [15.5, 26, 6.5],
  [24, 20, 7],
  [34.5, 18, 7.2],
  [44.5, 21, 7],
  [50.5, 28, 6.2],
  [52, 34.5, 4.8],
  [32, 36, 10],
]);
const BOWL = 'M7 34 H57 C57 46.5 47 55.5 32 55.5 C17 55.5 7 46.5 7 34 Z';

export function SaladSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={GREENS} fill="#8cc65a" shade="#5f9e3e" off={[-1.6, -2]}>
        <g fill="none" stroke="#b4e07c" strokeWidth={1.5} strokeLinecap="round">
          <path d="M14 31 Q16.5 25.5 21 23.5" />
          <path d="M48.5 30.5 Q47.5 25 43.5 22.5" />
          <path d="M30 22 Q33 19.5 37 20.5" />
        </g>
      </Blob>
      <Blob d={circle(23.5, 28.5, 5.6)} fill="#f2615a" shade="#d8443f" off={[-0.8, -1]} sw={2.2}>
        <path d="M23.5 24.6 V32.4 M19.6 28.5 H27.4" stroke="#ff9d8a" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={circle(40, 26.5, 5.4)} fill="#7bc043" sw={2.2}>
        <circle cx={40} cy={26.5} r={3.5} fill="#e9f7c8" />
        <g fill="#a6d86e">
          <circle cx={40} cy={25} r={0.7} />
          <circle cx={38.6} cy={27.4} r={0.7} />
          <circle cx={41.4} cy={27.4} r={0.7} />
        </g>
      </Blob>
      <Blob d={BOWL} fill="#a9dcf5" shade="#74c0e8" off={[-2, -2.4]}>
        <rect x={0} y={37.6} width={64} height={3.2} fill="#d7f0fc" />
        <g fill="#ffffff" opacity={0.85}>
          <circle cx={18} cy={46} r={1.5} />
          <circle cx={27} cy={49.5} r={1.5} />
          <circle cx={37} cy={49.5} r={1.5} />
          <circle cx={46} cy={46} r={1.5} />
        </g>
      </Blob>
      <Gloss x={13.5} y={44} rx={1.4} ry={3.4} rot={30} o={0.8} />
      <Gloss x={20.5} y={24.5} rx={1.6} ry={1} rot={-35} o={0.9} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const CARE_ICONS = {
  '🪥': { label: 'Toothbrush', Art: ToothbrushSticker },
  '🛁': { label: 'Bath', Art: BathSticker },
  '🧴': { label: 'Lotion', Art: LotionSticker },
  '💊': { label: 'Pill', Art: PillSticker },
  '🛏️': { label: 'Bed', Art: BedSticker },
  '😴': { label: 'Sleep', Art: SleepySticker },
  '🧘': { label: 'Meditate', Art: MeditateSticker },
  '🍎': { label: 'Apple', Art: AppleSticker },
  '🥗': { label: 'Salad', Art: SaladSticker },
} as const;
