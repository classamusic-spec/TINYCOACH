/**
 * Story stickers, part 4: friends met on trips and in dreams (butterfly, sheep, squirrel, fox, deer, whale, a
 * little fish and a glowworm). Same faces as the stamp critters (CritterFace). Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, ellipse, leaf, puffs, type StickerComponent, type StickerProps } from './core';
import { CritterFace } from './motifsCritters';

/* -------------------------------------------------------------- butterfly */

const WING_UL = 'M30.4 29 C26.6 17.4 17.6 9.6 10.6 12.2 C5.4 14.2 6.6 26.4 14 31.6 C19 35 26.4 34.4 30.4 31.6 Z';
const WING_UR = 'M33.6 29 C37.4 17.4 46.4 9.6 53.4 12.2 C58.6 14.2 57.4 26.4 50 31.6 C45 35 37.6 34.4 33.6 31.6 Z';
const WING_LL = 'M30.6 33.4 C24.6 33.6 16.6 37.4 15.6 44.4 C14.8 50.6 21 53.6 25.6 50.4 C29.4 47.6 31 41 31 35.6 Z';
const WING_LR = 'M33.4 33.4 C39.4 33.6 47.4 37.4 48.4 44.4 C49.2 50.6 43 53.6 38.4 50.4 C34.6 47.6 33 41 33 35.6 Z';
const UPPER = { fill: '#c3a6f0', shade: '#a184e0' } as const;
const LOWER = { fill: '#ffb3c7', shade: '#f08fae' } as const;
const BUG = '#5d6bb0';

export function ButterflySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M30 20 C28.8 15.6 26.8 12.6 23.8 10.8" w={1.8} />
      <Line d="M34 20 C35.2 15.6 37.2 12.6 40.2 10.8" w={1.8} />
      <Blob d={circle(23.2, 10.4, 2)} fill={BUG} sw={1.5} />
      <Blob d={circle(40.8, 10.4, 2)} fill={BUG} sw={1.5} />
      <Blob d={WING_UL} {...UPPER}>
        <circle cx={16.4} cy={21} r={3.4} fill="#fff6dc" />
        <circle cx={12.6} cy={27} r={1.7} fill="#fff6dc" />
      </Blob>
      <Blob d={WING_UR} {...UPPER}>
        <circle cx={47.6} cy={21} r={3.4} fill="#fff6dc" />
        <circle cx={51.4} cy={27} r={1.7} fill="#fff6dc" />
      </Blob>
      <Blob d={WING_LL} {...LOWER} off={[-1.4, -1.8]}>
        <circle cx={22.4} cy={44.6} r={2.4} fill="#fff6dc" />
      </Blob>
      <Blob d={WING_LR} {...LOWER} off={[-1.4, -1.8]}>
        <circle cx={41.6} cy={44.6} r={2.4} fill="#fff6dc" />
      </Blob>
      <Blob d="M29 27 C29 25 30.4 24 32 24 C33.6 24 35 25 35 27 V48 C35 50.4 33.6 51.6 32 51.6 C30.4 51.6 29 50.4 29 48 Z" fill={BUG} shade="#47549a" off={[-0.8, -1]} sw={2.2} />
      <Blob d={circle(32, 23.6, 6.2)} fill="#ffd9a6" shade="#f5bd7c" off={[-1, -1.2]} sw={2.2} />
      <CritterFace x={32} y={23.4} gap={4.8} k={0.8} />
      <Gloss x={14.4} y={16.2} rx={2.4} ry={1.3} rot={-40} />
      <Gloss x={44.6} y={15.2} rx={1.8} ry={1} rot={-40} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ sheep */

const FLEECE = puffs([
  [21, 38.6, 7],
  [23, 29, 7.6],
  [32.4, 24.4, 8.4],
  [42.4, 25.4, 8],
  [50.2, 31.6, 7.4],
  [50.6, 41, 7],
  [42.2, 46.4, 7.6],
  [30.8, 46.8, 7.6],
]);
const WOOL = { fill: '#fffaf0', shade: '#e6dcc6' } as const;
const FACE = { fill: '#f3dfcf', shade: '#dcc2ab' } as const;
const HOOF = '#6f625a';

