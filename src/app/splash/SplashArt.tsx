/**
 * The splash's art (splash v3, v4's camera): a layered time-of-day sky, the companion on a little floating island, the
 * lockup and an honest dewdrop. Everything is inline SVG and CSS gradients (no image files), animated by CSS keyframes
 * on transform and opacity only (the "Splash" block in index.css), so it stays smooth while the main thread is busy
 * loading the world. Per-sky colours come from `data-sky` on the splash root (CSS) and from looks.ts.
 * v4: the layers sit on depth planes (`tcs-pz`: far, mid, near, and the stage) that a slow camera push scales at
 * their own rates, so near clouds move fastest; the sun or moon rises with a bloom; a light streak crosses the title.
 */
import { useId, type CSSProperties } from 'react';
import { StagePortrait } from '@/features/home/StagePortrait';
import { CLOUD, INK, ORB, type SplashSky } from './looks';

type Vars = CSSProperties & Record<`--${string}`, string | number>;

/** Small deterministic generator, so stars and motes sit in the same places on every launch. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pct = (n: number) => `${n.toFixed(1)}%`;
const sec = (n: number) => `${n.toFixed(2)}s`;

/** Twinkling stars: many at night, a few fading ones at dusk and dawn; all above the lockup, never behind the text. */
function Stars({ sky }: { sky: SplashSky }) {
  const count = { night: 34, dusk: 12, dawn: 6, day: 0 }[sky];
  if (!count) return null;
  const r = seeded(7);
  const top = sky === 'night' ? 44 : 30;
  return (
    <div className="tcs-l0 tcs-stars">
      {Array.from({ length: count }, (_, i) => {
        const big = sky === 'night' && i % 7 === 3;
        const s = big ? 9 + r() * 5 : 1.4 + r() * 1.9;
        const style: Vars = { left: pct(2 + r() * 96), top: pct(2 + r() * top), width: s, height: s, animationDuration: sec(2.4 + r() * 2.2), animationDelay: sec(-r() * 4) };
        return <i key={i} className={big ? 'tcs-star tcs-spark' : 'tcs-star'} style={style} />;
      })}
    </div>
  );
}

/** A soft sun with light rays fanning across the companion; a low sun at dawn and dusk; a crescent moon at night. */
function Orb({ sky }: { sky: SplashSky }) {
  const [x, y] = ORB[sky];
  const at: CSSProperties = { left: `${x}%`, top: `${y}%` };
  // v4: the light rises gently through the splash, its bloom swelling behind it
  const bloom = <i className="tcs-bloom" style={at} />;
  if (sky === 'night') {
    return (
      <div className="tcs-l0 tcs-rise">
        {bloom}
        <svg className="tcs-orb tcs-moon" style={at} viewBox="0 0 100 100" aria-hidden>
          <circle cx="50" cy="50" r="40" fill="#c9d3ff" opacity=".14" />
          <path d="M47.3 10.1A40 40 0 1 0 85.3 68.9A35 35 0 0 1 47.3 10.1Z" fill="#fff4cf" />
          <circle cx="26" cy="58" r="5" fill="#ecdcab" />
          <circle cx="40" cy="80" r="3.4" fill="#ecdcab" />
        </svg>
      </div>
    );
  }
  // Beam angle 0 = straight down; positive turns toward the left.
  const fan = { day: 44, dawn: 205, dusk: 155 }[sky];
  return (
    <div className="tcs-l0 tcs-rise">
      <div className="tcs-l0 tcs-rays">
        {[-26, -14, -5, 4, 13, 25].map((d, i) => {
          const style: Vars = { ...at, '--a': `${fan + d}deg`, width: `${[10, 16, 9, 20, 12, 8][i]}vmin`, animationDelay: `${-i * 1.3}s`, animationDuration: `${6 + (i % 3) * 1.6}s` };
          return <i key={d} className="tcs-beam" style={style} />;
        })}
      </div>
      {bloom}
      <i className={sky === 'day' ? 'tcs-orb tcs-sun' : 'tcs-orb tcs-sun tcs-low'} style={at} />
    </div>
  );
}

const PUFFS: [number, number, number][][] = [
  [[122, 46, 36], [84, 52, 30], [54, 68, 22], [158, 62, 26], [182, 76, 15], [26, 80, 14], [100, 74, 24], [142, 76, 20], [66, 80, 18]],
  [[98, 50, 28], [66, 62, 20], [134, 58, 23], [160, 72, 14], [42, 74, 13], [100, 72, 20]],
];

