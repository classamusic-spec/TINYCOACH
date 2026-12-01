/**
 * Daily find art, part B: paper star, fan shell, heart pebble, conker, teaspoon, spool, ticket stub, toy block,
 * spinning top, moss ball, fossil, moonstone, bottle cap, sunflower seed, paperclip heart, bottle with a note,
 * wooden whistle and star anise. Every find a trip brings home (rules/finds.ts) has one drawn sticker; the
 * Curiosity cabinet and the find card draw them through FIND_STICKERS (finds.tsx). Asset names: ui__sticker__find-{key}.
 */
import type { FindId } from '@/game/rules/finds';
import {
  Blob,
  Detail,
  Gloss,
  INK,
  Sticker,
  Tube,
  circle,
  crescent,
  ellipse,
  leaf,
  puffs,
  rrect,
  sparkle,
  useSvgId,
  type StickerComponent,
  type StickerProps,
} from './core';

const f = (n: number) => Number(n.toFixed(2));
const rad = (deg: number) => (deg * Math.PI) / 180;

/** A little twinkle beside a find (its own small shape, so it gets the die-cut rim). */
const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;

/**
 * The shade offset for a Blob drawn inside a group turned by `angle` degrees: (dx, dy) is the offset wanted on the
 * sticker (up and left, so the shade shows toward the lower right), turned back into the group's frame.
 */
const offIn = (angle: number, dx = -2.4, dy = -3): readonly [number, number] => {
  const c = Math.cos(rad(angle));
  const s = Math.sin(rad(angle));
  return [f(dx * c + dy * s), f(dy * c - dx * s)];
};

/** A plump n-point star with rounded points (`round`) and inner corners (`inner`). */
function roundStar(cx: number, cy: number, R: number, r: number, n = 5, rot = -90, round = 3.2, inner = 1.4): string {
  const pts = Array.from({ length: n * 2 }, (_, i) => {
    const a = rad(rot + (i * 180) / n);
    const rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
  });
  let d = '';
  pts.forEach(([x, y], i) => {
    const [px, py] = pts[(i + pts.length - 1) % pts.length]!;
    const [nx, ny] = pts[(i + 1) % pts.length]!;
    const t = i % 2 ? inner : round;
    const l1 = Math.hypot(px - x, py - y);
    const l2 = Math.hypot(nx - x, ny - y);
    d += `${i ? 'L' : 'M'}${f(x + ((px - x) / l1) * t)} ${f(y + ((py - y) / l1) * t)}Q${f(x)} ${f(y)} ${f(x + ((nx - x) / l2) * t)} ${f(y + ((ny - y) / l2) * t)}`;
  });
  return `${d}Z`;
}

/** The kit's plump heart (motifsTreats): lobes at `top`, half width `w`, the tip `tip`·w below the lobes. */
function heart(cx: number, top: number, w: number, tip = 1.78): string {
  const P = (u: number, v: number) => `${f(cx + u * w)} ${f(top + v * w)}`;
  return (
    `M${P(0, tip)}C${P(-0.52, tip - 0.32)} ${P(-1.03, tip - 0.68)} ${P(-1.03, 0.6)}` +
    `C${P(-1.03, 0.24)} ${P(-0.75, 0)} ${P(-0.43, 0)}C${P(-0.22, 0)} ${P(-0.07, 0.11)} ${P(0, 0.27)}` +
    `C${P(0.07, 0.11)} ${P(0.22, 0)} ${P(0.43, 0)}C${P(0.75, 0)} ${P(1.03, 0.24)} ${P(1.03, 0.6)}` +
    `C${P(1.03, tip - 0.68)} ${P(0.52, tip - 0.32)} ${P(0, tip)}Z`
  );
}

/** An ellipse turned by `rot` degrees, as one closed path. */
function oval(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const dx = Math.cos(rad(rot)) * rx;
  const dy = Math.sin(rad(rot)) * rx;
  return `M${f(cx - dx)} ${f(cy - dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx + dx)} ${f(cy + dy)}A${rx} ${ry} ${rot} 1 0 ${f(cx - dx)} ${f(cy - dy)}Z`;
}

/* ------------------------------------------------------------- paper star */

const STAR_X = 32;
const STAR_Y = 34.6;
const STAR_ROT = -98;
const STAR_R = 24.5;
const STAR_IN = 14;
const STAR_PTS = Array.from({ length: 10 }, (_, i) => {
  const a = rad(STAR_ROT + i * 36);
  const rr = i % 2 ? STAR_IN : STAR_R;
  return [STAR_X + Math.cos(a) * rr, STAR_Y + Math.sin(a) * rr] as const;
});
/** The folds: a ridge runs down every point; the half of each point turned from the light is a shade deeper. */
const STAR_FOLDS = [0, 2, 4, 6, 8]
  .flatMap((i) => {
    const [tx, ty] = STAR_PTS[i]!;
    const ux = tx - STAR_X;
    const uy = ty - STAR_Y;
    return [i + 9, i + 1].map((j) => {
      const [vx, vy] = STAR_PTS[j % 10]!;
      const wx = vx - STAR_X;
      const wy = vy - STAR_Y;
      const k = (wx * ux + wy * uy) / (ux * ux + uy * uy);
      const away = -(wx - k * ux) - (wy - k * uy) < 0;
      return away ? `M${STAR_X} ${STAR_Y}L${f(tx)} ${f(ty)}L${f(vx)} ${f(vy)}Z` : '';
    });
  })
  .join('');

