/**
 * Nature sticker art: sun, cloud, flower, ladybug, butterfly, mushroom, leaf,
 * moon, star, rainbow, bubble, heart, drop, lily pad, music note.
 * All original, all in a 0..100 viewBox.
 */
import { BallGrad, Blush, Gloss, Svg, useSvgId, VGrad, type ArtProps } from './svg';

const INK = '#2B2A2A';

export function Sun({ face = true, beaming = false, ...p }: ArtProps & { face?: boolean; beaming?: boolean }) {
  const g = useSvgId('sun');
  return (
    <Svg {...p} title={p.title}>
      <defs>
        <BallGrad id={g} light="#FFF6B8" base="#FFD84A" dark="#FDBA2C" />
      </defs>
      <g className={beaming ? 'ls-spin-slow' : undefined} style={{ transformOrigin: '50px 50px' }}>
        {Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          const x = 50 + Math.cos(a) * 40;
          const y = 50 + Math.sin(a) * 40;
          return (
            <ellipse
              key={i}
              cx={x}
              cy={y}
              rx={6}
              ry={9.5}
              fill="#FFC23A"
              stroke="#D48C12"
              strokeWidth={2.5}
              transform={`rotate(${(a * 180) / Math.PI + 90} ${x} ${y})`}
            />
          );
        })}
      </g>
      <circle cx={50} cy={50} r={29} fill={`url(#${g})`} stroke="#D48C12" strokeWidth={4} />
      <Gloss cx={40} cy={36} rx={8} ry={4.5} />
      {face && (
        <g>
          <path d="M38 50 Q42 45 46 50" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
          <path d="M54 50 Q58 45 62 50" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
          <path d="M44 58 Q50 65 56 58" fill="none" stroke={INK} strokeWidth={3} strokeLinecap="round" />
          <Blush x={35} y={57} rx={4.5} ry={2.8} />
          <Blush x={65} y={57} rx={4.5} ry={2.8} />
        </g>
      )}
    </Svg>
  );
}

export function Cloud({
  face = false,
  sleepy = false,
  grey = false,
  ...p
}: ArtProps & { face?: boolean; sleepy?: boolean; grey?: boolean }) {
  const g = useSvgId('cloud');
  return (
    <Svg {...p} viewBox="0 0 120 80">
      <defs>
        <VGrad id={g} from={grey ? '#E9ECF3' : '#FFFFFF'} to={grey ? '#B9C1D3' : '#DCE6FA'} />
      </defs>
      <path
        d="M24 66 C 8 66, 6 44, 22 42 C 20 26, 40 18, 50 30 C 56 14, 84 14, 86 34 C 104 30, 114 50, 100 60 C 104 70, 92 70, 88 66 Z"
        fill={`url(#${g})`}
        stroke={grey ? '#8C95AE' : '#9AA9CC'}
        strokeWidth={4}
        strokeLinejoin="round"
      />
      <ellipse cx={42} cy={34} rx={9} ry={4.5} fill="#fff" opacity={0.85} transform="rotate(-20 42 34)" />
      {face && (
        <g>
          {sleepy ? (
            <>
              <path d="M46 50 Q50 54 54 50" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
              <path d="M66 50 Q70 54 74 50" fill="none" stroke={INK} strokeWidth={2.8} strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle cx={50} cy={50} r={3.2} fill={INK} />
              <circle cx={70} cy={50} r={3.2} fill={INK} />
            </>
          )}
          <path d="M56 57 Q60 61 64 57" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
          <Blush x={42} y={56} rx={4} ry={2.4} />
          <Blush x={78} y={56} rx={4} ry={2.4} />
        </g>
      )}
    </Svg>
  );
}

