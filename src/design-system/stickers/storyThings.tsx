/**
 * Story stickers, part 2: things from the trips and dreams (picnic basket, teapot and teacup, bakery treats, a
 * paper lantern, a book, a hand mirror, a pencil, a leaf umbrella, a telescope, a trumpet, a little train, the
 * trip bag, a jar of light and a sleepy pillow). Asset names: ui__sticker__{key}.
 */
import { Blob, Gloss, INK, Line, Sticker, Tube, circle, ellipse, poly, puffs, rrect, useSvgId, type StickerComponent, type StickerProps } from './core';
import { CritterFace, oval } from './motifsCritters';
import { TinyFace, softStar } from './motifsNight';
import { heart } from './motifsTreats';
import { Twinkle, twinkle } from './storyMagic';

const f = (n: number) => Number(n.toFixed(2));

/** Maps local (u, v) points to the sticker: origin (x, y), u along `angle` degrees (SVG space). */
const frameAt = (x: number, y: number, angle: number) => {
  const a = (angle * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u: number, v: number) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
};

/** A falling drop (point up), centred a little below (x, y); `s` is its height scale. */
export const drop = (x: number, y: number, s: number) =>
  `M${f(x)} ${f(y - s)}C${f(x + s * 0.55)} ${f(y - s * 0.25)} ${f(x + s * 0.7)} ${f(y + s * 0.2)} ${f(x + s * 0.7)} ${f(y + s * 0.45)}` +
  `A${f(s * 0.7)} ${f(s * 0.7)} 0 0 1 ${f(x - s * 0.7)} ${f(y + s * 0.45)}C${f(x - s * 0.7)} ${f(y + s * 0.2)} ${f(x - s * 0.55)} ${f(y - s * 0.25)} ${f(x)} ${f(y - s)}Z`;

const RAIN = { fill: '#8fd3f4', shade: '#4fb3e8' } as const;

/* ---------------------------------------------------------- picnic basket */

const BASKET = 'M10 31.5 H54 L49.6 51.6 C49 54.4 46.9 56 44.2 56 H19.8 C17.1 56 15 54.4 14.4 51.6 Z';
const CLOTH = 'M14.6 31 C15 23.6 20.6 20.2 25.8 23 C28.4 18 35.8 17.6 38.8 22.2 C43.4 19.2 49.8 22.4 49.6 31 Z';

export function BasketSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M17.6 31 C16.4 12.6 47.6 12.6 46.4 31" w={5.4} fill="#c98f55" />
      <Blob d={CLOTH} fill="#ff9aa2" shade="#ef7480" off={[-1.2, -1.6]}>
        <g fill="#fff3f0" opacity={0.8}>
          {[17.4, 25, 32.6, 40.2, 47.8].map((x) => (
            <rect key={x} x={x} y={16} width={3.6} height={16} />
          ))}
          {[21, 27.2].map((y) => (
            <rect key={y} x={12} y={y} width={40} height={2.8} />
          ))}
        </g>
      </Blob>
      <Blob d={BASKET} fill="#eab673" shade="#cf914e">
        {/* wicker: a woven lattice, like the acorn's cap */}
        <g fill="none" stroke="#c9884a" strokeWidth={1.5} strokeLinecap="round" opacity={0.9}>
          {[-6, 2, 10, 18, 26, 34, 42, 50].map((x) => (
            <path key={`a${x}`} d={`M${x} 57 L${x + 24} 33`} />
          ))}
          {[14, 22, 30, 38, 46, 54, 62, 70].map((x) => (
            <path key={`b${x}`} d={`M${x} 57 L${x - 24} 33`} />
          ))}
        </g>
      </Blob>
      <Blob d={rrect(7.6, 27.6, 48.8, 7.6, 3.8)} fill="#dca064" shade="#bb7d42" off={[-1, -1.4]} sw={2.4} />
      <Gloss x={15.6} y={30.6} rx={2.6} ry={1} rot={-6} o={0.8} />
      <Gloss x={17} y={41} rx={1.4} ry={3.2} rot={12} o={0.65} />
    </Sticker>
  );
}

/* -------------------------------------------------------- teapot, teacup */

