/** GAME 01 — Water the Sprout: drag (or tap) the watering can; the sprout grows and blooms. */
import { useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { growAfterPour, GROWTH_STAGES } from './logic';
import { Fit, ProgressStars, SIZE, useTimers } from './common';
import { HintHand, useDragOrTap } from '../controls/kit';
import { Sprout, type SproutExpression } from '../art/Sprout';
import { Drop, Flower } from '../art/nature';
import { FlowerPot, WateringCan } from '../art/things';
import { sfx } from '../engine/audio';

const FACES: SproutExpression[] = ['sleepy', 'idle', 'happy', 'excited'];
const LINES = ['', 'Yum! More water please!', 'Almost there!', 'Look! A flower!'];

export function WaterSprout({ hintKey, onComplete, say }: ActivityProps) {
  const [stage, setStage] = useState(0);
  const [pouring, setPouring] = useState(false);
  const later = useTimers();
  const done = stage >= GROWTH_STAGES;

  const pour = () => {
    if (pouring || done) return;
    setPouring(true);
    sfx('toddler_water_splash');
    later(() => {
      const next = growAfterPour(stage);
      setStage(next);
      setPouring(false);
      if (next >= GROWTH_STAGES) {
        sfx('toddler_big_celebrate');
        say(LINES[3]!);
        later(onComplete, 1500);
      } else {
        sfx('pet_happy_chime');
        say(LINES[next]!);
      }
    }, 1400);
  };

  const drag = useDragOrTap({
    disabled: pouring || done,
    onDrop: (id) => {
      if (id === 'plant') {
        pour();
        return true;
      }
      return false;
    },
    onTap: pour,
  });

  return (
    <div className="relative h-full w-full">
      <ProgressStars total={GROWTH_STAGES} done={stage} className="absolute inset-x-0 top-0" />

      {!pouring && !done && (
        <button
          type="button"
          aria-label="Watering can — drag it to the sprout, or tap it"
          className="absolute top-[10%] left-[6%] z-20"
          {...drag.handlers}
          style={drag.style}
        >
          <Fit w={SIZE.big}>
            <WateringCan size="100%" />
          </Fit>
        </button>
      )}

      <div
        data-drop-id="plant"
        className="absolute inset-x-0 bottom-[4%] mx-auto flex w-fit flex-col items-center"
        aria-label="The sprout in its pot"
        role="img"
      >
        <div className={clsx('relative transition-transform duration-700', stage >= 2 ? 'scale-100' : 'scale-0')} style={{ height: 0 }}>
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full">
            <Fit w={stage >= 3 ? 'min(22vw, 15vh, 120px)' : 'min(12vw, 8vh, 64px)'} className="transition-all duration-700">
              <Flower size="100%" petal="#F7A8BE" petalDark="#C8566E" open={stage >= 3 ? 1 : 0.5} face={stage >= 3} stem />
            </Fit>
          </div>
        </div>
        <Fit w="min(60vw, 36vh, 300px)" className={clsx(pouring && 'ls-wiggle')}>
          <Sprout size="100%" expression={FACES[stage]!} />
        </Fit>
        <Fit w="min(49vw, 29.5vh, 246px)" ratio={100 / 60} className="-mt-[12%]">
          <FlowerPot size="100%" />
        </Fit>
      </div>

      {pouring && (
        <div className="pointer-events-none absolute bottom-[42%] left-1/2 z-20 -translate-x-[95%]">
          <Fit w={SIZE.big} style={{ transform: 'rotate(28deg)' }}>
            <WateringCan size="100%" />
          </Fit>
          <div className="absolute top-[28%] right-[-18%] w-[60%]">
            {[0, 1, 2, 3, 4].map((i) => (
              <span key={i} className="ls-drop-fall absolute block w-5" style={{ left: `${i * 18}%`, animationDelay: `${i * 0.16}s` }}>
                <Drop size="100%" />
              </span>
            ))}
          </div>
        </div>
      )}

      <HintHand playKey={hintKey} from={{ x: '18vw', y: '20vh' }} to={{ x: '48vw', y: '52vh' }} />
    </div>
  );
}