/** 🐑 A cloud-shaped sheep (it agreed with every cloud's name). */
export function SheepSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M26.4 49 V56 M34.4 50 V56.4 M42 50 V56.4 M48.4 47.6 V55" w={4.6} fill={HOOF} />
      <Blob d={leaf(10.6, 29.6, -168, 7.2, 2.6)} fill={FACE.shade} sw={2} />
      <Blob d={leaf(21.4, 29.2, -16, 6.4, 2.4)} fill={FACE.shade} sw={2} />
      <Blob d={FLEECE} {...WOOL}>
        <g fill="none" stroke="#efe6d2" strokeWidth={1.5} strokeLinecap="round">
          <path d="M34 34.6 q2 -2 4 0 q2 2 4 0" />
          <path d="M29 41 q2 -2 4 0 q2 2 4 0" />
        </g>
      </Blob>
      <Blob d={ellipse(16.4, 36, 8.4, 9.4)} {...FACE} off={[-1.2, -1.6]} />
      <Blob d={puffs([[12.6, 27.6, 3.2], [16.4, 25.6, 3.6], [20.2, 27.6, 3.2], [16.4, 29.8, 3]])} {...WOOL} off={[-0.6, -0.8]} sw={2} />
      <CritterFace x={16.2} y={36.6} gap={6} k={0.9} />
      <Gloss x={28.8} y={20.6} rx={3} ry={1.6} rot={-30} />
      <Gloss x={11.4} y={33.6} rx={1} ry={2} rot={20} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- squirrel */

const TAIL =
  'M35 52 C46 55.6 57.6 47.4 56.8 33.4 C56.2 22.6 47.4 13.4 39.6 17.4 C34.2 20.2 35.8 28 41.4 27.8 C45.6 27.6 47.4 32.6 45.4 37.4 C42.8 43 36.4 44.6 35 52 Z';
const FUR = { fill: '#dd9a5c', shade: '#c07a40' } as const;
const CREAM = '#fbe3c4';

/** 🐿️ A squirrel holding the acorn it traded for a joke. */
export function SquirrelSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TAIL} fill="#e9a862" shade="#cf8742">
        <path d="M38.6 48.6 C47 49 53.4 42 52.6 32 C52 25 47 19.6 42.4 20.4" fill="none" stroke="#f6cc94" strokeWidth={2} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(18.4, 19.8, -112, 8.4, 3.2)} {...FUR} off={[-0.6, -0.8]} sw={2.2}>
        <path d={leaf(18.4, 19.8, -112, 6, 1.6)} fill="#ffc2b0" />
      </Blob>
      <Blob d={leaf(30.4, 19.2, -68, 8.4, 3.2)} {...FUR} off={[-0.6, -0.8]} sw={2.2}>
        <path d={leaf(30.4, 19.2, -68, 6, 1.6)} fill="#ffc2b0" />
      </Blob>
      <Blob d={ellipse(25.4, 45, 11.2, 10.8)} {...FUR}>
        <ellipse cx={24.6} cy={48.4} rx={6.4} ry={6.6} fill={CREAM} />
      </Blob>
      <Blob d={ellipse(19.4, 55.2, 4.4, 2.4)} {...FUR} off={[-0.4, -0.5]} sw={2} />
      <Blob d={ellipse(31, 55.2, 4.4, 2.4)} {...FUR} off={[-0.4, -0.5]} sw={2} />
      <Blob d={circle(24.4, 27, 10.6)} {...FUR}>
        <ellipse cx={24.4} cy={31.4} rx={6.4} ry={4.4} fill={CREAM} />
      </Blob>
      <CritterFace x={24.4} y={27.6} gap={7.6} k={0.95} />
      <Blob d={ellipse(25, 42.8, 4.2, 4.8)} fill="#e0a463" shade="#c07e3c" off={[-0.6, -0.8]} sw={2} />
      <Blob d="M20.4 40.8 C20.4 36.8 29.6 36.8 29.6 40.8 Z" fill="#a8754a" sw={2} />
      <Blob d={ellipse(20, 43.4, 2.6, 2.2)} {...FUR} sw={1.8} />
      <Blob d={ellipse(30, 43.4, 2.6, 2.2)} {...FUR} sw={1.8} />
      <Gloss x={18.6} y={21.4} rx={2.4} ry={1.3} rot={-40} />
      <Gloss x={44.6} y={17.8} rx={2.4} ry={1.2} rot={-20} o={0.75} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- fox */

