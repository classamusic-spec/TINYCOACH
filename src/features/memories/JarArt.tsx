/**
 * The Memory Jar: a little glass jar with a cork, holding one folded, softly glowing paper per note
 * (up to a dozen drawn). Decorative — the count is always also said in text next to it.
 */
import { useId } from 'react';

/** Paper slips, bottom row first: x, y, rotation. */
const SLIPS: [number, number, number][] = [
  [36, 98, -14],
  [52, 100, 8],
  [67, 97, -6],
  [43, 88, 18],
  [60, 87, -16],
  [33, 78, 6],
  [50, 77, -4],
  [66, 76, 14],
  [41, 66, -18],
  [58, 65, 10],
  [48, 55, -8],
  [64, 54, 20],
];

export function JarArt({ count, size = 96 }: { count: number; size?: number }) {
  const uid = useId().replace(/:/g, '');
  const id = (n: string) => `${n}-${uid}`;
  const slips = SLIPS.slice(0, Math.max(0, Math.min(SLIPS.length, count)));
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 100 120" aria-hidden className="shrink-0 overflow-visible">
      <defs>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#e7f6f2" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="1" stopColor="#cfe9e2" stopOpacity="0.8" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="50%" cy="72%" r="55%">
          <stop offset="0" stopColor="#ffe08a" stopOpacity={slips.length ? 0.75 : 0} />
          <stop offset="1" stopColor="#ffe08a" stopOpacity="0" />
        </radialGradient>
        <filter id={id('soft')} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* warm light spilling out of the jar */}
      <ellipse cx="50" cy="80" rx="46" ry="40" fill={`url(#${id('glow')})`} />
      {/* jar body */}
      <path
        d="M33 26 h34 v7 q0 4 6 8 q11 7 11 22 v41 q0 11 -11 11 h-46 q-11 0 -11 -11 v-41 q0 -15 11 -22 q6 -4 6 -8 z"
        fill={`url(#${id('glass')})`}
        className="stroke-[#8fbdb3] dark:stroke-[#9fd6c9]"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* glowing paper slips */}
      <g filter={`url(#${id('soft')})`}>
        {slips.map(([x, y, r], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${r})`}>
            <rect x="-7.5" y="-4.5" width="15" height="9" rx="2.2" fill="#fff4c9" stroke="#e7c35e" strokeWidth="1.1" />
            <path d="M-4 -0.5 h8 M-4 2 h5" stroke="#d9b054" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
          </g>
        ))}
      </g>
      {/* glass shine */}
      <path d="M26 58 q1 -10 8 -15" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.85" fill="none" />
      <path d="M24 70 v18" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      {/* cork lid */}
      <rect x="30" y="14" width="40" height="13" rx="4" fill="#d8a46a" stroke="#a87440" strokeWidth="2.2" />
      <path d="M36 18.5 h28 M38 22.5 h22" stroke="#b9854f" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
      {/* a tiny tag on a string */}
      <path d="M70 22 q8 2 9 10" className="stroke-[#a87440] dark:stroke-[#d8a46a]" strokeWidth="1.3" fill="none" />
      <path d="M75 32 l8 -2 l3 7 l-8 2 z" fill="#ffd1dc" stroke="#d98aa0" strokeWidth="1.1" strokeLinejoin="round" />
    </svg>
  );
}
