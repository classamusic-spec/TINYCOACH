/**
 * Duotone onboarding icons (original), drawn like the tab and care icons: 28×28, rounded 2.1 strokes in
 * currentColor over one soft tint. They replace emoji in the goals, the "kind by design" list and the
 * experience choice, so every platform shows the same art. Naming follows ui__icon__{name}.
 */
import type { ReactNode } from 'react';
import clsx from 'clsx';

export type OnboardingIconName =
  | 'routines'
  | 'organized'
  | 'focus'
  | 'selfcare'
  | 'easier'
  | 'rest'
  | 'heart'
  | 'care'
  | 'device'
  | 'standard'
  | 'simplified';

const line = { stroke: 'currentColor', strokeWidth: 2.1, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };

const ART: Record<OnboardingIconName, ReactNode> = {
  // Sunrise over a gentle horizon.
  routines: (
    <>
      <path d="M8.2 19.5a5.8 5.8 0 0 1 11.6 0Z" fill="#ffe27a" />
      <path d="M8.2 19.5a5.8 5.8 0 0 1 11.6 0" {...line} />
      <path d="M4 19.5h20M9 23.5h10M14 5.8v2.6M6.6 9.6l1.8 1.8M21.4 9.6l-1.8 1.8" {...line} />
    </>
  ),
  // A tidy basket.
  organized: (
    <>
      <path d="M6.2 12.8h15.6l-1.5 8.6a1.8 1.8 0 0 1-1.8 1.5H9.5a1.8 1.8 0 0 1-1.8-1.5Z" fill="#ffd9b0" />
      <path d="M4.5 12.8h19M6.2 12.8l1.5 8.6a1.8 1.8 0 0 0 1.8 1.5h9a1.8 1.8 0 0 0 1.8-1.5l1.5-8.6" {...line} />
      <path d="M9.4 12.8 12 6.6M18.6 12.8 16 6.6M11.3 16.4v3.2M14 16.4v3.2M16.7 16.4v3.2" {...line} />
    </>
  ),
  // A soft target.
  focus: (
    <>
      <circle cx="14" cy="14" r="5" fill="#cfe6ff" />
      <circle cx="14" cy="14" r="9.4" {...line} />
      <circle cx="14" cy="14" r="5" {...line} />
      <circle cx="14" cy="14" r="1.4" fill="currentColor" />
    </>
  ),
  // A warm cup with steam.
  selfcare: (
    <>
      <path d="M6.4 12.4h12.8v4a5.6 5.6 0 0 1-5.6 5.6h-1.6a5.6 5.6 0 0 1-5.6-5.6Z" fill="#ffd0dc" />
      <path d="M6.4 12.4h12.8v4a5.6 5.6 0 0 1-5.6 5.6h-1.6a5.6 5.6 0 0 1-5.6-5.6Z" {...line} />
      <path d="M19.2 13.6h1.2a2.6 2.6 0 0 1 0 5.2h-1.4M5.4 24.6h15.2" {...line} />
      <path d="M10.6 9.2c-.9-1.1.9-2.1 0-3.3M14.4 9.2c-.9-1.1.9-2.1 0-3.3" {...line} strokeWidth={1.8} />
    </>
  ),
  // Little steps up.
  easier: (
    <>
      <path d="M4.6 23.2v-5h5.2v-5h5.2v-5h5.2v-3.4h3.2v18.4Z" fill="#d6d0f5" />
      <path d="M4.6 23.2h5.2v-5h5.2v-5h5.2v-5h3.6" {...line} />
      <path d="M4.6 23.2h18.8" {...line} />
    </>
  ),
  // A sleepy moon and a star.
  rest: (
    <>
      <path d="M20.6 17.6a8.2 8.2 0 0 1-10.2-10.9 8.6 8.6 0 1 0 10.2 10.9Z" fill="#d6d0f5" />
      <path d="M20.6 17.6a8.2 8.2 0 0 1-10.2-10.9 8.6 8.6 0 1 0 10.2 10.9Z" {...line} />
      <path d="M20 5.2v3.4M18.3 6.9h3.4" {...line} strokeWidth={1.8} />
    </>
  ),
  // A round, happy heart.
  heart: (
    <>
      <path d="M14 22.6s-8.2-4.9-8.2-11a4.6 4.6 0 0 1 8.2-2.8 4.6 4.6 0 0 1 8.2 2.8c0 6.1-8.2 11-8.2 11Z" fill="#ffd0dc" />
      <path d="M14 22.6s-8.2-4.9-8.2-11a4.6 4.6 0 0 1 8.2-2.8 4.6 4.6 0 0 1 8.2 2.8c0 6.1-8.2 11-8.2 11Z" {...line} />
      <path d="M9.6 11.4a2.2 2.2 0 0 1 1.8-1.6" {...line} strokeWidth={1.7} />
    </>
  ),
  // A sprout in a pot.
  care: (
    <>
      <path d="M8.4 16.2h11.2l-1.3 6.2a1.6 1.6 0 0 1-1.6 1.3h-5.4a1.6 1.6 0 0 1-1.6-1.3Z" fill="#ffd9b0" />
      <path d="M14 13.4c-.2-3.4-2.6-5.6-6-5.4.1 3.3 2.6 5.4 6 5.4ZM14 13.4c.2-3.4 2.6-5.6 6-5.4-.1 3.3-2.6 5.4-6 5.4Z" fill="#bfe69a" />
      <path d="M7.2 16.2h13.6M8.4 16.2l1.3 6.2a1.6 1.6 0 0 0 1.6 1.3h5.4a1.6 1.6 0 0 0 1.6-1.3l1.3-6.2M14 16.2v-2.8" {...line} />
      <path d="M14 13.4c-.2-3.4-2.6-5.6-6-5.4.1 3.3 2.6 5.4 6 5.4ZM14 13.4c.2-3.4 2.6-5.6 6-5.4-.1 3.3-2.6 5.4-6 5.4Z" {...line} strokeWidth={1.8} />
    </>
  ),
  // A small padlock: your garden stays here.
  device: (
    <>
      <rect x="6.6" y="12.4" width="14.8" height="11" rx="3.2" fill="#ffe8a8" />
      <rect x="6.6" y="12.4" width="14.8" height="11" rx="3.2" {...line} />
      <path d="M9.8 12.4V9.6a4.2 4.2 0 0 1 8.4 0v2.8M14 16.6v2.6" {...line} />
    </>
  ),
  // The whole day at a glance: a few tiles.
  standard: (
    <>
      <rect x="5" y="5" width="8" height="8" rx="2.4" fill="#bfe69a" />
      <rect x="5" y="5" width="8" height="8" rx="2.4" {...line} />
      <rect x="15" y="5" width="8" height="8" rx="2.4" {...line} />
      <rect x="5" y="15" width="8" height="8" rx="2.4" {...line} />
      <rect x="15" y="15" width="8" height="8" rx="2.4" {...line} />
    </>
  ),
  // One big, friendly button.
  simplified: (
    <>
      <rect x="4.6" y="7.6" width="18.8" height="12.8" rx="6.4" fill="#ffe27a" />
      <rect x="4.6" y="7.6" width="18.8" height="12.8" rx="6.4" {...line} />
      <path d="m10.6 14.2 2.3 2.3 4.5-4.8" {...line} />
    </>
  ),
};

export function OnboardingIcon({ name, size = 24, className }: { name: OnboardingIconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" fill="none" aria-hidden className={className}>
      {ART[name]}
    </svg>
  );
}

/** A tile that holds one icon (goal, promise or style). */
export function IconTile({ name, size = 'md', className }: { name: OnboardingIconName; size?: 'md' | 'lg'; className?: string }) {
  return (
    <span
      className={clsx(
        'grid shrink-0 place-items-center bg-white/85 text-ink ring-1 ring-black/5 dark:bg-white/10 dark:ring-white/10',
        size === 'lg' ? 'size-11 rounded-2xl' : 'size-9 rounded-xl',
        className,
      )}
      aria-hidden
    >
      <OnboardingIcon name={name} size={size === 'lg' ? 26 : 22} />
    </span>
  );
}
