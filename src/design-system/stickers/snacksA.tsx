/**
 * Snack art, part A: dew drops, sun cookie, berry, honey drop, seed cake, nectar tea, mint leaf, pollen puff, clover
 * bun, petal crisp, rain soup and pea pod. In the kit's look (core.tsx): #244b3a ink, two-tone fills, one soft gloss,
 * the cream die-cut rim. Asset names: ui__sticker__snack-{key}.
 */
import type { SnackId } from '@/game/rules/snacks';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, bloom, circle, ellipse, leaf, puffs, sparkle, type StickerComponent, type StickerProps } from './core';
import { heart } from './motifsTreats';
import { cupBody, dots, drop, f, oval, smooth } from './snacksKit';

const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;

/* -------------------------------------------------------------- dew drops */

/** Three cool drops of morning dew, one big and two little, sparkling. */
export function DewDropsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={drop(46, 46, 7.4, 17)} fill="#9fdcff" shade="#5fb4ea" off={[-1.4, -1.8]} />
      <Blob d={drop(27, 40, 13, 30)} fill="#9fdcff" shade="#5fb4ea" off={[-2.4, -3]}>
        <path d={oval(30, 44, 6.4, 4.2, -20)} fill="#d6f2ff" />
      </Blob>
      <Blob d={drop(47.6, 24, 5, 11.4)} fill="#c7ecff" shade="#8fcff2" off={[-1, -1.3]} sw={2.2} />
      <Gloss x={21.4} y={36} rx={2.1} ry={4.6} rot={16} o={0.9} />
      <Gloss x={43.6} y={43.6} rx={1.2} ry={2.2} rot={16} o={0.85} />
      <Twinkle x={13.6} y={15} s={4.4} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- sun cookie */

const SUN_RAYS = Array.from({ length: 8 }, (_, i) => {
  const a = (i * Math.PI) / 4 - Math.PI / 8;
  const r0 = 8.6;
  const r1 = 12.4;
  return `M${f(32 + Math.cos(a) * r0)} ${f(34 + Math.sin(a) * r0)}L${f(32 + Math.cos(a) * r1)} ${f(34 + Math.sin(a) * r1)}`;
}).join('');

/** A round scalloped cookie with a little sun glazed on top. */
export function SunCookieSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={bloom(32, 34, 23, 12, -90, 0.3, 0.84)} fill="#f2c46a" shade="#cf8f3a" off={[-2.2, -2.8]}>
        <path d={SUN_RAYS} fill="none" stroke="#ffe27a" strokeWidth={2.6} strokeLinecap="round" />
        <path d={dots([[18, 26, 1], [46, 42, 1.1], [20, 44, 0.9], [44, 22, 0.9]])} fill="#b5772e" />
      </Blob>
      <Blob d={circle(32, 34, 6.6)} fill="#ffe27a" shade="#f5b829" off={[-1, -1.3]} sw={2}>
        <path d="M29.4 35.6 Q32 37.8 34.6 35.6" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Detail>
        <circle cx={30} cy={32.6} r={0.8} fill={INK} />
        <circle cx={34} cy={32.6} r={0.8} fill={INK} />
      </Detail>
      <Gloss x={19.6} y={23.6} rx={3.4} ry={1.7} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- berry */

/** A plump, shiny red berry with a little green crown and stem. */
export function BerrySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M33 21 C33 16 34.6 12.6 38 10.6" w={4} fill="#6aa84a" />
      <Blob d={circle(31.6, 38.6, 17.4)} fill="#ef5470" shade="#b8304e" off={[-2.8, -3.4]}>
        <path d={dots([[25, 44, 1], [36.4, 46.6, 1], [40.6, 38, 0.9], [29.4, 50, 0.9], [22, 37.4, 0.8]])} fill="#ff97a6" />
      </Blob>
      <Blob d={leaf(32.4, 22.2, 200, 12.6, 3.4)} fill="#6cc25a" shade="#4b9a3c" off={[-0.8, -1]} sw={2.1} />
      <Blob d={leaf(32.4, 22.2, -22, 12.6, 3.4)} fill="#6cc25a" shade="#4b9a3c" off={[-0.8, -1]} sw={2.1} />
      <Gloss x={22.6} y={32.4} rx={3.4} ry={5.2} rot={28} o={0.9} />
      <Gloss x={28.6} y={27.6} rx={1.3} ry={1.1} o={0.9} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- honey drop */