export function Flower({
  petal = '#F7A8BE',
  petalDark = '#C8566E',
  center = '#FFD23F',
  stem = false,
  face = false,
  open = 1,
  ...p
}: ArtProps & { petal?: string; petalDark?: string; center?: string; stem?: boolean; face?: boolean; open?: number }) {
  const g = useSvgId('petal');
  const c = useSvgId('fcenter');
  const r = 13 * open;
  return (
    <Svg {...p}>
      <defs>
        <radialGradient id={g} cx="0.5" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#fff" stopOpacity={0.7} />
          <stop offset="0.35" stopColor={petal} />
          <stop offset="1" stopColor={petal} />
        </radialGradient>
        <BallGrad id={c} light="#FFF4B0" base={center} dark="#E8A21A" />
      </defs>
      {stem && (
        <g>
          <path d="M50 58 C 50 72, 48 82, 50 96" stroke="#3E7A25" strokeWidth={6} strokeLinecap="round" fill="none" />
          <path d="M50 80 C 60 72, 70 74, 72 78 C 66 84, 56 84, 50 80 Z" fill="#8CC653" stroke="#3E7A25" strokeWidth={2.5} />
        </g>
      )}
      <g transform={`translate(50 ${stem ? 42 : 50})`}>
        {Array.from({ length: 5 }, (_, i) => {
          const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
          return (
            <ellipse
              key={i}
              cx={Math.cos(a) * 16 * open}
              cy={Math.sin(a) * 16 * open}
              rx={r}
              ry={r * 0.95}
              fill={`url(#${g})`}
              stroke={petalDark}
              strokeWidth={3.5}
            />
          );
        })}
        <circle r={11} fill={`url(#${c})`} stroke="#C48A12" strokeWidth={3} />
        {face ? (
          <g>
            <circle cx={-4} cy={-1} r={1.8} fill={INK} />
            <circle cx={4} cy={-1} r={1.8} fill={INK} />
            <path d="M-3 4 Q0 6.5 3 4" fill="none" stroke={INK} strokeWidth={1.6} strokeLinecap="round" />
          </g>
        ) : (
          <circle cx={-3.5} cy={-3.5} r={3} fill="#fff" opacity={0.75} />
        )}
      </g>
    </Svg>
  );
}

export function Ladybug(p: ArtProps) {
  const g = useSvgId('lady');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FF9C94" base="#F0524D" dark="#C7322F" />
      </defs>
      <ellipse cx={50} cy={92} rx={26} ry={4} fill="#24402F" opacity={0.14} />
      <circle cx={50} cy={30} r={15} fill="#2B2A2A" />
      <circle cx={44} cy={27} r={3.4} fill="#fff" />
      <circle cx={56} cy={27} r={3.4} fill="#fff" />
      <circle cx={44.8} cy={27.6} r={1.8} fill="#2B2A2A" />
      <circle cx={56.8} cy={27.6} r={1.8} fill="#2B2A2A" />
      <path d="M44 14 Q40 6 34 8 M56 14 Q60 6 66 8" stroke="#2B2A2A" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <ellipse cx={50} cy={58} rx={32} ry={30} fill={`url(#${g})`} stroke="#7A1E1E" strokeWidth={4} />
      <path d="M50 30 L50 88" stroke="#7A1E1E" strokeWidth={3} />
      {[
        [36, 50, 6],
        [64, 50, 6],
        [32, 68, 5],
        [68, 68, 5],
        [44, 78, 4],
        [56, 78, 4],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#2B2A2A" />
      ))}
      <Gloss cx={36} cy={40} rx={7} ry={3.5} rotate={-35} opacity={0.6} />
    </Svg>
  );
}

