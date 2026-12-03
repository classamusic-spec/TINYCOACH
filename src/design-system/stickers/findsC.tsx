/**
 * Daily find art, part C (arc batch): the seasons' own finds, four a season — spring: daisy chain, tulip bulb, seed
 * packet, willow twig; summer: paper boat, two cherries, tiny bucket, pinwheel; autumn: red leaf, walnut, tiny
 * pumpkin, little apple; winter: red mitten, holly sprig, snow globe, little bell. Same kit as parts A and B (a
 * die-cut sticker with ink, a two-tone shade and a gloss); drawn through FIND_STICKERS (finds.tsx), lazy only.
 * Asset names: ui__sticker__find-{key}.
 */
import type { FindId } from '@/game/rules/finds';
import { Blob, Gloss, INK, Sticker, Tube, bloom, circle, ellipse, leaf, poly, puffs, rrect, sparkle, star, type StickerComponent, type StickerProps } from './core';

const Twinkle = ({ x, y, s }: { x: number; y: number; s: number }) => <Blob d={sparkle(x, y, s)} fill="#fff6c8" sw={1.6} />;
const line = (w = 1.4) => ({ fill: 'none', stroke: INK, strokeWidth: w, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const });

/* ------------------------------------------------------------------ spring */

/** Seven daisies joined in a ring on a green stem. */
export function DaisyChainSticker(p: StickerProps) {
  const ring = Array.from({ length: 7 }, (_, i) => {
    const a = ((-90 + i * (360 / 7)) * Math.PI) / 180;
    return [32 + Math.cos(a) * 17, 34 + Math.sin(a) * 16] as const;
  });
  return (
    <Sticker {...p}>
      <Tube d="M15 34 A17 16 0 1 0 49 34 A17 16 0 1 0 15 34" w={3} fill="#6fae4f" edge={1.4} />
      {ring.map(([x, y], i) => (
        <Blob key={i} d={bloom(x, y, 6.6, 6)} fill="#fffaf0" shade="#e6dfcc" off={[-0.8, -1]} sw={1.8}>
          <circle cx={x} cy={y} r={2.3} fill="#ffd23f" stroke={INK} strokeWidth={1.1} />
        </Blob>
      ))}
      <Twinkle x={53} y={12} s={4} />
    </Sticker>
  );
}

/** A papery tulip bulb with a green tip and a few roots. */
export function TulipBulbSticker(p: StickerProps) {
  const BULB = 'M32 13.5 C35 18 44.5 25 45.5 36 C46.4 46 40 52.5 32 52.5 C24 52.5 17.6 46 18.5 36 C19.5 25 29 18 32 13.5 Z';
  return (
    <Sticker {...p}>
      <path d="M26 52 Q24 56 21.5 57.5 M30 52.6 Q30 56.5 28.6 58.4 M34 52.6 Q34.4 56.6 36 58.2 M38 52 Q40.4 55.6 43 56.6" {...line(1.6)} />
      <Blob d={BULB} fill="#e6c49a" shade="#c79d6e" off={[-2.2, -2.6]}>
        <path d="M32 16 C30 26 29.4 40 31 51 M26.5 22 C23.6 31 23 42 25.6 50.6 M37.5 22 C40.4 31 41 42 38.4 50.6" fill="none" stroke="#b68a58" strokeWidth={1.3} strokeLinecap="round" />
      </Blob>
      <Blob d={leaf(32, 15.5, -90, 9.5, 4.6)} fill="#8ccc5e" shade="#62a844" off={[-0.8, -0.8]} sw={2} />
      <Gloss x={24.6} y={34} rx={2.2} ry={6} rot={14} o={0.8} />
    </Sticker>
  );
}

/** A paper seed packet with a sweet pea on the front, its top folded over. */
export function SeedPacketSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-8 32 34)">
        <Blob d={rrect(16, 13, 32, 42, 3.2)} fill="#fbf1da" shade="#e2d1ac" off={[-1.8, -2.2]}>
          <path d="M16 20 H48" stroke="#d9c49a" strokeWidth={1.4} />
          <rect x={16} y={13} width={32} height={7} fill="#f2a3c0" />
          <path d="M21 47.5 H35 M21 51 H31" stroke="#c9b48a" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
        <Blob d={bloom(32, 32.5, 8, 5)} fill="#f68ab4" shade="#df6497" off={[-1, -1.2]} sw={2}>
          <circle cx={32} cy={32.5} r={2.6} fill="#fff1c4" />
        </Blob>
        <Blob d={leaf(37.5, 40.5, -20, 8, 3.6)} fill="#7cc35a" shade="#5a9f3f" off={[-0.6, -0.7]} sw={1.8} />
      </g>
      <Twinkle x={52} y={13} s={3.8} />
    </Sticker>
  );
}

