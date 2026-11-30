/**
 * Habit icons, part 2: home (laundry basket, broom, sponge, plate, potted plant, bin, t-shirt, socks, cart, key,
 * box, window). Asset names: ui__habit__{name}.
 */
import { Blob, Detail, Gloss, INK, Sticker, Tube, circle, leaf, midrib, poly, puffs, rrect, type StickerProps } from './core';
import { BuddyFace, Twinkle, heart } from './habitsKit';

/* -------------------------------------------------------- laundry basket */

const BASKET = 'M10.5 32 H53.5 L49.5 52.5 C49.1 54.6 47.4 56 45.3 56 H18.7 C16.6 56 14.9 54.6 14.5 52.5 Z';
const WEAVE_ROWS = [36.5, 42.5, 48.5] as const;

export function BasketSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={puffs([[14.5, 31, 5.5], [18.5, 23.5, 6.5], [27.5, 21, 6], [30, 30, 6]])} fill="#ff9fbb" shade="#f06a92" off={[-1, -1.2]} sw={2.4} />
      <Blob d={puffs([[33, 27, 6], [39.5, 19.5, 7], [48.5, 22, 6.5], [50.5, 30, 5.5], [41, 31, 6]])} fill="#8fc6ec" shade="#5aa6dc" off={[-1, -1.2]} sw={2.4}>
        <path d="M36 24 Q41 21 46 23.5" fill="none" stroke="#c4e4fa" strokeWidth={1.8} strokeLinecap="round" />
      </Blob>
      <Blob d={BASKET} fill="#eab673" shade="#cf9450">
        <g stroke="#c98a45" strokeWidth={1.4} strokeLinecap="round">
          {WEAVE_ROWS.map((y) => (
            <path key={y} d={`M8 ${y + 6} H56`} />
          ))}
          {WEAVE_ROWS.map((y, row) =>
            [0, 1, 2, 3, 4, 5].map((i) => {
              const x = 14 + i * 8 + (row % 2 ? 4 : 0);
              return <path key={`${y}-${i}`} d={`M${x} ${y + 0.6} V${y + 5.4}`} />;
            }),
          )}
        </g>
      </Blob>
      <Blob d={rrect(7, 28, 50, 8, 4)} fill="#f4cd92" shade="#dca765" off={[-1, -1.2]} sw={2.4}>
        <rect x={11.5} y={30.6} width={7} height={2.8} rx={1.4} fill="#a8754a" />
        <rect x={45.5} y={30.6} width={7} height={2.8} rx={1.4} fill="#a8754a" />
      </Blob>
      <Gloss x={18.4} y={41} rx={1.3} ry={3.4} rot={14} o={0.7} />
      <Gloss x={17.5} y={25.4} rx={2.2} ry={1.3} rot={-35} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ broom */

const BRISTLES =
  'M24.5 35 H39.5 C41.5 41 43.5 46.5 45 50.5 C45.6 52.4 44.4 54 42.5 53.6 C40.6 53.2 39.5 52 37.8 53.4 C36 54.8 34.3 53.4 32.5 54.4 C30.7 55.4 29 53.6 27.2 54.4 C25.4 55.2 23.8 53.6 22 54 C20 54.4 18.6 52.6 19.2 50.6 C20.6 46.5 22.6 41 24.5 35 Z';

export function BroomSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={puffs([[11, 50.5, 3.2], [15, 47, 3.6], [19.5, 50.5, 3], [15.5, 53.5, 3]])} fill="#f2f6fa" shade="#d4dee8" off={[-0.6, -0.8]} sw={1.8} />
      <g transform="translate(1 -2) rotate(30 32 32)">
        <Tube d="M32 8 V32" w={5.6} fill="#c4925e" />
        <Blob d={BRISTLES} fill="#ffd36a" shade="#f0b52a" off={[-1.4, -1.8]}>
          <path d="M28.6 38 L26.4 52 M32 38 V53 M35.4 38 L37.6 52" fill="none" stroke="#e3a321" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
        <Blob d={rrect(23.5, 30, 17, 7, 3)} fill="#f37c8e" shade="#e2596e" off={[-0.8, -1]} sw={2.4} />
        <Gloss x={30.6} y={16} rx={0.9} ry={4} rot={0} o={0.7} />
      </g>
      <Twinkle x={14} y={17} s={4.2} />
      <Twinkle x={22.5} y={9} s={2.6} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- sponge */

