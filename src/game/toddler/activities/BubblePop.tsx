/** GAME 09 — Bubble Pop: big gentle bubbles float up; tap to pop. No countdown, no misses. */
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Bubble, Flower, Heart, Star } from '../art/nature';
import { sfx } from '../engine/audio';

const GOAL = 10;
const MAX_ON_SCREEN = 6;

interface B {
  id: number;
  x: number; // % from left
  y: number; // % from top (reduced motion only)
  size: number; // px
  dur: number; // s
  hue: number;
  inside: 'none' | 'star' | 'heart' | 'flower';
  popping: boolean;
}

export function BubblePop({ hintKey, onComplete, say, rand, settings }: ActivityProps) {
  const [bubbles, setBubbles] = useState<B[]>([]);
  const [popped, setPopped] = useState(0);
  const seq = useRef(0);
  const later = useTimers();
  const finished = popped >= GOAL;

  useEffect(() => {
    if (finished) return;
    const spawn = () => {
      setBubbles((list) => {
        if (list.filter((b) => !b.popping).length >= MAX_ON_SCREEN) return list;
        const id = (seq.current += 1);
        const insides: B['inside'][] = ['none', 'star', 'none', 'heart', 'none', 'flower'];
        const size = 96 + Math.round(rand() * 48);
        return [
          ...list,
          {
            id,
            x: rand() * 100,
            y: 8 + rand() * 60,
            size,
            dur: 7 + rand() * 3.5,
            hue: Math.round(rand() * 80),
            inside: insides[id % insides.length]!,
            popping: false,
          },
        ];
      });
    };
    spawn();
    const t = window.setInterval(spawn, 1000);
    return () => window.clearInterval(t);
  }, [finished, rand]);

  const pop = (id: number) => {
    setBubbles((list) => list.map((b) => (b.id === id ? { ...b, popping: true } : b)));
    sfx('toddler_bubble_pop', { pitch: 0.85 + rand() * 0.35, force: true });
    later(() => setBubbles((list) => list.filter((b) => b.id !== id)), 380);
    setPopped((p) => {
      const n = p + 1;
      if (n === GOAL) {
        say('Pop pop hooray!');
        later(() => sfx('toddler_big_celebrate'), 300);
        later(onComplete, 1200);
      }
      return n;
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div className="absolute inset-x-0 top-0 z-20 flex justify-center gap-1.5" role="img" aria-label={`${Math.min(popped, GOAL)} of ${GOAL} bubbles popped`}>
        {Array.from({ length: GOAL }, (_, i) => (
          <span
            key={i}
            className={clsx(
              'block size-5 rounded-full border-2 border-white/80 transition',
              i < popped ? 'ls-pop bg-[radial-gradient(circle_at_35%_30%,#fff,#9fd8ff_45%,#c9a7f0)]' : 'bg-white/30',
            )}
          />
        ))}
      </div>
      {bubbles.map((b) => {
        const content =
          b.inside === 'star' ? <Star size="100%" /> : b.inside === 'heart' ? <Heart size="100%" /> : b.inside === 'flower' ? <Flower size="100%" /> : null;
        // Keep the whole bubble on screen: x is a 0–100 share of the free width.
        const left = `calc((100% - ${b.size + 44}px) * ${(b.x / 100).toFixed(3)} + 22px)`;
        const outer: CSSProperties = settings.reducedMotion
          ? { left, top: `${b.y}%` }
          : { left, bottom: -b.size - 20, animation: `ls-rise ${b.dur}s linear forwards` };
        return (
          <div
            key={b.id}
            className="absolute z-10"
            style={outer}
            onAnimationEnd={(e) => {
              if (e.animationName === 'ls-rise') setBubbles((list) => list.filter((x) => x.id !== b.id));
            }}
          >
            <div style={settings.reducedMotion ? undefined : { animation: `ls-sway-x ${2.6 + (b.id % 3) * 0.5}s ease-in-out infinite` }}>
              <button
                type="button"
                aria-label="Bubble — tap to pop"
                disabled={b.popping}
                onPointerDown={() => !b.popping && pop(b.id)}
                className="relative block"
                style={{ width: b.size, height: b.size }}
              >
                {b.popping ? (
                  <span className="ls-pop absolute inset-0" aria-hidden>
                    {Array.from({ length: 8 }, (_, k) => {
                      const a = (k / 8) * Math.PI * 2;
                      return (
                        <span
                          key={k}
                          className="ls-confetti absolute top-1/2 left-1/2 block size-3 rounded-full bg-[#bfe6ff]"
                          style={{ '--cx': `${Math.cos(a) * 60}px`, '--cy': `${Math.sin(a) * 60}px`, '--cr': '0deg' } as CSSProperties}
                        />
                      );
                    })}
                  </span>
                ) : (
                  <>
                    <Bubble size="100%" hue={b.hue} />
                    {content && <span className="absolute inset-[30%] opacity-90">{content}</span>}
                  </>
                )}
              </button>
            </div>
          </div>
        );
      })}
      <HintHand playKey={hintKey} tap from={{ x: '46vw', y: '42vh' }} to={{ x: '46vw', y: '42vh' }} />
    </div>
  );
}