/** A willow twig with soft gray catkins. */
export function WillowTwigSticker(p: StickerProps) {
  const buds = [
    [20, 42, -38],
    [29, 34, -38],
    [38, 26.5, -38],
    [46, 19.5, -38],
  ] as const;
  return (
    <Sticker {...p}>
      <Tube d="M11 52 C20 44 34 31 53 13" w={3.2} fill="#9a6e4c" edge={1.5} />
      {buds.map(([x, y, a], i) => (
        <Blob key={i} d={leaf(x + (i % 2 ? 3.2 : -3.2), y + (i % 2 ? 2.4 : -2.4), a + (i % 2 ? 60 : -120), 9.2, 5.4)} fill="#e2ddd4" shade="#bdb6aa" off={[-0.8, -1]} sw={1.9}>
          <circle cx={x + (i % 2 ? 3.6 : -3.6)} cy={y + (i % 2 ? 1.6 : -3)} r={1.2} fill="#fff" opacity={0.7} />
        </Blob>
      ))}
    </Sticker>
  );
}

/* ------------------------------------------------------------------ summer */

/** A folded paper boat on a little ripple. */
export function PaperBoatSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 50, 22, 4.6)} fill="#9fd8f2" shade="#74bfe2" off={[0.6, 0.8]} sw={1.8} />
      <Blob d="M30.5 13 L30.5 40 L45 40 Z" fill="#ffffff" shade="#e6eef6" off={[-1, -1.2]} />
      <Blob d="M30.5 18 L30.5 40 L19 40 Z" fill="#f4f8fc" shade="#dfe8f1" off={[-1, -1.2]} />
      <Blob d="M9.5 39 H54.5 L47 50 H17 Z" fill="#ffffff" shade="#dfe9f3" off={[-1.6, -1.8]}>
        <path d="M17 43.5 H47" stroke="#cdd9e6" strokeWidth={1.3} />
      </Blob>
      <Twinkle x={52} y={18} s={4} />
    </Sticker>
  );
}

/** Two cherries on one stem, with a leaf. */
export function CherriesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <path d="M22 42 C24 30 30 20 37 13 M42 44 C41 32 39.5 22 37 13" {...line(2.2)} />
      <Blob d={leaf(38.5, 14.5, -20, 15, 7)} fill="#7cc35a" shade="#5a9f3f" off={[-0.8, -1]} sw={2} />
      <Blob d={circle(21, 45, 10)} fill="#e83a48" shade="#b8202f" off={[-2, -2.4]} />
      <Blob d={circle(42.5, 46.5, 10)} fill="#e83a48" shade="#b8202f" off={[-2, -2.4]} />
      <Gloss x={17.4} y={41} rx={2.4} ry={3.6} rot={-30} o={0.9} />
      <Gloss x={39} y={42.6} rx={2.4} ry={3.6} rot={-30} o={0.9} />
    </Sticker>
  );
}

/** A small blue sand bucket with its handle up. */
export function SandBucketSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <path d="M17 26 C17 10 47 10 47 26" {...line(2.4)} />
      <Blob d="M14.5 25 H49.5 L45 54 Q44.6 56 42.6 56 H21.4 Q19.4 56 19 54 Z" fill="#5aa0e8" shade="#3b7fcb" off={[-2, -2.4]}>
        <path d="M17.5 32 H46.5" stroke="#8cc2f4" strokeWidth={2} />
      </Blob>
      <Blob d={ellipse(32, 25, 17.5, 4.2)} fill="#f0d69a" shade="#d9b874" off={[0.5, 0.8]} sw={2} />
      <Gloss x={20.6} y={40} rx={1.8} ry={6} rot={-6} o={0.85} />
      <Twinkle x={53} y={12} s={4} />
    </Sticker>
  );
}

/** A paper pinwheel on a stick, four colors round a pin. */
export function PinwheelSticker(p: StickerProps) {
  const cx = 32;
  const cy = 26;
  const blades = [
    ['#e8473a', '#c42e24'],
    ['#ffd23f', '#e8ad1f'],
    ['#5aa0ff', '#3b7fd6'],
    ['#7cc35a', '#5a9f3f'],
  ] as const;
  return (
    <Sticker {...p}>
      <Tube d={`M${cx} ${cy + 2} V57`} w={3} fill="#c9a07a" edge={1.4} />
      {blades.map(([fill, shade], i) => (
        <g key={i} transform={`rotate(${i * 90} ${cx} ${cy})`}>
          <Blob d={poly([[cx, cy], [cx + 17, cy - 4], [cx + 6, cy - 16]])} fill={fill} shade={shade} off={[-1, -1.2]} sw={2} />
        </g>
      ))}
      <circle cx={cx} cy={cy} r={2.6} fill="#fff4dc" stroke={INK} strokeWidth={1.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ autumn */

/** The reddest leaf: five pointed lobes, a stem and its veins. */
export function RedLeafSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-14 32 32)">
        <Blob d={star(32, 30, 22, 11.5, 5)} fill="#e24a32" shade="#b8301e" off={[-2, -2.4]}>
          <path d="M32 30 V50 M32 30 L52 24 M32 30 L12 24 M32 30 L45 47 M32 30 L19 47" stroke="#a8241a" strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
        <Tube d="M32 49 Q33 54 36 58" w={2.6} fill="#a8241a" edge={1.2} />
      </g>
      <Twinkle x={52} y={52} s={4} />
    </Sticker>
  );
}