export function SpongeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(47.5, 13.5, 5.4)} fill="#dcf6f9" shade="#bfe0f0" off={[-0.8, -1]} sw={1.9}>
        <circle cx={45.8} cy={11.8} r={1.4} fill="#fff" />
      </Blob>
      <Blob d={circle(56, 23, 3.3)} fill="#dcf6f9" shade="#bfe0f0" off={[-0.5, -0.6]} sw={1.7} />
      <Blob d={circle(37.5, 9, 2.6)} fill="#dcf6f9" sw={1.6} />
      <g transform="rotate(-8 32 40)">
        <Blob d={rrect(8.5, 30, 47, 23, 7.5)} fill="#ffe27a" shade="#f5c23a">
          <g fill="#f5c23a">
            <circle cx={15} cy={46} r={1.6} />
            <circle cx={49} cy={45} r={1.9} />
            <circle cx={46} cy={50} r={1.1} />
            <circle cx={19.5} cy={49.5} r={1.1} />
          </g>
        </Blob>
        <Blob d={rrect(8.5, 23.5, 47, 11, 5.5)} fill="#7bc043" shade="#5a9a35" off={[-1, -1.4]} sw={2.4}>
          <path d="M14 28 L16 26 M21 28.5 L23 26.5 M28 28 L30 26 M35 28.5 L37 26.5 M42 28 L44 26 M49 28.5 L51 26.5" stroke="#a6dc6e" strokeWidth={1.3} strokeLinecap="round" />
        </Blob>
        <BuddyFace x={32} y={42} r={10.5} />
      </g>
    </Sticker>
  );
}

/* ---------------------------------------------------- plate, fork, knife */

const SILVER = { fill: '#e4eaf5', shade: '#b8c4d6' } as const;

export function PlateSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M9 25 V54.5" w={5.4} fill={SILVER.fill} />
      <Blob d={rrect(4.5, 9, 9, 18, 4)} {...SILVER} off={[-0.8, -1]} sw={2.2}>
        <path d="M7.6 8 V18.5 M10.4 8 V18.5" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Tube d="M54.8 30 V54.5" w={5.4} fill={SILVER.fill} />
      <Blob d="M51.5 9.5 C55.5 10.5 58 16.5 58 25.5 V31 H51.5 Z" {...SILVER} off={[-0.8, -1]} sw={2.2} />
      <Blob d={circle(32, 32.5, 16.5)} fill="#fffaf0" shade="#e6dccb" off={[-1.6, -2]}>
        <circle cx={32} cy={32.5} r={11} fill="none" stroke="#ece2cf" strokeWidth={1.8} />
        <path d={heart(32, 29.2, 3.6)} fill="#ffb3c7" />
      </Blob>
      <Gloss x={24.6} y={24.8} rx={3.4} ry={1.8} rot={-40} />
      <Gloss x={7.4} y={13.6} rx={0.8} ry={2.4} rot={0} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- potted plant */

const POT = 'M17.5 38 H46.5 L43.5 53 C43.1 55 41.4 56.5 39.4 56.5 H24.6 C22.6 56.5 20.9 55 20.5 53 Z';
const PLANT_LEAVES: readonly (readonly [number, number, number, number, number])[] = [
  [30.5, 35, -152, 20, 5.8],
  [33.5, 35, -28, 20, 5.8],
  [32, 35, -94, 23, 6.2],
];