export function Butterfly(p: ArtProps) {
  const a = useSvgId('wingA');
  const b = useSvgId('wingB');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={a} light="#FFE0F0" base="#F7A8D8" dark="#D46FB4" />
        <BallGrad id={b} light="#E6DDFF" base="#B9A2F2" dark="#8A6BD8" />
      </defs>
      <g className="ls-flap" style={{ transformOrigin: '50px 50px' }}>
        <path d="M48 46 C 30 14, 6 22, 12 42 C 16 54, 34 56, 48 50 Z" fill={`url(#${a})`} stroke="#9C3D7E" strokeWidth={3.5} strokeLinejoin="round" />
        <path d="M52 46 C 70 14, 94 22, 88 42 C 84 54, 66 56, 52 50 Z" fill={`url(#${a})`} stroke="#9C3D7E" strokeWidth={3.5} strokeLinejoin="round" />
        <path d="M48 54 C 34 58, 20 70, 28 80 C 36 88, 46 74, 48 60 Z" fill={`url(#${b})`} stroke="#5E43A8" strokeWidth={3.5} strokeLinejoin="round" />
        <path d="M52 54 C 66 58, 80 70, 72 80 C 64 88, 54 74, 52 60 Z" fill={`url(#${b})`} stroke="#5E43A8" strokeWidth={3.5} strokeLinejoin="round" />
        <circle cx={26} cy={38} r={5} fill="#fff" opacity={0.75} />
        <circle cx={74} cy={38} r={5} fill="#fff" opacity={0.75} />
      </g>
      <ellipse cx={50} cy={56} rx={5} ry={20} fill="#5B4636" stroke="#3B2A1E" strokeWidth={2} />
      <circle cx={50} cy={34} r={6.5} fill="#5B4636" stroke="#3B2A1E" strokeWidth={2} />
      <path d="M47 29 Q42 18 38 18 M53 29 Q58 18 62 18" stroke="#3B2A1E" strokeWidth={2} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

export function Mushroom({ glow = false, ...p }: ArtProps & { glow?: boolean }) {
  const cap = useSvgId('cap');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={cap} light={glow ? '#E9DDFF' : '#FF9E8E'} base={glow ? '#B39BF2' : '#F05D4E'} dark={glow ? '#7F63D2' : '#C93A30'} />
      </defs>
      <ellipse cx={50} cy={93} rx={24} ry={4} fill="#24402F" opacity={0.15} />
      <path d="M38 56 C 36 72, 34 84, 40 90 C 46 94, 54 94, 60 90 C 66 84, 64 72, 62 56 Z" fill="#FFF3DC" stroke="#9A7B55" strokeWidth={3.5} />
      <path d="M10 56 C 10 26, 34 12, 50 12 C 66 12, 90 26, 90 56 C 78 62, 22 62, 10 56 Z" fill={`url(#${cap})`} stroke={glow ? '#5E43A8' : '#8F2A22'} strokeWidth={4} strokeLinejoin="round" />
      {[
        [30, 36, 6],
        [54, 26, 7],
        [72, 42, 5],
        [44, 48, 4],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill="#FFF8EC" opacity={0.95} />
      ))}
      <Gloss cx={26} cy={30} rx={6} ry={3} rotate={-40} opacity={0.5} />
      <circle cx={44} cy={74} r={2.4} fill={INK} />
      <circle cx={56} cy={74} r={2.4} fill={INK} />
      <path d="M46 80 Q50 83 54 80" fill="none" stroke={INK} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

export function Leaf(p: ArtProps) {
  const g = useSvgId('leafg');
  return (
    <Svg {...p}>
      <defs>
        <VGrad id={g} from="#C2E98A" to="#6FB146" />
      </defs>
      <path d="M18 84 C 14 46, 40 14, 86 12 C 88 58, 62 86, 18 84 Z" fill={`url(#${g})`} stroke="#2F5E2A" strokeWidth={4.5} strokeLinejoin="round" />
      <path d="M20 82 C 40 62, 58 42, 80 18" fill="none" stroke="#2F5E2A" strokeWidth={3} strokeLinecap="round" opacity={0.6} />
      <path d="M40 62 L34 46 M52 48 L48 34 M62 36 L62 26 M46 56 L60 58 M58 44 L70 46" stroke="#2F5E2A" strokeWidth={2} opacity={0.35} strokeLinecap="round" />
      <Gloss cx={40} cy={40} rx={8} ry={3.5} rotate={-50} opacity={0.6} />
    </Svg>
  );
}

export function Moon({ face = true, ...p }: ArtProps & { face?: boolean }) {
  const g = useSvgId('moon');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFFBE0" base="#FBE7A1" dark="#EBC45E" />
      </defs>
      <path d="M62 10 C 36 12, 18 32, 18 54 C 18 76, 38 92, 60 90 C 46 82, 38 68, 38 52 C 38 34, 48 18, 62 10 Z" fill={`url(#${g})`} stroke="#B98A2A" strokeWidth={4} strokeLinejoin="round" />
      <circle cx={30} cy={42} r={3.5} fill="#EBC45E" opacity={0.6} />
      <circle cx={34} cy={70} r={2.5} fill="#EBC45E" opacity={0.6} />
      {face && (
        <g>
          <path d="M26 54 Q30 58 34 54" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
          <path d="M28 64 Q32 67 36 64" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
          <Blush x={24} y={61} rx={3.5} ry={2} />
        </g>
      )}
    </Svg>
  );
}