/** One fat golden drop of honey, glowing warm inside. */
export function HoneyDropSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={drop(32, 40, 15.6, 34)} fill="#ffc53d" shade="#e48d16" off={[-2.6, -3.2]}>
        <path d={oval(34.6, 44, 8.4, 6.2, -14)} fill="#ffe08a" />
        <path d={oval(36.4, 45.4, 3.6, 2.4, -14)} fill="#fff2b8" />
      </Blob>
      <Gloss x={24.6} y={36.4} rx={2.4} ry={5.6} rot={14} o={0.9} />
      <Gloss x={29.4} y={20.6} rx={1} ry={2} rot={30} o={0.8} />
      <Twinkle x={50.4} y={16.4} s={4.6} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- seed cake */

const CAKE_SIDE = 'M13 30 V45 C13 50.4 21.4 53.6 32 53.6 C42.6 53.6 51 50.4 51 45 V30 Z';
const CAKE_SEEDS = [
  [22, 29.6, -30],
  [28.6, 27, 20],
  [35.4, 30.6, -10],
  [41.6, 27.4, 35],
  [30, 33.2, 60],
  [43.6, 32.2, -40],
  [21, 33.4, 10],
] as const;

/** A little round seed cake: a golden side, a creamy top scattered with seeds. */
export function SeedCakeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={CAKE_SIDE} fill="#e8b97a" shade="#c98d4f" off={[-2, -1.6]}>
        <path d="M13 38.6 C18 41.6 46 41.6 51 38.6" fill="none" stroke="#f6deb0" strokeWidth={2.4} />
      </Blob>
      <Blob d={ellipse(32, 30, 19, 7.4)} fill="#f8e4bc" shade="#ecc98c" off={[-1.2, -1.4]}>
        {CAKE_SEEDS.map(([x, y, r]) => (
          <path key={`${x}-${y}`} d={oval(x, y, 1.9, 1, r)} fill="#8a5a36" />
        ))}
      </Blob>
      <Gloss x={19.4} y={42.6} rx={1.4} ry={3.4} rot={8} o={0.75} />
      <Gloss x={24} y={27.4} rx={3} ry={1.2} rot={-8} o={0.8} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- nectar tea */

/** A cream teacup of warm amber nectar tea on a saucer, steam curling up. */
export function NectarTeaSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(31, 52, 22, 5.6)} fill="#fff4e4" shade="#e8cfae" off={[-1.2, -1.4]} />
      <Tube d="M46.4 33.6 C53.6 32.6 55 41.8 47.4 43.8" w={4.6} fill="#fff4e4" />
      <Blob d={cupBody(30, 30, 17, 5.4, 20.6, 0.6)} fill="#fff4e4" shade="#e8cfae" off={[-2, -2]}>
        <path d="M14.4 38.4 C20 41 40 41 45.6 38.4" fill="none" stroke="#f6a54a" strokeWidth={2.2} />
      </Blob>
      <Blob d={ellipse(30, 30, 14.4, 3.8)} fill="#f6a54a" shade="#e0832a" off={[1, 1]} sw={1.9} />
      <Line d="M25.4 22.6 C23 19.6 27.6 17.4 25.6 13.8" w={1.9} color="#e8cfae" />
      <Line d="M33.6 21.6 C31.2 18.6 35.8 16.4 33.8 12.8" w={1.9} color="#e8cfae" />
      <Gloss x={18.8} y={37.2} rx={1.4} ry={3.6} rot={10} o={0.8} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- mint leaf */

const MINT_ROT = -38;

