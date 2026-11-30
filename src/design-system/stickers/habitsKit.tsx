/**
 * Habit icon kit: shared pieces for the habit stickers (habitsCare/Home/Move/Mind/Joy/Sky.tsx) — the sprout buddy
 * who acts out the people emoji (a simplified Sprout: jelly-green ball, two almond leaves, the Sprout's face),
 * plus small props (twinkles, music notes, steam, "z"s, drops, hearts). Same look as core.tsx.
 */
import { Blob, Detail, Gloss, INK, Line, Tube, ellipse, leaf, sparkle } from './core';

const f = (n: number) => Number(n.toFixed(2));

/** The buddy's palette (the Sprout's jelly body and leaves, sampled from StagePortrait). */
export const BUDDY = { body: '#e8f7b6', shade: '#c4df86', limb: '#d6ee9a', leaf: '#a0cc68', leafShade: '#77a656', blush: '#ffb2a8' } as const;

export type BuddyEyes = 'open' | 'closed' | 'happy';

/** The Sprout's face for a head of radius `r` centred at (x, y) (art pass only). */
export function BuddyFace({ x, y, r, eyes = 'open', mouth = 'smile' }: { x: number; y: number; r: number; eyes?: BuddyEyes; mouth?: 'smile' | 'open' | 'o' }) {
  const gap = r * 0.38;
  const lw = Math.max(1.3, r * 0.085);
  const line = { fill: 'none', stroke: INK, strokeWidth: lw, strokeLinecap: 'round' as const };
  const ey = y - r * 0.04;
  const ew = r * 0.15;
  return (
    <Detail>
      {[-1, 1].map((sd) => {
        const ex = x + sd * gap;
        return (
          <g key={sd}>
            {eyes === 'open' && (
              <>
                <ellipse cx={ex} cy={ey} rx={r * 0.12} ry={r * 0.135} fill={INK} />
                {r >= 12 && <circle cx={ex - r * 0.035} cy={ey - r * 0.05} r={r * 0.045} fill="#fff" />}
              </>
            )}
            {eyes === 'closed' && <path d={`M${f(ex - ew)} ${f(ey - r * 0.02)}Q${f(ex)} ${f(ey + r * 0.15)} ${f(ex + ew)} ${f(ey - r * 0.02)}`} {...line} />}
            {eyes === 'happy' && <path d={`M${f(ex - ew)} ${f(ey + r * 0.06)}Q${f(ex)} ${f(ey - r * 0.14)} ${f(ex + ew)} ${f(ey + r * 0.06)}`} {...line} />}
            <ellipse cx={x + sd * r * 0.6} cy={y + r * 0.16} rx={r * 0.13} ry={r * 0.08} fill={BUDDY.blush} />
          </g>
        );
      })}
      {mouth === 'smile' && <path d={`M${f(x - r * 0.15)} ${f(y + r * 0.1)}Q${f(x)} ${f(y + r * 0.26)} ${f(x + r * 0.15)} ${f(y + r * 0.1)}`} {...line} />}
      {mouth === 'open' && (
        <path
          d={`M${f(x - r * 0.16)} ${f(y + r * 0.1)}Q${f(x)} ${f(y + r * 0.12)} ${f(x + r * 0.16)} ${f(y + r * 0.1)}Q${f(x)} ${f(y + r * 0.42)} ${f(x - r * 0.16)} ${f(y + r * 0.1)}Z`}
          fill="#e8607a"
          stroke={INK}
          strokeWidth={lw * 0.9}
          strokeLinejoin="round"
        />
      )}
      {mouth === 'o' && <ellipse cx={x} cy={y + r * 0.2} rx={r * 0.075} ry={r * 0.09} fill={INK} />}
    </Detail>
  );
}

/**
 * The sprout buddy: a jelly-green ball of radius `r` at (x, y) with two leaves at the crown, the face and a gloss.
 * `tilt` leans the whole buddy (degrees). Limbs are Tubes drawn by each icon (before the buddy = behind it).
 */