export function Star({ face = false, fill = '#FFD84A', stroke = '#D48C12', ...p }: ArtProps & { face?: boolean; fill?: string; stroke?: string }) {
  const g = useSvgId('star');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFF8C8" base={fill} dark={stroke} />
      </defs>
      <path
        d="M50 8 C 53 8, 55 10, 56 13 L63 30 L82 32 C 88 33, 90 39, 86 43 L72 56 L76 75 C 77 81, 71 85, 66 82 L50 72 L34 82 C 29 85, 23 81, 24 75 L28 56 L14 43 C 10 39, 12 33, 18 32 L37 30 L44 13 C 45 10, 47 8, 50 8 Z"
        fill={`url(#${g})`}
        stroke={stroke}
        strokeWidth={4.5}
        strokeLinejoin="round"
      />
      <Gloss cx={40} cy={30} rx={6} ry={3} rotate={-35} opacity={0.7} />
      {face && (
        <g>
          <circle cx={43} cy={50} r={2.6} fill={INK} />
          <circle cx={57} cy={50} r={2.6} fill={INK} />
          <path d="M45 57 Q50 61 55 57" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
        </g>
      )}
    </Svg>
  );
}

export function Rainbow(p: ArtProps) {
  const bands = ['#F2797B', '#FFB45C', '#FFD84A', '#8CD46A', '#5BB4F0', '#A57FD8'];
  return (
    <Svg {...p} viewBox="0 0 120 80">
      {bands.map((c, i) => (
        <path
          key={c}
          d={`M${14 + i * 6} 66 A ${46 - i * 6} ${46 - i * 6} 0 0 1 ${106 - i * 6} 66`}
          fill="none"
          stroke={c}
          strokeWidth={7}
          strokeLinecap="round"
        />
      ))}
      <path d="M8 70 C 4 60, 14 54, 22 58 C 26 50, 38 54, 36 62 C 42 64, 40 74, 32 74 L 12 74 C 8 74, 6 72, 8 70 Z" fill="#fff" stroke="#9AA9CC" strokeWidth={3} />
      <path d="M86 70 C 82 60, 92 54, 100 58 C 104 50, 116 54, 114 62 C 120 64, 118 74, 110 74 L 90 74 C 86 74, 84 72, 86 70 Z" fill="#fff" stroke="#9AA9CC" strokeWidth={3} />
    </Svg>
  );
}

export function Bubble({ hue = 0, ...p }: ArtProps & { hue?: number }) {
  const g = useSvgId('bub');
  const rim = useSvgId('bubrim');
  return (
    <Svg {...p}>
      <defs>
        <radialGradient id={g} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.6" stopColor="#ffffff" stopOpacity={0.06} />
          <stop offset="0.88" stopColor={`hsl(${200 + hue} 90% 80%)`} stopOpacity={0.45} />
          <stop offset="1" stopColor={`hsl(${300 + hue} 80% 78%)`} stopOpacity={0.75} />
        </radialGradient>
        <linearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={`hsl(${180 + hue} 85% 70%)`} />
          <stop offset="0.5" stopColor={`hsl(${280 + hue} 75% 75%)`} />
          <stop offset="1" stopColor={`hsl(${30 + hue} 90% 72%)`} />
        </linearGradient>
      </defs>
      <circle cx={50} cy={50} r={44} fill={`url(#${g})`} stroke={`url(#${rim})`} strokeWidth={3.5} />
      <ellipse cx={34} cy={30} rx={12} ry={6.5} fill="#fff" opacity={0.85} transform="rotate(-35 34 30)" />
      <circle cx={68} cy={70} r={4} fill="#fff" opacity={0.55} />
    </Svg>
  );
}