export function PlantSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {PLANT_LEAVES.map(([x, y, a, len, w]) => (
        <Blob key={a} d={leaf(x, y, a, len, w)} fill="#7bc043" shade="#5a9a35" off={[-1, -1.4]} sw={2.3}>
          <path d={midrib(x, y, a, len, 0.6)} fill="none" stroke="#4f8a30" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
      ))}
      <Blob d={POT} fill="#f0936a" shade="#d4724c" off={[-1.6, -2]} />
      <Blob d={rrect(14, 32.5, 36, 8, 4)} fill="#f6ab85" shade="#e48a62" off={[-1, -1.2]} sw={2.4} />
      <BuddyFace x={32} y={45.5} r={9.5} />
      <Gloss x={21.5} y={35.4} rx={2.4} ry={1.1} rot={-8} o={0.8} />
      <Gloss x={18.4} y={24.6} rx={2.2} ry={1.2} rot={-30} o={0.75} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- bin */

const BIN = 'M15.5 22 H48.5 L45.5 53 C45.3 55 43.6 56.5 41.6 56.5 H22.4 C20.4 56.5 18.7 55 18.5 53 Z';

export function BinSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M26.5 16 C26.5 10.5 37.5 10.5 37.5 16" w={4.6} fill="#bfe8dc" />
      <Blob d={BIN} fill="#9fd8c8" shade="#6cbca8">
        <path d="M25 29 L26 50 M32 29 V50.5 M39 29 L38 50" fill="none" stroke="#6cbca8" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(11, 15, 42, 8.5, 4.25)} fill="#bfe8dc" shade="#8fd0bf" off={[-1, -1.2]} sw={2.4} />
      <Gloss x={20.6} y={31} rx={1.3} ry={4.4} rot={4} o={0.8} />
      <Gloss x={17.5} y={17.6} rx={2.4} ry={1} rot={-6} o={0.85} />
      <Twinkle x={53} y={33} s={4} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- t-shirt */

const TEE =
  'M23.5 11 C25.5 14.6 28.5 16.4 32 16.4 C35.5 16.4 38.5 14.6 40.5 11 L52 16 C53.2 16.5 54 17.4 54.5 18.6 L58 27 L48.5 31.5 L46.5 28.5 V52.5 C46.5 54.4 45 56 43 56 H21 C19 56 17.5 54.4 17.5 52.5 V28.5 L15.5 31.5 L6 27 L9.5 18.6 C10 17.4 10.8 16.5 12 16 Z';

export function ShirtSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TEE} fill="#ff9f8e" shade="#ef7d70">
        <path d="M23 12.4 C25.4 16.4 28.6 18.4 32 18.4 C35.4 18.4 38.6 16.4 41 12.4" fill="none" stroke="#ffc6ba" strokeWidth={2.6} strokeLinecap="round" />
        <path d="M9.4 24.2 L17.8 28 M54.6 24.2 L46.2 28" stroke="#e8705f" strokeWidth={1.6} strokeLinecap="round" />
        <path d={heart(32, 28.5, 5.4)} fill="#fff6dc" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      </Blob>
      <Gloss x={22.4} y={36} rx={1.4} ry={4.8} rot={6} o={0.75} />
      <Gloss x={12.6} y={20.6} rx={2} ry={1.1} rot={-28} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ socks */

const SOCK =
  'M17 9 H30 V30 C30 33 31.6 35.6 34.4 37 L41.5 40.6 C46 42.8 47.5 47.6 45.1 51.4 C42.7 55.2 38 56 34.1 54 L22.6 48 C18.8 46 17 42.4 17 38 Z';

function Sock({ dx, dy, fill, shade, patch, stripes }: { dx: number; dy: number; fill: string; shade: string; patch: string; stripes?: string }) {
  return (
    <g transform={`translate(${dx} ${dy})`}>
      <Blob d={SOCK} fill={fill} shade={shade} off={[-1.2, -1.6]}>
        {stripes && <path d="M10 22 H40 M10 28 H40" stroke={stripes} strokeWidth={2.6} />}
        <circle cx={44} cy={50} r={6.6} fill={patch} />
        <circle cx={31.5} cy={40.5} r={5} fill={patch} />
      </Blob>
      <Blob d={rrect(15.5, 8, 16, 7, 2.6)} fill="#fff6e4" shade="#efe0c4" off={[-0.6, -0.8]} sw={2.2}>
        <path d="M20 9 V14 M23.5 9 V14 M27 9 V14" stroke="#e6d4b0" strokeWidth={1.2} />
      </Blob>
    </g>
  );
}

