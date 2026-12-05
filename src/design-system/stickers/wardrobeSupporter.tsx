/**
 * (b11) Wardrobe stickers for the Supporter pack's hats, in the 3D hats' own colours (src/game/pet/hats.ts): the
 * strawberry beanie, the lantern-moth clip, the snail-shell cap, the cloud-puff beret, the sprout-pot hat and the
 * star-map captain's hat. Same kit as wardrobe.tsx (core.tsx). Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, Sticker, Tube, circle, ellipse, leaf, midrib, puffs, rrect, sparkle, star, type StickerProps } from './core';

/* ---------------------------------------------------------- strawberry beanie */

const BERRY_DOME = 'M11.5 43 C11 27 20 16.5 32 16.5 C44 16.5 53 27 52.5 43 Z';
const SEEDS: readonly (readonly [number, number, number])[] = [
  [20, 36, 20],
  [27, 29, -10],
  [37, 28, 15],
  [44, 35, -20],
  [32, 37, 0],
  [24, 22.5, 30],
  [40, 22, -25],
  [17, 29, 35],
  [47, 28, -30],
];

export function StrawberryBeanieSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BERRY_DOME} fill="#ff7a72" shade="#e2474a">
        {SEEDS.map(([x, y, r]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx={1.2} ry={1.9} transform={`rotate(${r} ${x} ${y})`} fill="#ffe27a" />
        ))}
      </Blob>
      <Blob d={rrect(8.5, 39.5, 47, 13, 5.5)} fill="#8fd36a" shade="#5fa046">
        <g stroke="#6fb350" strokeWidth={1.6} strokeLinecap="round">
          {[14.5, 20.5, 26.5, 32.5, 38.5, 44.5, 50.5].map((x) => (
            <path key={x} d={`M${x} 42.6 V49.6`} />
          ))}
        </g>
      </Blob>
      {/* the calyx: leaves lying over the dome's top, and a curly stalk */}
      <Tube d="M32 17 C31.6 12 33.4 8.6 37.4 7.4" w={4.6} fill="#5fa046" />
      <Blob d={leaf(32, 18, 200, 12, 3)} fill="#9ee072" shade="#5fa046" off={[-0.8, -1]} sw={2.1} />
      <Blob d={leaf(32, 18, 160, 10, 2.8)} fill="#9ee072" shade="#5fa046" off={[-0.8, -1]} sw={2.1} />
      <Blob d={leaf(32, 18, -20, 12, 3)} fill="#9ee072" shade="#5fa046" off={[-0.8, -1]} sw={2.1} />
      <Blob d={leaf(32, 18, 20, 10, 2.8)} fill="#9ee072" shade="#5fa046" off={[-0.8, -1]} sw={2.1} />
      <Blob d={leaf(32, 18, 90, 8.5, 2.6)} fill="#9ee072" shade="#5fa046" off={[-0.8, -1]} sw={2.1} />
      <Gloss x={20.5} y={27} rx={4.2} ry={2.3} rot={-42} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- lantern-moth clip */

const FORE_L = 'M30.5 29 C24 15.5 9.5 12.5 7.6 22 C5.8 30.5 15.5 36.5 30 33.5 Z';
const FORE_R = 'M33.5 29 C40 15.5 54.5 12.5 56.4 22 C58.2 30.5 48.5 36.5 34 33.5 Z';
const HIND_L = 'M30.5 34.5 C23 36.5 13.5 42 16.5 48.5 C19.5 54.5 27.5 46.5 31 38 Z';
const HIND_R = 'M33.5 34.5 C41 36.5 50.5 42 47.5 48.5 C44.5 54.5 36.5 46.5 33 38 Z';