const POT = 'M13 40 C13 30.4 20.6 25.4 30 25.4 C39.4 25.4 47 30.4 47 40 C47 49.6 40 55 30 55 C20 55 13 49.6 13 40 Z';
const SPOUT = 'M15.4 36.6 C11 34.8 8.2 30.6 7.2 25.8 C6.8 24 9 23.2 10 24.6 C12.2 28 15 30.2 18.8 31.4 Z';
const LID = 'M19.4 27.6 C20.2 22.2 24.4 19.6 30 19.6 C35.6 19.6 39.8 22.2 40.6 27.6 Z';
const MINT = { fill: '#c6ecdf', shade: '#94d2bd' } as const;
const PINK = { fill: '#ffb8cc', shade: '#f08fae' } as const;

export function TeapotSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M7.8 19.4 C5.6 16.8 9.6 15 8 11.6" w={1.9} />
      <Tube d="M44.4 31.4 C55 30 56 47.8 44.2 47.2" w={5.4} fill="#a8e0cd" />
      <Blob d={SPOUT} {...MINT} off={[-1, -1.2]} sw={2.4} />
      <Blob d={POT} {...MINT}>
        <path d="M13.4 45.6 Q30 50.6 46.6 45.6" fill="none" stroke="#ffb8cc" strokeWidth={3.4} />
        <g fill="#fff8ec">
          <circle cx={20.6} cy={31.6} r={1.2} />
          <circle cx={39.6} cy={31.4} r={1.2} />
        </g>
      </Blob>
      <Blob d={LID} {...PINK} off={[-1, -1.2]} sw={2.4} />
      <Blob d={circle(30, 17.4, 3.2)} {...PINK} off={[-0.6, -0.8]} sw={2} />
      <CritterFace x={30} y={37} gap={8} />
      <Gloss x={19.4} y={33.6} rx={3} ry={1.7} rot={-38} />
      <Gloss x={24.6} y={23} rx={2} ry={1} rot={-20} o={0.8} />
    </Sticker>
  );
}

const CUP = 'M13.5 28.6 H45.5 C45.5 43 40 51 29.5 51 C19 51 13.5 43 13.5 28.6 Z';

export function TeacupSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M24 21.4 C21.4 18.2 26.4 16.2 24 12.2" w={1.9} />
      <Line d="M34 20.6 C31.4 17.4 36.4 15.4 34 11.4" w={1.9} />
      <Blob d={ellipse(29.5, 52.4, 21.6, 4.6)} fill="#fff1dc" shade="#efd6b2" off={[-1, -1]} sw={2.3} />
      <Tube d="M44 33 C53.6 31.6 53.8 44.2 42.4 44.4" w={4.8} fill="#ffc2d4" />
      <Blob d={CUP} fill="#ffc2d4" shade="#f397b6">
        <path d={heart(29.5, 36.6, 4.6, 1.7)} fill="#fff" opacity={0.92} />
      </Blob>
      <Blob d={ellipse(29.5, 28.6, 16, 3.8)} fill="#c98a55" shade="#a86c3c" off={[0.8, 1]} sw={2.2} />
      <Gloss x={19.4} y={36.4} rx={1.6} ry={3.6} rot={14} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------- bakery and treats */

const DOUGH = { fill: '#f7c57a', shade: '#e09a48' } as const;

/** A moon bakery croissant: five puffy rolls on a crescent, with a sleepy-happy face. */
export function CroissantSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={oval(13.6, 44.2, 6.4, 3.8, 62)} {...DOUGH} off={[-0.7, -0.9]} sw={2.2} />
      <Blob d={oval(50.4, 44.2, 6.4, 3.8, -62)} {...DOUGH} off={[-0.7, -0.9]} sw={2.2} />
      <Blob d={oval(19.4, 35.8, 9.6, 7.2, 42)} {...DOUGH} off={[-1.2, -1.6]} />
      <Blob d={oval(44.6, 35.8, 9.6, 7.2, -42)} {...DOUGH} off={[-1.2, -1.6]} />
      <Blob d={ellipse(32, 30.6, 11.8, 10.2)} {...DOUGH} off={[-1.6, -2]}>
        <path d="M23.4 25.6 Q32 21.6 40.6 25.6" fill="none" stroke="#ffe0a8" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <CritterFace x={32} y={31.6} gap={6.8} k={0.95} />
      <Gloss x={15.6} y={31.4} rx={2.4} ry={1.3} rot={-50} o={0.75} />
      <Gloss x={26} y={24.6} rx={2.4} ry={1.2} rot={-25} o={0.8} />
    </Sticker>
  );
}

