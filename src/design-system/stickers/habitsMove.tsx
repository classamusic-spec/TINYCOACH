/**
 * Habit icons, part 3: move. The sprout buddy (habitsKit.tsx) acts out the people emoji (stretch, walk, run, swim,
 * dance, kneel); bike, balls, dumbbell and a summit flag are props. The tree reuses an achievement (habits.tsx).
 * Asset names: ui__habit__{name}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, ellipse, poly, rrect, type StickerProps } from './core';
import { Buddy, Limb, Note, Twinkle, drop } from './habitsKit';

const f = (n: number) => Number(n.toFixed(2));

/* -------------------------------------------------------- stretch (star) */

export function StretchSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-12 32 34)">
        <Limb d="M21.5 30 Q15.5 26 10.5 20" />
        <Limb d="M42.5 30 Q48.5 26 53.5 20" />
        <Limb d="M26.5 42 Q23 49 19.5 54.5" />
        <Limb d="M37.5 42 Q41 49 44.5 54.5" />
        <Buddy x={32} y={32} r={13.5} eyes="happy" mouth="open" />
      </g>
      <Line d="M5.6 37 Q3.6 31.5 6.4 26.5" w={2} />
      <Line d="M58.4 21 Q60.4 15.5 57.6 10.5" w={2} />
      <Twinkle x={11.5} y={47} s={3.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- walk */

const MOUND = 'M6 55.5 C9 50 19 47.5 32 47.5 C45 47.5 55 50 58 55.5 C58.6 56.6 57.8 57.5 56.6 57.5 H7.4 C6.2 57.5 5.4 56.6 6 55.5 Z';

export function WalkSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={MOUND} fill="#a8db7a" shade="#7bc043" off={[-1, -1.2]} sw={2.4}>
        <path d="M13.5 54.5 L12.6 51.8 M15.4 54.5 L16.4 52 M48.6 54 L47.8 51.4 M50.4 54 L51.4 51.6" fill="none" stroke="#6aa84a" strokeWidth={1.4} strokeLinecap="round" />
        <circle cx={32} cy={53.4} r={1.4} fill="#ffb3c7" />
        <circle cx={39.5} cy={54.4} r={1.2} fill="#fff6dc" />
      </Blob>
      <Limb d="M19.5 32 Q15 36 13 40.5" />
      <Limb d="M26.5 41 Q24 46 20.5 50.5" />
      <Limb d="M35 41 Q38.5 45.5 42.5 49.5" />
      <Buddy x={30} y={29} r={13.5} />
      <Limb d="M41 31 Q46 29 48.5 24.5" />
      <Twinkle x={52} y={13} s={3.6} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- run */

export function RunSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M4.5 25 H11.5 M3.5 32.5 H9.5 M6 40 H11" w={2.2} />
      <g transform="rotate(12 32 34)">
        <Limb d="M24 41 Q17.5 44 14 40" />
        <Limb d="M21 31 Q15.5 33 15 28" />
        <Limb d="M36.5 41.5 Q42 46.5 43 53.5" />
        <Buddy x={31} y={30} r={13.5} mouth="open" />
        <Limb d="M42 30 Q48 30.5 49.5 24.5" />
      </g>
      <Blob d={drop(50, 13, 4.4)} fill="#8fd3f4" shade="#4fb3e8" off={[-0.5, -0.6]} sw={1.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- bike */

const WHEEL_R = 9;
const REAR = [16.5, 44] as const;
const FRONT = [47.5, 44] as const;

function Wheel({ x, y }: { x: number; y: number }) {
  return (
    <>
      <Tube d={circle(x, y, WHEEL_R)} w={4.6} fill="#5f6f88" edge={1.4} />
      <Detail>
        <path d={`M${x - 6} ${y}H${x + 6}M${x} ${y - 6}V${y + 6}`} stroke="#b8c4d6" strokeWidth={1.2} />
        <circle cx={x} cy={y} r={1.7} fill="#c9d4e6" stroke={INK} strokeWidth={1.1} />
      </Detail>
    </>
  );
}

export function BikeSticker(p: StickerProps) {
  const [rx, ry] = REAR;
  const [fx, fy] = FRONT;
  return (
    <Sticker {...p}>
      <Wheel x={rx} y={ry} />
      <Wheel x={fx} y={fy} />
      <Tube d={`M${rx} ${ry} L30.5 ${ry} L26 27 Z M26 27 L44.5 27 L30.5 ${ry} M44.5 27 L${fx} ${fy}`} w={4.6} fill="#ff8fb0" edge={1.5} />
      <Tube d="M26 27 L25 22.5" w={3.6} fill="#c9d4e6" edge={1.3} />
      <Tube d="M44.5 27 L43.5 19.5 H38.5" w={3.8} fill="#c9d4e6" edge={1.3} />
      <Blob d={rrect(19.5, 19.5, 11.5, 4.6, 2.3)} fill="#6f7f99" shade="#56647c" off={[-0.5, -0.6]} sw={2.2} />
      <Blob d={rrect(45, 20.5, 11, 8, 2.4)} fill="#eab673" shade="#cf9450" off={[-0.6, -0.8]} sw={2.2}>
        <path d="M45 24.5 H56" stroke="#c98a45" strokeWidth={1.2} />
      </Blob>
      <Blob d={circle(50.5, 17.5, 3.6)} fill="#ffd23f" shade="#f5b829" off={[-0.4, -0.5]} sw={1.8} />
      <Detail>
        <circle cx={30.5} cy={ry} r={2.2} fill="#c9d4e6" stroke={INK} strokeWidth={1.2} />
      </Detail>
      <Gloss x={22.6} y={20.6} rx={1.6} ry={0.7} rot={0} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------- swim */

const WATER =
  'M5 38.5 C9 34.5 14 34.5 18 38.5 C22 42.5 27 42.5 31 38.5 C35 34.5 40 34.5 44 38.5 C48 42.5 53 42.5 57 38.5 C58 37.5 59 37.8 59 39 V52 C59 54.8 56.8 57 54 57 H10 C7.2 57 5 54.8 5 52 V39 C5 37.8 6 37.5 5 38.5 Z';

export function SwimSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Buddy x={25} y={33} r={13} />
      <Limb d="M35.5 30 Q42.5 20 50 25.5" />
      <Blob d={WATER} fill="#8fd3f4" shade="#4fb3e8" off={[-1.6, -2]}>
        <path d="M11 47 Q15 45 19 47 M27 51 Q31 49 35 51 M42 47 Q46 45 50 47" fill="none" stroke="#c4ebfb" strokeWidth={1.8} strokeLinecap="round" />
      </Blob>
      <Blob d={drop(55, 18, 3.4)} fill="#c4ebfb" shade="#8fd3f4" off={[-0.4, -0.5]} sw={1.7} />
      <Blob d={drop(49, 12, 2.6)} fill="#c4ebfb" sw={1.6} />
      <Gloss x={12} y={44} rx={2.8} ry={1.1} rot={-10} o={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------- climb (summit flag) */

const MOUNTAIN =
  'M8.5 55 C5.5 55 4.2 52 5.6 49.5 L23.4 20.8 C25 18 28.6 18 30.2 20.8 L39.6 36.8 L43 31.6 C44.6 29.1 48 29.1 49.6 31.6 L58.4 47 C60 49.8 58.6 55 55.4 55 Z';

export function ClimbSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M26.8 19.5 V7" w={2.2} />
      <Blob d="M27.6 7.2 L38.5 10.6 L27.6 14.6 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.6, -0.8]} sw={2.2} />
      <Blob d={MOUNTAIN} fill="#b7c3dc" shade="#8f9fc2" off={[-2, -2.4]}>
        <path d="M18 29.6 L23.4 20.8 C25 18 28.6 18 30.2 20.8 L35.2 29.2 L31.6 27.6 L28.6 30.6 L25.2 27.6 L21.6 31 Z" fill="#ffffff" />
        <path d="M40.8 35 L43 31.6 C44.6 29.1 48 29.1 49.6 31.6 L52.2 36.2 L49.4 35.2 L47 37.4 L44.4 35.2 Z" fill="#ffffff" />
        <path d="M15 51 L31 45 L23 40 L32 33.5" fill="none" stroke="#fff6dc" strokeWidth={2} strokeDasharray="0.1 3.6" strokeLinecap="round" />
      </Blob>
      <Gloss x={19.4} y={36} rx={1.2} ry={4} rot={32} o={0.7} />
      <Twinkle x={52} y={14} s={4} />
    </Sticker>
  );
}

/* ------------------------------------------------------------ soccer ball */

/** A regular pentagon of radius r at (x, y), one vertex toward `deg` (degrees, SVG space). */
const pentagon = (x: number, y: number, r: number, deg: number) =>
  poly(Array.from({ length: 5 }, (_, i) => {
    const a = ((deg + i * 72) * Math.PI) / 180;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  }), x, y);

export function SoccerSticker(p: StickerProps) {
  const cx = 32;
  const cy = 33;
  const dirs = [0, 1, 2, 3, 4].map((i) => -90 + i * 72);
  return (
    <Sticker {...p}>
      <Blob d={circle(cx, cy, 22.5)} fill="#ffffff" shade="#dfe7f5" off={[-2.2, -2.8]}>
        <g stroke={INK} strokeWidth={1.7} strokeLinecap="round">
          {dirs.map((d) => {
            const a = (d * Math.PI) / 180;
            return <path key={d} d={`M${f(cx + Math.cos(a) * 7)} ${f(cy + Math.sin(a) * 7)}L${f(cx + Math.cos(a) * 15)} ${f(cy + Math.sin(a) * 15)}`} />;
          })}
        </g>
        <path d={pentagon(cx, cy, 7.6, -90)} fill="#3a5f78" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />
        {dirs.map((d) => {
          const a = (d * Math.PI) / 180;
          return <path key={d} d={pentagon(cx + Math.cos(a) * 21.5, cy + Math.sin(a) * 21.5, 7.6, d + 180)} fill="#3a5f78" stroke={INK} strokeWidth={1.4} strokeLinejoin="round" />;
        })}
      </Blob>
      <Gloss x={22.5} y={23.5} rx={3.4} ry={1.9} rot={-40} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- tennis */

const BALL = [18.5, 46, 10] as const;

export function TennisSticker(p: StickerProps) {
  const [bx, by, br] = BALL;
  return (
    <Sticker {...p}>
      <g transform="rotate(-35 32 34)">
        <Tube d="M23 26 L32 41.5 L41 26" w={5.4} fill="#c3a6f0" edge={1.5} />
        <Tube d="M32 41.5 V56.5" w={6.2} fill="#ff8fb0" />
        <Blob d={ellipse(32, 18.5, 10, 14)} fill="#f6f9ff" sw={0}>
          <g stroke="#b8c4d6" strokeWidth={1.2}>
            {[-6, -2, 2, 6].map((d) => (
              <path key={`v${d}`} d={`M${32 + d} 3 V34`} />
            ))}
            {[-9, -4.5, 0, 4.5, 9].map((d) => (
              <path key={`h${d}`} d={`M20 ${18.5 + d} H44`} />
            ))}
          </g>
        </Blob>
        <Tube d={ellipse(32, 18.5, 10, 14)} w={5} fill="#c3a6f0" edge={1.6} />
      </g>
      <Blob d={circle(bx, by, br)} fill="#d8ef5a" shade="#b5d23a" off={[-1.2, -1.5]}>
        <g fill="none" stroke="#fffbe6" strokeWidth={1.8} strokeLinecap="round">
          <path d={`M${bx - br * 0.62} ${by - br * 0.8} Q${bx + br * 0.08} ${by} ${bx - br * 0.62} ${by + br * 0.8}`} />
          <path d={`M${bx + br * 0.62} ${by - br * 0.8} Q${bx - br * 0.08} ${by} ${bx + br * 0.62} ${by + br * 0.8}`} />
        </g>
      </Blob>
      <Gloss x={14.6} y={41.4} rx={1.9} ry={1.1} rot={-35} />
      <Gloss x={16.8} y={14.4} rx={2.2} ry={1} rot={-50} o={0.8} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ dance */

const TUTU =
  'M14.5 41 C19 35.5 45 35.5 49.5 41 C52.5 44.8 49 48.2 46 46.8 C44 49.4 39.6 50 37.6 47.6 C35.6 50.4 30.2 50.4 28.2 47.8 C26.2 50 21.8 49.6 20.2 47 C17 48.4 12 45 14.5 41 Z';

export function DanceSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(8 32 34)">
        <Limb d="M29 46 L27.5 55" w={5} />
        <Limb d="M36 45.5 Q42 50 47.5 47.5" w={5} />
        <Limb d="M21 31 Q14.5 31 11 27" w={5} />
        <Limb d="M42 26 Q47.5 20 46 13" w={5} />
        <Buddy x={31.5} y={28} r={12.5} eyes="happy" />
        <Blob d={TUTU} fill="#ff9fbb" shade="#f06a92" off={[-0.8, -1.4]} sw={2.4}>
          <path d="M19 41.4 Q32 38.6 45 41.4" fill="none" stroke="#ffc6d8" strokeWidth={1.6} strokeLinecap="round" />
        </Blob>
      </g>
      <Note x={52} y={33} s={0.95} />
      <Note x={9} y={17} s={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- dumbbell */

const PLATE = { fill: '#ff8e94', shade: '#ec6478' } as const;

export function DumbbellSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(-30 32 33)">
        <Tube d="M12 33 H52" w={5.6} fill="#c9d4e6" />
        <Blob d={rrect(8, 25, 6.5, 16, 3)} {...PLATE} off={[-0.6, -0.8]} sw={2.4} />
        <Blob d={rrect(14, 20.5, 8, 25, 3.6)} {...PLATE} off={[-1, -1.2]} />
        <Blob d={rrect(42, 20.5, 8, 25, 3.6)} {...PLATE} off={[-1, -1.2]} />
        <Blob d={rrect(49.5, 25, 6.5, 16, 3)} {...PLATE} off={[-0.6, -0.8]} sw={2.4} />
        <Gloss x={17} y={25.5} rx={1} ry={3} rot={0} o={0.85} />
        <Gloss x={45} y={25.5} rx={1} ry={3} rot={0} o={0.85} />
      </g>
      <Twinkle x={14} y={15} s={4} />
      <Twinkle x={51} y={50} s={3.4} />
    </Sticker>
  );
}

/* ------------------------------------------------------- kneel (on a mat) */

export function KneelSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(5.5, 49, 44, 6.5, 3.25)} fill="#c3a6f0" shade="#a587e0" off={[-0.8, -1]} sw={2.4} />
      <Blob d={circle(52, 50, 6.2)} fill="#c3a6f0" shade="#a587e0" off={[-0.8, -1]} sw={2.4}>
        <path d="M52 50 m-2.6 0 a2.6 2.6 0 1 1 2.6 2.6" fill="none" stroke="#8f72d6" strokeWidth={1.4} strokeLinecap="round" />
      </Blob>
      <Limb d="M24.5 40 L21 48 L11.5 48.5" w={5.6} />
      <Limb d="M31 41 L35.5 48 L26 48.5" w={5.6} />
      <Buddy x={27} y={29} r={13} eyes="closed" />
      <Limb d="M37.5 32 Q43.5 31 42.5 24.5" w={5} />
      <Twinkle x={48} y={14} s={4} />
      <Twinkle x={55} y={26} s={2.6} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const MOVE_ICONS = {
  '🤸': { label: 'Stretch', Art: StretchSticker },
  '🚶': { label: 'Walk', Art: WalkSticker },
  '🏃': { label: 'Run', Art: RunSticker },
  '🚴': { label: 'Bike', Art: BikeSticker },
  '🏊': { label: 'Swim', Art: SwimSticker },
  '🧗': { label: 'Climb', Art: ClimbSticker },
  '⚽': { label: 'Football', Art: SoccerSticker },
  '🎾': { label: 'Tennis', Art: TennisSticker },
  '💃': { label: 'Dance', Art: DanceSticker },
  '🏋️': { label: 'Weights', Art: DumbbellSticker },
  '🧎': { label: 'Kneel', Art: KneelSticker },
} as const;
