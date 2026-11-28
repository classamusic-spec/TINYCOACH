/**
 * Object sticker art: watering can, basket, balloon (with pattern cue),
 * toys (ball, teddy, block, duck, car), lamp, pot, memory card back.
 */
import type { ColorDef, PatternIcon } from '../activities/logic';
import { BallGrad, Blush, Gloss, Svg, useSvgId, VGrad, type ArtProps } from './svg';

const INK = '#2B2A2A';

/** Small pattern glyph drawn on balloons/baskets so color is never the only cue. */
export function PatternGlyph({ icon, x, y, s, fill = '#fff', stroke }: { icon: PatternIcon; x: number; y: number; s: number; fill?: string; stroke?: string }) {
  const sw = s * 0.12;
  const common = { fill, stroke: stroke ?? 'rgba(0,0,0,0.25)', strokeWidth: sw, strokeLinejoin: 'round' as const };
  switch (icon) {
    case 'heart':
      return (
        <path
          {...common}
          d={`M${x} ${y + s * 0.45} C ${x - s * 0.9} ${y - s * 0.05}, ${x - s * 0.55} ${y - s * 0.75}, ${x} ${y - s * 0.3} C ${x + s * 0.55} ${y - s * 0.75}, ${x + s * 0.9} ${y - s * 0.05}, ${x} ${y + s * 0.45} Z`}
        />
      );
    case 'star': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i += 1) {
        const r = i % 2 === 0 ? s * 0.6 : s * 0.26;
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        pts.push(`${x + Math.cos(a) * r},${y + Math.sin(a) * r}`);
      }
      return <polygon {...common} points={pts.join(' ')} />;
    }
    case 'drop':
      return <path {...common} d={`M${x} ${y - s * 0.6} C ${x + s * 0.3} ${y - s * 0.15}, ${x + s * 0.48} ${y + s * 0.05}, ${x + s * 0.48} ${y + s * 0.22} A ${s * 0.48} ${s * 0.48} 0 0 1 ${x - s * 0.48} ${y + s * 0.22} C ${x - s * 0.48} ${y + s * 0.05}, ${x - s * 0.3} ${y - s * 0.15}, ${x} ${y - s * 0.6} Z`} />;
    case 'leaf':
      return <path {...common} d={`M${x - s * 0.5} ${y + s * 0.5} C ${x - s * 0.55} ${y - s * 0.1}, ${x - s * 0.05} ${y - s * 0.55}, ${x + s * 0.55} ${y - s * 0.55} C ${x + s * 0.55} ${y + s * 0.05}, ${x + s * 0.1} ${y + s * 0.55}, ${x - s * 0.5} ${y + s * 0.5} Z`} />;
    case 'flower':
      return (
        <g {...common}>
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
            return <circle key={i} cx={x + Math.cos(a) * s * 0.3} cy={y + Math.sin(a) * s * 0.3} r={s * 0.24} />;
          })}
          <circle cx={x} cy={y} r={s * 0.16} fill="#FFD23F" />
        </g>
      );
  }
}

export function WateringCan({ tilt = 0, ...p }: ArtProps & { tilt?: number }) {
  const g = useSvgId('can');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#B8EEFF" base="#5BC0DE" dark="#3592BD" />
      </defs>
      <g transform={`rotate(${tilt} 50 60)`}>
        <path d="M64 50 L90 30 C 93 28, 96 31, 94 34 L74 62 Z" fill="#4FB2D6" stroke="#1F5F86" strokeWidth={4} strokeLinejoin="round" />
        <ellipse cx={92} cy={30} rx={6} ry={8} fill="#7ED3EE" stroke="#1F5F86" strokeWidth={3.5} transform="rotate(35 92 30)" />
        <path d="M28 40 C 22 26, 34 16, 46 18 C 60 20, 62 34, 56 40" fill="none" stroke="#1F5F86" strokeWidth={6} strokeLinecap="round" />
        <path d="M22 44 C 22 38, 26 36, 32 36 L68 36 C 74 36, 78 38, 78 44 L76 82 C 76 88, 72 90, 66 90 L34 90 C 28 90, 24 88, 24 82 Z" fill={`url(#${g})`} stroke="#1F5F86" strokeWidth={4.5} strokeLinejoin="round" />
        <path d="M24 70 L76 70" stroke="#FFD23F" strokeWidth={5} />
        <Gloss cx={34} cy={48} rx={5} ry={10} rotate={-8} opacity={0.6} />
        <circle cx={44} cy={58} r={2.6} fill={INK} />
        <circle cx={58} cy={58} r={2.6} fill={INK} />
        <path d="M47 63 Q51 66 55 63" fill="none" stroke={INK} strokeWidth={2.2} strokeLinecap="round" />
      </g>
    </Svg>
  );
}

