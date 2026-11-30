/**
 * Story stickers, part 1: little bits of magic (sparkles, a twirl, hearts, music notes, a peek). They stand in
 * for ✨ 💫 💞 💚 💛 🎶 👀 on story pages, the bond's tricks, the week card and toasts. Asset names:
 * ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, INK, Sticker, Tube, leaf, puffs, type StickerComponent, type StickerProps } from './core';
import { oval } from './motifsCritters';
import { TinyFace, softStar } from './motifsNight';
import { heart } from './motifsTreats';

const f = (n: number) => Number(n.toFixed(2));

/** A plump four-point twinkle: `k` is the waist (0.2 is core's thin sparkle, 0.32 reads chubby). */
export function twinkle(x: number, y: number, s: number, k = 0.32): string {
  const w = s * k;
  return (
    `M${f(x)} ${f(y - s)}Q${f(x + w)} ${f(y - w)} ${f(x + s)} ${f(y)}Q${f(x + w)} ${f(y + w)} ${f(x)} ${f(y + s)}` +
    `Q${f(x - w)} ${f(y + w)} ${f(x - s)} ${f(y)}Q${f(x - w)} ${f(y - w)} ${f(x)} ${f(y - s)}Z`
  );
}

/** A little pale twinkle beside a motif (its own shape, so it gets the die-cut rim). */
export const Twinkle = ({ x, y, s, fill = '#fff6c8' }: { x: number; y: number; s: number; fill?: string }) => (
  <Blob d={twinkle(x, y, s, 0.26)} fill={fill} sw={1.6} />
);

/* --------------------------------------------------------------- sparkles */

export function SparklesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={twinkle(46.5, 16, 10)} fill="#fff1a8" shade="#f5d266" off={[-1.1, -1.4]} sw={2.3} />
      <Blob d={twinkle(48.5, 45, 7)} fill="#ffd3e3" shade="#f3a6c4" off={[-0.9, -1.1]} sw={2.1} />
      <Blob d={twinkle(25, 35, 20)} fill="#ffd23f" shade="#f5b225" off={[-2, -2.6]} />
      <Gloss x={21} y={28.6} rx={1.3} ry={4.2} rot={32} o={0.85} />
      <Gloss x={44.4} y={12.6} rx={0.9} ry={1.9} rot={32} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ twirl */

/** A star on the end of a looping ribbon of light (💫, the Twirl trick, a race of laps). */
const TWIRL = 'M37.5 26.5 C29 33 15.5 29.5 12.6 39.6 C10.4 47.6 19.6 55 27.6 51.2 C33.8 48.2 32.6 39.6 26 40 C21.6 40.3 20.8 45.4 24.4 46.6';

export function TwirlSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d={TWIRL} w={6.8} fill="#f9a8c0" />
      <Detail>
        <path d={TWIRL} fill="none" stroke="#ffd6e4" strokeWidth={1.5} strokeLinecap="round" transform="translate(-0.6 -0.7)" />
      </Detail>
      <Blob d={softStar(43, 20.5, 15, 7.6, 5, -78, 2.8, 1.2)} fill="#ffd23f" shade="#f5b225" off={[-1.5, -1.9]} />
      <TinyFace x={43.2} y={21.4} gap={3.5} eyes="happy" rot={12} />
      <Twinkle x={55} y={42} s={4.6} />
      <Twinkle x={12.6} y={16} s={3.8} fill="#e6dcff" />
      <Gloss x={39.6} y={13.6} rx={1} ry={2.7} rot={40} o={0.85} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- hearts */

/** 💞: a big heart and a little one tumbling after it (the Heart hug, a favorite kind of care). */
export function HeartsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(16 45 20)">
        <Blob d={heart(45, 10.4, 10.6)} fill="#ffc2d4" shade="#f397b6" off={[-1.3, -1.7]} sw={2.3} />
        <Gloss x={39.7} y={14.6} rx={2.1} ry={1.2} rot={-48} />
      </g>
      <g transform="rotate(-10 27 38)">
        <Blob d={heart(27, 22.6, 17.6)} fill="#ff8fb0" shade="#e85d88" off={[-2.2, -2.8]} />
        <Gloss x={17.2} y={29.6} rx={3.6} ry={2.2} rot={-48} />
        <Gloss x={22.4} y={25.6} rx={1.1} ry={0.9} rot={-30} o={0.9} />
      </g>
    </Sticker>
  );
}

