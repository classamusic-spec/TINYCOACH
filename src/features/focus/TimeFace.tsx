/**
 * Time you can see (b9 time): the sun face, drawn in the sticker kit's look (design-system/stickers/core.tsx: #244b3a
 * ink, two-tone fills, a white gloss), and the "Show time as" choice. The rules are faceRules.ts.
 *
 * - `SunFace`: the island under its sky arc, the sun on the arc, the band of time left ahead of it, the trail of dots
 *   behind it, the halfway mark, the minutes (when shown) on the sky, "Paused", and the end (the sun resting on the
 *   right horizon under a gold sky, a check). A day sky, or dusk in dark mode; clear outlines in high contrast. No
 *   particles and no animation of its own: it is redrawn as the time passes (in plain steps with `stepped`).
 * - `MiniSunFace`: the same arc and sun, small, for "Do it together"'s sheet.
 * - `TimeShow`: a timer's face, following the choice: the picture (with or without the minutes), or the minutes only.
 *   It carries the timer's role and its label: screen readers always get the minutes.
 * - `ShowTimeChoice`: "Show time as" (Picture and minutes, Picture only, Minutes only): a radio group, saved at once.
 *
 * Lazy: the quick timer's sheet, the Focus screen, the together sheet and Settings load it with themselves.
 */
import { useRef, type CSSProperties, type ReactNode } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { useIsDark } from '@/design-system/useIsDark';
import { haptic } from '@/design-system/haptics';
import { Blob, CREAM, Detail, Gloss, INK, Tube, circle, ellipse, puffs, rrect, star, useSvgId } from '@/design-system/stickers/core';
import { sound } from '@/sound/soundEngine';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { showTimeAsOf, useFocus, type ShowTimeAs } from '@/stores/focusStore';
import {
  FACE,
  MINI,
  SHOW_TIME_OPTIONS,
  bandPath,
  drawnShare,
  facePalette,
  facePhase,
  halfwayMark,
  shareLeft,
  skyAt,
  sunAt,
  trailPath,
  warmthAt,
  type FacePalette,
} from './faceRules';

/** How the timers show the time left (the person's choice; `both` until chosen). */
export const useShowTimeAs = (): ShowTimeAs => useFocus(showTimeAsOf);

/** Reduced motion (Settings, or the OS on "Auto") or Calm mode's low stimulation: the sun moves in plain steps. */
export const useStepped = (): boolean =>
  useSettings((s) => prefersReducedMotion(s.motion) || ((s as { calm?: { lowStim?: boolean } }).calm?.lowStim ?? false));

const f = (v: number) => Number(v.toFixed(2));

/** A puffy cloud centred at (x, y), `s` scaling a ~35-unit-wide shape (the postcard scenes' cloud). */
function cloud(x: number, y: number, s: number): string {
  return puffs(
    (
      [
        [-12, 2.5, 5.2],
        [-7, -3, 6.5],
        [1, -6, 7.5],
        [9, -2.5, 6.2],
        [13, 2.8, 4.6],
        [6, 5.2, 5.2],
        [-3, 5.6, 5.6],
      ] as const
    ).map(([u, v, r]) => [x + u * s, y + v * s, r * s] as const),
  );
}

/** A round canopy: a ring of puffs. */
function canopy(x: number, y: number, r: number, k = 7): string {
  return puffs(
    Array.from({ length: k }, (_, i) => {
      const a = ((-90 + (i * 360) / k) * Math.PI) / 180;
      return [x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.5, r * 0.56] as const;
    }),
  );
}

/* ------------------------------------------------------------------ the full face */

const { cx: CX, cy: CY, r: R } = FACE;
/** The sky: a half disc whose edge is the sun's path. */
const DOME = `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R} ${CY} Z`;
const CLOUD_L = cloud(25, 118.5, 1);
const CLOUD_R = cloud(215, 118.5, 1);
const HORIZON = `M ${CX - R} ${CY} H ${CX + R}`;
/** The island (the app's own floating island, simply drawn): its rock, its grassy top. */
const ROCK = 'M73 121 C75 132 93 143 120 147 C147 143 165 132 167 121 Z';
const TOP = ellipse(120, 121, 47.5, 8.4);

