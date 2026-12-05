/**
 * Drawn stand-ins for the pack's page (b11), in the stickers' kit style (soft fills, the forest ink line), for the parts
 * whose own art lives elsewhere and isn't merged yet: the forms' looks (game/rules/looks.ts: one swatch per `FormLook`),
 * the room styles (features/house/rooms.ts, track "interior"), and hats, decor sets and island themes while the catalogs
 * hold no pack items yet (track "collection"). Decorative: the tile's caption or the part's heading says what it is.
 */
import type { FormLook } from '@/game/rules/looks';

const INK = '#244b3a';

interface LookColors {
  body: string;
  leaf: string;
  leaf2: string;
  accent: string;
  glow?: string;
}

/** A small companion in each look: the same shape and face, only the colors change. */
export const LOOK_COLORS: Record<FormLook, LookColors> = {
  classic: { body: '#fdf3e3', leaf: '#9ed37a', leaf2: '#7bc043', accent: '#f4a6a6' },
  spring: { body: '#fff1f3', leaf: '#bfe98f', leaf2: '#9ed37a', accent: '#f7a8c0' },
  summer: { body: '#fff3d1', leaf: '#6cc04a', leaf2: '#4fa83a', accent: '#ffd23f' },
  autumn: { body: '#fbe6cf', leaf: '#e8964a', leaf2: '#c8572e', accent: '#e8b04a' },
  winter: { body: '#eef6fb', leaf: '#a9d6c8', leaf2: '#d9eef7', accent: '#cfe6f5' },
  night: { body: '#3d4b70', leaf: '#3f8f7a', leaf2: '#2e6f60', accent: '#9fe6d8', glow: '#9fe6d8' },
};

export function LookSwatch({ look, size = 56 }: { look: FormLook; size?: number }) {
  const c = LOOK_COLORS[look];
  const night = look === 'night';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {c.glow && <circle cx="32" cy="38" r="24" fill={c.glow} opacity="0.22" />}
      <ellipse cx="32" cy="57" rx="16" ry="3" fill={INK} opacity="0.12" />
      <path d="M32 21c-3-6-9-9-14-7 1 6 7 9 14 7Z" fill={c.leaf} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M32 21c3-7 10-10 15-8-1 7-8 10-15 8Z" fill={c.leaf2} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
      {look === 'winter' && <path d="M18 14c2-1 4-1 5 0M41 13c2-1 4-1 6 0" stroke="#fff" strokeWidth="2" strokeLinecap="round" />}
      <path d="M32 21v4" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M16 41c0-9 7-16 16-16s16 7 16 16c0 8-6 14-16 14s-16-6-16-14Z" fill={c.body} stroke={INK} strokeWidth="2" />
      <circle cx="26" cy="40" r="1.9" fill={night ? '#f4f7ff' : INK} />
      <circle cx="38" cy="40" r="1.9" fill={night ? '#f4f7ff' : INK} />
      <path d="M29.5 45c1.5 1.2 3.5 1.2 5 0" stroke={night ? '#f4f7ff' : INK} strokeWidth="1.6" fill="none" strokeLinecap="round" />
      <circle cx="21.5" cy="44" r="2.2" fill={c.accent} opacity="0.75" />
      <circle cx="42.5" cy="44" r="2.2" fill={c.accent} opacity="0.75" />
      {look === 'spring' && (
        <>
          <circle cx="20" cy="17" r="1.6" fill={c.accent} />
          <circle cx="45" cy="15" r="1.6" fill={c.accent} />
        </>
      )}
      {look === 'summer' && <circle cx="51" cy="12" r="4" fill={c.accent} stroke={INK} strokeWidth="1.4" />}
      {look === 'autumn' && <path d="M50 47c2-2 4-1 4 1-2 2-4 2-4-1Z" fill={c.leaf2} stroke={INK} strokeWidth="1.2" />}
      {night && <path d="M50 10a5 5 0 1 0 4 8 4 4 0 0 1-4-8Z" fill="#f6e7a8" stroke={INK} strokeWidth="1.2" />}
    </svg>
  );
}

interface RoomColors {
  wall: string;
  floor: string;
  quilt: string;
  rug: string;
  lamp: string;
}