const WRAP = 'M16.4 38.4 H47.6 L43.8 53.8 C43.4 55.3 42.1 56.2 40.6 56.2 H23.4 C21.9 56.2 20.6 55.3 20.2 53.8 Z';
const FROST = puffs([
  [16.6, 37.6, 6.2],
  [20.8, 28.8, 7.6],
  [31.8, 23.8, 9.6],
  [43, 28.6, 7.6],
  [47.4, 37.6, 6.2],
  [40, 40.8, 5.8],
  [32, 41.6, 5.8],
  [24, 40.8, 5.8],
]);
const SPRINKLES = [
  [23.6, 30.4, 35, '#ffe27a'],
  [31.4, 27.4, -30, '#8fd3f4'],
  [39.6, 31, 60, '#b4e07c'],
  [27.4, 36.6, -70, '#c9b5f5'],
  [36.4, 36.4, 20, '#ffe27a'],
  [18.4, 37.6, 80, '#8fd3f4'],
  [45, 37.4, -40, '#c9b5f5'],
] as const;

export function CupcakeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M33.4 13.4 C33.8 9.8 35.6 7.6 38.6 6.6" w={2} />
      <Blob d={WRAP} fill="#9fdcf2" shade="#6fc2e6">
        <g fill="none" stroke="#6fc2e6" strokeWidth={1.5} strokeLinecap="round">
          <path d="M21.6 40.4 L23.2 55 M26.6 40.4 L27.4 55 M37.4 40.4 L36.6 55 M42.4 40.4 L40.8 55" />
        </g>
      </Blob>
      <Blob d={FROST} fill="#ffc6d9" shade="#f59cbd">
        {SPRINKLES.map(([x, y, a, c]) => (
          <rect key={`${x}-${y}`} x={x - 1.9} y={y - 0.75} width={3.8} height={1.5} rx={0.75} fill={c} transform={`rotate(${a} ${x} ${y})`} />
        ))}
      </Blob>
      <Blob d={circle(32.8, 16.6, 4.6)} fill="#f2615a" shade="#d8443f" off={[-0.8, -1]} sw={2.2} />
      <CritterFace x={32} y={45.6} gap={7.6} k={0.95} />
      <Gloss x={23} y={24.6} rx={3} ry={1.6} rot={-35} />
      <Gloss x={31.2} y={14.8} rx={1.2} ry={0.8} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- paper lantern */