/** A puffy origami lucky star, folded from a pink paper strip. */
export function PaperStarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={roundStar(STAR_X, STAR_Y, STAR_R, STAR_IN, 5, STAR_ROT, 4.2, 2.6)} fill="#ffc4d6" shade="#f398b7" off={[-1.6, -2]}>
        <path d={STAR_FOLDS} fill="#f8a9c4" />
      </Blob>
      <Gloss x={24.6} y={29} rx={3} ry={1.6} rot={-40} />
      <Twinkle x={50.5} y={9.5} s={4.4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- fan shell */

const FAN_X = 32;
const FAN_Y = 45.5;
const FAN_R = 28.5;
const FAN_N = 7;
const fanAt = (i: number, r: number) => {
  const a = rad(-146 + (i * 112) / FAN_N);
  return `${f(FAN_X + Math.cos(a) * r)} ${f(FAN_Y + Math.sin(a) * r)}`;
};
/** The fan: straight sides down to the hinge, a scalloped edge (one bump per rib). */
const FAN = `M${FAN_X} ${FAN_Y}L${fanAt(0, FAN_R)}${Array.from({ length: FAN_N }, (_, i) => `A4.8 4.8 0 0 1 ${fanAt(i + 1, FAN_R)}`).join('')}Z`;
const FAN_GROOVES = Array.from({ length: FAN_N - 1 }, (_, i) => `M${fanAt(i + 1, 9)}L${fanAt(i + 1, FAN_R)}`).join('');
/** The two little ears either side of the hinge: a short band, a touch narrower at the hinge line. */
const FAN_EARS = 'M22.6 42.4 H41.4 Q43.2 42.4 42.7 44.1 L41.6 47.4 Q41.2 48.6 39.9 48.6 H24.1 Q22.8 48.6 22.4 47.4 L21.3 44.1 Q20.8 42.4 22.6 42.4 Z';
const SHELL_TILT = -8;

/** A scallop: a ridged fan with two little ears at the hinge. */
export function FanShellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${SHELL_TILT} 32 34)`}>
        <Blob d={FAN_EARS} fill="#ffc29c" shade="#f39b74" off={offIn(SHELL_TILT, -1, -1.2)} sw={2.3}>
          <path d="M24.8 44.6 L25.6 47 M39.2 44.6 L38.4 47" stroke="#ec9670" strokeWidth={1.3} strokeLinecap="round" />
        </Blob>
        <Blob d={FAN} fill="#ffd3b4" shade="#f6a982" off={offIn(SHELL_TILT)}>
          <path d={`M${fanAt(0, 19)}A19 19 0 0 1 ${fanAt(FAN_N, 19)}`} fill="none" stroke="#ffe3cc" strokeWidth={2.4} />
          <path d={FAN_GROOVES} fill="none" stroke="#ec9670" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
        <Gloss x={20} y={27.5} rx={3.2} ry={1.7} rot={-50} />
      </g>
      <Twinkle x={52.5} y={50} s={4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------- heart pebble */

/** A plump, pebble-soft heart: a shallow notch, round lobes, a blunt tip that leans a little. */
const PEBBLE_HEART =
  'M31.4 19.6 C34.4 14.2 40.8 12 46.4 12.9 C52.8 14 56.6 19.6 56.1 26.6 C55.6 34.4 49.8 41.2 43.2 46.4 C39.6 49.3 36.6 51.9 34 53.6 C32.6 54.5 30.8 54.4 29.6 53.5 C26.4 51.2 23.2 48.6 19.6 45.6 C13 40.1 8.3 33.6 8.1 26.4 C7.9 19.8 11.7 14.5 17.4 13.5 C23.1 12.5 28.7 14.6 31.4 19.6 Z';
/** Stone freckles: darker flecks and a few pale grains. */
const PEBBLE_FLECKS = [
  [41, 36.6, 1.2],
  [23.4, 40.2, 1],
  [45.6, 24.4, 0.9],
  [31.2, 45.4, 0.9],
  [16.4, 34.6, 0.8],
  [35.6, 22.6, 0.8],
] as const;

/** A smooth heart-shaped stone, rosy grey and freckled, warm from the sun. */
export function HeartPebbleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-10 32 34)">
        <Blob d={PEBBLE_HEART} fill="#dcc8c4" shade="#b89e9f" off={offIn(-10, -2.6, -3.2)}>
          <g fill="#a98c8e">
            {PEBBLE_FLECKS.map(([x, y, r]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
            ))}
          </g>
          <g fill="#f4ebe8">
            <circle cx={36.4} cy={30.4} r={1} />
            <circle cx={27.4} cy={36} r={0.8} />
            <circle cx={47.6} cy={31.6} r={0.8} />
          </g>
        </Blob>
        <Gloss x={19} y={22.5} rx={4.2} ry={2.2} rot={-40} o={0.7} />
        <Gloss x={13.4} y={29.6} rx={1.1} ry={1.1} o={0.6} />
      </g>
      <Twinkle x={52.5} y={51.5} s={4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- conker */

/** Round as a giggle, a touch narrower at the top where the pale patch sits. */
const CONKER =
  'M30.5 11.2 C38.5 10.8 46.5 15.4 50.8 23 C53.6 28 55 34.4 54 40.4 C52.4 49.6 43.4 55.8 32 55.8 C20.6 55.8 11.6 49.6 10 40.4 C9 34.4 10.6 27.8 13.6 22.8 C17.8 15.6 23.6 11.6 30.5 11.2 Z';
const CONKER_TILT = -12;

/** A polished horse chestnut: glossy mahogany with its pale patch on top. */
export function ConkerSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${CONKER_TILT} 32 34)`}>
        <Blob d={CONKER} fill="#c4693e" shade="#984729" off={offIn(CONKER_TILT, -2.8, -3.4)}>
          <ellipse cx={31.4} cy={15.6} rx={16} ry={9.6} fill="#ecd3a6" stroke="#d6b07a" strokeWidth={1.4} />
          <g fill="#d2aa74">
            <circle cx={25.6} cy={17} r={0.9} />
            <circle cx={32.4} cy={19.8} r={0.9} />
            <circle cx={37.8} cy={15.8} r={0.9} />
          </g>
          {/* the polished grain */}
          <path d="M13.6 42 C16.8 49.4 23.6 53.4 32 53.6 M45.6 30 C48.4 34 49.4 38.6 48.6 43" fill="none" stroke="#d6845a" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
        <Gloss x={18} y={35} rx={2.6} ry={6} rot={18} o={0.9} />
        <Gloss x={22.6} y={45.8} rx={1.3} ry={1.3} o={0.8} />
      </g>
      <Twinkle x={52} y={12.5} s={4.4} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- teaspoon */