const FOX =
  'M32 54.6 C24 54.6 12.6 47.4 10.6 37 L8.6 15.6 C8.4 12.6 11.4 11.2 13.6 13.2 L22.6 21.6 C25.4 20.4 28.6 19.8 32 19.8 C35.4 19.8 38.6 20.4 41.4 21.6 L50.4 13.2 C52.6 11.2 55.6 12.6 55.4 15.6 L53.4 37 C51.4 47.4 40 54.6 32 54.6 Z';

/** 🦊 A fox who knows the long, pretty way. */
export function FoxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={FOX} fill="#f6a55a" shade="#e07a35">
        <path d="M12.2 16.6 L20.6 24.2 L14.4 30.6 Z" fill="#ffe0c4" />
        <path d="M51.8 16.6 L43.4 24.2 L49.6 30.6 Z" fill="#ffe0c4" />
        <path d="M9.6 36.2 C16.4 38.2 23.4 40.8 28.4 45.4 L32 48.8 L35.6 45.4 C40.6 40.8 47.6 38.2 54.4 36.2 V60 H9.6 Z" fill="#fff8ec" />
      </Blob>
      <Detail>
        <ellipse cx={19.4} cy={40.8} rx={2} ry={1.15} fill="#ffb2a8" />
        <ellipse cx={44.6} cy={40.8} rx={2} ry={1.15} fill="#ffb2a8" />
        <circle cx={23.4} cy={33.8} r={1.9} fill={INK} />
        <circle cx={40.6} cy={33.8} r={1.9} fill={INK} />
        <circle cx={22.8} cy={33.2} r={0.65} fill="#fff" />
        <circle cx={40} cy={33.2} r={0.65} fill="#fff" />
        <ellipse cx={32} cy={45.6} rx={2.7} ry={2} fill={INK} />
        <path d="M30 49.4 Q32 50.8 34 49.4" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      </Detail>
      <Gloss x={18.6} y={27.6} rx={2.8} ry={1.5} rot={-40} />
      <Gloss x={31.6} y={44.8} rx={0.8} ry={0.5} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- deer */

const DEER = { fill: '#d79a62', shade: '#b97a44' } as const;
const DEER_HEAD = 'M32 55 C24.6 55 19.8 49.2 19.8 41.8 C19.8 31 25.2 24 32 24 C38.8 24 44.2 31 44.2 41.8 C44.2 49.2 39.4 55 32 55 Z';

