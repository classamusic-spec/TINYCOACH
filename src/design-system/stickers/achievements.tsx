/**
 * Achievement stickers — one per Garden achievement (growth, forms, postcards, care, levels), in the
 * companion's own palettes (docs/design/ART_BIBLE.md, StagePortrait.tsx). Always full colour: a locked
 * achievement is greyed by its tile, never by the art. Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, INK, Sticker, Tube, bloom, circle, ellipse, leaf, midrib, puffs, rrect, sparkle, useSvgId, type StickerProps } from './core';

/* ------------------------------------------------------- hello, world (egg) */

const EGG = 'M32 18 C42.5 18 49.5 31 49.5 41 C49.5 50.5 41.5 56.5 32 56.5 C22.5 56.5 14.5 50.5 14.5 41 C14.5 31 21.5 18 32 18 Z';
const CRACK = 'M12 33.5 L17 30.8 L20.2 35.6 L25.6 30.2 L28.6 34.2 L33.8 31 L36.6 36 L42 30.4 L45.6 34 L52 31.4';

export function EggSproutSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 21 C32 17.5 32 15 32 12.5" w={4.4} fill="#8cc65a" />
      <Blob d={leaf(31, 13.5, -150, 12, 3.4)} fill="#b4e07c" shade="#8cc65a" off={[-1, -1.2]} sw={2.2} />
      <Blob d={leaf(33, 13.5, -30, 12, 3.4)} fill="#b4e07c" shade="#8cc65a" off={[-1, -1.2]} sw={2.2} />
      <Blob d={EGG} fill="#f3fbdf" shade="#d3ecb0">
        <g fill="#9ccf72" opacity={0.75}>
          <circle cx={21.5} cy={28} r={1.9} />
          <circle cx={41.5} cy={27} r={1.5} />
          <circle cx={45.5} cy={42} r={1.5} />
          <circle cx={18} cy={42} r={1.3} />
          <circle cx={30} cy={53} r={1.5} />
          <circle cx={39} cy={52.5} r={1.2} />
        </g>
        <path d={CRACK} fill="none" stroke="#ffe27a" strokeWidth={3.8} strokeLinejoin="round" strokeLinecap="round" opacity={0.7} />
        <path d={CRACK} fill="none" stroke="#d08a16" strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" />
      </Blob>
      <Detail>
        <g fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round">
          <path d="M24 44 Q26.5 46.6 29 44" />
          <path d="M35 44 Q37.5 46.6 40 44" />
          <path d="M30.6 48.6 Q32 49.9 33.4 48.6" strokeWidth={1.5} />
        </g>
        <ellipse cx={21.4} cy={47.6} rx={2.6} ry={1.5} fill="#f4a0a0" />
        <ellipse cx={42.6} cy={47.6} rx={2.6} ry={1.5} fill="#f4a0a0" />
      </Detail>
      <Gloss x={23} y={25.5} rx={3.8} ry={2.2} rot={-42} />
      <Gloss x={26.5} y={9.6} rx={1.6} ry={0.9} rot={-30} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------ first tiny step (sprout) */

const MOUND = 'M7.5 50.5 C9.5 42 19.5 38 32 38 C44.5 38 54.5 42 56.5 50.5 C57 54 54.5 56 51 56 H13 C9.5 56 7 54 7.5 50.5 Z';

export function SproutSoilSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 42 C32 36.5 31.6 32 32 27.5" w={4.6} fill="#8cc65a" />
      <Blob d={leaf(31, 28.5, -152, 21, 6)} fill="#a0cc68" shade="#77a656" off={[-1.2, -1.8]} />
      <Blob d={leaf(33, 28.5, -28, 21, 6)} fill="#a0cc68" shade="#77a656" off={[-1.2, -1.8]} />
      <Blob d={MOUND} fill="#a8754a" shade="#8a5a32" off={[-2, -2.4]}>
        <g fill="#c4925e">
          <ellipse cx={19.5} cy={46.5} rx={2.2} ry={1.3} />
          <ellipse cx={41.5} cy={44.8} rx={1.8} ry={1.1} />
          <ellipse cx={31} cy={50.8} rx={2} ry={1.2} />
        </g>
        <g fill="#7a4a26">
          <circle cx={25.5} cy={43.2} r={1} />
          <circle cx={46.5} cy={50} r={1.1} />
          <circle cx={14.5} cy={51.5} r={0.9} />
        </g>
      </Blob>
      <Gloss x={18.6} y={22.6} rx={3} ry={1.5} rot={-28} />
      <Gloss x={39.4} y={22.2} rx={2.4} ry={1.2} rot={-32} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------- ten tiny steps (leafy sprig) */

