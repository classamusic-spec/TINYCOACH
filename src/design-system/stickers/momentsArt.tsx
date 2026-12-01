/**
 * Art for the quiet milestones: the anniversary rosette (a ribbon rosette with the number of days in the middle)
 * and the "complete" rosette that marks a finished postcard set, the whole album or the keepsake shelf in Garden.
 * Sticker kit look (core.tsx). Lazy: only the moments chunk and Garden import it.
 * Asset names: ui__sticker__rosette-{days}, ui__sticker__rosette-complete.
 */
import type { ReactNode } from 'react';
import { Blob, Detail, Gloss, INK, Sticker, circle, puffs, type StickerProps } from './core';

const TAIL = { fill: '#f38d9a', shade: '#de6e7e' } as const;

function scallops(cx: number, cy: number, r: number, n: number) {
  return puffs(
    Array.from({ length: n }, (_, i) => {
      const a = ((-90 + (i * 360) / n) * Math.PI) / 180;
      return [cx + Math.cos(a) * r * 0.84, cy + Math.sin(a) * r * 0.84, r * 0.3] as const;
    }),
  );
}

function Rosette({ children, gold = true, ...p }: StickerProps & { children?: ReactNode; gold?: boolean }) {
  const ring = gold ? { fill: '#ffd86a', shade: '#f0b52a' } : { fill: '#bfe39a', shade: '#93c86a' };
  return (
    <Sticker {...p}>
      <Blob d="M22 40 L15 58 L21.5 55.2 L25.4 60.8 L30.6 43 Z" {...TAIL} off={[-0.8, -1]} sw={2.2} />
      <Blob d="M42 40 L49 58 L42.5 55.2 L38.6 60.8 L33.4 43 Z" {...TAIL} off={[-0.8, -1]} sw={2.2} />
      <Blob d={scallops(32, 27, 21, 14)} {...ring} off={[-1.4, -1.8]} />
      <Blob d={circle(32, 27, 13.2)} fill="#fff8ec" shade="#efe1c4" off={[-1, -1.2]} sw={2.2} />
      {children}
      <Gloss x={22.5} y={14.5} rx={3} ry={1.6} rot={-38} o={0.7} />
    </Sticker>
  );
}

/** An anniversary's rosette: the days together in the middle (365 reads "1 year"). */
export function AnniversaryRosette({ days, ...p }: StickerProps & { days: number }) {
  const year = days >= 365;
  return (
    <Rosette {...p}>
      <Detail>
        <text
          x={32}
          y={year ? 28.6 : days >= 100 ? 31 : 32}
          textAnchor="middle"
          fontFamily="'Fredoka Variable', ui-rounded, system-ui, sans-serif"
          fontWeight={600}
          fontSize={year ? 13 : days >= 100 ? 11 : 13.5}
          fill={INK}
        >
          {year ? '1' : days}
        </text>
        {year && (
          <text x={32} y={35.4} textAnchor="middle" fontFamily="'Fredoka Variable', ui-rounded, system-ui, sans-serif" fontWeight={600} fontSize={5.6} fill={INK}>
            YEAR
          </text>
        )}
      </Detail>
    </Rosette>
  );
}

/** The "complete" rosette: a leaf-green ribbon with a tick (Garden's collections). */
export function CompleteRosette(p: StickerProps) {
  return (
    <Rosette gold={false} {...p}>
      <Detail>
        <path d="M26 27.4 L30.4 31.8 L38.6 22.8" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </Detail>
    </Rosette>
  );
}