/**
 * A cumulus drawn as one volume: a silhouette of puffs shaded top to bottom (lit, body, shade) with a rim of light
 * on the side facing the sun or moon (the same silhouette in the light's colour, nudged toward it), softly feathered.
 */
function Cloud({ sky, shape, style, side, drift }: { sky: SplashSky; shape: 0 | 1; style: Vars; side: 'left' | 'right'; drift: 'a' | 'b' }) {
  const id = useId().replace(/:/g, '');
  const c = CLOUD[sky];
  const puffs = (fill: string) => (
    <>
      <rect x="22" y="70" width="160" height="22" rx="11" fill={fill} />
      {PUFFS[shape]!.map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill={fill} />
      ))}
    </>
  );
  return (
    <div className={`tcs-cloud tcs-${side}`} style={style}>
      <svg className={`tcs-drift-${drift}`} viewBox="0 0 200 100" aria-hidden opacity={c.alpha}>
        <linearGradient id={`p${id}`} gradientUnits="userSpaceOnUse" x1="0" y1="14" x2="0" y2="94">
          <stop stopColor={c.top} />
          <stop offset=".55" stopColor={c.body} />
          <stop offset="1" stopColor={c.shade} />
        </linearGradient>
        <filter id={`f${id}`}>
          <feGaussianBlur stdDeviation=".8" />
        </filter>
        <g filter={`url(#f${id})`}>
          <g transform={`translate(${c.rim.join(' ')})`}>{puffs(c.lit)}</g>
          {puffs(`url(#p${id})`)}
        </g>
      </svg>
    </div>
  );
}

/** Near clouds: soft, out of focus, framing the edges. */
function Fog({ side, low, style }: { side: 'left' | 'right'; low?: boolean; style: CSSProperties }) {
  return (
    <i className={`tcs-fog tcs-${side}${low ? ' tcs-fog-lo' : ''}`} style={style}>
      <i />
    </i>
  );
}

/**
 * Mid clouds (shaded, drifting) and near clouds, each on its own depth plane. At the hand-off the camera flies through
 * them: they swell and part past the lens (near ones fastest), away from the middle (`--fy`: up or down).
 */
function Clouds({ sky }: { sky: SplashSky }) {
  // The low cloud sits on the side away from a low sun.
  const low = sky === 'dawn' ? ({ right: '-8%' } as const) : ({ left: '-8%' } as const);
  return (
    <>
      <div className="tcs-l0 tcs-pz tcs-z2">
        <div className="tcs-l0 tcs-mid">
          <Cloud sky={sky} shape={0} side="left" drift="a" style={{ left: '-4%', top: '11%', '--s': 1, '--fy': '-9vh' }} />
          <Cloud sky={sky} shape={1} side="right" drift="b" style={{ right: '-2%', top: '25%', '--s': 0.66, '--fy': '-6vh' }} />
          <Cloud sky={sky} shape={0} side="right" drift="a" style={{ right: '-12%', top: '47%', '--s': 0.84, '--fy': '3vh' }} />
          <Cloud sky={sky} shape={1} side={sky === 'dawn' ? 'right' : 'left'} drift="b" style={{ ...low, top: '75%', '--s': 0.78, '--fy': '10vh' }} />
        </div>
        <Motes sky={sky} />
      </div>
      <div className="tcs-l0 tcs-pz tcs-z3">
        <div className="tcs-l0 tcs-near">
          <Fog side="left" style={{ left: '-30vmin', top: '30%', '--fy': '-8vh' } as Vars} />
          <Fog side="right" style={{ right: '-34vmin', top: '54%', '--fy': '4vh' } as Vars} />
          <Fog side="left" low style={{ left: '-22vmin', bottom: '-12vmin', '--fy': '14vh' } as Vars} />
          <Fog side="right" low style={{ right: '-24vmin', bottom: '-14vmin', '--fy': '14vh' } as Vars} />
        </div>
      </div>
    </>
  );
}

/**
 * Pollen and motes drifting up in the light (light dots only ever lift the contrast of the dark text); at night,
 * fireflies along the side margins, so none drifts behind the light text.
 */
