/**
 * Garden visitor stickers (the Visitor book): the two visitors the stamp set had no motif for. The frog, owl,
 * songbird, ladybug and snail use their stamp motifs (motifsAnimals.tsx, motifsCritters.tsx); every visitor's
 * art key lives on its rule (src/game/rules/visitors.ts `sticker`). Asset names: ui__sticker__{key}.
 */
import { Blob, Detail, Gloss, INK, Sticker, ellipse, type StickerComponent, type StickerProps } from './core';
import { oval } from './motifsCritters';

const f = (n: number) => Number(n.toFixed(2));

/**
 * A spiky back: tips at radius `R` and notches at `r`, from `from` to `to` degrees (clockwise, SVG space), closed
 * by a smooth arc of radius `r` underneath. One path, so one ink line and one die-cut rim.
 */
function spiky(cx: number, cy: number, R: number, r: number, n: number, from: number, to: number): string {
  const pts: string[] = [];
  for (let i = 0; i <= 2 * n; i += 1) {
    const a = ((from + ((to - from) * i) / (2 * n)) * Math.PI) / 180;
    const rr = i % 2 === 0 ? r : R;
    pts.push(`${f(cx + Math.cos(a) * rr)} ${f(cy + Math.sin(a) * rr)}`);
  }
  return `M${pts[0]}L${pts.slice(1).join('L')}A${r} ${r} 0 0 1 ${pts[0]}Z`;
}

/* --------------------------------------------------------------- hedgehog */

const SPINES = spiky(32, 36, 22.6, 17.6, 12, 150, 390);
const FACE = 'M32 56 C21.6 56 15.6 49.6 16 42 C16.4 34.6 22.6 30.6 27.6 32.6 C29.6 31.2 34.4 31.2 36.4 32.6 C41.4 30.6 47.6 34.6 48 42 C48.4 49.6 42.4 56 32 56 Z';
const SKIN = { fill: '#f6dfc0', shade: '#e4c398' } as const;

/** 🦔 The hedgehog who curls up for a nap on rest days. */
export function HedgehogSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(24.6, 56.2, 4, 2.4)} {...SKIN} off={[-0.4, -0.5]} sw={2} />
      <Blob d={ellipse(39.4, 56.2, 4, 2.4)} {...SKIN} off={[-0.4, -0.5]} sw={2} />
      <Blob d={SPINES} fill="#b07f52" shade="#8b5c35">
        <g fill="none" stroke="#c99a6a" strokeWidth={1.5} strokeLinecap="round">
          <path d="M20 22.4 l2.4 3.6 M28.4 18.4 l1 4 M37.6 18.6 l-1 4 M45 23 l-2.6 3.4 M15 31.6 l3.8 1.6 M49.2 31.8 l-3.8 1.6" />
        </g>
      </Blob>
      <Blob d={ellipse(21.6, 33.8, 3.6, 3.4)} {...SKIN} off={[-0.5, -0.6]} sw={2} />
      <Blob d={ellipse(42.4, 33.8, 3.6, 3.4)} {...SKIN} off={[-0.5, -0.6]} sw={2} />
      <Blob d={FACE} {...SKIN} off={[-1.6, -2]} />
      <Detail>
        <ellipse cx={22.8} cy={46} rx={2} ry={1.15} fill="#ffb2a8" />
        <ellipse cx={41.2} cy={46} rx={2} ry={1.15} fill="#ffb2a8" />
        <circle cx={26.8} cy={41.4} r={1.8} fill={INK} />
        <circle cx={37.2} cy={41.4} r={1.8} fill={INK} />
        <circle cx={26.25} cy={40.85} r={0.62} fill="#fff" />
        <circle cx={36.65} cy={40.85} r={0.62} fill="#fff" />
        <ellipse cx={32} cy={45.6} rx={2.5} ry={1.9} fill={INK} />
        <path d="M30.2 49.2 Q32 50.4 33.8 49.2" fill="none" stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      </Detail>
      <Gloss x={21} y={21.6} rx={3} ry={1.6} rot={-38} o={0.75} />
      <Gloss x={24.4} y={36.6} rx={1.8} ry={1} rot={-30} o={0.85} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ bunny */

const FUR = { fill: '#fffaf2', shade: '#e6dccb' } as const;

/** 🐰 The bunny who bounds by on days you move. */
export function BunnySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={oval(25.2, 18.8, 5.4, 12.2, -12)} {...FUR} off={[-0.9, -1.1]}>
        <path d={oval(25.7, 19.8, 2.5, 8.4, -12)} fill="#ffc2d6" />
      </Blob>
      <Blob d={oval(38.8, 18.8, 5.4, 12.2, 12)} {...FUR} off={[-0.9, -1.1]}>
        <path d={oval(38.3, 19.8, 2.5, 8.4, 12)} fill="#ffc2d6" />
      </Blob>
      <Blob d={ellipse(32, 50.2, 12.6, 6.8)} {...FUR} off={[-1, -1.2]} />
      <Blob d={ellipse(25.4, 55.2, 4.6, 2.6)} {...FUR} off={[-0.4, -0.5]} sw={2} />
      <Blob d={ellipse(38.6, 55.2, 4.6, 2.6)} {...FUR} off={[-0.4, -0.5]} sw={2} />
      <Blob d={ellipse(32, 38.4, 15.2, 12.8)} {...FUR} />
      <Detail>
        <ellipse cx={22.6} cy={42.4} rx={2.1} ry={1.2} fill="#ffb2c4" />
        <ellipse cx={41.4} cy={42.4} rx={2.1} ry={1.2} fill="#ffb2c4" />
        <circle cx={26} cy={38} r={1.9} fill={INK} />
        <circle cx={38} cy={38} r={1.9} fill={INK} />
        <circle cx={25.4} cy={37.4} r={0.65} fill="#fff" />
        <circle cx={37.4} cy={37.4} r={0.65} fill="#fff" />
        <path d="M30.4 40.6 H33.6 L32 42.4 Z" fill="#f78fae" stroke={INK} strokeWidth={1} strokeLinejoin="round" />
        <path d="M29.8 44 Q30.9 45.2 32 44 Q33.1 45.2 34.2 44" fill="none" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
      </Detail>
      <Gloss x={21.4} y={31.6} rx={3} ry={1.6} rot={-35} />
      <Gloss x={22.4} y={11.6} rx={1} ry={2.4} rot={-12} o={0.8} />
    </Sticker>
  );
}

/** The new visitor art, keyed by StorySticker (story.tsx). */
export const VISITOR_ART = {
  hedgehog: HedgehogSticker,
  bunny: BunnySticker,
} as const satisfies Readonly<Record<string, StickerComponent>>;
