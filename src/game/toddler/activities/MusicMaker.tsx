/**
 * GAME 08 — Little Music Maker: tap flowers to play gentle original notes.
 * Froggy sings a tiny tune; echo it back. Wrong notes just mean "listen again".
 * No recording, no microphone.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import clsx from 'clsx';
import type { ActivityProps } from './types';
import { checkEcho, makePattern, MUSIC_FLOWERS } from './logic';
import { Fit, ProgressStars, useTimers } from './common';
import { HintHand } from '../controls/kit';
import { Flower, LilyPad, MusicNote } from '../art/nature';
import { Frog } from '../art/animals';
import { sfx } from '../engine/audio';

const PETALS = [
  ['#F7A8BE', '#C8566E'],
  ['#FFC9A6', '#D9774A'],
  ['#FFF2B8', '#D9A21A'],
  ['#BFEBC0', '#3E9A4A'],
  ['#BFD8FF', '#4F7FD0'],
] as const;
const ECHOES = [2, 2, 3];

export function MusicMaker({ hintKey, onComplete, say, rand }: ActivityProps) {
  const patterns = useMemo(() => ECHOES.map((len) => makePattern(rand, len, MUSIC_FLOWERS)), [rand]);
  const [level, setLevel] = useState(0);
  const [lit, setLit] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [input, setInput] = useState<number[]>([]);
  const [notes, setNotes] = useState<{ id: number; flower: number; nx: number }[]>([]);
  const [frogHop, setFrogHop] = useState(0);
  const noteSeq = useRef(0);
  const later = useTimers();
  const pattern = patterns[level];

  const playNote = (i: number) => {
    sfx('toddler_music_note', { note: i, force: true });
    setLit(i);
    later(() => setLit((l) => (l === i ? null : l)), 380);
    const id = (noteSeq.current += 1);
    setNotes((n) => [...n.slice(-8), { id, flower: i, nx: Math.round((rand() - 0.5) * 60) }]);
  };

  const sing = () => {
    if (!pattern) return;
    setPlaying(true);
    setInput([]);
    setFrogHop((h) => h + 1);
    pattern.forEach((n, k) => later(() => playNote(n), 500 + k * 700));
    later(() => setPlaying(false), 500 + pattern.length * 700);
  };

  useEffect(() => {
    later(sing, 1300);
  }, [level]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapFlower = (i: number) => {
    playNote(i);
    if (playing || !pattern) return;
    const next = [...input, i];
    const res = checkEcho(pattern, next);
    if (res === 'continue') {
      setInput(next);
    } else if (res === 'match') {
      setInput([]);
      setFrogHop((h) => h + 1);
      later(() => sfx('toddler_big_celebrate'), 350);
      say('You did it!');
      if (level + 1 >= patterns.length) later(onComplete, 1500);
      else later(() => setLevel((l) => l + 1), 1500);
    } else {
      setInput([]);
      say('Listen again!');
      later(sing, 1100);
    }
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-evenly">
      <ProgressStars total={patterns.length} done={level} />
      <button type="button" aria-label="Froggy — tap to hear the tune again" onClick={() => !playing && sing()} className="ls-tap relative">
        <Fit key={frogHop} w="min(40vw, 24vh, 210px)" className={clsx('relative z-10', frogHop > 0 && 'ls-hop')}>
          <Frog size="100%" />
        </Fit>
        <Fit w="min(52vw, 32vh, 280px)" ratio={100 / 60} className="-mt-[26%] ml-[-12%]">
          <LilyPad size="100%" />
        </Fit>
        {playing && (
          <span className="absolute -top-2 -right-6 w-12 ls-float" aria-hidden>
            <MusicNote size="100%" />
          </span>
        )}
      </button>
      <div
        className="relative w-[min(98vw,860px)] rounded-[50%] bg-[radial-gradient(ellipse_at_center,#9fe3f5_0%,#6cc6e6_70%,#4aa8d0_100%)] px-[1.5vw] pt-[4vh] pb-[5vh] shadow-[inset_0_10px_30px_rgba(255,255,255,0.45)]"
        role="group"
        aria-label="Music flowers"
      >
        <div className="flex items-end justify-between">
          {PETALS.map(([petal, dark], i) => (
            <button
              key={i}
              type="button"
              aria-label={`Music flower ${i + 1}`}
              onClick={() => tapFlower(i)}
              className={clsx('ls-tap relative rounded-full transition-transform', lit === i && 'scale-110 ls-glow')}
              style={{ marginBottom: `${Math.abs(2 - i) * -1.2}vh` }}
            >
              <Fit w="min(19vw, 13vh, 130px)">
                <Flower size="100%" petal={petal} petalDark={dark} face={lit === i} open={1.25} />
              </Fit>
              {notes
                .filter((n) => n.flower === i)
                .map((n) => (
                  <span key={n.id} className="ls-note-up pointer-events-none absolute top-0 left-1/3 block w-9" style={{ '--nx': `${n.nx}px` } as CSSProperties}>
                    <MusicNote size="100%" color={petal} dark={dark} />
                  </span>
                ))}
            </button>
          ))}
        </div>
      </div>
      <HintHand playKey={hintKey} tap from={{ x: '48vw', y: '64vh' }} to={{ x: '48vw', y: '64vh' }} />
    </div>
  );
}