const SILVER = { fill: '#dedcf3', shade: '#b1add9' } as const;
const SPOON_TILT = -45;

/** A tiny silver teaspoon with a pink heart on the end of its handle. */
export function TeaspoonSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`translate(20 45) rotate(${SPOON_TILT})`}>
        <Blob d="M8 -2.7 C16 -2.3 24.5 -3.1 33.6 -3.7 V3.7 C24.5 3.1 16 2.3 8 2.7 Z" {...SILVER} off={offIn(SPOON_TILT, -0.8, -1)} sw={2.3}>
          <path d="M13 -0.8 H31" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.85} />
        </Blob>
        <g transform="translate(39.8 0) rotate(90)">
          <Blob d={heart(0, -5.2, 6.2, 1.7)} fill="#ffa3bd" shade="#f07ba0" off={offIn(SPOON_TILT + 90, -1, -1.2)} sw={2.3} />
        </g>
        <Blob d={ellipse(0, 0, 11.6, 8.4)} {...SILVER} off={offIn(SPOON_TILT, -1.6, -2)}>
          <ellipse cx={0.9} cy={0.5} rx={8.6} ry={5.8} fill="#c8c4ea" />
          <ellipse cx={2} cy={1.3} rx={6.4} ry={4} fill="#d6d3f0" />
          <path d="M-1.5 4.6 Q4.6 4.2 7.4 0.4" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.85} />
        </Blob>
        <Gloss x={-1} y={-5.4} rx={3} ry={1.2} rot={0} o={0.9} />
      </g>
      <Twinkle x={13.5} y={17} s={4.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ spool */

const WOOD = { fill: '#efbf82', shade: '#cf9455' } as const;
const THREAD = { fill: '#a3e4c8', shade: '#69c2a0' } as const;
/** A round wooden flange seen a little from above: its top face at `y`, 4 units thick. */
const flange = (y: number) => `M12.5 ${y}A17 5.2 0 0 1 46.5 ${y}V${y + 4}A17 5.2 0 0 1 12.5 ${y + 4}Z`;
const SPOOL_TILT = 6;

/** A wooden spool of mint thread, its loose end hanging down in a curl. */
export function SpoolSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${SPOOL_TILT} 32 34)`}>
        <Tube
          d="M40.5 30.5 C46.5 30.4 51 33.6 51.4 39 C51.7 43.4 49.6 46.4 51.4 49.6 C53 52.4 57 51.8 57.2 49 C57.4 46.8 55 46 53.8 47.4"
          w={4.2}
          fill={THREAD.fill}
          edge={1.2}
        />
        <Blob d={flange(45.5)} {...WOOD} off={offIn(SPOOL_TILT, -1, -1.4)} sw={2.4}>
          <path d="M12.5 45.5 A17 5.2 0 0 0 46.5 45.5" fill="none" stroke="#cf9455" strokeWidth={1.4} />
        </Blob>
        <Blob d="M17 18 H42 V45.5 A12.5 3.8 0 0 1 17 45.5 Z" {...THREAD} off={offIn(SPOOL_TILT, -2, -2.2)}>
          <g fill="none" stroke="#69c2a0" strokeWidth={1.4}>
            {[24.5, 29.5, 34.5, 39.5].map((y) => (
              <path key={y} d={`M17 ${y}A12.5 3.8 0 0 0 42 ${y}`} />
            ))}
          </g>
        </Blob>
        <Blob d={flange(14)} {...WOOD} off={offIn(SPOOL_TILT, -1, -1.4)} sw={2.4}>
          <ellipse cx={29.5} cy={14} rx={17} ry={5.2} fill="#f9dcae" stroke="#cf9455" strokeWidth={1.4} />
          <ellipse cx={29.5} cy={14} rx={3.4} ry={1.4} fill="#8a5a32" />
        </Blob>
        <Gloss x={21} y={33} rx={1.4} ry={4.2} rot={0} o={0.7} />
        <Gloss x={19.6} y={12.6} rx={2.6} ry={1.1} rot={-6} o={0.85} />
      </g>
    </Sticker>
  );
}

/* ----------------------------------------------------------------- ticket */

const TICKET =
  'M14 18.5 H38 A3.2 3.2 0 0 0 44.4 18.5 H50 A4 4 0 0 0 54 22.5 V41.5 A4 4 0 0 0 50 45.5 H44.4 A3.2 3.2 0 0 0 38 45.5 H14 A4 4 0 0 0 10 41.5 V22.5 A4 4 0 0 0 14 18.5 Z';
const TICKET_TILT = -12;

/** A cream ticket stub (admit one, to anywhere): notched corners, a perforation, a coral star. */
export function TicketSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${TICKET_TILT} 32 32)`}>
        <Blob d={TICKET} fill="#fff1dc" shade="#efd3a9" off={offIn(TICKET_TILT, -1.8, -2.2)}>
          <rect x={41.2} y={14} width={16} height={36} fill="#ffb4a6" opacity={0.55} />
          <path d="M41.2 22.6 V41.4" stroke="#e9a594" strokeWidth={1.6} strokeDasharray="2 2.2" />
          <rect x={14} y={22.4} width={23.4} height={19.2} rx={2.4} fill="none" stroke="#f0cf9f" strokeWidth={1.3} />
          <path d={roundStar(25.7, 32.4, 7.4, 3.6, 5, -90, 1.4, 0.6)} fill="#ff8a80" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
        </Blob>
        <Gloss x={16.5} y={23} rx={2.6} ry={1.2} rot={-20} o={0.85} />
      </g>
      <Twinkle x={13.5} y={12.5} s={4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- toy block */

const BLOCK_FRONT = 'M11 25 H40 V54 H11 Z';
const BLOCK_TOP = 'M11 25 L23.5 14.5 H52.5 L40 25 Z';
const BLOCK_SIDE = 'M40 25 L52.5 14.5 V43.5 L40 54 Z';

/** A wooden toy block: three painted faces, a raised star on the front. */
export function ToyBlockSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BLOCK_TOP} fill="#ffe792" shade="#f6cf5c" off={[-1, -1.2]} />
      <Blob d={BLOCK_SIDE} fill="#ff9ea6" shade="#ec7480" off={[-1.6, -2]} />
      <Blob d={BLOCK_FRONT} fill="#93d5f4" shade="#5fb8e4" off={[-1.8, -2.2]}>
        <path d="M13.4 51.5 V27.4 H37.6" fill="none" stroke="#c6eafb" strokeWidth={1.6} strokeLinecap="round" />
        <path d={roundStar(26.4, 41.6, 9.6, 4.7, 5, -90, 1.8, 0.8)} fill="#4fa9d9" />
        <path d={roundStar(25.5, 40.4, 9.6, 4.7, 5, -90, 1.8, 0.8)} fill="#fff6d6" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      </Blob>
      <Gloss x={30} y={19.6} rx={3} ry={1.1} rot={-18} o={0.8} />
      <Gloss x={16.6} y={30.6} rx={2.4} ry={1.2} rot={-30} o={0.75} />
      <Twinkle x={11.5} y={12.5} s={4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------- spinning top */

const TOP_BODY =
  'M32 19.5 C44.5 19.5 54.5 23.5 54.5 30 C54.5 37.5 44 46 35.6 51.8 C33.4 53.3 30.6 53.3 28.4 51.8 C20 46 9.5 37.5 9.5 30 C9.5 23.5 19.5 19.5 32 19.5 Z';
const TOP_TILT = 12;

/** A wooden spinning top with painted stripes, leaning a little. */
export function SpinningTopSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${TOP_TILT} 32 34)`}>
        <Blob d="M28.6 50 L32 57 L35.4 50 Z" fill="#a8754a" sw={2.3} />
        <Blob d={TOP_BODY} fill="#ffe3a3" shade="#f2b55f" off={offIn(TOP_TILT)}>
          <path d="M8 32.6 Q32 43 56 32.6" fill="none" stroke="#ff8b8b" strokeWidth={4.6} />
          <path d="M15 41.4 Q32 49.6 49 41.4" fill="none" stroke="#7cc8f0" strokeWidth={3.4} />
          <path d="M9.6 30 Q32 38.6 54.4 30" fill="none" stroke="#e9a85a" strokeWidth={1.4} />
        </Blob>
        <Blob d={rrect(28.6, 9, 6.8, 17.5, 3.4)} fill="#dea062" shade="#b97a3e" off={offIn(TOP_TILT, -0.8, -1)} sw={2.4} />
        <Gloss x={20} y={25} rx={3.4} ry={1.6} rot={-14} o={0.85} />
        <Gloss x={30.4} y={12.6} rx={0.9} ry={2} rot={0} o={0.8} />
      </g>
    </Sticker>
  );
}

/* -------------------------------------------------------------- moss ball */

const MOSS_R = [6.2, 5.5, 6, 5.4, 6.3, 5.6, 6.1, 5.5, 6.2, 5.8, 5.5, 6.1, 5.7];
const MOSS = puffs(
  MOSS_R.map((r, i) => {
    const a = rad(-90 + (i * 360) / MOSS_R.length);
    return [32 + Math.cos(a) * 16.8, 33.5 + Math.sin(a) * 16.8, r] as const;
  }),
);
/** A little curl of moss fuzz. */
const tuft = (x: number, y: number) => `M${f(x - 2.3)} ${f(y + 0.8)}Q${f(x - 1.2)} ${f(y - 1.6)} ${x} ${y}Q${f(x + 1.2)} ${f(y - 1.6)} ${f(x + 2.3)} ${f(y + 0.8)}`;
const MOSS_LIGHT = [
  [22, 24],
  [31, 19.5],
  [17.5, 33],
  [26.5, 30],
  [38.5, 25.5],
].map(([x, y]) => tuft(x!, y!)).join('');
const MOSS_DARK = [
  [40, 42],
  [31.5, 47],
  [46, 34],
  [24, 43.5],
].map(([x, y]) => tuft(x!, y!)).join('');

/** A soft green ball of moss (a marimo), fuzzy all round. */
export function MossBallSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={MOSS} fill="#88c55c" shade="#5d9b3f" off={[-2.6, -3.2]}>
        <path d={MOSS_LIGHT} fill="none" stroke="#bfe593" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
        <path d={MOSS_DARK} fill="none" stroke="#4e8a35" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      </Blob>
      <Gloss x={21.5} y={21} rx={3.4} ry={1.8} rot={-40} o={0.6} />
      <Twinkle x={52} y={11} s={4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- fossil */

/** A chunk of sandy stone, a little chipped. */
const ROCK =
  'M8.6 31 C9.2 22.6 15.4 16.4 24.4 14.6 L38.4 12.9 C47.6 12.2 55.2 18.6 55.6 27.6 C55.9 33.6 54 37.8 54.9 42.8 C56 49.2 50 54.6 42 55 L22.4 55.4 C13.8 55.4 8.2 49.2 8.5 41.2 Z';
const AMMO_X = 30.4;
const AMMO_Y = 33.4;
const AMMO_R = 13.6;
/** The suture spiral: its radius after turning `t` degrees in from the rim (each whorl 2.2× the next one in). */
const ammoR = (t: number) => AMMO_R * 2.2 ** (-t / 360);
const ammoAt = (t: number, r: number) => `${f(AMMO_X + Math.cos(rad(-100 + t)) * r)} ${f(AMMO_Y + Math.sin(rad(-100 + t)) * r)}`;
const AMMO_SPIRAL = `M${Array.from({ length: 84 }, (_, i) => ammoAt(i * 10, ammoR(i * 10))).join('L')}`;
const AMMO_RIBS = Array.from({ length: 15 }, (_, i) => 24 * i + 4)
  .flatMap((t) => {
    const out: string[] = [];
    if (AMMO_R - ammoR(t) > 2.6) out.push(`M${ammoAt(t, ammoR(t) + 0.7)}L${ammoAt(t, AMMO_R - 0.6)}`);
    if (ammoR(t) - ammoR(t + 360) > 2.6) out.push(`M${ammoAt(t, ammoR(t + 360) + 0.6)}L${ammoAt(t, ammoR(t) - 0.6)}`);
    return out;
  })
  .join('');

/** An ammonite: a ribbed spiral from long, long ago, set in a sandy stone. */
export function FossilSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ROCK} fill="#dccfb6" shade="#bba98a" off={[-2.4, -3]}>
        <path d="M47.4 44.2 L50.8 46.8 L50.2 50.4 M13.4 45.4 Q16.4 48 20 47.6" fill="none" stroke="#bfae90" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
        <g fill="#c4b393">
          <circle cx={48.6} cy={24.6} r={1.1} />
          <circle cx={45.2} cy={51} r={0.9} />
          <circle cx={13.8} cy={30.4} r={0.9} />
        </g>
      </Blob>
      <Blob d={circle(AMMO_X, AMMO_Y, AMMO_R)} fill="#f2d7a2" shade="#d9aa66" off={[-1.4, -1.7]} sw={2.2}>
        <path d={AMMO_RIBS} stroke="#c3925a" strokeWidth={1.3} strokeLinecap="round" />
        <path d={AMMO_SPIRAL} fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
      </Blob>
      <Gloss x={15.6} y={24.4} rx={2.6} ry={1.3} rot={-40} o={0.8} />
      <Gloss x={23.4} y={24.4} rx={2} ry={1.1} rot={-40} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- moonstone */

/** A milky moonstone cabochon with a blue-lilac glow and a moon-shaped gleam. */
export function MoonstoneSticker(p: StickerProps) {
  const sheen = useSvgId('moonstone');
  return (
    <Sticker {...p}>
      <Blob d={oval(32, 34, 21.5, 17, -18)} fill="#e4e7fa" shade="#b7bde8" off={[-2.4, -3]}>
        <defs>
          <radialGradient id={sheen}>
            <stop offset="0" stopColor="#93b0f4" />
            <stop offset="0.5" stopColor="#b3a6ee" stopOpacity="0.75" />
            <stop offset="1" stopColor="#d7c4f7" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx={35} cy={33.4} rx={15} ry={11.4} transform="rotate(-18 35 33.4)" fill={`url(#${sheen})`} />
        {/* the light that gathers in the rim opposite the gloss */}
        <path d="M29.6 49.2 C39.4 49.6 49.4 44.6 51.6 35.8" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
      </Blob>
      <Detail>
        {/* a moon-shaped gleam */}
        <path d={crescent(22.2, 27.2, 7, 3, 6.2, 40)} fill="#fff" />
      </Detail>
      <Twinkle x={51.5} y={13} s={4.6} />
      <Twinkle x={12} y={51} s={3.2} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- bottle cap */

const CAP_X = 32;
const CAP_Y = 33.5;
const CAP_N = 18;
const capAt = (deg: number, r: number) => `${f(CAP_X + Math.cos(rad(deg)) * r)} ${f(CAP_Y + Math.sin(rad(deg)) * r)}`;
const CAP = `M${capAt(-90, 19.8)}${Array.from({ length: CAP_N }, (_, i) => `Q${capAt(-90 + ((i + 0.5) * 360) / CAP_N, 25)} ${capAt(-90 + ((i + 1) * 360) / CAP_N, 19.8)}`).join('')}Z`;
const CAP_CRIMPS = Array.from({ length: CAP_N }, (_, i) => `M${capAt(-90 + (i * 360) / CAP_N, 15.8)}L${capAt(-90 + (i * 360) / CAP_N, 19.4)}`).join('');

/** A crinkly crown bottle cap, teal, with a star in the middle. */
export function BottleCapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={CAP} fill="#55c3ba" shade="#33a29a" off={[-2, -2.5]}>
        <path d={CAP_CRIMPS} stroke="#2f958e" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Blob d={circle(CAP_X, CAP_Y, 14.6)} fill="#86d9d0" shade="#62c7bd" off={[-1.2, -1.5]} sw={1.9}>
        <path d={roundStar(CAP_X, CAP_Y + 0.6, 8.4, 4.1, 5, -98, 1.6, 0.7)} fill="#ffe27a" stroke={INK} strokeWidth={1.5} strokeLinejoin="round" />
      </Blob>
      <Gloss x={23} y={24.4} rx={3.2} ry={1.6} rot={-40} />
      <Twinkle x={53} y={11} s={4.2} />
    </Sticker>
  );
}