function Island({ p }: { p: FacePalette }) {
  return (
    <g>
      <Blob d={ROCK} fill={p.rock} shade={p.rockShade} off={[-2.2, -1.2]} sw={p.ink}>
        <g fill="none" stroke={p.rockShade} strokeWidth={1.3} strokeLinecap="round" opacity={0.8}>
          <path d="M88 130 Q100 132.5 112 131.5" />
          <path d="M112 139 Q121 140.5 129 138" />
          <path d="M128 129.5 Q140 131 152 128.5" />
        </g>
      </Blob>
      <Blob d={TOP} fill={p.grass} shade={p.grassShade} off={[-1.6, -1.8]} sw={p.ink}>
        <path d="M84 118.6 Q96 115.6 110 116" fill="none" stroke={p.grassLight} strokeWidth={1.6} strokeLinecap="round" />
        <ellipse cx={118} cy={123} rx={7.5} ry={2.3} fill={p.pond} />
      </Blob>
      {/* a round tree on the left */}
      <Tube d="M95 119.5 V112.5" w={3.6} fill={p.trunk} edge={1.2} />
      <Blob d={canopy(95, 108.6, 10.8)} fill={p.tree} shade={p.treeShade} off={[-1.2, -1.5]} sw={p.ink * 0.8}>
        <ellipse cx={91} cy={105.6} rx={2.4} ry={1.3} transform="rotate(-35 91 105.6)" fill="#fff" opacity={0.55} />
      </Blob>
      {/* the cottage on the right: a chimney, a roof, a round door and a window */}
      <Blob d={rrect(148.6, 99.5, 3.6, 6.5, 0.8)} fill={p.rockShade} sw={p.ink * 0.7} />
      <Blob d={rrect(135.5, 106.5, 17, 12.5, 1.6)} fill={p.wall} shade={p.wallShade} off={[-1.4, 0]} sw={p.ink * 0.8}>
        <path d="M141.4 119.2 V114.4 Q143.6 111.9 145.8 114.4 V119.2 Z" fill={p.door} />
        <circle cx={149.3} cy={111.2} r={1.7} fill={p.window} stroke={INK} strokeWidth={0.8} />
      </Blob>
      <Blob d="M132.6 108.2 L144 99.6 L155.4 108.2 Z" fill={p.roof} shade={p.roofShade} off={[-1, 0.8]} sw={p.ink * 0.8} />
    </g>
  );
}

/** Glad open eyes with a glint, a small smile and blush; (x, y) is the middle of the eye line. */
function GladFace({ x, y }: { x: number; y: number }) {
  return (
    <Detail>
      <ellipse cx={x - 5.2} cy={y + 3} rx={1.7} ry={1} fill="#ff9e8a" opacity={0.85} />
      <ellipse cx={x + 5.2} cy={y + 3} rx={1.7} ry={1} fill="#ff9e8a" opacity={0.85} />
      <circle cx={x - 3} cy={y} r={1.35} fill={INK} />
      <circle cx={x + 3} cy={y} r={1.35} fill={INK} />
      <circle cx={x - 3.4} cy={y - 0.45} r={0.45} fill="#fff" />
      <circle cx={x + 2.6} cy={y - 0.45} r={0.45} fill="#fff" />
      <path d={`M${f(x - 2)} ${f(y + 2.4)} Q${x} ${f(y + 4.4)} ${f(x + 2)} ${f(y + 2.4)}`} fill="none" stroke={INK} strokeWidth={1.2} strokeLinecap="round" />
    </Detail>
  );
}

/** Resting: closed eyes (two small arcs), a small smile and blush. */
function RestingFace({ x, y }: { x: number; y: number }) {
  const line = { fill: 'none', stroke: INK, strokeWidth: 1.2, strokeLinecap: 'round' as const };
  return (
    <Detail>
      <ellipse cx={x - 5.2} cy={y + 3} rx={1.7} ry={1} fill="#ffb2a8" />
      <ellipse cx={x + 5.2} cy={y + 3} rx={1.7} ry={1} fill="#ffb2a8" />
      <path d={`M${f(x - 4.3)} ${y} Q${x - 3} ${f(y + 1.3)} ${f(x - 1.7)} ${y}`} {...line} />
      <path d={`M${f(x + 1.7)} ${y} Q${x + 3} ${f(y + 1.3)} ${f(x + 4.3)} ${y}`} {...line} />
      <path d={`M${f(x - 1.5)} ${f(y + 2.6)} Q${x} ${f(y + 3.8)} ${f(x + 1.5)} ${f(y + 2.6)}`} {...line} />
    </Detail>
  );
}

