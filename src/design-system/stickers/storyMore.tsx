/**
 * Story stickers, part 5: more for the trips and dreams, several of them winter (a paper boat on a ripple, a plank
 * swing, a wooden sled, a knitted mitten, icicles under a snowy ledge, a mug of cocoa, a striped scarf, a nest of
 * sky-blue eggs, a fern unrolling, footprints across the snow, a breeze carrying a leaf and a hammock for a rest).
 * Asset names: ui__sticker__{key}.
 */
import { Blob, Gloss, INK, Line, Sticker, Tube, ellipse, leaf, midrib, puffs, rrect, type StickerComponent, type StickerProps } from './core';
import { Twinkle } from './storyMagic';
import { drop } from './storyThings';

const f = (n: number) => Number(n.toFixed(2));

/** A three-blade grass tuft standing on (x, y). */
const tuft = (x: number, y: number, s: number) =>
  `M${f(x - 3.6 * s)} ${f(y)}L${f(x - 4.6 * s)} ${f(y - 5.4 * s)}L${f(x - 1.4 * s)} ${f(y - 2.4 * s)}L${f(x + 0.2 * s)} ${f(y - 7.6 * s)}` +
  `L${f(x + 1.8 * s)} ${f(y - 2.4 * s)}L${f(x + 4.8 * s)} ${f(y - 5 * s)}L${f(x + 3.8 * s)} ${f(y)}Z`;

const SNOW = { fill: '#ffffff', shade: '#d6e2f3' } as const;
const WATER = { fill: '#8fd3f4', shade: '#4fb3e8' } as const;
const LEAF = { fill: '#8cc65a', shade: '#5f9e3e' } as const;
const LEAF_LIGHT = { fill: '#b4e07c', shade: '#8cc65a' } as const;
const BARK = { fill: '#a8754a', shade: '#8a5a32' } as const;
const PLANK = { fill: '#f2c27a', shade: '#d99a4e' } as const;
const ROPE = '#f3d6a6';
const CREAM = '#fff8ec';

/* ------------------------------------------------------------- paper boat */

const SAIL = 'M17.8 38.6 L31 10.8 C31.4 9.9 32.6 9.9 33 10.8 L46.2 38.6 Z';
const HULL =
  'M7.6 34.4 C8.4 33.2 9.8 33 10.8 33.8 L17.4 39 H46.6 L53.2 33.8 C54.2 33 55.6 33.2 56.4 34.4 L47.6 49.2 C46.8 50.6 45.4 51.4 43.8 51.4 H20.2 C18.6 51.4 17.2 50.6 16.4 49.2 Z';
const RIPPLE =
  'M5.8 51.4 C8.6 48 12.8 47.8 15.8 50.4 C18.8 53 22.8 53 25.8 50.4 C28.8 47.8 33 47.8 36 50.4 C39 53 43 53 46 50.4 C49 47.8 53.2 48 56 50.6 C57.8 52.2 58.6 54 57.6 55.4 C56.8 56.6 55.4 57.2 53.6 57.2 H10.4 C8.6 57.2 7.2 56.6 6.4 55.4 C5.6 54.2 5.2 52.6 5.8 51.4 Z';