export function Basket({ color, ...p }: ArtProps & { color?: ColorDef }) {
  const g = useSvgId('basket');
  const base = color?.fill ?? '#E0A867';
  const dark = color?.stroke ?? '#8A5A2B';
  return (
    <Svg {...p}>
      <defs>
        <VGrad id={g} from={color?.light ?? '#F3C98E'} to={base} />
      </defs>
      <path d="M22 40 C 22 10, 78 10, 78 40" fill="none" stroke={dark} strokeWidth={6} strokeLinecap="round" />
      <path d="M10 42 L90 42 L82 86 C 81 91, 77 94, 72 94 L28 94 C 23 94, 19 91, 18 86 Z" fill={`url(#${g})`} stroke={dark} strokeWidth={4.5} strokeLinejoin="round" />
      <path d="M14 56 L86 56 M16 70 L84 70" stroke={dark} strokeWidth={2.5} opacity={0.35} />
      {[26, 38, 50, 62, 74].map((x) => (
        <path key={x} d={`M${x} 44 L${x + (x - 50) * 0.08} 92`} stroke={dark} strokeWidth={2.5} opacity={0.3} />
      ))}
      <rect x={6} y={36} width={88} height={12} rx={6} fill={color ? color.fill : '#D99A5A'} stroke={dark} strokeWidth={4} />
      {color && (
        <g>
          <circle cx={50} cy={70} r={14} fill="#fff" stroke={dark} strokeWidth={3} />
          <PatternGlyph icon={color.icon} x={50} y={70} s={18} fill={color.fill} stroke={dark} />
        </g>
      )}
    </Svg>
  );
}

export function Balloon({ color, ...p }: ArtProps & { color: ColorDef }) {
  const g = useSvgId('balloon');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light={color.light} base={color.fill} dark={color.stroke} />
      </defs>
      <path d="M50 74 C 46 82, 56 86, 50 98" fill="none" stroke="#7D7D7D" strokeWidth={2.2} strokeLinecap="round" />
      <path d="M50 6 C 72 6, 84 22, 84 40 C 84 60, 64 74, 50 74 C 36 74, 16 60, 16 40 C 16 22, 28 6, 50 6 Z" fill={`url(#${g})`} stroke={color.stroke} strokeWidth={4.5} />
      <path d="M45 74 L55 74 L52 80 L48 80 Z" fill={color.fill} stroke={color.stroke} strokeWidth={3} strokeLinejoin="round" />
      <Gloss cx={34} cy={24} rx={7} ry={11} rotate={-25} opacity={0.75} />
      <PatternGlyph icon={color.icon} x={52} y={42} s={26} fill="#fff" stroke={color.stroke} />
    </Svg>
  );
}

export function Ball(p: ArtProps) {
  const clip = useSvgId('ballclip');
  return (
    <Svg {...p}>
      <defs>
        <clipPath id={clip}>
          <circle cx={50} cy={50} r={38} />
        </clipPath>
      </defs>
      <ellipse cx={50} cy={94} rx={28} ry={4} fill="#24402F" opacity={0.15} />
      <g clipPath={`url(#${clip})`}>
        <rect x={0} y={0} width={100} height={100} fill="#FFF8EC" />
        <path d="M50 12 C 20 30, 20 70, 50 88 L 10 88 L 10 12 Z" fill="#F2797B" />
        <path d="M50 12 C 80 30, 80 70, 50 88 L 90 88 L 90 12 Z" fill="#5BB4F0" />
        <path d="M50 12 C 40 36, 40 64, 50 88 C 60 64, 60 36, 50 12 Z" fill="#FFD23F" />
      </g>
      <circle cx={50} cy={50} r={38} fill="none" stroke="#3A4A6A" strokeWidth={4.5} />
      <Gloss cx={36} cy={32} rx={8} ry={4.5} rotate={-35} />
    </Svg>
  );
}

