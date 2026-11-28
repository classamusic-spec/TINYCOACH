/**
 * Animal friends + Bun (feelings buddy). Original kawaii designs.
 */
import type { AnimalId, Feeling } from '../activities/logic';
import { BallGrad, Blush, Gloss, Svg, useSvgId, type ArtProps } from './svg';

const INK = '#2B2A2A';

function OpenEyes({ lx, rx, y, r = 4.2 }: { lx: number; rx: number; y: number; r?: number }) {
  return (
    <g className="ls-blink">
      <ellipse cx={lx} cy={y} rx={r} ry={r * 1.15} fill={INK} />
      <ellipse cx={rx} cy={y} rx={r} ry={r * 1.15} fill={INK} />
      <circle cx={lx + r * 0.35} cy={y - r * 0.4} r={r * 0.4} fill="#fff" />
      <circle cx={rx + r * 0.35} cy={y - r * 0.4} r={r * 0.4} fill="#fff" />
    </g>
  );
}

export function Bird({ singing = false, ...p }: ArtProps & { singing?: boolean }) {
  const g = useSvgId('bird');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#C9EEFF" base="#6FC2F2" dark="#3A8FD0" />
      </defs>
      <ellipse cx={50} cy={94} rx={26} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M26 44 C 18 30, 22 18, 30 22 C 32 30, 30 38, 34 42 Z" fill="#3A8FD0" stroke="#1E5F96" strokeWidth={3} strokeLinejoin="round" />
      <ellipse cx={50} cy={58} rx={32} ry={30} fill={`url(#${g})`} stroke="#1E5F96" strokeWidth={4.5} />
      <ellipse cx={52} cy={70} rx={18} ry={14} fill="#E8F7FF" opacity={0.9} />
      <path d="M70 56 C 86 50, 92 62, 80 72 C 74 74, 68 68, 70 56 Z" fill="#3A8FD0" stroke="#1E5F96" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M86 46 L98 50 L86 56 Z" fill="#FFB23F" stroke="#C47612" strokeWidth={3} strokeLinejoin="round" transform="translate(-10 0)" />
      {singing && <path d="M76 50 L88 50" stroke="#C47612" strokeWidth={2} />}
      <OpenEyes lx={58} rx={72} y={46} r={3.8} />
      <Blush x={56} y={56} rx={4} ry={2.4} />
      <Blush x={80} y={56} rx={3} ry={2} />
      <path d="M40 88 L40 96 M56 88 L56 96" stroke="#C47612" strokeWidth={3.5} strokeLinecap="round" />
      <Gloss cx={36} cy={40} rx={7} ry={3.5} rotate={-30} opacity={0.65} />
    </Svg>
  );
}

export function Cat(p: ArtProps) {
  const g = useSvgId('cat');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFF1DE" base="#FFD2A1" dark="#F0A868" />
      </defs>
      <ellipse cx={50} cy={95} rx={28} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M78 80 C 96 76, 96 56, 86 54" fill="none" stroke="#C97B3A" strokeWidth={7} strokeLinecap="round" />
      <ellipse cx={50} cy={80} rx={24} ry={14} fill={`url(#${g})`} stroke="#A35F28" strokeWidth={4} />
      <path d="M20 30 L24 6 L42 22 Z" fill={`url(#${g})`} stroke="#A35F28" strokeWidth={4} strokeLinejoin="round" />
      <path d="M80 30 L76 6 L58 22 Z" fill={`url(#${g})`} stroke="#A35F28" strokeWidth={4} strokeLinejoin="round" />
      <path d="M25 24 L27 13 L35 21 Z M75 24 L73 13 L65 21 Z" fill="#F7B3B8" />
      <ellipse cx={50} cy={44} rx={32} ry={27} fill={`url(#${g})`} stroke="#A35F28" strokeWidth={4.5} />
      <path d="M40 20 Q44 26 42 32 M50 18 L50 28 M60 20 Q56 26 58 32" stroke="#E48E45" strokeWidth={3} strokeLinecap="round" fill="none" />
      <OpenEyes lx={38} rx={62} y={44} r={4.5} />
      <path d="M47 52 L53 52 L50 55.5 Z" fill="#F07C8A" stroke="#A3445A" strokeWidth={1.6} strokeLinejoin="round" />
      <path d="M44 58 Q47 61 50 58 Q53 61 56 58" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M22 52 L34 54 M22 58 L34 57 M78 52 L66 54 M78 58 L66 57" stroke="#A35F28" strokeWidth={1.8} strokeLinecap="round" opacity={0.7} />
      <Blush x={30} y={56} rx={4.5} ry={2.6} />
      <Blush x={70} y={56} rx={4.5} ry={2.6} />
      <Gloss cx={34} cy={30} rx={7} ry={3.5} rotate={-25} opacity={0.6} />
    </Svg>
  );
}