/** ⛵ A folded paper boat bobbing on a little ripple (a stream race, a puddle voyage). */
export function BoatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-7 32 42)">
        <Blob d={SAIL} fill={CREAM} shade="#ecd5ae" shadeD="M32 8 L48 38.6 H32 Z" />
        <Blob d={HULL} fill="#fff1dc" shade="#e8cda4" off={[-1.6, -2]}>
          <path d="M4 44 H60" stroke="#ff9aa2" strokeWidth={3.8} />
        </Blob>
        <Gloss x={25.8} y={27.4} rx={1.2} ry={4.6} rot={25} o={0.85} />
        <Gloss x={13.6} y={37.6} rx={2.4} ry={0.9} rot={38} o={0.8} />
      </g>
      <Blob d={RIPPLE} {...WATER} off={[-1.2, -1.6]}>
        <path d="M12.6 54.4 Q16 52.8 19.4 54.4 M40.6 54.4 Q44 52.8 47.4 54.4" fill="none" stroke="#c8ecfb" strokeWidth={1.5} strokeLinecap="round" />
      </Blob>
      <Twinkle x={52.6} y={14} s={4.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ swing */

/** A short branch, thick at its cut end (left), thinning toward the leafy tip. */
const BRANCH =
  'M9.8 16.8 C21.4 14.6 36.6 13.2 50.6 12.6 C53.6 12.5 54.2 16.4 51.2 16.8 C38.4 18.4 22.8 20.8 11.4 23.6 C8.6 24.3 6.6 22.4 7 19.9 C7.2 18.4 8.4 17.1 9.8 16.8 Z';
const SWING_LEAVES = [leaf(50.8, 14.6, -22, 8.4, 3), leaf(46.6, 15.4, 46, 8.6, 3), leaf(28, 16.4, -112, 7.6, 2.7)].join('');
const SWING_LEAVES_LIGHT = [leaf(41.4, 14.2, -66, 7.6, 2.8), leaf(13.4, 17.8, -128, 7, 2.6)].join('');

/** A plank swing mid-swing on two ropes, under a leafy branch (a garden afternoon, a gentle back and forth). */
export function SwingSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M11.6 41.4 C10 44.6 10 48.2 11.6 51.4 M7.4 43.4 C6.4 45.6 6.4 48 7.4 50.2" w={1.9} />
      <Tube d="M17.6 19.6 L24.3 49 M38 16.6 L45.4 49" w={4.2} fill={ROPE} edge={1.3} />
      <Blob d={BRANCH} {...BARK} off={[-0.8, -1.2]}>
        <ellipse cx={9.6} cy={20.2} rx={1.7} ry={2.6} fill="#e8c48e" transform="rotate(-12 9.6 20.2)" />
      </Blob>
      {/* where each rope is tied round the branch */}
      <Blob d={rrect(15.4, 15.4, 4.4, 7.6, 2) + rrect(35.8, 12.8, 4.4, 7.6, 2)} fill={ROPE} shade="#dcb683" off={[-0.6, -0.8]} sw={2} />
      <Blob d={SWING_LEAVES} {...LEAF} off={[-0.8, -1]} sw={2.2} />
      <Blob d={SWING_LEAVES_LIGHT} {...LEAF_LIGHT} off={[-0.8, -1]} sw={2.2} />
      <Blob d={rrect(18.2, 43.6, 31.4, 9, 3.8)} {...PLANK} shadeD="M10 48.4 H56 V60 H10 Z">
        <path d="M25 50.6 H33 M37.4 50.6 H42" stroke="#c98a48" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Gloss x={23.4} y={45.8} rx={2.6} ry={0.9} rot={0} o={0.85} />
      <Gloss x={18.6} y={17.6} rx={2.4} ry={0.8} rot={-10} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- sled */

const RUNNER = '#f2615a';
const DECK = 'M8.6 40 L15.6 30 H47.6 V33.6 L40.6 43.6 H8.6 Z';
const DECK_SIDE = 'M8.6 40 H40.6 L47.6 30 V33.6 L40.6 43.6 H8.6 Z';
const NEAR_RUNNER = 'M7 50.4 H38.6 C46.6 50.4 52.6 45.6 52.6 39.6 C52.6 35 49.2 32.4 45.8 33 C42.6 33.6 41.8 37.6 44.4 39.2';
const FAR_CURL = 'M45 37.6 C50.2 37 55.2 33.4 55.2 28.4 C55.2 25 52.8 23 50.4 23.4 C48.2 23.8 47.6 26.6 49.4 27.8';
/** The tow rope, tied to both front curls, in a loose loop. */
const TOW = 'M47.4 33.4 C40.4 26.6 40 14.6 46.4 11.6 C52.6 8.8 57.6 16 51.6 23.6';

/** 🛷 A little wooden sled with curled red runners and a tow rope (the snowy hill, a slide and a laugh). */
export function SledSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 30 40)">
        <Tube d={TOW} w={3.8} fill={ROPE} edge={1.2} />
        <Tube d={FAR_CURL} w={5.4} fill="#d8443f" />
        <Tube d="M14.4 43 V49 M34.4 43 V49" w={4.2} fill={RUNNER} />
        <Blob d={DECK} {...PLANK} shadeD={DECK_SIDE}>
          <path d="M10.9 36.7 H42.9 M13.3 33.3 H45.3" stroke="#d99a4e" strokeWidth={1.4} />
        </Blob>
        <Tube d={NEAR_RUNNER} w={5.8} fill={RUNNER} />
        <Gloss x={20.6} y={32.4} rx={3} ry={0.9} rot={0} o={0.8} />
      </g>
      <Twinkle x={13.4} y={16} s={4.4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- mitten */

const MITT =
  'M19 43.4 C18.2 40.6 17.6 38.8 16.4 37.4 C13.2 35.8 10.4 33.2 9.6 29.6 C9 26.6 10.8 24.4 13.4 24.6 C15.6 24.8 17.4 26.6 18.6 28.8 C18.4 25.2 18.4 21.6 18.6 19.2 C19.4 12.2 24.4 8.4 31.4 8.4 C38.6 8.4 44.2 12.6 44.8 20.4 C45.4 28 45 36 43.8 43.4 Z';

/** A six-armed knit snowflake, centred on (x, y). */
const flake = (x: number, y: number, r: number) => {
  const c = f(r * 0.866);
  const s = f(r * 0.5);
  return `M${x} ${f(y - r)}V${f(y + r)}M${f(x - c)} ${f(y - s)}L${f(x + c)} ${f(y + s)}M${f(x - c)} ${f(y + s)}L${f(x + c)} ${f(y - s)}`;
};

/** 🧤 One red knitted mitten with a snowflake and a ribbed cuff (cold hands, a snowball, winter walks). */
export function MittenSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-12 31 32)">
        <Blob d={MITT} fill="#f2615a" shade="#d8443f">
          <path d={flake(31.4, 24.6, 5.4)} fill="none" stroke="#fff1dc" strokeWidth={2} strokeLinecap="round" />
        </Blob>
        <Blob d={rrect(15.6, 41.4, 31.4, 14, 4.6)} fill={CREAM} shade="#ecd5ae" off={[-1.2, -1.6]}>
          <path d="M20.4 41 V56 M24.8 41 V56 M29.2 41 V56 M33.6 41 V56 M38 41 V56 M42.4 41 V56" stroke="#ead8b6" strokeWidth={1.6} />
        </Blob>
        <Gloss x={24} y={15.6} rx={3} ry={1.5} rot={-45} o={0.85} />
        <Gloss x={12.6} y={27.6} rx={0.9} ry={1.8} rot={30} o={0.8} />
      </g>
      <Twinkle x={52.4} y={13} s={4.4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- icicle */

const ICE = { fill: '#bde5fa', shade: '#7fc4ec' } as const;
/** One icicle hanging from `top`: `w` wide at the root, narrowing fast to a long point `len` below. */
const icicle = (x: number, top: number, len: number, w: number) => {
  const h = w / 2;
  return (
    `M${f(x - h)} ${f(top)}C${f(x - h)} ${f(top + len * 0.24)} ${f(x - h * 0.32)} ${f(top + len * 0.52)} ${f(x)} ${f(top + len)}` +
    `C${f(x + h * 0.32)} ${f(top + len * 0.52)} ${f(x + h)} ${f(top + len * 0.24)} ${f(x + h)} ${f(top)}Z`
  );
};
const ICICLES = [
  [13.8, 15.6, 7.6],
  [24.6, 24.6, 8.8],
  [36.2, 17.6, 8],
  [46.8, 11.4, 7],
] as const;
const ICE_TOP = 24.6;
const SNOW_CAP =
  'M8.4 21.2 C5.4 20.6 4.8 16.4 7.8 14.8 C9.6 11.2 14.6 10.6 17.6 12 C20.8 8.6 27.4 8.2 31 10.6 C34.6 8.2 41.4 8.4 44.6 11.6 C48 10.4 53 11.6 54.6 14.6 C58 15.4 59.2 19.4 56.4 21 C55 21.8 53.4 21.6 52.4 21.4 C51 25 46.8 25 46.4 21.8 C40 21.4 33 21.4 27 21.8 C26.4 24 23.4 24 22.8 21.8 C17.6 21.6 12.8 21.8 8.4 21.2 Z';

/** 🧊 Icicles under a snowy ledge, one drip about to fall (a frosty morning, the thaw). */
export function IcicleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ICICLES.map(([x, len, w]) => icicle(x, ICE_TOP, len + 2.4, w)).join('')} {...ICE} off={[-1.2, -0.6]}>
        <g stroke="#fff" strokeWidth={1.6} strokeLinecap="round">
          {ICICLES.map(([x, len, w]) => (
            <path key={x} d={`M${f(x - w * 0.2)} ${f(ICE_TOP + 4.4)} L${f(x - w * 0.12)} ${f(ICE_TOP + len * 0.5)}`} />
          ))}
        </g>
      </Blob>
      <Blob d={drop(24.6, 53.8, 3.2)} {...ICE} off={[-0.6, -0.8]} sw={1.9} />
      <Blob d={rrect(7.4, 17.6, 49.2, 9.4, 3.6)} {...BARK} off={[-1, -1.4]}>
        <path d="M13 24.4 H24 M30.6 23.8 H43" stroke="#8a5a32" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={SNOW_CAP} {...SNOW} off={[-1.2, -1.6]} />
      <Twinkle x={52.6} y={42} s={4.2} />
      <Gloss x={16.4} y={13.6} rx={2.6} ry={1.1} rot={-16} o={0.9} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- mug */

