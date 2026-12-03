/**
 * UI stickers (original 2D art) for the app's own small moments: toast icons, a link-row tile, and the hero tiles on
 * Mood, Focus, Support and the error card, so every platform shows the same drawn art instead of platform emoji.
 * Same kit as the rest of the set (core.tsx: #244b3a ink, two-tone fills, a white gloss, the cream #fff8ec die-cut
 * rim), drawn for 20–28 px: one chunky silhouette that fills the frame and only the details that still read at toast
 * size. Plain UI chrome (warning, lock, search, copy…) stays on lucide-react. Asset names: ui__sticker__{key}.
 *
 * Loaded through `UiArt` (ui.tsx), in its own small chunk fetched right after the entry. The leaves, the bloom and the
 * heart reuse the stamp motifs' shapes and palettes, drawn from core helpers here rather than imported, so this chunk
 * never drags a whole motif module (every stamp in it) along.
 */
import { Blob, Detail, Gloss, INK, Sticker, Tube, bloom, circle, ellipse, leaf, midrib, puffs, rrect, type StickerComponent, type StickerProps } from './core';

const f = (n: number) => Number(n.toFixed(2));

/** The kit's plump heart (motifsTreats.tsx): lobes at `top`, half width `w`, tip `tip`·w below the lobes. */
function heart(cx: number, top: number, w: number, tip = 1.78): string {
  const P = (u: number, v: number) => `${f(cx + u * w)} ${f(top + v * w)}`;
  return (
    `M${P(0, tip)}C${P(-0.52, tip - 0.32)} ${P(-1.03, tip - 0.68)} ${P(-1.03, 0.6)}` +
    `C${P(-1.03, 0.24)} ${P(-0.75, 0)} ${P(-0.43, 0)}C${P(-0.22, 0)} ${P(-0.07, 0.11)} ${P(0, 0.27)}` +
    `C${P(0.07, 0.11)} ${P(0.22, 0)} ${P(0.43, 0)}C${P(0.75, 0)} ${P(1.03, 0.24)} ${P(1.03, 0.6)}` +
    `C${P(1.03, tip - 0.68)} ${P(0.52, tip - 0.32)} ${P(0, tip)}Z`
  );
}

/** A plump four-point twinkle (rounder waist than core's sparkle, so it holds up at toast size). */
function twinkle(x: number, y: number, s: number, k = 0.3): string {
  const q = s * k;
  return `M${f(x)} ${f(y - s)}Q${f(x + q)} ${f(y - q)} ${f(x + s)} ${f(y)}Q${f(x + q)} ${f(y + q)} ${f(x)} ${f(y + s)}Q${f(x - q)} ${f(y + q)} ${f(x - s)} ${f(y)}Q${f(x - q)} ${f(y - q)} ${f(x)} ${f(y - s)}Z`;
}

/** A teardrop with its point up, centred near (x, y). */
const drop = (x: number, y: number, s: number) =>
  `M${x} ${y - s}C${f(x + s * 0.55)} ${f(y - s * 0.25)} ${f(x + s * 0.7)} ${f(y + s * 0.2)} ${f(x + s * 0.7)} ${f(y + s * 0.45)}A${f(s * 0.7)} ${f(s * 0.7)} 0 0 1 ${f(x - s * 0.7)} ${f(y + s * 0.45)}C${f(x - s * 0.7)} ${f(y + s * 0.2)} ${f(x - s * 0.55)} ${f(y - s * 0.25)} ${x} ${y - s}Z`;

const GREEN = { fill: '#8cc65a', shade: '#5f9e3e' } as const;

/* ----------------------------------------------------------------- sprout */

const SPROUT_MOUND = 'M15 48.5 C16.5 42 23 38.5 32 38.5 C41 38.5 47.5 42 49 48.5 C49.6 51.6 47.6 53.5 44.5 53.5 H19.5 C16.4 53.5 14.4 51.6 15 48.5 Z';
/** x, y, angle, length, half width, midrib bow. */
const SPROUT_LEAVES = [
  [30.6, 27.5, -154, 22, 7.2, 1.1],
  [33.4, 26, -28, 24, 7.8, -1.1],
] as const;

function SproutSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M32 41.5 C32 36 31.6 31 32 26" w={5.2} fill={GREEN.fill} />
      {SPROUT_LEAVES.map(([x, y, a, len, w, bow]) => (
        <Blob key={a} d={leaf(x, y, a, len, w)} fill="#9fd468" shade="#6aa84a" off={[-1.2, -1.8]}>
          <path d={midrib(x, y, a, len, bow)} fill="none" stroke="#5f9e3e" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
      ))}
      <Blob d={SPROUT_MOUND} fill="#a8754a" shade="#8a5a32" off={[-2, -2.4]}>
        <g fill="#c4925e">
          <ellipse cx={22} cy={44.5} rx={2.2} ry={1.3} />
          <ellipse cx={41.5} cy={43.8} rx={1.8} ry={1.1} />
        </g>
        <circle cx={31} cy={49} r={1.1} fill="#7a4a26" />
      </Blob>
      <Gloss x={17.5} y={20.1} rx={3} ry={1.6} rot={-26} />
      <Gloss x={41} y={18.4} rx={2.6} ry={1.3} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- herb sprig */

/** Plump leaves that close the gaps along the stem, so the sprig stays one shape at toast size. */
const SPRIG_LEAVES = [
  [21.2, 49.5, -172, 14, 6, 0.7],
  [24.4, 42.5, -18, 18.5, 6.6, -0.8],
  [29.2, 34.8, -162, 16, 6.2, 0.8],
  [33.4, 29, -22, 17, 6.2, -0.8],
  [38.4, 23, -150, 12.5, 5, 0.6],
  [44, 16.8, -52, 12, 5, -0.6],
] as const;

function SprigSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M17.5 58 C21.5 47.5 27 37.5 33.5 29 C37.5 23.5 41.5 19 46 15" w={4.8} fill="#6aa84a" />
      {SPRIG_LEAVES.map(([x, y, a, len, w, bow]) => (
        <Blob key={`${x}-${y}`} d={leaf(x, y, a, len, w)} fill={GREEN.fill} shade={GREEN.shade} off={[-1, -1.4]} sw={2.4}>
          <path d={midrib(x, y, a, len, bow)} fill="none" stroke={GREEN.shade} strokeWidth={1.4} strokeLinecap="round" />
        </Blob>
      ))}
      <Gloss x={12} y={45.6} rx={2.4} ry={1.2} rot={-8} o={0.75} />
      <Gloss x={18.4} y={29.6} rx={2.4} ry={1.2} rot={-18} o={0.75} />
      <Gloss x={30.6} y={36.6} rx={2.2} ry={1.1} rot={-18} o={0.6} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- leaves */

/** The stamp set's leaf (motifsNature.tsx), in a fresh green (with a small second leaf drifting by) and in autumn. */
const LEAF = 'M12.5 51.5 C10.5 33 23 14.5 51 11.5 C54 36 39.5 53 12.5 51.5 Z';
const LEAF_TONES = {
  fresh: ['#9fd468', '#6aa84a', '#5f9e3e'],
  autumn: ['#f6a55a', '#e07a35', '#c4602a'],
} as const;

function LeafArt({ tone, ...p }: StickerProps & { tone: keyof typeof LEAF_TONES }) {
  const [fill, shade, vein] = LEAF_TONES[tone];
  return (
    <Sticker {...p}>
      <Tube d="M14 50 L8.5 56" w={4.2} fill={shade} />
      {tone === 'fresh' && <Blob d={leaf(30, 54, -14, 25, 5.4)} fill="#c4e89a" shade="#9fd468" off={[-1, -1.2]} sw={2.4} />}
      <Blob d={LEAF} fill={fill} shade={shade}>
        <g fill="none" stroke={vein} strokeWidth={1.8} strokeLinecap="round">
          <path d="M14.5 49.5 C23 39.5 33.5 28 47 15" />
          <path d="M22 40.5 C21.5 35 23 31 25.5 27.5 M29.5 33 C29.5 28 31 24.5 33.5 21.5 M24 39 C29 39.5 34 38.5 38.5 36 M31.5 31.5 C36 31.5 40.5 30 44 27" />
        </g>
      </Blob>
      <Gloss x={22.5} y={30} rx={2.4} ry={5.4} rot={40} o={0.6} />
    </Sticker>
  );
}