/* --------------------------------------------------------- sunflower seed */

/**
 * A striped seed `k` times the big one's size, centred near (0, 0): its point at the bottom, its broad end up (it's
 * drawn in a turned group). Two bold cream stripes either side of a fine one down the middle.
 */
const seed = (k: number) => {
  const P = (x: number, y: number) => `${f(x * k)} ${f(y * k)}`;
  return {
    shell: `M${P(0, 17)}C${P(4.2, 12)} ${P(8, 3.5)} ${P(8, -4)}C${P(8, -11.4)} ${P(4.4, -16)} ${P(0, -16)}C${P(-4.4, -16)} ${P(-8, -11.4)} ${P(-8, -4)}C${P(-8, 3.5)} ${P(-4.2, 12)} ${P(0, 17)}Z`,
    stripes: `M${P(-4.2, 10.4)}C${P(-6.2, 4)} ${P(-6.4, -4.6)} ${P(-4.4, -11.8)}M${P(4.4, 10)}C${P(6.4, 3.6)} ${P(6.6, -4.6)} ${P(4.6, -11.8)}`,
    middle: `M${P(0.2, 14.2)}C${P(0.8, 5)} ${P(0.8, -6)} ${P(0.2, -14.6)}`,
  };
};
const SEED_BIG = seed(1.1);
const SEED_SMALL = seed(0.8);