const MUG = 'M12.4 28 H45.6 C46.2 37.6 45.6 45 43.2 49.8 C41.2 54 36.8 56.2 29 56.2 C21.2 56.2 16.8 54 14.8 49.8 C12.4 45 11.8 37.6 12.4 28 Z';
const MINT = '#94d2bd';

/** ☕ A round mug of cocoa with a pink marshmallow (a cabin night, warming up after the snow). */
export function MugSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M21.6 20.4 C18.8 17 23.8 15 21.2 10.8" w={1.9} />
      <Line d="M38.6 17.6 C36 14.4 41 12.4 38.4 8.4" w={1.9} />
      <Tube d="M45 33.4 C54.2 31.6 55.6 45.4 44.2 46" w={5.6} fill="#c6ecdf" />
      <Blob d={MUG} fill={CREAM} shade="#ecd5ae">
        <path d="M11 43 Q29 48 47 43" fill="none" stroke={MINT} strokeWidth={4.4} />
        <path d="M11 37 Q29 41.4 47 37" fill="none" stroke={MINT} strokeWidth={1.6} />
      </Blob>
      <Blob d={ellipse(29, 28, 16.6, 4.2)} fill="#a8754a" shade="#7d5130" off={[0.8, 1]} sw={2.2} />
      <g transform="rotate(14 33.4 24.6)">
        <Blob d={rrect(28.6, 20, 9.6, 8.4, 2.8)} fill="#ffc2d4" shade="#f397b6" off={[-0.8, -1]} sw={2.1} />
      </g>
      <Gloss x={17.4} y={38.6} rx={1.5} ry={4.4} rot={8} o={0.8} />
      <Gloss x={30.4} y={21.4} rx={1.3} ry={0.8} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ scarf */