export function LanternSticker(p: StickerProps) {
  const glow = useSvgId('lantern');
  return (
    <Sticker {...p}>
      <Line d="M32 19 V11.4" w={1.9} />
      <Line d="M32 11.4 C28.4 11.4 28.4 6.2 32 6.2 C35.6 6.2 35.6 11.4 32 11.4" w={1.9} />
      <Tube d="M32 52.6 V58.4" w={3.8} fill="#f2615a" />
      <Blob d={ellipse(32, 36, 17, 14.6)} fill="#ff9f6b" shade="#ef7b48">
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="#fff4bc" />
            <stop offset="0.55" stopColor="#ffd98a" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffb36b" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={30.6} cy={35} r={13} fill={`url(#${glow})`} />
        <g fill="none" stroke="#e2683c" strokeWidth={1.5} strokeLinecap="round">
          <path d="M32 21.6 V50.4" />
          <path d="M23.6 22.8 C18.6 29.2 18.6 42.8 23.6 49.2" />
          <path d="M40.4 22.8 C45.4 29.2 45.4 42.8 40.4 49.2" />
        </g>
      </Blob>
      <Blob d={rrect(23, 18.4, 18, 6, 2.6)} fill="#a8754a" shade="#8a5a32" off={[-0.8, -1]} sw={2.3} />
      <Blob d={rrect(23, 47.6, 18, 6, 2.6)} fill="#a8754a" shade="#8a5a32" off={[-0.8, -1]} sw={2.3} />
      <Twinkle x={52.6} y={16} s={4.4} />
      <Twinkle x={11.4} y={50} s={3.4} />
      <Gloss x={21.6} y={29.4} rx={1.6} ry={3.6} rot={18} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- book */

const BOOK_CLOUD = puffs([
  [26.6, 33.6, 4.2],
  [30.8, 28.8, 5.2],
  [36.6, 29.8, 4.6],
  [39.6, 34, 3.8],
  [33, 36.8, 4.4],
]);

/** A library book about clouds (mostly pictures), its bookmark ribbon peeking out. */
export function BookSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-7 32 34)">
        <Blob d="M35.4 50.6 V59 L38.2 56.6 L41 59 V50.6 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.6, -0.6]} sw={1.9} />
        <Blob d={rrect(19, 12.6, 32, 42.6, 4)} fill="#fff8ec" shade="#ecd5ae" off={[-1, -1]} sw={2.4}>
          <path d="M47 15.6 V52 M49.2 17 V50.8" stroke="#e6cfa8" strokeWidth={1.2} />
        </Blob>
        <Blob d={rrect(14, 9.6, 32.6, 42.6, 4.2)} fill="#8fc6ec" shade="#5aa6dc">
          <rect x={14} y={9.6} width={6.6} height={42.6} fill="#6fb3e2" />
          <path d="M20.6 9.6 V52.2" stroke="#3f86c9" strokeWidth={1.5} />
          <path d={BOOK_CLOUD} fill="#fff" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
          <path d="M25.4 43.2 H39.6" stroke="#dff1fb" strokeWidth={2} strokeLinecap="round" />
        </Blob>
      </g>
      <Twinkle x={53.4} y={11.4} s={4.4} />
      <Gloss x={25.4} y={17.4} rx={2.8} ry={1.4} rot={-30} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- hand mirror */

/** A gold hand mirror; the reflection is a little sleepier than you. */
export function MirrorSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 45 V55.4" w={6.6} fill="#f7c84a" />
      <Blob d={circle(32, 57, 3.4)} fill="#f7c84a" shade="#e2a325" off={[-0.6, -0.8]} sw={2.1} />
      <Blob d={ellipse(32, 26.6, 17, 19.6)} fill="#f7c84a" shade="#e2a325" />
      <Blob d={ellipse(32, 26.6, 12.4, 15)} fill="#dcf1fb" shade="#b4dcf2" off={[1.2, 1.5]} sw={2}>
        <path d="M22.6 24.6 L33.4 12" stroke="#fff" strokeWidth={3.2} strokeLinecap="round" />
        <path d="M24.6 31.6 L38.4 15.8" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.9} />
      </Blob>
      <TinyFace x={32} y={31.4} gap={4.4} eyes="sleepy" />
      <Twinkle x={52.8} y={11.6} s={4.4} />
      <Gloss x={19.4} y={18} rx={1.4} ry={3.4} rot={30} o={0.85} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- pencil */

const PENCIL_AT = frameAt(13, 51.4, -45);
const pencilPart = (pts: readonly (readonly [number, number])[]) => poly(pts, 13, 51.4, -45);

