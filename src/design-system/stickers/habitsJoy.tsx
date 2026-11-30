/**
 * Habit icons, part 5: joy (sparkles, tea, coffee, paw prints, phone, headphones, candle). Sprout, blossom,
 * rainbow, star and the love letter reuse the postcard motifs and achievements (habits.tsx).
 * Asset names: ui__habit__{name}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, ellipse, leaf, midrib, rrect, sparkle, type StickerProps } from './core';
import { Note, drop, heart, steam } from './habitsKit';

/* --------------------------------------------------------------- sparkles */

export function SparklesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={sparkle(47, 17, 10)} fill="#ffe27a" shade="#f5c23a" off={[-0.8, -1]} sw={2.4} />
      <Blob d={sparkle(48.5, 46.5, 6.5)} fill="#fff6c8" shade="#f5d77a" off={[-0.5, -0.6]} sw={2.2} />
      <Blob d={sparkle(25, 37, 19.5)} fill="#ffd23f" shade="#f5b829" off={[-1.6, -2]} />
      <Gloss x={21.4} y={31} rx={1.4} ry={3.4} rot={32} o={0.85} />
      <Gloss x={44.6} y={14.6} rx={0.8} ry={1.8} rot={32} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- tea */

const TEACUP = 'M11.5 31 H52.5 C52.5 43.5 44 52 32 52 C20 52 11.5 43.5 11.5 31 Z';

export function TeaSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d={steam(26, 24, 14)} w={2.2} />
      <Line d={steam(37.5, 22, 12)} w={2.2} />
      <Blob d={ellipse(32, 52.5, 22, 4.6)} fill="#bdeee2" shade="#8fd8c0" off={[-1, -1]} sw={2.4} />
      <Blob d={TEACUP} fill="#fff6e4" shade="#efe0c4" off={[-2, -2.4]}>
        <rect x={0} y={36.5} width={64} height={3.6} fill="#8fd8c0" />
        <path d={leaf(27.5, 46.5, -24, 10, 2.8)} fill="#8cc65a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d={midrib(27.5, 46.5, -24, 10)} fill="none" stroke="#5f9e3e" strokeWidth={1} strokeLinecap="round" />
      </Blob>
      <Blob d={ellipse(32, 31, 20.5, 4.4)} fill="#a6d86e" shade="#8cc65a" off={[0.8, 1]} sw={2.4} />
      <Gloss x={16.6} y={38.5} rx={1.3} ry={3} rot={24} o={0.85} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- coffee */

const MUG = 'M12.5 27 H45 V45.5 C45 51.3 40.3 56 34.5 56 H23 C17.2 56 12.5 51.3 12.5 45.5 Z';

export function CoffeeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d={steam(22.5, 20, 12)} w={2.2} />
      <Line d={steam(33.5, 19, 13)} w={2.2} />
      <Tube d="M43.5 32 C52 30.5 54.5 38.5 51 43 C49 45.6 46.4 46 44 45.6" w={5.4} fill="#ff9fbb" />
      <Blob d={MUG} fill="#ff9fbb" shade="#f06a92" off={[-2, -2.4]}>
        <path d={heart(29, 39, 4.6)} fill="#fff6dc" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Blob>
      <Blob d={ellipse(28.75, 27, 16.25, 3.6)} fill="#a8754a" sw={2.4}>
        <path d={heart(28.75, 25.2, 2.6, 1.3)} fill="#f6d6a4" />
      </Blob>
      <Gloss x={17} y={36} rx={1.3} ry={4} rot={6} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- paw print */

function Paw({ x, y, rot }: { x: number; y: number; rot: number }) {
  const pad = `M${x} ${y - 4.6}C${x + 5.2} ${y - 4.6} ${x + 8.6} ${y + 1.2} ${x + 8} ${y + 4.6}C${x + 7.4} ${y + 8} ${x + 3} ${y + 8} ${x} ${y + 6.6}C${x - 3} ${y + 8} ${x - 7.4} ${y + 8} ${x - 8} ${y + 4.6}C${x - 8.6} ${y + 1.2} ${x - 5.2} ${y - 4.6} ${x} ${y - 4.6}Z`;
  const toes = [
    [-8.6, -5.4, -30],
    [-3.2, -10.4, -10],
    [3.2, -10.4, 10],
    [8.6, -5.4, 30],
  ] as const;
  return (
    <g transform={`rotate(${rot} ${x} ${y})`}>
      <Blob d={pad} fill="#ff9fbb" shade="#f06a92" off={[-0.8, -1.2]} />
      {toes.map(([dx, dy, a]) => (
        <g key={dx} transform={`rotate(${a} ${x + dx} ${y + dy})`}>
          <Blob d={ellipse(x + dx, y + dy, 2.9, 3.6)} fill="#ff9fbb" shade="#f06a92" off={[-0.4, -0.6]} sw={2.2} />
        </g>
      ))}
      <Gloss x={x - 3.4} y={y - 1} rx={1.8} ry={1} rot={-20} o={0.85} />
    </g>
  );
}