/** A fresh, crinkly mint leaf with its veins. */
export function MintLeafSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${MINT_ROT} 32 32)`}>
        <Tube d="M32 56 C32 52.6 32 50.2 32 47.6" w={4} fill="#3f9e5c" />
        <Blob d="M32 48.4 C20.4 45.6 14.6 34.6 17.6 21.4 C19.6 13 25.6 8.4 32 6.6 C38.4 8.4 44.4 13 46.4 21.4 C49.4 34.6 43.6 45.6 32 48.4 Z" fill="#74d48c" shade="#3f9e5c" off={[-2, -2.2]}>
          <path d="M32 46 C32 34 32 20 32 10" fill="none" stroke="#3f9e5c" strokeWidth={2} strokeLinecap="round" />
          <path
            d="M32 40 L22 33.6 M32 40 L42 33.6 M32 31 L21.6 24.6 M32 31 L42.4 24.6 M32 22.4 L24.6 17 M32 22.4 L39.4 17"
            fill="none"
            stroke="#4fb06c"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </Blob>
      </g>
      <Gloss x={19.6} y={30.4} rx={1.6} ry={4} rot={-4} o={0.75} />
      <Twinkle x={50} y={14} s={4.2} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- pollen puff */

const POLLEN = puffs([
  [32, 18.6, 9.4],
  [44.2, 24.6, 9],
  [47.4, 37.6, 8.6],
  [38.6, 48.2, 8.8],
  [25.4, 48.2, 8.8],
  [16.6, 37.6, 8.6],
  [19.8, 24.6, 9],
]);

/** A soft, round, sunny-yellow puff of pollen. */
export function PollenPuffSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={POLLEN} fill="#ffe46b" shade="#f2b632" off={[-2.6, -3]}>
        <path d={dots([[26, 30, 1.1], [36.6, 27.4, 1.1], [40.6, 38.6, 1.2], [29.6, 41.4, 1.1], [22.4, 38.2, 0.9], [33.4, 34.6, 0.9], [45, 31, 0.9]])} fill="#f2b632" />
      </Blob>
      <Gloss x={23.6} y={24.4} rx={3.6} ry={2} rot={-40} o={0.9} />
      <Twinkle x={52.4} y={12.6} s={4.4} />
      <Twinkle x={11.4} y={50.4} s={3.2} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- clover bun */

const BUN = 'M11.6 45.4 C11 31.4 20 22.6 32 22.6 C44 22.6 53 31.4 52.4 45.4 C52.2 49 49.6 50.8 46 50.8 H18 C14.4 50.8 11.8 49 11.6 45.4 Z';
// One heart-shaped leaflet pointing down at the clover's middle; the other two are the same one turned 120° and 240°.
const CLOVER_C = [36.8, 17.4] as const;
const LEAFLET = heart(CLOVER_C[0], CLOVER_C[1] - 6.2, 3.5, 1.78);

/** A soft round bun, clover green, a little three-leaf clover on top. */
export function CloverBunSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BUN} fill="#bfe58f" shade="#86c25c" off={[-2.4, -2.6]}>
        <path d="M14.6 42.6 C24 46.4 40 46.4 49.4 42.6" fill="none" stroke="#a6d676" strokeWidth={2.2} strokeLinecap="round" />
      </Blob>
      <Line d="M33.4 23.4 C33.8 21.4 35 19.4 36.8 17.6" w={1.8} color="#4b9a3c" />
      {[0, 120, 240].map((a) => (
        <g key={a} transform={`rotate(${a} ${CLOVER_C[0]} ${CLOVER_C[1]})`}>
          <Blob d={LEAFLET} fill="#6cc25a" shade="#4b9a3c" off={[-0.5, -0.7]} sw={1.8} />
        </g>
      ))}
      <Gloss x={22.6} y={30.6} rx={4} ry={2} rot={-34} o={0.85} />
      <Gloss x={16.4} y={40} rx={1} ry={2.2} rot={10} o={0.6} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- petal crisp */

const PETAL_ROT = 24;
const PETAL = 'M32 55 C20.6 50 14.6 39 15.6 27.4 C16.4 17.6 23.4 10 32 8.4 C40.6 10 47.6 17.6 48.4 27.4 C49.4 39 43.4 50 32 55 Z';

/** A crisp, curled pink petal chip with a few toasty bubbles. */
export function PetalCrispSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${PETAL_ROT} 32 32)`}>
        <Blob d={PETAL} fill="#ffb6c9" shade="#ee7f9e" off={[-1.2, -3]}>
          <path d="M32 50 C30 38 30.4 24 32 13" fill="none" stroke="#f592ad" strokeWidth={1.8} strokeLinecap="round" />
          <path d={dots([[25, 26, 1.6], [38.6, 33.4, 1.4], [26.4, 41, 1.3], [39.4, 20.6, 1.1]])} fill="#fff0f4" />
          <path d="M16.6 33 C20 30.6 22 34.4 25.6 32.4" fill="none" stroke="#ee7f9e" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
      </g>
      <Gloss x={24.6} y={19.4} rx={3.2} ry={1.6} rot={-26} o={0.85} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- rain soup */