export function PencilSticker(p: StickerProps) {
  const P = PENCIL_AT;
  return (
    <Sticker {...p}>
      <Blob d={heart(46.6, 39.6, 6, 1.7)} fill="#ffb3c7" shade="#f08fae" off={[-0.8, -1]} sw={2} />
      <Blob d={pencilPart([[0, 0], [11, -5.6], [11, 5.6]])} fill="#f6d9a8" shade="#e2b97c" off={[-0.6, -0.8]} sw={2.3}>
        <path d={pencilPart([[0, 0], [4.6, -2.35], [4.6, 2.35]])} fill={INK} />
      </Blob>
      <Blob d={pencilPart([[11, -5.6], [37, -5.6], [37, 5.6], [11, 5.6]])} fill="#ffd23f" shade="#f0b52a" off={[-0.9, -1.1]}>
        <path d={`M${P(11, -1.9)}L${P(37, -1.9)}M${P(11, 1.9)}L${P(37, 1.9)}`} stroke="#f0b52a" strokeWidth={1.3} />
      </Blob>
      <Blob d={pencilPart([[37, -5.6], [41.6, -5.6], [41.6, 5.6], [37, 5.6]])} fill="#d7e0ee" shade="#aebbd2" off={[-0.6, -0.8]} sw={2.3}>
        <path d={`M${P(39.3, -5.6)}L${P(39.3, 5.6)}`} stroke="#aebbd2" strokeWidth={1.2} />
      </Blob>
      <Blob
        d={pencilPart([[41.6, -5.6], [45.4, -5.6], [47.8, -3.2], [47.8, 3.2], [45.4, 5.6], [41.6, 5.6]])}
        fill="#ff9fbb"
        shade="#f07aa0"
        off={[-0.6, -0.8]}
        sw={2.3}
      />
      <Twinkle x={14.6} y={17.6} s={4.4} />
      <Gloss x={24.4} y={34.6} rx={1} ry={4.6} rot={45} o={0.75} />
    </Sticker>
  );
}

/* ----------------------------------------------------------- leaf umbrella */

const CANOPY =
  'M7.5 32 C7.5 18.5 18.5 9 32 9 C45.5 9 56.5 18.5 56.5 32 Q52.3 28.6 48.1 32 Q43.9 28.6 39.7 32 Q35.9 28.6 32 32 Q28.1 28.6 24.3 32 Q20.1 28.6 15.9 32 Q11.7 28.6 7.5 32 Z';

/** A big leaf held up as an umbrella, raindrops all round. */
export function UmbrellaSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 30 V49.4 C32 55.4 24.8 55.6 24.4 50.4" w={4.6} fill="#a8754a" />
      <Blob d={CANOPY} fill="#8cc65a" shade="#5f9e3e">
        <g fill="none" stroke="#5f9e3e" strokeWidth={1.4} strokeLinecap="round">
          <path d="M32 10.6 V31" />
          <path d="M32 10.6 Q24 17.6 15.9 31 M32 10.6 Q40 17.6 48.1 31" />
          <path d="M32 10.6 Q29 19 24.3 31 M32 10.6 Q35 19 39.7 31" />
        </g>
      </Blob>
      <Blob d={circle(32, 7.6, 2.4)} fill="#a8754a" sw={1.9} />
      <Blob d={drop(12.4, 42.4, 4.8)} {...RAIN} off={[-0.6, -0.8]} sw={2} />
      <Blob d={drop(51.8, 43.4, 4.8)} {...RAIN} off={[-0.6, -0.8]} sw={2} />
      <Blob d={drop(44.6, 53.2, 3.6)} {...RAIN} off={[-0.5, -0.6]} sw={1.8} />
      <Gloss x={19.6} y={18.4} rx={3.6} ry={1.9} rot={-38} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- telescope */

export function TelescopeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M31 33 L21 56.4 M31 33 L41 56.4 M31 33 V55.6" w={3.6} fill="#a8754a" />
      <g transform="rotate(-32 30 29)">
        <Blob d={rrect(10, 25.6, 9.4, 6.8, 2)} fill="#7f8fd4" shade="#5d6bb0" off={[-0.6, -0.8]} sw={2.2} />
        <Blob d={rrect(18.4, 22.8, 24.2, 12.4, 4)} fill="#c3adf3" shade="#9c83de">
          <rect x={24.4} y={20} width={2.6} height={18} fill="#f7c84a" />
          <rect x={34} y={20} width={2.6} height={18} fill="#f7c84a" />
        </Blob>
        <Blob d={rrect(41.4, 20.4, 8, 17.2, 3)} fill="#8f7bd8" shade="#6f5cc0" off={[-0.8, -1]} sw={2.4} />
      </g>
      <Blob d={circle(31, 32.4, 2.8)} fill="#f7c84a" sw={1.9} />
      <Blob d={softStar(53, 10.8, 6.8, 3.4, 5, -90, 1.6, 0.8)} fill="#ffd23f" shade="#f5b229" off={[-0.6, -0.8]} sw={1.9} />
      <Twinkle x={41.6} y={7.6} s={3.2} />
      <Gloss x={22.6} y={27.6} rx={2.6} ry={1.2} rot={-32} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- trumpet */

