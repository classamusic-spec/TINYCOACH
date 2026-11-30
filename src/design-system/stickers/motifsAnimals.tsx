/**
 * Stamp motifs, part 4: animal friends (frog, duck, turtle, owl, bird). Asset names: ui__sticker__{key}.
 */
import type { PostcardStamp } from '@/game/rules/postcards';
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, ellipse, leaf, poly, rrect, type StickerComponent, type StickerProps } from './core';
import { CritterFace, oval } from './motifsCritters';

/** A hexagon with points left and right (shell plates). */
const hex = (cx: number, cy: number, r: number) =>
  poly(
    [
      [r, 0],
      [r / 2, r * 0.87],
      [-r / 2, r * 0.87],
      [-r, 0],
      [-r / 2, -r * 0.87],
      [r / 2, -r * 0.87],
    ],
    cx,
    cy,
  );

/* -------------------------------------------------------------------- frog */

const FROG =
  'M32 51 C43 51 49.5 47 49.5 39.5 C49.5 34 47.6 30.9 46.52 29.13 A7.2 7.2 0 1 0 34.23 22.04 Q32 24.2 29.77 22.04 A7.2 7.2 0 1 0 17.48 29.13 C16.4 30.9 14.5 34 14.5 39.5 C14.5 47 21 51 32 51 Z';
const PAD = 'M41 51.6 L53.3 53.8 A26 7.5 0 1 0 44.2 56.1 Z';

export function FrogSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={PAD} fill="#6cb04a" shade="#5a9c3c" off={[-1.6, -2.2]}>
        <g fill="none" stroke="#8fd06c" strokeWidth={1.5} strokeLinecap="round">
          <path d="M32 49.5 L9.5 49" />
          <path d="M32 49.5 L15 44.6" />
          <path d="M32 49.5 L49 44.6" />
          <path d="M32 49.5 L55 49.4" />
        </g>
      </Blob>
      <Blob d={FROG} fill="#8fd16a" shade="#74bd55">
        <ellipse cx={32} cy={45.4} rx={10.4} ry={5.6} fill="#c9eea0" />
      </Blob>
      <Blob d={ellipse(24.4, 50.8, 4.6, 2.7)} fill="#8fd16a" shade="#74bd55" off={[-0.8, -1]} sw={2} />
      <Blob d={ellipse(39.6, 50.8, 4.6, 2.7)} fill="#8fd16a" shade="#74bd55" off={[-0.8, -1]} sw={2} />
      <Detail>
        <circle cx={23} cy={25.2} r={2.4} fill={INK} />
        <circle cx={41} cy={25.2} r={2.4} fill={INK} />
        <circle cx={22.2} cy={24.3} r={0.85} fill="#fff" />
        <circle cx={40.2} cy={24.3} r={0.85} fill="#fff" />
        <ellipse cx={21.2} cy={35.8} rx={2.4} ry={1.35} fill="#ffb2a8" />
        <ellipse cx={42.8} cy={35.8} rx={2.4} ry={1.35} fill="#ffb2a8" />
        <path d="M26.8 35.2 Q32 39.6 37.2 35.2" fill="none" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
      </Detail>
      <Gloss x={18.6} y={33.6} rx={2.8} ry={1.6} rot={-55} o={0.75} />
      <Gloss x={20.4} y={20.6} rx={1.6} ry={0.95} rot={-35} o={0.85} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- duck */

const DUCK_BODY =
  'M17.5 42 C17.5 33.5 25 29.2 34.5 29.6 C41.5 29.9 46.5 31.2 51 27.8 C53.4 31.4 53.6 35.6 52.2 39.4 C50.6 46.8 43.4 51.6 34.4 51.6 C25.2 51.6 17.5 48.4 17.5 42 Z';
const DUCK_BILL = 'M17.6 24.8 C14 24.4 9.6 25 9.4 27.6 C9.2 30.2 13.6 31.2 17.6 30.4 C19.8 30 20.4 25.1 17.6 24.8 Z';

