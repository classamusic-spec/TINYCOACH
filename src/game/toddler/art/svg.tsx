/**
 * Shared SVG helpers for the Little Sprouts "sticker" art style:
 * glossy rounded shapes, thick dark outlines, soft gradients.
 */
import { useId, type CSSProperties, type ReactNode } from 'react';
// Motion classes (blink, sway, bounce…) travel with the art wherever it is used.
import '../toddler.css';

/** useId() output sanitized for use inside url(#…) references. */
export function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export interface ArtProps {
  size?: number | string;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

export function Svg({
  size = 96,
  viewBox = '0 0 100 100',
  className,
  style,
  title,
  children,
}: ArtProps & { viewBox?: string; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox={viewBox}
      className={className}
      style={{ overflow: 'visible', ...style }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title && <title>{title}</title>}
      {children}
    </svg>
  );
}

/** Soft white highlight blob — the signature "glossy sticker" shine. */
export function Gloss({ cx, cy, rx, ry, rotate = -30, opacity = 0.85 }: { cx: number; cy: number; rx: number; ry: number; rotate?: number; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#fff" opacity={opacity} transform={`rotate(${rotate} ${cx} ${cy})`} />;
}

export function GroundShadow({ cx = 50, cy = 94, rx = 30, ry = 4.5, opacity = 0.16 }: { cx?: number; cy?: number; rx?: number; ry?: number; opacity?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#24402F" opacity={opacity} />;
}

/** Linear top→bottom gradient definition. */
export function VGrad({ id, from, to, mid }: { id: string; from: string; to: string; mid?: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={from} />
      {mid && <stop offset="0.55" stopColor={mid} />}
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
}

/** Radial "lit from top-left" gradient for round bodies. */
export function BallGrad({ id, light, base, dark }: { id: string; light: string; base: string; dark: string }) {
  return (
    <radialGradient id={id} cx="0.38" cy="0.32" r="0.75">
      <stop offset="0" stopColor={light} />
      <stop offset="0.55" stopColor={base} />
      <stop offset="1" stopColor={dark} />
    </radialGradient>
  );
}

/** Kawaii face pieces in a local 0..100 space. */
export function DotEye({ x, y, r = 5, color = '#1F2A1C' }: { x: number; y: number; r?: number; color?: string }) {
  return (
    <g className="ls-blink">
      <ellipse cx={x} cy={y} rx={r} ry={r * 1.15} fill={color} />
      <circle cx={x + r * 0.35} cy={y - r * 0.45} r={r * 0.38} fill="#fff" />
    </g>
  );
}

export function Smile({ x, y, w = 8, color = '#1F2A1C', sw = 2.6 }: { x: number; y: number; w?: number; color?: string; sw?: number }) {
  return <path d={`M${x - w / 2} ${y} Q${x} ${y + w * 0.7} ${x + w / 2} ${y}`} fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" />;
}

export function Blush({ x, y, rx = 5, ry = 3, opacity = 0.75 }: { x: number; y: number; rx?: number; ry?: number; opacity?: number }) {
  return <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="#F49A9A" opacity={opacity} />;
}

/** Four-point sparkle star. */
export function SparklePath({ x, y, s, fill = '#FFF6C8', stroke = '#E8B23A', sw = 1.5 }: { x: number; y: number; s: number; fill?: string; stroke?: string; sw?: number }) {
  const d = `M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s} Z`;
  return <path d={d} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" />;
}