const GOLD = { fill: '#ffd23f', shade: '#f0b52a' } as const;
const BELL = 'M40 28.6 C46 28 51.6 24.6 55.6 19.4 C58.8 24.6 59 39.4 55.6 44.6 C51.6 39.4 46 34.6 40 34 Z';

export function TrumpetSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-14 32 33)">
        <Tube d="M17 34 C15.4 43.6 40.4 43.6 39.4 34" w={4.6} fill={GOLD.fill} />
        <Tube d="M8 31.3 H41.4" w={5} fill={GOLD.fill} />
        <Blob d="M3.6 28 C6 28 7.8 29.4 8.8 31.3 C7.8 33.2 6 34.6 3.6 34.6 Z" fill="#f7c84a" shade="#e2a325" off={[-0.4, -0.6]} sw={2} />
        {[20, 26.4, 32.8].map((x) => (
          <g key={x}>
            <Blob d={rrect(x, 22.6, 4.6, 9.6, 1.6)} {...GOLD} off={[-0.5, -0.6]} sw={2} />
            <Blob d={rrect(x - 0.9, 18.8, 6.4, 4.4, 1.8)} fill="#fff1b8" shade="#f5d77a" off={[-0.4, -0.5]} sw={1.9} />
          </g>
        ))}
        <Blob d={BELL} {...GOLD} off={[-1, -1.3]} />
        <Blob d={ellipse(56.2, 32, 3.2, 12.6)} fill="#f0b52a" shade="#d6961c" off={[0.6, 0.8]} sw={2.2} />
      </g>
      <Line d="M47.6 14.6 V6.8 Q50 7.6 50.6 10.2" w={1.8} />
      <Blob d="M43 15.1 C43 13.6 44.6 12.5 46.2 12.8 C47.6 13.1 48.2 14.4 47.6 15.6 C46.9 16.9 45 17.5 43.9 16.8 C43.3 16.4 43 15.8 43 15.1 Z" fill={INK} sw={1.2} />
      <Gloss x={24} y={34.6} rx={2.6} ry={1} rot={-14} o={0.9} />
      <Gloss x={47.4} y={26.4} rx={1} ry={2.6} rot={20} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ train */

const STEAM = puffs([
  [12.6, 13.2, 4.4],
  [18.6, 8.8, 5.2],
  [25.4, 10.8, 4.6],
  [20.4, 15.4, 4.2],
]);

/** The pillow train: a soft little engine puffing through the night. */
export function TrainSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={STEAM} fill="#ffffff" shade="#dfe7f5" off={[-0.8, -1]} sw={2.2} />
      <Blob d="M13.4 31 V24.6 H11.2 L12.8 19 H23 L24.6 24.6 H22.4 V31 Z" fill="#8f9de0" shade="#6676c0" off={[-0.8, -1]} sw={2.3} />
      <Blob d={rrect(36, 19.6, 20, 28.4, 3.6)} fill="#8fd3f4" shade="#5fb8e4">
        <rect x={40} y={24} width={12} height={9.6} rx={3} fill="#fff8ec" stroke={INK} strokeWidth={1.4} />
      </Blob>
      <Blob d={rrect(33.4, 15.4, 25.2, 6.4, 3.2)} fill="#8f9de0" shade="#6676c0" off={[-0.8, -1]} sw={2.4} />
      <Blob d={rrect(7.6, 28.6, 31.4, 18.4, 9.2)} fill="#ffa3ab" shade="#ef7480">
        <g fill="#ffe27a">
          <rect x={18.6} y={27} width={3} height={22} />
          <rect x={28.4} y={27} width={3} height={22} />
        </g>
      </Blob>
      <Blob d={circle(10.4, 33.6, 2.6)} fill="#fff27a" sw={1.9} />
      <Blob d={rrect(7, 44.6, 50.4, 5.6, 2.6)} fill="#8f9de0" shade="#6676c0" off={[-0.6, -0.8]} sw={2.3} />
      <Blob d="M7.4 46 L2.6 53.6 H11.2 Z" fill="#f7c84a" sw={2.2} />
      {[
        [17, 50.8, 5.2],
        [30.2, 50.8, 5.2],
        [46.2, 50.2, 6.6],
      ].map(([x, y, r]) => (
        <Blob key={x} d={circle(x!, y!, r!)} fill="#6676c0" shade="#4e5ba6" off={[-0.6, -0.8]} sw={2.3}>
          <circle cx={x!} cy={y!} r={r! * 0.42} fill="#dfe6f2" />
        </Blob>
      ))}
      <Gloss x={14.6} y={32.4} rx={3} ry={1.4} rot={-14} o={0.85} />
      <Gloss x={15.6} y={10.6} rx={1.8} ry={1} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- the trip bag */