export function DuckSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={ellipse(32, 51.4, 24, 6)} fill="#a8dcf5" shade="#7cc4ea" off={[-1.6, -2]}>
        <path d="M11.6 50.6 Q14.8 49.2 18 50.6 M46 50.6 Q49.2 49.2 52.4 50.6" fill="none" stroke="#fff" strokeWidth={1.4} strokeLinecap="round" opacity={0.85} />
      </Blob>
      <Blob d={DUCK_BODY} fill="#ffe27a" shade="#f5c84a">
        <path
          d="M30.5 38.5 C34 34.2 42.5 34 45.5 38.6 C46.6 43.4 41.4 46.6 36.2 46.2 C32.4 45.8 30 42.4 30.5 38.5 Z"
          fill="#ffd04a"
          stroke="#e9a92a"
          strokeWidth={1.5}
        />
      </Blob>
      <Blob d={leaf(23.4, 14.4, -72, 7.6, 2.1)} fill="#ffe27a" sw={2} />
      <Blob d={leaf(22.4, 14.6, -112, 6, 1.8)} fill="#ffe27a" sw={2} />
      <Blob d={circle(23.8, 23.6, 11)} fill="#ffe27a" shade="#f5c84a" off={[-1.8, -2.2]} />
      <Blob d={DUCK_BILL} fill="#f5a23a" shade="#e07f25" off={[-0.8, -1.2]} sw={2}>
        <path d="M10.4 28 Q14 28.7 18.8 27.8" fill="none" stroke="#c9671c" strokeWidth={1.2} strokeLinecap="round" />
      </Blob>
      <Detail>
        <circle cx={20} cy={20.8} r={1.5} fill={INK} />
        <circle cx={27.6} cy={21} r={1.5} fill={INK} />
        <circle cx={19.5} cy={20.3} r={0.5} fill="#fff" />
        <circle cx={27.1} cy={20.5} r={0.5} fill="#fff" />
        <ellipse cx={30.4} cy={25.4} rx={1.8} ry={1.05} fill="#ffb2a8" />
        <ellipse cx={22.6} cy={26} rx={1.6} ry={0.95} fill="#ffb2a8" />
      </Detail>
      <Gloss x={17.6} y={17.4} rx={2.6} ry={1.5} rot={-40} />
      <Gloss x={23.6} y={36} rx={2.6} ry={1.4} rot={-30} o={0.7} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ turtle */

const TURTLE_DOME = 'M16.5 43.5 C16.5 28 24.5 18 35 18 C45.5 18 53.5 28 53.5 43.5 Z';
const TURTLE_SKIN = { fill: '#bfe39a', shade: '#a2cf78' } as const;

export function TurtleSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={poly([[52, 40.4], [58.4, 43.6], [52, 46.2]])} {...TURTLE_SKIN} off={[-0.6, -0.8]} sw={1.9} />
      <Blob d={ellipse(23, 48.2, 4.4, 4.6)} {...TURTLE_SKIN} off={[-1, -1.2]} sw={2.2} />
      <Blob d={ellipse(47, 48.2, 4.4, 4.6)} {...TURTLE_SKIN} off={[-1, -1.2]} sw={2.2} />
      <Blob d={TURTLE_DOME} fill="#7bc043" shade="#6aad38">
        <g fill="#5f9e3e">
          <path d={hex(35, 31, 6.6)} />
          <path d={hex(22.4, 37.4, 5.8)} />
          <path d={hex(47.6, 37.4, 5.8)} />
          <path d={hex(28.6, 21, 4.6)} />
          <path d={hex(41.4, 21, 4.6)} />
        </g>
      </Blob>
      <Blob d={rrect(14, 40.6, 42, 6.6, 3.3)} fill="#b9e07c" shade="#9fcf62" off={[-1, -1.4]} sw={2.4} />
      <Blob d={circle(13.8, 33.4, 8)} {...TURTLE_SKIN} off={[-1.4, -1.8]} />
      <CritterFace x={13.6} y={32.6} gap={6.2} k={0.95} />
      <Gloss x={26.2} y={24.6} rx={3.4} ry={1.9} rot={-40} o={0.75} />
      <Gloss x={10.2} y={28.4} rx={1.6} ry={1} rot={-40} o={0.8} />
    </Sticker>
  );
}

/* --------------------------------------------------------------------- owl */

const OWL_BODY =
  'M16.5 13.5 L24.5 18.2 Q32 15.8 39.5 18.2 L47.5 13.5 C50.4 21.5 51 27 50.6 33 C50 44 42.4 52 32 52 C21.6 52 14 44 13.4 33 C13 27 13.6 21.5 16.5 13.5 Z';

