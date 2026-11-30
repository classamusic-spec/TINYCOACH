/**
 * Habit icons, part 4: mind and learning (open book, pencil, notepad, target, brain, palette, keyboard, guitar,
 * globe, laptop, mailbox, folders). Asset names: ui__habit__{name}.
 */
import { Blob, Detail, Gloss, INK, Line, Sticker, Tube, circle, leaf, puffs, rrect, type StickerProps } from './core';
import { BuddyFace, Note, Twinkle, heart } from './habitsKit';

/* -------------------------------------------------------------- open book */

const COVER = 'M5 20 C14 16.5 24 17 32 21.5 C40 17 50 16.5 59 20 V51 C50 48 40 48.5 32 53 C24 48.5 14 48 5 51 Z';
const PAGE_L = 'M32 21 C25 15.5 16 14 8 16 V47.5 C16 45.5 25 46.5 32 51 Z';
const PAGE_R = 'M32 21 C39 15.5 48 14 56 16 V47.5 C48 45.5 39 46.5 32 51 Z';

export function BookSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d="M40 46 H45 V57.5 L42.5 55 L40 57.5 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.5, -0.5]} sw={2} />
      <Blob d={COVER} fill="#7bc043" shade="#5a9a35" off={[-1.2, -1.6]} />
      <Blob d={PAGE_L} fill="#fffaf0" shade="#ece3d2" off={[1.2, -1]}>
        <g fill="none" stroke="#cfdcea" strokeWidth={1.7} strokeLinecap="round">
          <path d="M12 23 C17 21.6 23 22.2 28 24.8" />
          <path d="M12 29 C17 27.6 23 28.2 28 30.8" />
          <path d="M12 35 C17 33.6 23 34.2 28 36.8" />
          <path d="M12 41 C16 40 20 40.2 23 41.4" />
        </g>
      </Blob>
      <Blob d={PAGE_R} fill="#fffaf0" shade="#ece3d2" off={[-1.2, -1]}>
        <g fill="none" stroke="#cfdcea" strokeWidth={1.7} strokeLinecap="round">
          <path d="M36 24.8 C41 22.2 47 21.6 52 23" />
          <path d="M36 30.8 C41 28.2 47 27.6 52 29" />
        </g>
        <path d={heart(44, 34.5, 4.6)} fill="#ff8fb0" stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
      </Blob>
      <Detail>
        <path d="M32 21.5 V51" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      </Detail>
      <Gloss x={15} y={19.6} rx={2.6} ry={1.1} rot={-12} o={0.85} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- writing */

export function PencilSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Line d="M5.5 53.5 C8 49 11 48 11.5 51 C12 54 9 55 9.5 52 C10 49.4 14 48.2 16.8 47" w={2.2} />
      <g transform="rotate(40 32 28)">
        <Blob d="M26.5 39.5 H37.5 L32 52 Z" fill="#f6d3a0" shade="#e2b878" off={[-0.6, -0.8]} sw={2.4}>
          <path d="M29.4 46 H34.6 L32 52 Z" fill={INK} />
        </Blob>
        <Blob d={rrect(26.5, 12, 11, 28.5, 1.6)} fill="#ffd23f" shade="#f5b829" off={[-1, -0.6]}>
          <path d="M30.2 12 V40 M33.8 12 V40" stroke="#f0b52a" strokeWidth={1.3} />
        </Blob>
        <Blob d={rrect(26, 8.5, 12, 5.5, 1.4)} fill="#d6deee" shade="#b8c4d6" off={[-0.6, -0.6]} sw={2.2} />
        <Blob d="M26.5 9 V6.5 C26.5 4.6 28 3 30 3 H34 C36 3 37.5 4.6 37.5 6.5 V9 Z" fill="#ff8fb0" shade="#e85d88" off={[-0.6, -0.8]} sw={2.2} />
        <Gloss x={28.4} y={25} rx={0.9} ry={8} rot={0} o={0.8} />
      </g>
      <Twinkle x={14} y={20} s={4} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- notepad */

const RINGS = [19, 25.5, 32, 38.5, 45] as const;

