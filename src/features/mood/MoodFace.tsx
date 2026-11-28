/**
 * Original glossy kawaii mood faces — same visual language as the companion
 * (round jelly body, dark outline, top-left gloss, blush). Pure SVG.
 */
import { useId } from 'react';
import type { MoodId } from '@/stores/moodStore';
import { MOODS } from './moods';

const INK = '#2a2530';

function Eyes({ mood }: { mood: MoodId }) {
  switch (mood) {
    case 'great':
      return (
        <g stroke={INK} strokeWidth={4.2} strokeLinecap="round" fill="none">
          <path d="M33 47 q6 -8 12 0" />
          <path d="M55 47 q6 -8 12 0" />
        </g>
      );
    case 'calm':
      return (
        <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
          <path d="M33 46 q6 6 12 0" />
          <path d="M55 46 q6 6 12 0" />
        </g>
      );
    case 'tired':
      return (
        <g stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
          <path d="M33 48 h12" />
          <path d="M55 48 h12" />
          <path d="M33 44 q6 -2 12 1" opacity={0.35} />
          <path d="M55 45 q6 -3 12 -1" opacity={0.35} />
        </g>
      );
    case 'overwhelmed':
      return (
        <g stroke={INK} strokeWidth={3} strokeLinecap="round" fill="none">
          <path d="M39 46 m-5 0 a5 5 0 1 0 10 0 a3.5 3.5 0 1 0 -7 0 a1.8 1.8 0 1 0 3.6 0" />
          <path d="M61 46 m-5 0 a5 5 0 1 0 10 0 a3.5 3.5 0 1 0 -7 0 a1.8 1.8 0 1 0 3.6 0" />
        </g>
      );
    case 'sad':
      return (
        <g>
          <ellipse cx={39} cy={48} rx={4.6} ry={5.6} fill={INK} />
          <ellipse cx={61} cy={48} rx={4.6} ry={5.6} fill={INK} />
          <circle cx={40.6} cy={46} r={1.6} fill="#fff" />
          <circle cx={62.6} cy={46} r={1.6} fill="#fff" />
          <g stroke={INK} strokeWidth={2.6} strokeLinecap="round" fill="none">
            <path d="M32 39 l8 -3" />
            <path d="M68 39 l-8 -3" />
          </g>
          <path d="M33 54 q-3 7 0 9 q3 -2 0 -9z" fill="#7cc4f2" stroke="#3d6e9e" strokeWidth={1.4} />
        </g>
      );
    case 'anxious':
      return (
        <g>
          <circle cx={39} cy={47} r={6.4} fill="#fff" stroke={INK} strokeWidth={2.6} />
          <circle cx={61} cy={47} r={6.4} fill="#fff" stroke={INK} strokeWidth={2.6} />
          <circle cx={39.5} cy={48} r={3} fill={INK} />
          <circle cx={61.5} cy={48} r={3} fill={INK} />
        </g>
      );
    case 'neutral':
      return (
        <g>
          <circle cx={39} cy={47} r={4.4} fill={INK} />
          <circle cx={61} cy={47} r={4.4} fill={INK} />
          <circle cx={40.4} cy={45.4} r={1.4} fill="#fff" />
          <circle cx={62.4} cy={45.4} r={1.4} fill="#fff" />
        </g>
      );
    default:
      return (
        <g>
          <ellipse cx={39} cy={47} rx={5} ry={6} fill={INK} />
          <ellipse cx={61} cy={47} rx={5} ry={6} fill={INK} />
          <circle cx={40.8} cy={44.8} r={1.9} fill="#fff" />
          <circle cx={62.8} cy={44.8} r={1.9} fill="#fff" />
        </g>
      );
  }
}

