/** GAME 11 — Garden Memory: flip two cards to find matching pairs (starts with 2 pairs). */
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { closeMismatch, flipCard, isDeckSolved, makeDeck, type MemoryFace } from './logic';
import { Fit, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Butterfly, Flower, Ladybug, Leaf, Moon, Mushroom, Star, Sun } from '../art/nature';
import { CardBack } from '../art/things';
import { sfx } from '../engine/audio';

function Face({ face }: { face: MemoryFace }) {
  switch (face) {
    case 'flower':
      return <Flower size="100%" face />;
    case 'mushroom':
      return <Mushroom size="100%" />;
    case 'ladybug':
      return <Ladybug size="100%" />;
    case 'leaf':
      return <Leaf size="100%" />;
    case 'moon':
      return <Moon size="100%" />;
    case 'star':
      return <Star size="100%" face />;
    case 'butterfly':
      return <Butterfly size="100%" />;
    case 'sun':
      return <Sun size="100%" />;
  }
}

const NAMES: Record<MemoryFace, string> = {
  flower: 'Flower',
  mushroom: 'Mushroom',
  ladybug: 'Ladybug',
  leaf: 'Leaf',
  moon: 'Moon',
  star: 'Star',
  butterfly: 'Butterfly',
  sun: 'Sun',
};

export function GardenMemory({ hintKey, onComplete, say, rand, settings }: ActivityProps) {
  const initial = useMemo(() => makeDeck(rand, settings.memoryPairs), [rand, settings.memoryPairs]);
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const later = useTimers();
  const cols = state.cards.length / 2;
  const cardW = cols >= 4 ? 'min(20vw, 24vh, 150px)' : cols === 3 ? 'min(26vw, 26vh, 160px)' : 'min(34vw, 27vh, 170px)';

  const tap = (i: number) => {
    if (busy) return;
    const { state: next, outcome } = flipCard(state, i);
    if (outcome === 'ignored') return;
    setState(next);
    sfx('toddler_big_tap');
    if (outcome === 'match') {
      const face = next.cards[i]!.face;
      later(() => {
        sfx('toddler_memory_match');
        say(`${NAMES[face]}! A match!`);
      }, 350);
      if (isDeckSolved(next)) later(onComplete, 1400);
    } else if (outcome === 'mismatch') {
      setBusy(true);
      later(() => {
        setState((s) => closeMismatch(s));
        setBusy(false);
      }, 1200);
    }
  };

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <div className="grid gap-[min(3vw,18px)]" style={{ gridTemplateColumns: `repeat(${cols}, auto)` }} role="group" aria-label="Memory cards">
        {state.cards.map((c, i) => {
          const up = c.matched || state.open.includes(i);
          return (
            <button
              key={c.id}
              type="button"
              aria-label={up ? NAMES[c.face] : 'Face-down card'}
              onClick={() => tap(i)}
              className={clsx('ls-tap [perspective:900px]', c.matched && 'ls-glow')}
              style={{ width: cardW, aspectRatio: '0.8' }}
            >
              <div
                className="relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d]"
                style={{ transform: up ? 'rotateY(180deg)' : 'none' }}
              >
                <div className="absolute inset-0 [backface-visibility:hidden]">
                  <CardBack size="100%" />
                </div>
                <div className="absolute inset-0 grid place-items-center rounded-[18%] border-4 border-[#7F68D6] bg-[linear-gradient(180deg,#ffffff,#f3eefe)] [backface-visibility:hidden] [transform:rotateY(180deg)]">
                  <Fit w="72%">
                    <Face face={c.face} />
                  </Fit>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      <HintHand playKey={hintKey} tap from={{ x: '36vw', y: '34vh' }} to={{ x: '36vw', y: '34vh' }} />
    </div>
  );
}