function Motes({ sky }: { sky: SplashSky }) {
  const night = sky === 'night';
  const r = seeded(night ? 11 : 5);
  return (
    <div className="tcs-l0 tcs-motes">
      {Array.from({ length: night ? 9 : 14 }, (_, i) => {
        const s = night ? 9 + r() * 6 : 2.6 + r() * 3.4;
        const x = r() * 88;
        const style: Vars = {
          left: pct(night ? (i % 2 ? 82 : 4) + x * 0.16 : 6 + x),
          top: pct(night ? 46 + r() * 44 : 18 + r() * 74),
          width: s,
          height: s,
          '--dx': `${((r() - 0.5) * 12).toFixed(1)}vmin`,
          '--dy': `${(night ? (r() - 0.5) * 10 : -10 - r() * 10).toFixed(1)}vmin`,
          animationDuration: `${sec(night ? 5 + r() * 4 : 8 + r() * 6)},${sec(2.4 + r() * 1.8)}`,
          animationDelay: `${sec(-r() * 8)},${sec(-r() * 3)}`,
        };
        return <i key={i} className={night ? 'tcs-fly' : 'tcs-mote'} style={style} />;
      })}
    </div>
  );
}

/** The sky behind everything but the lockup: the far plane (stars, sun or moon), then the clouds' planes. */
export function SkyLayers({ sky }: { sky: SplashSky }) {
  return (
    <div className="tcs-l0 tcs-sky" aria-hidden>
      <div className="tcs-l0 tcs-pz tcs-z1">
        <Stars sky={sky} />
        <Orb sky={sky} />
      </div>
      <Clouds sky={sky} />
    </div>
  );
}

/**
 * A little floating island under the companion: grass on top with a scalloped lip, carved rock below, a root and a
 * vine. Its colours follow the sky (the per-sky variables in index.css).
 */
function Islet() {
  const id = useId().replace(/:/g, '');
  const ink = { stroke: 'var(--ik)', strokeWidth: 2.4, strokeLinejoin: 'round' } as const;
  const v = (name: string) => ({ stopColor: `var(--${name})` });
  return (
    <svg className="tcs-islet" viewBox="0 0 200 136" aria-hidden>
      <linearGradient id={`r${id}`} x2="0" y2="1">
        <stop style={v('k1')} />
        <stop offset="1" style={v('k2')} />
      </linearGradient>
      <linearGradient id={`g${id}`} x2="0" y2="1">
        <stop style={v('g1')} />
        <stop offset="1" style={v('g2')} />
      </linearGradient>
      <path d="M97 116q-6 8-2 16M108 112q4 6 2 12" fill="none" style={{ stroke: 'var(--k2)' }} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M150 70q8 16 2 30" fill="none" style={{ stroke: 'var(--g3)' }} strokeWidth="2" strokeLinecap="round" />
      <path d="M14 36c0 14 12 20 20 28 6 8 18 10 26 20 8 8 20 12 28 26 4 8 8 14 14 12s8-12 16-22c8-8 20-12 26-22 6-8 20-14 26-24 8-6 16-10 16-18Z" fill={`url(#r${id})`} {...ink} />
      <path d="M28 52c12 8 24 12 32 22H50C40 68 32 62 28 52Zm46 38c8 6 16 14 20 24l-8-8c-6-6-10-10-12-16Z" fill="#fff" opacity=".16" />
      <path d="M122 96c10-8 22-14 28-24l10-10c-4 12-16 22-28 32Zm-18 14c4-6 8-10 12-14l-8 20Z" opacity=".14" />
      <path d="M24 52q76 36 152 0M50 76q50 24 100 0" fill="none" stroke="#000" strokeOpacity=".12" strokeWidth="1.6" />
      <path
        d="M8 32a92 22 0 0 0 184 0l-1 5q-7 8-15 6-8 10-20 6-10 10-22 4-12 8-24 3-10 7-20 0-12 5-24-3-12 6-22-4-12 4-20-6-8 2-15-6Z"
        style={{ fill: 'var(--g3)' }}
        {...ink}
      />
      <ellipse cx="100" cy="32" rx="92" ry="22" fill={`url(#g${id})`} {...ink} />
      <ellipse cx="88" cy="25" rx="62" ry="11" fill="#fff" opacity=".2" />
      <ellipse cx="100" cy="36" rx="31" ry="6.5" style={{ fill: 'var(--sh)' }} />
      <path d="M30 34l3-6 2 6 3-5 2 5m122 6 3-6 2 6 3-5 2 5m-48 6 2-5 2 5 2-4 1 4" fill="none" style={{ stroke: 'var(--g3)' }} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="46" cy="40" r="3.6" fill="#fff" stroke="#f2b33d" strokeWidth="2" />
      <circle cx="150" cy="30" r="3.4" fill="#ff9fb6" stroke="#f2b33d" strokeWidth="1.8" />
      <circle cx="64" cy="22" r="2.8" fill="#ffe58a" />
    </svg>
  );
}

export type HeroMode = 'wake' | 'awake' | 'asleep';

