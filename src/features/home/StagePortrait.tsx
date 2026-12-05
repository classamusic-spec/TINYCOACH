/**
 * 2D "sticker" portraits of each evolution stage, drawn from the owner's
 * reference sheets with the same measured proportions as the 3D companion
 * (src/game/pet/PetRig.ts). Used for badges, avatars, the evolution strip,
 * onboarding, and as a no-WebGL fallback.
 *   0 Seedling Pod (original hatch form) · 1 Sprout · 2 Budling · 3 Blossom ·
 *   4 Starbloom · 5 Prism Guardian. Budling, Starbloom (in white) and Prism
 *   wear the Sprout's face, at the owner's request.
 * In dark mode each form wears a cream die-cut rim (#fff8ec, like the sticker kit) so its ink stays readable on
 * dark tiles; Blossom's aura and loose sparkles stay outside it.
 * Asset names: pet__{stage}__happy__portrait__v2
 * (b11 looks) `colors` repaints a form in one of its looks (the Wardrobe's Looks chips: features/garden/Looks.tsx); without
 * it every portrait is drawn in its classic colors, exactly as before.
 */
import { useId, type CSSProperties } from 'react';

type Pt = [number, number];
const K = 0.5523;

/**
 * Front silhouette of the shared chibi body (refs 2–5), in head radii with the
 * origin at the centre of the head's widest line: wide head, neck notch, small
 * torso, two stub feet with a notch between them.
 */
const CHIBI: [Pt, Pt, Pt][] = [
  [[K, -0.82], [1, -0.82 * K], [1, 0]],
  [[1, 0.3], [0.86, 0.48], [0.68, 0.55]],
  [[0.62, 0.62], [0.64, 0.8], [0.64, 1.0]],
  [[0.64, 1.2], [0.62, 1.4], [0.5, 1.46]],
  [[0.36, 1.5], [0.2, 1.46], [0.18, 1.36]],
  [[0.16, 1.28], [0.08, 1.25], [0, 1.25]],
];

function chibiPath(cx: number, cy: number, s: number, top = 0.82): string {
  const P = ([x, y]: Pt, mx = 1) => `${(cx + x * s * mx).toFixed(2)} ${(cy + y * s).toFixed(2)}`;
  const segs = CHIBI.map(([a, b, c], i) => (i === 0 ? ([[a[0], -top], [b[0], -top * K], c] as [Pt, Pt, Pt]) : ([a, b, c] as [Pt, Pt, Pt])));
  let d = `M${P([0, -top])}`;
  for (const [a, b, c] of segs) d += ` C${P(a)} ${P(b)} ${P(c)}`;
  // mirror back up the left side
  const starts: Pt[] = [[0, -top], ...segs.map((x) => x[2])];
  for (let i = segs.length - 1; i >= 0; i -= 1) {
    const [a, b] = segs[i]!;
    d += ` C${P(b, -1)} ${P(a, -1)} ${P(starts[i]!, -1)}`;
  }
  return `${d} Z`;
}

/** Stubby arms behind the body, pointing down and out (~35°). */
function Arms({ cx, cy, s, fill, ink, sw }: { cx: number; cy: number; s: number; fill: string; ink: string; sw: number }) {
  return (
    <>
      {[-1, 1].map((side) => {
        const x = cx + side * 0.8 * s;
        const y = cy + 0.76 * s;
        return (
          <ellipse
            key={side}
            cx={x}
            cy={y}
            rx={0.15 * s}
            ry={0.24 * s}
            transform={`rotate(${-side * 35} ${x} ${y})`}
            fill={fill}
            stroke={ink}
            strokeWidth={sw}
          />
        );
      })}
    </>
  );
}

