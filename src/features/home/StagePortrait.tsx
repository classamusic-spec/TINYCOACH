/**
 * 2D "sticker" portraits of each evolution stage (original vector art drawn
 * to match the owner's reference sheets). Used for badges, avatars, the
 * evolution gallery, onboarding, and as a no-WebGL fallback.
 * Asset names: pet__{stage}__happy__portrait__v1
 */
import { useId } from 'react';

function Flower({ cx, cy, r, petal, center, ink }: { cx: number; cy: number; r: number; petal: string; center: string; ink: string }) {
  return (
    <g>
      {Array.from({ length: 5 }, (_, i) => {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        return <circle key={i} cx={cx + Math.cos(a) * r * 0.62} cy={cy + Math.sin(a) * r * 0.62} r={r * 0.5} fill={petal} stroke={ink} strokeWidth={1.6} />;
      })}
      <circle cx={cx} cy={cy} r={r * 0.38} fill={center} stroke={ink} strokeWidth={1.4} />
    </g>
  );
}

function Star4({ x, y, s, fill = '#fff' }: { x: number; y: number; s: number; fill?: string }) {
  return <path d={`M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z`} fill={fill} />;
}

const GUMDROP = 'M50 34 C70 34 80 45 80 58 C80 67 75 72 73 80 C72 86 67 90 61 90 L39 90 C33 90 28 86 27 80 C25 72 20 67 20 58 C20 45 30 34 50 34 Z';

function Face({ y, color, blush, eyeW = 3, eyeH = 4.2, iris }: { y: number; color: string; blush?: string; eyeW?: number; eyeH?: number; iris?: string }) {
  return (
    <g>
      {[-9, 9].map((dx) => (
        <g key={dx}>
          <ellipse cx={50 + dx} cy={y} rx={eyeW} ry={eyeH} fill={color} />
          {iris && <ellipse cx={50 + dx} cy={y + 0.6} rx={eyeW * 0.68} ry={eyeH * 0.7} fill={iris} />}
          <circle cx={50 + dx + eyeW * 0.35} cy={y - eyeH * 0.35} r={eyeW * 0.38} fill="#fff" />
        </g>
      ))}
      {blush && (
        <>
          <ellipse cx={34} cy={y + 6} rx={4.4} ry={2.5} fill={blush} opacity={0.85} />
          <ellipse cx={66} cy={y + 6} rx={4.4} ry={2.5} fill={blush} opacity={0.85} />
        </>
      )}
      <path d={`M46 ${y + 6.5} Q50 ${y + 10.5} 54 ${y + 6.5}`} stroke={iris ? '#c9f0ff' : color} strokeWidth={2.2} strokeLinecap="round" fill="none" />
    </g>
  );
}