export function OwlSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M7.5 53.4 C20 51.4 44 51.4 56.5 53.8" w={5.6} fill="#a8754a" />
      <Blob d={leaf(50.4, 52.4, -40, 9, 2.6)} fill="#8cc65a" shade="#5f9e3e" off={[-0.8, -1]} sw={2} />
      <Blob d={OWL_BODY} fill="#b9a3d6" shade="#8f7bb8">
        <path d={oval(15.6, 39, 5.2, 10.6, 12)} fill="#9d86c4" />
        <path d={oval(48.4, 39, 5.2, 10.6, -12)} fill="#8a73b4" />
        <ellipse cx={32} cy={44} rx={9.6} ry={7.6} fill="#e4d9f3" />
        <g fill="none" stroke="#b39dd6" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
          <path d="M27.4 41.4 L29.4 43 L31.4 41.4" />
          <path d="M32.6 41.4 L34.6 43 L36.6 41.4" />
          <path d="M30 46.4 L32 48 L34 46.4" />
        </g>
        <circle cx={25.2} cy={28.6} r={7} fill="#fff8ec" stroke="#9d86c4" strokeWidth={1.4} />
        <circle cx={38.8} cy={28.6} r={7} fill="#fff8ec" stroke="#9d86c4" strokeWidth={1.4} />
      </Blob>
      <Detail>
        <circle cx={25.6} cy={29} r={3.3} fill={INK} />
        <circle cx={38.4} cy={29} r={3.3} fill={INK} />
        <circle cx={24.4} cy={27.7} r={1.2} fill="#fff" />
        <circle cx={37.2} cy={27.7} r={1.2} fill="#fff" />
        <circle cx={26.7} cy={30.3} r={0.55} fill="#fff" />
        <circle cx={39.5} cy={30.3} r={0.55} fill="#fff" />
        <ellipse cx={20.2} cy={36.6} rx={2.2} ry={1.2} fill="#ffb2c8" />
        <ellipse cx={43.8} cy={36.6} rx={2.2} ry={1.2} fill="#ffb2c8" />
        <path d="M29.8 33.4 H34.2 L32 37.2 Z" fill="#ffc24a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
      </Detail>
      <Blob d={ellipse(27.4, 52.6, 2.8, 2)} fill="#ffc24a" sw={1.6} />
      <Blob d={ellipse(36.6, 52.6, 2.8, 2)} fill="#ffc24a" sw={1.6} />
      <Gloss x={19.6} y={21.4} rx={2.4} ry={1.4} rot={-40} o={0.75} />
    </Sticker>
  );
}

/* -------------------------------------------------------------------- bird */

const BIRD_TAIL = 'M43.5 31.5 L55.6 25.4 Q57.4 30 54.6 33 Q57.6 35.8 55.4 39.8 L43.5 38.5 Z';
const BIRD_WING = 'M29.5 36.5 C32.5 30.5 42 30 45 35.5 C46 40.5 41 45.2 35 44.6 C31.6 44.2 29 40.4 29.5 36.5 Z';

export function BirdSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M53 17 V8.8" w={1.9} />
      <Line d="M53 8.8 Q56.6 10.2 56 13.4" w={1.9} />
      <Blob d={oval(50.4, 17.6, 2.9, 2.2, -20)} fill="#ff9fbb" sw={1.6} />
      <Blob d={BIRD_TAIL} fill="#6fc0ea" shade="#4fa8dc" off={[-1, -1.4]} sw={2.2} />
      <Blob d={leaf(28.6, 19.4, -100, 7.4, 2)} fill="#8fd3f4" sw={2} />
      <Blob d={leaf(30.2, 19.6, -68, 6.4, 1.8)} fill="#8fd3f4" sw={2} />
      <Blob d={poly([[15, 30.4], [7.6, 33.8], [15, 37.2]])} fill="#ffc24a" shade="#f0a020" off={[-0.4, -1]} sw={1.9} />
      <Line d="M27 51.4 L26 55.4" w={1.9} />
      <Line d="M33.6 51.4 L34.6 55.4" w={1.9} />
      <Blob d={circle(30.5, 35, 17)} fill="#8fd3f4" shade="#6fc0ea">
        <ellipse cx={24.4} cy={43} rx={12} ry={9.4} fill="#fff3dc" />
      </Blob>
      <Blob d={BIRD_WING} fill="#6fc0ea" shade="#58aede" off={[-1, -1.2]} sw={2.2} />
      <Detail>
        <circle cx={19.6} cy={30.2} r={1.5} fill={INK} />
        <circle cx={26.8} cy={30.4} r={1.5} fill={INK} />
        <circle cx={19.1} cy={29.7} r={0.5} fill="#fff" />
        <circle cx={26.3} cy={29.9} r={0.5} fill="#fff" />
        <ellipse cx={16.8} cy={34.4} rx={1.7} ry={1} fill="#ffb2a8" />
        <ellipse cx={28.6} cy={34.2} rx={1.7} ry={1} fill="#ffb2a8" />
      </Detail>
      <Gloss x={21.6} y={23.6} rx={3.2} ry={1.8} rot={-40} />
    </Sticker>
  );
}

/** Keyed by the postcard `stamp` / keepsake `sticker` field. */
export const ANIMAL_STAMPS = {
  frog: FrogSticker,
  duck: DuckSticker,
  turtle: TurtleSticker,
  owl: OwlSticker,
  bird: BirdSticker,
} as const satisfies Partial<Record<PostcardStamp, StickerComponent>>;