export function SocksSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Sock dx={-10} dy={-2.5} fill="#8fc6ec" shade="#5aa6dc" patch="#6aaee0" />
      <Sock dx={6} dy={1} fill="#ffb3c7" shade="#f28fab" patch="#f490b0" stripes="#fff6dc" />
      <Gloss x={25.4} y={20} rx={1} ry={3.6} rot={0} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- cart */

const CART = 'M14.5 19 H54.6 C55.9 19 56.8 20.2 56.5 21.5 L52.6 37.6 C52.3 38.8 51.3 39.6 50.1 39.6 H20 Z';

export function CartSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={puffs([[24, 18.5, 5], [28.5, 11.5, 5.6], [35, 12.5, 5], [36, 19, 5]])} fill="#8cc65a" shade="#5f9e3e" off={[-0.8, -1]} sw={2.2} />
      <Blob d={circle(45, 14.5, 5.4)} fill="#ffb347" shade="#f3962c" off={[-0.8, -1]} sw={2.2}>
        <circle cx={46.6} cy={12.4} r={0.9} fill="#c96f1a" />
      </Blob>
      <Tube d="M5.5 11 H11 L21 44 H50" w={4.8} fill="#c9d4e6" edge={1.6} />
      <Blob d={CART} fill="#9fd8f5" shade="#6cbfe8" off={[-1.2, -1.6]}>
        <path d="M27 19 L29 39.6 M36.5 19 L37.5 39.6 M46 19 L45.6 39.6 M16.5 29.4 H55" fill="none" stroke="#d2eefc" strokeWidth={1.8} strokeLinecap="round" />
      </Blob>
      <Blob d={circle(24.5, 51, 4.6)} fill="#6f7f99" shade="#56647c" off={[-0.6, -0.8]} sw={2.2}>
        <circle cx={24.5} cy={51} r={1.5} fill="#c9d4e6" />
      </Blob>
      <Blob d={circle(46, 51, 4.6)} fill="#6f7f99" shade="#56647c" off={[-0.6, -0.8]} sw={2.2}>
        <circle cx={46} cy={51} r={1.5} fill="#c9d4e6" />
      </Blob>
      <Gloss x={22} y={23.6} rx={2.6} ry={1.2} rot={-8} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- key */

const SHAFT =
  'M27 29.5 H55 C56.4 29.5 57.5 30.6 57.5 32 V34 C57.5 35.4 56.4 36.5 55 36.5 H54 V43 C54 44 53.2 44.8 52.2 44.8 H49.3 C48.3 44.8 47.5 44 47.5 43 V36.5 H45.5 V41 C45.5 42 44.7 42.8 43.7 42.8 H41 C40 42.8 39.2 42 39.2 41 V36.5 H27 Z';

export function KeySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-40 32 33)">
        <Blob d={SHAFT} fill="#ffd23f" shade="#f5b829" off={[-1, -1.4]} />
        <Blob d={circle(18, 33, 12)} fill="#ffd23f" shade="#f5b829" off={[-1.6, -2]}>
          <path d={heart(18, 28.4, 4.8)} fill="#ff8fb0" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
        </Blob>
        <Gloss x={12.6} y={27.6} rx={2.6} ry={1.4} rot={-40} />
        <Gloss x={36} y={31.4} rx={4} ry={0.8} rot={0} o={0.75} />
      </g>
      <Twinkle x={13} y={14} s={4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- box */

const BOX_TOP = poly([[11, 22], [32, 12], [53, 22], [32, 32]]);
const BOX_RIGHT = poly([[32, 32], [53, 22], [53, 46], [32, 56]]);
const BOX = poly([[11, 22], [32, 12], [53, 22], [53, 46], [32, 56], [11, 46]]);

export function BoxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BOX} fill="#efc28a" sw={2.6}>
        <path d={BOX_RIGHT} fill="#d9a465" />
        <path d={BOX_TOP} fill="#f8d9a8" />
        <path d={poly([[18.5, 18.5], [24.5, 15.5], [45.5, 25.5], [39.5, 28.5]])} fill="#fff1dc" opacity={0.95} />
        <path d={poly([[39.5, 28.5], [45.5, 25.5], [45.5, 49.5], [39.5, 52.5]])} fill="#f6e3c2" />
        <path d={heart(21.5, 35, 3.4)} fill="#ff8fb0" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      </Blob>
      <Detail>
        <path d="M11 22 L32 32 L53 22 M32 32 V56" fill="none" stroke={INK} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" />
      </Detail>
      <Gloss x={18} y={28} rx={1} ry={3.4} rot={-25} o={0.7} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- window */