function Sun({ x, y, resting, ink }: { x: number; y: number; resting: boolean; ink: number }) {
  return (
    <g data-sun="">
      <Blob d={star(x, y, 17, 13, 10, -90)} fill="#ffb347" shade="#f3962c" off={[-1.2, -1.5]} sw={ink} />
      <Blob d={circle(x, y, 11.6)} fill="#ffd23f" shade="#f5b829" off={[-1.7, -2]} sw={ink} />
      {resting ? <RestingFace x={x} y={y - 0.6} /> : <GladFace x={x} y={y - 0.8} />}
      <Gloss x={x - 5.4} y={y - 5.6} rx={2.6} ry={1.4} rot={-40} />
    </g>
  );
}

/** The halfway mark: an ink tick with a cream rim (reads on the sky and on the band). */
function Halfway({ ink }: { ink: number }) {
  const m = halfwayMark(FACE);
  return (
    <g data-halfway="" strokeLinecap="round">
      <line x1={m.x} y1={m.y1} x2={m.x} y2={m.y2} stroke={CREAM} strokeWidth={ink + 3} />
      <line x1={m.x} y1={m.y1} x2={m.x} y2={m.y2} stroke={INK} strokeWidth={ink + 0.4} />
    </g>
  );
}

/** Words on the sky: ink with a cream rim, like a sticker (they read on day, dusk and gold). */
const SKY_TEXT = { fill: INK, stroke: CREAM, strokeLinejoin: 'round' as const, paintOrder: 'stroke' as const, textAnchor: 'middle' as const };

function SkyMinutes({ big, small }: { big: string; small: string }) {
  const long = big.length > 3;
  return (
    <g data-minutes="">
      <text x={CX} y={long ? 69 : 70} fontSize={long ? 26 : 37} fontWeight={600} strokeWidth={5} className="font-display tabular" {...SKY_TEXT}>
        {big}
      </text>
      {/* (the small words follow the text size setting, up to 130 %: the face itself keeps its size) */}
      <text x={CX} y={85.5} fontSize={13} style={{ fontSize: 'calc(13px * min(var(--tc-text-scale, 1), 1.3))' }} fontWeight={800} strokeWidth={4} {...SKY_TEXT}>
        {small}
      </text>
    </g>
  );
}

/** "Paused", on a little cream label with a pause sign. */
function PausedLabel() {
  return (
    <g data-paused="">
      <path d={rrect(CX - 34, 54, 68, 24, 12)} fill={CREAM} stroke={INK} strokeWidth={1.8} />
      <rect x={CX - 24} y={60.5} width={3.2} height={11} rx={1.4} fill={INK} />
      <rect x={CX - 18.6} y={60.5} width={3.2} height={11} rx={1.4} fill={INK} />
      <text x={CX + 7} y={71} fontSize={13} fontWeight={800} fill={INK} textAnchor="middle">
        Paused
      </text>
    </g>
  );
}