export function Heart({ face = false, ...p }: ArtProps & { face?: boolean }) {
  const g = useSvgId('heart');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#FFD2DE" base="#F48BA6" dark="#D95C80" />
      </defs>
      <path d="M50 88 C 22 70, 8 52, 10 34 C 12 18, 30 10, 42 18 C 46 21, 48 24, 50 28 C 52 24, 54 21, 58 18 C 70 10, 88 18, 90 34 C 92 52, 78 70, 50 88 Z" fill={`url(#${g})`} stroke="#B23F64" strokeWidth={4.5} strokeLinejoin="round" />
      <Gloss cx={28} cy={30} rx={7} ry={4} rotate={-40} />
      {face && (
        <g>
          <circle cx={40} cy={48} r={3} fill={INK} />
          <circle cx={60} cy={48} r={3} fill={INK} />
          <path d="M44 56 Q50 61 56 56" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" />
        </g>
      )}
    </Svg>
  );
}

export function Drop(p: ArtProps) {
  const g = useSvgId('drop');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#D9F4FF" base="#7CCBF2" dark="#3A9FD8" />
      </defs>
      <path d="M50 8 C 64 30, 80 46, 80 62 A 30 30 0 0 1 20 62 C 20 46, 36 30, 50 8 Z" fill={`url(#${g})`} stroke="#1F6FA8" strokeWidth={4.5} strokeLinejoin="round" />
      <ellipse cx={38} cy={58} rx={5} ry={9} fill="#fff" opacity={0.8} transform="rotate(-15 38 58)" />
    </Svg>
  );
}

export function LilyPad({ ...p }: ArtProps) {
  const g = useSvgId('lily');
  return (
    <Svg {...p} viewBox="0 0 100 60">
      <defs>
        <VGrad id={g} from="#9BDB7A" to="#4FA65A" />
      </defs>
      <path d="M50 30 L88 18 C 96 30, 92 50, 50 54 C 10 54, 4 30, 16 18 C 30 6, 72 6, 88 18 Z" fill={`url(#${g})`} stroke="#2E6E3A" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M50 30 L30 14 M50 30 L26 40 M50 30 L64 48" stroke="#2E6E3A" strokeWidth={1.8} opacity={0.35} />
    </Svg>
  );
}

export function MusicNote({ color = '#A57FD8', dark = '#5E43A8', ...p }: ArtProps & { color?: string; dark?: string }) {
  const g = useSvgId('note');
  return (
    <Svg {...p}>
      <defs>
        <BallGrad id={g} light="#F0E6FF" base={color} dark={dark} />
      </defs>
      <path d="M40 22 L80 12 L80 64" fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M40 22 L40 74" fill="none" stroke={dark} strokeWidth={8} strokeLinecap="round" />
      <path d="M40 22 L80 12 L80 26 L40 36 Z" fill={dark} />
      <ellipse cx={30} cy={76} rx={14} ry={11} fill={`url(#${g})`} stroke={dark} strokeWidth={4} transform="rotate(-20 30 76)" />
      <ellipse cx={70} cy={66} rx={14} ry={11} fill={`url(#${g})`} stroke={dark} strokeWidth={4} transform="rotate(-20 70 66)" />
      <ellipse cx={25} cy={72} rx={4} ry={2.4} fill="#fff" opacity={0.8} transform="rotate(-20 25 72)" />
      <ellipse cx={65} cy={62} rx={4} ry={2.4} fill="#fff" opacity={0.8} transform="rotate(-20 65 62)" />
    </Svg>
  );
}