export function NotepadSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(13, 13, 38, 45, 5.5)} fill="#fffaf0" shade="#ece3d2" off={[-1.4, -1.8]}>
        <rect x={0} y={0} width={64} height={20.5} fill="#9fd8f5" />
        <g stroke="#cfe3f3" strokeWidth={1.6} strokeLinecap="round">
          {[28, 34.5, 41, 47.5].map((y) => (
            <path key={y} d={`M25 ${y} H46`} />
          ))}
        </g>
        <g fill="none" stroke="#5aa86a" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.6 27.6 L19.4 29.4 L22.4 25.8" />
          <path d="M17.6 34.1 L19.4 35.9 L22.4 32.3" />
        </g>
        <rect x={17.8} y={38.8} width={4.4} height={4.4} rx={1.2} fill="none" stroke="#b8c4d6" strokeWidth={1.4} />
        <path d={heart(43, 49.2, 3.2)} fill="#ff8fb0" />
      </Blob>
      <Detail>
        <g fill="#c9d4e6" stroke={INK} strokeWidth={1}>
          {RINGS.map((x) => (
            <circle key={x} cx={x} cy={17.4} r={1.4} />
          ))}
        </g>
      </Detail>
      {RINGS.map((x) => (
        <Line key={x} d={`M${x} 9 V16.6`} w={2.6} />
      ))}
      <Gloss x={18.4} y={24} rx={0.9} ry={2.6} rot={0} o={0.6} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- target */

export function TargetSticker(p: StickerProps) {
  const cx = 28.5;
  const cy = 35.5;
  return (
    <Sticker {...p}>
      <Blob d={circle(cx, cy, 21)} fill="#f2615a" shade="#d8443f" off={[-2, -2.4]}>
        <circle cx={cx - 0.6} cy={cy - 0.8} r={15} fill="#fff6e4" />
        <circle cx={cx - 0.4} cy={cy - 0.5} r={9.6} fill="#f2615a" />
        <circle cx={cx - 0.2} cy={cy - 0.3} r={4.6} fill="#fff6e4" />
      </Blob>
      <Tube d={`M${cx + 1.5} ${cy - 1.5} L47.5 17.5`} w={3.8} fill="#c9d4e6" edge={1.3} />
      <Blob d={leaf(47, 18, -96, 10.5, 3.2)} fill="#7fd0ee" shade="#4fb3e8" off={[-0.4, -0.6]} sw={2} />
      <Blob d={leaf(47, 18, 6, 10.5, 3.2)} fill="#7fd0ee" shade="#4fb3e8" off={[-0.4, -0.6]} sw={2} />
      <Detail>
        <circle cx={cx} cy={cy} r={1.6} fill={INK} />
      </Detail>
      <Gloss x={18} y={24} rx={3.2} ry={1.7} rot={-42} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ brain */

const BRAIN = puffs([
  [13.5, 36, 7],
  [15, 26.5, 7.5],
  [22.5, 19, 8],
  [32, 16, 8.5],
  [41.5, 17.5, 8.5],
  [49, 24, 8],
  [51, 33.5, 7.5],
  [45.5, 42, 7.5],
  [35.5, 45.5, 7.5],
  [25, 45, 7.5],
  [17, 42.5, 6],
]);

export function BrainSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={BRAIN} fill="#ffb8cb" shade="#f28fab" off={[-1.8, -2.2]}>
        <g fill="none" stroke="#ee8aa8" strokeWidth={1.8} strokeLinecap="round">
          <path d="M19.5 27.5 C22.5 24.5 26.5 26 25.5 29.5" />
          <path d="M31 20.5 C34.5 22.5 33 26.5 36.5 27" />
          <path d="M42.5 23 C46 23.5 47 27 44.5 29.5" />
          <path d="M14.5 38 C16.5 36.6 18.6 37.2 19.6 38.8" />
          <path d="M45.5 39 C47 37.4 49 37.4 50 38.6" />
        </g>
      </Blob>
      <BuddyFace x={32} y={37} r={9.5} eyes="happy" />
      <Gloss x={19.4} y={20.6} rx={3} ry={1.6} rot={-40} />
      <Twinkle x={54} y={12} s={3.8} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- palette */

const PALETTE = 'M30 12 C44 11 56 20 56 32 C56 40 50 43 45 41 C41 39.5 38 41 39 45 C40 49 37 54 29 54 C16 54 8 45 8 33 C8 21 17 12.5 30 12 Z';
const PAINTS = [
  [17.5, 27, '#f2615a'],
  [26.5, 19.5, '#ffd23f'],
  [38, 18.5, '#4fb3e8'],
  [47.5, 26, '#7bc043'],
  [16.5, 39, '#c3a6f0'],
] as const;

export function PaletteSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={PALETTE} fill="#f6d6a4" shade="#e2b878" off={[-1.8, -2.2]}>
        <circle cx={27} cy={44} r={3.8} fill="#fff8ec" stroke={INK} strokeWidth={1.6} />
        {PAINTS.map(([x, y, c]) => (
          <g key={c}>
            <circle cx={x} cy={y} r={4.4} fill={c} stroke={INK} strokeWidth={1.4} />
            <circle cx={x - 1.3} cy={y - 1.3} r={1.1} fill="#fff" opacity={0.85} />
          </g>
        ))}
      </Blob>
      <Tube d="M58 56.5 L48 46.5" w={4.6} fill="#c4925e" />
      <Tube d="M48.4 46.9 L45.2 43.7" w={5} fill="#d6deee" edge={1.5} />
      <Blob d={leaf(45.6, 44.1, -135, 9, 3)} fill="#ff8fb0" shade="#e85d88" off={[-0.4, -0.6]} sw={2.2} />
      <Gloss x={18.5} y={17.5} rx={3} ry={1.5} rot={-35} o={0.85} />
    </Sticker>
  );
}

