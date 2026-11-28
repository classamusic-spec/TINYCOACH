/** GAME 02 — Sunshine Maker: tap the clouds away, tap the sun, the garden lights up. */
import { useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { Fit, SIZE, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Sprout } from '../art/Sprout';
import { Cloud, Flower, Sun } from '../art/nature';
import { sfx } from '../engine/audio';

const CLOUDS = [
  { id: 0, left: '6%', top: '2%', dir: -1 },
  { id: 1, left: '34%', top: '10%', dir: 1 },
  { id: 2, left: '58%', top: '0%', dir: 1 },
];

const FLOWERS = [
  { left: '6%', petal: '#F7A8BE', dark: '#C8566E' },
  { left: '20%', petal: '#FFF2B8', dark: '#D9A21A' },
  { left: '72%', petal: '#BFD8FF', dark: '#4F7FD0' },
  { left: '86%', petal: '#FFC9A6', dark: '#D9774A' },
];

export function SunshineMaker({ hintKey, onComplete, say }: ActivityProps) {
  const [gone, setGone] = useState<number[]>([]);
  const [shining, setShining] = useState(false);
  const later = useTimers();
  const cloudsLeft = CLOUDS.length - gone.length;
  const sunReady = cloudsLeft === 0 && !shining;

  const blow = (id: number) => {
    if (gone.includes(id)) return;
    sfx('toddler_big_tap', { pitch: 0.9 + gone.length * 0.08 });
    setGone((g) => [...g, id]);
    if (gone.length + 1 === CLOUDS.length) say('Now tap the sun!');
  };

  const shine = () => {
    if (!sunReady) return;
    setShining(true);
    sfx('pet_sunlight');
    say('Hello, sunshine!');
    later(() => sfx('toddler_big_celebrate'), 900);
    later(onComplete, 2200);
  };

  const grey = shining ? 0 : 0.5 * (cloudsLeft / CLOUDS.length) + 0.12;

  return (
    <div className="relative h-full w-full">
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 bg-[#8d97ab] transition-opacity duration-1000"
        style={{ opacity: grey }}
      />
      {shining && (
        <div aria-hidden className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(255,236,150,0.85),rgba(255,236,150,0)_60%)]" />
      )}

      <button
        type="button"
        aria-label={sunReady ? 'The sun — tap it!' : 'The sun, hiding behind clouds'}
        onClick={shine}
        className={clsx('absolute top-[2%] left-1/2 z-0 -translate-x-1/2 rounded-full', sunReady && 'ls-ring ls-glow')}
      >
        <Fit w={SIZE.big}>
          <Sun size="100%" beaming={shining} />
        </Fit>
      </button>

      {CLOUDS.map((c) => {
        const isGone = gone.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            aria-label="A cloud — tap to blow it away"
            disabled={isGone}
            onClick={() => blow(c.id)}
            className="absolute z-10 transition-transform duration-[1200ms] ease-in"
            style={{ left: c.left, top: c.top, transform: isGone ? `translateX(${c.dir * 130}vw)` : 'none' }}
          >
            <Fit w="min(44vw, 30vh, 260px)" ratio={120 / 80} className="ls-float">
              <Cloud size="100%" face sleepy grey={!shining} />
            </Fit>
          </button>
        );
      })}

      {shining && (
        <div aria-hidden className="pointer-events-none absolute top-[12%] left-1/2 h-[70%] w-[70%] -translate-x-1/2">
          {[-24, -8, 8, 24].map((a) => (
            <span
              key={a}
              className="ls-pop absolute top-0 left-1/2 block h-full w-[18%] origin-top bg-[linear-gradient(180deg,rgba(255,226,122,0.7),rgba(255,226,122,0))] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]"
              style={{ transform: `translateX(-50%) rotate(${a}deg)` }}
            />
          ))}
        </div>
      )}

      <div className="absolute inset-x-0 bottom-[3%] flex items-end justify-center">
        {FLOWERS.map((f, i) => (
          <div key={i} className="absolute bottom-0" style={{ left: f.left }}>
            <Fit w={SIZE.small} className="transition-transform duration-1000" style={{ transform: `scale(${shining ? 1 : 0.7})` }}>
              <Flower size="100%" petal={f.petal} petalDark={f.dark} open={shining ? 1 : 0.55} stem face={shining} />
            </Fit>
          </div>
        ))}
        <Fit w={SIZE.hero}>
          <Sprout size="100%" expression={shining ? 'excited' : cloudsLeft === 0 ? 'curious' : 'sleepy'} />
        </Fit>
      </div>

      <HintHand playKey={hintKey} tap from={{ x: '22vw', y: '12vh' }} to={{ x: '22vw', y: '12vh' }} />
    </div>
  );
}