const KNIT = { fill: '#ff9aa2', shade: '#ef7480' } as const;
const TAIL_BACK = 'M20.6 26.4 L30 27.8 L25 49.4 L15 47.6 Z';
const TAIL_FRONT = 'M27.6 25.4 L37.4 24.8 L43.8 48.4 L34.4 50.6 Z';

/** 🧣 A cozy striped scarf, looped once, its fringed ends hanging (a frosty walk, bundling up). */
export function ScarfSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-7 32 32)">
        <Line d="M15.6 48.2 L14.6 53 M19 48.8 L18 53.6 M22.4 49.4 L21.4 54.2" w={2} />
        <Blob d={TAIL_BACK} {...KNIT} off={[-1, -1.3]}>
          <path d="M12 38.6 L34 43.6 M11 43.2 L33 48.2" stroke={CREAM} strokeWidth={3} />
        </Blob>
        <Blob d={ellipse(32, 19.6, 18.6, 10.8)} {...KNIT}>
          {/* the far side of the loop, seen through the neck hole */}
          <path d={ellipse(32, 17.8, 10.2, 4.4)} fill="#e0626f" stroke={INK} strokeWidth={2} />
          <path d="M16.4 25.4 Q32 31.6 47.6 25.4" fill="none" stroke="#ffc2c8" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
        <Line d="M35.6 51.2 L36.8 55.8 M39 50.4 L40.2 55 M42.4 49.6 L43.6 54.2" w={2} />
        <Blob d={TAIL_FRONT} {...KNIT} off={[-1, -1.3]}>
          <path d="M28 43 L48 37.6 M29.4 47.6 L49.4 42.2" stroke={CREAM} strokeWidth={3} />
        </Blob>
        <Gloss x={19.6} y={14.6} rx={3} ry={1.4} rot={-30} o={0.85} />
        <Gloss x={31.4} y={31.4} rx={0.9} ry={2.8} rot={-14} o={0.8} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------------- nest */

