/**
 * Mallow Days brand: the Sprout logomark (owner reference stage 1, refined as
 * a glossy sticker) and the wordmark with a leaf dotting the "i".
 * Asset names: ui__logo__mark, ui__logo__wordmark, ui__logo__lockup.
 */
import { useId } from 'react';
import clsx from 'clsx';

export function LogoMark({ size = 96, animated = false, className }: { size?: number; animated?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" className={className} role="img" aria-label="Mallow Days">
      <defs>
        <radialGradient id={`body-${id}`} cx="38%" cy="32%" r="78%">
          <stop offset="0" stopColor="#f6fdde" />
          <stop offset="0.55" stopColor="#d9f1a6" />
          <stop offset="1" stopColor="#b5dc78" />
        </radialGradient>
        <linearGradient id={`leaf-${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c6ec8c" />
          <stop offset="1" stopColor="#8cc65a" />
        </linearGradient>
        <radialGradient id={`halo-${id}`} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#fff6c8" stopOpacity="0.95" />
          <stop offset="1" stopColor="#fff6c8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="66" r="54" fill={`url(#halo-${id})`} />
      <ellipse cx="60" cy="108" rx="26" ry="5" fill="#2f5e2a" opacity="0.16" />
      <g className={animated ? 'tc-leaf-l' : undefined} style={{ transformOrigin: '60px 42px' }}>
        <path d="M60 43 C48 40 33 30 30 12 C46 12 58 23 60 43 Z" fill={`url(#leaf-${id})`} stroke="#2f5e2a" strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M57.5 39 C50 33 41 24 37 17" stroke="#6fb046" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
      <g className={animated ? 'tc-leaf-r' : undefined} style={{ transformOrigin: '60px 42px' }}>
        <path d="M60 43 C72 40 87 30 90 12 C74 12 62 23 60 43 Z" fill={`url(#leaf-${id})`} stroke="#2f5e2a" strokeWidth="3.4" strokeLinejoin="round" />
        <path d="M62.5 39 C70 33 79 24 83 17" stroke="#6fb046" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </g>
      <rect x="57.4" y="38" width="5.2" height="9" rx="2.6" fill="#7cbb4f" stroke="#2f5e2a" strokeWidth="2" />
      <circle cx="60" cy="74" r="33" fill={`url(#body-${id})`} stroke="#2f5e2a" strokeWidth="3.8" />
      <path d="M31 82 A31 31 0 0 0 89 82 A36 22 0 0 1 31 82 Z" fill="#a5d36a" opacity="0.5" />
      <ellipse cx="46" cy="58" rx="9.5" ry="5" transform="rotate(-30 46 58)" fill="#fff" opacity="0.92" />
      <circle cx="73" cy="56" r="2.4" fill="#fff" opacity="0.75" />
      <g className={animated ? 'tc-blink' : undefined} style={{ transformOrigin: '60px 74px' }}>
        <ellipse cx="50" cy="74" rx="4.1" ry="4.8" fill="#1d2a1b" />
        <ellipse cx="70" cy="74" rx="4.1" ry="4.8" fill="#1d2a1b" />
        <circle cx="51.5" cy="72.2" r="1.6" fill="#fff" />
        <circle cx="71.5" cy="72.2" r="1.6" fill="#fff" />
      </g>
      <ellipse cx="41" cy="81" rx="5" ry="2.9" fill="#f59a9a" />
      <ellipse cx="79" cy="81" rx="5" ry="2.9" fill="#f59a9a" />
      <path d="M55.5 81.5 Q60 86 64.5 81.5" stroke="#1d2a1b" strokeWidth="2.5" strokeLinecap="round" fill="none" />
      <path d="M97 30 Q98.2 35.8 104 37 Q98.2 38.2 97 44 Q95.8 38.2 90 37 Q95.8 35.8 97 30 Z" fill="#ffd23f" className={animated ? 'tc-twinkle' : undefined} />
      <path d="M22 60 Q22.8 63.2 26 64 Q22.8 64.8 22 68 Q21.2 64.8 18 64 Q21.2 63.2 22 60 Z" fill="#ffffff" className={animated ? 'tc-twinkle tc-twinkle-2' : undefined} />
    </svg>
  );
}

/** Small leaf used to dot the "i" in the wordmark. */
function DotLeaf({ className, top = '-0.06em' }: { className?: string; top?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={{ width: '0.44em', height: '0.44em', top }} aria-hidden>
      <path d="M4 20C4 11 10 4 21 4c0 11-7 17-17 16Z" fill="#8cc65a" stroke="#2f5e2a" strokeWidth="2.4" strokeLinejoin="round" />
      <path d="M6 18c4-5 8-8 12-11" stroke="#2f5e2a" strokeWidth="1.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Wordmark({ size = 40, className, tone = 'brand' }: { size?: number; className?: string; tone?: 'brand' | 'light' }) {
  const tiny = tone === 'light' ? '#f3ffe6' : '#2f6b3f';
  const coach = tone === 'light' ? '#c9f09a' : '#4a9a33'; // 3.3–3.5:1 on cream (was #5aae3e, 2.7:1)
  return (
    <span
      className={clsx('inline-flex items-baseline font-display leading-none font-bold tracking-normal select-none', className)}
      style={{ fontSize: size }}
      aria-label="Mallow Days"
      role="img"
    >
      {/* (D-198) "Mallow Days": the leaf grows from the top of the second "l" (it dotted Tiny's "ı") */}
      <span aria-hidden style={{ color: tiny }}>
        Mal
        <span className="relative inline-block">
          l
          <DotLeaf className="absolute left-[62%] -translate-x-[20%] -rotate-[8deg]" top="-0.3em" />
        </span>
        ow
      </span>
      <span aria-hidden style={{ color: coach, marginLeft: '0.22em' }}>
        Days
      </span>
    </span>
  );
}

export function LogoLockup({ markSize = 120, wordSize = 46, animated = false, tagline = true, tone = 'brand' }: {
  markSize?: number;
  wordSize?: number;
  animated?: boolean;
  tagline?: boolean;
  tone?: 'brand' | 'light';
}) {
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <LogoMark size={markSize} animated={animated} />
      <Wordmark size={wordSize} tone={tone} />
      {tagline && (
        <p className="font-display text-[1.05rem] font-medium tracking-wide" style={{ color: tone === 'light' ? '#e8f6ff' : '#55665b' }}>
          Small steps. Big growth.
        </p>
      )}
    </div>
  );
}