/** 🦌 A deer stepping out of the pines, quiet as a breath. */
export function DeerSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube
        d="M26.6 25.4 C25 19.8 22.6 15.6 19.4 12.4 M23.4 18.4 C20.6 18.8 17.6 18 15.4 15.8 M37.4 25.4 C39 19.8 41.4 15.6 44.6 12.4 M40.6 18.4 C43.4 18.8 46.4 18 48.6 15.8"
        w={4}
        fill="#c99a63"
      />
      <Blob d={leaf(21.6, 32, -170, 12.4, 4.2)} {...DEER} off={[-0.8, -1]} sw={2.2}>
        <path d={leaf(20.6, 32.2, -170, 9, 2)} fill="#ffcfbf" />
      </Blob>
      <Blob d={leaf(42.4, 32, -10, 12.4, 4.2)} {...DEER} off={[-0.8, -1]} sw={2.2}>
        <path d={leaf(43.4, 32.2, -10, 9, 2)} fill="#ffcfbf" />
      </Blob>
      <Blob d={DEER_HEAD} {...DEER}>
        <ellipse cx={32} cy={48.4} rx={8} ry={6.2} fill="#fff1dc" />
        <g fill="#fff1dc">
          <circle cx={28.2} cy={29.4} r={1.1} />
          <circle cx={35.8} cy={29.4} r={1.1} />
          <circle cx={32} cy={27.4} r={1} />
        </g>
      </Blob>
      <Detail>
        <ellipse cx={23.6} cy={43.2} rx={1.8} ry={1.05} fill="#ffb2a8" />
        <ellipse cx={40.4} cy={43.2} rx={1.8} ry={1.05} fill="#ffb2a8" />
        <circle cx={26.6} cy={38.4} r={1.75} fill={INK} />
        <circle cx={37.4} cy={38.4} r={1.75} fill={INK} />
        <circle cx={26.05} cy={37.85} r={0.6} fill="#fff" />
        <circle cx={36.85} cy={37.85} r={0.6} fill="#fff" />
        <ellipse cx={32} cy={46} rx={2.7} ry={2} fill={INK} />
        <path d="M30.2 49.8 Q32 51 33.8 49.8" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      </Detail>
      <Gloss x={25} y={30.4} rx={2.4} ry={1.3} rot={-40} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ whale */

const WHALE_BODY =
  'M6.4 39 C6.4 28 16.4 22 28.4 22 C38.8 22 45.6 27.4 48.4 34.6 C49.4 37 50.6 38.6 52.4 38.6 C50.8 47.6 41.6 53.4 28.4 53.4 C15.6 53.4 6.4 48.4 6.4 39 Z';
const WHALE = { fill: '#8fc6ec', shade: '#5aa6dc' } as const;
const SPRAY = '#bfe6fb';

/** 🐋 A whale singing a very, very low lullaby. */
export function WhaleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M22.6 21.4 C22.6 16.8 20.4 13.8 16.8 12.8 M22.6 21.4 C22.6 16.8 24.8 13.8 28.4 12.8" w={3.6} fill={SPRAY} />
      <Blob d={circle(15.6, 12.2, 2.4)} fill={SPRAY} sw={1.6} />
      <Blob d={circle(29.6, 12.2, 2.4)} fill={SPRAY} sw={1.6} />
      <Blob d={circle(22.6, 9.6, 2.6)} fill={SPRAY} sw={1.6} />
      <Blob d={leaf(49.6, 37.4, -80, 14, 4.2)} {...WHALE} off={[-0.8, -1]} sw={2.4} />
      <Blob d={leaf(49.6, 37.4, -32, 12, 4)} {...WHALE} off={[-0.8, -1]} sw={2.4} />
      <Blob d={WHALE_BODY} {...WHALE}>
        <path d="M7.6 42.6 C14 49.4 24 52 32 51.8 C40 51.6 46 49 50.4 45.4 V60 H7.6 Z" fill="#e4f4fc" />
        <g fill="none" stroke="#b6dcf3" strokeWidth={1.3} strokeLinecap="round">
          <path d="M16.6 48.6 Q28 51.6 39.6 49" />
        </g>
      </Blob>
      <CritterFace x={17.6} y={36.8} gap={7.2} />
      <Gloss x={20} y={27} rx={3.6} ry={1.8} rot={-25} />
      <Gloss x={50.4} y={27.4} rx={0.8} ry={2.2} rot={8} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- fish */

const FISH = 'M8.6 34 C8.6 25.6 17 20.4 27.4 20.4 C37 20.4 43.6 26 45.4 34 C43.6 42 37 47.6 27.4 47.6 C17 47.6 8.6 42.4 8.6 34 Z';
const FISH_TAIL =
  'M43.6 34 C47 28.6 51.6 24.8 56.6 23.8 C58.6 23.4 59.6 25 59 26.8 C57.8 29.6 57 31.8 57 34 C57 36.2 57.8 38.4 59 41.2 C59.6 43 58.6 44.6 56.6 44.2 C51.6 43.2 47 39.4 43.6 34 Z';
const FIN = { fill: '#ff9f45', shade: '#e8822a' } as const;

