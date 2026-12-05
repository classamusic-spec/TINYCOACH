/**
 * b10 (Mallow's house): the house's first-load pieces, a few hundred bytes. Everything they show or say rides in lazy
 * chunks, fetched only when Mallow goes in or someone knocks.
 *
 * - `HouseCueSlot` (Home's HUD, the Island screen's header): while Mallow is inside (the world's `useStage.inside`), the
 *   "inside" cue with its Knock button (HouseCue.tsx). Screen readers hear where Mallow is when that changes ("Mallow is
 *   inside the house.", "Mallow is asleep inside.", then "Mallow is outside."), so Mallow never disappears without the
 *   cue saying where it is. On Home the HUD is measured again as the cue comes and goes.
 * - `HouseLines` (Home): Mallow's answer to a knock, from the cue or a tap on the cottage, and a visit's quiet lines
 *   (houseLines.ts). It hands the lazy chunk the first-load helpers it needs (`houseHost`), so the chunk imports none.
 */
import { useEffect, useRef, useState } from 'react';
import { modalLayerOpen } from '@/design-system/layers';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { gameEvents } from '@/game/core/events';
import { companionAsleep } from '@/game/rules/care';
import { useStage } from '@/game/scene/stageStore';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { celebrationQuiet } from '@/features/home/moments/sequence';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';
import { timelapseOpen } from '@/features/marks/timelapseStore';
import { isWatching } from '@/features/watch/watchStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { houseCue, type HouseCue } from './rules';
import type { HouseHost } from './houseLines';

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
  // where Mallow is, said when it changes (from where it is, not from whether the cue shows), in the cue chunk's words:
  // fetched as Mallow goes in, so it is there by the time it comes out
  const [said, setSaid] = useState('');
  const was = useRef<HouseCue | null>(null);
  useEffect(() => {
    const before = was.current;
    was.current = now;
    if (!now && !before) return;
    let live = true;
    void cueChunk.load().then((m) => {
      if (live && m) setSaid(now ? m.houseCueText(now, name) : m.outsideAgainText(name));
    });
    return () => {
      live = false;
    };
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

/** What the lines' chunk needs from the first load (houseLines.ts `HouseHost`). */
export const houseHost: HouseHost = {
  lines: usePetLineStore,
  asleep: () => {
    const now = Date.now();
    const s = useSettings.getState();
    return companionAsleep(usePet.getState(), s, localHour(new Date(now), s.timeZone), now);
  },
  // Home in view and settled: no cinematic, no tiny-step moment, nothing modal, not watched, no time-lapse, no line
  // showing, and the moments' calm gap passed (moments/sequence.ts)
  quiet: () => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return false;
    const st = useStage.getState();
    if (st.view !== 'home' || st.cinematic || st.stepping) return false;
    if (modalLayerOpen() || isWatching() || timelapseOpen() || usePetLineStore.getState().text) return false;
    return celebrationQuiet();
  },
  fewerSurprises: () => !!useSettings.getState().calm?.fewerSurprises,
  // (lead, at the merge: the world publishes why Mallow went in, `useStage.insideFor`, with the island's weather then)
  visitWeather: () => {
    const why = useStage.getState().insideFor;
    return why === 'rain' || why === 'snow' ? why : null;
  },
};

export function HouseLines() {
  // a knock (the cue's Knock button, or a tap on the cottage): Mallow answers
  useEffect(() => gameEvents.on('house:knock', ({ inside }) => void linesChunk.load().then((m) => m?.answerKnock(houseHost, inside))), []);
  // Mallow goes in or comes out (a visit may bring a quiet line)
  useEffect(
    () =>
      useStage.subscribe((s, prev) => {
        if (s.inside !== prev.inside) void linesChunk.load().then((m) => m?.onInside(houseHost, s.inside));
      }),
    [],
  );
  return null;
}
