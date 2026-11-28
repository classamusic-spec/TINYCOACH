/**
 * GAME 10 — Match the Feeling: find Bun's face that feels like Sprout's.
 * Teaches feeling words. Nothing about the child's own feelings is asked or stored.
 */
import { useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { FEELINGS, makeFeelingRound, type Feeling, type FeelingRound } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Sprout, type SproutExpression } from '../art/Sprout';
import { Bun } from '../art/animals';
import { sfx } from '../engine/audio';

const ROUNDS = 4;
const SPROUT_FACE: Record<Feeling, SproutExpression> = {
  happy: 'happy',
  sad: 'sad',
  surprised: 'surprised',
  sleepy: 'sleepy',
  silly: 'silly',
  grumpy: 'grumpy',
};
const word = (f: Feeling) => FEELINGS.find((x) => x.id === f)!;

export function MatchFeeling({ hintKey, onComplete, say, rand }: ActivityProps) {
  const [round, setRound] = useState(0);
  const [current, setCurrent] = useState<FeelingRound>(() => makeFeelingRound(rand, 3));
  const [solved, setSolved] = useState(false);
  const [misses, setMisses] = useState(0);
  const [hop, setHop] = useState<Record<string, number>>({});
  const later = useTimers();

  const choose = (f: Feeling) => {
    if (solved) return;
    setHop((h) => ({ ...h, [f]: (h[f] ?? 0) + 1 }));
    if (f === current.target) {
      setSolved(true);
      sfx('toddler_memory_match');
      say(word(f).line);
      later(() => {
        if (round + 1 >= ROUNDS) {
          onComplete();
          return;
        }
        setRound((r) => r + 1);
        setCurrent((c) => makeFeelingRound(rand, 3, c.target));
        setSolved(false);
        setMisses(0);
      }, 2000);
    } else {
      sfx('toddler_big_tap');
      say(`That one is ${word(f).word.toLowerCase()}.`);
      setMisses((m) => m + 1);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      <ProgressStars total={ROUNDS} done={round + (solved ? 1 : 0)} />
      <div className="relative flex flex-col items-center">
        <div className="rounded-[2.6rem] bg-white/70 p-3 shadow-[0_10px_0_rgba(0,0,0,0.04),0_20px_40px_-20px_rgba(30,60,40,0.5)]">
          <Fit w="min(40vw, 25vh, 210px)" key={`${round}`} className="ls-pop">
            <Sprout size="100%" expression={SPROUT_FACE[current.target]} bounce={false} />
          </Fit>
        </div>
        <span
          className={clsx(
            'mt-3 min-h-11 rounded-full px-5 py-1.5 text-2xl font-semibold text-[#2f5e3a] transition',
            solved ? 'ls-pop bg-white/90 shadow' : 'opacity-0',
          )}
          aria-live="polite"
        >
          {solved ? word(current.target).word : ' '}
        </span>
      </div>
      <div className="flex flex-wrap items-end justify-center gap-[2.5vw] px-3 pb-2">
        {current.options.map((f) => (
          <button
            key={`${round}-${f}`}
            type="button"
            aria-label={`Bun looks ${word(f).word.toLowerCase()}`}
            onClick={() => choose(f)}
            className={clsx(
              'ls-tap rounded-[2rem] bg-white/60 p-1.5',
              solved && f === current.target && 'ls-glow bg-white/90',
              !solved && misses >= 2 && f === current.target && 'ls-glow',
            )}
          >
            <Fit key={hop[f] ?? 0} w="min(24vw, 17vh, 150px)" className={hop[f] ? 'ls-hop' : undefined}>
              <Bun size="100%" feeling={f} />
            </Fit>
          </button>
        ))}
      </div>
      <HintHand playKey={hintKey} from={{ x: '48vw', y: '26vh' }} to={{ x: '48vw', y: '62vh' }} />
    </div>
  );
}
