import { colorDef, SHAPE_COLORS, type ShapeKind } from '../activities/logic';
import { BallGrad, Gloss, Svg, useSvgId, type ArtProps } from './svg';

export function shapePath(kind: ShapeKind): string {
  switch (kind) {
    case 'circle':
      return 'M50 12 A 38 38 0 1 1 49.99 12 Z';
    case 'square':
      return 'M24 14 L76 14 Q86 14 86 24 L86 76 Q86 86 76 86 L24 86 Q14 86 14 76 L14 24 Q14 14 24 14 Z';
    case 'triangle':
      return 'M50 12 Q55 12 58 17 L89 76 Q92 84 84 86 L16 86 Q8 84 11 76 L42 17 Q45 12 50 12 Z';
    case 'star':
      return 'M50 8 C 53 8, 55 10, 56 13 L63 30 L82 32 C 88 33, 90 39, 86 43 L72 56 L76 75 C 77 81, 71 85, 66 82 L50 72 L34 82 C 29 85, 23 81, 24 75 L28 56 L14 43 C 10 39, 12 33, 18 32 L37 30 L44 13 C 45 10, 47 8, 50 8 Z';
  }
}

/** A colorful toy shape piece (`hole` renders the matching sorter hole). */
export function ShapeArt({ kind, hole = false, glow = false, ...p }: ArtProps & { kind: ShapeKind; hole?: boolean; glow?: boolean }) {
  const c = colorDef(SHAPE_COLORS[kind]);
  const g = useSvgId('shape');
  const h = useSvgId('hole');
  if (hole) {
    return (
      <Svg {...p}>
        <defs>
          <radialGradient id={h} cx="0.5" cy="0.35" r="0.7">
            <stop offset="0" stopColor="#3A2618" />
            <stop offset="1" stopColor="#6B4A30" />
          </radialGradient>
        </defs>
        {glow && <path d={shapePath(kind)} fill="none" stroke="#FFE27A" strokeWidth={12} opacity={0.8} />}
        <path d={shapePath(kind)} fill={`url(#${h})`} stroke={glow ? '#F5B829' : '#4A3020'} strokeWidth={4} strokeLinejoin="round" />
        <path d={shapePath(kind)} fill="none" stroke={c.fill} strokeWidth={2.5} strokeDasharray="6 6" opacity={0.7} transform="translate(50 50) scale(0.8) translate(-50 -50)" />
      </Svg>
    );
  }
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light={c.light} base={c.fill} dark={c.stroke} />
      </defs>
      <path d={shapePath(kind)} fill={`url(#${g})`} stroke={c.stroke} strokeWidth={5} strokeLinejoin="round" />
      <Gloss cx={34} cy={30} rx={8} ry={4.5} rotate={-30} opacity={0.75} />
      <circle cx={42} cy={52} r={3} fill="#2B2A2A" />
      <circle cx={58} cy={52} r={3} fill="#2B2A2A" />
      <path d="M44 60 Q50 65 56 60" fill="none" stroke="#2B2A2A" strokeWidth={2.6} strokeLinecap="round" />
    </Svg>
  );
}