/** 🐠 A little striped fish that swam through the sea sprout's leaves. */
export function FishSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(6.4, 22.6, 2.6)} fill="#dcf6f9" shade="#bfe3f0" off={[-0.4, -0.5]} sw={1.6} />
      <Blob d={circle(10.6, 15.6, 1.8)} fill="#dcf6f9" sw={1.5} />
      <Blob d="M20 22.4 C22.6 15.6 31.4 14.8 35.6 21.6 Z" {...FIN} off={[-0.6, -0.8]} sw={2.3} />
      <Blob d={FISH_TAIL} {...FIN} off={[-0.8, -1.1]} />
      <Blob d={FISH} fill="#ffb347" shade="#f3962c">
        <g fill="none" stroke="#fff8ec" strokeWidth={3.8} strokeLinecap="round">
          <path d="M21.6 20.4 C18.6 28 18.6 40 21.6 47.6" />
          <path d="M34.8 21.6 C32.4 28.6 32.4 39.4 34.8 46.4" />
        </g>
      </Blob>
      <Detail>
        <circle cx={15.4} cy={31} r={1.9} fill={INK} />
        <circle cx={14.8} cy={30.4} r={0.65} fill="#fff" />
        <ellipse cx={16.6} cy={36.8} rx={1.7} ry={1} fill="#ffb2a8" />
        <path d="M10.4 35.8 Q12 37.2 13.6 35.8" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      </Detail>
      <Gloss x={16.6} y={25.6} rx={2.8} ry={1.4} rot={-25} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- glowworm */

const GLOW = puffs(
  Array.from({ length: 8 }, (_, i) => {
    const a = ((-90 + i * 45) * Math.PI) / 180;
    return [14.6 + Math.cos(a) * 6.2, 45.4 + Math.sin(a) * 6.2, 4.2] as const;
  }),
);
const BODY = { fill: '#a8e07a', shade: '#86c95a' } as const;

/** 🐛 A glowworm, its tail lit up like a tiny lantern (they spelled out a map). */
export function CaterpillarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={GLOW} fill="#fff8c4" ink="#e6c94a" sw={1.6} />
      <Line d="M46.4 26.4 C45.6 22.6 44 20 41.6 18.4" w={1.8} />
      <Line d="M52.6 26 C53.4 22.4 55 20.2 57 18.8" w={1.8} />
      <Blob d={circle(41, 18, 2.2)} fill="#fff27a" sw={1.5} />
      <Blob d={circle(57.4, 18.4, 2.1)} fill="#fff27a" sw={1.5} />
      {[
        [23, 49],
        [31.8, 47.6],
        [40.6, 48.4],
      ].map(([x, y]) => (
        <Blob key={x} d={ellipse(x!, y!, 2.2, 1.8)} fill="#5f9e3e" sw={1.6} />
      ))}
      <Blob d={circle(14.6, 45.4, 6.2)} fill="#fff27a" shade="#e2e85a" off={[-1, -1.2]} />
      <Blob d={circle(23, 42, 6.8)} {...BODY} off={[-1, -1.3]} />
      <Blob d={circle(31.8, 40.4, 7)} {...BODY} off={[-1, -1.3]} />
      <Blob d={circle(40.6, 41.2, 7)} {...BODY} off={[-1, -1.3]} />
      <Blob d={circle(49.4, 34.6, 9.2)} fill="#b9ea8c" shade="#94d468" off={[-1.4, -1.8]} />
      <CritterFace x={49.4} y={35.4} gap={6.4} />
      <Gloss x={44.4} y={29.4} rx={2.2} ry={1.2} rot={-35} />
      <Gloss x={12.2} y={41.8} rx={1.5} ry={0.9} rot={-35} o={0.9} />
    </Sticker>
  );
}

/** Keyed by StorySticker (story.tsx). */
export const STORY_CRITTERS = {
  butterfly: ButterflySticker,
  sheep: SheepSticker,
  squirrel: SquirrelSticker,
  fox: FoxSticker,
  deer: DeerSticker,
  whale: WhaleSticker,
  fish: FishSticker,
  caterpillar: CaterpillarSticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