/** Three room styles, unnamed (their names and art come with features/house/rooms.ts). */
const ROOMS: readonly RoomColors[] = [
  { wall: '#33457a', floor: '#6b5a8e', quilt: '#f2d675', rug: '#4b5d94', lamp: '#ffe8a3' },
  { wall: '#d3e6c4', floor: '#a7c48d', quilt: '#6fa85a', rug: '#9ccf7f', lamp: '#e86f6f' },
  { wall: '#fbe7b0', floor: '#e2b877', quilt: '#f4b942', rug: '#f6d6a8', lamp: '#ffcf3a' },
];

export const ROOM_SKETCHES = ROOMS.length;

export function RoomSketch({ variant, size = 56 }: { variant: number; size?: number }) {
  const c = ROOMS[variant % ROOMS.length]!;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <defs>
        <clipPath id={`room-clip-${variant}`}>
          <circle cx="32" cy="32" r="27" />
        </clipPath>
      </defs>
      <g clipPath={`url(#room-clip-${variant})`}>
        <rect x="0" y="0" width="64" height="64" fill={c.wall} />
        <rect x="0" y="42" width="64" height="22" fill={c.floor} />
        <circle cx="44" cy="22" r="6" fill="#cfe9f7" stroke={INK} strokeWidth="1.6" />
        <ellipse cx="30" cy="51" rx="15" ry="4.5" fill={c.rug} stroke={INK} strokeWidth="1.4" />
        <rect x="12" y="35" width="24" height="10" rx="3" fill={c.quilt} stroke={INK} strokeWidth="1.6" />
        <rect x="13" y="31" width="9" height="6" rx="2.5" fill="#fffaf0" stroke={INK} strokeWidth="1.4" />
        <path d="M50 46V34" stroke={INK} strokeWidth="1.6" />
        <path d="M45 34h10l-2.5-6h-5Z" fill={c.lamp} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
        {variant % ROOMS.length === 0 && <path d="M22 40l1 2h2l-1.6 1.2.6 2-2-1.2-2 1.2.6-2L19 42h2Z" fill="#fff6c9" />}
      </g>
      <circle cx="32" cy="32" r="27" fill="none" stroke={INK} strokeWidth="2" />
    </svg>
  );
}

/** Stand-ins for a part whose catalog holds no pack items yet. */
export function PartSketch({ part, variant, size = 56 }: { part: 'hats' | 'decor' | 'themes'; variant: number; size?: number }) {
  const tint = ['#f4a6a6', '#9fd8f5', '#f6d6a8'][variant % 3]!;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <ellipse cx="32" cy="56" rx="18" ry="3" fill={INK} opacity="0.12" />
      {part === 'hats' && (
        <>
          <path d="M14 42c0-12 8-20 18-20s18 8 18 20Z" fill={tint} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <rect x="11" y="40" width="42" height="8" rx="4" fill="#fffaf0" stroke={INK} strokeWidth="2" />
          <circle cx="32" cy="19" r="5" fill="#fffaf0" stroke={INK} strokeWidth="1.8" />
        </>
      )}
      {part === 'decor' && (
        <>
          <rect x="10" y="34" width="30" height="5" rx="2" fill={tint} stroke={INK} strokeWidth="1.8" />
          <rect x="10" y="26" width="30" height="5" rx="2" fill={tint} stroke={INK} strokeWidth="1.8" />
          <path d="M13 39v12M37 39v12" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M50 53V30" stroke={INK} strokeWidth="2" />
          <circle cx="50" cy="25" r="6" fill="#ffe8a3" stroke={INK} strokeWidth="1.8" />
        </>
      )}
      {part === 'themes' && (
        <>
          <path d="M8 38h48c-3 9-12 15-24 15S11 47 8 38Z" fill="#c9a27a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M8 38c4-4 44-4 48 0Z" fill="#9ed37a" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 36V24" stroke={INK} strokeWidth="2" />
          <circle cx="24" cy="20" r="8" fill={tint} stroke={INK} strokeWidth="2" />
          <circle cx="42" cy="31" r="3.5" fill="#ffe8a3" stroke={INK} strokeWidth="1.6" />
        </>
      )}
    </svg>
  );
}