function Mouth({ mood }: { mood: MoodId }) {
  const common = { stroke: INK, strokeWidth: 3.6, strokeLinecap: 'round' as const, fill: 'none' };
  switch (mood) {
    case 'great':
      return (
        <g>
          <path d="M40 60 q10 12 20 0 z" fill="#5a2a2a" stroke={INK} strokeWidth={3} strokeLinejoin="round" />
          <path d="M45 66 q5 3 10 0" fill="#f4848f" />
        </g>
      );
    case 'happy':
      return <path d="M42 60 q8 8 16 0" {...common} />;
    case 'calm':
      return <path d="M44 61 q6 4 12 0" {...common} />;
    case 'neutral':
      return <path d="M44 62 h12" {...common} />;
    case 'tired':
      return <ellipse cx={50} cy={63} rx={4} ry={4.6} fill="#5a2a2a" stroke={INK} strokeWidth={2.6} />;
    case 'overwhelmed':
      return <path d="M41 63 q3 -3 6 0 t6 0 t6 0" {...common} strokeWidth={3} />;
    case 'sad':
      return <path d="M43 65 q7 -6 14 0" {...common} />;
    case 'anxious':
      return <path d="M42 63 q2.7 -3 5.3 0 t5.3 0 t5.3 0" {...common} strokeWidth={3} />;
  }
}

function Extras({ mood }: { mood: MoodId }) {
  switch (mood) {
    case 'great':
      return (
        <g fill="#fff8d6" stroke="#d99a0e" strokeWidth={1.4} strokeLinejoin="round">
          <path d="M84 16 l2.4 5.6 5.6 2.4 -5.6 2.4 -2.4 5.6 -2.4 -5.6 -5.6 -2.4 5.6 -2.4z" />
          <path d="M14 22 l1.6 3.6 3.6 1.6 -3.6 1.6 -1.6 3.6 -1.6 -3.6 -3.6 -1.6 3.6 -1.6z" />
        </g>
      );
    case 'tired':
      return (
        <g fill="#5f53a0" fontFamily="Fredoka Variable, sans-serif" fontWeight={700}>
          <text x={74} y={26} fontSize={13}>
            z
          </text>
          <text x={83} y={16} fontSize={10}>
            z
          </text>
        </g>
      );
    case 'overwhelmed':
    case 'anxious':
      return <path d="M79 30 q-5 8 0 11 q5 -3 0 -11z" fill="#bfe6ff" stroke="#3d7aa8" strokeWidth={1.6} />;
    default:
      return null;
  }
}

export function MoodFace({ mood, size = 64, className }: { mood: MoodId; size?: number; className?: string }) {
  const m = MOODS[mood];
  const gid = useId().replace(/:/g, '');
  const showBlush = mood === 'great' || mood === 'happy' || mood === 'calm' || mood === 'anxious';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <radialGradient id={`b${gid}`} cx="38%" cy="30%" r="75%">
          <stop offset="0" stopColor="#ffffff" stopOpacity={0.55} />
          <stop offset="0.28" stopColor={m.top} />
          <stop offset="1" stopColor={m.bottom} />
        </radialGradient>
      </defs>
      <ellipse cx={50} cy={93} rx={26} ry={4} fill="rgba(36,53,45,0.14)" />
      <circle cx={50} cy={52} r={38} fill={`url(#b${gid})`} stroke={m.outline} strokeWidth={4.5} />
      <path d={`M22 66 a30 28 0 0 0 56 0`} fill="none" stroke={m.outline} strokeOpacity={0.14} strokeWidth={6} strokeLinecap="round" />
      <ellipse cx={33} cy={30} rx={8.5} ry={5} fill="#fff" opacity={0.85} transform="rotate(-28 33 30)" />
      {showBlush && (
        <g fill="#f49aa8" opacity={0.7}>
          <ellipse cx={28} cy={58} rx={6} ry={3.6} />
          <ellipse cx={72} cy={58} rx={6} ry={3.6} />
        </g>
      )}
      <Eyes mood={mood} />
      <Mouth mood={mood} />
      <Extras mood={mood} />
    </svg>
  );
}