const FreshLeafSticker = (p: StickerProps) => <LeafArt tone="fresh" {...p} />;
const AutumnLeafSticker = (p: StickerProps) => <LeafArt tone="autumn" {...p} />;

/* ---------------------------------------------------------------- blossom */

/** The stamp set's pink bloom (motifsFlowers.tsx): five petals and a sunny middle, like the Week in bloom strip. */
function BlossomSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={bloom(32, 32.5, 24.5, 5, -90, 0.44, 0.56)} fill="#f9a8c0" shade="#ec84a5" off={[-1.8, -2.2]} />
      <Blob d={circle(32, 32.5, 6.6)} fill="#ffe27a" shade="#f5c23a" off={[-1.2, -1.4]} sw={2.2} />
      <Gloss x={29.4} y={29.8} rx={1.8} ry={1.1} rot={-30} o={0.75} />
      <Gloss x={22} y={17} rx={2.6} ry={1.5} rot={-40} o={0.55} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- sparkles */

function SparklesSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={twinkle(46.5, 17.5, 10.5)} fill="#fff6c8" shade="#f5d77a" off={[-1, -1.2]} sw={2.2} />
      <Blob d={twinkle(48.5, 45.5, 7)} fill="#ffc2d4" shade="#f593b3" off={[-0.8, -1]} sw={2} />
      <Blob d={twinkle(25, 35, 20)} fill="#ffd23f" shade="#f5b829" off={[-2, -2.4]} />
      <Gloss x={20.4} y={31.4} rx={1.3} ry={3.2} rot={35} />
    </Sticker>
  );
}

/* ------------------------------------------------------------ golden heart */

function HeartGoldSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={heart(32, 13.5, 21.5)} fill="#ffd23f" shade="#f0b52a" off={[-2.6, -3.2]} />
      <Blob d={twinkle(52.5, 10.5, 4.8)} fill="#fff6c8" sw={1.7} />
      <Gloss x={19.5} y={22.5} rx={4.4} ry={2.6} rot={-48} />
      <Gloss x={25.8} y={17.6} rx={1.3} ry={1.1} rot={-30} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- gift */

const GIFT_BODY = rrect(13, 31, 38, 24.5, 4.5);
const GIFT_LID = rrect(9.5, 22.5, 45, 11, 4);
const GIFT_BOW_L = 'M31 21.5 C27 13 17.5 8.5 15.2 14.3 C13.6 18.5 18.8 22.9 31 23.1 Z';
const GIFT_BOW_R = 'M33 21.5 C37 13 46.5 8.5 48.8 14.3 C50.4 18.5 45.2 22.9 33 23.1 Z';
const RIBBON = { fill: '#ffd23f', shade: '#f0b52a' } as const;

function RibbonBand() {
  return (
    <>
      <rect x={28} y={0} width={8} height={64} fill={RIBBON.fill} />
      <rect x={33.8} y={0} width={2.2} height={64} fill={RIBBON.shade} />
      <path d="M28 0 V64 M36 0 V64" stroke={INK} strokeWidth={1.4} />
    </>
  );
}

function GiftSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={GIFT_BODY} fill="#ff9fbb" shade="#f06a92" off={[-2, -2.4]}>
        <g fill="#ffd3df">
          <circle cx={19.5} cy={39} r={1.7} />
          <circle cx={22.5} cy={48.5} r={1.7} />
          <circle cx={43.5} cy={38.5} r={1.7} />
          <circle cx={41} cy={48} r={1.7} />
        </g>
        <RibbonBand />
      </Blob>
      <Blob d={GIFT_LID} fill="#ffb3c9" shade="#f27fa3" off={[-1.4, -1.8]}>
        <RibbonBand />
      </Blob>
      <Blob d={GIFT_BOW_L} fill={RIBBON.fill} shade={RIBBON.shade} off={[-1, -1.2]} sw={2.4} />
      <Blob d={GIFT_BOW_R} fill={RIBBON.fill} shade={RIBBON.shade} off={[-1, -1.2]} sw={2.4} />
      <Blob d={rrect(28.2, 17, 7.6, 7.4, 2.8)} fill={RIBBON.fill} shade={RIBBON.shade} off={[-0.8, -1]} sw={2.2} />
      <Gloss x={16.6} y={26.6} rx={2.8} ry={1.3} rot={-12} />
      <Gloss x={19.6} y={14.2} rx={1.8} ry={1} rot={-30} o={0.8} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- box */

const BOX = 'M9.5 26.5 L22 17.5 H54.5 V46 L42 55.5 H9.5 Z';

function BoxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BOX} fill="#e8b878">
        <path d="M9.5 26.5 L22 17.5 H54.5 L42 26.5 Z" fill="#f6d6a4" />
        <path d="M42 26.5 L54.5 17.5 V46 L42 55.5 Z" fill="#d39a58" />
        <path d="M23.5 26.5 L36 17.5 H41.5 L29 26.5 Z M23.5 26.5 H29 V36 H23.5 Z" fill="#fff1dc" />
        <path d="M9.5 26.5 H42 L54.5 17.5 M42 26.5 V55.5" fill="none" stroke={INK} strokeWidth={2} strokeLinejoin="round" />
        <path d={heart(33.5, 41, 3.6, 1.7)} fill="#ff8fb0" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Blob>
      <Gloss x={14.6} y={36} rx={1.4} ry={3.8} rot={6} o={0.6} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- calendar */

const CAL = rrect(9, 15, 46, 41, 8);
const CAL_DAYS = [19, 32, 45].flatMap((x) => [36, 46.5].map((y) => [x, y] as const));

function CalendarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={CAL} fill="#fffaf0" shade="#ecdfc4" off={[-2, -2.4]}>
        <rect x={0} y={0} width={64} height={27} fill="#ff8fb0" />
        <rect x={0} y={23} width={64} height={4} fill="#f06a92" />
        <path d="M9 27 H55" stroke={INK} strokeWidth={2} />
        <g fill="#efe2c6">
          {CAL_DAYS.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x - 3.8} y={y - 3.3} width={7.6} height={6.6} rx={2} />
          ))}
        </g>
        <path d={heart(45, 42.5, 4.4, 1.7)} fill="#ff8fb0" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      </Blob>
      <Blob d={rrect(18.5, 9, 5.6, 12, 2.8)} fill="#dfe7f5" shade="#b8c6dc" off={[-0.6, -0.8]} sw={2.2} />
      <Blob d={rrect(39.9, 9, 5.6, 12, 2.8)} fill="#dfe7f5" shade="#b8c6dc" off={[-0.6, -0.8]} sw={2.2} />
      <Gloss x={14.6} y={20} rx={2.2} ry={1.1} rot={-20} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ house */

const ROOF = 'M7.5 33 L29 13 Q32 10.2 35 13 L56.5 33 Q58.4 35.2 55.8 36.2 H8.2 Q5.6 35.2 7.5 33 Z';
const DOOR = 'M26.5 56 V47.5 A5.5 5.5 0 0 1 37.5 47.5 V56 Z';

function HouseSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(41.5, 13, 7, 14, 2)} fill="#c98a5a" shade="#a86c40" off={[-0.8, -1]} sw={2.2} />
      <Blob d={rrect(13.5, 29, 37, 27, 3.5)} fill="#fff1dc" shade="#efd6b2" off={[-1.8, -2.2]} />
      <Blob d={ROOF} fill="#f2615a" shade="#d8443f" off={[-2, -2.4]} />
      <Blob d={DOOR} fill="#7bc043" shade="#5a9a35" off={[-1, -1.2]} sw={2.2} />
      {[17.5, 40].map((x) => (
        <Blob key={x} d={rrect(x, 40.5, 6.5, 6.5, 1.8)} fill="#ffe27a" shade="#f5c23a" off={[-0.6, -0.8]} sw={1.8} />
      ))}
      <Detail>
        <circle cx={34.8} cy={51.5} r={1.1} fill={INK} />
      </Detail>
      <Gloss x={19.5} y={27} rx={3.4} ry={1.5} rot={-42} o={0.75} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- postbox */

const POST_CAP = 'M13.5 27.5 C13.5 18 21.5 11 32 11 C42.5 11 50.5 18 50.5 27.5 C50.5 29.5 49.2 30.6 47.2 30.6 H16.8 C14.8 30.6 13.5 29.5 13.5 27.5 Z';
const POST_BODY = rrect(17.5, 28, 29, 29, 3.5);

