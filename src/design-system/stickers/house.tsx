/**
 * b10 (Mallow's house): where Mallow sleeps, as drawn stickers in the kit's look (core.tsx: #244b3a ink, two-tone fills,
 * a white gloss, the cream die-cut rim), drawn to read from 32 px (the "inside" cue) to 64 px (the question card):
 * - **Outside** (`SleepOutsideSticker`): Mallow asleep on the lawn under its patchwork quilt, the quilt's own lavender
 *   and pink patches, cream cuff and butter moon (world/tuckQuilt.ts), under a crescent moon;
 * - **Inside** (`HouseSticker`): the island's cottage (the scalloped blue roof, the chimney, the round-topped door,
 *   as in the decor shelf's cottage art) with Mallow in its warm round window: asleep (closed eyes, a moon, z's) or on a
 *   visit (looking out, a puff from the chimney).
 * Mallow is drawn as a small round sprout (two leaves, blush), the same in every picture, so it reads as Mallow at
 * every form. Lazy: only the house's cards, the cue and Settings load it. Asset names: ui__sticker__sleep-outside,
 * ui__sticker__house-{asleep,visit}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, circle, crescent, ellipse, leaf, rrect, sparkle, type StickerProps } from './core';

/** A small "z", drawn as one stroke from (x, y), `s` wide. */
const zPath = (x: number, y: number, s: number) => `M${x} ${y}h${s}l${-s} ${s}h${s}`;

/**
 * Mallow's head: round, with its two leaves and a face, asleep (closed eyes) or awake (looking out). `small`: the
 * window's tiny head, drawn plainer so it still reads at 32 px (finer ink, larger leaves, eyes set wider, no mouth).
 */
