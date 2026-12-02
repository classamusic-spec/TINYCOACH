/**
 * Snack art, part B: apple slice, blueberry, carrot stick, moss muffin, lemon fizz, cloud bread, rose jelly, oat
 * cookie, and the seasonal specials (strawberry, melon slice, acorn cookie, warm cocoa). In the kit's look (core.tsx).
 * Asset names: ui__sticker__snack-{key}.
 */
import type { SnackId } from '@/game/rules/snacks';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, ellipse, leaf, puffs, rrect, sparkle, star, type StickerComponent, type StickerProps } from './core';
import { StrawberrySticker } from './motifsTreats';
import { cupBody, dots, f, oval, wobble } from './snacksKit';

const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;

/* ------------------------------------------------------------- apple slice */

// A wedge seen from the side: the red skin along the round back, the cream flesh, two seeds by the core's notch.
const SLICE = 'M9.6 40.6 C10.6 25.6 21.8 14.4 36.2 13.6 C42.6 13.2 48.6 15.4 53.6 19.2 L33.2 44.6 C26 45.6 17.2 44.4 9.6 40.6 Z';
const SKIN = 'M9.6 40.6 C10.6 25.6 21.8 14.4 36.2 13.6 C42.6 13.2 48.6 15.4 53.6 19.2 L50.8 22.6 C46.4 19.4 41.4 17.8 36.4 18 C24.6 18.6 15.2 28 14.2 40.6 C12.6 40.8 11 40.8 9.6 40.6 Z';

/** A crunchy apple slice: red skin, creamy flesh, two little seeds. */
export function AppleSliceSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="translate(0 4)">
        <Blob d={SLICE} fill="#fff3cf" shade="#f0d79a" off={[-1.6, -2]}>
          <path d={SKIN} fill="#ee5a64" />
          <path d="M16.6 37.4 C17.4 28.6 24.4 21.6 33.4 21" fill="none" stroke="#fffbe8" strokeWidth={2} strokeLinecap="round" />
          <path d={oval(36.4, 36.2, 1.4, 2.6, 40)} fill="#6b4226" />
          <path d={oval(41.4, 31.4, 1.4, 2.6, 40)} fill="#6b4226" />
        </Blob>
      </g>
      <Gloss x={20} y={27.4} rx={1.2} ry={3.2} rot={40} o={0.8} />
      <Twinkle x={50.6} y={45.6} s={3.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- blueberry */

/** A round, dusty-blue blueberry with its little star crown. */
export function BlueberrySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={wobble(32, 35, 19, [0, 0.02, -0.01, 0.015, 0, -0.015, 0.01, 0.02, -0.01, 0.01])} fill="#6a7ee0" shade="#3e4fae" off={[-2.8, -3.4]}>
        <path d={dots([[22, 42, 1.2], [40.4, 44.6, 1.1], [44, 32, 1], [27.6, 48, 1], [19, 33, 0.9]])} fill="#a9b6f2" />
      </Blob>
      <Blob d={star(33, 23.2, 7.2, 3.4, 5, -90)} fill="#4a5bbd" shade="#33408f" off={[-0.6, -0.8]} sw={1.9} />
      <Detail>
        <circle cx={33} cy={23.2} r={1.6} fill="#2c376f" />
      </Detail>
      <Line d="M33.4 17.4 C33.8 14.8 35 13 37.2 12" w={2.4} color="#5a7a3a" />
      <Gloss x={22.4} y={28.6} rx={3.6} ry={5} rot={32} o={0.75} />
    </Sticker>
  );
}

/* ------------------------------------------------------------ carrot stick */

const CARROT_ROT = -38;
const CARROT = 'M26.4 14 C28.6 12.2 35.4 12.2 37.6 14 C38.8 15 38.8 17 38.6 19 L34.4 54.4 C34 57.2 30 57.2 29.6 54.4 L25.4 19 C25.2 17 25.2 15 26.4 14 Z';

