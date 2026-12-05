/**
 * Wardrobe stickers — one per Garden hat, in the 3D hats' own colours (src/game/pet/hats.ts).
 * Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, Sticker, Tube, bloom, circle, ellipse, leaf, midrib, poly, puffs, rrect, sparkle, star, type StickerProps } from './core';
// (b11) the Supporter pack's hats
import { SUPPORTER_HAT_STICKERS } from './wardrobeSupporter';

/** A fluffy pom-pom: a ring of small puffs. */
const pom = (cx: number, cy: number, r: number, n = 7) =>
  puffs(
    Array.from({ length: n }, (_, i) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
      return [cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.46] as const;
    }),
  );

/** A bloom with its centre dot (the centre is a detail, the petals carry the ink). */
function Flower({ x, y, r, petal, shade, center = '#ffd84a', n = 5, rot = -90 }: { x: number; y: number; r: number; petal: string; shade: string; center?: string; n?: number; rot?: number }) {
  return (
    <>
      <Blob d={bloom(x, y, r, n, rot)} fill={petal} shade={shade} off={[-1.2, -1.6]} sw={2.2} />
      <Detail>
        <circle cx={x} cy={y} r={r * 0.3} fill={center} />
        <circle cx={x - r * 0.1} cy={y - r * 0.1} r={r * 0.1} fill="#fff" opacity={0.8} />
      </Detail>
    </>
  );
}

/* ------------------------------------------------------------- daisy crown */

const CROWN_RING = { cx: 32, cy: 33, rx: 22, ry: 9.5 };

export function DaisyCrownSticker(p: StickerProps) {
  const { cx, cy, rx, ry } = CROWN_RING;
  return (
    <Sticker {...p}>
      {/* the hole in the ring stays part of the die-cut */}
      <Blob d={ellipse(cx, cy, rx, ry)} fill="none" sw={0} />
      <Tube d={`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`} w={6} fill="#7cc15a" />
      <Flower x={21} y={25} r={7} petal="#b8a1ee" shade="#9a80dc" />
      <Flower x={43} y={25} r={7} petal="#9fe0f5" shade="#72c4e4" rot={-80} />
      <Flower x={32} y={22.5} r={7.4} petal="#ffd06a" shade="#f5ad3e" rot={-100} />
      <Tube d={`M${cx - rx} ${cy}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`} w={6} fill="#7cc15a" />
      <Blob d={leaf(25, 42, 160, 9.5, 2.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1]} sw={2} />
      <Blob d={leaf(39, 42, 20, 9.5, 2.6)} fill="#8cc65a" shade="#5f9e3e" off={[-1, -1]} sw={2} />
      <Flower x={12.5} y={36.5} r={7.6} petal="#ffb3c7" shade="#f28fab" rot={-70} />
      <Flower x={51.5} y={36.5} r={7.6} petal="#ffb3c7" shade="#f28fab" rot={-110} />
      <Flower x={32} y={43} r={9.4} petal="#fff6dc" shade="#efdcae" />
    </Sticker>
  );
}

/* --------------------------------------------------------------- ribbon bow */

const BOW_L = 'M30 31 C24 20 12 13.5 9.2 22.5 C6.8 31 13 40 30 35.5 Z';
const BOW_R = 'M34 31 C40 20 52 13.5 54.8 22.5 C57.2 31 51 40 34 35.5 Z';
const TAIL_L = 'M29.5 35 L19.5 51.5 L25 50.2 L28 55 L34.5 37.5 Z';
const TAIL_R = 'M34.5 35 L44.5 51.5 L39 50.2 L36 55 L29.5 37.5 Z';

export function RibbonBowSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="translate(0 -2)">
        <Blob d={TAIL_L} fill="#ff8fb0" shade="#e85d88" off={[-1.6, -1.6]} />
        <Blob d={TAIL_R} fill="#ff8fb0" shade="#e85d88" off={[1.6, -1.6]} />
        <Blob d={BOW_L} fill="#ff8fb0" shade="#f06a92">
          <path d="M27.5 32.5 C22 26.5 15.5 23.5 13 26.5" fill="none" stroke="#e0507c" strokeWidth={1.9} strokeLinecap="round" />
          <circle cx={19} cy={33.5} r={1.5} fill="#fff" opacity={0.7} />
        </Blob>
        <Blob d={BOW_R} fill="#ff8fb0" shade="#f06a92">
          <path d="M36.5 32.5 C42 26.5 48.5 23.5 51 26.5" fill="none" stroke="#e0507c" strokeWidth={1.9} strokeLinecap="round" />
          <circle cx={46} cy={33.5} r={1.5} fill="#fff" opacity={0.7} />
        </Blob>
        <Blob d={rrect(26.5, 26.5, 11, 12.5, 4.6)} fill="#ff9fbb" shade="#f06a92" off={[-1.4, -1.8]} />
        <Gloss x={15.5} y={21} rx={3.4} ry={1.9} rot={-30} />
        <Gloss x={29.6} y={29.6} rx={1.6} ry={1.1} rot={-30} o={0.8} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------- cozy beanie */