const TWIGS = { fill: '#c98f55', shade: '#a8754a' } as const;
const EGG = { fill: '#a6dcf6', shade: '#62bce8' } as const;
/** `n` points spaced evenly (by length) round the ellipse (cx, cy, rx, ry), clockwise from the left. */
const ringPoints = (cx: number, cy: number, rx: number, ry: number, n: number) => {
  const fine = Array.from({ length: 361 }, (_, i) => {
    const a = Math.PI + (i * Math.PI) / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as const;
  });
  const acc = [0];
  for (let i = 1; i < fine.length; i += 1) acc.push(acc[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
  const total = acc[acc.length - 1]!;
  return Array.from({ length: n }, (_, k) => fine[Math.max(0, acc.findIndex((v) => v >= (k * total) / n))]!);
};
/** The rim: a ring of small bumps, twiggy rather than smooth. */
const NEST_RIM = puffs(ringPoints(32, 33.2, 22.2, 7.6, 18).map(([x, y]) => [x, y, 3.6] as const));
/** The bowl's front: a smooth rim across the eggs and a lumpy, uneven underside. */
const NEST_FRONT = (() => {
  const n = 10;
  let d = 'M7.6 34 C14 40 22.6 42 32 42 C41.4 42 50 40 56.4 34';
  for (let i = 1; i <= n; i += 1) {
    const a = (i * Math.PI) / n;
    d += `A${i % 2 ? 4.4 : 5.8} ${i % 2 ? 4.4 : 5.8} 0 0 1 ${f(32 + Math.cos(a) * 24.4)} ${f(34 + Math.sin(a) * 21.4)}`;
  }
  return `${d}Z`;
})();
/** An egg standing on its round end: `rx` half width, `ry` half height. */
const egg = (cx: number, cy: number, rx: number, ry: number) =>
  `M${cx} ${cy - ry}C${f(cx + rx * 0.78)} ${cy - ry} ${cx + rx} ${f(cy - ry * 0.12)} ${cx + rx} ${f(cy + ry * 0.28)}` +
  `C${cx + rx} ${f(cy + ry * 0.78)} ${f(cx + rx * 0.56)} ${cy + ry} ${cx} ${cy + ry}` +
  `C${f(cx - rx * 0.56)} ${cy + ry} ${cx - rx} ${f(cy + ry * 0.78)} ${cx - rx} ${f(cy + ry * 0.28)}` +
  `C${cx - rx} ${f(cy - ry * 0.12)} ${f(cx - rx * 0.78)} ${cy - ry} ${cx} ${cy - ry}Z`;

/** 🪺 A woven twig nest holding three sky-blue eggs (spring, something new on the way). */
export function NestSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M13.4 31.4 L6.6 27.4 M50.6 30.4 L57.4 26.6 M41.6 27.6 L44.8 21.4 M49.6 47.6 L56.4 51" w={3} fill="#a8754a" edge={1.1} />
      <Blob d={NEST_RIM} {...TWIGS} off={[-1.4, -1.8]}>
        <path d="M10 31.4 C17 26.6 47 26.6 54 31.4" fill="none" stroke="#e3ad6e" strokeWidth={1.6} strokeLinecap="round" />
        <ellipse cx={32} cy={35} rx={18.6} ry={5.6} fill="#7a4c2a" />
      </Blob>
      <g transform="rotate(-16 22.6 32.4)">
        <Blob d={egg(22.6, 32.4, 5.8, 7.6)} {...EGG} off={[-1, -1.3]} sw={2.3} />
      </g>
      <g transform="rotate(16 41.4 32.4)">
        <Blob d={egg(41.4, 32.4, 5.8, 7.6)} {...EGG} off={[-1, -1.3]} sw={2.3} />
      </g>
      <Blob d={egg(32, 29.6, 6.4, 8.6)} {...EGG} off={[-1.1, -1.4]} sw={2.3}>
        <circle cx={34.6} cy={30.4} r={0.9} fill="#62bce8" />
        <circle cx={31.2} cy={34.2} r={0.7} fill="#62bce8" />
      </Blob>
      <Blob d={NEST_FRONT} {...TWIGS}>
        <g fill="none" strokeLinecap="round">
          <path d="M9.6 38.6 C17 45.4 27 48 37.4 47 M21.4 53 C31 55.4 43.4 52.4 51.4 44.6" stroke="#e3ad6e" strokeWidth={1.7} />
          <path d="M13.4 43.8 L21.6 39.4 M23.6 49.6 L33 43.2 M36.6 51 L44.6 43.8 M46.6 46.4 L52.8 39.2 M16.6 46.2 L25.8 49.4 M38.4 42.8 L47.4 46.8" stroke="#8a5a32" strokeWidth={1.5} />
        </g>
      </Blob>
      <Gloss x={27.2} y={24.8} rx={1.1} ry={2.2} rot={20} o={0.9} />
      <Gloss x={14.6} y={40.6} rx={2.4} ry={1} rot={34} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- fern */

type Pt = readonly [number, number];
/** The stem, a cubic from the root up into the coil. */
const STEM: readonly [Pt, Pt, Pt, Pt] = [
  [17.4, 56.6],
  [17.8, 45.6],
  [22.4, 30],
  [31.2, 19.6],
];
const bez = (t: number, i: 0 | 1) => {
  const u = 1 - t;
  const [a, b, c, d] = STEM;
  return u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i];
};
const bezSlope = (t: number, i: 0 | 1) => {
  const u = 1 - t;
  const [a, b, c, d] = STEM;
  return 3 * u * u * (b[i] - a[i]) + 6 * u * t * (c[i] - b[i]) + 3 * t * t * (d[i] - c[i]);
};
/** The fiddlehead: from the stem's end, round clockwise and inward (one turn and a bit). */
const COIL = (() => {
  const [cx, cy] = [42.2, 19.6];
  const pts: string[] = [];
  for (let i = 1; i <= 28; i += 1) {
    const k = i / 28;
    const a = ((180 + k * 420) * Math.PI) / 180;
    const r = 11 - k * 7.6;
    pts.push(`L${f(cx + Math.cos(a) * r)} ${f(cy + Math.sin(a) * r)}`);
  }
  return pts.join('');
})();
const FROND = `M${STEM[0][0]} ${STEM[0][1]}C${STEM[1].join(' ')} ${STEM[2].join(' ')} ${STEM[3].join(' ')}${COIL}`;
/** Leaflets in pairs along the stem, smaller toward the coil: [left side, right side]. */
const PINNAE = (() => {
  const sides: [string, string] = ['', ''];
  const pairs = [
    [0.12, 12.4],
    [0.3, 11.4],
    [0.48, 10],
    [0.66, 8.4],
    [0.82, 6.6],
  ] as const;
  for (const [t, len] of pairs) {
    const x = bez(t, 0);
    const y = bez(t, 1);
    const up = (Math.atan2(bezSlope(t, 1), bezSlope(t, 0)) * 180) / Math.PI;
    sides[0] += leaf(x, y, up - 64, len, len * 0.27);
    sides[1] += leaf(x, y, up + 64, len, len * 0.27);
  }
  return sides;
})();

/** 🌿 A fern frond unrolling its fiddlehead (the woodland path, slowly growing). */
export function FernSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={PINNAE[0]} {...LEAF_LIGHT} off={[-0.8, -1]} sw={2.2} />
      <Blob d={PINNAE[1]} {...LEAF} off={[-0.8, -1]} sw={2.2} />
      <Tube d={FROND} w={5} fill="#7bb84c" edge={1.5} />
      <Twinkle x={52.6} y={42} s={4.2} />
      <Gloss x={36.6} y={11.6} rx={2.2} ry={0.9} rot={-30} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- footprints */

const SNOW_PATCH =
  'M7.2 39.7 C6.4 33.4 11 28.3 17.4 27.2 C21.8 22.1 31 20.2 38.4 22.1 C46.4 21 55.4 25 56.8 32.3 C58 38.9 53.6 45 45.8 46.3 C40.4 51 28.6 52.1 21.2 49.6 C13.6 49.9 8 45.9 7.2 39.7 Z';
/** One rounded footprint (a sole and a heel in one bean), centred on (x, y), toes along `rot`. */
const footprint = (x: number, y: number, rot: number, s: number) => {
  const a = (rot * Math.PI) / 180;
  const c = Math.cos(a);
  const n = Math.sin(a);
  const P = (u: number, v: number) => `${f(x + (u * c - v * n) * s)} ${f(y + (u * n + v * c) * s)}`;
  return (
    `M${P(-6, 0)}C${P(-6, -1.9)} ${P(-4.6, -2.3)} ${P(-3.4, -2.1)}C${P(-2.2, -1.9)} ${P(-1.4, -1.4)} ${P(-0.4, -2)}` +
    `C${P(1, -2.9)} ${P(5.6, -3.2)} ${P(5.8, 0)}C${P(5.6, 3.2)} ${P(1, 2.9)} ${P(-0.4, 2)}` +
    `C${P(-1.4, 1.4)} ${P(-2.2, 1.9)} ${P(-3.4, 2.1)}C${P(-4.6, 2.3)} ${P(-6, 1.9)} ${P(-6, 0)}Z`
  );
};
/** Four steps along a gently curving trail (lower left to the right), left foot and right foot in turn. */
const PRINTS = (() => {
  const [a, c, b] = [
    [18.4, 42],
    [29, 29.6],
    [48, 30.6],
  ] as const;
  let d = '';
  for (let i = 0; i < 4; i += 1) {
    const t = i / 3;
    const u = 1 - t;
    const x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0];
    const y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1];
    const tx = 2 * u * (c[0] - a[0]) + 2 * t * (b[0] - c[0]);
    const ty = 2 * u * (c[1] - a[1]) + 2 * t * (b[1] - c[1]);
    const len = Math.hypot(tx, ty);
    const side = i % 2 ? 2.6 : -2.6;
    d += footprint(x - (ty / len) * side, y + (tx / len) * side, (Math.atan2(ty, tx) * 180) / Math.PI, 0.8);
  }
  return d;
})();