export function Teddy(p: ArtProps) {
  const g = useSvgId('teddy');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#F3D2A6" base="#D9A26A" dark="#B47A43" />
      </defs>
      <ellipse cx={50} cy={95} rx={26} ry={4} fill="#24402F" opacity={0.15} />
      <circle cx={26} cy={22} r={11} fill={`url(#${g})`} stroke="#6E4524" strokeWidth={4} />
      <circle cx={74} cy={22} r={11} fill={`url(#${g})`} stroke="#6E4524" strokeWidth={4} />
      <circle cx={26} cy={22} r={5} fill="#F7C9C9" />
      <circle cx={74} cy={22} r={5} fill="#F7C9C9" />
      <ellipse cx={50} cy={74} rx={26} ry={22} fill={`url(#${g})`} stroke="#6E4524" strokeWidth={4} />
      <ellipse cx={50} cy={76} rx={13} ry={12} fill="#F6DDB9" />
      <circle cx={50} cy={40} r={26} fill={`url(#${g})`} stroke="#6E4524" strokeWidth={4} />
      <ellipse cx={50} cy={48} rx={11} ry={8.5} fill="#F6DDB9" stroke="#6E4524" strokeWidth={2.5} />
      <ellipse cx={50} cy={45} rx={4} ry={3} fill="#4A2E18" />
      <path d="M46 51 Q50 54 54 51" fill="none" stroke="#4A2E18" strokeWidth={2} strokeLinecap="round" />
      <circle cx={40} cy={36} r={3.4} fill={INK} />
      <circle cx={60} cy={36} r={3.4} fill={INK} />
      <circle cx={41} cy={35} r={1.2} fill="#fff" />
      <circle cx={61} cy={35} r={1.2} fill="#fff" />
      <Blush x={32} y={46} rx={4} ry={2.4} />
      <Blush x={68} y={46} rx={4} ry={2.4} />
      <path d="M44 66 L50 70 L56 66 L56 74 L50 70 L44 74 Z" fill="#F2797B" stroke="#B2434A" strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

export function Block({ color = '#5BB4F0', dark = '#2A72B0', ...p }: ArtProps & { color?: string; dark?: string }) {
  return (
    <Svg {...p}>
      <ellipse cx={50} cy={94} rx={30} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M50 10 L86 26 L86 70 L50 88 L14 70 L14 26 Z" fill={color} stroke={dark} strokeWidth={4} strokeLinejoin="round" />
      <path d="M50 10 L86 26 L50 42 L14 26 Z" fill="#fff" opacity={0.45} />
      <path d="M50 42 L86 26 L86 70 L50 88 Z" fill={dark} opacity={0.25} />
      <path d="M50 42 L50 88" stroke={dark} strokeWidth={3} />
      <path d="M32 50 l2.5 6 l6.5 0.5 l-5 4 l1.8 6.5 l-5.8 -3.6 l-5.8 3.6 l1.8 -6.5 l-5 -4 l6.5 -0.5 Z" fill="#FFD23F" stroke="#C48A12" strokeWidth={1.8} strokeLinejoin="round" />
      <circle cx={68} cy={58} r={7} fill="#F2797B" stroke="#B2434A" strokeWidth={2} />
    </Svg>
  );
}

export function Duck(p: ArtProps) {
  const g = useSvgId('duck');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFF6B0" base="#FFD84A" dark="#EDB12A" />
      </defs>
      <ellipse cx={50} cy={94} rx={32} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M14 62 C 14 50, 26 46, 40 50 C 54 54, 70 50, 82 44 C 92 56, 88 86, 56 88 L 34 88 C 20 88, 14 76, 14 62 Z" fill={`url(#${g})`} stroke="#C4861A" strokeWidth={4} strokeLinejoin="round" />
      <circle cx={36} cy={36} r={20} fill={`url(#${g})`} stroke="#C4861A" strokeWidth={4} />
      <path d="M14 40 C 4 40, 4 48, 14 48 C 18 46, 20 42, 14 40 Z" fill="#FF9A3C" stroke="#C45E12" strokeWidth={3} strokeLinejoin="round" />
      <circle cx={30} cy={32} r={3.4} fill={INK} />
      <circle cx={31} cy={31} r={1.2} fill="#fff" />
      <Blush x={30} y={42} rx={3.5} ry={2} />
      <path d="M48 66 C 56 60, 66 62, 70 68" fill="none" stroke="#C4861A" strokeWidth={3} strokeLinecap="round" />
      <Gloss cx={42} cy={24} rx={5} ry={3} rotate={-30} opacity={0.7} />
    </Svg>
  );
}