export function Dog(p: ArtProps) {
  const g = useSvgId('dog');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFF6E6" base="#F3D9B1" dark="#DDB27E" />
      </defs>
      <ellipse cx={50} cy={95} rx={28} ry={4} fill="#24402F" opacity={0.15} />
      <ellipse cx={50} cy={80} rx={24} ry={14} fill={`url(#${g})`} stroke="#8A5A2B" strokeWidth={4} />
      <ellipse cx={50} cy={44} rx={32} ry={28} fill={`url(#${g})`} stroke="#8A5A2B" strokeWidth={4.5} />
      <path d="M22 22 C 8 26, 6 50, 14 62 C 22 66, 26 50, 26 38 Z" fill="#B97A45" stroke="#6E4524" strokeWidth={4} strokeLinejoin="round" className="ls-ear-l" />
      <path d="M78 22 C 92 26, 94 50, 86 62 C 78 66, 74 50, 74 38 Z" fill="#B97A45" stroke="#6E4524" strokeWidth={4} strokeLinejoin="round" className="ls-ear-r" />
      <ellipse cx={64} cy={34} rx={9} ry={7} fill="#E5BE8C" opacity={0.8} />
      <OpenEyes lx={38} rx={62} y={42} r={4.6} />
      <ellipse cx={50} cy={56} rx={13} ry={9} fill="#FFF8EC" stroke="#8A5A2B" strokeWidth={2.5} />
      <ellipse cx={50} cy={52} rx={5.5} ry={4} fill="#3B2A1E" />
      <path d="M45 60 Q50 64 55 60" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      <path d="M48 62 q2 6 4 0" fill="#F07C8A" stroke="#A3445A" strokeWidth={1.4} />
      <Blush x={28} y={54} rx={4.5} ry={2.6} />
      <Blush x={72} y={54} rx={4.5} ry={2.6} />
      <Gloss cx={36} cy={26} rx={7} ry={3.5} rotate={-25} opacity={0.6} />
    </Svg>
  );
}

export function Frog(p: ArtProps) {
  const g = useSvgId('frog');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#D9F7B6" base="#8FD66A" dark="#5FAE45" />
      </defs>
      <ellipse cx={50} cy={95} rx={30} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M16 86 C 8 84, 10 74, 20 74 L32 80 Z M84 86 C 92 84, 90 74, 80 74 L68 80 Z" fill="#7CC65A" stroke="#3E7A25" strokeWidth={3.5} strokeLinejoin="round" />
      <ellipse cx={50} cy={66} rx={36} ry={26} fill={`url(#${g})`} stroke="#3E7A25" strokeWidth={4.5} />
      <ellipse cx={50} cy={74} rx={22} ry={13} fill="#EAFBD8" opacity={0.9} />
      <circle cx={30} cy={38} r={14} fill={`url(#${g})`} stroke="#3E7A25" strokeWidth={4} />
      <circle cx={70} cy={38} r={14} fill={`url(#${g})`} stroke="#3E7A25" strokeWidth={4} />
      <circle cx={30} cy={38} r={8} fill="#fff" />
      <circle cx={70} cy={38} r={8} fill="#fff" />
      <g className="ls-blink">
        <circle cx={31} cy={39} r={5} fill={INK} />
        <circle cx={71} cy={39} r={5} fill={INK} />
        <circle cx={33} cy={37} r={1.8} fill="#fff" />
        <circle cx={73} cy={37} r={1.8} fill="#fff" />
      </g>
      <path d="M34 62 Q50 74 66 62" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <Blush x={26} y={62} rx={5} ry={3} />
      <Blush x={74} y={62} rx={5} ry={3} />
      <Gloss cx={34} cy={52} rx={7} ry={3} rotate={-20} opacity={0.6} />
    </Svg>
  );
}

export function Animal({ id, ...p }: ArtProps & { id: AnimalId }) {
  switch (id) {
    case 'bird':
      return <Bird {...p} />;
    case 'cat':
      return <Cat {...p} />;
    case 'dog':
      return <Dog {...p} />;
    case 'frog':
      return <Frog {...p} />;
  }
}