const SOUP_CLOUD = puffs([
  [27.6, 29.6, 3.2],
  [32, 27.6, 3.8],
  [36.6, 29.6, 3.2],
  [32, 31.2, 2.8],
]);

/** A cream bowl of cool rain soup, a tiny cloud floating in it, a raindrop above. */
export function RainSoupSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={cupBody(32, 31, 21.4, 7, 21.4, 0.5)} fill="#fffaf0" shade="#e6d9c2" off={[-2, -2]}>
        <path d="M10.8 37.4 C18 43.4 46 43.4 53.2 37.4" fill="none" stroke="#a7d8f5" strokeWidth={2.6} />
      </Blob>
      <Blob d={ellipse(32, 31, 18.6, 5.2)} fill="#a7d8f5" shade="#6aaed8" off={[1, 1.2]} sw={1.9}>
        <path d={oval(25, 31.6, 3, 1.1)} fill="#dff4ff" />
      </Blob>
      <Blob d={SOUP_CLOUD} fill="#ffffff" shade="#dfeaf2" off={[-0.6, -0.8]} sw={1.6} />
      <Blob d={drop(46.6, 18.6, 3.6, 8.4)} fill="#9fdcff" shade="#5fb4ea" off={[-0.6, -0.8]} sw={1.8} />
      <Gloss x={16.4} y={42} rx={1.4} ry={3.2} rot={14} o={0.8} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- pea pod */

const POD_ROT = -24;
const POD = 'M7.6 34.4 C14 25 24.6 21.6 33.4 22 C43.4 22.4 51.6 26.8 56.6 31.6 C51.8 39.8 42.6 44.6 32.4 44.6 C22 44.6 13 40.6 7.6 34.4 Z';
const PEAS = [15.6, 24.6, 33.6, 42.6].map((x, i) => circle(x + 1, 33.6 - (i === 0 || i === 3 ? 0 : 0.4), i === 0 || i === 3 ? 3.8 : 4.6));

/** A fresh, open pea pod showing a row of round peas. */
export function PeaPodSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform={`rotate(${POD_ROT} 32 32)`}>
        <Tube d="M56 31.4 C58.6 29 59.6 26.6 59.4 23.6" w={3.6} fill="#55a53c" />
        <Blob d={POD} fill="#8ed36a" shade="#55a53c" off={[-1.6, -2.4]}>
          <path d={smooth([[10.4, 33.6], [20, 28.8], [32.4, 27.4], [44.6, 28.6], [53.6, 31.4]])} fill="none" stroke="#bfe8a0" strokeWidth={2.4} strokeLinecap="round" />
        </Blob>
        {PEAS.map((d) => (
          <Blob key={d} d={d} fill="#c8f09a" shade="#8fcf62" off={[-0.8, -1]} sw={1.9} />
        ))}
      </g>
      <Gloss x={15} y={33.6} rx={1.1} ry={1.1} o={0.9} />
      <Gloss x={30.6} y={30} rx={1.2} ry={1.2} o={0.9} />
      <Gloss x={18} y={44} rx={3} ry={1.2} rot={-24} o={0.6} />
    </Sticker>
  );
}

export const SNACK_ART_A: Readonly<Partial<Record<SnackId, StickerComponent>>> = {
  'dew-drops': DewDropsSticker,
  'sun-cookie': SunCookieSticker,
  berry: BerrySticker,
  'honey-drop': HoneyDropSticker,
  'seed-cake': SeedCakeSticker,
  'nectar-tea': NectarTeaSticker,
  'mint-leaf': MintLeafSticker,
  'pollen-puff': PollenPuffSticker,
  'clover-bun': CloverBunSticker,
  'petal-crisp': PetalCrispSticker,
  'rain-soup': RainSoupSticker,
  'pea-pod': PeaPodSticker,
};

