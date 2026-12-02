/**
 * Habit icons, part 6: parts of the day and helpers (sun behind a cloud, sunrise, leaves on the wind, card box,
 * ladder, kitchen timer). Moon, sun, tulip and the autumn leaf reuse the postcard motifs (habits.tsx).
 * Asset names: ui__habit__{name}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, leaf, midrib, puffs, rrect, type StickerProps } from './core';
import { softStar } from './motifsNight';
import { BuddyFace, Twinkle } from './habitsKit';

/* ------------------------------------------------- sun behind a cloud */

const CLOUD = puffs([
  [21.5, 47, 6.5],
  [27.5, 38, 8],
  [38.5, 32.5, 10],
  [49.5, 37.5, 8],
  [54, 46, 6],
  [45, 51, 7],
  [31, 51.5, 7],
]);

export function SunCloudSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={softStar(25, 25, 19, 14, 8, -90, 4, 1.6)} fill="#ffb347" shade="#f3962c" off={[-1.2, -1.6]} />
      <Blob d={circle(25, 25, 12.5)} fill="#ffd23f" shade="#f5b829" off={[-1.4, -1.8]} sw={2.4} />
      <BuddyFace x={23.5} y={23.5} r={8.4} />
      <Blob d={CLOUD} fill="#ffffff" shade="#dfe7f5" off={[-1.8, -2.2]} />
      <Gloss x={19} y={18.6} rx={2.6} ry={1.4} rot={-40} />
      <Gloss x={33} y={29.6} rx={2.8} ry={1.5} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- sunrise */

/** Five short rays over the horizon (none below it): rounded wedges from the sun's rim. */
const DAWN_RAYS = [-166, -128, -90, -52, -14]
  .map((deg) => {
    const P = (a: number, r: number) => {
      const t = (a * Math.PI) / 180;
      return `${(32 + Math.cos(t) * r).toFixed(2)} ${(40 + Math.sin(t) * r).toFixed(2)}`;
    };
    return `M${P(deg - 11, 15)}L${P(deg, 24.5)}L${P(deg + 11, 15)}Z`;
  })
  .join('');
const SEA = 'M5 40.5 H59 V50.5 C59 53.5 56.5 56 53.5 56 H10.5 C7.5 56 5 53.5 5 50.5 Z';

export function SunriseSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={DAWN_RAYS} fill="#ffb347" shade="#f3962c" off={[-0.8, -1]} sw={2.4} />
      <Blob d={circle(32, 40, 14.5)} fill="#ffd23f" shade="#f5b829" off={[-1.4, -1.8]} />
      <BuddyFace x={32} y={33} r={8.6} eyes="happy" />
      <Blob d={SEA} fill="#8fd3f4" shade="#4fb3e8" off={[-1.6, -2]}>
        <path d="M23 45.5 H41 M26.5 50 H37.5 M29.5 54 H34.5" stroke="#ffe27a" strokeWidth={2.2} strokeLinecap="round" />
        <path d="M9.5 46.5 H15 M49 46.5 H54.5" stroke="#c4ebfb" strokeWidth={1.8} strokeLinecap="round" />
      </Blob>
      <Gloss x={26} y={30.4} rx={2.6} ry={1.4} rot={-36} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------- leaves on the wind */

const LEAVES: readonly (readonly [number, number, number, number, number, string, string])[] = [
  [9, 33, -32, 23, 6.2, '#8cc65a', '#5f9e3e'],
  [31.5, 19, -22, 21, 5.6, '#b4e07c', '#7bc043'],
];

