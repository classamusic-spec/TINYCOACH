/** GAME 03 — Color Match: balloons go in the basket with the same color AND pattern. No time pressure. */
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { colorDef, isColorMatch, makeColorRound, type ColorId, type ColorItem } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand, useDragOrTap } from '../controls/kit';
import { Balloon, Basket } from '../art/things';
import { sfx } from '../engine/audio';

function DraggableBalloon({
  item,
  selected,
  wiggle,
  onTry,
  onSelect,
}: {
  item: ColorItem;
  selected: boolean;
  wiggle: number;
  onTry: (item: ColorItem, target: ColorId) => boolean;
  onSelect: (item: ColorItem) => void;
}) {
  const c = colorDef(item.color);
  const drag = useDragOrTap({
    onDrop: (id) => (id ? onTry(item, id as ColorId) : false),
    onTap: () => onSelect(item),
  });
  return (
    <button
      type="button"
      aria-label={`${c.name} balloon with a ${c.icon}`}
      aria-pressed={selected}
      {...drag.handlers}
      style={drag.style}
      className="relative"
    >
      <Fit
        w="min(27vw, 17vh, 140px)"
        key={wiggle}
        className={clsx('transition-transform duration-300', selected && '-translate-y-3 ls-glow', wiggle > 0 && 'ls-wiggle', !selected && 'ls-float')}
        style={{ animationDelay: `${(item.id.charCodeAt(item.id.length - 1) % 4) * 0.4}s` }}
      >
        <Balloon size="100%" color={c} />
      </Fit>
    </button>
  );
}

export function ColorMatch({ hintKey, onComplete, say, rand }: ActivityProps) {
  const round = useMemo(() => makeColorRound(rand, 3, 4), [rand]);
  const [placed, setPlaced] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [misses, setMisses] = useState<Record<string, number>>({});
  const [wiggles, setWiggles] = useState<Record<string, number>>({});
  const [bump, setBump] = useState<Record<string, number>>({});
  const later = useTimers();

  const remaining = round.items.filter((i) => !placed.includes(i.id));
  const hintColor = remaining.find((i) => (misses[i.id] ?? 0) >= 2)?.color ?? null;

  const attempt = (item: ColorItem, target: ColorId): boolean => {
    if (placed.includes(item.id)) return false;
    if (isColorMatch(item, target)) {
      const next = [...placed, item.id];
      setPlaced(next);
      setSelected(null);
      setBump((b) => ({ ...b, [target]: (b[target] ?? 0) + 1 }));
      sfx('toddler_color_match');
      say(`${colorDef(target).name[0]!.toUpperCase()}${colorDef(target).name.slice(1)}!`);
      if (next.length === round.items.length) later(onComplete, 900);
      return true;
    }
    setMisses((m) => ({ ...m, [item.id]: (m[item.id] ?? 0) + 1 }));
    setWiggles((w) => ({ ...w, [item.id]: (w[item.id] ?? 0) + 1 }));
    return false;
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      <ProgressStars total={round.items.length} done={placed.length} />
      <div className="flex max-w-[640px] flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4">
        {remaining.map((item) => (
          <DraggableBalloon
            key={item.id}
            item={item}
            selected={selected === item.id}
            wiggle={wiggles[item.id] ?? 0}
            onTry={attempt}
            onSelect={(it) => {
              sfx('toddler_big_tap');
              setSelected((s) => (s === it.id ? null : it.id));
            }}
          />
        ))}
      </div>
      <div className="flex w-full max-w-[720px] items-end justify-around px-2 pb-2">
        {round.targets.map((t) => {
          const c = colorDef(t);
          const count = round.items.filter((i) => i.color === t && placed.includes(i.id)).length;
          return (
            <button
              key={t}
              type="button"
              data-drop-id={t}
              aria-label={`${c.name} basket with a ${c.icon}`}
              onClick={() => {
                const item = round.items.find((i) => i.id === selected);
                if (item) attempt(item, t);
                else sfx('toddler_big_tap');
              }}
              className={clsx('relative rounded-[30%]', hintColor === t && 'ls-glow')}
            >
              {count > 0 && (
                <div className="pointer-events-none absolute -top-[38%] left-1/2 flex -translate-x-1/2">
                  {Array.from({ length: count }, (_, k) => (
                    <Fit key={k} w="min(11vw, 7vh, 60px)" className="-mx-2 ls-pop">
                      <Balloon size="100%" color={c} />
                    </Fit>
                  ))}
                </div>
              )}
              <Fit w="min(28vw, 18vh, 160px)" key={bump[t] ?? 0} className={bump[t] ? 'ls-hop' : undefined}>
                <Basket size="100%" color={c} />
              </Fit>
            </button>
          );
        })}
      </div>
      <HintHand playKey={hintKey} from={{ x: '32vw', y: '24vh' }} to={{ x: '20vw', y: '62vh' }} />
    </div>
  );
}