const BEANIE_DOME = 'M11.5 43 C11.5 27.5 20.5 18 32 18 C43.5 18 52.5 27.5 52.5 43 Z';

export function CozyBeanieSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BEANIE_DOME} fill="#ff9f8e" shade="#ef7d70">
        <g fill="none" stroke="#e8705f" strokeWidth={1.7} strokeLinecap="round">
          <path d="M21.5 43 C20.8 35 23 27.5 27 21.5" />
          <path d="M32 43 V19.5" />
          <path d="M42.5 43 C43.2 35 41 27.5 37 21.5" />
        </g>
      </Blob>
      <Blob d={rrect(8.5, 39.5, 47, 13, 5.5)} fill="#fff1dc" shade="#efd6b2">
        <g stroke="#e2c69e" strokeWidth={1.6} strokeLinecap="round">
          {[14.5, 20.5, 26.5, 32.5, 38.5, 44.5, 50.5].map((x) => (
            <path key={x} d={`M${x} 42.6 V49.6`} />
          ))}
        </g>
      </Blob>
      <Blob d={pom(32, 14, 7)} fill="#fff7ea" shade="#ecdcc4" off={[-1.6, -2]} sw={2.4} />
      <Gloss x={21.5} y={27} rx={4.2} ry={2.3} rot={-42} />
      <Gloss x={29.6} y={11.6} rx={1.9} ry={1.2} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* -------------------------------------------------------------- party cone */

const CONE = 'M32 10.5 L47.5 49 Q32 55.5 16.5 49 Z';

export function PartyConeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(8, 20, 5.2, 3.2, 1.4)} fill="#ff9fbb" sw={1.7} />
      <Blob d={circle(55, 30, 2.3)} fill="#ffe27a" sw={1.7} />
      <Blob d={sparkle(11, 39, 3.6)} fill="#9fe0f5" sw={1.6} />
      <g transform="rotate(10 32 36)">
        <Blob d={CONE} fill="#9fe0f5" shade="#7fb8f2" off={[-2.6, -1.2]}>
          <circle cx={29} cy={24} r={2} fill="#ffe27a" />
          <circle cx={36.5} cy={31.5} r={2.4} fill="#ff9fbb" />
          <circle cx={26} cy={38} r={2.6} fill="#fff8ec" />
          <circle cx={39.5} cy={43} r={2.3} fill="#ffe27a" />
          <circle cx={31.5} cy={46.5} r={1.9} fill="#ff9fbb" />
        </Blob>
        <Tube d="M17 49.4 Q32 55.6 47 49.4" w={5.2} fill="#fff8ec" />
        <Blob d={pom(32, 9.5, 6.4)} fill="#ffe27a" shade="#f5b829" off={[-1.4, -1.8]} sw={2.4} />
        <Gloss x={27} y={22} rx={1.4} ry={4.6} rot={22} o={0.75} />
      </g>
    </Sticker>
  );
}

/* ----------------------------------------------------------------- sun hat */

const SUN_CROWN = 'M17.5 40 C17 26 23.5 18.5 32 18.5 C40.5 18.5 47 26 46.5 40 Q32 45 17.5 40 Z';
const SUN_RIBBON = 'M17.6 33.2 Q32 38.4 46.4 33.2 L46.6 39.8 Q32 45 17.4 39.8 Z';

