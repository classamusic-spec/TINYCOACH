/**
 * Stamp motifs, part 1: plants (acorn, leaves, petal, feather, clover, mushroom). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, leaf, star, type StickerComponent, type StickerProps } from './core';

/* ------------------------------------------------------------------ acorn */

const ACORN_NUT = 'M18.5 31 C18.5 44 25 53.5 32 55.5 C39 53.5 45.5 44 45.5 31 Z';
const ACORN_CAP = 'M14 31.5 C13 22.5 21 16 32 16 C43 16 51 22.5 50 31.5 C49.8 33.5 48.5 34.6 46.5 34.6 H17.5 C15.5 34.6 14.2 33.5 14 31.5 Z';

export function AcornSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 17 C32 12.5 33.6 9.8 36.6 8.6" w={4.6} fill="#8a5a32" />
      <Blob d={leaf(36.5, 10, -12, 14, 3.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1.2]} sw={2.2} />
      <Blob d={ACORN_NUT} fill="#e0a463" shade="#c07e3c" />
      <Blob d={ACORN_CAP} fill="#a8754a" shade="#8a5a32" off={[-1.8, -2.2]}>
        <g stroke="#8a5a32" strokeWidth={1.3} strokeLinecap="round" opacity={0.9}>
          {[-14, -6, 2, 10, 18, 26].map((x) => (
            <path key={`a${x}`} d={`M${x + 14} 34 L${x + 30} 15`} />
          ))}
          {[-2, 6, 14, 22, 30, 38].map((x) => (
            <path key={`b${x}`} d={`M${x + 14} 15 L${x + 30} 34`} />
          ))}
        </g>
      </Blob>
      <Gloss x={25} y={42} rx={2.4} ry={5} rot={18} o={0.7} />
      <Gloss x={22} y={22.5} rx={3} ry={1.6} rot={-25} o={0.55} />
    </Sticker>
  );
}

/* ------------------------------------------------------- leaves and petals */

const LEAF = 'M12.5 51.5 C10.5 33 23 14.5 51 11.5 C54 36 39.5 53 12.5 51.5 Z';
const LEAF_TONES = {
  autumn: ['#f6a55a', '#e07a35', '#c4602a'],
  gold: ['#f7cf55', '#e2a325', '#b88316'],
} as const;

function LeafMotif({ tone, ...p }: StickerProps & { tone: keyof typeof LEAF_TONES }) {
  const [fill, shade, vein] = LEAF_TONES[tone];
  return (
    <Sticker {...p}>
      <Tube d="M14 50 L8.5 56" w={4.2} fill={shade} />
      <Blob d={LEAF} fill={fill} shade={shade}>
        <g fill="none" stroke={vein} strokeWidth={1.8} strokeLinecap="round">
          <path d="M14.5 49.5 C23 39.5 33.5 28 47 15" />
          <path d="M22 40.5 C21.5 35 23 31 25.5 27.5 M29.5 33 C29.5 28 31 24.5 33.5 21.5 M24 39 C29 39.5 34 38.5 38.5 36 M31.5 31.5 C36 31.5 40.5 30 44 27" />
        </g>
      </Blob>
      <Gloss x={22.5} y={30} rx={2.4} ry={5.4} rot={40} o={0.6} />
    </Sticker>
  );
}

export const LeafAutumnSticker = (p: StickerProps) => <LeafMotif tone="autumn" {...p} />;
export const LeafGoldSticker = (p: StickerProps) => <LeafMotif tone="gold" {...p} />;

const PETAL = 'M32 55 C21 50 13 39 15.5 26 C17.5 16 24.5 10.5 29.5 14.5 C31 15.7 31.6 17.2 32 18.6 C32.4 17.2 33 15.7 34.5 14.5 C39.5 10.5 46.5 16 48.5 26 C51 39 43 50 32 55 Z';

export function PetalSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-14 32 34)">
        <Blob d={PETAL} fill="#fbc0d3" shade="#ef8fae">
          <path d="M32 50 C30.5 40 30.5 30 32 21" fill="none" stroke="#ea84a6" strokeWidth={1.6} strokeLinecap="round" opacity={0.8} />
        </Blob>
        <Gloss x={23} y={26} rx={2.6} ry={5.4} rot={18} o={0.75} />
      </g>
      <Blob d={star(51, 16, 4, 1.8, 4, 0)} fill="#fff6dc" sw={1.6} />
    </Sticker>
  );
}