/** Bun — a round bunny buddy who shows feelings in Match the Feeling. */
export function Bun({ feeling, ...p }: ArtProps & { feeling: Feeling }) {
  const g = useSvgId('bun');
  const eyes = (() => {
    switch (feeling) {
      case 'happy':
        return (
          <g fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round">
            <path d="M34 54 Q40 47 46 54" />
            <path d="M54 54 Q60 47 66 54" />
          </g>
        );
      case 'sleepy':
        return (
          <g fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round">
            <path d="M34 53 Q40 58 46 53" />
            <path d="M54 53 Q60 58 66 53" />
          </g>
        );
      case 'surprised':
        return (
          <g>
            <ellipse cx={40} cy={52} rx={6} ry={7.5} fill={INK} />
            <ellipse cx={60} cy={52} rx={6} ry={7.5} fill={INK} />
            <circle cx={42.5} cy={48.5} r={2.4} fill="#fff" />
            <circle cx={62.5} cy={48.5} r={2.4} fill="#fff" />
          </g>
        );
      case 'sad':
        return (
          <g>
            <path d="M32 44 Q38 40 44 43 M68 44 Q62 40 56 43" fill="none" stroke={INK} strokeWidth={2.5} strokeLinecap="round" />
            <ellipse cx={40} cy={53} rx={4.5} ry={5.2} fill={INK} />
            <ellipse cx={60} cy={53} rx={4.5} ry={5.2} fill={INK} />
            <circle cx={41.5} cy={51} r={1.8} fill="#fff" />
            <circle cx={61.5} cy={51} r={1.8} fill="#fff" />
            <path d="M36 60 q-2 5 0 7 q2 -2 0 -7 Z" fill="#8FD0F0" stroke="#3A8FC7" strokeWidth={1.2} />
          </g>
        );
      case 'grumpy':
        return (
          <g>
            <path d="M31 44 L45 48 M69 44 L55 48" stroke={INK} strokeWidth={3} strokeLinecap="round" />
            <ellipse cx={40} cy={54} rx={4.2} ry={4.6} fill={INK} />
            <ellipse cx={60} cy={54} rx={4.2} ry={4.6} fill={INK} />
          </g>
        );
      case 'silly':
        return (
          <g>
            <path d="M34 52 Q40 47 46 52" fill="none" stroke={INK} strokeWidth={3.2} strokeLinecap="round" />
            <ellipse cx={60} cy={51} rx={5} ry={6} fill={INK} />
            <circle cx={62} cy={48.5} r={2} fill="#fff" />
          </g>
        );
    }
  })();
  const mouth = (() => {
    switch (feeling) {
      case 'happy':
        return (
          <g>
            <path d="M42 64 Q50 76 58 64 Z" fill="#7A2E2E" stroke={INK} strokeWidth={2.5} strokeLinejoin="round" />
            <ellipse cx={50} cy={69} rx={4} ry={2.2} fill="#F28C8C" />
          </g>
        );
      case 'sad':
        return <path d="M43 70 Q50 63 57 70" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />;
      case 'surprised':
        return <ellipse cx={50} cy={68} rx={5} ry={6.5} fill="#7A2E2E" stroke={INK} strokeWidth={2.5} />;
      case 'sleepy':
        return <ellipse cx={50} cy={67} rx={3.5} ry={4} fill="#7A2E2E" stroke={INK} strokeWidth={2} />;
      case 'grumpy':
        return <path d="M43 68 Q50 65 57 68" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />;
      case 'silly':
        return (
          <g>
            <path d="M42 64 Q50 70 58 64" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
            <path d="M50 67 q5 0 5 5 q0 4 -5 4 q-5 0 -5 -4 q0 -5 5 -5 Z" fill="#F28C8C" stroke={INK} strokeWidth={2} />
          </g>
        );
    }
  })();
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFFFFF" base="#FBEFE6" dark="#E9D2C2" />
      </defs>
      <ellipse cx={50} cy={95} rx={26} ry={4} fill="#24402F" opacity={0.14} />
      <path d="M30 34 C 22 8, 30 -2, 36 4 C 42 10, 42 26, 40 34 Z" fill={`url(#${g})`} stroke="#9A7B6A" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M70 34 C 78 8, 70 -2, 64 4 C 58 10, 58 26, 60 34 Z" fill={`url(#${g})`} stroke="#9A7B6A" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M33 30 C 28 12, 32 6, 35 9 C 38 13, 38 24, 37 30 Z M67 30 C 72 12, 68 6, 65 9 C 62 13, 62 24, 63 30 Z" fill="#F7B3C2" />
      <ellipse cx={50} cy={60} rx={34} ry={32} fill={`url(#${g})`} stroke="#9A7B6A" strokeWidth={4} />
      {eyes}
      {mouth}
      <Blush x={30} y={64} rx={5} ry={3} opacity={feeling === 'grumpy' ? 0.4 : 0.75} />
      <Blush x={70} y={64} rx={5} ry={3} opacity={feeling === 'grumpy' ? 0.4 : 0.75} />
      <Gloss cx={34} cy={40} rx={7} ry={3.5} rotate={-30} opacity={0.7} />
    </Svg>
  );
}