/* --------------------------------------------------------------- keyboard */

const WHITE_KEY = 46 / 8;
const BLACK_KEYS = [1, 2, 4, 5, 6];

export function KeyboardSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Note x={48} y={16} s={1} />
      <Blob d={rrect(5, 24, 54, 27, 6)} fill="#c3a6f0" shade="#a587e0" off={[-1.6, -2]}>
        <rect x={9} y={33} width={46} height={14.5} rx={2.2} fill="#ffffff" stroke={INK} strokeWidth={1.6} />
        <g stroke="#b8c4d6" strokeWidth={1.2}>
          {[1, 2, 3, 4, 5, 6, 7].map((i) => (
            <path key={i} d={`M${9 + i * WHITE_KEY} 34 V46.6`} />
          ))}
        </g>
        <g fill={INK}>
          {BLACK_KEYS.map((i) => (
            <rect key={i} x={9 + i * WHITE_KEY - 1.8} y={33} width={3.6} height={8.4} rx={1} />
          ))}
        </g>
        <circle cx={12} cy={28.6} r={1.8} fill="#fff6dc" stroke={INK} strokeWidth={1.2} />
        <circle cx={18.5} cy={28.6} r={1.8} fill="#fff6dc" stroke={INK} strokeWidth={1.2} />
        <rect x={25} y={26.6} width={13} height={4} rx={1.4} fill="#bdeee2" stroke={INK} strokeWidth={1.1} />
      </Blob>
      <Gloss x={10.6} y={46.6} rx={0.8} ry={2.4} rot={0} o={0.5} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- guitar */

const GUITAR =
  'M32 26 C37 26 40 29.5 39.5 33.6 C39.3 36 38 37.3 39 38.8 C41 39.7 43 42.8 43 46.6 C43 52.4 38 56 32 56 C26 56 21 52.4 21 46.6 C21 42.8 23 39.7 25 38.8 C26 37.3 24.7 36 24.5 33.6 C24 29.5 27 26 32 26 Z';