export function Buddy({ x, y, r, tilt = 0, eyes = 'open', mouth = 'smile' }: { x: number; y: number; r: number; tilt?: number; eyes?: BuddyEyes; mouth?: 'smile' | 'open' | 'o' }) {
  const top = y - r * 0.86;
  const len = r * 0.9;
  const w = r * 0.25;
  return (
    <g transform={tilt ? `rotate(${tilt} ${x} ${y})` : undefined}>
      <Blob d={leaf(x - r * 0.06, top, -136, len, w)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={leaf(x + r * 0.06, top, -44, len, w)} fill={BUDDY.leaf} shade={BUDDY.leafShade} off={[-0.8, -1.1]} sw={2.2} />
      <Blob d={ellipse(x, y, r, r * 0.94)} fill={BUDDY.body} shade={BUDDY.shade} off={[-r * 0.13, -r * 0.17]} />
      <BuddyFace x={x} y={y + r * 0.08} r={r} eyes={eyes} mouth={mouth} />
      <Gloss x={x - r * 0.48} y={y - r * 0.5} rx={r * 0.24} ry={r * 0.13} rot={-38} />
    </g>
  );
}

/** A buddy limb (arm or leg) along `d`: jelly green with ink edges and round ends. */
export function Limb({ d, w = 5.4 }: { d: string; w?: number }) {
  return <Tube d={d} w={w} fill={BUDDY.limb} edge={1.7} />;
}

/** A little twinkle (its own small shape, so it gets the die-cut rim). */
export const Twinkle = ({ x, y, s, fill = '#fff6c8' }: { x: number; y: number; s: number; fill?: string }) => (
  <Blob d={sparkle(x, y, s)} fill={fill} sw={1.6} />
);

/** A filled music note (♪) whose head sits at (x, y); `s` = 1 is about 9 units tall. */
export function Note({ x, y, s = 1, fill = INK }: { x: number; y: number; s?: number; fill?: string }) {
  const stemX = x + 2.3 * s;
  return (
    <>
      <Line d={`M${f(stemX)} ${f(y - 0.2 * s)}V${f(y - 8.6 * s)}Q${f(stemX + 3.4 * s)} ${f(y - 7.6 * s)} ${f(stemX + 3.6 * s)} ${f(y - 4.6 * s)}`} w={1.9} color={fill} />
      <Blob d={ellipse(x, y, 2.7 * s, 2.1 * s)} fill={fill} sw={1.1} ink={fill} />
    </>
  );
}

/** Rising steam: an S-curve from (x, y) up `h` units. */
export const steam = (x: number, y: number, h: number, sway = 2.6) =>
  `M${f(x)} ${f(y)}C${f(x - sway)} ${f(y - h * 0.2)} ${f(x - sway)} ${f(y - h * 0.38)} ${f(x)} ${f(y - h * 0.5)}C${f(x + sway)} ${f(y - h * 0.62)} ${f(x + sway)} ${f(y - h * 0.8)} ${f(x)} ${f(y - h)}`;

/** A bold "Z" (top-left at x, y; `s` wide and tall). */
export const zee = (x: number, y: number, s: number) => `M${f(x)} ${f(y)}H${f(x + s)}L${f(x)} ${f(y + s)}H${f(x + s)}`;

/** A teardrop with its point up, centred near (x, y). */
export const drop = (x: number, y: number, s: number) =>
  `M${f(x)} ${f(y - s)}C${f(x + s * 0.55)} ${f(y - s * 0.25)} ${f(x + s * 0.7)} ${f(y + s * 0.2)} ${f(x + s * 0.7)} ${f(y + s * 0.45)}A${f(s * 0.7)} ${f(s * 0.7)} 0 0 1 ${f(x - s * 0.7)} ${f(y + s * 0.45)}C${f(x - s * 0.7)} ${f(y + s * 0.2)} ${f(x - s * 0.55)} ${f(y - s * 0.25)} ${f(x)} ${f(y - s)}Z`;

/** A plump heart: lobes at `top`, half width `w`. */
export function heart(cx: number, top: number, w: number, tip = 1.7): string {
  const P = (u: number, v: number) => `${f(cx + u * w)} ${f(top + v * w)}`;
  return (
    `M${P(0, tip)}C${P(-0.52, tip - 0.32)} ${P(-1.03, tip - 0.68)} ${P(-1.03, 0.6)}` +
    `C${P(-1.03, 0.24)} ${P(-0.75, 0)} ${P(-0.43, 0)}C${P(-0.22, 0)} ${P(-0.07, 0.11)} ${P(0, 0.27)}` +
    `C${P(0.07, 0.11)} ${P(0.22, 0)} ${P(0.43, 0)}C${P(0.75, 0)} ${P(1.03, 0.24)} ${P(1.03, 0.6)}` +
    `C${P(1.03, tip - 0.68)} ${P(0.52, tip - 0.32)} ${P(0, tip)}Z`
  );
}

/** Motion lines (short strokes) for speed or a swoosh. */
export function Swoosh({ d, w = 2 }: { d: string; w?: number }) {
  return <Line d={d} w={w} />;
}
