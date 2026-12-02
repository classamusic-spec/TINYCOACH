/**
 * Ways to play (touch scope): the sprout buddy (habitsKit.tsx) acts out each touch reaction for the Garden's trick book
 * ("Ways to play") and the first-find toast — a spin, a big jump, a pancake squish, a dizzy spiral with stars, giggles,
 * a hug, a boop, a content head stroke and a boing. Same kit as every sticker (core.tsx): #244b3a ink, two-tone fills,
 * a gloss, the cream die-cut rim. Loaded lazily through ./tricksLazy. Asset names: ui__sticker__trick-{id}.
 */
import type { TrickId } from '@/game/rules/touch';
import { Blob, Gloss, Line, Sticker, Tube, ellipse, leaf, star, type StickerProps } from './core';
import { BUDDY, Buddy, BuddyFace, Limb, Note, Twinkle, heart } from './habitsKit';

const STAR = { fill: '#ffe27a', shade: '#f4c13a' } as const;

/** A buddy squashed or stretched: its own body ellipse (rx × ry), the leaves at its top, the face. */
function ShapedBuddy({ x, y, rx, ry, eyes, mouth, splay = 0 }: { x: number; y: number; rx: number; ry: number; eyes: 'open' | 'closed' | 'happy'; mouth: 'smile' | 'open' | 'o'; splay?: number }) {
  const top = y - ry * 0.86;
  const len = Math.min(rx, ry) * 0.95 + 2;
  const w = len * 0.28;
  return (
    <>
      <Blob d={leaf(x - rx * 0.08, top, -136 - splay, len, w)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={leaf(x + rx * 0.08, top, -44 + splay, len, w)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={ellipse(x, y, rx, ry)} fill={BUDDY.body} shade={BUDDY.shade} off={[-rx * 0.12, -ry * 0.16]} />
      <BuddyFace x={x} y={y + ry * 0.04} r={Math.min(rx, ry * 1.15)} eyes={eyes} mouth={mouth} />
      <Gloss x={x - rx * 0.5} y={y - ry * 0.48} rx={rx * 0.22} ry={ry * 0.12} rot={-30} />
    </>
  );
}

/** Spin: arms flung out, turning on its spot, with the turn drawn round it. */
export function SpinTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 53.5, 15, 3.6)} fill="#cfe9b0" shade="#a8d17f" off={[-0.6, -0.8]} sw={2} />
      <Limb d="M20 34 Q13.5 32 9.5 27.5" />
      <Limb d="M44 34 Q50.5 32 54.5 27.5" />
      <Buddy x={32} y={36} r={12.5} tilt={-10} eyes="happy" mouth="open" />
      <Line d="M9.5 44.5 Q32 58.5 54.5 44.5" w={2.2} />
      <Line d="M54.5 44.5 L48.6 44.2 M54.5 44.5 L52.4 39.2" w={2.2} />
      <Line d="M5.5 37 Q3.8 31.5 6.6 26.5" w={1.9} />
      <Line d="M58.5 37 Q60.2 31.5 57.4 26.5" w={1.9} />
    </Sticker>
  );
}

/** Big jump: up in the air, arms high, with the lift lines and its shadow below. */
export function JumpTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 56.5, 10, 2.4)} fill="#cfe9b0" shade="#a8d17f" off={[-0.5, -0.6]} sw={1.8} />
      <Line d="M24 51 V45.5 M32 52.5 V46.5 M40 51 V45.5" w={2} />
      <Limb d="M21 24 Q16.5 17 15 11.5" />
      <Limb d="M43 24 Q47.5 17 49 11.5" />
      <Buddy x={32} y={29} r={12} eyes="open" mouth="open" />
      <Twinkle x={53} y={38} s={3.4} />
      <Twinkle x={10.5} y={39} s={2.8} />
    </Sticker>
  );
}

/** Squish: flat as a pancake under a down arrow, eyes squeezed shut. */
export function SquishTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M32 10 V26 M26.2 20.4 L32 26.2 L37.8 20.4" w={2.4} />
      <Blob d={leaf(28, 38.5, -168, 12, 3.2)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={leaf(36, 38.5, -12, 12, 3.2)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={ellipse(32, 46, 21, 9)} fill={BUDDY.body} shade={BUDDY.shade} off={[-2.6, -2.2]} />
      <BuddyFace x={32} y={45.6} r={10.5} eyes="closed" mouth="o" />
      <Gloss x={20.5} y={41.6} rx={4} ry={1.3} rot={-12} />
      <Line d="M5.5 39.5 L9 42.5 M4.8 47 H8.8 M5.5 54.5 L9 51.5" w={2} />
      <Line d="M58.5 39.5 L55 42.5 M59.2 47 H55.2 M58.5 54.5 L55 51.5" w={2} />
    </Sticker>
  );
}