function Seed({ x, y, rot, s }: { x: number; y: number; rot: number; s: ReturnType<typeof seed> }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <Blob d={s.shell} fill="#56657b" shade="#3d495d" off={offIn(rot, -1.8, -2.3)}>
        <g fill="none" stroke="#f2ead8" strokeLinecap="round">
          <path d={s.stripes} strokeWidth={2} />
          <path d={s.middle} strokeWidth={1.3} />
        </g>
      </Blob>
    </g>
  );
}

/** A sunflower seed in its striped shell, a smaller one tumbled behind it. */
export function SunflowerSeedSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Seed x={20.5} y={27.5} rot={22} s={SEED_SMALL} />
      <Seed x={36} y={35.5} rot={36} s={SEED_BIG} />
      <Gloss x={39.4} y={26.8} rx={1.1} ry={3.4} rot={36} o={0.75} />
      <Twinkle x={52} y={12} s={4.2} />
    </Sticker>
  );
}

/* -------------------------------------------------------- paperclip heart */

/** The big heart (lobes at y 11.5, tip at y 52.5) and the little heart inside it, sharing its tip. */
const CLIP_TIP = 52.5;
const clipOut = (u: number, v: number) => `${f(32 + u * 20.5)} ${f(11.5 + v * 20.5)}`;
const clipIn = (u: number, v: number) => `${f(32 + u * 11)} ${f(23 + v * 11)}`;
const CLIP_T = (CLIP_TIP - 23) / 11;
/**
 * One wire, like a paperclip's two loops: from a free end at the little heart's notch, round its left lobe down to
 * the shared tip, a hairpin up round the big heart, a hairpin at the tip again, then up round the little heart's
 * right lobe to the other free end.
 */
