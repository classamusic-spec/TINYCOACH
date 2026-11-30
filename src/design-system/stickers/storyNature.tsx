/**
 * Story stickers, part 3: weather and the outdoors (a far mountain, a rain cloud, a thirsty tomato, leaves on the
 * breeze, a pine, a hollow log, a sunrise, a snowflake, a snowman and a puff of golden pollen). Asset names:
 * ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, leaf, midrib, poly, puffs, rrect, star, type StickerComponent, type StickerProps } from './core';
import { CritterFace } from './motifsCritters';
import { TinyFace } from './motifsNight';
import { Twinkle } from './storyMagic';
import { drop } from './storyThings';

const RAIN = { fill: '#8fd3f4', shade: '#4fb3e8' } as const;
const GRASS = { fill: '#8cc65a', shade: '#6aa84a' } as const;

/* --------------------------------------------------------------- mountain */

const PEAK_BACK = 'M29.6 51 L41.4 24.6 C42.8 21.6 46.2 21.6 47.6 24.6 L58.4 51 Z';
const PEAK_FRONT = 'M6.6 52 L21.8 17.4 C23.3 14.4 26.7 14.4 28.2 17.4 L45 52 Z';
const HILLS = 'M5.6 52.6 C5.6 46.6 13.4 43.4 22 45.4 C30 41.4 42 41.8 49.6 44.8 C55 43.6 58.4 46.6 58.4 51 C58.4 54.2 56.4 56 53.6 56 H9.2 C6.8 56 5.6 54.8 5.6 52.6 Z';

/** ⛰️ The far hill (or a snowy mountain): a dotted trail up the front peak and a little flag on top. */
export function MountainSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M25 15.8 V6.6" w={1.8} />
      <Blob d="M25.2 6.6 L32.2 9 L25.2 11.6 Z" fill="#ff8fb0" sw={1.7} />
      <Blob d={PEAK_BACK} fill="#bcd3ef" shade="#93b3dc" off={[-1.6, -2]}>
        <path d="M36.8 35.4 L41.4 24.6 C42.8 21.6 46.2 21.6 47.6 24.6 L52.2 35.4 Q49.6 32.6 47.4 35 Q44.6 31.8 42 35 Q39.4 32.6 36.8 35.4 Z" fill="#fff" />
      </Blob>
      <Blob d={PEAK_FRONT} fill="#9fc2ea" shade="#7099cf">
        <path d="M14.8 31.4 L21.8 17.4 C23.3 14.4 26.7 14.4 28.2 17.4 L35.2 31.4 Q32.2 28.4 29.6 31 Q26.8 27.6 24 31 Q21 28 18.4 31 Q16.8 29.4 14.8 31.4 Z" fill="#fff" />
        <path d="M30.6 51 L19.6 44.2 L29.4 38.4 L22.4 33.6" fill="none" stroke="#fff8ec" strokeWidth={2} strokeDasharray="0.1 3.4" strokeLinecap="round" />
      </Blob>
      <Blob d={HILLS} {...GRASS} off={[-1.4, -1.8]}>
        <path d="M10 50 Q17 47.2 24 48" fill="none" stroke="#b4e07c" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={18.4} y={25.6} rx={1.2} ry={3.6} rot={26} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- rain cloud */

const RAIN_CLOUD = puffs([
  [13.6, 30, 7],
  [20.6, 21.4, 8.8],
  [32, 16, 10.6],
  [43.6, 21, 8.8],
  [49.8, 30, 6.6],
  [40.6, 34.6, 7.4],
  [24.4, 35, 7.4],
]);

/** 🌧️ A soft grey cloud with three raindrops racing down. */
export function RainCloudSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={drop(20, 47.4, 5.2)} {...RAIN} off={[-0.7, -0.9]} sw={2.1} />
      <Blob d={drop(32, 51, 5.2)} {...RAIN} off={[-0.7, -0.9]} sw={2.1} />
      <Blob d={drop(44, 47.4, 5.2)} {...RAIN} off={[-0.7, -0.9]} sw={2.1} />
      <Blob d={RAIN_CLOUD} fill="#eef2fb" shade="#c8d4ea" />
      <TinyFace x={32} y={27.6} gap={5} />
      <Gloss x={24.6} y={17.6} rx={3.4} ry={1.8} rot={-35} o={0.95} />
      <Gloss x={17.6} y={45.2} rx={0.9} ry={1.5} rot={20} o={0.85} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- tomato */

const TOMATO =
  'M32 56 C20.4 56 11.5 48.4 11.5 38 C11.5 28.4 19 22 26.6 22.4 C28.8 22.5 30.5 23.3 32 24.3 C33.5 23.3 35.2 22.5 37.4 22.4 C45 22 52.5 28.4 52.5 38 C52.5 48.4 43.6 56 32 56 Z';