export function SunHatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 40, 26, 9.5)} fill="#f6d98e" shade="#e2b862" off={[0, -2.6]}>
        <g fill="none" stroke="#d6a850" strokeWidth={1.4} strokeDasharray="2.6 2.4" strokeLinecap="round">
          <path d="M10 41.5 Q32 52 54 41.5" />
          <path d="M13.5 37 Q32 45 50.5 37" />
        </g>
      </Blob>
      <Blob d={SUN_CROWN} fill="#f8de98" shade="#e8c06e">
        <path d="M22 31 Q32 34 42 31 M24 24.5 Q32 27 40 24.5" fill="none" stroke="#dcb562" strokeWidth={1.3} strokeDasharray="2.4 2.2" strokeLinecap="round" />
      </Blob>
      <Blob d={SUN_RIBBON} fill="#f37c8e" shade="#e2596e" off={[-1.6, -1.8]} />
      <Blob d={bloom(41.5, 37.6, 6.4)} fill="#fff6dc" shade="#efdcae" off={[-1, -1.2]} sw={2} />
      <Detail>
        <circle cx={41.5} cy={37.6} r={2} fill="#ffd84a" />
      </Detail>
      <Gloss x={25} y={25.5} rx={3.6} ry={2.1} rot={-40} />
    </Sticker>
  );
}

/* ----------------------------------------------------------- toadstool cap */

const TOAD_CAP = 'M7.5 39 C7.5 21 18.5 10 32 10 C45.5 10 56.5 21 56.5 39 C56.5 42.5 54 44 50.5 44 H13.5 C10 44 7.5 42.5 7.5 39 Z';
const TOAD_GILLS = 'M13 42 H51 C51 47.5 43 51 32 51 C21 51 13 47.5 13 42 Z';

export function ToadstoolCapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="translate(0 2)">
        <Blob d={TOAD_GILLS} fill="#fff1dc" shade="#ead2ae">
          <g stroke="#dcc39c" strokeWidth={1.4} strokeLinecap="round">
            <path d="M20.5 44.5 L22.5 48.5 M26.5 45 L27.5 50 M32 45 V50.5 M37.5 45 L36.5 50 M43.5 44.5 L41.5 48.5" />
          </g>
        </Blob>
        <Blob d={TOAD_CAP} fill="#f2615a" shade="#d8443f">
          <g fill="#fff8ee">
            <ellipse cx={32} cy={18.5} rx={5.6} ry={4.3} />
            <circle cx={18.5} cy={27} r={4.1} />
            <circle cx={45.5} cy={27} r={4.1} />
            <circle cx={26} cy={36.5} r={2.6} />
            <circle cx={39} cy={36.8} r={2.6} />
            <circle cx={11} cy={37} r={2.1} />
            <circle cx={53} cy={37} r={2.1} />
          </g>
        </Blob>
        <Gloss x={22.5} y={17.5} rx={3.2} ry={1.8} rot={-38} o={0.7} />
      </g>
    </Sticker>
  );
}

/* ------------------------------------------------------------- little crown */

const CROWN_BODY = 'M10.5 46 L9.5 24 L21.5 33.5 L32 17 L42.5 33.5 L54.5 24 L53.5 46 Q32 51 10.5 46 Z';
const CROWN_BAND = 'M10.2 39.6 Q32 44.6 53.8 39.6 L53.5 46 Q32 51 10.5 46 Z';
const gemD = (x: number, y: number) => poly([[0, -3.2], [2.4, 0], [0, 3.2], [-2.4, 0]], x, y);

export function LittleCrownSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="translate(0 1)">
        <Blob d={CROWN_BODY} fill="#ffe27a" shade="#f0b52a" off={[-2, -2.4]} />
        <Blob d={circle(9.5, 21.5, 3.6)} fill="#ffe27a" shade="#f0b52a" off={[-1, -1.2]} sw={2.2} />
        <Blob d={circle(32, 14.2, 4)} fill="#ffe27a" shade="#f0b52a" off={[-1, -1.2]} sw={2.2} />
        <Blob d={circle(54.5, 21.5, 3.6)} fill="#ffe27a" shade="#f0b52a" off={[-1, -1.2]} sw={2.2} />
        <Blob d={CROWN_BAND} fill="#f7c84a" shade="#e2a325" off={[-1.4, -1.6]} />
        <Blob d={gemD(21, 44.6)} fill="#f48aa0" shade="#d0566e" off={[-0.8, -1]} sw={1.6} />
        <Blob d={gemD(32, 46.2)} fill="#7fd6f2" shade="#3a9fe0" off={[-0.8, -1]} sw={1.6} />
        <Blob d={gemD(43, 44.6)} fill="#f48aa0" shade="#d0566e" off={[-0.8, -1]} sw={1.6} />
        <Gloss x={17} y={33} rx={1.6} ry={3.6} rot={-12} o={0.75} />
        <Gloss x={30.6} y={12.8} rx={1.3} ry={0.9} rot={-30} o={0.9} />
      </g>
    </Sticker>
  );
}