const CLIP =
  `M${clipIn(-0.1, 0.14)}C${clipIn(-0.14, 0.04)} ${clipIn(-0.25, 0)} ${clipIn(-0.43, 0)}` +
  `C${clipIn(-0.75, 0)} ${clipIn(-1.03, 0.24)} ${clipIn(-1.03, 0.6)}C${clipIn(-1.03, CLIP_T - 0.68)} ${clipIn(-0.52, CLIP_T - 0.32)} ${clipIn(0, CLIP_T)}` +
  `C${clipOut(-0.52, 1.68)} ${clipOut(-1.03, 1.32)} ${clipOut(-1.03, 0.6)}C${clipOut(-1.03, 0.24)} ${clipOut(-0.75, 0)} ${clipOut(-0.43, 0)}` +
  `C${clipOut(-0.22, 0)} ${clipOut(-0.07, 0.11)} ${clipOut(0, 0.27)}C${clipOut(0.07, 0.11)} ${clipOut(0.22, 0)} ${clipOut(0.43, 0)}` +
  `C${clipOut(0.75, 0)} ${clipOut(1.03, 0.24)} ${clipOut(1.03, 0.6)}C${clipOut(1.03, 1.32)} ${clipOut(0.52, 1.68)} ${clipOut(0, 2)}` +
  `C${clipIn(0.52, CLIP_T - 0.32)} ${clipIn(1.03, CLIP_T - 0.68)} ${clipIn(1.03, 0.6)}C${clipIn(1.03, 0.24)} ${clipIn(0.75, 0)} ${clipIn(0.43, 0)}` +
  `C${clipIn(0.25, 0)} ${clipIn(0.14, 0.04)} ${clipIn(0.1, 0.14)}`;