/** 👣 Footprints across a patch of fresh snow (someone small came this way). */
export function FootprintsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={tuft(51.4, 25, 1)} {...LEAF} off={[-0.6, -0.8]} sw={2} />
      <Blob d={SNOW_PATCH} {...SNOW} off={[-0.8, -2]}>
        {/* each print is a dip: its upper-left wall in shadow, the floor lit */}
        <Blob d={PRINTS} fill="#a6bce8" shade="#5f80c6" off={[0.8, 0.9]} sw={0} />
      </Blob>
      <Blob d={tuft(13.4, 52, 1)} {...LEAF} off={[-0.6, -0.8]} sw={2} />
      <Twinkle x={14.4} y={15.6} s={4.2} />
      <Gloss x={21.6} y={29.8} rx={3.2} ry={1.2} rot={-20} o={0.9} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- breeze */

const GUSTS = [
  ['M7.6 24 C15.6 24 22.4 20.2 31.2 20.2 C39.6 20.2 44.8 22.4 48.8 19 C52.6 15.8 50.8 9.8 46.2 10.2 C42.6 10.6 41.8 15 44.8 16.2', '#cfeafb'],
  ['M7 35.8 C17.6 32.8 26.6 38 37.4 35.6 C44.6 34 52 35 54.4 40.4 C56.4 45 52.6 49 48.6 47.4 C45.6 46.2 45.8 42 49 41.8', CREAM],
  ['M39.4 53 C32 55 23.6 54 19 50.6 C15.6 48 16.6 43.8 20.2 44.2 C23 44.6 23.4 47.8 21 48.6', '#cfeafb'],
] as const;