function MallowHead({ x, y, r, asleep, small = false }: { x: number; y: number; r: number; asleep: boolean; small?: boolean }) {
  const ey = y + r * 0.05;
  const ex = r * (small ? 0.46 : 0.4);
  const w = r * (small ? 0.2 : 0.24);
  const sw = small ? 0.75 : Math.max(0.9, r * 0.14);
  const leafLen = r * (small ? 1.15 : 0.95);
  const leafW = r * (small ? 0.34 : 0.24);
  const leafInk = small ? 0.8 : Math.max(1.2, r * 0.2);
  return (
    <>
      <Blob d={leaf(x - r * 0.08, y - r * 0.86, -124, leafLen, leafW)} fill="#a0cc68" shade="#77a656" off={[-0.4, -0.4]} sw={leafInk} />
      <Blob d={leaf(x + r * 0.08, y - r * 0.86, -56, leafLen, leafW)} fill="#a0cc68" shade="#77a656" off={[-0.4, -0.4]} sw={leafInk} />
      <Blob d={circle(x, y, r)} fill="#f0fbc4" shade="#d4ec9a" off={[-r * 0.16, -r * 0.2]} sw={small ? 0.95 : Math.max(1.3, r * 0.22)} />
      <Detail>
        <ellipse cx={x - r * 0.64} cy={y + r * 0.34} rx={r * (small ? 0.2 : 0.17)} ry={r * (small ? 0.12 : 0.1)} fill="#ffb2a8" />
        <ellipse cx={x + r * 0.64} cy={y + r * 0.34} rx={r * (small ? 0.2 : 0.17)} ry={r * (small ? 0.12 : 0.1)} fill="#ffb2a8" />
        {asleep ? (
          <>
            <path d={`M${x - ex - w} ${ey} Q${x - ex} ${ey + w} ${x - ex + w} ${ey}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />
            <path d={`M${x + ex - w} ${ey} Q${x + ex} ${ey + w} ${x + ex + w} ${ey}`} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={x - ex} cy={ey} r={r * (small ? 0.15 : 0.13)} fill={INK} />
            <circle cx={x + ex} cy={ey} r={r * (small ? 0.15 : 0.13)} fill={INK} />
            {!small && <circle cx={x - ex - r * 0.04} cy={ey - r * 0.05} r={r * 0.045} fill="#fff" />}
            {!small && <circle cx={x + ex - r * 0.04} cy={ey - r * 0.05} r={r * 0.045} fill="#fff" />}
          </>
        )}
        {!small && <path d={`M${x - r * 0.14} ${y + r * 0.36} Q${x} ${y + r * 0.5} ${x + r * 0.14} ${y + r * 0.36}`} fill="none" stroke={INK} strokeWidth={sw * 0.8} strokeLinecap="round" />}
      </Detail>
    </>
  );
}

/* ---------------------------------------------------------------- outside: under its quilt */

const QUILT = rrect(8.5, 33, 47, 19.5, 6);

export function SleepOutsideSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {/* the night: a crescent moon (tips up and to the right, like the Tuck-in button's) and a twinkle */}
      <Blob d={crescent(50, 12.5, 6.4, 3.7, 5.5, -45)} fill="#ffe07a" shade="#f5c23a" off={[-0.8, -0.8]} sw={2.2} />
      <Blob d={sparkle(39.5, 8.5, 2.6)} fill="#fff3b0" sw={1.5} />
      {/* the lawn */}
      <Blob d="M4.5 53 C6 46.5 12 45 18 45.5 C25 43.5 39 43.5 46 45.5 C52 45 58 46.5 59.5 53 C60 57 57 58.5 53 58.5 H11 C7 58.5 4 57 4.5 53 Z" fill="#a8db78" shade="#86c25a" off={[-1.4, -1.4]}>
        <path d="M10 50.5 l1.2 -2.6 l1.2 2.6 M52 50.5 l1.2 -2.6 l1.2 2.6" fill="none" stroke="#5f9e3e" strokeWidth={1.1} strokeLinecap="round" strokeLinejoin="round" />
      </Blob>
      <MallowHead x={32} y={27} r={9.5} asleep />
      {/* the patchwork quilt (lavender and pink patches, the butter moon on the front patch) and its cream cuff */}
      <Blob d={QUILT} fill="#ab9df2" shade="#9282e6" off={[-1.6, -1.6]}>
        {[
          [8.5, 33],
          [32, 33],
          [20.25, 42.75],
          [43.75, 42.75],
        ].map(([x, y]) => (
          <rect key={`${x}-${y}`} x={x} y={y} width={11.75} height={9.75} fill="#f5b4cb" />
        ))}
        <path d="M20.25 33V52.5M32 33V52.5M43.75 33V52.5M8.5 42.75H55.5" fill="none" stroke="#7d6dd6" strokeWidth={0.9} strokeDasharray="1.6 1.2" />
        <path d={crescent(26.5, 47.6, 3.5, 2.1, 3, -45)} fill="#ffe07a" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
      </Blob>
      <Blob d={rrect(7, 31, 50, 6.5, 3.25)} fill="#fff4e2" shade="#f3d2dc" off={[-0.8, -1]} sw={2.2} />
      {/* asleep */}
      <Line d={zPath(13.5, 19, 4.2)} w={1.7} />
      <Line d={zPath(8.5, 12, 3.2)} w={1.5} />
      <Gloss x={15.5} y={39} rx={2.6} ry={1.1} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- inside: the cottage */

/** The roof's scalloped eave, from x1 back to x0 along y (the decor shelf's cottage). */
function scallops(y: number, x0: number, x1: number, n: number): string {
  const w = (x1 - x0) / n;
  let d = '';
  for (let i = 0; i < n; i += 1) d += `A${(w / 2).toFixed(2)} ${(w / 2.2).toFixed(2)} 0 0 0 ${(x1 - (i + 1) * w).toFixed(2)} ${y}`;
  return d;
}

const WALLS = 'M15 33 H50 L49 53.5 Q32.5 58 16 53.5 Z';
const DOOR = 'M19 53.5 V45 Q19 39.5 24.5 39.5 Q30 39.5 30 45 V54.5 Z';
const ROOF = `M32.5 8 L55 33.5 ${scallops(33.5, 10, 55, 5)} Z`;
const WINDOW = { x: 40.5, y: 43.5, r: 6 };

/**
 * Mallow's cottage with Mallow in its round window. `asleep`: closed eyes, a crescent moon and two z's (it sleeps
 * inside); otherwise it looks out of the window and the chimney puffs (a short visit).
 */
export function HouseSticker({ asleep = true, ...p }: StickerProps & { asleep?: boolean }) {
  const w = WINDOW;
  return (
    <Sticker {...p}>
      {asleep ? (
        <>
          <Blob d={crescent(11, 12.5, 5.8, 3.4, 5, -45)} fill="#ffe07a" shade="#f5c23a" off={[-0.8, -0.8]} sw={2.2} />
          <Line d={zPath(49.5, 14.5, 3.6)} w={1.6} />
          <Line d={zPath(54.5, 7.5, 2.8)} w={1.4} />
        </>
      ) : (
        <Blob d={ellipse(47.2, 6.4, 3.8, 2.6)} fill="#ffffff" shade="#e3ecf3" off={[-0.6, -0.6]} sw={1.8} />
      )}
      <Blob d={rrect(40, 10, 6.5, 13, 1.6)} fill="#cf8061" shade="#b56a4f" off={[-0.8, -0.8]} sw={2.2} />
      <Blob d={WALLS} fill="#fff3dc" shade="#ecd9b6" off={[-1.6, -1.2]}>
        <path d="M12 51.5 Q32.5 56.5 53 51.5 V61 H12 Z" fill="#cfc5b3" />
        <path d="M15.5 51.7 Q32.5 56.3 49.5 51.7" fill="none" stroke="#a99c86" strokeWidth={1.2} />
      </Blob>
      <Blob d={DOOR} fill="#99633b" shade="#7a4c2b" off={[-0.8, -0.8]} sw={2.2}>
        <path d="M24.5 39.5 V55" stroke="#7a4c2b" strokeWidth={1.1} />
        <circle cx={28.2} cy={47.8} r={0.9} fill="#ffd23f" />
      </Blob>
      {/* the round window, lit warm, with Mallow in it */}
      <Blob d={circle(w.x, w.y, w.r)} fill="#ffdf8a" sw={2.2}>
        <circle cx={w.x} cy={w.y - 0.6} r={w.r * 0.72} fill="#fff1c2" />
      </Blob>
      <MallowHead x={w.x} y={w.y + 1.6} r={3.4} asleep={asleep} small />
      <Detail>
        <circle cx={w.x} cy={w.y} r={w.r - 0.15} fill="none" stroke="#8a5a36" strokeWidth={1.1} />
      </Detail>
      <Blob d={ROOF} fill="#6f9be0" shade="#4f78c4" off={[-2, -1.6]}>
        <path d="M22 23 Q25 26.5 28 23 Q31 26.5 34 23 Q37 26.5 40 23 Q43 26.5 45.5 23" fill="none" stroke="#4f78c4" strokeWidth={1.4} />
      </Blob>
      <Blob d={circle(32.5, 8.2, 1.9)} fill="#ffd23f" sw={1.8} />
      <Gloss x={24.5} y={20} rx={1.4} ry={4.2} rot={40} o={0.7} />
    </Sticker>
  );
}

/** The two choices' pictures, by place (the question card and Settings). */
export function SleepPlaceArt({ place, size = 56 }: { place: 'outside' | 'inside'; size?: number }) {
  return place === 'inside' ? <HouseSticker asleep size={size} /> : <SleepOutsideSticker size={size} />;
}
