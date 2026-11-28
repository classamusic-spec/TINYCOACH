/**
 * GAME 05 — Animal Sounds: tap each friend to hear hello, then a simple
 * "who says this?" match (the sound plays AND a silhouette shows, so it works muted too).
 */
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { ANIMALS, makeAnimalRounds, type AnimalId } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Animal } from '../art/animals';
import { sfx } from '../engine/audio';
import type { SoundEventKey } from '@/sound/soundEvents';

const SOUND: Record<AnimalId, SoundEventKey> = {
  bird: 'toddler_animal_bird',
  cat: 'toddler_animal_cat',
  dog: 'toddler_animal_dog',
  frog: 'toddler_animal_frog',
};
const ROUNDS = 3;

export function AnimalSounds({ hintKey, onComplete, say, rand }: ActivityProps) {
  const [heard, setHeard] = useState<AnimalId[]>([]);
  const [phase, setPhase] = useState<'explore' | 'quiz'>('explore');
  const targets = useMemo(() => makeAnimalRounds(rand, ROUNDS), [rand]);
  const [round, setRound] = useState(0);
  const [hop, setHop] = useState<Record<string, number>>({});
  const [misses, setMisses] = useState(0);
  const later = useTimers();
  const target = targets[round];

  const voice = (id: AnimalId) => {
    const a = ANIMALS.find((x) => x.id === id)!;
    sfx(SOUND[id], { force: true });
    later(() => say(`${a.name} says ${a.says}`), 500);
  };

  const ask = (id: AnimalId) => {
    sfx(SOUND[id], { force: true });
    later(() => say('Who says that?'), 700);
  };

  useEffect(() => {
    if (phase === 'quiz' && target) later(() => ask(target), 700);
  }, [phase, round]); // eslint-disable-line react-hooks/exhaustive-deps

  const tap = (id: AnimalId) => {
    setHop((h) => ({ ...h, [id]: (h[id] ?? 0) + 1 }));
    if (phase === 'explore') {
      voice(id);
      if (!heard.includes(id)) {
        const next = [...heard, id];
        setHeard(next);
        if (next.length === ANIMALS.length) later(() => setPhase('quiz'), 1800);
      }
      return;
    }
    if (!target) return;
    if (id === target) {
      sfx('toddler_big_celebrate');
      say('Yes!');
      setMisses(0);
      if (round + 1 >= ROUNDS) later(onComplete, 1000);
      else later(() => setRound((r) => r + 1), 1300);
    } else {
      voice(id);
      setMisses((m) => m + 1);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      {phase === 'explore' ? (
        <ProgressStars total={ANIMALS.length} done={heard.length} />
      ) : (
        <div className="flex flex-col items-center gap-2">
          <ProgressStars total={ROUNDS} done={round} />
          <button
            type="button"
            aria-label="Play the animal sound again"
            onClick={() => target && ask(target)}
            className="ls-tap relative grid place-items-center rounded-[2rem] bg-white/85 px-6 py-3 shadow-[0_8px_0_#d6e6cf,0_18px_30px_-16px_rgba(30,60,30,0.5)]"
          >
            <div className="flex items-center gap-3">
              <svg width={44} height={44} viewBox="0 0 48 48" aria-hidden>
                <path d="M8 18h8l10-8v28l-10-8H8z" fill="#FFD23F" stroke="#C48A12" strokeWidth={3} strokeLinejoin="round" />
                <path d="M32 16c4 4 4 12 0 16M37 11c7 7 7 19 0 26" stroke="#4FB3E8" strokeWidth={3.5} strokeLinecap="round" fill="none" />
              </svg>
              {target && (
                <Fit w="min(18vw, 12vh, 96px)" style={{ filter: 'brightness(0) opacity(0.32)' }}>
                  <Animal id={target} size="100%" />
                </Fit>
              )}
            </div>
          </button>
        </div>
      )}
      <div className="grid w-[min(94vw,760px)] grid-cols-2 place-items-center gap-[2vh] px-3 pb-2 sm:grid-cols-4">
        {ANIMALS.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-label={a.name}
            onClick={() => tap(a.id)}
            className={clsx(
              'ls-tap relative grid place-items-center rounded-[2.2rem] bg-white/55 p-2 shadow-[inset_0_-6px_0_rgba(0,0,0,0.05)]',
              phase === 'quiz' && misses >= 2 && a.id === target && 'ls-glow',
            )}
          >
            <Fit key={hop[a.id] ?? 0} w="min(37vw, 23vh, 180px)" className={hop[a.id] ? 'ls-hop' : undefined}>
              <Animal id={a.id} size="100%" />
            </Fit>
            {phase === 'explore' && heard.includes(a.id) && (
              <span className="absolute top-1 right-2 text-2xl" aria-hidden>
                ♪
              </span>
            )}
          </button>
        ))}
      </div>
      <HintHand playKey={phase === 'explore' ? hintKey : 0} tap from={{ x: '24vw', y: '38vh' }} to={{ x: '24vw', y: '38vh' }} />
    </div>
  );
}