const SPRIG_LEAVES: readonly (readonly [number, number, number, number, number])[] = [
  [27.5, 46, -165, 16, 4.5],
  [30.6, 38.5, -18, 17, 4.6],
  [34, 31, -158, 16, 4.4],
  [38.2, 24.5, -22, 15.5, 4.3],
  [43.5, 18, -62, 13.5, 3.9],
];

export function LeafySprigSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M25 56 C26.5 47 30 38 34 31 C37 25.5 40 21.5 43.5 18" w={4.6} fill="#6aa84a" />
      {SPRIG_LEAVES.map(([x, y, a, len, w]) => (
        <Blob key={`${x}-${y}`} d={leaf(x, y, a, len, w)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1.4]} sw={2.2}>
          <path d={midrib(x, y, a, len, 0.6)} fill="none" stroke="#5f9e3e" strokeWidth={1.3} strokeLinecap="round" />
        </Blob>
      ))}
      <Gloss x={18.4} y={41.8} rx={2.2} ry={1.2} rot={-15} o={0.75} />
      <Gloss x={24.6} y={26.4} rx={2.2} ry={1.2} rot={-20} o={0.75} />
      <Gloss x={45.2} y={11.4} rx={1.2} ry={2.2} rot={28} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------- fifty tiny steps (round tree) */

const CANOPY = puffs([
  [17.5, 30, 8],
  [19.5, 19.5, 8],
  [29, 14.5, 8.5],
  [40, 15, 8.5],
  [47, 23.5, 8.5],
  [45.5, 33, 8],
  [36.5, 38.5, 8],
  [26, 38, 8],
]);
const TRUNK = 'M27 55 C29.5 51 29.5 46 29 40 H35.5 C35 46 35 51 37.5 55 Z';
const TUFT = 'M19.5 56 C21.5 52.4 26.5 51.4 32 51.4 C37.5 51.4 42.5 52.4 44.5 56 Z';
const FRUIT: readonly (readonly [number, number])[] = [
  [23.5, 27.5],
  [41, 22.5],
  [36, 35],
];

export function RoundTreeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TRUNK} fill="#a8754a" shade="#8a5a32" off={[-1.6, -0.6]} />
      <Blob d={TUFT} fill="#8cc65a" shade="#6aa84a" off={[-1.2, -1.2]} sw={2.2} />
      <Blob d={CANOPY} fill="#7bc043" shade="#5a9a35">
        <g fill="none" stroke="#a6dc6e" strokeWidth={1.6} strokeLinecap="round">
          <path d="M28 22.5 Q31 20.2 34.5 21" />
          <path d="M18.5 35.5 Q20.5 33 23.5 33.2" />
        </g>
        {FRUIT.map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r={2.7} fill="#f2615a" stroke={INK} strokeWidth={1.3} />
            <circle cx={x - 0.8} cy={y - 0.8} r={0.8} fill="#fff" opacity={0.9} />
          </g>
        ))}
      </Blob>
      <Gloss x={21.5} y={18} rx={3.4} ry={2} rot={-40} />
    </Sticker>
  );
}

/* ----------------------------------------------- reached Budling (its crown) */

export function BudlingBudSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(30.5, 50, -148, 25, 7)} fill="#4aa63e" shade="#2d8a2d" off={[-1.2, -1.8]}>
        <path d={midrib(30.5, 50, -148, 25, 1.2)} fill="none" stroke="#1d6a25" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(33.5, 50, -32, 25, 7)} fill="#4aa63e" shade="#2d8a2d" off={[-1.2, -1.8]}>
        <path d={midrib(33.5, 50, -32, 25, -1.2)} fill="none" stroke="#1d6a25" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Tube d="M32 52 L32 28" w={5.2} fill="#dcf3c6" />
      <Blob d={bloom(32, 20, 13)} fill="#fbf6d4" shade="#eadfb0" off={[-1.4, -1.8]} />
      <Blob d={circle(32, 20, 4.4)} fill="#f4d977" shade="#e2b84a" off={[-0.8, -1]} sw={1.9} />
      <Gloss x={15.6} y={38.6} rx={2.6} ry={1.4} rot={-30} o={0.6} />
      <Gloss x={24.4} y={13.4} rx={2.2} ry={1.3} rot={-40} />
    </Sticker>
  );
}

/* ---------------------------------------- reached Blossom (daisy and ears) */