/** Dizzy spiral: little stars circling its head on their orbit, its eyes closed and its mouth an "o". */
export function DizzyTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Limb d="M20.5 42 Q16 46 13.5 50.5" />
      <Limb d="M43.5 42 Q48 46 50.5 50.5" />
      <Buddy x={32} y={39.5} r={13.5} tilt={6} eyes="closed" mouth="o" />
      <Line d="M14.5 14.5 Q32 25 49.5 14.5" w={1.6} />
      <Blob d={star(14.5, 13.6, 5, 2.4)} fill={STAR.fill} shade={STAR.shade} off={[-0.6, -0.7]} sw={1.8} />
      <Blob d={star(32, 20.2, 5.4, 2.6)} fill={STAR.fill} shade={STAR.shade} off={[-0.6, -0.7]} sw={1.8} />
      <Blob d={star(49.5, 13.6, 5, 2.4)} fill={STAR.fill} shade={STAR.shade} off={[-0.6, -0.7]} sw={1.8} />
    </Sticker>
  );
}

/** Giggles: a happy wiggle, eyes squeezed, shake lines on both sides. */
export function GiggleTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Limb d="M20.5 38 Q15.5 41 13.5 46" />
      <Limb d="M43.5 38 Q48.5 41 50.5 46" />
      <Buddy x={32} y={35} r={13.5} tilt={9} eyes="happy" mouth="open" />
      <Line d="M9 27.5 Q6.2 33 9 38.5" w={2} />
      <Line d="M4.6 24.5 Q1.2 33 4.6 41.5" w={1.6} />
      <Line d="M55 27.5 Q57.8 33 55 38.5" w={2} />
      <Line d="M59.4 24.5 Q62.8 33 59.4 41.5" w={1.6} />
      <Twinkle x={51} y={12.5} s={3.6} />
      <Twinkle x={13} y={53} s={3} />
    </Sticker>
  );
}

/** Hug: holding a big heart close, eyes closed, a little heart floating up. */
export function HugTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Buddy x={32} y={29} r={13.5} eyes="closed" mouth="smile" />
      <Blob d={heart(32, 34.5, 10.5)} fill="#ff8fb0" shade="#ec6f95" off={[-1.1, -1.3]} />
      <Gloss x={27} y={38} rx={2.4} ry={1.4} rot={-30} />
      <Limb d="M19.5 33 Q19.5 42 25.8 43.6" />
      <Limb d="M44.5 33 Q44.5 42 38.2 43.6" />
      <Blob d={heart(52.5, 8.5, 3.6)} fill="#ffb3c7" shade="#ff8fb0" off={[-0.5, -0.6]} sw={1.8} />
    </Sticker>
  );
}

/** Boop: a fingertip on its forehead, a twinkle where it touched, eyes wide. */
export function BoopTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Limb d="M17.5 42 Q13 46 11 50.5" />
      <Limb d="M40.5 42 Q45 46 47 50.5" />
      <Buddy x={29} y={39} r={14} eyes="open" mouth="o" />
      <Tube d="M40 22.5 L55.5 7" w={11} fill="#ffdcc8" />
      <Twinkle x={36} y={21} s={4.4} />
      <Line d="M47.5 31 Q51 31.5 53 29" w={1.8} />
    </Sticker>
  );
}

/** Head stroke: eyes closed, content, a slow stroke over its head and a hum of notes. */
export function ContentTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Limb d="M18.5 42 Q14 46 12 50" />
      <Limb d="M41.5 42 Q46 46 48 50" />
      <Buddy x={30} y={39} r={13.5} tilt={-7} eyes="closed" mouth="smile" />
      <Line d="M11.5 17.5 Q28 4.5 45 14.5" w={2.2} />
      <Line d="M45 14.5 L39.6 13.4 M45 14.5 L42.4 19.2" w={2.2} />
      <Note x={51} y={36} s={1.05} fill="#7a5ab8" />
      <Note x={55} y={22} s={0.8} fill="#7a5ab8" />
    </Sticker>
  );
}

/** Boing: stretched tall on a spring, leaning toward the pull. */
export function BoingTrickSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M32 45.5 L26 48 L38 50.8 L26 53.6 L38 56.4 L32 58.5" w={2.2} />
      <g transform="rotate(8 32 30)">
        <ShapedBuddy x={32} y={29} rx={10.5} ry={16} eyes="open" mouth="o" splay={-6} />
      </g>
      <Line d="M50 9.5 L55.5 4 M53 15 L59.5 12.5 M45 6 L46.5 0.8" w={2} />
    </Sticker>
  );
}

export const TRICK_STICKERS: Record<TrickId, (p: StickerProps) => React.ReactNode> = {
  spin: SpinTrickSticker,
  jump: JumpTrickSticker,
  squish: SquishTrickSticker,
  dizzy: DizzyTrickSticker,
  giggle: GiggleTrickSticker,
  hug: HugTrickSticker,
  boop: BoopTrickSticker,
  content: ContentTrickSticker,
  boing: BoingTrickSticker,
};
