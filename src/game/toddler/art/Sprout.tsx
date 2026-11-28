/**
 * toddler__pet__sprout__{emotion} — the Little Sprouts companion.
 * Original art built to match the owner's stage-1 reference
 * (docs/design/reference/stage1-sprout.png): lime jelly body, two V leaves,
 * dark forest outline, glossy highlight, pink blush, tiny smile.
 */
import clsx from 'clsx';
import { BallGrad, Svg, useSvgId, VGrad, type ArtProps } from './svg';

export type SproutExpression =
  | 'idle'
  | 'happy'
  | 'excited'
  | 'sleepy'
  | 'curious'
  | 'yawn'
  | 'sad'
  | 'surprised'
  | 'silly'
  | 'grumpy';

const INK = '#1F2A1C';
const OUTLINE = '#2F5E2A';

function Eyes({ e }: { e: SproutExpression }) {
  switch (e) {
    case 'happy':
    case 'excited':
      return (
        <g fill="none" stroke={INK} strokeWidth={5.5} strokeLinecap="round">
          <path d="M70 124 Q80 111 90 124" />
          <path d="M110 124 Q120 111 130 124" />
        </g>
      );
    case 'sleepy':
    case 'yawn':
      return (
        <g fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round">
          <path d="M70 121 Q80 129 90 121" />
          <path d="M110 121 Q120 129 130 121" />
        </g>
      );
    case 'silly':
      return (
        <g>
          <path d="M70 121 Q80 113 90 121" fill="none" stroke={INK} strokeWidth={5} strokeLinecap="round" />
          <g className="ls-blink">
            <ellipse cx={120} cy={120} rx={8.5} ry={10} fill={INK} />
            <circle cx={123} cy={115.5} r={3.4} fill="#fff" />
          </g>
        </g>
      );
    case 'grumpy':
      return (
        <g>
          <path d="M68 108 L90 114" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <path d="M132 108 L110 114" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <ellipse cx={80} cy={124} rx={7} ry={7.5} fill={INK} />
          <ellipse cx={120} cy={124} rx={7} ry={7.5} fill={INK} />
          <circle cx={82.5} cy={121} r={2.4} fill="#fff" />
          <circle cx={122.5} cy={121} r={2.4} fill="#fff" />
        </g>
      );
    case 'sad':
      return (
        <g>
          <path d="M70 110 Q78 104 88 108" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
          <path d="M130 110 Q122 104 112 108" fill="none" stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
          <ellipse cx={80} cy={124} rx={8} ry={9} fill={INK} />
          <ellipse cx={120} cy={124} rx={8} ry={9} fill={INK} />
          <circle cx={83} cy={120} r={3} fill="#fff" />
          <circle cx={123} cy={120} r={3} fill="#fff" />
          <path d="M74 134 q-3 6 0 9 q3 -3 0 -9 Z" fill="#8FD0F0" stroke="#3A8FC7" strokeWidth={1.5} />
        </g>
      );
    case 'surprised':
      return (
        <g className="ls-blink">
          <ellipse cx={80} cy={120} rx={10} ry={12} fill={INK} />
          <ellipse cx={120} cy={120} rx={10} ry={12} fill={INK} />
          <circle cx={84} cy={114} r={4} fill="#fff" />
          <circle cx={124} cy={114} r={4} fill="#fff" />
          <circle cx={77} cy={125} r={1.8} fill="#fff" />
          <circle cx={117} cy={125} r={1.8} fill="#fff" />
        </g>
      );
    case 'curious':
      return (
        <g className="ls-blink">
          <ellipse cx={80} cy={121} rx={8} ry={9.5} fill={INK} />
          <ellipse cx={120} cy={119} rx={10} ry={11.5} fill={INK} />
          <circle cx={83} cy={117} r={3.2} fill="#fff" />
          <circle cx={124} cy={114} r={4} fill="#fff" />
        </g>
      );
    default:
      return (
        <g className="ls-blink">
          <ellipse cx={80} cy={121} rx={8.5} ry={10} fill={INK} />
          <ellipse cx={120} cy={121} rx={8.5} ry={10} fill={INK} />
          <circle cx={83.5} cy={116.5} r={3.4} fill="#fff" />
          <circle cx={123.5} cy={116.5} r={3.4} fill="#fff" />
        </g>
      );
  }
}

function Mouth({ e }: { e: SproutExpression }) {
  switch (e) {
    case 'happy':
    case 'excited':
      return (
        <g>
          <path d="M88 134 Q100 152 112 134 Z" fill="#7A2E2E" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />
          <ellipse cx={100} cy={142} rx={6} ry={3.5} fill="#F28C8C" />
        </g>
      );
    case 'yawn':
      return <ellipse cx={100} cy={140} rx={7} ry={9} fill="#7A2E2E" stroke={INK} strokeWidth={3} />;
    case 'surprised':
      return <ellipse cx={100} cy={141} rx={6} ry={7.5} fill="#7A2E2E" stroke={INK} strokeWidth={3} />;
    case 'curious':
      return <ellipse cx={102} cy={139} rx={4} ry={4.5} fill="#7A2E2E" stroke={INK} strokeWidth={2.5} />;
    case 'sad':
      return <path d="M90 142 Q100 132 110 142" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'grumpy':
      return <path d="M90 140 L110 140" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
    case 'silly':
      return (
        <g>
          <path d="M88 134 Q100 146 112 134" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />
          <path d="M100 139 q7 0 7 7 q0 6 -7 6 q-7 0 -7 -6 q0 -7 7 -7 Z" fill="#F28C8C" stroke={INK} strokeWidth={3} />
        </g>
      );
    case 'sleepy':
      return <path d="M94 138 Q100 142 106 138" fill="none" stroke={INK} strokeWidth={4} strokeLinecap="round" />;
    default:
      return <path d="M90 134 Q100 145 110 134" fill="none" stroke={INK} strokeWidth={4.5} strokeLinecap="round" />;
  }
}