/** 🍅 A greenhouse tomato that says it's thirsty. */
export function TomatoSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 24 C32 18.6 33.4 15.4 36.6 13.4" w={4} fill="#6aa84a" />
      <Blob d={TOMATO} fill="#f2615a" shade="#d8443f" />
      <Blob d={star(32, 25, 11.4, 4.4, 5, -90)} fill="#7bc043" shade="#5a9a35" off={[-0.8, -1]} sw={2.2} />
      <CritterFace x={32} y={40} gap={8.4} />
      <Blob d={drop(51.6, 15.6, 5)} {...RAIN} off={[-0.6, -0.8]} sw={1.9} />
      <Gloss x={18.6} y={33.4} rx={2.2} ry={4} rot={28} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- leaves */

/** 🍃 Two leaves on the breeze (a gentle week, fresh air, flying on leaf wings). */
export function LeavesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={leaf(30.4, 12.4, 24, 25.6, 6.2)} fill="#b4e07c" shade="#8cc65a" off={[-1, -1.2]} sw={2.3}>
        <path d={midrib(30.4, 12.4, 24, 25.6, 0.8)} fill="none" stroke="#8cc65a" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Tube d="M8.4 47.4 L4.6 50.6" w={3.6} fill="#6aa84a" />
      <Blob d={leaf(8, 47, -28, 35, 8.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1.4, -1.8]}>
        <path d={midrib(8, 47, -28, 35, 1.2)} fill="none" stroke="#5f9e3e" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={19.6} y={36.4} rx={3.4} ry={1.6} rot={-28} o={0.8} />
      <Gloss x={36.6} y={15.6} rx={2.4} ry={1.1} rot={24} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- pine */

/** Three tiers on a stub trunk (places.tsx draws the same tree inside its badges). */
function pine(cx: number, top: number, bottom: number, w: number): string {
  const H = bottom - top;
  const y1 = top + H * 0.4;
  const y2 = top + H * 0.7;
  const P = (x: number, y: number) => `${(cx + x * w).toFixed(2)} ${y.toFixed(2)}`;
  return `M${P(0, top)}L${P(0.55, y1)}L${P(0.3, y1)}L${P(0.82, y2)}L${P(0.5, y2)}L${P(1, bottom)}L${P(-1, bottom)}L${P(-0.5, y2)}L${P(-0.82, y2)}L${P(-0.3, y1)}L${P(-0.55, y1)}Z`;
}

/** 🌲 A woodland pine, with a drifting spore twinkle. */
export function PineSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(28.6, 45.6, 6.8, 10.8, 2)} fill="#a8754a" shade="#8a5a32" off={[-0.8, -0.6]} sw={2.3} />
      <Blob d={pine(32, 6.4, 49.4, 21.6)} fill="#5cb87a" shade="#3f9a5f">
        <g fill="none" stroke="#8fdca4" strokeWidth={1.6} strokeLinecap="round">
          <path d="M25.4 24.2 Q28.6 22.6 31 23.4" />
          <path d="M19.4 37.2 Q23.4 35.4 26.6 36.2" />
        </g>
      </Blob>
      <Twinkle x={52.4} y={15.6} s={4.4} fill="#c8f5e2" />
      <Twinkle x={11.6} y={23} s={3.2} fill="#c8f5e2" />
      <Gloss x={27} y={15} rx={1} ry={3.2} rot={30} o={0.8} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- log */

const LOG = 'M16 27.6 H46 C52.4 27.6 56.6 33 56.6 39.4 C56.6 45.8 52.4 51.2 46 51.2 H16 Z';