export function PawsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Paw x={21} y={43} rot={-18} />
      <Paw x={43} y={24} rot={-18} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ phone */

const PHONE_BODY = 'M17 28 H47 C49.5 28 51.4 29.8 51.8 32.2 L54.6 49.4 C55.1 52.6 52.7 55.5 49.4 55.5 H14.6 C11.3 55.5 8.9 52.6 9.4 49.4 L12.2 32.2 C12.6 29.8 14.5 28 17 28 Z';
const DIAL_HOLES = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
  const a = ((-60 + i * 36) * Math.PI) / 180;
  return [32 + Math.cos(a) * 6, 42 + Math.sin(a) * 6] as const;
});

/** A little desk telephone, handset on its cradle, ringing. */
export function PhoneSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M6.5 13.5 Q4.5 8.5 8.6 5" w={2.2} />
      <Line d="M57.5 13.5 Q59.5 8.5 55.4 5" w={2.2} />
      <Blob d={PHONE_BODY} fill="#ff9fbb" shade="#f06a92" off={[-1.6, -2]}>
        <circle cx={32} cy={42} r={10} fill="#fff6e4" stroke={INK} strokeWidth={1.6} />
        <g fill="#f6b8cb">
          {DIAL_HOLES.map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={1.6} />
          ))}
        </g>
        <circle cx={32} cy={42} r={2.4} fill="#ff8fb0" stroke={INK} strokeWidth={1.2} />
      </Blob>
      <Tube d="M15.5 22.5 C18 13.5 46 13.5 48.5 22.5" w={9} fill="#ff8e94" edge={2.2} />
      <Blob d={rrect(8, 18.5, 15, 10, 4.6)} fill="#ff8e94" shade="#ec6478" off={[-0.8, -1.2]} />
      <Blob d={rrect(41, 18.5, 15, 10, 4.6)} fill="#ff8e94" shade="#ec6478" off={[-0.8, -1.2]} />
      <Gloss x={23} y={14.8} rx={3.2} ry={1} rot={-12} o={0.85} />
      <Gloss x={15} y={36} rx={1.1} ry={3.4} rot={10} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- headphones */

export function HeadphonesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M12.5 38 C12.5 21 21.5 11.5 32 11.5 C42.5 11.5 51.5 21 51.5 38" w={6.4} fill="#c3a6f0" />
      <Blob d={rrect(6.5, 31, 13, 22, 6)} fill="#ff9fbb" shade="#f06a92" off={[-1, -1.4]}>
        <rect x={15.5} y={33} width={5} height={18} rx={2.5} fill="#e85d88" />
      </Blob>
      <Blob d={rrect(44.5, 31, 13, 22, 6)} fill="#ff9fbb" shade="#f06a92" off={[-1, -1.4]}>
        <rect x={43.5} y={33} width={5} height={18} rx={2.5} fill="#e85d88" />
      </Blob>
      <Note x={29.5} y={40} s={1.15} />
      <Gloss x={10.6} y={36.5} rx={1} ry={3} rot={0} o={0.85} />
      <Gloss x={19.4} y={18.8} rx={2.4} ry={1} rot={-45} o={0.75} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- candle */

const WAX = 'M22 30 C22 28.3 23.3 27 25 27 H39 C40.7 27 42 28.3 42 30 V50 H22 Z';

export function CandleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Detail>
        <circle cx={32} cy={17} r={12} fill="#fff3b0" opacity={0.55} />
      </Detail>
      <Line d="M32 21.5 V27.5" w={2} />
      <Blob d={drop(32, 14.5, 9.5)} fill="#ffd23f" shade="#ffb347" off={[-0.8, -1]} sw={2.4}>
        <path d={drop(31.6, 18.4, 4.4)} fill="#fff6c8" />
      </Blob>
      <Blob d={WAX} fill="#ffd0dc" shade="#f6a9c0" off={[-1.2, -1.4]}>
        <path d="M21 26 H43 V31.5 C43 33.4 40.6 33.4 40.6 31.5 C40.6 34.6 37 35.2 37 31.8 C37 33.2 34.6 33.4 34.6 31.6 C34.6 37 30 37.4 30 33 C30 34.6 27.4 34.8 27.4 32.6 C27.4 33.8 25 34 25 32 V31 C25 33 21 33 21 31 Z" fill="#fff1f5" />
      </Blob>
      <Blob d={rrect(14, 49, 36, 7, 3.5)} fill="#f7c84a" shade="#e2a325" off={[-1, -1.2]} sw={2.4} />
      <Gloss x={25.6} y={40} rx={1.1} ry={4} rot={4} o={0.85} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const JOY_ICONS = {
  '✨': { label: 'Sparkles', Art: SparklesSticker },
  '🍵': { label: 'Tea', Art: TeaSticker },
  '☕': { label: 'Coffee', Art: CoffeeSticker },
  '🐾': { label: 'Paw prints', Art: PawsSticker },
  '📞': { label: 'Phone', Art: PhoneSticker },
  '🎧': { label: 'Headphones', Art: HeadphonesSticker },
  '🕯️': { label: 'Candle', Art: CandleSticker },
} as const;