const BAG_FLAP =
  'M13.5 28 C13.5 20 20 15.4 32 15.4 C44 15.4 50.5 20 50.5 28 V30.4 C50.5 32.6 48.8 34.2 46.6 34.2 H17.4 C15.2 34.2 13.5 32.6 13.5 30.4 Z';
const BAG = { fill: '#ff9e7a', shade: '#ee7956' } as const;
const BAG_LIGHT = { fill: '#ffb699', shade: '#f69172' } as const;
const STRAP = '#d9684a';

/** 🎒 The little bag the companion packs for a trip (a star patch on the pocket, like the keepsake). */
export function BackpackSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M24.6 17 C24.6 8.8 39.4 8.8 39.4 17" w={4.8} fill={STRAP} />
      <Blob d={rrect(9.4, 30, 6.4, 18.4, 3.2)} fill={STRAP} sw={2.2} />
      <Blob d={rrect(48.2, 30, 6.4, 18.4, 3.2)} fill={STRAP} sw={2.2} />
      <Blob d={rrect(13, 15, 38, 41.4, 12.4)} {...BAG} />
      <Blob d={BAG_FLAP} {...BAG_LIGHT} off={[-1.2, -1.6]} sw={2.4}>
        <path d="M17 30.6 H47" stroke="#f69172" strokeWidth={1.4} strokeDasharray="2.2 2.2" strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(29, 31, 6, 10.6, 2.4)} fill={STRAP} sw={2} />
      <Blob d={rrect(19, 40.4, 26, 13.4, 5.6)} {...BAG_LIGHT} off={[-1, -1.3]} sw={2.3}>
        <path
          d={softStar(32, 47.6, 5.8, 2.9, 5, -90, 1.4, 0.6)}
          fill="#ffd23f"
          stroke={INK}
          strokeWidth={1.3}
          strokeLinejoin="round"
        />
      </Blob>
      <Blob d={rrect(28.6, 35.6, 6.8, 5, 1.6)} fill="#ffe27a" shade="#f5c84a" off={[-0.4, -0.6]} sw={1.9} />
      <Gloss x={20.4} y={21.4} rx={3.4} ry={1.7} rot={-28} />
      <Gloss x={17.4} y={41.6} rx={1.2} ry={3.2} rot={8} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------ jar of light */

const GLASS = 'M22 21 C17 23.4 14 28.6 14 35 V47 C14 52.6 18 56 23.4 56 H40.6 C46 56 50 52.6 50 47 V35 C50 28.6 47 23.4 42 21 Z';
const PAPERS = [
  [24.6, 46.6, -16],
  [35.2, 48.6, 12],
  [30, 40.6, -4],
] as const;