/** 🌬️ Wind ribbons curling round, carrying one small leaf (a deep breath, fresh air, a breeze). */
export function BreezeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {GUSTS.map(([d, fill]) => (
        <Tube key={d} d={d} w={5.6} fill={fill} edge={1.6} />
      ))}
      <Tube d="M18.4 32.4 L15.6 34.2" w={3} fill="#5f9e3e" edge={1} />
      <Blob d={leaf(18, 32.6, -24, 12.4, 3.6)} {...LEAF} off={[-0.8, -1]} sw={2.2}>
        <path d={midrib(18, 32.6, -24, 12.4, 0.6)} fill="none" stroke="#5f9e3e" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Gloss x={22} y={29} rx={2} ry={0.9} rot={-24} o={0.85} />
      <Gloss x={14} y={23} rx={2.2} ry={0.7} rot={-4} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- hammock */

const SLING = 'M18.8 30.4 C24.8 37.2 39.2 37.2 45.2 30.4 C43.4 42.6 38.2 48.8 32 48.8 C25.8 48.8 20.6 42.6 18.8 30.4 Z';
/** The two little trees: trunks, leafy tops and the grass at their feet (each pair drawn as one shape). */
const TRUNKS = rrect(10, 16, 7, 38.4, 3.4) + rrect(47, 16, 7, 38.4, 3.4);
const TREETOPS =
  puffs([
    [9, 15.4, 4],
    [11.6, 10, 4.4],
    [17, 10.6, 4],
    [18, 16, 3.6],
    [13.6, 18.6, 3.8],
  ]) +
  puffs([
    [50.4, 18.6, 3.8],
    [46, 16, 3.6],
    [47, 10.6, 4],
    [52.4, 10, 4.4],
    [55, 15.4, 4],
  ]);