export function ToyCar(p: ArtProps) {
  const g = useSvgId('car');
  return (
    <Svg {...p}>
      <defs>
        <VGrad id={g} from="#FF9E9E" to="#E8524E" />
      </defs>
      <ellipse cx={50} cy={92} rx={38} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M12 70 L12 56 C 12 50, 16 48, 22 48 L30 48 L38 32 C 40 28, 44 26, 48 26 L64 26 C 68 26, 72 28, 74 32 L80 48 L84 48 C 88 48, 90 52, 90 56 L90 70 Z" fill={`url(#${g})`} stroke="#9A2A28" strokeWidth={4} strokeLinejoin="round" />
      <path d="M42 46 L46 34 L56 34 L56 46 Z M60 46 L60 34 L68 34 L72 46 Z" fill="#CDEBFF" stroke="#9A2A28" strokeWidth={2.5} strokeLinejoin="round" />
      <circle cx={30} cy={74} r={11} fill="#3A3A48" stroke="#22222A" strokeWidth={3} />
      <circle cx={72} cy={74} r={11} fill="#3A3A48" stroke="#22222A" strokeWidth={3} />
      <circle cx={30} cy={74} r={4} fill="#C9CCD8" />
      <circle cx={72} cy={74} r={4} fill="#C9CCD8" />
      <circle cx={86} cy={58} r={3} fill="#FFE27A" />
      <Gloss cx={26} cy={54} rx={6} ry={2.5} rotate={-10} opacity={0.6} />
    </Svg>
  );
}

export function Lamp({ on = true, ...p }: ArtProps & { on?: boolean }) {
  const g = useSvgId('lamp');
  return (
    <Svg {...p}>
      <defs>
        <VGrad id={g} from={on ? '#FFF2B8' : '#E3DCC9'} to={on ? '#FFD36A' : '#C8BFA6'} />
      </defs>
      {on && <circle cx={50} cy={40} r={36} fill="#FFE9A0" opacity={0.35} />}
      <path d="M30 20 L70 20 L80 50 L20 50 Z" fill={`url(#${g})`} stroke="#B98A2A" strokeWidth={4} strokeLinejoin="round" />
      <rect x={46} y={50} width={8} height={30} fill="#C98A4B" stroke="#7A4E24" strokeWidth={3} />
      <ellipse cx={50} cy={84} rx={20} ry={6} fill="#C98A4B" stroke="#7A4E24" strokeWidth={3} />
    </Svg>
  );
}

export function CardBack(p: ArtProps) {
  const g = useSvgId('cardback');
  return (
    <Svg {...p} viewBox="0 0 80 100">
      <defs>
        <VGrad id={g} from="#B6A4F2" to="#7F68D6" />
      </defs>
      <rect x={4} y={4} width={72} height={92} rx={14} fill={`url(#${g})`} stroke="#4E3A9A" strokeWidth={4} />
      <rect x={12} y={12} width={56} height={76} rx={9} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={2.5} strokeDasharray="5 5" />
      <path d="M40 34 l4 9 l10 1 l-8 6 l3 10 l-9 -5 l-9 5 l3 -10 l-8 -6 l10 -1 Z" fill="#FFE27A" stroke="#C48A12" strokeWidth={2} strokeLinejoin="round" />
      <circle cx={24} cy={74} r={3} fill="#fff" opacity={0.6} />
      <circle cx={56} cy={24} r={2.4} fill="#fff" opacity={0.6} />
    </Svg>
  );
}

export function FlowerPot({ ...p }: ArtProps) {
  const g = useSvgId('pot');
  return (
    <Svg {...p} viewBox="0 0 100 60">
      <defs>
        <VGrad id={g} from="#F2A77A" to="#D9774A" />
      </defs>
      <path d="M14 8 L86 8 L76 56 L24 56 Z" fill={`url(#${g})`} stroke="#8F4424" strokeWidth={4} strokeLinejoin="round" />
      <rect x={8} y={2} width={84} height={14} rx={6} fill="#F0A274" stroke="#8F4424" strokeWidth={4} />
      <ellipse cx={30} cy={30} rx={4} ry={10} fill="#fff" opacity={0.25} />
    </Svg>
  );
}

export function Blanket({ ...p }: ArtProps) {
  const g = useSvgId('blanket');
  return (
    <Svg {...p} viewBox="0 0 120 60">
      <defs>
        <VGrad id={g} from="#B9C8FF" to="#7F92E8" />
      </defs>
      <path d="M6 12 C 30 2, 90 2, 114 12 L 112 52 C 90 58, 30 58, 8 52 Z" fill={`url(#${g})`} stroke="#3E4FA8" strokeWidth={4} strokeLinejoin="round" />
      <path d="M6 16 C 30 8, 90 8, 114 16" fill="none" stroke="#fff" strokeWidth={5} opacity={0.6} />
      {[24, 48, 72, 96].map((x, i) => (
        <path key={x} d={`M${x} ${28 + (i % 2) * 8} l3 6 l6 .5 l-4.5 4 l1.5 6 l-6 -3.5 l-6 3.5 l1.5 -6 l-4.5 -4 l6 -.5 Z`} fill="#FFE27A" opacity={0.9} />
      ))}
    </Svg>
  );
}