/** 🫙 A jar with a cork, glowing with little folded papers (a jar of light, the Memory Jar). */
export function JarSticker(p: StickerProps) {
  const glow = useSvgId('jar');
  return (
    <Sticker {...p}>
      <Blob d={rrect(22.6, 9, 18.8, 10.6, 3.4)} fill="#d9a56a" shade="#b98448" off={[-0.8, -1]} sw={2.4}>
        <g fill="#b98448">
          <circle cx={27} cy={13.4} r={0.9} />
          <circle cx={34.6} cy={12.4} r={0.8} />
          <circle cx={37.6} cy={15.6} r={0.9} />
        </g>
      </Blob>
      <Blob d={GLASS} fill="#e3f6f2" shade="#bfe3dc">
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor="#ffe9a0" />
            <stop offset="0.6" stopColor="#ffe08a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={32} cy={44.6} r={17} fill={`url(#${glow})`} />
        {/* little folded papers, each with a line of writing */}
        {PAPERS.map(([x, y, a]) => (
          <g key={x} transform={`rotate(${a} ${x} ${y})`}>
            <rect x={x - 4.4} y={y - 3.1} width={8.8} height={6.2} rx={1} fill="#fffdf4" stroke="#e2bd5e" strokeWidth={1.1} />
            <path d={`M${x - 2.6} ${y - 0.7}H${x + 2.6}M${x - 2.6} ${y + 1.5}H${x + 1}`} stroke="#e6c27a" strokeWidth={0.95} strokeLinecap="round" />
          </g>
        ))}
        <path d={twinkle(40.6, 33.4, 2.8, 0.26)} fill="#fff" />
        <path d={twinkle(23, 35.6, 2, 0.26)} fill="#fff" />
        <path d="M18.6 31 V48.6" stroke="#fff" strokeWidth={2.6} strokeLinecap="round" opacity={0.9} />
      </Blob>
      <Blob d={rrect(19.4, 17, 25.2, 6.4, 3.2)} fill="#d3ede8" shade="#aed8cf" off={[-0.8, -1]} sw={2.4} />
      <Twinkle x={53.4} y={15.6} s={4.4} />
      <Gloss x={23.4} y={27.4} rx={2.4} ry={1.2} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- pillow */

const PILLOW = 'M9.5 25.6 C16 21.6 48 21.6 54.5 25.6 C58 33 58 44.6 54.5 52 C48 56 16 56 9.5 52 C6 44.6 6 33 9.5 25.6 Z';

/** A sleeping "z", local box (0, 0)–(s, s), placed at (x, y) and turned by `rot`. */
const zee = (x: number, y: number, s: number, rot: number) =>
  poly(
    [
      [0, 0],
      [s, 0],
      [s, s * 0.27],
      [s * 0.42, s * 0.73],
      [s, s * 0.73],
      [s, s],
      [0, s],
      [0, s * 0.73],
      [s * 0.58, s * 0.27],
      [0, s * 0.27],
    ],
    x,
    y,
    rot,
  );

/** 💤 A plump pillow, fast asleep (naps, yawns, the end of a party, bedtime). */
export function PillowSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={zee(40.4, 6.4, 9.6, -10)} fill="#c9b5f5" shade="#a98fe6" off={[-0.6, -0.8]} sw={1.9} />
      <Blob d={zee(52, 13.6, 6.4, -6)} fill="#c9b5f5" shade="#a98fe6" off={[-0.4, -0.6]} sw={1.7} />
      <Blob d={PILLOW} fill="#ede7fc" shade="#cbbfef">
        <path
          d="M13.4 29 C19 26.4 45 26.4 50.6 29 C53.4 35 53.4 42.8 50.6 48.6 C45 51.4 19 51.4 13.4 48.6 C10.6 42.8 10.6 35 13.4 29 Z"
          fill="none"
          stroke="#d2c6f2"
          strokeWidth={1.4}
          strokeDasharray="2.4 2.2"
        />
      </Blob>
      <TinyFace x={32} y={39} gap={5.8} eyes="sleepy" />
      <Gloss x={17.2} y={29.4} rx={3.6} ry={1.5} rot={-12} />
      <Gloss x={12.8} y={37} rx={1.2} ry={3} rot={0} o={0.6} />
    </Sticker>
  );
}

/** Keyed by StorySticker (story.tsx). */
export const STORY_THINGS = {
  basket: BasketSticker,
  teapot: TeapotSticker,
  teacup: TeacupSticker,
  croissant: CroissantSticker,
  cupcake: CupcakeSticker,
  lantern: LanternSticker,
  book: BookSticker,
  mirror: MirrorSticker,
  pencil: PencilSticker,
  umbrella: UmbrellaSticker,
  telescope: TelescopeSticker,
  trumpet: TrumpetSticker,
  train: TrainSticker,
  backpack: BackpackSticker,
  jar: JarSticker,
  pillow: PillowSticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