const ROOT_TUFTS = tuft(13.4, 56.4, 1) + tuft(50.6, 56.4, 1);

/** A striped hammock slung between two little trees, a pillow in it (a rest, a lazy afternoon). */
export function HammockSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={TRUNKS} {...BARK} off={[-1.2, -0.6]} sw={2.4} />
      <Blob d={ROOT_TUFTS} {...LEAF} off={[-0.6, -0.8]} sw={2} />
      <Blob d={TREETOPS} {...LEAF} off={[-1.2, -1.6]} />
      <Line d="M19.2 30.8 L16 27 M44.8 30.8 L48 27" w={2} />
      <g transform="rotate(-22 25.6 30.6)">
        <Blob d={rrect(19.8, 26.6, 11.6, 8, 3.4)} fill="#ffc2d4" shade="#f397b6" off={[-0.8, -1]} sw={2.2} />
      </g>
      <Blob d={SLING} {...WATER}>
        <path d="M24.4 28 L26.2 52 M30.4 28 L31 52 M36.4 28 L35.8 52 M42.2 28 L40.2 52" stroke={CREAM} strokeWidth={3.2} />
      </Blob>
      <Gloss x={11.6} y={11.6} rx={2} ry={1} rot={-35} o={0.85} />
      <Gloss x={23.4} y={35.6} rx={2.2} ry={0.9} rot={36} o={0.8} />
    </Sticker>
  );
}

/** Keyed by StorySticker (story.tsx). */
export const STORY_MORE = {
  boat: BoatSticker,
  swing: SwingSticker,
  sled: SledSticker,
  mitten: MittenSticker,
  icicle: IcicleSticker,
  mug: MugSticker,
  scarf: ScarfSticker,
  nest: NestSticker,
  fern: FernSticker,
  footprints: FootprintsSticker,
  breeze: BreezeSticker,
  hammock: HammockSticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
