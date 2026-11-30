/**
 * Postage stamp frame (original art): cream paper with round perforation bites on all four edges, a panel in
 * the card's tint with a thin inner line and a soft sheen, and the motif (`children`) centred on top. Portrait,
 * `size` × round(size × 1.16) px; reads from 44 px (album tile) to ~130 px (the card). The frame is decorative
 * (aria-hidden): give the child a title when it carries meaning. Asset name: ui__stamp__frame.
 */
import type { ReactNode } from 'react';
import { useSvgId } from './core';

const PAPER = '#fffdf6';
const LINE = '#e8d8b8';

/** Centres of `len / pitch` evenly spaced perforation holes along an edge. */
function holes(len: number, pitch: number): number[] {
  const n = Math.max(3, Math.round(len / pitch));
  const step = len / n;
  return Array.from({ length: n }, (_, i) => Number((step * (i + 0.5)).toFixed(2)));
}

export function PostageStamp({
  size,
  tint,
  children,
  className,
  rotate = 0,
}: {
  /** Width in px (the height is 1.16 × the width). */
  size: number;
  /** The panel colour (a postcard's `tint`). */
  tint: string;
  children?: ReactNode;
  className?: string;
  /** Degrees; a small tilt reads as hand-placed. */
  rotate?: number;
}) {
  const W = Math.round(size);
  const H = Math.round(size * 1.16);
  const mask = useSvgId('perf');
  const sheen = useSvgId('sheen');
  // holes ~size/14 apart (never tighter than 4 px); half of each one bites into the paper edge
  const pitch = Math.max(4, size / 14);
  const r = Number((pitch * 0.31).toFixed(2));
  const xs = holes(W, pitch);
  const ys = holes(H, pitch);
  const m = Number(Math.max(3.4, size * 0.09).toFixed(2));
  const pr = Number(Math.max(1.5, size * 0.035).toFixed(2));
  const lw = Number(Math.max(0.8, size / 110).toFixed(2));
  const inset = Number(Math.max(1.6, size * 0.045).toFixed(2));
  const blur = Number(Math.max(1.5, size * 0.035).toFixed(2));
  const drop = Number(Math.max(1, size * 0.022).toFixed(2));
  return (
    <span
      className={className}
      style={{
        position: 'relative',
        display: 'inline-grid',
        placeItems: 'center',
        width: W,
        height: H,
        flex: 'none',
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
      }}
    >
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        aria-hidden
        focusable="false"
        style={{ position: 'absolute', inset: 0, overflow: 'visible', filter: `drop-shadow(0 ${drop}px ${blur}px rgba(60, 40, 10, 0.3))` }}
      >
        <defs>
          <mask id={mask} maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
            <rect width={W} height={H} fill="#fff" />
            <g fill="#000">
              {xs.map((x) => (
                <g key={`x${x}`}>
                  <circle cx={x} cy={0} r={r} />
                  <circle cx={x} cy={H} r={r} />
                </g>
              ))}
              {ys.map((y) => (
                <g key={`y${y}`}>
                  <circle cx={0} cy={y} r={r} />
                  <circle cx={W} cy={y} r={r} />
                </g>
              ))}
            </g>
          </mask>
          <linearGradient id={sheen} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={0.5} />
            <stop offset="0.5" stopColor="#fff" stopOpacity={0} />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill={PAPER} mask={`url(#${mask})`} />
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} rx={pr} fill={tint} />
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} rx={pr} fill={`url(#${sheen})`} />
        <rect
          x={m + inset}
          y={m + inset}
          width={W - 2 * (m + inset)}
          height={H - 2 * (m + inset)}
          rx={Math.max(1, pr * 0.6)}
          fill="none"
          stroke="#fff"
          strokeOpacity={0.7}
          strokeWidth={lw}
        />
        <rect x={m} y={m} width={W - 2 * m} height={H - 2 * m} rx={pr} fill="none" stroke={LINE} strokeWidth={lw} />
      </svg>
      <span style={{ position: 'relative', display: 'grid', placeItems: 'center' }}>{children}</span>
    </span>
  );
}