/** A pillar postbox (domed cap, heart crest) with a letter tucked halfway into its slot. */
function MailboxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={POST_BODY} fill="#f2615a" shade="#d8443f" off={[-2, -2.4]}>
        <rect x={0} y={51} width={64} height={8} fill="#c93a36" />
        <path d="M17.5 51 H46.5" stroke={INK} strokeWidth={1.8} />
      </Blob>
      <Blob d={POST_CAP} fill="#f2615a" shade="#d8443f" off={[-1.8, -2.2]}>
        <path d={heart(32, 17.5, 4, 1.7)} fill="#ffd23f" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
      </Blob>
      <g transform="rotate(-8 32 37)">
        <Blob d={rrect(23.5, 29.5, 17, 13, 2)} fill="#fffaf0" shade="#ecdfc4" off={[-0.8, -1]} sw={2.2}>
          <path d="M23.5 30.5 L32 36.5 L40.5 30.5" fill="none" stroke="#d9c39a" strokeWidth={1.6} strokeLinejoin="round" />
          <path d={heart(32, 34.4, 2.6, 1.7)} fill="#ff8fb0" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" />
        </Blob>
      </g>
      <Detail>
        <rect x={22} y={40} width={20} height={4.6} rx={2.3} fill={INK} />
      </Detail>
      <Gloss x={21} y={18.5} rx={3} ry={1.6} rot={-40} />
      <Gloss x={21.4} y={47.4} rx={1.1} ry={2.4} rot={4} o={0.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------- rain cloud */

const RAIN_CLOUD = puffs([
  [13.5, 31.5, 7.5],
  [21, 22, 9.5],
  [33, 16, 12],
  [45.5, 22, 9.5],
  [51, 31.5, 7],
  [40.5, 36.5, 8.5],
  [24.5, 37, 8.5],
]);
const RAIN = [
  [21.5, 50, 4.6],
  [32.5, 53, 4.8],
  [43.5, 50, 4.6],
] as const;

function RainCloudSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {RAIN.map(([x, y, s]) => (
        <Blob key={x} d={drop(x, y, s)} fill="#8fd3f4" shade="#4fb3e8" off={[-0.8, -1]} sw={2}>
          <circle cx={x - s * 0.22} cy={y + s * 0.2} r={s * 0.22} fill="#fff" opacity={0.85} />
        </Blob>
      ))}
      <Blob d={RAIN_CLOUD} fill="#eef3fa" shade="#c9d5e8" />
      <Gloss x={24} y={18.5} rx={3.6} ry={1.9} rot={-35} o={0.9} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ broom */

const BROOM_HEAD = 'M25.5 29 H38.5 C40.5 35.5 44 41.5 46 48 C46.6 50.6 45 52 42.4 52 H21.6 C19 52 17.4 50.6 18 48 C20 41.5 23.5 35.5 25.5 29 Z';

function BroomSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={twinkle(14.5, 15.5, 6.5)} fill="#fff6c8" shade="#f5d77a" off={[-0.6, -0.8]} sw={1.8} />
      <Blob d={twinkle(52, 45, 4.5)} fill="#fff6c8" sw={1.6} />
      <g transform="rotate(38 32 32)">
        <Tube d="M32 3 V26" w={5.2} fill="#c98a5a" />
        <Blob d={BROOM_HEAD} fill="#ffd35a" shade="#e8a92a" off={[-1.6, -1.8]}>
          <path d="M27.5 33 L24 48.5 M32 33 V49 M36.5 33 L40 48.5" fill="none" stroke="#e2a325" strokeWidth={1.5} strokeLinecap="round" />
        </Blob>
        <Blob d={rrect(24.5, 24.5, 15, 7, 2.6)} fill="#ff8fb0" shade="#e85d88" off={[-0.8, -1]} sw={2.2} />
      </g>
      <Gloss x={23} y={36} rx={1.4} ry={3.6} rot={40} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ teddy */

const BEAR = { fill: '#e0a463', shade: '#c07e3c' } as const;
const MUZZLE = '#fff1dc';

function TeddySticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      {[19, 45].map((x) => (
        <Blob key={x} d={circle(x, 12.5, 6.2)} fill={BEAR.fill} shade={BEAR.shade} off={[-1, -1.2]}>
          <circle cx={x + (x < 32 ? 0.6 : -0.6)} cy={13.2} r={3} fill="#f7c3a4" />
        </Blob>
      ))}
      <Blob d={ellipse(32, 45, 13.5, 10)} fill={BEAR.fill} shade={BEAR.shade}>
        <ellipse cx={32} cy={46.5} rx={6.6} ry={5.6} fill={MUZZLE} />
      </Blob>
      {[18.6, 45.4].map((x) => (
        <Blob key={x} d={ellipse(x, 43.5, 4.4, 5.4)} fill={BEAR.fill} shade={BEAR.shade} off={[-0.8, -1]} sw={2.2} />
      ))}
      {[22.5, 41.5].map((x) => (
        <Blob key={x} d={circle(x, 52.5, 4.8)} fill={BEAR.fill} shade={BEAR.shade} off={[-0.8, -1]} sw={2.2}>
          <circle cx={x} cy={53} r={2.3} fill={MUZZLE} />
        </Blob>
      ))}
      <Blob d={circle(32, 24, 15)} fill={BEAR.fill} shade={BEAR.shade}>
        <ellipse cx={32} cy={29.6} rx={6.4} ry={4.8} fill={MUZZLE} />
      </Blob>
      <Detail>
        {[26.4, 37.6].map((x) => (
          <g key={x}>
            <circle cx={x} cy={22.6} r={1.8} fill={INK} />
            <circle cx={x - 0.55} cy={22} r={0.6} fill="#fff" />
          </g>
        ))}
        <ellipse cx={32} cy={27.6} rx={2.2} ry={1.6} fill={INK} />
        <path d="M29.8 30.4 Q32 32.4 34.2 30.4" fill="none" stroke={INK} strokeWidth={1.4} strokeLinecap="round" />
        <ellipse cx={22.4} cy={28.4} rx={2.2} ry={1.3} fill="#ff9e98" opacity={0.85} />
        <ellipse cx={41.6} cy={28.4} rx={2.2} ry={1.3} fill="#ff9e98" opacity={0.85} />
      </Detail>
      <Blob d="M32 38.5 L25.6 34.9 Q24.1 38.5 25.6 42.1 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.5, -0.6]} sw={1.8} />
      <Blob d="M32 38.5 L38.4 34.9 Q39.9 38.5 38.4 42.1 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.5, -0.6]} sw={1.8} />
      <Blob d={circle(32, 38.5, 2.2)} fill="#ff8fb0" sw={1.6} />
      <Gloss x={22.4} y={15.6} rx={3} ry={1.6} rot={-40} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- target */

const BOARD_AT = [27.5, 36.5] as const;

function TargetSticker(p: StickerProps) {
  const [cx, cy] = BOARD_AT;
  return (
    <Sticker {...p}>
      <Blob d={circle(cx, cy, 20.5)} fill="#ff8e94" shade="#ec6478" off={[-2, -2.4]}>
        <circle cx={cx} cy={cy} r={14} fill="#fff8ec" />
        <circle cx={cx} cy={cy} r={8} fill="#ff8e94" />
        <circle cx={cx} cy={cy} r={2.8} fill="#fff8ec" />
      </Blob>
      <Tube d={`M${cx + 1} ${cy - 1} L45 19`} w={4} fill="#c98a5a" />
      <Blob d={leaf(43.5, 20.5, -88, 11.5, 3.6)} fill={GREEN.fill} shade={GREEN.shade} off={[-0.8, -1]} sw={2} />
      <Blob d={leaf(43.5, 20.5, -2, 11.5, 3.6)} fill={GREEN.fill} shade={GREEN.shade} off={[-0.8, -1]} sw={2} />
      <Gloss x={15.6} y={27.4} rx={3} ry={1.6} rot={-45} />
    </Sticker>
  );
}

/* ------------------------------------------------------- level star (b4 r3, home) */

/** A plump five-point star with rounded tips and waist (the night motifs' soft star, drawn here: this chunk stays small). */
function softStar(cx: number, cy: number, R: number, r: number, round: number, inner: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const rr = i % 2 ? r : R;
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr] as const;
  });
  let d = '';
  pts.forEach(([x, y], i) => {
    const [px, py] = pts[(i + 9) % 10]!;
    const [nx, ny] = pts[(i + 1) % 10]!;
    const t = i % 2 ? inner : round;
    const l1 = Math.hypot(px - x, py - y);
    const l2 = Math.hypot(nx - x, ny - y);
    d += `${i ? 'L' : 'M'}${f(x + ((px - x) / l1) * t)} ${f(y + ((py - y) / l1) * t)}Q${f(x)} ${f(y)} ${f(x + ((nx - x) / l2) * t)} ${f(y + ((ny - y) / l2) * t)}`;
  });
  return `${d}Z`;
}