export function WindLeavesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M6 47 C16 50 26 47.5 34 41.5 C40 37 46.5 36.5 49.5 39.5 C52 42 50 45.6 47 44.6" w={2.4} />
      <Line d="M24 55 C32 55.5 40 53.5 46 50" w={2.2} />
      {LEAVES.map(([x, y, a, len, w, fill, shade]) => (
        <Blob key={x} d={leaf(x, y, a, len, w)} fill={fill} shade={shade} off={[-1, -1.4]} sw={2.4}>
          <path d={midrib(x, y, a, len, 0.8)} fill="none" stroke={shade} strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
      ))}
      <Gloss x={15.6} y={26.4} rx={2.6} ry={1.2} rot={-32} o={0.8} />
      <Gloss x={37.6} y={14.2} rx={2.4} ry={1} rot={-22} o={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- card box */

export function CardBoxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(31, 10.5, 9, 6, 2)} fill="#ff9fbb" shade="#f06a92" off={[-0.4, -0.6]} sw={2.2} />
      <Blob d={rrect(13, 14, 30, 18, 2.6)} fill="#fff6e4" shade="#efe0c4" off={[-0.8, -1]} sw={2.4} />
      <Blob d={rrect(24, 15.5, 9, 6, 2)} fill="#8fd3f4" shade="#4fb3e8" off={[-0.4, -0.6]} sw={2.2} />
      <Blob d={rrect(21, 19, 30, 14, 2.6)} fill="#fffaf0" shade="#efe0c4" off={[-0.8, -1]} sw={2.4} />
      <Blob d={rrect(8, 27.5, 48, 28, 5)} fill="#c3a6f0" shade="#a587e0" off={[-1.6, -2]}>
        <rect x={22.5} y={35.5} width={19} height={8.5} rx={2.2} fill="#fff8ec" stroke="#244b3a" strokeWidth={1.3} />
        <path d="M26.5 39.8 H37.5" stroke="#cfdcea" strokeWidth={1.4} strokeLinecap="round" />
        <rect x={27.5} y={47} width={9} height={3} rx={1.5} fill="#8f72d6" />
      </Blob>
      <Gloss x={13} y={34} rx={1.1} ry={3.4} rot={0} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- ladder */

const RUNGS = [16, 27, 38, 49] as const;
const railX = (y: number) => 18.5 + ((57 - y) / 49) * 6;

export function LadderSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {RUNGS.map((y) => (
        <Tube key={y} d={`M${railX(y).toFixed(2)} ${y} H${(railX(y) + 20).toFixed(2)}`} w={4.6} fill="#f0c48a" />
      ))}
      <Tube d="M18.5 57 L24.5 8" w={5.6} fill="#e0a463" />
      <Tube d="M38.5 57 L44.5 8" w={5.6} fill="#e0a463" />
      <Twinkle x={53} y={11} s={5.4} fill="#ffe27a" />
      <Twinkle x={56} y={25} s={3} />
      <Gloss x={21.6} y={30} rx={0.7} ry={6} rot={7} o={0.75} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- kitchen timer */

/** A point on a circle, `deg` clockwise from 3 o'clock. */
const at = (cx: number, cy: number, r: number, deg: number) => {
  const t = (deg * Math.PI) / 180;
  return [cx + Math.cos(t) * r, cy + Math.sin(t) * r] as const;
};
const f = (n: number) => n.toFixed(2);
/** The time left: a soft wedge from 12 o'clock round to 4. */
const LEFT = (() => {
  const [x0, y0] = at(32, 37, 15, -90);
  const [x1, y1] = at(32, 37, 15, 30);
  return `M32 37 L${f(x0)} ${f(y0)} A15 15 0 0 1 ${f(x1)} ${f(y1)} Z`;
})();
const TICKS = [-90, 0, 90, 180]
  .map((deg) => {
    const [a, b] = at(32, 37, 11.6, deg);
    const [c, d] = at(32, 37, 13.6, deg);
    return `M${f(a)} ${f(b)} L${f(c)} ${f(d)}`;
  })
  .join(' ');
const [HX, HY] = at(32, 37, 10.5, 30);

/** Tasks batch (2026-12-01): "Set a 10-minute timer for one task". */
export function TimerSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(27, 6.5, 10, 7.5, 2.4)} fill="#ff9fbb" shade="#f06a92" off={[-0.5, -0.7]} sw={2.4} />
      <Blob d={circle(32, 37, 21.5)} fill="#ffa07c" shade="#ef7c55" off={[-1.6, -2]} />
      <Blob d={circle(32, 37, 15.5)} fill="#fffaf0" shade="#efe5d1" off={[-0.8, -1]} sw={2.2}>
        <path d={LEFT} fill="#c9ec8a" />
        <path d={TICKS} stroke="#9fb2c4" strokeWidth={1.7} strokeLinecap="round" />
      </Blob>
      <Detail>
        <path d={`M32 37 L${f(HX)} ${f(HY)}`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        <circle cx={32} cy={37} r={2.3} fill={INK} />
      </Detail>
      <Gloss x={18.6} y={26} rx={2.8} ry={1.4} rot={-42} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const MORE_ICONS = {
  '🌤️': { label: 'Sun and cloud', Art: SunCloudSticker },
  '🌅': { label: 'Sunrise', Art: SunriseSticker },
  '🍃': { label: 'Leaves', Art: WindLeavesSticker },
  '🗃️': { label: 'Card box', Art: CardBoxSticker },
  '🪜': { label: 'Ladder', Art: LadderSticker },
  '⏲️': { label: 'Timer', Art: TimerSticker },
} as const;