export function StagePortrait({ stage, size = 48, title }: { stage: number; size?: number; title?: string }) {
  const uid = useId().replace(/:/g, '');
  const g = (n: string) => `${n}-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <radialGradient id={g('jelly')} cx="40%" cy="35%" r="75%">
          <stop offset="0" stopColor="#f1fbd2" />
          <stop offset="1" stopColor="#c3e48a" />
        </radialGradient>
        <linearGradient id={g('sun')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe066" />
          <stop offset="1" stopColor="#ffbf1a" />
        </linearGradient>
        <linearGradient id={g('night')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a3c96" />
          <stop offset="1" stopColor="#2d8bc2" />
        </linearGradient>
        <linearGradient id={g('gold')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffdc66" />
          <stop offset="1" stopColor="#f4ac2a" />
        </linearGradient>
        <linearGradient id={g('rainbow')} x1="0" y1="0" x2="1" y2="0">
          {['#ff9aa8', '#ffd07a', '#fff39a', '#a8f0b0', '#9fd8ff', '#c9a6f2'].map((c, i) => (
            <stop key={c} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={g('teal')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7fdcb8" />
          <stop offset="1" stopColor="#2f9a7a" />
        </linearGradient>
        <linearGradient id={g('egg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6fce6" />
          <stop offset="1" stopColor="#d2ecb0" />
        </linearGradient>
      </defs>

      {stage === 0 && (
        <g>
          <path d="M50 20 C52 14 58 12 62 13 C60 18 55 21 50 22" fill="#b4e07c" stroke="#2f5e2a" strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M50 26 C64 26 72 44 72 60 C72 76 62 86 50 86 C38 86 28 76 28 60 C28 44 36 26 50 26 Z" fill={`url(#${g('egg')})`} stroke="#2f5e2a" strokeWidth={3.2} />
          {[
            [40, 44, 3],
            [60, 48, 2.6],
            [36, 70, 2.4],
            [64, 72, 3],
            [52, 36, 2],
          ].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#9ccf72" opacity={0.7} />
          ))}
          <ellipse cx={40} cy={42} rx={5.5} ry={3} transform="rotate(-30 40 42)" fill="#fff" opacity={0.85} />
          <path d="M40 61 Q43 64 46 61 M54 61 Q57 64 60 61" stroke="#1e2b1c" strokeWidth={2.2} strokeLinecap="round" fill="none" />
          <ellipse cx={35} cy={67} rx={3.6} ry={2.1} fill="#f4a0a0" />
          <ellipse cx={65} cy={67} rx={3.6} ry={2.1} fill="#f4a0a0" />
          <path d="M48 68 Q50 70 52 68" stroke="#1e2b1c" strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </g>
      )}

      {stage === 1 && (
        <g>
          <path d="M50 34 C40 31 28 23 25 9 C38 9 48 18 50 34 Z" fill="#b6e27c" stroke="#2f5e2a" strokeWidth={3} strokeLinejoin="round" />
          <path d="M50 34 C60 31 72 23 75 9 C62 9 52 18 50 34 Z" fill="#b6e27c" stroke="#2f5e2a" strokeWidth={3} strokeLinejoin="round" />
          <path d="M48 31 C42 26 34 18 31 13" stroke="#6fb046" strokeWidth={2} fill="none" strokeLinecap="round" />
          <path d="M52 31 C58 26 66 18 69 13" stroke="#6fb046" strokeWidth={2} fill="none" strokeLinecap="round" />
          <circle cx={50} cy={62} r={30} fill={`url(#${g('jelly')})`} stroke="#2f5e2a" strokeWidth={3.4} />
          <path d="M24 70 A28 28 0 0 0 76 70 A32 20 0 0 1 24 70 Z" fill="#a5d36a" opacity={0.55} />
          <ellipse cx={38} cy={47} rx={8} ry={4.4} transform="rotate(-30 38 47)" fill="#fff" opacity={0.88} />
          <Face y={62} color="#1d2a1b" blush="#f59a9a" eyeW={3.6} eyeH={4.2} />
        </g>
      )}

      {stage === 2 && (
        <g>
          <path d="M40 42 C30 32 18 18 15 5 C29 8 41 22 45 38 Z" fill={`url(#${g('sun')})`} stroke="#c98a0c" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M60 42 C70 32 82 18 85 5 C71 8 59 22 55 38 Z" fill={`url(#${g('sun')})`} stroke="#c98a0c" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M38 36 C31 28 23 18 20 10 M62 36 C69 28 77 18 80 10" stroke="#c98a0c" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Flower cx={38} cy={28} r={9} petal="#f48aa0" center="#ffd84a" ink="#c8566e" />
          <Flower cx={50} cy={22} r={10} petal="#a983e0" center="#ffd84a" ink="#6b49a8" />
          <Flower cx={62} cy={28} r={9} petal="#7fd6f2" center="#ffd84a" ink="#2e9cc8" />
          <ellipse cx={24} cy={66} rx={4.5} ry={6} fill="#ffcd2e" stroke="#c98a0c" strokeWidth={2.4} transform="rotate(25 24 66)" />
          <ellipse cx={76} cy={66} rx={4.5} ry={6} fill="#ffcd2e" stroke="#c98a0c" strokeWidth={2.4} transform="rotate(-25 76 66)" />
          <path d={GUMDROP} fill={`url(#${g('sun')})`} stroke="#c98a0c" strokeWidth={3} />
          <Flower cx={50} cy={34} r={10} petal="#fff6dc" center="#ffd23a" ink="#c9a24a" />
          <ellipse cx={36} cy={50} rx={6} ry={3.2} transform="rotate(-30 36 50)" fill="#fff" opacity={0.75} />
          <Face y={61} color="#5a3509" blush="#ff9a7a" eyeW={2.9} eyeH={4.3} />
          <Star4 x={86} y={40} s={5} fill="#fff1a0" />
          <Star4 x={13} y={46} s={4} fill="#fff1a0" />
        </g>
      )}

      {stage === 3 && (
        <g>
          <path d="M28 48 C18 44 10 38 6 30 C16 28 26 34 32 44 Z" fill="#5fb84e" stroke="#d9a426" strokeWidth={3.2} strokeLinejoin="round" />
          <path d="M72 48 C82 44 90 38 94 30 C84 28 74 34 68 44 Z" fill="#5fb84e" stroke="#d9a426" strokeWidth={3.2} strokeLinejoin="round" />
          <path d="M40 36 L34 24 L36 10 L42 6 L46 18 Z" fill="#d36ae0" stroke="#d9a426" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M45 34 L44 12 L50 2 L56 12 L55 34 Z" fill="#3f73e6" stroke="#d9a426" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M60 36 L66 24 L64 10 L58 6 L54 18 Z" fill="#3fd0e6" stroke="#d9a426" strokeWidth={2.6} strokeLinejoin="round" />
          <path d="M50 4 L52 14 L50 32" stroke="#a9ccff" strokeWidth={1.6} fill="none" />
          <ellipse cx={24} cy={66} rx={4.6} ry={6} fill="#2c6fb0" stroke="#d9a426" strokeWidth={2.6} transform="rotate(25 24 66)" />
          <ellipse cx={76} cy={66} rx={4.6} ry={6} fill="#2c6fb0" stroke="#d9a426" strokeWidth={2.6} transform="rotate(-25 76 66)" />
          <path d={GUMDROP} fill={`url(#${g('night')})`} stroke="#d9a426" strokeWidth={4.5} />
          <path d={GUMDROP} fill="none" stroke="#14402f" strokeWidth={1.4} />
          {[
            [36, 46, 2.4],
            [64, 50, 2],
            [58, 76, 2.4],
            [40, 80, 1.8],
            [70, 66, 1.6],
            [30, 64, 1.4],
          ].map(([x, y, s]) => (
            <Star4 key={`${x}-${y}`} x={x} y={y} s={s} fill="#dff4ff" />
          ))}
          <ellipse cx={36} cy={50} rx={6} ry={3.2} transform="rotate(-30 36 50)" fill="#fff" opacity={0.55} />
          <Face y={61} color="#e8fbff" iris="#1a2766" blush="#f59ac8" eyeW={3.3} eyeH={4.4} />
        </g>
      )}

      {stage === 4 && (
        <g>
          <path d="M50 2 L70 22 L50 44 L30 22 Z" fill="#fbffe8" opacity={0.55} stroke="#fff" strokeWidth={1.2} />
          <path d="M28 50 C18 46 10 40 6 32 C16 30 26 36 32 46 Z" fill={`url(#${g('teal')})`} stroke="#7a4a1a" strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M72 50 C82 46 90 40 94 32 C84 30 74 36 68 46 Z" fill={`url(#${g('teal')})`} stroke="#7a4a1a" strokeWidth={2.8} strokeLinejoin="round" />
          <path d="M39 38 L33 28 L36 18 L43 16 L46 26 Z" fill="#f7b24a" stroke="#7a4a1a" strokeWidth={2.4} strokeLinejoin="round" />
          <path d="M44 36 L42 18 L50 8 L58 18 L56 36 Z" fill="#ee9ac0" stroke="#7a4a1a" strokeWidth={2.4} strokeLinejoin="round" />
          <path d="M61 38 L67 28 L64 18 L57 16 L54 26 Z" fill="#a8b8f0" stroke="#7a4a1a" strokeWidth={2.4} strokeLinejoin="round" />
          <ellipse cx={24} cy={66} rx={4.6} ry={6} fill="#ffd24e" stroke="#7a4a1a" strokeWidth={2.4} transform="rotate(25 24 66)" />
          <ellipse cx={76} cy={66} rx={4.6} ry={6} fill="#ffd24e" stroke="#7a4a1a" strokeWidth={2.4} transform="rotate(-25 76 66)" />
          <path d={GUMDROP} fill={`url(#${g('gold')})`} stroke="#7a4a1a" strokeWidth={3.2} />
          <path d="M33 76 Q50 64 67 76" stroke={`url(#${g('rainbow')})`} strokeWidth={4} fill="none" opacity={0.6} strokeLinecap="round" />
          <ellipse cx={36} cy={50} rx={6} ry={3.2} transform="rotate(-30 36 50)" fill="#fff" opacity={0.8} />
          <Star4 x={68} y={52} s={2.4} />
          <Star4 x={32} y={70} s={2} />
          <Face y={61} color="#4a2a12" blush="#f7a1a8" eyeW={3.1} eyeH={4.2} />
        </g>
      )}
    </svg>
  );
}