/** A wrinkly walnut with its seam. */
export function WalnutSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 34, 18, 20)} fill="#d4ab78" shade="#a98050" off={[-2.4, -2.8]}>
        <path d="M32 14 C29 24 35 32 31 42 C29 48 32 52 32 54" fill="none" stroke="#8a6440" strokeWidth={1.8} strokeLinecap="round" />
        <path d="M22 24 Q25 27 23 31 M41 22 Q38 26 41 30 M21 39 Q25 41 23 46 M42 38 Q39 42 42 46" fill="none" stroke="#a98050" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Gloss x={23} y={26} rx={2.2} ry={4.4} rot={22} o={0.8} />
    </Sticker>
  );
}

/** A pumpkin as big as a plum, with its curly stem. */
export function TinyPumpkinSticker(p: StickerProps) {
  const BODY = puffs([
    [22, 38, 13],
    [32, 36.5, 14.5],
    [42, 38, 13],
  ]);
  return (
    <Sticker {...p}>
      <Blob d={BODY} fill="#f59a3c" shade="#d4742a" off={[-2.2, -2.6]}>
        <path d="M27 24.5 Q25 38 27.5 51 M37 24.5 Q39 38 36.5 51" fill="none" stroke="#c9631f" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Tube d="M32 24 Q32.5 18 36.5 15.5" w={4} fill="#7a8a3a" edge={1.4} />
      <Blob d={leaf(38, 19, -15, 10, 5)} fill="#7cc35a" shade="#5a9f3f" off={[-0.6, -0.8]} sw={1.9} />
      <Gloss x={21} y={33} rx={2} ry={4} rot={20} o={0.8} />
    </Sticker>
  );
}