const FEATHER = 'M11.5 55.5 C14 40 26.5 20 47.5 9.5 C52 7.5 55.5 9.5 54.5 13.5 C47.5 34.5 32.5 47.5 15 53.5 Z';

export function FeatherSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={FEATHER} fill="#8fc6ec" shade="#5aa6dc">
        <path d="M37 9 C34 18 26 26 18 30 M47 24 C40 28 31 34 22 38 M44 33 C38 37.5 30 42 21.5 45" fill="none" stroke="#fff8ec" strokeWidth={2.2} strokeLinecap="round" />
        <path d="M44 9 C49 8 53 9 54 12 L47 17 Z" fill="#3f86c9" />
      </Blob>
      <Line d="M9 58 C21 42 34 26 50 11.5" w={2} />
      <Gloss x={30} y={26} rx={1.6} ry={4.6} rot={45} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ clover */

const HEART_LEAF = 'M0 0 C-2.5 -3 -10 -6.5 -10 -12 C-10 -16 -7 -18 -4.2 -17.6 C-2 -17.3 0 -15.5 0 -13.5 C0 -15.5 2 -17.3 4.2 -17.6 C7 -18 10 -16 10 -12 C10 -6.5 2.5 -3 0 0 Z';

export function CloverSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 30 C33 40 36.5 47 42 53" w={4.4} fill="#6aa84a" />
      {[45, 135, 225, 315].map((a) => {
        const r = (-a * Math.PI) / 180;
        const off = [-1.8 * Math.cos(r) + 2.2 * Math.sin(r), -1.8 * Math.sin(r) - 2.2 * Math.cos(r)] as const;
        return (
          <g key={a} transform={`translate(32 29.5) rotate(${a})`}>
            <Blob d={HEART_LEAF} fill="#7bc043" shade="#5a9a35" off={off} sw={2.4}>
              <path d="M0 -1.5 V-12.5" stroke="#4f8a30" strokeWidth={1.5} strokeLinecap="round" />
            </Blob>
          </g>
        );
      })}
      <Gloss x={22} y={21} rx={2} ry={3.2} rot={-45} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- mushroom */

const SHROOM_STEM = 'M24.5 37 C23.5 45 23 51 25.5 53.8 C28.5 56.2 35.5 56.2 38.5 53.8 C41 51 40.5 45 39.5 37 Z';
const SHROOM_CAP = 'M8.5 37.5 C8.5 21.5 19 11 32 11 C45 11 55.5 21.5 55.5 37.5 C55.5 40.5 53 42 49.5 42 H14.5 C11 42 8.5 40.5 8.5 37.5 Z';

export function MushroomSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={SHROOM_STEM} fill="#fff1dc" shade="#ead2ae" off={[-1.8, -1.2]} />
      <Blob d={SHROOM_CAP} fill="#f2615a" shade="#d8443f">
        <g fill="#fff8ee">
          <ellipse cx={32} cy={19} rx={5.4} ry={4.2} />
          <circle cx={18.5} cy={27} r={3.9} />
          <circle cx={45.5} cy={27} r={3.9} />
          <circle cx={26} cy={35.5} r={2.4} />
          <circle cx={39} cy={35.8} r={2.4} />
        </g>
      </Blob>
      <Detail>
        <circle cx={28.6} cy={47} r={1.4} fill={INK} />
        <circle cx={35.4} cy={47} r={1.4} fill={INK} />
        <path d="M30.4 49.6 Q32 51 33.6 49.6" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
        <ellipse cx={26.4} cy={49.8} rx={1.7} ry={1} fill="#ffb2a8" />
        <ellipse cx={37.6} cy={49.8} rx={1.7} ry={1} fill="#ffb2a8" />
      </Detail>
      <Gloss x={21.5} y={18.5} rx={3} ry={1.7} rot={-38} o={0.6} />
    </Sticker>
  );
}

/** Keyed by the postcard `stamp` / keepsake `sticker` field. */
export const NATURE_STAMPS = {
  acorn: AcornSticker,
  'leaf-autumn': LeafAutumnSticker,
  'leaf-gold': LeafGoldSticker,
  petal: PetalSticker,
  feather: FeatherSticker,
  clover: CloverSticker,
  mushroom: MushroomSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