/** The end: a check on the sky. */
function EndCheck() {
  return (
    <g data-check="" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M${CX - 13} 64 L${CX - 3.5} 73.5 L${CX + 14} 55`} stroke={CREAM} strokeWidth={10} />
      <path d={`M${CX - 13} 64 L${CX - 3.5} 73.5 L${CX + 14} 55`} stroke={INK} strokeWidth={5} />
    </g>
  );
}

export interface SunFaceProps {
  leftMs: number;
  plannedMs: number;
  paused?: boolean;
  ended?: boolean;
  /** Plain steps (reduced motion, low stimulation). */
  stepped?: boolean;
  /** The minutes on the sky (Picture and minutes); none for Picture only. */
  center?: { big: string; small: string } | null;
  className?: string;
  style?: CSSProperties;
}

export function SunFace({ leftMs, plannedMs, paused = false, ended = false, stepped = false, center, className, style }: SunFaceProps) {
  const dark = useIsDark();
  const hc = useSettings((s) => s.highContrast);
  const p = facePalette({ dark, hc });
  const sky = useSvgId('tsky');
  const phase = facePhase({ leftMs, plannedMs, paused, ended });
  const end = phase === 'end';
  const left = end ? 0 : drawnShare(shareLeft(leftMs, plannedMs), stepped);
  const warm = end ? 1 : warmthAt(leftMs, plannedMs, stepped);
  const sun = sunAt(left);
  const c = skyAt(p, warm);
  return (
    <svg
      viewBox={`0 0 ${FACE.w} ${FACE.h}`}
      className={clsx('block', className)}
      style={style}
      aria-hidden
      focusable="false"
      data-time-face=""
      data-phase={phase}
      data-palette={p.name}
      data-contrast={hc ? 'high' : 'normal'}
      data-left={left.toFixed(3)}
      data-warmth={warm.toFixed(2)}
    >
      <defs>
        <linearGradient id={sky} x1="0" y1={CY - R} x2="0" y2={CY} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.top} />
          <stop offset="1" stopColor={c.bottom} />
        </linearGradient>
      </defs>
      {/* the sky, and its horizon */}
      <path d={DOME} fill={`url(#${sky})`} data-sky="" data-top={c.top} />
      {p.outline && <path d={DOME} fill="none" stroke={p.outline} strokeWidth={2.4} strokeLinejoin="round" />}
      <path d={HORIZON} fill="none" stroke={p.outline ?? p.horizon} strokeWidth={p.outline ? 2 : 1.6} strokeLinecap="round" />
      {/* the horizon's clouds: the sun starts on the left one and rests on the right one */}
      <Blob d={CLOUD_L} fill={p.cloud} shade={p.cloudShade} off={[-1, -1.4]} sw={p.ink * 0.75} />
      <Blob d={CLOUD_R} fill={p.cloud} shade={p.cloudShade} off={[-1, -1.4]} sw={p.ink * 0.75} />
      {/* the way the sun has come (dots), then the time left (the band ahead of the sun) */}
      <path d={trailPath(left)} fill="none" stroke={p.trail} strokeOpacity={p.trailOpacity} strokeWidth={3.2} strokeLinecap="round" strokeDasharray="0.1 7.4" data-trail="" />
      <g data-band="">
        <Tube d={bandPath(left)} w={13} fill={p.band} edge={hc ? 2.6 : 2} />
      </g>
      <Halfway ink={p.ink} />
      <Island p={p} />
      {end ? <EndCheck /> : center ? <SkyMinutes big={center.big} small={paused ? 'Paused' : center.small} /> : paused ? <PausedLabel /> : null}
      <Sun x={sun.x} y={sun.y} resting={end} ink={p.ink} />
    </svg>
  );
}

/* ------------------------------------------------------------------ the small face */

const MINI_DOME = `M ${MINI.cx - MINI.r} ${MINI.cy} A ${MINI.r} ${MINI.r} 0 0 1 ${MINI.cx + MINI.r} ${MINI.cy} Z`;

/** The same arc and sun, small ("Do it together"'s sheet, 64 × 40): the band, the halfway mark and a tiny island. */
export function MiniSunFace({ leftMs, plannedMs, stepped = false, className }: { leftMs: number; plannedMs: number; stepped?: boolean; className?: string }) {
  const dark = useIsDark();
  const hc = useSettings((s) => s.highContrast);
  const p = facePalette({ dark, hc });
  const sky = useSvgId('tmini');
  const end = leftMs <= 0;
  const left = end ? 0 : drawnShare(shareLeft(leftMs, plannedMs), stepped);
  const warm = end ? 1 : warmthAt(leftMs, plannedMs, stepped);
  const sun = sunAt(left, MINI);
  const c = skyAt(p, warm);
  const m = halfwayMark(MINI, 4.5);
  const ink = p.ink * 0.7;
  return (
    <svg viewBox={`0 0 ${MINI.w} ${MINI.h}`} width={MINI.w} height={MINI.h} className={clsx('block shrink-0', className)} aria-hidden focusable="false" data-time-face="mini" data-left={left.toFixed(3)} data-palette={p.name}>
      <defs>
        <linearGradient id={sky} x1="0" y1={MINI.cy - MINI.r} x2="0" y2={MINI.cy} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={c.top} />
          <stop offset="1" stopColor={c.bottom} />
        </linearGradient>
      </defs>
      <path d={MINI_DOME} fill={`url(#${sky})`} />
      {p.outline && <path d={MINI_DOME} fill="none" stroke={p.outline} strokeWidth={1.3} />}
      <path d={trailPath(left, MINI)} fill="none" stroke={p.trail} strokeOpacity={p.trailOpacity} strokeWidth={1.6} strokeLinecap="round" strokeDasharray="0.1 3.6" />
      <Tube d={bandPath(left, MINI)} w={5.6} fill={p.band} edge={hc ? 1.3 : 1.05} />
      <line x1={m.x} y1={m.y1} x2={m.x} y2={m.y2} stroke={CREAM} strokeWidth={3} strokeLinecap="round" />
      <line x1={m.x} y1={m.y1} x2={m.x} y2={m.y2} stroke={INK} strokeWidth={1.3} strokeLinecap="round" />
      <Blob d="M22 34 C23 37 27 39.4 32 39.6 C37 39.4 41 37 42 34 Z" fill={p.rock} sw={ink} />
      <Blob d={ellipse(32, 34, 10.5, 2.6)} fill={p.grass} sw={ink} />
      <Blob d={star(sun.x, sun.y, 7.6, 5.8, 10, -90)} fill="#ffb347" sw={ink} />
      <Blob d={circle(sun.x, sun.y, 5)} fill="#ffd23f" shade="#f5b829" off={[-0.8, -1]} sw={ink} />
    </svg>
  );
}

/* ------------------------------------------------------------------ a timer's face, as chosen */

export interface TimeShowProps {
  as: ShowTimeAs;
  leftMs: number;
  plannedMs: number;
  /** What screen readers get ("4 minutes left"), whatever the choice. */
  label: string;
  /** The minutes as written: "4" (or the Focus screen's "04:59")… */
  big: string;
  /** …and under them: "minutes left", "remaining" or "Paused". */
  small: string;
  paused?: boolean;
  /** The end: no timer any more (the words beside it say so), the sun resting, a check. */
  ended?: boolean;
  stepped?: boolean;
  /** The face's size (a width; it keeps its shape). */
  faceClassName: string;
  /** The minutes on their own (Minutes only): the number's classes. */
  bigClassName?: string;
  className?: string;
}

/**
 * The time left, as the person chose: the sun face with the minutes on its sky, the face alone, or the minutes alone.
 * The element keeps the timer's role (`timer`, never a live region) and its label in every case.
 */
export function TimeShow({ as, leftMs, plannedMs, label, big, small, paused = false, ended = false, stepped = false, faceClassName, bigClassName, className }: TimeShowProps) {
  let body: ReactNode;
  if (as === 'minutes') {
    body = ended ? (
      <span className="mx-auto grid size-20 place-items-center rounded-full bg-surface-2 ring-1 ring-line dark:bg-surface-3" data-minutes-only="">
        <Check size={40} strokeWidth={3} className="text-[#337745] dark:text-lime" aria-hidden />
      </span>
    ) : (
      <div className="mx-auto w-fit min-w-[9.5rem] rounded-[1.5rem] bg-surface-2 px-6 py-3 text-center ring-1 ring-line dark:bg-surface-3" data-minutes-only="">
        <p className={clsx('font-display leading-none font-semibold text-ink tabular', bigClassName ?? 'text-[2.6rem]')}>{big}</p>
        <p className="mt-1 text-[0.8rem] font-extrabold text-ink-soft">{small}</p>
      </div>
    );
  } else {
    body = <SunFace leftMs={leftMs} plannedMs={plannedMs} paused={paused} ended={ended} stepped={stepped} center={as === 'both' ? { big, small } : null} className={clsx('mx-auto h-auto', faceClassName)} />;
  }
  if (ended) return <div className={className}>{body}</div>;
  return (
    <div className={className} role="timer" aria-live="off" aria-label={label}>
      {body}
    </div>
  );
}

/* ------------------------------------------------------------------ "Show time as" */

/** Each choice's little picture: the sun's arc, a number, or both (drawn, never text). */
function ChoiceArt({ kind }: { kind: ShowTimeAs }) {
  // the sky's half disc (centre x + 9, 17; radius 9), the sun a third of the way along, the band ahead of it
  const arc = (x: number) => {
    const band = `M${f(x + 3.7)} 9.7 A9 9 0 0 1 ${f(x + 18)} 17`;
    return (
      <g>
        <path d={`M${x} 17 A9 9 0 0 1 ${f(x + 18)} 17 Z`} fill="#bfe4fb" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        <path d={band} fill="none" stroke={INK} strokeWidth={3.4} strokeLinecap="round" />
        <path d={band} fill="none" stroke="#fffaf0" strokeWidth={1.5} strokeLinecap="round" />
        <circle cx={f(x + 3.7)} cy={9.7} r={3} fill="#ffd23f" stroke={INK} strokeWidth={1.2} />
      </g>
    );
  };
  // a "5", drawn as a stroke (a picture of a number, never text)
  const five = (x: number) => (
    <path
      d={`M${f(x + 5.6)} 6.4 H${f(x + 1.4)} L${f(x + 1)} 11 Q${f(x + 2.2)} 10.2 ${f(x + 3.6)} 10.2 Q${f(x + 6.6)} 10.2 ${f(x + 6.6)} 13.4 Q${f(x + 6.6)} 16.8 ${f(x + 3.4)} 16.8 Q${f(x + 1.4)} 16.8 ${f(x + 0.4)} 15.4`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
  return (
    <svg viewBox="0 0 30 22" width={30} height={22} aria-hidden focusable="false" className="shrink-0">
      {kind === 'both' && (
        <>
          {arc(1)}
          {five(22)}
        </>
      )}
      {kind === 'picture' && arc(6)}
      {kind === 'minutes' && (
        <>
          <rect x={7.5} y={3} width={15} height={16} rx={4} fill="none" stroke="currentColor" strokeWidth={1.4} opacity={0.5} />
          {five(11.6)}
        </>
      )}
    </svg>
  );
}

const tileOff = 'bg-surface-2 text-ink ring-1 ring-line hover:bg-surface-3 dark:bg-surface-3';
const tileOn = 'bg-[#e9f6da] text-[#2f6a2a] ring-2 ring-[#8cc46a] dark:bg-[#2d4d35] dark:text-lime dark:ring-lime/60 hc:ring-ink';

/**
 * "Show time as": three choices in a radio group (one Tab stop, the arrow keys move the choice, Home and End jump to the
 * ends). `tiles`: one row of three, for the timer's sheet; `list`: a picture, the name and one line each, for Settings.
 */
export function ShowTimeChoice({ variant = 'tiles', className, labelledBy }: { variant?: 'tiles' | 'list'; className?: string; labelledBy?: string }) {
  const value = useShowTimeAs();
  const setPrefs = useFocus((s) => s.setPrefs);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const chosen = Math.max(0, SHOW_TIME_OPTIONS.findIndex((o) => o.value === value));
  const choose = (i: number, focus: boolean) => {
    const k = (i + SHOW_TIME_OPTIONS.length) % SHOW_TIME_OPTIONS.length;
    const next = SHOW_TIME_OPTIONS[k]!.value;
    if (next !== value) {
      sound.play('ui_tap_soft');
      haptic('light');
      setPrefs({ showTimeAs: next });
    }
    if (focus) refs.current[k]?.focus();
  };
  return (
    <div
      role="radiogroup"
      aria-label={labelledBy ? undefined : 'Show time as'}
      aria-labelledby={labelledBy}
      className={clsx(variant === 'tiles' ? 'grid grid-cols-3 gap-1.5' : 'flex flex-col gap-2', className)}
    >
      {SHOW_TIME_OPTIONS.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={i === chosen ? 0 : -1}
            onClick={() => choose(i, false)}
            onKeyDown={(e) => {
              const to =
                e.key === 'ArrowRight' || e.key === 'ArrowDown'
                  ? i + 1
                  : e.key === 'ArrowLeft' || e.key === 'ArrowUp'
                    ? i - 1
                    : e.key === 'Home'
                      ? 0
                      : e.key === 'End'
                        ? SHOW_TIME_OPTIONS.length - 1
                        : null;
              if (to === null) return;
              e.preventDefault();
              choose(to, true);
            }}
            className={clsx(
              'transition active:scale-[0.97]',
              variant === 'tiles'
                ? 'flex min-h-[44px] min-w-0 items-center justify-center rounded-[1rem] px-1.5 py-1 text-center text-[0.8rem] leading-tight font-bold'
                : 'flex min-h-14 items-center gap-3 rounded-[1.1rem] px-3.5 py-2 text-left',
              on ? tileOn : tileOff,
            )}
          >
            {variant === 'list' ? (
              <>
                <ChoiceArt kind={o.value} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{o.label}</span>
                  <span className="mt-0.5 block text-sm font-normal text-ink-soft">{o.body}</span>
                </span>
                <span className={clsx('grid size-6 shrink-0 place-items-center rounded-full ring-2', on ? 'bg-primary text-on-primary ring-primary' : 'ring-line')} aria-hidden>
                  {on && <Check size={15} strokeWidth={3.2} />}
                </span>
              </>
            ) : (
              <span className="min-w-0">{o.label}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