/* ---------------------------------------------------------- star wizard hat */

const WIZ_CONE =
  'M14.5 46.5 C18.5 34 22 23.5 29 15.5 C34 9.8 43.5 7.5 51.5 11.8 C45 12.2 40.5 15 38.8 20.5 C36.8 28 41.5 38 46.5 46.5 Q30.5 52.5 14.5 46.5 Z';

export function StarWizardHatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="translate(0 -1)">
        <Blob d={ellipse(31, 47.5, 25, 7.5)} fill="#6c5bd4" shade="#4a3aa8" off={[0, -2.4]} />
        <Blob d={WIZ_CONE} fill="#7d6be4" shade="#5847c2" off={[-2.6, -1.4]}>
          <g fill="#ffe27a">
            <circle cx={23.5} cy={39} r={1.3} />
            <circle cx={36.2} cy={21.5} r={1.2} />
            <circle cx={40} cy={38.5} r={1.1} />
            <circle cx={27} cy={22} r={0.9} />
          </g>
        </Blob>
        <Tube d="M15.8 43.2 Q30.5 49 45.4 43.2" w={5.4} fill="#ffd23f" />
        <Blob d={star(30, 31, 6.4, 3)} fill="#ffe27a" shade="#f5b829" off={[-1, -1.2]} sw={1.9} />
        <Blob d={sparkle(55, 8.5, 4.2)} fill="#ffe27a" sw={1.7} />
        <Gloss x={22.8} y={30} rx={1.4} ry={4.4} rot={24} o={0.6} />
      </g>
    </Sticker>
  );
}

/* --------------------------------------------------- snowflake bobble hat */

const BOBBLE_DOME = 'M12 42 C12 26.5 21 18.5 32 18.5 C43 18.5 52 26.5 52 42 Z';

export function SnowflakeBobbleHatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BOBBLE_DOME} fill="#a4cdf4" shade="#86b6ea">
        <rect x={0} y={27.4} width={64} height={3.6} fill="#fff6e6" />
        <rect x={0} y={33.6} width={64} height={3.2} fill="#fff6e6" />
      </Blob>
      <Blob d={rrect(8.5, 39, 47, 13.5, 5.5)} fill="#8fbdee" shade="#74a6e0">
        <g stroke="#6c9fd8" strokeWidth={1.6} strokeLinecap="round">
          {[13.5, 18.5, 23.5, 40.5, 45.5, 50.5].map((x) => (
            <path key={x} d={`M${x} 42 V49.6`} />
          ))}
        </g>
        <g stroke="#fffaf0" strokeWidth={1.7} strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <path key={a} d="M27.8 45.8 H36.2" transform={`rotate(${a} 32 45.8)`} />
          ))}
        </g>
      </Blob>
      <Blob d={pom(32, 13.5, 8.4, 8)} fill="#ffffff" shade="#dfe8f6" off={[-1.8, -2.2]} sw={2.4} />
      <Gloss x={21.5} y={26} rx={3.6} ry={2} rot={-42} o={0.8} />
      <Gloss x={28.8} y={10.2} rx={2.2} ry={1.3} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ---------------------------------------------------------- cloud earmuffs */

const muff = (cx: number, cy: number, k: number) =>
  puffs(
    (
      [
        [-4.5, -3, 5.2],
        [1, -6.5, 5.6],
        [6, -2, 5.2],
        [5, 5, 5.4],
        [-1.5, 7, 5.4],
        [-6, 3, 4.6],
      ] as const
    ).map(([x, y, r]) => [cx + x * k, cy + y * k, r * k] as const),
  );

export function CloudEarmuffsSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M15.5 34 C15.5 11 48.5 11 48.5 34" w={6.4} fill="#c9b8f2" />
      <Blob d={muff(15.5, 39.5, 0.92)} fill="#ffffff" shade="#dfe7f5" off={[-1.8, -2.2]} />
      <Blob d={muff(48.5, 39.5, 0.92)} fill="#ffffff" shade="#dfe7f5" off={[-1.8, -2.2]} />
      <Detail>
        <g fill="none" stroke="#c9d6ec" strokeWidth={1.5} strokeLinecap="round">
          <path d="M11 43.5 Q14.5 45.5 18 43" />
          <path d="M44 43.5 Q47.5 45.5 51 43" />
        </g>
      </Detail>
      <Gloss x={12.5} y={34.6} rx={2.6} ry={1.6} rot={-35} o={0.9} />
      <Gloss x={45.5} y={34.6} rx={2.6} ry={1.6} rot={-35} o={0.9} />
      <Gloss x={23} y={17.6} rx={2.4} ry={1.2} rot={-38} o={0.7} />
    </Sticker>
  );
}