export function BlossomDaisySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(27, 37.5, -145, 26, 6.4)} fill="#fbc624" shade="#e8a817" off={[-1.2, -1.6]}>
        <path d={midrib(27, 37.5, -145, 26, 1.3)} fill="none" stroke="#cf8f09" strokeWidth={1.5} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(37, 37.5, -35, 26, 6.4)} fill="#fbc624" shade="#e8a817" off={[-1.2, -1.6]}>
        <path d={midrib(37, 37.5, -35, 26, -1.3)} fill="none" stroke="#cf8f09" strokeWidth={1.5} strokeLinecap="round" />
      </Blob>
      <Blob d={bloom(24.5, 18.2, 8.4, 5, -100)} fill="#f38d9a" shade="#d8607a" off={[-1, -1.2]} sw={2.2} />
      <Blob d={bloom(39.5, 18.2, 8.4, 5, -80)} fill="#a47bca" shade="#7a52a8" off={[-1, -1.2]} sw={2.2} />
      <Detail>
        <circle cx={24.5} cy={18.2} r={2.5} fill="#ffd63c" />
        <circle cx={39.5} cy={18.2} r={2.5} fill="#ffd63c" />
      </Detail>
      <Blob d={bloom(32, 40, 14.5, 8, -90, 0.33, 0.66)} fill="#fff6dc" shade="#efdcae" off={[-1.6, -2]} />
      <Blob d={circle(32, 40, 5.4)} fill="#ffd63c" shade="#f5b829" off={[-1, -1.2]} sw={2.2} />
      <Gloss x={29.7} y={37.8} rx={1.8} ry={1.1} rot={-30} o={0.8} />
      <Gloss x={12.6} y={25.4} rx={2.6} ry={1.3} rot={-35} o={0.75} />
      <Gloss x={21.5} y={14.5} rx={1.8} ry={1.1} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------- reached Starbloom (crystal trio) */

const GOLD = '#c69713';
const NIGHT_INK = '#134939';