/** A little red apple with one leaf. */
export function AppleSticker(p: StickerProps) {
  const APPLE = 'M32 22 C36 17.5 46 17.5 49.5 25.5 C53 33.5 49.5 45 43.5 51 C39.5 55 35.5 53.6 32 52.4 C28.5 53.6 24.5 55 20.5 51 C14.5 45 11 33.5 14.5 25.5 C18 17.5 28 17.5 32 22 Z';
  return (
    <Sticker {...p}>
      <Tube d="M32 23 Q31.5 16 34 11.5" w={2.8} fill="#7a5232" edge={1.3} />
      <Blob d={leaf(35, 14, -25, 12, 5.6)} fill="#7cc35a" shade="#5a9f3f" off={[-0.6, -0.8]} sw={1.9} />
      <Blob d={APPLE} fill="#e83a32" shade="#b8241e" off={[-2.4, -2.8]} />
      <Gloss x={21.4} y={30} rx={2.6} ry={5.2} rot={24} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ winter */

/** One red mitten with a white cuff. */
export function MittenSticker(p: StickerProps) {
  const MITTEN = 'M24 52 V30 C24 18 32 11.5 39 12.5 C46 13.5 48 21 47 30 L45.5 41 C47.5 40 50.5 38 52.5 39.5 C54.5 41 53 44.5 50 47.5 C47.5 50 45 51.5 43 52 Z';
  return (
    <Sticker {...p}>
      <g transform="rotate(-10 36 34)">
        <Blob d={MITTEN} fill="#dc3a40" shade="#b02630" off={[-2.2, -2.6]}>
          <path d="M30 24 Q35 28 40 24 M30 32 Q35 36 40 32" fill="none" stroke="#f0707a" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
        <Blob d={rrect(21.5, 48, 24, 9, 3.4)} fill="#fff6ec" shade="#e6dccc" off={[-1, -1.2]} />
      </g>
      <Twinkle x={14} y={16} s={4} />
    </Sticker>
  );
}

/** A holly sprig: two spiky leaves and three red berries. */
export function HollySprigSticker(p: StickerProps) {
  const spiky = (x: number, y: number, a: number) => {
    const pts: [number, number][] = [];
    const n = 4;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      pts.push([t * 24, -(Math.sin(t * Math.PI) * 8 + (i % 2 ? 2.6 : 0))]);
    }
    for (let i = n; i >= 0; i -= 1) {
      const t = i / n;
      pts.push([t * 24, Math.sin(t * Math.PI) * 8 + (i % 2 ? 2.6 : 0)]);
    }
    return poly(pts, x, y, a);
  };
  return (
    <Sticker {...p}>
      <Blob d={spiky(31, 33, -150)} fill="#2f7a45" shade="#1f5a32" off={[-1.2, -1.4]} sw={2.2}>
        <path d="M31 33 L11 22" stroke="#4f9a5f" strokeWidth={1.3} />
      </Blob>
      <Blob d={spiky(33, 33, -30)} fill="#3a8a52" shade="#246a3c" off={[-1.2, -1.4]} sw={2.2}>
        <path d="M33 33 L53 22" stroke="#5aa86a" strokeWidth={1.3} />
      </Blob>
      <Blob d={circle(28, 40, 5.4)} fill="#e02e36" shade="#b01e28" off={[-1, -1.2]} sw={2} />
      <Blob d={circle(37, 41, 5.4)} fill="#e02e36" shade="#b01e28" off={[-1, -1.2]} sw={2} />
      <Blob d={circle(32.5, 48.5, 5.4)} fill="#e02e36" shade="#b01e28" off={[-1, -1.2]} sw={2} />
      <Gloss x={26.4} y={38.4} rx={1.2} ry={1.2} o={0.9} />
      <Gloss x={35.4} y={39.4} rx={1.2} ry={1.2} o={0.9} />
      <Gloss x={30.9} y={46.9} rx={1.2} ry={1.2} o={0.9} />
    </Sticker>
  );
}

/** A snow globe with a tiny tree inside and snow that stays inside. */
export function SnowGlobeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M16.5 45 H47.5 L50.5 56 Q51 57.5 49.4 57.5 H14.6 Q13 57.5 13.5 56 Z" fill="#c45a44" shade="#9a3e2e" off={[-1.4, -1.6]}>
        <path d="M17 50.5 H47" stroke="#e08a6a" strokeWidth={1.6} />
      </Blob>
      <Blob d={circle(32, 29, 18)} fill="#dff2ff" shade="#b8dcf4" off={[1.6, 2]}>
        <path d="M32 18.5 L39.5 33 H24.5 Z" fill="#3f8a63" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <rect x={30.6} y={33} width={2.8} height={4.6} fill="#8a5a3a" />
        <path d="M15 39 Q32 33 49 39 V48 H15 Z" fill="#ffffff" />
        <g fill="#ffffff">
          <circle cx={22} cy={22} r={1.2} />
          <circle cx={42} cy={20} r={1.1} />
          <circle cx={26} cy={30} r={0.9} />
          <circle cx={40} cy={30.5} r={1} />
          <circle cx={35} cy={15} r={0.9} />
        </g>
      </Blob>
      <Gloss x={23} y={20} rx={3} ry={5.4} rot={30} o={0.85} />
    </Sticker>
  );
}

/** A little gold bell on a red bow. */
export function JingleBellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={puffs([[24, 15, 6], [40, 15, 6]])} fill="#e8473a" shade="#c42e24" off={[-0.8, -1]} sw={2} />
      <Blob d={circle(32, 16, 3.8)} fill="#e8473a" shade="#c42e24" off={[-0.6, -0.6]} sw={2} />
      <Blob d={circle(32, 37, 16)} fill="#f2c94a" shade="#d4a32a" off={[-2.4, -2.8]}>
        <path d="M17 37.5 Q32 41.5 47 37.5" fill="none" stroke="#8a6420" strokeWidth={2} strokeLinecap="round" />
        <circle cx={32} cy={45.5} r={2.2} fill="#8a6420" />
        <path d="M32 47.5 V52.5" stroke="#8a6420" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Gloss x={24.6} y={29.6} rx={2.4} ry={4} rot={30} o={0.9} />
      <Twinkle x={52} y={50} s={4} />
    </Sticker>
  );
}

/** Keyed by FindId (rules/finds.ts). */
export const FIND_ART_C = {
  'daisy-chain': DaisyChainSticker,
  'tulip-bulb': TulipBulbSticker,
  'seed-packet': SeedPacketSticker,
  'willow-twig': WillowTwigSticker,
  'paper-boat': PaperBoatSticker,
  cherries: CherriesSticker,
  'sand-bucket': SandBucketSticker,
  pinwheel: PinwheelSticker,
  'red-leaf': RedLeafSticker,
  walnut: WalnutSticker,
  'tiny-pumpkin': TinyPumpkinSticker,
  apple: AppleSticker,
  mitten: MittenSticker,
  'holly-sprig': HollySprigSticker,
  'snow-globe': SnowGlobeSticker,
  'jingle-bell': JingleBellSticker,
} as const satisfies Partial<Record<FindId, StickerComponent>>;
