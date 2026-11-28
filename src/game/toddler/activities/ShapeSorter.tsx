/** GAME 04 — Shape Sorter: drag (or tap-then-tap) each shape into its hole. */
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { canPlace, makeShapeRound, type ShapeKind } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand, useDragOrTap } from '../controls/kit';
import { ShapeArt } from '../art/shapes';
import { sfx } from '../engine/audio';

const NAMES: Record<ShapeKind, string> = { circle: 'Circle', square: 'Square', triangle: 'Triangle', star: 'Star' };

function Piece({
  kind,
  selected,
  wiggle,
  onTry,
  onSelect,
}: {
  kind: ShapeKind;
  selected: boolean;
  wiggle: number;
  onTry: (piece: ShapeKind, hole: ShapeKind) => boolean;
  onSelect: (k: ShapeKind) => void;
}) {
  const drag = useDragOrTap({ onDrop: (id) => (id ? onTry(kind, id as ShapeKind) : false), onTap: () => onSelect(kind) });
  return (
    <button type="button" aria-label={`${NAMES[kind]} shape`} aria-pressed={selected} {...drag.handlers} style={drag.style}>
      <Fit
        key={wiggle}
        w="min(21vw, 14vh, 118px)"
        className={clsx('transition-transform', selected && '-translate-y-3 ls-glow', wiggle > 0 && 'ls-wiggle')}
      >
        <ShapeArt size="100%" kind={kind} />
      </Fit>
    </button>
  );
}

export function ShapeSorter({ hintKey, onComplete, say, rand }: ActivityProps) {
  const round = useMemo(() => makeShapeRound(rand), [rand]);
  const [placed, setPlaced] = useState<ShapeKind[]>([]);
  const [selected, setSelected] = useState<ShapeKind | null>(null);
  const [misses, setMisses] = useState<Partial<Record<ShapeKind, number>>>({});
  const later = useTimers();

  const hintHole = round.pieces.find((p) => !placed.includes(p) && (misses[p] ?? 0) >= 2) ?? null;

  const attempt = (piece: ShapeKind, hole: ShapeKind): boolean => {
    if (placed.includes(piece)) return false;
    if (canPlace(piece, hole)) {
      const next = [...placed, piece];
      setPlaced(next);
      setSelected(null);
      sfx('toddler_shape_match');
      say(`${NAMES[piece]}!`);
      if (next.length === round.pieces.length) later(onComplete, 900);
      return true;
    }
    setMisses((m) => ({ ...m, [piece]: (m[piece] ?? 0) + 1 }));
    return false;
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      <ProgressStars total={round.pieces.length} done={placed.length} />
      <div
        className="mx-4 grid w-[min(92vw,640px)] grid-cols-2 gap-[min(4vw,24px)] rounded-[2.2rem] border-[6px] border-[#8A5A2B] bg-[linear-gradient(180deg,#F3C98E,#D99A5A)] p-[min(4vw,24px)] shadow-[0_10px_0_#6E4524,0_24px_40px_-16px_rgba(60,30,10,0.55)] sm:grid-cols-4"
        role="group"
        aria-label="Shape sorter box"
      >
        {round.holes.map((h) => {
          const filled = placed.includes(h);
          return (
            <button
              key={h}
              type="button"
              data-drop-id={h}
              aria-label={filled ? `${NAMES[h]} hole, filled` : `${NAMES[h]} hole`}
              onClick={() => (selected ? attempt(selected, h) : sfx('toddler_big_tap'))}
              className="relative mx-auto grid place-items-center"
            >
              <Fit w="min(30vw, 16vh, 128px)">
                <ShapeArt size="100%" kind={h} hole glow={hintHole === h} />
                {filled && (
                  <div className="ls-pop absolute inset-[9%]">
                    <ShapeArt size="100%" kind={h} />
                  </div>
                )}
              </Fit>
            </button>
          );
        })}
      </div>
      <div className="flex min-h-[18vh] flex-wrap items-center justify-center gap-4 px-4 pb-2">
        {round.pieces
          .filter((p) => !placed.includes(p))
          .map((p) => (
            <Piece
              key={p}
              kind={p}
              selected={selected === p}
              wiggle={misses[p] ?? 0}
              onTry={attempt}
              onSelect={(k) => {
                sfx('toddler_big_tap');
                setSelected((s) => (s === k ? null : k));
              }}
            />
          ))}
      </div>
      <HintHand playKey={hintKey} from={{ x: '30vw', y: '64vh' }} to={{ x: '28vw', y: '26vh' }} />
    </div>
  );
}
