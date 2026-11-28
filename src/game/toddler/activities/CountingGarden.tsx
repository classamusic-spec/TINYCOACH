/**
 * GAME 06 — Counting Garden: tap each thing to count it out loud, then pick
 * the number (numeral + dots). Starts 1–3; parents can raise the max to 5 or 10.
 */
import { useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { makeCountingRound, type CountingRound, type CountThing } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Flower, Ladybug, Star } from '../art/nature';
import { NUMBER_WORDS } from '../engine/gate';
import { sfx } from '../engine/audio';

const ROUNDS = 3;

function Thing({ kind, i }: { kind: CountThing; i: number }) {
  const petals = ['#F7A8BE', '#FFF2B8', '#BFD8FF', '#FFC9A6', '#DCCBF5'];
  const darks = ['#C8566E', '#D9A21A', '#4F7FD0', '#D9774A', '#6B49A8'];
  if (kind === 'ladybug') return <Ladybug size="100%" />;
  if (kind === 'star') return <Star size="100%" face />;
  return <Flower size="100%" petal={petals[i % 5]} petalDark={darks[i % 5]} face open={1.2} />;
}

function Dots({ n }: { n: number }) {
  return (
    <span className="flex max-w-[3.6rem] flex-wrap justify-center gap-0.5" aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="block size-2 rounded-full bg-[#2f5e3a]/70" />
      ))}
    </span>
  );
}

export function CountingGarden({ hintKey, onComplete, say, rand, settings }: ActivityProps) {
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState<CountingRound>(() => makeCountingRound(rand, settings.countingMax));
  const [counted, setCounted] = useState<number[]>([]);
  const [pulse, setPulse] = useState(0);
  const [solved, setSolved] = useState(false);
  const later = useTimers();
  const thingSize = current.count > 6 ? 'min(17vw, 11vh, 96px)' : current.count > 3 ? 'min(22vw, 15vh, 128px)' : 'min(28vw, 19vh, 160px)';

  const countTap = (i: number) => {
    if (counted.includes(i) || solved) return;
    const next = [...counted, i];
    setCounted(next);
    sfx('toddler_big_tap', { pitch: 0.9 + next.length * 0.06 });
    say(NUMBER_WORDS[next.length]!);
  };

  const countTogether = () => {
    setCounted([]);
    for (let k = 0; k < current.count; k += 1) {
      later(() => {
        setCounted((c) => [...c, k]);
        sfx('toddler_big_tap', { pitch: 0.9 + (k + 1) * 0.06 });
        say(NUMBER_WORDS[k + 1]!);
      }, 500 + k * 650);
    }
  };

  const choose = (n: number) => {
    if (solved) return;
    if (n === current.count) {
      setSolved(true);
      sfx('toddler_count_success');
      say(`${NUMBER_WORDS[n]![0]!.toUpperCase()}${NUMBER_WORDS[n]!.slice(1)}!`);
      later(() => {
        if (round + 1 >= ROUNDS) {
          onComplete();
          return;
        }
        setRound((r) => r + 1);
        setCurrent((c) => makeCountingRound(rand, settings.countingMax, c.count));
        setCounted([]);
        setSolved(false);
      }, 1400);
    } else {
      setPulse((p) => p + 1);
      say('Let’s count together!');
      countTogether();
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      <ProgressStars total={ROUNDS} done={round + (solved ? 1 : 0)} />
      <div
        key={`${round}-${pulse}`}
        className="flex w-[min(94vw,820px)] flex-wrap items-center justify-center gap-3 rounded-[2.4rem] border-[5px] border-[#6E4524] bg-[linear-gradient(180deg,#c48a58_0%,#a2683b_55%,#8a5530_100%)] px-4 py-5 shadow-[inset_0_8px_0_rgba(255,255,255,0.18),0_10px_0_#5e3a1e,0_22px_36px_-18px_rgba(60,30,10,0.6)]"
        role="group"
        aria-label={`Garden bed with ${current.count} ${current.thing}${current.count === 1 ? '' : 's'}`}
      >
        {Array.from({ length: current.count }, (_, i) => {
          const order = counted.indexOf(i);
          return (
            <button
              key={i}
              type="button"
              aria-label={order >= 0 ? `Counted ${order + 1}` : 'Tap to count'}
              onClick={() => countTap(i)}
              className={clsx('ls-tap relative', order >= 0 && 'ls-hop')}
            >
              <Fit w={thingSize}>
                <Thing kind={current.thing} i={i} />
              </Fit>
              {order >= 0 && (
                <span className="ls-pop absolute -top-2 -right-2 grid size-11 place-items-center rounded-full bg-[#FFD23F] text-xl font-bold text-[#5a3d05] shadow-[0_3px_0_#C48A12]">
                  {order + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-4 pb-2">
        {current.options.map((n) => (
          <button
            key={`${round}-${n}`}
            type="button"
            aria-label={`${n}`}
            onClick={() => choose(n)}
            className={clsx(
              'ls-tap flex size-[5.6rem] flex-col items-center justify-center gap-1 rounded-[1.8rem] bg-[linear-gradient(180deg,#fffdf6,#f3e7cf)] shadow-[0_6px_0_#d9c7a3,0_14px_22px_-12px_rgba(60,40,10,0.45)] ring-4 ring-white/70',
              solved && n === current.count && 'ls-glow bg-[linear-gradient(180deg,#e9fbd8,#bfe8a0)]',
            )}
          >
            <span className="text-4xl leading-none font-bold text-[#2f5e3a]">{n}</span>
            <Dots n={n} />
          </button>
        ))}
      </div>
      <HintHand playKey={hintKey} tap from={{ x: '44vw', y: '34vh' }} to={{ x: '44vw', y: '34vh' }} />
    </div>
  );
}