export function GuitarSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <g transform="rotate(38 32 32)">
        <Tube d="M32 30 V11" w={5.2} fill="#a8754a" />
        <Blob d={rrect(28.4, 4.5, 7.2, 8.5, 2.4)} fill="#8a5a32" shade="#6e4626" off={[-0.5, -0.6]} sw={2.2}>
          <g fill="#fff6dc">
            <circle cx={30.2} cy={7} r={0.9} />
            <circle cx={33.8} cy={7} r={0.9} />
            <circle cx={30.2} cy={10.4} r={0.9} />
            <circle cx={33.8} cy={10.4} r={0.9} />
          </g>
        </Blob>
        <Blob d={GUITAR} fill="#f6a55a" shade="#e07a35" off={[-1.4, -1.8]}>
          <circle cx={32} cy={39.5} r={3.8} fill="#6b4423" stroke={INK} strokeWidth={1.3} />
          <rect x={27.5} y={47.5} width={9} height={2.6} rx={1.2} fill="#8a5a32" />
          <path d="M31 13 V48 M33 13 V48" stroke="#fff6dc" strokeWidth={0.7} />
        </Blob>
        <Gloss x={27} y={31} rx={1} ry={2.6} rot={0} o={0.8} />
      </g>
      <Note x={50.5} y={46} s={0.9} />
      <Twinkle x={13} y={14} s={3.6} />
    </Sticker>
  );
}

/* ------------------------------------------------------------------ globe */

export function GlobeSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={circle(32, 33, 22)} fill="#6cc3ee" shade="#3f9fd6" off={[-2.2, -2.8]}>
        <path
          d="M12.5 19 C17.5 14.5 25 15 26.5 19.5 C27.5 23 23.5 25.5 22.5 29 C21.5 33 25.5 35 24.5 39.5 C23.5 44 19.5 45.5 16 42.5 C12.5 39.5 10 33 9.5 27.5 C9.2 24 10.4 21 12.5 19 Z"
          fill="#8cc65a"
          stroke={INK}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
        <path
          d="M39.5 13.5 C45.5 13 51.5 16.5 53.5 21.5 C54.8 25 51.5 27 48 26.4 C45 26 43.4 28.6 45 31.6 C46.8 35 50.5 37 49 42.5 C47.8 47 43 48 41.6 44.2 C40.6 41.4 41 38.4 39.2 36.2 C37.6 34.2 36.5 31.6 37.6 28.6 C38.4 26.2 36.6 24 36.6 21 C36.6 17.6 37 14 39.5 13.5 Z"
          fill="#8cc65a"
          stroke={INK}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
        <path d="M24 52.5 C28 50.6 35.5 50.6 40 52.5 C37 55.5 27 55.5 24 52.5 Z" fill="#fff8ec" />
      </Blob>
      <BuddyFace x={31} y={37} r={8.6} />
      <Gloss x={20} y={21.6} rx={3.2} ry={1.7} rot={-40} />
      <Twinkle x={55} y={11.5} s={4} />
    </Sticker>
  );
}

/* ----------------------------------------------------------------- laptop */

export function LaptopSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Blob d={rrect(12, 12, 40, 29, 4.5)} fill="#dfe2f5" shade="#b8bde0" off={[-1.2, -1.6]}>
        <rect x={16} y={16} width={32} height={20.5} rx={2.5} fill="#7fd0ee" />
        <path d="M32 33 V26.5" stroke={INK} strokeWidth={1.5} strokeLinecap="round" />
        <path d={leaf(31.6, 27, -150, 8.5, 2.6)} fill="#8cc65a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d={leaf(32.4, 27, -30, 8.5, 2.6)} fill="#8cc65a" stroke={INK} strokeWidth={1.2} strokeLinejoin="round" />
        <path d="M19.5 19.5 L23.5 19.5" stroke="#c4ebfb" strokeWidth={1.6} strokeLinecap="round" />
      </Blob>
      <Blob d="M9.5 41 H54.5 L57.6 48.5 C58.2 50.2 57 52 55.2 52 H8.8 C7 52 5.8 50.2 6.4 48.5 Z" fill="#eceef9" shade="#c4c8e6" off={[-1, -1.4]}>
        <rect x={26} y={46.4} width={12} height={2.8} rx={1.2} fill="#c4c8e6" />
      </Blob>
      <Gloss x={15.4} y={14.8} rx={2} ry={0.8} rot={0} o={0.85} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- mailbox */

