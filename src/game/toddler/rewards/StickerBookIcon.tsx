import { Svg, type ArtProps } from '../art/svg';

export function StickerBookIcon(p: ArtProps) {
  return (
    <Svg {...p}>
      <path d="M14 18 C 14 12, 18 10, 24 10 L 80 10 C 86 10, 88 14, 88 18 L 88 82 C 88 88, 84 90, 78 90 L 24 90 C 18 90, 14 88, 14 82 Z" fill="#7FB8F0" stroke="#2A5E96" strokeWidth={5} strokeLinejoin="round" />
      <path d="M24 10 L24 90" stroke="#2A5E96" strokeWidth={4} />
      <rect x={34} y={22} width={44} height={56} rx={10} fill="#FFF8EC" stroke="#2A5E96" strokeWidth={3} />
      <path d="M56 66 C 44 58, 38 50, 40 42 C 42 36, 50 34, 56 40 C 62 34, 70 36, 72 42 C 74 50, 68 58, 56 66 Z" fill="#F48BA6" stroke="#B23F64" strokeWidth={3} strokeLinejoin="round" />
      <ellipse cx={47} cy={44} rx={3.5} ry={2.2} fill="#fff" opacity={0.8} transform="rotate(-30 47 44)" />
    </Svg>
  );
}
