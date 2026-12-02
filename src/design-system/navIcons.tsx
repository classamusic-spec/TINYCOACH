/**
 * Duotone tab icons (original, rounded to match the sticker art).
 * Active state fills the shape with a soft tint behind the line art.
 */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { active?: boolean; size?: number };

const base = (size: number) => ({ width: size, height: size, viewBox: '0 0 28 28', fill: 'none', 'aria-hidden': true as const });
const line = { stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export function NavHome({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && <path d="M5.5 13.2 14 6l8.5 7.2V22a1.6 1.6 0 0 1-1.6 1.6H7.1A1.6 1.6 0 0 1 5.5 22Z" fill="#bfe69a" />}
      <path d="M4 13.6 14 5l10 8.6" {...line} />
      <path d="M6.4 12v9.8c0 .9.7 1.6 1.6 1.6h12c.9 0 1.6-.7 1.6-1.6V12" {...line} />
      <path d="M11.5 23.4v-4.6a2.5 2.5 0 0 1 5 0v4.6" {...line} />
      <path d="M19 6.5c0-1.8 1.2-3 3-3 0 1.8-1.2 3-3 3Zm0 0v2.6" {...line} strokeWidth={1.7} />
    </svg>
  );
}

export function NavHabits({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && <rect x="4.5" y="4.5" width="19" height="19" rx="5.5" fill="#bfe69a" />}
      <rect x="4.5" y="4.5" width="19" height="19" rx="5.5" {...line} />
      <path d="m8.6 11 1.8 1.8 3.2-3.4" {...line} />
      <path d="M16 11h3.4M8.8 17.4h10.6" {...line} />
    </svg>
  );
}

export function NavCoach({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && <path d="M5 12.5c0-4.4 4-7.5 9-7.5s9 3.1 9 7.5S19 20 14 20c-1 0-2-.1-2.9-.4L6.5 22l1.1-4C6 16.7 5 14.7 5 12.5Z" fill="#ffd0dc" />}
      <path d="M5 12.5c0-4.4 4-7.5 9-7.5s9 3.1 9 7.5S19 20 14 20c-1 0-2-.1-2.9-.4L6.5 22l1.1-4C6 16.7 5 14.7 5 12.5Z" {...line} />
      <path d="M14 15.6s-3.2-1.9-3.2-4.1a1.7 1.7 0 0 1 3.2-.8 1.7 1.7 0 0 1 3.2.8c0 2.2-3.2 4.1-3.2 4.1Z" {...line} strokeWidth={1.8} />
    </svg>
  );
}

export function NavGarden({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && <path d="M8 17h12l-1.4 5.4a1.6 1.6 0 0 1-1.5 1.2h-6.2a1.6 1.6 0 0 1-1.5-1.2Z" fill="#ffd9b0" />}
      {active && <circle cx="14" cy="8.6" r="3.2" fill="#ffe27a" />}
      <path d="M7 17h14M8 17l1.4 5.4a1.6 1.6 0 0 0 1.5 1.2h6.2a1.6 1.6 0 0 0 1.5-1.2L20 17" {...line} />
      <path d="M14 17v-5.2" {...line} />
      <circle cx="14" cy="8.6" r="3.2" {...line} />
      <path d="M14 13.6c-1.2-2.1-3.4-2.6-5.2-2 .4 2 2.4 3 5.2 2Z" {...line} strokeWidth={1.7} />
    </svg>
  );
}

/** The Island tab (flavor pass): a floating island with a round tree, and a small cloud beside it. */
export function NavIsland({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && (
        <path
          d="M3.6 15.6c2.4-1.5 6-2.2 10.4-2.2s8 .7 10.4 2.2c-.6 2.6-4.1 3.7-6 6.2-1.1 1.4-2.6 2.2-4.4 2.2s-3.3-.8-4.4-2.2c-1.9-2.5-5.4-3.6-6-6.2Z"
          fill="#bfe69a"
        />
      )}
      <path d="M3.6 15.6c2.4-1.5 6-2.2 10.4-2.2s8 .7 10.4 2.2" {...line} />
      <path d="M3.6 15.6c.6 2.6 4.1 3.7 6 6.2 1.1 1.4 2.6 2.2 4.4 2.2s3.3-.8 4.4-2.2c1.9-2.5 5.4-3.6 6-6.2" {...line} />
      <path d="M10.4 13.4v-2.1" {...line} />
      <path d="M7.3 9.6a2.5 2.5 0 0 1 2-3.7 2.9 2.9 0 0 1 5.4.6 2 2 0 0 1-.3 4H9.1a1.9 1.9 0 0 1-1.8-.9Z" {...line} strokeWidth={1.9} />
      <path d="M18.4 6.2h4.4a1.6 1.6 0 0 0 0-3.2 2.2 2.2 0 0 0-4.1-.3 1.8 1.8 0 0 0-.3 3.5Z" {...line} strokeWidth={1.7} />
    </svg>
  );
}

export function NavSettings({ active, size = 26, ...p }: P) {
  return (
    <svg {...base(size)} {...p}>
      {active && <circle cx="14" cy="14" r="7.5" fill="#d6d0f5" />}
      <path
        d="M14 4.5l1.6 2.4 2.8-.6.7 2.8 2.7 1-.9 2.7 1.8 2.2-2.3 1.7.3 2.9-2.9.3-1.3 2.6L14 21.9l-2.5 1.6-1.3-2.6-2.9-.3.3-2.9-2.3-1.7 1.8-2.2-.9-2.7 2.7-1 .7-2.8 2.8.6Z"
        {...line}
        strokeWidth={1.9}
      />
      <circle cx="14" cy="14" r="3.4" {...line} />
    </svg>
  );
}