const MAILBOX_BODY = 'M20 18.5 H44 C49.5 18.5 53 23 53 29 V45 C53 46.1 52.1 47 51 47 H20 Z';
const MAILBOX_DOOR = 'M8 30 C8 23.4 13.4 18.5 20 18.5 C26.6 18.5 32 23.4 32 30 V45 C32 46.1 31.1 47 30 47 H10 C8.9 47 8 46.1 8 45 Z';

export function MailboxSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Tube d="M30 46 V57" w={5.6} fill="#a8754a" />
      <Blob d={MAILBOX_BODY} fill="#8fc6ec" shade="#5aa6dc" off={[-1.4, -1.8]} />
      <g transform="rotate(-14 20 20)">
        <Blob d={rrect(12.5, 11, 16, 11, 2)} fill="#fff6e4" shade="#efe0c4" off={[-0.6, -0.8]} sw={2.2}>
          <path d="M12.5 11.5 L20.5 17 L28.5 11.5" fill="none" stroke="#d9c7a3" strokeWidth={1.4} strokeLinejoin="round" />
        </Blob>
      </g>
      <Blob d={MAILBOX_DOOR} fill="#b4dcf6" shade="#82c0ea" off={[-1, -1.4]}>
        <circle cx={27.5} cy={34} r={1.6} fill="#5aa6dc" />
      </Blob>
      <Line d="M45.5 33 V14" w={2.4} />
      <Blob d={rrect(45.5, 11.5, 10, 7, 1.8)} fill="#ff8fb0" shade="#e85d88" off={[-0.6, -0.8]} sw={2.2} />
      <Gloss x={14} y={27} rx={1.2} ry={3} rot={20} o={0.85} />
    </Sticker>
  );
}

/* ---------------------------------------------------------------- folders */

function Folder({ x, y, w, h, tab, fill, shade }: { x: number; y: number; w: number; h: number; tab: number; fill: string; shade: string }) {
  return (
    <>
      <Blob d={rrect(tab, y - 5, 13, 9, 3)} fill={fill} shade={shade} off={[-0.6, -0.8]} sw={2.2} />
      <Blob d={rrect(x, y, w, h, 4)} fill={fill} shade={shade} off={[-1.2, -1.6]} />
    </>
  );
}

export function FoldersSticker(p: StickerProps) {
  return (
    <Sticker {...p}>
      <Folder x={7} y={17} w={42} h={30} tab={9.5} fill="#c3a6f0" shade="#a587e0" />
      <Folder x={11} y={22} w={42} h={29} tab={27} fill="#ffe27a" shade="#f5c23a" />
      <Folder x={15} y={27} w={42} h={29} tab={42} fill="#8fc6ec" shade="#5aa6dc" />
      <Detail>
        <rect x={20.5} y={33} width={15} height={6} rx={1.6} fill="#fff8ec" stroke={INK} strokeWidth={1.2} />
      </Detail>
      <Gloss x={19.6} y={45.5} rx={1} ry={3.4} rot={0} o={0.7} />
    </Sticker>
  );
}

/** Keyed by emoji (habits.tsx drops variation selectors). */
export const MIND_ICONS = {
  '📖': { label: 'Book', Art: BookSticker },
  '✍️': { label: 'Writing', Art: PencilSticker },
  '🗒️': { label: 'Notepad', Art: NotepadSticker },
  '🎯': { label: 'Target', Art: TargetSticker },
  '🧠': { label: 'Brain', Art: BrainSticker },
  '🎨': { label: 'Paint palette', Art: PaletteSticker },
  '🎹': { label: 'Keyboard', Art: KeyboardSticker },
  '🎸': { label: 'Guitar', Art: GuitarSticker },
  '🌍': { label: 'Globe', Art: GlobeSticker },
  '💻': { label: 'Laptop', Art: LaptopSticker },
  '📬': { label: 'Mailbox', Art: MailboxSticker },
  '🗂️': { label: 'Folders', Art: FoldersSticker },
} as const;

