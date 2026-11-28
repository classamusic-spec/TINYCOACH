/**
 * GAME 12 — Bedtime Sprout: tuck in, lights down, a soft lullaby, goodnight.
 * The scene dims gently and ends with an obvious big "goodnight" exit.
 */
import { useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { Fit, ProgressStars, useTimers } from './common';
import { BigButton, HintHand } from '../controls/kit';
import { Sprout } from '../art/Sprout';
import { Moon, Star } from '../art/nature';
import { Blanket, FlowerPot, Lamp } from '../art/things';
import { sfx } from '../engine/audio';

type Step = 'blanket' | 'lamp' | 'moon' | 'night';
const LULLABY = [4, 2, 0, 2, 4, 4, 4, 2, 2, 2, 4, 7, 7];

export function BedtimeSprout({ hintKey, onComplete, say }: ActivityProps) {
  const [step, setStep] = useState<Step>('blanket');
  const later = useTimers();
  const tucked = step !== 'blanket';
  const lampOn = step === 'blanket' || step === 'lamp';
  const asleep = step === 'night';

  const tuck = () => {
    if (step !== 'blanket') return;
    sfx('pet_leaf_rustle');
    setStep('lamp');
    say('Snug as a bug!');
  };
  const lights = () => {
    if (step !== 'lamp') return;
    sfx('ui_toggle_off');
    setStep('moon');
    say('Lights down low.');
  };
  const lullaby = () => {
    if (step !== 'moon') return;
    setStep('night');
    LULLABY.forEach((n, i) => later(() => sfx('toddler_music_note', { note: n, force: true, volume: 0.7 }), 300 + i * 560));
    later(() => sfx('ambient_sleep_soft'), 300 + LULLABY.length * 560);
    later(() => say('Goodnight, little sprout.'), 300 + LULLABY.length * 560 + 400);
  };

  const glow = (s: Step) => (step === s ? 'ls-ring ls-glow' : undefined);

  return (
    <div className="relative h-full w-full">
      <div aria-hidden className="pointer-events-none fixed inset-0 bg-[#0c1030] transition-opacity duration-[1600ms]" style={{ opacity: lampOn ? 0 : 0.42 }} />
      {!lampOn && (
        <div aria-hidden className="pointer-events-none fixed inset-0">
          {[
            [12, 14, 28],
            [80, 10, 22],
            [64, 26, 16],
            [26, 30, 14],
            [90, 34, 18],
          ].map(([x, y, s], i) => (
            <span key={i} className={clsx('ls-twinkle absolute block', `ls-delay-${(i % 3) + 1}`)} style={{ left: `${x}%`, top: `${y}%`, width: s }}>
              <Star size="100%" />
            </span>
          ))}
        </div>
      )}
      <ProgressStars total={3} done={step === 'blanket' ? 0 : step === 'lamp' ? 1 : step === 'moon' ? 2 : 3} className="absolute inset-x-0 top-0 z-10" />

      <button type="button" aria-label="The moon — tap for a lullaby" onClick={lullaby} className={clsx('absolute top-[8%] right-[6%] z-10 rounded-full', glow('moon'))}>
        <Fit w="min(26vw, 18vh, 150px)" className="ls-float">
          <Moon size="100%" />
        </Fit>
      </button>

      <button type="button" aria-label={lampOn ? 'Lamp — tap to turn it off' : 'Lamp is off'} onClick={lights} className={clsx('absolute bottom-[10%] left-[5%] z-10 rounded-[30%]', glow('lamp'))}>
        <Fit w="min(26vw, 18vh, 150px)">
          <Lamp size="100%" on={lampOn} />
        </Fit>
      </button>

      <div className="absolute bottom-[4%] left-1/2 flex -translate-x-1/2 flex-col items-center">
        <Fit w="min(48vw, 33vh, 270px)">
          <Sprout size="100%" expression={asleep ? 'sleepy' : tucked ? 'yawn' : 'idle'} />
        </Fit>
        <button
          type="button"
          aria-label={tucked ? 'Blanket' : 'Blanket — tap to tuck the sprout in'}
          onClick={tuck}
          className={clsx('absolute bottom-[30%] z-10 transition-all duration-700 ease-out', glow('blanket'))}
          style={{ transform: tucked ? 'translateY(0)' : 'translateY(65%) rotate(-6deg)' }}
        >
          <Fit w="min(56vw, 38vh, 320px)" ratio={2}>
            <Blanket size="100%" />
          </Fit>
        </button>
        <Fit w="min(46vw, 31vh, 260px)" ratio={100 / 60} className="-mt-[10%]">
          <FlowerPot size="100%" />
        </Fit>
      </div>

      {asleep && (
        <div className="absolute right-[6%] bottom-[8%] z-20 ls-pop" style={{ animationDelay: '7s' }}>
          <BigButton label="Goodnight — all done" onClick={onComplete} size={104} tone="sun" className="ls-ring">
            <span className="block w-16">
              <Moon size="100%" />
            </span>
          </BigButton>
        </div>
      )}

      <HintHand playKey={hintKey} tap from={{ x: '50vw', y: '64vh' }} to={{ x: '50vw', y: '64vh' }} />
    </div>
  );
}
