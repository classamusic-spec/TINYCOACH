/**
 * Batch b7 (energy): the three answers to "How’s your energy today?" as drawn stickers, in the kit's look (core.tsx:
 * #244b3a ink, two-tone fills, a white gloss, the cream die-cut rim), drawn to read from 20 px (Today's chip) to
 * 56 px (the question card):
 * - **Low:** the snail, the island's neighbour that never hurries (docs/design/VOICE.md: the visitor of slow days),
 *   content, eyes closed;
 * - **Okay:** a sprout with two leaves, steady;
 * - **Good:** the sun, smiling.
 * None of them is better than another: three friendly pictures, no scale, no colors that grade. Lazy: only the energy
 * card and Today's chip load it. Shapes are drawn here from core helpers (the snail's and the sprout's after the stamp
 * and UI sets), so this chunk never drags a whole motif module along. Asset names: ui__sticker__energy-{low,okay,good}.
 */
import type { Energy } from '@/stores/energyStore';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, leaf, midrib, star, type StickerComponent, type StickerProps } from './core';

/** Content, closed eyes (two small arcs), a small smile and blush; (x, y) is the middle of the eye line. */
function ContentFace({ x, y, gap }: { x: number; y: number; gap: number }) {
  const g = gap / 2;
  const line = { fill: 'none', stroke: INK, strokeWidth: 1.4, strokeLinecap: 'round' as const };
  return (
    <Detail>
      <ellipse cx={x - g - 2.4} cy={y + 3} rx={1.8} ry={1.05} fill="#ffb2a8" />
      <ellipse cx={x + g + 2.4} cy={y + 3} rx={1.8} ry={1.05} fill="#ffb2a8" />
      <path d={`M${x - g - 1.5} ${y} Q${x - g} ${y + 1.4} ${x - g + 1.5} ${y}`} {...line} />
      <path d={`M${x + g - 1.5} ${y} Q${x + g} ${y + 1.4} ${x + g + 1.5} ${y}`} {...line} />
      <path d={`M${x - 1.5} ${y + 2.6} Q${x} ${y + 3.8} ${x + 1.5} ${y + 2.6}`} {...line} />
    </Detail>
  );
}

/** Open, glad eyes with a glint, a smile and blush. */
function GladFace({ x, y, gap }: { x: number; y: number; gap: number }) {
  const g = gap / 2;
  return (
    <Detail>
      <ellipse cx={x - g - 2.6} cy={y + 3.2} rx={2} ry={1.2} fill="#ff9e8a" opacity={0.8} />
      <ellipse cx={x + g + 2.6} cy={y + 3.2} rx={2} ry={1.2} fill="#ff9e8a" opacity={0.8} />
      <circle cx={x - g} cy={y} r={1.6} fill={INK} />
      <circle cx={x + g} cy={y} r={1.6} fill={INK} />
      <circle cx={x - g - 0.5} cy={y - 0.55} r={0.55} fill="#fff" />
      <circle cx={x + g - 0.5} cy={y - 0.55} r={0.55} fill="#fff" />
      <path d={`M${x - 2.4} ${y + 2.6} Q${x} ${y + 5} ${x + 2.4} ${y + 2.6}`} fill="none" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
    </Detail>
  );
}

/* ------------------------------------------------------------------- low: the snail */

const SNAIL_BODY =
  'M57.5 51.5 C55 53.5 50 53.5 44 53.5 H15.5 C10 53.5 7.5 49.5 7.5 44 V37 C7.5 30.5 11.5 26.5 17 26.5 C22.5 26.5 26 30.5 26 36.5 V44 H48 C52 44 55.5 46 57.5 51.5 Z';
const SNAIL_SKIN = { fill: '#e8f5c8', shade: '#cfe6a6' } as const;
/** A spiral of half-turns that grow by 2 units each, starting at (x, y). */
function spiral(x: number, y: number, turns: number): string {
  let d = `M${x} ${y}`;
  for (let i = 1; i <= turns; i += 1) {
    const r = 2 * i;
    d += `A${r} ${r} 0 0 1 ${i % 2 === 1 ? x + 2 + r : x - r} ${y}`;
  }
  return d;
}

function LowSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M12.6 29.6 C11.8 25.2 10.6 22.6 9.2 20.4" w={2.1} />
      <Line d="M20.6 28.8 C21.2 24.6 22.4 22 24.2 19.8" w={2.1} />
      <Blob d={circle(8.7, 19.3, 2.5)} {...SNAIL_SKIN} off={[-0.8, -1]} sw={1.8} />
      <Blob d={circle(24.8, 18.8, 2.5)} {...SNAIL_SKIN} off={[-0.8, -1]} sw={1.8} />
      <Blob d={SNAIL_BODY} {...SNAIL_SKIN} off={[-1.8, -2.2]} />
      <Blob d={circle(39.5, 31, 14.6)} fill="#f6b48a" shade="#e8946a">
        <path d={spiral(38, 31, 5)} fill="none" stroke="#d47a52" strokeWidth={2.1} strokeLinecap="round" />
      </Blob>
      <ContentFace x={16.8} y={37} gap={7} />
      <Gloss x={31} y={22.4} rx={3.4} ry={1.9} rot={-40} />
      <Gloss x={11.8} y={31.2} rx={1.6} ry={1} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- okay: a sprout */

const MOUND = 'M15 48.5 C16.5 42 23 38.5 32 38.5 C41 38.5 47.5 42 49 48.5 C49.6 51.6 47.6 53.5 44.5 53.5 H19.5 C16.4 53.5 14.4 51.6 15 48.5 Z';
/** x, y, angle, length, half width, midrib bow. */
const LEAVES = [
  [30.6, 26.5, -152, 22, 7.2, 1.1],
  [33.4, 25, -30, 24, 7.8, -1.1],
] as const;

function OkaySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 41.5 C32 36 31.6 31 32 25" w={5.2} fill="#8cc65a" />
      {LEAVES.map(([x, y, a, len, w, bow]) => (
        <Blob key={a} d={leaf(x, y, a, len, w)} fill="#9fd468" shade="#6aa84a" off={[-1.2, -1.8]}>
          <path d={midrib(x, y, a, len, bow)} fill="none" stroke="#5f9e3e" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
      ))}
      <Blob d={MOUND} fill="#a8754a" shade="#8a5a32" off={[-2, -2.4]}>
        <g fill="#c4925e">
          <ellipse cx={22} cy={44.5} rx={2.2} ry={1.3} />
          <ellipse cx={41.5} cy={43.8} rx={1.8} ry={1.1} />
        </g>
      </Blob>
      <GladFace x={32} y={45.4} gap={6.4} />
      <Gloss x={17.5} y={19.1} rx={3} ry={1.6} rot={-26} />
      <Gloss x={41} y={17.4} rx={2.6} ry={1.3} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- good: the sun */

const RAYS = star(32, 32, 27.5, 20.5, 9, -90);

function GoodSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={RAYS} fill="#ffb347" shade="#f3962c" off={[-1.8, -2.2]} />
      <Blob d={circle(32, 32, 17.5)} fill="#ffd23f" shade="#f5b829" off={[-2, -2.4]} sw={2.4} />
      <GladFace x={32} y={31.4} gap={7.4} />
      <Gloss x={24.6} y={24.2} rx={3.4} ry={1.9} rot={-40} />
    </Sticker>
  );
}

/** Keyed by answer. Decorative by default (the answer's word is beside it); give a `title` when it stands alone. */
export const ENERGY_STICKERS: Readonly<Record<Energy, StickerComponent>> = { low: LowSticker, okay: OkaySticker, good: GoodSticker };

export function EnergySticker({ energy, ...p }: StickerProps & { energy: Energy }) {
  const Art = ENERGY_STICKERS[energy];
  return <Art {...p} />;
}