/** Lens/almond leaf from (x,y) along `angle` (degrees, SVG space). */
function Leaf({
  x,
  y,
  angle,
  len,
  w,
  fill,
  ink,
  sw,
  shade,
  vein,
  veinBow = 0.35,
  outer,
}: {
  x: number;
  y: number;
  angle: number;
  len: number;
  w: number;
  fill: string;
  ink: string;
  sw: number;
  shade?: string;
  vein?: string;
  veinBow?: number;
  outer?: [string, number];
}) {
  const d = `M0 0 Q${len / 2} ${-w * 2} ${len} 0 Q${len / 2} ${w * 2} 0 0 Z`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {outer && <path d={d} fill={outer[0]} stroke={outer[0]} strokeWidth={outer[1]} strokeLinejoin="round" />}
      <path d={d} fill={fill} stroke={ink} strokeWidth={sw} strokeLinejoin="round" />
      {shade && <path d={`M${len * 0.12} ${w * 0.15} Q${len / 2} ${w * 1.55} ${len * 0.9} ${w * 0.1} Q${len / 2} ${w * 0.55} ${len * 0.12} ${w * 0.15} Z`} fill={shade} />}
      {vein && <path d={`M${len * 0.04} 0 Q${len * 0.45} ${-w * veinBow} ${len * 0.8} ${-w * 0.08}`} stroke={vein} strokeWidth={sw * 0.6} strokeLinecap="round" fill="none" />}
    </g>
  );
}