export function LanternMothClipSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Detail>
        <circle cx={32} cy={48} r={9} fill="#ffcf5a" opacity={0.3} />
      </Detail>
      {/* feathery antennae */}
      <Tube d="M30.5 21.5 C28 15.5 24.5 12 20.5 11.5" w={2.8} fill="#8a5a36" />
      <Tube d="M33.5 21.5 C36 15.5 39.5 12 43.5 11.5" w={2.8} fill="#8a5a36" />
      <Blob d={ellipse(19.5, 11.5, 3.2, 2)} fill="#b07a4a" sw={1.8} />
      <Blob d={ellipse(44.5, 11.5, 3.2, 2)} fill="#b07a4a" sw={1.8} />
      <Blob d={HIND_L} fill="#ffe9a8" shade="#f2c86a" off={[-1, -1]}>
        <circle cx={21.5} cy={45} r={3} fill="#ffa65a" />
        <circle cx={21.5} cy={45} r={1.3} fill="#fff4d6" />
      </Blob>
      <Blob d={HIND_R} fill="#ffe9a8" shade="#f2c86a" off={[1, -1]}>
        <circle cx={42.5} cy={45} r={3} fill="#ffa65a" />
        <circle cx={42.5} cy={45} r={1.3} fill="#fff4d6" />
      </Blob>
      <Blob d={FORE_L} fill="#ffe9a8" shade="#f2c86a" off={[-1.2, -1.4]}>
        <circle cx={16} cy={24} r={4.4} fill="#ffa65a" />
        <circle cx={16} cy={24} r={2} fill="#fff4d6" />
      </Blob>
      <Blob d={FORE_R} fill="#ffe9a8" shade="#f2c86a" off={[1.2, -1.4]}>
        <circle cx={48} cy={24} r={4.4} fill="#ffa65a" />
        <circle cx={48} cy={24} r={2} fill="#fff4d6" />
      </Blob>
      {/* the fuzzy body, its gold lantern tail, the round head */}
      <Blob d={ellipse(32, 39, 4.6, 12)} fill="#fff4de" shade="#ead6b4" off={[-0.8, -1]}>
        <path d="M27 36 Q32 38 37 36 M27 41 Q32 43 37 41" fill="none" stroke="#e2cba4" strokeWidth={1.2} />
        <ellipse cx={32} cy={48.5} rx={5} ry={4} fill="#ffc24a" />
      </Blob>
      <Blob d={circle(32, 25, 4.8)} fill="#fff4de" shade="#ead6b4" off={[-0.6, -0.8]} sw={2.2}>
        <circle cx={30.2} cy={25.4} r={1} fill="#3a2a2a" />
        <circle cx={33.8} cy={25.4} r={1} fill="#3a2a2a" />
      </Blob>
      <Gloss x={13} y={19.5} rx={3} ry={1.5} rot={-25} />
      <Gloss x={30.6} y={33} rx={1} ry={2.4} rot={0} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- snail-shell cap */

const SHELL_DOME = 'M10.5 41 C9.5 25 19.5 15.5 32 15.5 C44.5 15.5 54.5 25 53.5 41 Z';
/** A spiral from the shell's tip outward (a few half-turns of growing radius). */
const SPIRAL = 'M34 27.5 a2.2 2.2 0 1 1 -2.4 2.4 a4.6 4.6 0 1 1 4.8 4.4 a7.4 7.4 0 1 1 -7.6 -7.8 a10.6 10.6 0 1 1 10.4 11.2';

export function SnailShellCapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={SHELL_DOME} fill="#e3a566" shade="#c27f45">
        <path d={SPIRAL} fill="none" stroke="#a8683a" strokeWidth={5.4} strokeLinecap="round" />
        <path d={SPIRAL} fill="none" stroke="#fff3dc" strokeWidth={2.6} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(7, 37, 50, 9.5, 4.7)} fill="#fff3dc" shade="#ead6b4" off={[-1.2, -1.4]} />
      {/* two little eye-stalks peeking out at the front */}
      <Tube d="M21 41 C20 35 18 31 15.5 28.5" w={3.8} fill="#d6e2b0" />
      <Tube d="M26.5 41 C26.6 35 26.2 30.5 27.6 27" w={3.8} fill="#d6e2b0" />
      <Blob d={circle(15, 27.5, 3)} fill="#d6e2b0" shade="#b2c488" off={[-0.5, -0.5]} sw={2}>
        <circle cx={15.4} cy={27.6} r={1.1} fill="#3a2a2a" />
      </Blob>
      <Blob d={circle(28, 26, 3)} fill="#d6e2b0" shade="#b2c488" off={[-0.5, -0.5]} sw={2}>
        <circle cx={28.4} cy={26.1} r={1.1} fill="#3a2a2a" />
      </Blob>
      <Gloss x={40} y={21} rx={3.6} ry={1.8} rot={30} o={0.7} />
      <Gloss x={13} y={39.6} rx={2.4} ry={1} rot={-8} o={0.65} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- cloud-puff beret */

const CLOUD = puffs([
  [11.5, 40, 7],
  [16.5, 31, 8.4],
  [26.5, 24.5, 9.8],
  [38.5, 24, 9.4],
  [48.5, 30.5, 8.2],
  [53, 39.5, 6.8],
  [44, 45.5, 6.4],
  [32, 46.5, 6.8],
  [20, 45.5, 6.4],
]);