/** The star's middle, where the level's number sits (LevelBadge in feedback.tsx draws it there, 34.5 / 64 down). */
const LEVEL_STAR_MIDDLE = 34.5;
const LEVEL_STAR = softStar(32, LEVEL_STAR_MIDDLE, 28, 17.5, 5, 3);

/** The level-up's badge: a fat sun-gold star with a pale coin in its middle, where the level's number goes. */
function LevelStarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={LEVEL_STAR} fill="#ffd23f" shade="#f2b322" off={[-2, -2.6]}>
        <circle cx={32} cy={LEVEL_STAR_MIDDLE} r={12.4} fill="#fff4c4" />
        <circle cx={32} cy={LEVEL_STAR_MIDDLE} r={12.4} fill="none" stroke="#f2b322" strokeWidth={1.4} />
      </Blob>
      <Gloss x={21.5} y={22.5} rx={1.5} ry={3.8} rot={36} o={0.8} />
    </Sticker>
  );
}

/**
 * Keyed by name: the file's public API, with `UiArt` (the components stay private, so their names never clash with
 * other sticker modules). Decorative by default; give `UiArt` a `title` when the art carries meaning on its own.
 */
export const UI_STICKERS = {
  sprout: SproutSticker,
  sprig: SprigSticker,
  leaf: FreshLeafSticker,
  'leaf-autumn': AutumnLeafSticker,
  blossom: BlossomSticker,
  sparkles: SparklesSticker,
  'heart-gold': HeartGoldSticker,
  gift: GiftSticker,
  box: BoxSticker,
  calendar: CalendarSticker,
  house: HouseSticker,
  mailbox: MailboxSticker,
  'rain-cloud': RainCloudSticker,
  broom: BroomSticker,
  teddy: TeddySticker,
  target: TargetSticker,
  // b4 r3 (home): the level-up toast's badge (its number is drawn over it: feedback.tsx LevelBadge)
  'level-star': LevelStarSticker,
} as const satisfies Record<string, StickerComponent>;