/**
 * The person's own companion in its current form (the Sprout for someone new), standing on its islet.
 * `wake`: eyes closed, then a little stretch as it wakes (first run). `awake`: bobbing and blinking. `asleep`: dozing
 * with drifting z's (it's bedtime in the world too).
 */
export function Hero({ stage, mode }: { stage: number; mode: HeroMode }) {
  return (
    <div className="tcs-hero" data-stage={stage} data-mode={mode} aria-hidden>
      <div className="tcs-enter">
        <div className="tcs-float">
          <i className="tcs-halo" />
          {/* Each animated layer drives one property (so the compositor runs them all): the body breathes, the pose
              stretches as it wakes, the dozy eyes fade open once and the lids blink. */}
          <div className={`tcs-body tcs-${mode}`}>
            <span className="tcs-pose">
              <StagePortrait stage={stage} size={200} sleeping={mode === 'asleep'} />
              {mode === 'asleep' ? (
                <span className="tcs-zz">
                  <b>z</b>
                  <b>z</b>
                </span>
              ) : (
                <span className="tcs-lids">
                  <StagePortrait stage={stage} size={200} sleeping />
                </span>
              )}
              {mode === 'wake' && (
                <span className="tcs-dozy">
                  <StagePortrait stage={stage} size={200} sleeping />
                </span>
              )}
            </span>
          </div>
          <Islet />
        </div>
      </div>
    </div>
  );
}

/**
 * "Mallow Days" (renamed from Tiny Coach, D-198): letters that land one after another, a light streak and a gloss
 * sweeping through them, and the tagline. The brand's leaf grows from the top of the second "l" (it dotted Tiny's "ı").
 */
/** Which letter of "MallowDays" carries the leaf (the second "l"). */
const LEAF_AT = 3;

export function Lockup({ sky }: { sky: SplashSky }) {
  const ink = INK[sky];
  const word = (letters: string, from: number, color: string) =>
    [...letters].map((ch, i) => (
      <span key={i} className="tcs-ch" data-ch={ch} style={{ '--i': from + i, color } as Vars}>
        {ch}
        {from + i === LEAF_AT && (
          // the leaf on the second "l", as in the brand wordmark
          <svg viewBox="0 0 24 24" className="tcs-dot tcs-dot-l">
            <path d="M4 20C4 11 10 4 21 4c0 11-7 17-17 16Z" fill="#8cc65a" stroke="#2f5e2a" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M6 18c4-5 8-8 12-11" stroke="#2f5e2a" strokeWidth="1.8" strokeLinecap="round" fill="none" />
          </svg>
        )}
      </span>
    ));
  return (
    <div className="tcs-lockup font-display">
      <span className="tcs-word" role="img" aria-label="Mallow Days">
        <span aria-hidden>{word('Mallow', 0, ink.tiny)}</span>
        <span aria-hidden className="tcs-coach">
          {word('Days', 6, ink.coach)}
        </span>
        {/* v4's title beat: once the letters have landed, a slow anamorphic streak of light crosses them once */}
        <i className="tcs-streak" aria-hidden />
      </span>
      <p className="tcs-tag" style={{ color: ink.tagline, textShadow: `0 0 10px ${ink.halo},0 0 3px ${ink.halo}` }}>
        Small steps. Big growth.
      </p>
    </div>
  );
}

/**
 * The dewdrop fills with real progress (lift.ts `loadLevel`): the app's code, the screen, then the world. Level 0 is
 * the empty drop the boot sky painted (same outline and glass, from its CSS variables), so the first fill shows.
 */
export function Dewdrop({ level, waiting, sky }: { level: 0 | 1 | 2 | 3; waiting: boolean; sky: SplashSky }) {
  const ink = INK[sky];
  return (
    <>
      <div className={level === 3 ? 'tcs-drop is-full' : 'tcs-drop'} aria-hidden>
        <span className="tcs-tank">
          <span className={`tcs-level tcs-lv${level}`}>
            {level > 0 && <i key={level} className="tcs-water" />}
          </span>
        </span>
        <svg viewBox="0 0 26 34">
          <path d="M13 1C19.3 9.05 24.38 15.53 24.38 21.65A11.38 11.38 0 0 1 1.63 21.65C1.63 15.53 6.7 9.05 13 1Z" />
          <ellipse cx="8.8" cy="19.7" rx="2.6" ry="4" transform="rotate(-18 8.8 19.7)" />
        </svg>
      </div>
      {waiting && (
        <span className="tcs-hint font-display" aria-hidden style={{ color: ink.tagline, textShadow: `0 0 8px ${ink.halo}` }}>
          Growing your garden…
        </span>
      )}
    </>
  );
}