/** 🪵 A hollow log (it smelled like rain), a sprout on top. */
export function LogSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M39 28.6 C39 24.4 39.4 21.8 40.6 19.6" w={3.4} fill="#8cc65a" />
      <Blob d={leaf(40.2, 20.4, -152, 9, 2.8)} fill="#b4e07c" shade="#8cc65a" off={[-0.6, -0.8]} sw={2} />
      <Blob d={leaf(41, 20, -30, 9, 2.8)} fill="#b4e07c" shade="#8cc65a" off={[-0.6, -0.8]} sw={2} />
      <Blob d={LOG} fill="#b5824f" shade="#8f6038">
        <g fill="none" stroke="#8f6038" strokeWidth={1.6} strokeLinecap="round">
          <path d="M25 32.6 H39.6 M29.6 39.6 H49 M23.4 46.4 H37.4" />
        </g>
        <path d="M28 27.6 C30 30.4 34 31 37 29.6 C40 28.4 44 28.6 46 27.6 Z" fill="#8cc65a" />
      </Blob>
      <Blob d={rrect(8, 27.6, 16, 23.6, 8)} fill="#f3d6a6" shade="#ddb67d" off={[-1, -1.2]}>
        <path d="M16 31.6 C19.6 31.6 21.4 35.4 21.4 39.4 C21.4 43.4 19.6 47.2 16 47.2 C12.4 47.2 10.6 43.4 10.6 39.4 C10.6 35.4 12.4 31.6 16 31.6 Z" fill="none" stroke="#c99a5e" strokeWidth={1.4} />
        <ellipse cx={16} cy={39.4} rx={2.9} ry={4.4} fill="#6b4428" />
      </Blob>
      <Gloss x={30.6} y={31.2} rx={3.6} ry={1} rot={0} o={0.6} />
      <Gloss x={11.6} y={32} rx={1} ry={2.4} rot={10} o={0.75} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- sunrise */

const SUN_AT = [32, 40] as const;
const RAY_ANGLES = [-160, -130, -105, -75, -50, -20];
const HORIZON =
  'M6.4 46.8 C13.6 42.4 22.4 42.8 32 45.6 C41.6 42.8 50.4 42.4 57.6 46.8 V51 C57.6 54.2 55.6 56.2 52.4 56.2 H11.6 C8.4 56.2 6.4 54.2 6.4 51 Z';
/**
 * One ray along `a` degrees: a plump triangle whose base corners (`u0` out, ±`w` across) sit just under the sun's
 * edge, so a wide, orange ray shows beyond it (a wedge from the centre showed mostly ink).
 */