export function Sprout({
  expression = 'idle',
  size = 160,
  bounce = true,
  className,
  style,
  title = 'Sprout',
}: ArtProps & { expression?: SproutExpression; bounce?: boolean }) {
  const body = useSvgId('sp-body');
  const leaf = useSvgId('sp-leaf');
  const clip = useSvgId('sp-clip');
  const blushOpacity = expression === 'excited' || expression === 'happy' || expression === 'silly' ? 0.95 : 0.75;
  const sleepy = expression === 'sleepy' || expression === 'yawn';
  return (
    <Svg size={size} viewBox="0 0 200 200" className={clsx('select-none', className)} style={style} title={title}>
      <defs>
        <BallGrad id={body} light="#F3FCD6" base="#DAF2A2" dark="#B9DF7C" />
        <VGrad id={leaf} from="#C2E98A" to="#86C451" />
        <clipPath id={clip}>
          <circle cx={100} cy={122} r={63} />
        </clipPath>
      </defs>
      <ellipse cx={100} cy={190} rx={52} ry={7.5} fill="#24402F" opacity={0.16} className={bounce ? 'ls-shadow-pulse' : undefined} />
      <g className={clsx(bounce && (sleepy ? 'ls-breathe' : 'ls-bounce'))} style={{ transformOrigin: '100px 186px' }}>
        {/* Leaves */}
        <g className={sleepy ? 'ls-droop' : 'ls-sway'} style={{ transformOrigin: '100px 66px' }}>
          <g>
            <path d="M100 66 C 88 38, 56 18, 20 22 C 26 56, 60 76, 100 66 Z" fill={`url(#${leaf})`} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />
            <path d="M100 66 C 80 60, 52 48, 30 30 C 48 58, 74 70, 100 66 Z" fill="#6FA548" opacity={0.55} />
            <path d="M96 63 C 78 52, 56 38, 32 29" fill="none" stroke={OUTLINE} strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />
          </g>
          <g transform="translate(200 0) scale(-1 1)">
            <path d="M100 66 C 88 38, 56 18, 20 22 C 26 56, 60 76, 100 66 Z" fill={`url(#${leaf})`} stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" />
            <path d="M100 66 C 80 60, 52 48, 30 30 C 48 58, 74 70, 100 66 Z" fill="#6FA548" opacity={0.55} />
            <path d="M96 63 C 78 52, 56 38, 32 29" fill="none" stroke={OUTLINE} strokeWidth={2.5} strokeLinecap="round" opacity={0.55} />
          </g>
        </g>
        {/* Body */}
        <circle cx={100} cy={122} r={63} fill={`url(#${body})`} stroke={OUTLINE} strokeWidth={7} />
        <g clipPath={`url(#${clip})`}>
          <ellipse cx={100} cy={176} rx={70} ry={30} fill="#A6D26A" opacity={0.55} />
          <ellipse cx={100} cy={170} rx={60} ry={22} fill="#C6E78E" opacity={0.6} />
        </g>
        <circle cx={100} cy={122} r={56} fill="none" stroke="#F8FFE3" strokeWidth={3} opacity={0.45} />
        <ellipse cx={72} cy={90} rx={17} ry={9} fill="#fff" opacity={0.9} transform="rotate(-32 72 90)" />
        <circle cx={92} cy={80} r={3.5} fill="#fff" opacity={0.8} />
        {/* Face */}
        <ellipse cx={64} cy={137} rx={10} ry={6} fill="#F49A9A" opacity={blushOpacity} />
        <ellipse cx={136} cy={137} rx={10} ry={6} fill="#F49A9A" opacity={blushOpacity} />
        <Eyes e={expression} />
        <Mouth e={expression} />
        {expression === 'excited' && (
          <g>
            <path d="M40 70 l4 -10 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 Z" fill="#FFE27A" stroke="#E0A21A" strokeWidth={2} className="ls-twinkle" />
            <path d="M156 64 l3 -8 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 Z" fill="#FFE27A" stroke="#E0A21A" strokeWidth={2} className="ls-twinkle ls-delay-1" />
          </g>
        )}
      </g>
      {sleepy && (
        <g fill="#7C8BD8" fontFamily="Fredoka Variable, ui-rounded, sans-serif" fontWeight={700}>
          <text x={150} y={70} fontSize={22} className="ls-zzz">z</text>
          <text x={164} y={52} fontSize={16} className="ls-zzz ls-delay-1">z</text>
          <text x={174} y={38} fontSize={12} className="ls-zzz ls-delay-2">z</text>
        </g>
      )}
    </Svg>
  );
}