/** A pink paperclip someone bent into a heart (on a cream die-cut, so the wire stays crisp on dark tiles). */
export function PaperclipHeartSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 33)">
        <Blob d={heart(32, 11.5, 20.5, 2)} fill="#fff8ec" sw={0} />
        <Tube d={CLIP} w={4.8} fill="#ff94ab" edge={1.35} />
        <Detail>
          <path d="M11.9 18.8 Q13.2 15.7 16 13.7" fill="none" stroke="#fff" strokeWidth={1.3} strokeLinecap="round" opacity={0.95} />
        </Detail>
      </g>
      <Twinkle x={52.5} y={51} s={4} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- message bottle */

const BOTTLE_TILT = -36;
const GLASS = 'M-14 -11 H4 C9 -11 10.5 -4.4 14 -4.4 H20 V4.4 H14 C10.5 4.4 9 11 4 11 H-14 Q-20 11 -20 5 V-5 Q-20 -11 -14 -11 Z';

/** A little glass bottle, corked, with a rolled note inside tied with a ribbon. */
export function MessageBottleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`translate(30.5 34.5) rotate(${BOTTLE_TILT})`}>
        <Blob d={rrect(21.8, -3.8, 6.8, 7.6, 2)} fill="#dba66b" shade="#b9864a" off={offIn(BOTTLE_TILT, -0.8, -1)} sw={2.3} />
        <Blob d={GLASS} fill="#d4f2ee" shade="#a6dcd4" off={offIn(BOTTLE_TILT, -2, -2.6)}>
          <rect x={-14.5} y={-4.4} width={17} height={8.8} rx={1.4} fill="#fff4da" stroke="#d9b77c" strokeWidth={1.2} />
          <ellipse cx={-14.5} cy={0} rx={1.6} ry={4.4} fill="#f0dcae" stroke="#d9b77c" strokeWidth={1.2} />
          <rect x={-6.6} y={-4.6} width={2.6} height={9.2} fill="#ff8fb0" />
          <path d="M-16 -7.6 H2" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" opacity={0.85} />
        </Blob>
        <Blob d={rrect(19.2, -5.6, 3.4, 11.2, 1.6)} fill="#bfe9e2" shade="#9dd6cd" off={offIn(BOTTLE_TILT, -0.5, -0.7)} sw={2.2} />
        <Gloss x={15.6} y={-2.2} rx={1.8} ry={0.8} rot={0} o={0.85} />
      </g>
      <Twinkle x={13} y={14} s={4.2} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- whistle */

