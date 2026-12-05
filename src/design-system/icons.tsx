/**
 * Brand icons (original). Generic UI glyphs come from lucide-react; these
 * cover Mallow Days-specific concepts so they match the companion art.
 * Naming follows ui__icon__{name}.
 */
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };

export function DewdropIcon({ size = 22, ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
      <defs>
        <linearGradient id="dew-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9be0ff" />
          <stop offset="1" stopColor="#3a9fe0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5c3.6 4.6 6.5 8.3 6.5 11.8a6.5 6.5 0 0 1-13 0C5.5 10.8 8.4 7.1 12 2.5Z"
        fill="url(#dew-g)"
        stroke="#1f6fa8"
        strokeWidth="1.4"
      />
      <ellipse cx="9.6" cy="13.2" rx="1.5" ry="2.3" fill="#fff" opacity=".85" transform="rotate(-18 9.6 13.2)" />
    </svg>
  );
}

export function SunbeamIcon({ size = 22, ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
      <g stroke="#d99a0e" strokeWidth="1.6" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line
              key={i}
              x1={12 + Math.cos(a) * 7.4}
              y1={12 + Math.sin(a) * 7.4}
              x2={12 + Math.cos(a) * 10}
              y2={12 + Math.sin(a) * 10}
            />
          );
        })}
      </g>
      <circle cx="12" cy="12" r="5.2" fill="#ffd23f" stroke="#d99a0e" strokeWidth="1.4" />
      <circle cx="10.4" cy="10.4" r="1.3" fill="#fff6c8" />
    </svg>
  );
}

export function LeafXpIcon({ size = 22, ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
      <path
        d="M4 19C4 10 10 4 20 4c0 10-6 16-15 16"
        fill="#9fd47a"
        stroke="#2f5e2a"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5 19c3-4 6-7 11-11" stroke="#2f5e2a" strokeWidth="1.4" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function HeartJoyIcon({ size = 18, filled = true, ...p }: P & { filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden {...p}>
      <path
        d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20Z"
        fill={filled ? '#f48ba0' : 'none'}
        stroke="#c8566e"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {filled && <ellipse cx="9" cy="10" rx="1.3" ry="1.8" fill="#fff" opacity=".7" />}
    </svg>
  );
}

export function SproutMark({ size = 28, ...p }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden {...p}>
      <path d="M32 26c-2-9-10-15-20-15 0 10 8 17 20 15Z" fill="#9fd47a" stroke="#2f5e2a" strokeWidth="3" strokeLinejoin="round" />
      <path d="M32 26c2-9 10-15 20-15 0 10-8 17-20 15Z" fill="#9fd47a" stroke="#2f5e2a" strokeWidth="3" strokeLinejoin="round" />
      <circle cx="32" cy="41" r="17" fill="#dff3b0" stroke="#2f5e2a" strokeWidth="3" />
      <ellipse cx="24.5" cy="34" rx="4.5" ry="2.8" fill="#fff" opacity=".9" transform="rotate(-25 24.5 34)" />
      <circle cx="26" cy="42" r="2.6" fill="#1f2a1c" />
      <circle cx="38" cy="42" r="2.6" fill="#1f2a1c" />
      <ellipse cx="21.5" cy="46" rx="3" ry="1.8" fill="#f49a9a" />
      <ellipse cx="42.5" cy="46" rx="3" ry="1.8" fill="#f49a9a" />
      <path d="M29 47c1.8 1.8 4.2 1.8 6 0" stroke="#1f2a1c" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </svg>
  );
}
