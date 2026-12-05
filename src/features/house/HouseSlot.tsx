/**
 * b10 (Mallow's house): the house's first-load pieces, a few hundred bytes. Everything they show or say rides in lazy
 * chunks, fetched only when Mallow goes in or someone knocks.
 *
 * - `HouseCueSlot` (Home's HUD, the Island screen's header): while Mallow is inside (the world's `useStage.inside`), the
 *   "inside" cue with its Knock button (HouseCue.tsx). Screen readers hear where Mallow is when that changes ("Mallow is
 *   inside the house.", "Mallow is asleep inside.", then "Mallow is outside."), so Mallow never disappears without the
 *   cue saying where it is. On Home the HUD is measured again as the cue comes and goes.
 * - `HouseLines` (Home): Mallow's answer to a knock, from the cue or a tap on the cottage, and a visit's quiet lines
 *   (houseLines.ts).
 */
import { useEffect, useRef, useState } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';
import { useProfile } from '@/stores/profileStore';
import { houseCue, houseCueText, outsideAgainText, type HouseCue } from './rules';

const cueChunk = lazyModule(() => import('./HouseCue'));
const linesChunk = lazyModule(() => import('./houseLines'));

function LoadedCue({ cue, name, where }: { cue: HouseCue; name: string; where: 'home' | 'island' }) {
  const m = cueChunk.use();
  // (the cue's own height while its drawing arrives, so the HUD doesn't jump)
  return m ? <m.HouseCue cue={cue} name={name} where={where} /> : <span className={where === 'home' ? 'mt-2.5 block h-11' : 'mt-2 block h-11'} aria-hidden />;
}

export function HouseCueSlot({ where, hidden = false }: { where: 'home' | 'island'; hidden?: boolean }) {
  const inside = useStage((s) => s.inside);
  const asleep = useCompanionAsleep();
  const name = useProfile((s) => s.petName).trim() || 'Mallow';
  const now = houseCue(inside, asleep);
  const cue = hidden ? null : now;
  // where Mallow is, said when it changes (from where it is, not from whether the cue shows)
  const [said, setSaid] = useState('');
  const was = useRef<HouseCue | null>(null);
  useEffect(() => {
    if (now) setSaid(houseCueText(now, name));
    else if (was.current) setSaid(outsideAgainText(name));
    was.current = now;
  }, [now, name]);
  // (Home: the HUD grows or shrinks with it)
  useEffect(() => void window.dispatchEvent(new Event('resize')), [cue === null]);
  return (
    <>
      <p className="sr-only" role="status" data-house-said="">
        {said}
      </p>
      {cue && <LoadedCue cue={cue} name={name} where={where} />}
    </>
  );
}

export function HouseLines() {
  // a knock (the cue's Knock button, or a tap on the cottage): Mallow answers
  useEffect(() => gameEvents.on('house:knock', ({ inside }) => void linesChunk.load().then((m) => m?.answerKnock(inside))), []);
  // Mallow goes in or comes out (a visit may bring a quiet line)
  useEffect(
    () =>
      useStage.subscribe((s, prev) => {
        if (s.inside !== prev.inside) void linesChunk.load().then((m) => m?.onInside(s.inside));
      }),
    [],
  );
  return null;
}