/** One of Starbloom's crown crystals with its double ink (gold outside, dark inside). Base at (x, y), 0° = up. */
function StarCrystal({ x, y, angle, h, r, main, light, dark, inner }: { x: number; y: number; angle: number; h: number; r: number; main: string; light: string; dark: string; inner: string }) {
  const s = -h * 0.7;
  const d = `M${-r} 1 L${-r} ${s} L0 ${-h} L${r} ${s} L${r} 1 Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <Blob d={d} fill={GOLD} sw={4.6} ink={GOLD} />
      <Blob d={d} fill={main} sw={1.8} ink={inner}>
        <path d={`M${-r} 1 V${s} H${-r * 0.36} V1 Z`} fill={light} opacity={0.85} />
        <path d={`M${r * 0.36} 1 V${s} H${r} V1 Z`} fill={dark} opacity={0.8} />
        <path d={`M${-r} ${s} L0 ${-h} L${-r * 0.36} ${s} Z`} fill="#fff" opacity={0.55} />
        <path d={`M${r} ${s} L0 ${-h} L${r * 0.36} ${s} Z`} fill={dark} opacity={0.55} />
      </Blob>
    </g>
  );
}

function StarLeaf({ x, y, angle, bow }: { x: number; y: number; angle: number; bow: number }) {
  const d = leaf(x, y, angle, 21, 5.4);
  return (
    <>
      <Blob d={d} fill={GOLD} sw={4.4} ink={GOLD} />
      <Blob d={d} fill="#52a442" shade="#3f8a33" off={[-1, -1.4]} sw={1.8} ink={NIGHT_INK}>
        <path d={midrib(x, y, angle, 21, bow)} fill="none" stroke="#16493a" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
    </>
  );
}

export function StarbloomCrystalsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <StarCrystal x={27} y={46} angle={-32} h={29} r={6.8} main="#d152d3" light="#f6a6ee" dark="#9b3aa0" inner="#5a2378" />
      <StarCrystal x={37} y={46} angle={32} h={29} r={6.8} main="#37d4e0" light="#b4f4f3" dark="#1e9bc0" inner="#1a5a8a" />
      <StarCrystal x={32} y={45} angle={0} h={38} r={8.6} main="#3986de" light="#8ccaf8" dark="#1e4fb0" inner="#163a7c" />
      <Detail>
        <path d={sparkle(29.4, 30.5, 2.8)} fill="#fff" />
        <circle cx={35.2} cy={22.5} r={0.9} fill="#fff" />
        <circle cx={14.8} cy={30.5} r={0.8} fill="#fff" opacity={0.9} />
        <circle cx={48.6} cy={28.5} r={0.8} fill="#fff" opacity={0.9} />
      </Detail>
      <StarLeaf x={36} y={50} angle={-160} bow={1} />
      <StarLeaf x={28} y={50} angle={-20} bow={-1} />
    </Sticker>
  );
}

/* --------------------------------------------- reached Prism (crystal gem) */

const PRISM_INK = '#4f5f9e';
const GEM = 'M10.5 23 L21.5 11.5 H42.5 L53.5 23 L32 54.5 Z';

export function PrismGemSticker(p: StickerProps) {
  const rb = useSvgId('rb');
  return (
    <Sticker {...p}>
      <Detail>
        <defs>
          <linearGradient id={rb} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0.1" stopColor="#ff9aa8" />
            <stop offset="0.5" stopColor="#fff08a" />
            <stop offset="0.9" stopColor="#9fd2ff" />
          </linearGradient>
        </defs>
      </Detail>
      <Blob d={GEM} fill="#eef3fe" ink={PRISM_INK}>
        <path d="M10.5 23 L21.5 11.5 L26.5 23 Z M26.5 23 L32 11.5 L37.5 23 Z" fill="#ffffff" />
        <path d="M32 11.5 H42.5 L37.5 23 Z" fill="#e3eafb" />
        <path d="M42.5 11.5 L53.5 23 H37.5 Z" fill="#c9d5f5" />
        <path d="M26.5 23 H37.5 L32 54.5 Z" fill="#ffffff" />
        <path d="M37.5 23 H53.5 L32 54.5 Z" fill="#b9c8f2" />
        <g fill="none" strokeLinecap="round" strokeWidth={1.8}>
          <path d="M17.8 28.5 L26.6 43.5" stroke="#ff9aa8" />
          <path d="M19.4 27.6 L28.2 42.6" stroke="#fff08a" />
          <path d="M21 26.7 L29.8 41.7" stroke="#9fd2ff" />
        </g>
        <g fill="none" stroke="#8199e0" strokeWidth={1.4} strokeLinejoin="round" strokeLinecap="round">
          <path d="M10.5 23 H53.5" />
          <path d="M21.5 11.5 L26.5 23 L32 11.5 L37.5 23 L42.5 11.5" />
          <path d="M26.5 23 L32 54.5 L37.5 23" />
        </g>
      </Blob>
      <Blob d={sparkle(48.5, 10.5, 5.6)} fill={`url(#${rb})`} sw={1.8} ink={PRISM_INK} />
      <Gloss x={19.5} y={18.5} rx={1.4} ry={3} rot={40} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------- pen pal (heart envelope) */

/** A plump heart centred at (cx, cy); `s` = 1 is 18 units wide. */
function heart(cx: number, cy: number, s = 1): string {
  const P = (x: number, y: number) => `${(cx + x * s).toFixed(2)} ${(cy + y * s).toFixed(2)}`;
  return `M${P(0, 8.2)}C${P(-4.4, 5.2)} ${P(-9, 1.6)} ${P(-9, -3)}C${P(-9, -6)} ${P(-6.8, -8.2)} ${P(-4, -8.2)}C${P(-2.2, -8.2)} ${P(-0.8, -7.2)} ${P(0, -5.6)}C${P(0.8, -7.2)} ${P(2.2, -8.2)} ${P(4, -8.2)}C${P(6.8, -8.2)} ${P(9, -6)} ${P(9, -3)}C${P(9, 1.6)} ${P(4.4, 5.2)} ${P(0, 8.2)}Z`;
}

export function EnvelopeHeartSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-6 32 36)">
        <Blob d={rrect(8, 19.5, 48, 33.5, 5.5)} fill="#fff6e4" shade="#efe0c4" off={[-2, -2.4]}>
          <path d="M8 54 L27.5 37 M56 54 L36.5 37" fill="none" stroke="#e2cfa8" strokeWidth={1.7} strokeLinecap="round" />
          <path d="M6 19 L32 40 L58 19 Z" fill="#f6ead2" />
          <path d="M8.6 21 L32 40 L55.4 21" fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        </Blob>
        <Blob d={heart(32, 40.5, 1.02)} fill="#f37c8e" shade="#de5670" off={[-1.2, -1.4]} sw={2.3}>
          <path d={heart(32, 40.8, 0.6)} fill="none" stroke="#ffb3c0" strokeWidth={1.3} />
        </Blob>
        <Gloss x={27.4} y={35.6} rx={1.9} ry={1.1} rot={-35} />
        <Gloss x={14.5} y={28} rx={1.2} ry={2.8} rot={20} o={0.7} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------ gentle caretaker (watering can) */

const CAN = 'M12.5 32 C12.5 29.5 14.5 28 17 28 H32 C34.5 28 36.5 29.5 36.5 32 L38.5 49 C39 52.5 36.5 55 33 55 H16 C12.5 55 10 52.5 10.5 49 Z';

/** A teardrop with its point up, centred near (x, y). */
const drop = (x: number, y: number, s: number) =>
  `M${x} ${y - s}C${x + s * 0.55} ${y - s * 0.25} ${x + s * 0.7} ${y + s * 0.2} ${x + s * 0.7} ${y + s * 0.45}A${s * 0.7} ${s * 0.7} 0 0 1 ${x - s * 0.7} ${y + s * 0.45}C${x - s * 0.7} ${y + s * 0.2} ${x - s * 0.55} ${y - s * 0.25} ${x} ${y - s}Z`;

export function WateringCanSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M14.5 31 C11 18.5 27 14.5 31 28.5" w={5} fill="#6cc3ee" />
      <Tube d="M36 46 L49.5 27.5" w={6.2} fill="#8fd3f4" />
      <g transform="rotate(36 50.8 25.7)">
        <Blob d={ellipse(50.8, 25.7, 5.6, 3.2)} fill="#6cc3ee" shade="#3f9fd6" off={[-0.8, -1]} sw={2.2}>
          <g fill="#2f86c0">
            <circle cx={48.4} cy={25.7} r={0.8} />
            <circle cx={50.8} cy={25.7} r={0.8} />
            <circle cx={53.2} cy={25.7} r={0.8} />
          </g>
        </Blob>
      </g>
      <Blob d={CAN} fill="#8fd3f4" shade="#4fb3e8">
        <rect x={0} y={32.6} width={64} height={3.4} fill="#c4ebfb" />
        <path d={heart(24.4, 45, 0.5)} fill="#ff8fb0" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Blob>
      {[
        [55.5, 34.5, 3.2],
        [50.4, 40.5, 2.8],
        [56.6, 44, 2.5],
      ].map(([x, y, s]) => (
        <Blob key={`${x}-${y}`} d={drop(x!, y!, s!)} fill="#4fb3e8" sw={1.6}>
          <circle cx={x! - s! * 0.22} cy={y! + s! * 0.2} r={s! * 0.22} fill="#fff" opacity={0.85} />
        </Blob>
      ))}
      <Gloss x={16} y={38} rx={1.4} ry={3.6} rot={8} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------- level 5 (prize rosette) */

const TAIL_L = 'M23 37.5 L31.5 40.5 L25.8 57 L22 53.4 L16.2 55.4 Z';
const TAIL_R = 'M41 37.5 L32.5 40.5 L38.2 57 L42 53.4 L47.8 55.4 Z';
const FIVE = 'M37 19.6 H28.4 L27.6 26.4 C29.1 25.3 30.8 24.9 32.4 24.9 C35.6 24.9 37.8 27.3 37.8 30.4 C37.8 33.6 35.3 35.8 32 35.8 C29.9 35.8 28.1 34.9 26.9 33.4';

export function RosetteFiveSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TAIL_L} fill="#ff8fb0" shade="#e85d88" off={[-1.6, -1.6]} />
      <Blob d={TAIL_R} fill="#ff8fb0" shade="#e85d88" off={[1.6, -1.6]} />
      <Blob d={bloom(32, 27, 20.5, 12, -90, 0.24, 0.79)} fill="#ffd23f" shade="#f5b829" off={[-1.8, -2.2]} />
      <Blob d={circle(32, 27, 12.6)} fill="#fff6d2" shade="#ffe27a" off={[-1.4, -1.8]} sw={2.2}>
        <path d={FIVE} fill="none" stroke={INK} strokeWidth={4.2} strokeLinecap="round" strokeLinejoin="round" />
      </Blob>
      <Gloss x={18.6} y={15.6} rx={3} ry={1.7} rot={-40} />
      <Gloss x={25.4} y={20.4} rx={1.5} ry={0.9} rot={-35} o={0.8} />
    </Sticker>
  );
}

/** Keyed by the Garden achievement's `sticker` field. */
export const ACHIEVEMENT_STICKERS = {
  'egg-sprout': EggSproutSticker,
  'sprout-soil': SproutSoilSticker,
  'leafy-sprig': LeafySprigSticker,
  'round-tree': RoundTreeSticker,
  'budling-bud': BudlingBudSticker,
  'blossom-daisy': BlossomDaisySticker,
  'starbloom-crystals': StarbloomCrystalsSticker,
  'prism-gem': PrismGemSticker,
  'envelope-heart': EnvelopeHeartSticker,
  'watering-can': WateringCanSticker,
  'rosette-5': RosetteFiveSticker,
} as const;

export type AchievementSticker = keyof typeof ACHIEVEMENT_STICKERS;