/** Chunky five-petal flower with ONE outline around the whole silhouette. */
function Bloom({ cx, cy, r, petal, ink, center, sw, rot = 0 }: { cx: number; cy: number; r: number; petal: string; ink: string; center: string; sw: number; rot?: number }) {
  const petals = Array.from({ length: 5 }, (_, i) => {
    const a = ((-90 + rot + i * 72) * Math.PI) / 180;
    return [cx + Math.cos(a) * r * 0.56, cy + Math.sin(a) * r * 0.56] as Pt;
  });
  return (
    <g>
      <circle cx={cx} cy={cy} r={r * 0.5} fill={ink} stroke={ink} strokeWidth={sw * 2} />
      {petals.map(([x, y]) => (
        <circle key={`i${x}`} cx={x} cy={y} r={r * 0.44} fill={ink} stroke={ink} strokeWidth={sw * 2} />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.5} fill={petal} />
      {petals.map(([x, y]) => (
        <circle key={`p${x}`} cx={x} cy={y} r={r * 0.44} fill={petal} />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.33} fill={center} />
    </g>
  );
}

function Star4({ x, y, s, fill = '#fff' }: { x: number; y: number; s: number; fill?: string }) {
  return (
    <path
      d={`M${x} ${y - s} Q${x + s * 0.18} ${y - s * 0.18} ${x + s} ${y} Q${x + s * 0.18} ${y + s * 0.18} ${x} ${y + s} Q${x - s * 0.18} ${y + s * 0.18} ${x - s} ${y} Q${x - s * 0.18} ${y - s * 0.18} ${x} ${y - s}Z`}
      fill={fill}
    />
  );
}

/** Upright faceted crystal (refs 3): base at (0,0), tip at (0,-h). */
function Crystal({ h, r, main, light, dark, inner, gold }: { h: number; r: number; main: string; light: string; dark: string; inner: string; gold: string }) {
  const sh = -h * 0.72;
  const outline = `M${-r} 2 L${-r} ${sh} L0 ${-h} L${r} ${sh} L${r} 2 Z`;
  return (
    <g>
      <path d={outline} fill={gold} stroke={gold} strokeWidth={5.2} strokeLinejoin="round" />
      <path d={outline} fill={main} stroke={inner} strokeWidth={1.9} strokeLinejoin="round" />
      <path d={`M${-r} 2 L${-r} ${sh} L${-r * 0.36} ${sh} L${-r * 0.36} 2 Z`} fill={light} opacity={0.85} />
      <path d={`M${r * 0.36} 2 L${r * 0.36} ${sh} L${r} ${sh} L${r} 2 Z`} fill={dark} opacity={0.8} />
      <path d={`M${-r} ${sh} L0 ${-h} L${-r * 0.36} ${sh} Z`} fill="#ffffff" opacity={0.55} />
      <path d={`M${r} ${sh} L0 ${-h} L${r * 0.36} ${sh} Z`} fill={dark} opacity={0.55} />
      <path d={outline} fill="none" stroke={inner} strokeWidth={1.9} strokeLinejoin="round" />
    </g>
  );
}

/** Elongated hexagon gem (ref 4), centred at (0,0). */
function Gem({ h, r, top, bottom, ink, id }: { h: number; r: number; top: string; bottom: string; ink: string; id: string }) {
  const t = -h / 2;
  const b = h / 2;
  const st = t + h * 0.27;
  const sb = b - h * 0.2;
  const d = `M0 ${t} L${r} ${st} L${r} ${sb} L0 ${b} L${-r} ${sb} L${-r} ${st} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id})`} stroke={ink} strokeWidth={1.9} strokeLinejoin="round" />
      <path d={`M0 ${t} L${-r} ${st} L${-r * 0.4} ${st + h * 0.08} Z`} fill="#fff" opacity={0.55} />
      <path d={`M${-r * 0.4} ${st + h * 0.08} L0 ${t} L${r * 0.4} ${st + h * 0.08} L0 ${sb} Z`} fill="#fff" opacity={0.18} />
      <path d={`M${r} ${st} L${r} ${sb} L0 ${b} L${r * 0.4} ${st + h * 0.08} Z`} fill="#000" opacity={0.08} />
      <Star4 x={-r * 0.35} y={st} s={r * 0.32} />
    </g>
  );
}

/**
 * The Sprout's face (ref 1) for a head of radius `s` whose widest line is at `cy`: round eyes
 * with one sparkle upper-left, a shallow smile and pink blush (same numbers as the 3D rig).
 */
function SproutFace({ cx, cy, s, ink = '#0d150b', sparkle = true, blush = '#ffb2a8', sleeping = false }: { cx: number; cy: number; s: number; ink?: string; sparkle?: boolean; blush?: string; sleeping?: boolean }) {
  const ey = cy - 0.045 * s;
  return (
    <>
      {[-1, 1].map((sd) => (
        <g key={sd}>
          {sleeping ? (
            // closed, sleepy eyes: a soft downward arc where each eye was
            <path
              d={`M${cx + sd * 0.371 * s - 0.11 * s} ${ey} Q${cx + sd * 0.371 * s} ${ey + 0.1 * s} ${cx + sd * 0.371 * s + 0.11 * s} ${ey}`}
              stroke={ink}
              strokeWidth={0.06 * s}
              strokeLinecap="round"
              fill="none"
            />
          ) : (
            <>
              <ellipse cx={cx + sd * 0.371 * s} cy={ey} rx={0.113 * s} ry={0.1226 * s} fill={ink} />
              {sparkle && <circle cx={cx + sd * 0.371 * s - 0.029 * s} cy={ey - 0.048 * s} r={0.042 * s} fill="#fff" />}
            </>
          )}
          <ellipse cx={cx + sd * 0.561 * s} cy={cy + 0.113 * s} rx={0.103 * s} ry={0.071 * s} fill={blush} />
        </g>
      ))}
      <path
        d={`M${cx - 0.142 * s} ${cy + 0.0645 * s} Q${cx} ${cy + 0.206 * s} ${cx + 0.142 * s} ${cy + 0.0645 * s}`}
        stroke={ink}
        strokeWidth={0.0645 * s}
        strokeLinecap="round"
        fill="none"
      />
    </>
  );
}

/** (b11 looks) A portrait's colors by name (each form's own names: Looks.tsx `portraitColors`); a missing one is classic. */
export type PortraitColors = Partial<Record<string, string>>;

/** `sleeping` closes the eyes (the seed's are always closed), for the 2D companion asleep on the sky (D-082). */
export function StagePortrait({ stage, size = 48, title, sleeping = false, colors }: { stage: number; size?: number; title?: string; sleeping?: boolean; colors?: PortraitColors }) {
  const uid = useId().replace(/:/g, '');
  const g = (n: string) => `${n}-${uid}`;
  // (b11 looks) a color by name, or the form's classic one
  const c = (name: string, classic: string) => colors?.[name] ?? classic;
  // Dark mode only: a cream rim min(3, size/16) px wide around the silhouette (viewBox units = px × 100 / size).
  const rimWidth = Number(((Math.min(3, size / 16) * 100) / size).toFixed(2));
  const rim = { className: 'dark:[filter:var(--tc-rim)]', style: { '--tc-rim': `url(#${g('rim')})` } as CSSProperties };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      style={{ overflow: 'visible' }}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <filter id={g('rim')} filterUnits="userSpaceOnUse" x={-12} y={-12} width={124} height={124} colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="dilate" radius={rimWidth} result="spread" />
          <feFlood floodColor="#fff8ec" />
          <feComposite in2="spread" operator="in" result="rim" />
          <feMerge>
            <feMergeNode in="rim" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <radialGradient id={g('jelly')} cx="42%" cy="36%" r="72%">
          <stop offset="0" stopColor={c('top', '#f0fbc4')} />
          <stop offset="1" stopColor={c('bottom', '#d4ec9a')} />
        </radialGradient>
        <linearGradient id={g('night')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('top', '#26449a')} />
          <stop offset="0.6" stopColor={c('mid', '#24519d')} />
          <stop offset="1" stopColor={c('bottom', '#1f78a8')} />
        </linearGradient>
        <linearGradient id={g('rainbow')} x1="0" y1="0" x2="1" y2="0">
          {['#ff9aa8', '#ffc77a', '#fff08a', '#a8eeb0', '#9fd2ff', '#c9a6f2'].map((c, i) => (
            <stop key={c} offset={i / 5} stopColor={c} />
          ))}
        </linearGradient>
        <linearGradient id={g('teal')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('leafTop', '#c4f1e6')} />
          <stop offset="1" stopColor={c('leafBottom', '#86cdc8')} />
        </linearGradient>
        <radialGradient id={g('glass')} cx="44%" cy="38%" r="70%">
          <stop offset="0" stopColor={c('glassTop', '#ffffff')} />
          <stop offset="0.62" stopColor={c('glassMid', '#eef3fe')} />
          <stop offset="1" stopColor={c('glassEdge', '#b9c8f2')} />
        </radialGradient>
        <linearGradient id={g('egg')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={c('top', '#f6fce6')} />
          <stop offset="1" stopColor={c('bottom', '#d2ecb0')} />
        </linearGradient>
        <radialGradient id={g('aura')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor={c('aura', '#ffd84a')} stopOpacity="0.7" />
          <stop offset="1" stopColor={c('aura', '#ffd84a')} stopOpacity="0" />
        </radialGradient>
      </defs>

      {stage <= 0 && (
        <g {...rim}>
          <path d="M50 20 C52 14 58 12 62 13 C60 18 55 21 50 22" fill={c('leaf', '#b4e07c')} stroke={c('ink', '#2f5e2a')} strokeWidth={2.5} strokeLinejoin="round" />
          <path d="M50 26 C64 26 72 44 72 60 C72 76 62 86 50 86 C38 86 28 76 28 60 C28 44 36 26 50 26 Z" fill={`url(#${g('egg')})`} stroke={c('ink', '#2f5e2a')} strokeWidth={3.2} />
          {[
            [40, 44, 3],
            [60, 48, 2.6],
            [36, 70, 2.4],
            [64, 72, 3],
            [52, 36, 2],
          ].map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={c('spots', '#9ccf72')} opacity={0.7} />
          ))}
          <ellipse cx={40} cy={42} rx={5.5} ry={3} transform="rotate(-30 40 42)" fill="#fff" opacity={0.85} />
          <path d="M40 61 Q43 64 46 61 M54 61 Q57 64 60 61" stroke="#1e2b1c" strokeWidth={2.2} strokeLinecap="round" fill="none" />
          <ellipse cx={35} cy={67} rx={3.6} ry={2.1} fill={c('blush', '#f4a0a0')} />
          <ellipse cx={65} cy={67} rx={3.6} ry={2.1} fill={c('blush', '#f4a0a0')} />
          <path d="M48 68 Q50 70 52 68" stroke="#1e2b1c" strokeWidth={1.8} strokeLinecap="round" fill="none" />
        </g>
      )}

      {stage === 1 && (
        <g {...rim}>
          {/* ref 1: two long almond leaves in a wide V, a lime jelly ball, one sparkle per eye */}
          <Leaf x={48} y={37} angle={-141} len={33} w={7} fill={c('leaf', '#a0cc68')} ink={c('ink', '#28552c')} sw={2.8} shade={c('leafShade', '#77a656')} />
          <Leaf x={52} y={37} angle={-39} len={33} w={7} fill={c('leaf', '#a0cc68')} ink={c('ink', '#28552c')} sw={2.8} shade={c('leafShade', '#77a656')} />
          <ellipse cx={50} cy={64} rx={31} ry={28.4} fill={`url(#${g('jelly')})`} stroke={c('ink', '#28552c')} strokeWidth={3.4} />
          <path d="M22 74 A30 26 0 0 0 78 74 A34 18 0 0 1 22 74 Z" fill={c('band', '#a6cd7a')} opacity={0.6} />
          <ellipse cx={37} cy={48} rx={8.4} ry={4.2} transform="rotate(-32 37 48)" fill="#fff" opacity={0.9} />
          <SproutFace cx={50} cy={64} s={31} sleeping={sleeping} blush={c('blush', '#ffb2a8')} />
        </g>
      )}

      {stage === 2 && (
        <g {...rim}>
          {/* owner's Budling: lime chibi, two dark leaves, one cream flower on a pale stalk, the Sprout's face */}
          <Leaf x={41} y={38.5} angle={-142} len={30} w={6.5} fill={c('leaf', '#47a43c')} ink={c('ink', '#1f4a2e')} sw={2.4} shade={c('leafShade', '#2d8a2d')} vein={c('vein', '#1d6a25')} />
          <Leaf x={59} y={38.5} angle={-38} len={30} w={6.5} fill={c('leaf', '#47a43c')} ink={c('ink', '#1f4a2e')} sw={2.4} shade={c('leafShade', '#2d8a2d')} vein={c('vein', '#1d6a25')} />
          <path d="M50 39 L50 23" stroke={c('ink', '#1f4a2e')} strokeWidth={4.2} strokeLinecap="round" />
          <path d="M50 39 L50 23" stroke={c('stalk', '#dcf3c6')} strokeWidth={2} strokeLinecap="round" />
          <Bloom cx={50} cy={19.5} r={12} petal={c('petal', '#fbf6d4')} ink={c('ink', '#1f4a2e')} center={c('center', '#f4d977')} sw={1.3} />
          <Arms cx={50} cy={58} s={25} fill={c('arm', '#addf64')} ink={c('ink', '#1f4a2e')} sw={2.4} />
          <path d={chibiPath(50, 58, 25, 0.8)} fill={c('body', '#b2e268')} stroke={c('ink', '#1f4a2e')} strokeWidth={2.6} strokeLinejoin="round" />
          <ellipse cx={35} cy={47.5} rx={3.8} ry={2.2} transform="rotate(-35 35 47.5)" fill="#fff" opacity={0.75} />
          <SproutFace cx={50} cy={58} s={25} sleeping={sleeping} blush={c('blush', '#ffb2a8')} />
        </g>
      )}

      {stage === 3 && (
        <g>
          {/* ref 2: golden chibi, long leaf ears, daisy + pink / lilac / sky blooms, brown face */}
          <circle cx={50} cy={50} r={48} fill={`url(#${g('aura')})`} />
          <g {...rim}>
            <Leaf x={38} y={45} angle={-137.4} len={44} w={7.9} fill={c('leaf', '#fbc624')} ink={c('ink', '#cf8f09')} sw={2.4} vein={c('vein', '#cf8f09')} veinBow={0.5} />
            <Leaf x={62} y={45} angle={-42.6} len={44} w={7.9} fill={c('leaf', '#fbc624')} ink={c('ink', '#cf8f09')} sw={2.4} vein={c('vein', '#cf8f09')} veinBow={-0.5} />
            {[
              [36, 19],
              [63, 20],
              [50, 15],
            ].map(([x, y]) => (
              <path key={`s${x}`} d={`M50 40 L${x} ${y}`} stroke={c('stalk', '#d69a14')} strokeWidth={1.4} />
            ))}
            <Bloom cx={36} cy={19} r={9.5} petal={c('pink', '#f38d9a')} ink={c('pinkInk', '#c65a6e')} center={c('center', '#f4dc7a')} sw={1.2} rot={12} />
            <Bloom cx={63.5} cy={20} r={10.1} petal={c('sky', '#82d9f4')} ink={c('skyInk', '#2a9fd0')} center={c('center', '#f4dc7a')} sw={1.2} rot={-10} />
            <Bloom cx={50} cy={14} r={9.9} petal={c('lilac', '#a47bca')} ink={c('lilacInk', '#5d3a9a')} center={c('center', '#f4dc7a')} sw={1.2} />
            <Arms cx={50} cy={61} s={22} fill={c('arm', '#fdcb2a')} ink={c('ink', '#cf8f09')} sw={2.4} />
            <path d={chibiPath(50, 61, 22, 0.84)} fill={c('body', '#fdcc2c')} stroke={c('ink', '#cf8f09')} strokeWidth={2.6} strokeLinejoin="round" />
            <Bloom cx={50} cy={33.5} r={10.8} petal={c('daisy', '#fff6dc')} ink={c('daisyInk', '#c98c21')} center={c('daisyCenter', '#ffd63c')} sw={1.3} />
            {[-1, 1].map((sd) =>
              sleeping ? (
                <path key={sd} d={`M${50 + sd * 7.6 - 3.2} 59.6 Q${50 + sd * 7.6} 62.8 ${50 + sd * 7.6 + 3.2} 59.6`} stroke="#76490e" strokeWidth={1.7} strokeLinecap="round" fill="none" />
              ) : (
                <ellipse key={sd} cx={50 + sd * 7.6} cy={59.6} rx={3.1} ry={3.85} fill="#76490e" />
              ),
            )}
            <path d="M46.3 62.9 Q50 66.4 53.7 62.9" stroke="#76490e" strokeWidth={1.6} strokeLinecap="round" fill="none" />
          </g>
          <Star4 x={88} y={46} s={4.2} fill={c('star', '#ffe27a')} />
          <Star4 x={12} y={56} s={3.4} fill={c('star', '#ffe27a')} />
          <Star4 x={84} y={74} s={2.6} fill={c('star', '#ffe27a')} />
        </g>
      )}

      {stage === 4 && (
        <g {...rim}>
          {/* ref 3: midnight starry chibi, double ink, crystal crown, green leaves; the Sprout's face in white.
              The side crystals are wide and tall enough (tips at y ≈ 14) to show beside the leaves, as on the sheet. */}
          <g transform="translate(40 44) rotate(-35)">
            <Crystal h={36.5} r={8.5} main={c('crystalL', '#d152d3')} light={c('crystalLLight', '#f6a6ee')} dark={c('crystalLDark', '#9b3aa0')} inner={c('crystalLInk', '#5a2378')} gold={c('gold', '#c69713')} />
          </g>
          <g transform="translate(60 44) rotate(35)">
            <Crystal h={36.5} r={8.5} main={c('crystalR', '#37d4e0')} light={c('crystalRLight', '#b4f4f3')} dark={c('crystalRDark', '#1e9bc0')} inner={c('crystalRInk', '#1a5a8a')} gold={c('gold', '#c69713')} />
          </g>
          <g transform="translate(50 42)">
            <Crystal h={37} r={9} main={c('crystalC', '#3986de')} light={c('crystalCLight', '#8ccaf8')} dark={c('crystalCDark', '#1e4fb0')} inner={c('crystalCInk', '#163a7c')} gold={c('gold', '#c69713')} />
          </g>
          <Leaf x={40} y={41} angle={-153} len={32} w={6} fill={c('leaf', '#52a442')} ink={c('ink', '#134939')} sw={2.2} vein={c('vein', '#16493a')} veinBow={0.6} outer={[c('gold', '#c69713'), 5.4]} />
          <Leaf x={60} y={41} angle={-27} len={32} w={6} fill={c('leaf', '#52a442')} ink={c('ink', '#134939')} sw={2.2} vein={c('vein', '#16493a')} veinBow={-0.6} outer={[c('gold', '#c69713'), 5.4]} />
          <Arms cx={50} cy={59} s={24} fill={c('arm', '#1f72a6')} ink={c('gold', '#c69713')} sw={5} />
          <Arms cx={50} cy={59} s={24} fill={c('arm', '#1f72a6')} ink={c('ink', '#134939')} sw={2} />
          <path d={chibiPath(50, 59, 24, 0.85)} fill={c('gold', '#c69713')} stroke={c('gold', '#c69713')} strokeWidth={5.6} strokeLinejoin="round" />
          <path d={chibiPath(50, 59, 24, 0.85)} fill={`url(#${g('night')})`} stroke={c('ink', '#134939')} strokeWidth={2.2} strokeLinejoin="round" />
          <ellipse cx={36} cy={49} rx={5} ry={3.4} transform="rotate(-25 36 49)" fill="#e8f2ff" opacity={0.95} />
          {/* stars kept clear of the face */}
          {[
            [44, 45, 2.2],
            [63, 50, 2.6],
            [58, 73, 2],
            [41, 72, 2.4],
            [66, 70, 1.6],
            [50, 80, 2],
            [58, 67, 1.4],
            [58, 84, 1.4],
          ].map(([x, y, s]) => (
            <Star4 key={`${x}-${y}`} x={x} y={y} s={s} fill={c('star', '#dff4ff')} />
          ))}
          <SproutFace cx={50} cy={59} s={24} ink="#ffffff" sparkle={false} blush={c('blush', '#ff9fcf')} sleeping={sleeping} />
        </g>
      )}

      {stage >= 5 && (
        <g {...rim}>
          {/* ref 4 silhouette in clear crystal glass (owner request): three gems, pale diamond, icy leaves, the Sprout's face under a rainbow arch */}
          <path d="M50 3.5 L66.6 21.1 L50 38.8 L33.4 21.1 Z" fill={c('diamond', '#fffbe8')} stroke={c('diamondInk', '#eadfa8')} strokeWidth={1.3} strokeLinejoin="round" opacity={0.95} />
          <Star4 x={50} y={12} s={2.6} fill="#fff" />
          <Leaf x={37} y={41} angle={-139} len={29} w={7.8} fill={`url(#${g('teal')})`} ink={c('leafInk', '#3f7f8a')} sw={2.2} />
          <Leaf x={63} y={41} angle={-41} len={29} w={7.8} fill={`url(#${g('teal')})`} ink={c('leafInk', '#3f7f8a')} sw={2.2} />
          <Star4 x={22} y={31} s={1.8} />
          <Star4 x={78} y={31} s={1.8} />
          <Arms cx={50} cy={60} s={23} fill={c('arm', '#e8eefc')} ink={c('ink', '#4f5f9e')} sw={2.4} />
          <path d={chibiPath(50, 60, 23, 0.82)} fill={`url(#${g('glass')})`} stroke={c('ink', '#4f5f9e')} strokeWidth={2.6} strokeLinejoin="round" />
          {/* window streaks on the glass */}
          <path d="M37 66 L47 47 M42 70 L49 57" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.85} />
          <path d="M34 58 Q50 37 66 58" stroke={`url(#${g('rainbow')})`} strokeWidth={4.2} fill="none" opacity={0.55} strokeLinecap="round" />
          <g transform="translate(35.5 35) rotate(-12)">
            <Gem h={22} r={6.2} top={c('gemLTop', '#ffe39a')} bottom={c('gemLBottom', '#f2a63c')} ink={c('ink', '#4f5f9e')} id={g('gemA')} />
          </g>
          <g transform="translate(64.5 34.4) rotate(12)">
            <Gem h={22} r={6.2} top={c('gemRTop', '#d6e8f8')} bottom={c('gemRBottom', '#8f9fe0')} ink={c('ink', '#4f5f9e')} id={g('gemC')} />
          </g>
          <g transform="translate(50 28.7)">
            <Gem h={27.4} r={8.7} top={c('gemCTop', '#fbd0c8')} bottom={c('gemCBottom', '#c290d2')} ink={c('ink', '#4f5f9e')} id={g('gemB')} />
          </g>
          <ellipse cx={35.5} cy={50} rx={5.2} ry={3.2} transform="rotate(-30 35.5 50)" fill="#fff" opacity={0.85} />
          <Star4 x={68} y={48} s={2.4} />
          <Star4 x={40} y={74} s={1.8} />
          <Star4 x={62} y={76} s={1.6} />
          <SproutFace cx={50} cy={60} s={23} sleeping={sleeping} />
        </g>
      )}
    </svg>
  );
}