/** A crunchy orange carrot stick with a little leafy top. */
export function CarrotStickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${CARROT_ROT} 32 34)`}>
        <Blob d={leaf(32, 13.4, -112, 11.6, 2.6)} fill="#6cc25a" shade="#4b9a3c" off={[-0.6, -0.8]} sw={2} />
        <Blob d={leaf(32, 13.4, -68, 11.6, 2.6)} fill="#6cc25a" shade="#4b9a3c" off={[-0.6, -0.8]} sw={2} />
        <Blob d={leaf(32, 13.4, -90, 13.4, 2.8)} fill="#7fd06a" shade="#4b9a3c" off={[-0.6, -0.8]} sw={2} />
        <Blob d={CARROT} fill="#ffa046" shade="#e2701f" off={[-1.6, -1]}>
          <path d="M27 24 H31.6 M32.6 31 H37 M26.8 37.6 H30.6 M32.4 44 H35.6 M29.4 50 H32" fill="none" stroke="#e2701f" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
      </g>
      <Gloss x={21} y={27.4} rx={1.1} ry={4.2} rot={52} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- moss muffin */

const MUFFIN_CUP = 'M15.2 34 H48.8 L44.6 53.4 C44.4 54.6 43.4 55.4 42.2 55.4 H21.8 C20.6 55.4 19.6 54.6 19.4 53.4 Z';
const MUFFIN_TOP = puffs([
  [17.6, 33.8, 5.6],
  [22.6, 25.6, 7],
  [32, 21.4, 8],
  [41.4, 25.6, 7],
  [46.4, 33.8, 5.6],
  [32, 34.6, 6],
]);

/** A soft muffin with a mossy green top in a paper cup, a tiny sprout on top. */
export function MossMuffinSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={MUFFIN_CUP} fill="#e6b27a" shade="#c98d4f" off={[-1.6, -0.8]}>
        <path d="M22 35 L24 55 M28.6 35 L29.6 55 M35.4 35 L34.4 55 M42 35 L40 55" fill="none" stroke="#c98d4f" strokeWidth={1.6} />
      </Blob>
      <Blob d={MUFFIN_TOP} fill="#9fd46e" shade="#5e9e44" off={[-2, -2.4]}>
        <path d={dots([[24, 28, 1.1], [36.6, 25.2, 1], [41.4, 31.4, 1.1], [28.6, 32.4, 0.9]])} fill="#c7ec9a" />
      </Blob>
      <Line d="M32 14.2 V10.6" w={2} color="#4b9a3c" />
      <Blob d={leaf(32, 11, -150, 7.4, 2.2)} fill="#7fd06a" shade="#4b9a3c" off={[-0.5, -0.6]} sw={1.8} />
      <Blob d={leaf(32, 11, -30, 7.4, 2.2)} fill="#7fd06a" shade="#4b9a3c" off={[-0.5, -0.6]} sw={1.8} />
      <Gloss x={23.6} y={23.4} rx={3} ry={1.6} rot={-36} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- lemon fizz */

const GLASS = 'M17 16.6 H45 L41.8 52.6 C41.6 54.8 40 56.4 37.8 56.4 H24.2 C22 56.4 20.4 54.8 20.2 52.6 Z';
const FIZZ = 'M18.8 27 H43.2 L41.8 52.6 C41.6 54.8 40 56.4 37.8 56.4 H24.2 C22 56.4 20.4 54.8 20.2 52.6 Z';

/** A tall glass of fizzy lemon drink, bubbles rising, a lemon slice and a striped straw. */
export function LemonFizzSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M33.6 40 L40.4 8.6" w={4.4} fill="#ff8fb0" />
      <Blob d={GLASS} fill="#eaf8ff" shade="#b9dcef" off={[-1.6, 0]}>
        <path d={FIZZ} fill="#ffe55a" />
        <path d="M19 27 H43" fill="none" stroke="#fff3a8" strokeWidth={2} />
        <path d={dots([[26, 46, 1.4], [30, 38, 1.1], [35.6, 48.6, 1.2], [37, 33, 1], [27.4, 31.4, 0.9]])} fill="#fffbe0" />
      </Blob>
      <Blob d={`M37.6 17.2 A9 9 0 0 1 55.6 17.2 Z`} fill="#ffe55a" shade="#f2c42a" off={[-0.6, -0.8]} sw={2}>
        <path d="M46.6 17.2 L41 11.6 M46.6 17.2 L46.6 9.4 M46.6 17.2 L52.2 11.6" fill="none" stroke="#fff6b0" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Gloss x={22.6} y={34} rx={1.3} ry={6} rot={-4} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- cloud bread */

const CLOUD_BREAD = puffs([
  [12.4, 39.6, 7],
  [20.4, 30, 9],
  [32.4, 24.6, 11],
  [44.6, 29.6, 9],
  [52, 39.6, 7],
  [43, 45.4, 7.6],
  [32, 46.6, 8],
  [21, 45.4, 7.6],
]);

/** A light, fluffy bread shaped like a little cloud, golden underneath. */
export function CloudBreadSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={CLOUD_BREAD} fill="#fffaf0" shade="#e6d9c2" off={[-2.2, -2.6]}>
        <path d="M4 44 C14 50.6 50 50.6 60 44 V60 H4 Z" fill="#f2d7a2" />
        <path d="M24 34.6 Q26.6 32.4 29.2 34.6 M35.6 32.6 Q38.2 30.4 40.8 32.6" fill="none" stroke="#e6d9c2" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={24.6} y={24.8} rx={4} ry={2} rot={-30} o={0.95} />
      <Twinkle x={52.6} y={16} s={4.2} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- rose jelly */

const JELLY = 'M16.6 46.8 C15.4 36 17.6 22 24.2 17.2 C28.6 14 35.4 14 39.8 17.2 C46.4 22 48.6 36 47.4 46.8 C47.2 48.6 45.8 49.8 44 49.8 H20 C18.2 49.8 16.8 48.6 16.6 46.8 Z';

/** A wobbly pink rose jelly on a little plate, one petal on top. */
export function RoseJellySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 51, 23, 6)} fill="#fff4e4" shade="#e8cfae" off={[-1, -1.2]} />
      <Blob d={JELLY} fill="#ff9fbb" shade="#e2668e" off={[-2.2, -1.6]}>
        <path d="M22.6 19.8 C21.4 28 21.6 39 22.4 49.6 M32 15.4 V49.8 M41.4 19.8 C42.6 28 42.4 39 41.6 49.6" fill="none" stroke="#ffc2d2" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(30, 15.6, -30, 9.4, 3)} fill="#ff6f96" shade="#e04a76" off={[-0.6, -0.8]} sw={1.9} />
      <Gloss x={25.4} y={25.4} rx={1.4} ry={4.6} rot={6} o={0.9} />
      <Gloss x={37.6} y={21.4} rx={1} ry={1} o={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- oat cookie */

// A round cookie with one small bite out of its top right (the outline goes round the bite).
const OAT_COOKIE =
  'M38.4 13.6 C35.8 12.6 33.6 12.2 31.2 12.2 C19.6 12.6 10.4 22.4 10.6 34.4 C10.8 46.4 20.6 55.6 32.6 55.4 C44.6 55.2 53.8 45.4 53.4 33.4 C53.4 30.6 52.8 28 51.8 25.6 C49.6 27.4 46.2 27.6 44 25.6 C42 23.8 41.8 20.8 43.2 18.6 C41.4 16.4 39.4 15 38.4 13.6 Z';
const OATS = [
  [21, 27, 30],
  [30, 22.6, -20],
  [37.4, 31.6, 60],
  [24.4, 40.6, -40],
  [33.6, 45.6, 15],
  [43.6, 40.4, -60],
  [18.4, 34.6, 75],
] as const;

/** A crumbly oat cookie with flakes of oats and one small bite taken. */
export function OatCookieSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={OAT_COOKIE} fill="#dcb27a" shade="#a9783f" off={[-2.4, -3]}>
        {OATS.map(([x, y, r]) => (
          <path key={`${x}-${y}`} d={oval(x, y, 2.6, 1.4, r)} fill="#f6e3c0" />
        ))}
        <path d={dots([[28, 33, 0.9], [40, 25, 0.8], [29.4, 50.4, 0.8]])} fill="#8f6230" />
      </Blob>
      <Detail>
        <path d={dots([[48.4, 21.4, 1.1], [52.6, 17.6, 0.8]])} fill="#dcb27a" stroke={INK} strokeWidth={0.9} />
      </Detail>
      <Gloss x={19.6} y={25.4} rx={3.4} ry={1.7} rot={-44} o={0.75} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- melon slice */

// A thick wedge of melon (rind at the bottom, the point at the top) seen from the front.
const MELON = 'M10 30.6 H54 C54 43.6 44.2 52.6 32 52.6 C19.8 52.6 10 43.6 10 30.6 Z';

/** A summer melon slice: green rind, a pale stripe, juicy coral flesh with dark seeds. */
export function MelonSliceSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-10 32 40) translate(0 -4)">
        <Blob d={MELON} fill="#ff8f7a" shade="#ef6a5c" off={[-1.6, -1.4]}>
          <path d="M8 30.6 H56 V60 H8 Z M14.6 30.6 C15.4 40.6 22.6 47.4 32 47.4 C41.4 47.4 48.6 40.6 49.4 30.6 Z" fill="#7cc95a" fillRule="evenodd" />
          <path d="M14.6 30.6 C15.4 40.6 22.6 47.4 32 47.4 C41.4 47.4 48.6 40.6 49.4 30.6" fill="none" stroke="#e8f7d0" strokeWidth={2.4} />
          <path d="M10 41 C15 49.6 49 49.6 54 41" fill="none" stroke="#4c9a3a" strokeWidth={1.4} strokeDasharray="3 3" />
          {[
            [24, 35.4, -20],
            [32, 38.6, 0],
            [40, 35.4, 20],
            [28, 41.6, -10],
            [36, 41.6, 10],
          ].map(([x, y, r]) => (
            <path key={`${x}-${y}`} d={oval(x!, y!, 1.1, 1.9, r!)} fill="#3a2a24" />
          ))}
        </Blob>
      </g>
      <Gloss x={19} y={29.4} rx={3.4} ry={1.4} rot={-12} o={0.8} />
      <Twinkle x={51.6} y={14.4} s={4.4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- acorn cookie */

const NUT = 'M18.6 30 C18.6 44 24 54.4 32 56.6 C40 54.4 45.4 44 45.4 30 Z';
const CAP = 'M14.8 31.6 C14.2 21.4 21.6 14.6 32 14.6 C42.4 14.6 49.8 21.4 49.2 31.6 C49 33.6 47.4 34.6 45.4 34.6 H18.6 C16.6 34.6 15 33.6 14.8 31.6 Z';
const CAP_LATTICE = Array.from({ length: 8 }, (_, i) => {
  const x = 6 + i * 7.2;
  return `M${f(x)} 36L${f(x + 14)} 12M${f(x + 14)} 36L${f(x)} 12`;
}).join('');

/** A cookie baked in the shape of an acorn: a golden nut, a chocolate cap with a criss-cross, a tiny stalk. */
export function AcornCookieSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(12 32 34)">
        <Blob d={NUT} fill="#e0a45e" shade="#b0702e" off={[-2, -1.4]}>
          <path d={dots([[27, 41, 0.9], [36.6, 44.4, 0.9], [31.4, 50, 0.8], [38.6, 37.6, 0.8]])} fill="#fff1d6" />
        </Blob>
        <Tube d="M32 15.6 C32 12 33.4 9.6 36 8.4" w={4.4} fill="#6b4226" />
        <Blob d={CAP} fill="#8a5a36" shade="#6b4226" off={[-1.6, -1.8]}>
          <path d={CAP_LATTICE} fill="none" stroke="#a9744a" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
      </g>
      <Gloss x={24} y={41.4} rx={1.4} ry={4} rot={20} o={0.75} />
      <Gloss x={24.6} y={21} rx={2.6} ry={1.2} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- warm cocoa */

const MARSH = [rrect(23, 24.6, 6.4, 5.6, 2), rrect(31.2, 23.2, 6.4, 5.6, 2), rrect(27.4, 27, 6, 5, 2)];

/** A striped mug of warm cocoa with two marshmallows, steam curling up. */
export function WarmCocoaSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M45.2 35.2 C53.6 34.4 54.2 46.4 45.2 46.6" w={4.8} fill="#ffffff" />
      <Blob d={cupBody(31, 28.6, 16, 4.8, 26.4, 0.84)} fill="#ffffff" shade="#d9e2ee" off={[-2, -1.4]}>
        <path d="M14 39 C20 41.6 42 41.6 48 39 M15 46.4 C21 49 41 49 47 46.4" fill="none" stroke="#ff8f8f" strokeWidth={2.6} />
      </Blob>
      <Blob d={ellipse(31, 28.6, 13.4, 3.4)} fill="#8a5236" shade="#6b3a24" off={[1, 1]} sw={1.9} />
      {MARSH.map((d) => (
        <Blob key={d} d={d} fill="#fffaf0" shade="#efe4d4" off={[-0.5, -0.6]} sw={1.6} />
      ))}
      <Line d="M24.6 19.2 C22.2 16.2 26.8 14 24.8 10.4" w={1.9} color="#d9e2ee" />
      <Line d="M36.4 18.6 C34 15.6 38.6 13.4 36.6 9.8" w={1.9} color="#d9e2ee" />
      <Gloss x={19.6} y={36.4} rx={1.4} ry={4.6} rot={6} o={0.85} />
    </Sticker>
  );
}

export const SNACK_ART_B: Readonly<Partial<Record<SnackId, StickerComponent>>> = {
  'apple-slice': AppleSliceSticker,
  blueberry: BlueberrySticker,
  'carrot-stick': CarrotStickSticker,
  'moss-muffin': MossMuffinSticker,
  'lemon-fizz': LemonFizzSticker,
  'cloud-bread': CloudBreadSticker,
  'rose-jelly': RoseJellySticker,
  'oat-cookie': OatCookieSticker,
  strawberry: StrawberrySticker,
  'melon-slice': MelonSliceSticker,
  'acorn-cookie': AcornCookieSticker,
  'warm-cocoa': WarmCocoaSticker,
};