const PANES = [
  [16, 14],
  [33.5, 14],
  [16, 31.5],
  [33.5, 31.5],
] as const;
const CURTAIN_L = 'M8.5 8 H22 C21.4 17.5 19 26.5 14.5 33 C16 37 16.4 41.5 15 46 H10.5 C9.4 46 8.5 45.1 8.5 44 Z';
const CURTAIN_R = 'M55.5 8 H42 C42.6 17.5 45 26.5 49.5 33 C48 37 47.6 41.5 49 46 H53.5 C54.6 46 55.5 45.1 55.5 44 Z';

export function WindowSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(11, 9, 42, 41, 6)} fill="#fff6e4" shade="#efe0c4" off={[-1.2, -1.6]} />
      {PANES.map(([x, y]) => (
        <Blob key={`${x}-${y}`} d={rrect(x, y, 14.5, 14.5, 3)} fill="#cdeefc" shade="#9fd2f2" off={[-1, -1.2]} sw={1.9}>
          <path d={`M${x + 3} ${y + 9} L${x + 9} ${y + 3}`} stroke="#fff" strokeWidth={1.8} strokeLinecap="round" />
        </Blob>
      ))}
      <Detail>
        <circle cx={43} cy={21} r={3.2} fill="#ffd23f" stroke={INK} strokeWidth={1.2} />
      </Detail>
      <Blob d={CURTAIN_L} fill="#ff9fbb" shade="#f06a92" off={[-1, -1.2]} sw={2.4} />
      <Blob d={CURTAIN_R} fill="#ff9fbb" shade="#f06a92" off={[1, -1.2]} sw={2.4} />
      <Detail>
        <rect x={12} y={31.6} width={6} height={3} rx={1.5} fill="#ffd23f" stroke={INK} strokeWidth={1.2} />
        <rect x={46} y={31.6} width={6} height={3} rx={1.5} fill="#ffd23f" stroke={INK} strokeWidth={1.2} />
      </Detail>
      <Tube d="M6 8 H58" w={4.6} fill="#c4925e" />
      <Blob d={rrect(7, 48, 50, 7.5, 3.5)} fill="#f6d3a0" shade="#e2b878" off={[-1, -1.2]} sw={2.4} />
      <Gloss x={12.6} y={14} rx={1} ry={3.4} rot={10} o={0.7} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const HOME_ICONS = {
  '🧺': { label: 'Laundry basket', Art: BasketSticker },
  '🧹': { label: 'Broom', Art: BroomSticker },
  '🧽': { label: 'Sponge', Art: SpongeSticker },
  '🍽️': { label: 'Plate', Art: PlateSticker },
  '🪴': { label: 'Potted plant', Art: PlantSticker },
  '🗑️': { label: 'Bin', Art: BinSticker },
  '👕': { label: 'T-shirt', Art: ShirtSticker },
  '🧦': { label: 'Socks', Art: SocksSticker },
  '🛒': { label: 'Shopping cart', Art: CartSticker },
  '🔑': { label: 'Key', Art: KeySticker },
  '📦': { label: 'Box', Art: BoxSticker },
  '🪟': { label: 'Window', Art: WindowSticker },
} as const;
