/**
 * The care dock's two crafted icons (care batch), drawn in the same line language as its lucide icons (24 px box,
 * round caps and joins, one tint, stroke ≈ 2.4) with one soft tinted fill for depth. Decorative: the dock button
 * carries the name ("Feed Mallow", "Play Mallow").
 * - Play: a striped toy ball (beach-ball style: one gore filled, the valve cap on top), tilted −20° for a playful look.
 *   The 3D toy the play clip throws is the same ball (world/careProps.ts).
 * - Feed: a little bowl with a berry and a leaf.
 * Asset names: ui__icon__care-play, ui__icon__care-feed.
 */
import type { ReactNode } from 'react';

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

function Frame({ size = 24, color = 'currentColor', strokeWidth = 2.4, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export function PlayBallIcon(p: IconProps) {
  const c = p.color ?? 'currentColor';
  return (
    <Frame {...p}>
      <g transform="rotate(-20 12 12)">
        <path d="M10.6 5.5C6.6 8.6 6.4 16.4 9.4 21C10.9 21.4 13.1 21.4 14.6 21C17.6 16.4 17.4 8.6 13.4 5.5Z" fill={c} fillOpacity={0.28} stroke="none" />
        <circle cx="12" cy="12" r="9.4" />
        <path d="M10.6 5.5C6.6 8.6 6.4 16.4 9.4 21" />
        <path d="M13.4 5.5C17.4 8.6 17.6 16.4 14.6 21" />
        <circle cx="12" cy="5.2" r="1.9" fill={c} stroke="none" />
      </g>
    </Frame>
  );
}

export function FeedBowlIcon(p: IconProps) {
  const c = p.color ?? 'currentColor';
  return (
    <Frame {...p}>
      <path d="M3.6 11.8h16.8c0 4.6-3.8 8.4-8.4 8.4s-8.4-3.8-8.4-8.4Z" fill={c} fillOpacity={0.22} />
      <path d="M12 11.8c0-3.6 1.8-6.4 5.2-7.4.4 3.6-1.6 6.6-5.2 7.4Z" />
      <circle cx="8.3" cy="9.2" r="2.1" fill={c} stroke="none" />
    </Frame>
  );
}