/** One plump heart in a tone, with an accent: 💚 wears a tiny sprout, 💛 a twinkle (the pink heart is a stamp). */
function HeartTone({ fill, shade, sprout, ...p }: StickerProps & { fill: string; shade: string; sprout?: boolean }) {
  return (
    <Sticker {...p}>
      {sprout && (
        <>
          <Tube d="M32 27 C32 21 32.2 17.6 32.6 14.4" w={4} fill="#8cc65a" />
          <Blob d={leaf(31.6, 15.4, -148, 11, 3.2)} fill="#b4e07c" shade="#8cc65a" off={[-0.8, -1]} sw={2.1} />
          <Blob d={leaf(33.4, 15, -32, 11, 3.2)} fill="#b4e07c" shade="#8cc65a" off={[-0.8, -1]} sw={2.1} />
        </>
      )}
      <Blob d={sprout ? heart(32, 20.6, 19.6) : heart(32, 13.5, 21.5)} fill={fill} shade={shade} off={[-2.4, -3]} />
      {!sprout && <Twinkle x={52.5} y={10.5} s={4.6} />}
      <Gloss x={sprout ? 21 : 19.5} y={sprout ? 28.6 : 22.5} rx={4.2} ry={2.5} rot={-48} />
      <Gloss x={sprout ? 26.6 : 25.8} y={sprout ? 24.4 : 17.6} rx={1.3} ry={1.1} rot={-30} o={0.9} />
    </Sticker>
  );
}

export const HeartGreenSticker = (p: StickerProps) => <HeartTone fill="#9ad66b" shade="#6db042" sprout {...p} />;
export const HeartGoldSticker = (p: StickerProps) => <HeartTone fill="#ffd23f" shade="#f0a81e" {...p} />;

/* ------------------------------------------------------------------ notes */

const NOTE = { fill: '#b9a3ee', shade: '#957bdc' } as const;

/** Two beamed notes (🎶 🎵: a hum, a song, a dance). */
export function NotesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M25.4 46 V18" w={4.6} fill={NOTE.fill} />
      <Tube d="M48.6 40 V11.6" w={4.6} fill={NOTE.fill} />
      <Blob d="M23.2 14.4 L50.8 7.2 V16.4 L23.2 23.6 Z" {...NOTE} off={[-0.8, -1.3]} sw={2.4} />
      <Blob d={oval(19.2, 47.2, 7.6, 5.8, -24)} {...NOTE} off={[-1.3, -1.7]} />
      <Blob d={oval(42.4, 41.2, 7.6, 5.8, -24)} {...NOTE} off={[-1.3, -1.7]} />
      <Twinkle x={11.4} y={22} s={4.2} />
      <Gloss x={15.8} y={44.6} rx={2.3} ry={1.3} rot={-30} />
      <Gloss x={39} y={38.6} rx={2.3} ry={1.3} rot={-30} />
      <Gloss x={29.6} y={15.6} rx={2.4} ry={0.9} rot={-15} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- peek */

const PEEK_HEAD = 'M12 41 C12 24.5 21 15 32 15 C43 15 52 24.5 52 41 Z';
const BUSH = puffs([
  [9.6, 45.4, 6.4],
  [18.6, 39.6, 7.8],
  [32, 38.2, 8.4],
  [45.4, 39.6, 7.8],
  [54.4, 45.4, 6.4],
  [47, 51, 5.8],
  [32, 51.8, 6],
  [17, 51, 5.8],
]);

/** 👀: a little sprout peeking over a bush (Peekaboo, a curious week, a long look at a deer). */
export function PeekSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 16.4 C32 12.6 32.6 10 34.4 7.8" w={3.8} fill="#8cc65a" />
      <Blob d={leaf(34, 8.4, -38, 10, 3)} fill="#b4e07c" shade="#8cc65a" off={[-0.8, -1]} sw={2.1} />
      <Blob d={PEEK_HEAD} fill="#c8eeb0" shade="#a4d986" />
      <Detail>
        {[23.8, 40.2].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={27.4} rx={5.2} ry={6} fill="#fff" stroke={INK} strokeWidth={1.6} />
            <circle cx={x + 1.2} cy={28.4} r={3.1} fill={INK} />
            <circle cx={x + 0.1} cy={27} r={1.15} fill="#fff" />
            <circle cx={x + 2.3} cy={29.9} r={0.55} fill="#fff" />
          </g>
        ))}
      </Detail>
      <Blob d={BUSH} fill="#7bc043" shade="#5a9a35">
        <g fill="none" stroke="#a6dc6e" strokeWidth={1.6} strokeLinecap="round">
          <path d="M13 43 Q15.4 40 19 40.2" />
          <path d="M27.6 41.2 Q30.6 38.8 34.2 39.4" />
        </g>
      </Blob>
      <Gloss x={19.6} y={21.6} rx={3} ry={1.7} rot={-40} />
    </Sticker>
  );
}

/** Keyed by StorySticker (story.tsx). */
export const STORY_MAGIC = {
  sparkles: SparklesSticker,
  twirl: TwirlSticker,
  hearts: HeartsSticker,
  'heart-green': HeartGreenSticker,
  'heart-gold': HeartGoldSticker,
  notes: NotesSticker,
  peek: PeekSticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