const ray = (cx: number, cy: number, a: number, u0: number, u1: number, w: number) => {
  const t = (a * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  const P = (u: number, v: number) => `${(cx + u * c - v * s).toFixed(2)} ${(cy + u * s + v * c).toFixed(2)}`;
  return `M${P(u0, -w)}L${P(u1, 0)}L${P(u0, w)}Z`;
};

/** 🌅 The sun coming up over the hill (golden hour, good morning). */
export function SunriseSticker(p: StickerProps) {
  const [cx, cy] = SUN_AT;
  return (
    <Sticker {...p}>
      {RAY_ANGLES.map((a) => (
        <Blob key={a} d={ray(cx, cy, a, 13.4, 24.6, 4.6)} fill="#ffb347" shade="#f3962c" off={[-0.6, -0.8]} sw={2.2} />
      ))}
      <Blob d={circle(cx, cy, 14.6)} fill="#ffd23f" shade="#f5b229" off={[-1.8, -2.2]} />
      <TinyFace x={cx} y={36} gap={4.6} eyes="happy" />
      <Blob d={HORIZON} {...GRASS} off={[-1.4, -1.8]}>
        <path d="M11.4 51.2 Q18.6 48.2 26 48.8" fill="none" stroke="#b4e07c" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={25.4} y={31.4} rx={2.8} ry={1.5} rot={-40} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- snowflake */

/** Every arm and branch in one path, so one Tube draws them with clean joins (all ink first, then the fill). */
const SNOW_ARMS = (() => {
  const pt = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;
  let d = '';
  for (let k = 0; k < 6; k += 1) {
    const a = ((k * 60 - 90) * Math.PI) / 180;
    d += `M32 32L${pt(32 + Math.cos(a) * 21.6, 32 + Math.sin(a) * 21.6)}`;
    const bx = 32 + Math.cos(a) * 12.4;
    const by = 32 + Math.sin(a) * 12.4;
    for (const side of [-1, 1]) {
      const b = a + (side * 46 * Math.PI) / 180;
      d += `M${pt(bx, by)}L${pt(bx + Math.cos(b) * 7, by + Math.sin(b) * 7)}`;
    }
  }
  return d;
})();
const HEX = poly(Array.from({ length: 6 }, (_, i) => [Math.cos(((i * 60 - 90) * Math.PI) / 180) * 6, Math.sin(((i * 60 - 90) * Math.PI) / 180) * 6] as const), 32, 32);

/** ❄️ A chunky snowflake (winter things, a snow-globe dream). */
export function SnowflakeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d={SNOW_ARMS} w={6.6} fill="#cdeafd" edge={2} />
      <Blob d={HEX} fill="#ffffff" shade="#d6ecfb" off={[-0.8, -1]} sw={2.2} />
      <Twinkle x={53.4} y={11.6} s={4} />
      <Detail>
        <circle cx={30.6} cy={30.4} r={1.1} fill="#fff" />
      </Detail>
    </Sticker>
  );
}

/* ---------------------------------------------------------------- snowman */

const SNOW = { fill: '#ffffff', shade: '#d6e2f3' } as const;

/** ⛄ A tiny snow sprout: a snowman with a scarf and a sprig on top. */
export function SnowmanSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M21 41.4 L11.6 35.2 M14.8 37.4 L12.6 33" w={2} color="#8a5a32" />
      <Line d="M43 41.4 L52.4 35.2 M49.2 37.4 L51.4 33" w={2} color="#8a5a32" />
      <Tube d="M32 15.4 C32 12.4 32.4 10.4 33.6 8.6" w={3.4} fill="#8cc65a" />
      <Blob d={leaf(33.4, 9.2, -150, 8, 2.6)} fill="#b4e07c" shade="#8cc65a" off={[-0.6, -0.8]} sw={2} />
      <Blob d={leaf(34.2, 8.8, -32, 8, 2.6)} fill="#b4e07c" shade="#8cc65a" off={[-0.6, -0.8]} sw={2} />
      <Blob d={circle(32, 44.6, 12.8)} {...SNOW}>
        <g fill={INK}>
          <circle cx={32} cy={42.6} r={1.3} />
          <circle cx={32} cy={48.4} r={1.3} />
        </g>
      </Blob>
      <Blob d={circle(32, 24.8, 10.4)} {...SNOW} off={[-1.6, -2]} />
      <Blob d="M36 33.6 L40.2 43.2 L35 44 L33 34.6 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.4, -0.6]} sw={2} />
      <Tube d="M22.8 32.6 Q32 37.2 41.2 32.6" w={5.6} fill="#ff8fb0" />
      <Blob d={poly([[0, -1.9], [7.4, 0], [0, 1.9]], 32.6, 27, 10)} fill="#f5a23a" sw={1.6} />
      <Detail>
        <circle cx={28.4} cy={22.8} r={1.45} fill={INK} />
        <circle cx={35.6} cy={22.8} r={1.45} fill={INK} />
        <circle cx={27.95} cy={22.3} r={0.5} fill="#fff" />
        <circle cx={35.15} cy={22.3} r={0.5} fill="#fff" />
        <ellipse cx={25.6} cy={27.4} rx={1.7} ry={1} fill="#ffb2a8" />
        <ellipse cx={38.8} cy={27.6} rx={1.7} ry={1} fill="#ffb2a8" />
      </Detail>
      <Gloss x={25.6} y={18.6} rx={2.6} ry={1.4} rot={-38} />
      <Gloss x={24} y={38.4} rx={2.8} ry={1.5} rot={-38} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- pollen */

const POLLEN = puffs([
  [13.4, 38, 7.6],
  [19.6, 27.4, 9],
  [31.6, 21, 10.6],
  [43.6, 26.4, 9],
  [50.6, 36.4, 7.6],
  [42, 44.6, 8.4],
  [24, 45, 8.4],
]);
const POLLEN_DOTS = [
  [20, 33, 1.5],
  [27.4, 27, 1.2],
  [36.6, 25.6, 1.5],
  [44.4, 33.6, 1.3],
  [31.2, 36.4, 1.6],
  [22.6, 42.6, 1.2],
  [39.4, 43, 1.4],
  [14.6, 39.6, 1.1],
] as const;

/** 🤧 Achoo! A puff of golden pollen, sparkling. */
export function PollenSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={POLLEN} fill="#ffe680" shade="#f5c542">
        <g fill="#f0a91e">
          {POLLEN_DOTS.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
          ))}
        </g>
        <g fill="#fffbe0">
          <circle cx={24.6} cy={35.6} r={1} />
          <circle cx={35} cy={31.4} r={0.9} />
          <circle cx={41.6} cy={38.4} r={1} />
        </g>
      </Blob>
      <Blob d={circle(54.4, 49.6, 2.4)} fill="#ffe680" shade="#f5c542" off={[-0.4, -0.5]} sw={1.6} />
      <Blob d={circle(10.4, 52, 1.9)} fill="#ffe680" sw={1.5} />
      <Twinkle x={53} y={14} s={4.6} />
      <Twinkle x={9.6} y={20.6} s={3.4} />
      <Gloss x={24.4} y={21.6} rx={3.4} ry={1.8} rot={-35} />
    </Sticker>
  );
}

/** Keyed by StorySticker (story.tsx). */
export const STORY_NATURE = {
  mountain: MountainSticker,
  'rain-cloud': RainCloudSticker,
  tomato: TomatoSticker,
  leaves: LeavesSticker,
  pine: PineSticker,
  log: LogSticker,
  sunrise: SunriseSticker,
  snowflake: SnowflakeSticker,
  snowman: SnowmanSticker,
  pollen: PollenSticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