/* --------------------------------------------------------- blossom wreath */

/** A cherry blossom: five pale petals with a notch at each tip, a rosy eye and gold stamens. */
function Sakura({ x, y, r, rot = -90 }: { x: number; y: number; r: number; rot?: number }) {
  const tips = Array.from({ length: 5 }, (_, i) => {
    const a = ((rot + i * 72) * Math.PI) / 180;
    return [x + Math.cos(a) * r * 0.98, y + Math.sin(a) * r * 0.98] as const;
  });
  return (
    <>
      <Blob d={bloom(x, y, r, 5, rot, 0.46, 0.55)} fill="#ffdbe6" shade="#f6a9c3" off={[-1, -1.3]} sw={2}>
        {/* the notch at each petal's tip */}
        <g fill="#f3a0bd">
          {tips.map(([tx, ty], i) => (
            <circle key={i} cx={tx} cy={ty} r={r * 0.16} />
          ))}
        </g>
      </Blob>
      <Detail>
        <circle cx={x} cy={y} r={r * 0.34} fill="#f27aa2" />
        {[0, 72, 144, 216, 288].map((d) => {
          const a = ((rot + 36 + d) * Math.PI) / 180;
          return <circle key={d} cx={x + Math.cos(a) * r * 0.3} cy={y + Math.sin(a) * r * 0.3} r={r * 0.09} fill="#ffd84a" />;
        })}
      </Detail>
    </>
  );
}

const WREATH = { cx: 32, cy: 34, rx: 22, ry: 9.5 };