export function CloudPuffBeretSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 36)">
        <Blob d={CLOUD} fill="#ffffff" shade="#dfe7f5" off={[-1.8, -2]}>
          <path d="M14 42 Q22 47 32 46" fill="none" stroke="#c9d6ec" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
        <Blob d={star(47.5, 40, 8.6, 5.6, 8)} fill="#ffd23f" sw={2} />
        <Blob d={circle(47.5, 40, 5)} fill="#ffe680" shade="#f5b829" off={[-0.6, -0.8]} sw={2.1} />
        <Gloss x={23} y={23} rx={4.6} ry={2.2} rot={-20} />
        <Gloss x={46} y={38.4} rx={1.4} ry={0.9} rot={-30} o={0.9} />
      </g>
      <Detail>
        <path d={sparkle(9, 18, 2.6)} fill="#9fd2ff" />
        <path d={sparkle(56, 17, 2)} fill="#ffe27a" />
      </Detail>
    </Sticker>
  );
}

/* ---------------------------------------------------------- sprout-pot hat */

export function SproutPotHatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 29 C32 23 30.8 18 32 13.5" w={4.2} fill="#6cbf52" />
      <Blob d={leaf(32, 14.5, -152, 16, 4.6)} fill="#a8e878" shade="#5fb04a" off={[-0.8, -1]} sw={2.1}>
        <path d={midrib(32, 14.5, -152, 16, 0.6)} fill="none" stroke="#5fb04a" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(32, 14.5, -28, 16, 4.6)} fill="#a8e878" shade="#5fb04a" off={[-0.8, -1]} sw={2.1}>
        <path d={midrib(32, 14.5, -28, 16, -0.6)} fill="none" stroke="#5fb04a" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Blob d="M17.5 33 H46.5 L42.8 54.5 Q32 57.6 21.2 54.5 Z" fill="#ee9466" shade="#c96a44" off={[-1.8, -1.4]} />
      <Blob d={rrect(13.5, 26.5, 37, 9.5, 4.2)} fill="#f6a776" shade="#d97a50" off={[-1.2, -1.4]}>
        <ellipse cx={32} cy={28} rx={15} ry={2.3} fill="#7a5236" />
      </Blob>
      <Gloss x={22} y={39} rx={1.6} ry={4.6} rot={10} o={0.7} />
      <Gloss x={18} y={30} rx={2.6} ry={0.9} rot={0} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- star-map captain's hat */

const MAP: readonly (readonly [number, number])[] = [
  [18.5, 37.6],
  [24.5, 35.4],
  [31, 37.8],
  [38, 35.2],
  [45, 37.4],
];

export function StarMapCaptainSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M11.5 35 C9.5 23.5 18 14 32 14 C46 14 54.5 23.5 52.5 35 Z" fill="#5266b0" shade="#34457f" off={[-2, -2.2]}>
        <path d="M17 24 Q32 19 47 24" fill="none" stroke="#3e5096" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={rrect(13, 32, 38, 10, 3)} fill="#26346a" shade="#1c2850" off={[-1, -1.2]}>
        <path d={`M${MAP.map(([x, y]) => `${x} ${y}`).join(' L')}`} fill="none" stroke="#ffd23f" strokeWidth={0.9} opacity={0.85} />
        {MAP.map(([x, y]) => (
          <path key={`${x}`} d={star(x, y, 2, 0.9, 4, -90)} fill="#ffe27a" />
        ))}
      </Blob>
      <Blob d="M11.5 41.5 Q32 37 52.5 41.5 Q50.5 51.5 32 52 Q13.5 51.5 11.5 41.5 Z" fill="#2a3866" shade="#1a2448" off={[-1.4, -1.6]} />
      <Tube d="M14 41.6 Q32 37.6 50 41.6" w={2.8} fill="#ffd23f" />
      <Blob d={star(32, 24.5, 5.8, 2.6)} fill="#ffe27a" shade="#f0b52a" off={[-0.6, -0.8]} sw={2} />
      <Gloss x={21} y={21} rx={4} ry={1.8} rot={-25} o={0.7} />
      <Gloss x={20} y={45.4} rx={3} ry={0.9} rot={-8} o={0.55} />
    </Sticker>
  );
}

/** Keyed by the catalog's `sticker` field (spread into WARDROBE_STICKERS). */
export const SUPPORTER_HAT_STICKERS = {
  'strawberry-beanie': StrawberryBeanieSticker,
  'lantern-moth-clip': LanternMothClipSticker,
  'snail-shell-cap': SnailShellCapSticker,
  'cloud-puff-beret': CloudPuffBeretSticker,
  'sprout-pot-hat': SproutPotHatSticker,
  'star-map-captain': StarMapCaptainSticker,
} as const;