const WHISTLE = 'M13 21 H39 A13.5 13.5 0 1 1 25.96 31 H13 Q9 31 9 27 V25 Q9 21 13 21 Z';
const WHISTLE_TILT = -8;

/** A little wooden whistle on a cord loop (it sounds like a sleepy bird). */
export function WhistleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${WHISTLE_TILT} 32 34)`}>
        <Tube d="M47 26.5 C48.5 17 57.5 14 57.6 21 C57.7 26 52.5 28.6 48.6 28" w={3.8} fill="#ff8f8f" edge={1.1} />
        <Blob d={WHISTLE} fill="#f4c27c" shade="#da9850" off={offIn(WHISTLE_TILT)}>
          <rect x={15} y={19} width={2.6} height={14} fill="#e3a865" />
          <circle cx={39} cy={34.5} r={7.4} fill="none" stroke="#e3a865" strokeWidth={1.5} />
          <rect x={26.6} y={21.4} width={8.4} height={4.2} rx={1.6} fill="#7a4a2a" stroke={INK} strokeWidth={1.2} />
        </Blob>
        <Gloss x={20.5} y={24.6} rx={2.8} ry={1.1} rot={-6} o={0.85} />
        <Gloss x={31.6} y={33} rx={1.3} ry={3.4} rot={20} o={0.7} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------- star anise */

const ANISE_X = 32;
const ANISE_Y = 33.5;
const ANISE_ROT = -100;
/** Local (u along the pod, v across it) points on pod `i`. */
const podAt = (i: number) => {
  const a = rad(ANISE_ROT + i * 45);
  const c = Math.cos(a);
  const s = Math.sin(a);
  return (u: number, v: number) => `${f(ANISE_X + u * c - v * s)} ${f(ANISE_Y + u * s + v * c)}`;
};
const ANISE = (() => {
  let d = `M${podAt(0)(7.4, -3.06)}`;
  for (let i = 0; i < 8; i += 1) {
    const P = podAt(i);
    d += `C${P(10, -5.2)} ${P(18, -4.6)} ${P(23, 0)}C${P(18, 4.6)} ${P(10, 5.2)} ${P(7.4, 3.06)}`;
  }
  return `${d}Z`;
})();
const ANISE_SEAMS = Array.from({ length: 8 }, (_, i) => `M${podAt(i)(9.5, 0)}L${podAt(i)(19.5, 0)}`).join('');
/** The pods split open far enough to show a seed. */
const ANISE_SEEDED = [1, 4, 6];

/** A star anise: eight plump pods round a middle, a glossy seed peeking from three. */
export function StarAniseSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ANISE} fill="#c9844b" shade="#9b582e" off={[-2, -2.5]}>
        <path d={ANISE_SEAMS} stroke="#82492a" strokeWidth={1.5} strokeLinecap="round" />
        {ANISE_SEEDED.map((i) => (
          <g key={i} transform={`rotate(${ANISE_ROT + i * 45} ${ANISE_X} ${ANISE_Y})`}>
            <path d={leaf(ANISE_X + 9, ANISE_Y, 0, 11.5, 2.7)} fill="#6e3b20" />
            <ellipse cx={ANISE_X + 14.8} cy={ANISE_Y} rx={3.4} ry={2} fill="#f0b46a" stroke={INK} strokeWidth={1.1} />
            <circle cx={ANISE_X + 13.8} cy={ANISE_Y - 0.7} r={0.7} fill="#fff" />
          </g>
        ))}
        <circle cx={ANISE_X} cy={ANISE_Y} r={3.4} fill="#a5653a" stroke={INK} strokeWidth={1.4} />
      </Blob>
      <Gloss x={22} y={24.5} rx={2.6} ry={1.3} rot={-40} o={0.8} />
    </Sticker>
  );
}

/** Keyed by FindId (rules/finds.ts). */
export const FIND_ART_B = {
  'paper-star': PaperStarSticker,
  'fan-shell': FanShellSticker,
  'heart-pebble': HeartPebbleSticker,
  conker: ConkerSticker,
  teaspoon: TeaspoonSticker,
  spool: SpoolSticker,
  ticket: TicketSticker,
  'toy-block': ToyBlockSticker,
  'spinning-top': SpinningTopSticker,
  'moss-ball': MossBallSticker,
  fossil: FossilSticker,
  moonstone: MoonstoneSticker,
  'bottle-cap': BottleCapSticker,
  'sunflower-seed': SunflowerSeedSticker,
  'paperclip-heart': PaperclipHeartSticker,
  'message-bottle': MessageBottleSticker,
  whistle: WhistleSticker,
  'star-anise': StarAniseSticker,
} as const satisfies Partial<Record<FindId, StickerComponent>>;