export function BlossomWreathSticker(p: StickerProps) {
  const { cx, cy, rx, ry } = WREATH;
  return (
    <Sticker {...p}>
      <Blob d={ellipse(cx, cy, rx, ry)} fill="none" sw={0} />
      {/* the far side of the twig ring, then its blossoms */}
      <Tube d={`M${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}`} w={5.4} fill="#9a6a43" />
      <Blob d={leaf(27, 25.5, -150, 8.5, 2.4)} fill="#a8dc78" shade="#6fae4a" off={[-0.8, -1]} sw={1.9} />
      <Sakura x={20} y={26.5} r={6.4} rot={-80} />
      <Sakura x={44} y={26} r={6.2} rot={-100} />
      <Blob d={circle(33, 23.6, 2.6)} fill="#f7a3c0" shade="#e9799f" off={[-0.6, -0.8]} sw={1.8} />
      {/* the near side */}
      <Tube d={`M${cx - rx} ${cy}A${rx} ${ry} 0 0 0 ${cx + rx} ${cy}`} w={5.4} fill="#a8754a" />
      <Blob d={leaf(23, 43, 165, 9.5, 2.7)} fill="#a8dc78" shade="#6fae4a" off={[-1, -1]} sw={2} />
      <Blob d={leaf(41.5, 43.5, 15, 9.5, 2.7)} fill="#a8dc78" shade="#6fae4a" off={[-1, -1]} sw={2} />
      <Blob d={circle(47.5, 44.5, 2.7)} fill="#f7a3c0" shade="#e9799f" off={[-0.6, -0.8]} sw={1.8} />
      <Sakura x={12.5} y={36} r={7.4} rot={-70} />
      <Sakura x={51.5} y={36.5} r={7.4} rot={-110} />
      <Sakura x={32} y={43.5} r={9} />
      <Gloss x={27.6} y={39.6} rx={2.2} ry={1.3} rot={-30} o={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------- lemonade visor */

const VISOR_BAND = 'M10.5 28.5 C18 35 46 35 53.5 28.5 L53.5 36.5 C46 43 18 43 10.5 36.5 Z';
const VISOR_BRIM = 'M8.5 36.5 C17.5 44.5 46.5 44.5 55.5 36.5 C57.5 46.5 47 55 32 55 C17 55 6.5 46.5 8.5 36.5 Z';

export function LemonadeVisorSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* the band's far side shows through the open top */}
      <Tube d="M11 30.5 C12.5 15.5 51.5 15.5 53 30.5" w={6.2} fill="#9fe6c8" />
      <Blob d={VISOR_BRIM} fill="#ffe27a" shade="#f5c23a" off={[0, -2.4]}>
        <path d="M13 44 C22 50.5 42 50.5 51 44" fill="none" stroke="#f0b93a" strokeWidth={1.5} strokeLinecap="round" strokeDasharray="2.6 2.4" />
      </Blob>
      <Blob d={VISOR_BAND} fill="#9fe6c8" shade="#72cfaa" off={[-1.4, -1.6]}>
        <g fill="#fff8ec">
          {[14, 22, 30, 38, 46].map((x) => (
            <rect key={x} x={x} y={24} width={3.6} height={22} transform={`skewX(${(x - 32) * -0.6})`} />
          ))}
        </g>
      </Blob>
      {/* a lemon slice on the front */}
      <Blob d={circle(32, 36.5, 7.2)} fill="#ffd23f" shade="#f5b829" off={[-0.8, -1]} sw={2.1}>
        <circle cx={32} cy={36.5} r={5.3} fill="#fff3a8" />
        <g stroke="#ffd23f" strokeWidth={1.1} strokeLinecap="round">
          {[0, 60, 120].map((a) => (
            <path key={a} d="M27.6 36.5 H36.4" transform={`rotate(${a} 32 36.5)`} />
          ))}
        </g>
        <circle cx={32} cy={36.5} r={1} fill="#fff8ec" />
      </Blob>
      <Gloss x={18} y={45.5} rx={3.4} ry={1.6} rot={-12} o={0.7} />
      <Gloss x={29.6} y={34} rx={1.4} ry={0.9} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- acorn cap */

const ACORN_DOME = 'M10.5 39 C9.5 24.5 19.5 15.5 32 15.5 C44.5 15.5 54.5 24.5 53.5 39 Z';

export function AcornCapSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 16.5 C31.6 11.5 33.6 8 37.6 6.8" w={4.8} fill="#7a4e2c" />
      <Blob d={leaf(36.8, 8.2, -18, 16, 4.4)} fill="#f6a55a" shade="#e07a35" off={[-1, -1.2]} sw={2.1}>
        <path d={midrib(36.8, 8.2, -18, 16, -0.6)} fill="none" stroke="#c4602a" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={ACORN_DOME} fill="#b9824f" shade="#94623a" off={[-2, -2.4]}>
        <g stroke="#8a5a32" strokeWidth={1.35} strokeLinecap="round" opacity={0.85}>
          {[-16, -8, 0, 8, 16, 24].map((x) => (
            <path key={`a${x}`} d={`M${x + 12} 42 L${x + 30} 17`} />
          ))}
          {[0, 8, 16, 24, 32, 40].map((x) => (
            <path key={`b${x}`} d={`M${x + 12} 17 L${x + 30} 42`} />
          ))}
        </g>
      </Blob>
      <Blob d={rrect(7, 36.5, 50, 10.5, 5.2)} fill="#d6a06a" shade="#b07a4a" off={[-1.4, -1.8]}>
        <g fill="#b9824f" opacity={0.75}>
          {[13, 20, 27, 34, 41, 48].map((x) => (
            <ellipse key={x} cx={x + 1.5} cy={42.5} rx={2.4} ry={1.5} />
          ))}
        </g>
      </Blob>
      <Gloss x={21.5} y={25} rx={3.8} ry={2} rot={-40} o={0.7} />
      <Gloss x={15} y={39.4} rx={2.2} ry={1} rot={-8} o={0.65} />
    </Sticker>
  );
}

/** Keyed by the catalog's `sticker` field. */
export const WARDROBE_STICKERS = {
  'daisy-crown': DaisyCrownSticker,
  'ribbon-bow': RibbonBowSticker,
  'cozy-beanie': CozyBeanieSticker,
  'party-cone': PartyConeSticker,
  'sun-hat': SunHatSticker,
  'toadstool-cap': ToadstoolCapSticker,
  'little-crown': LittleCrownSticker,
  'star-wizard-hat': StarWizardHatSticker,
  'snowflake-bobble-hat': SnowflakeBobbleHatSticker,
  'cloud-earmuffs': CloudEarmuffsSticker,
  'blossom-wreath': BlossomWreathSticker,
  'lemonade-visor': LemonadeVisorSticker,
  'acorn-cap': AcornCapSticker,
  ...SUPPORTER_HAT_STICKERS,
} as const;

export type WardrobeSticker = keyof typeof WARDROBE_STICKERS;
