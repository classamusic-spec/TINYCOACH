/**
 * When may a moment of its own appear? Moments wait their turn (D-059): never over a dialog, a sheet, a story or a
 * cinematic, never before an evolution that is about to play, after any trip story waiting to be told, and never
 * during the first-run tour or in Little Sprouts.
 */
import { useEffect, useRef } from 'react';
import { modalLayerOpen } from '@/design-system';
import { useStage } from '@/game/scene/stageStore';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { useExpeditions } from '@/stores/expeditionStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';

/** Home is in view and settled, and nothing else is on its way or open. */
export function calmNow(): boolean {
  if (typeof document === 'undefined' || document.visibilityState !== 'visible') return false;
  if (littleSproutsActive(window.location.pathname)) return false;
  const st = useStage.getState();
  return (
    st.view === 'home' &&
    !st.cinematic &&
    !st.splashUp &&
    useProfile.getState().tutorialDone &&
    useProgress.getState().pendingEvolution === null &&
    useExpeditions.getState().stories.length === 0 &&
    !modalLayerOpen()
  );
}

const TICK_MS = 250;

/**
 * Run `fn` once it has been calm for `settleMs` (and `extra()` agrees), looking from `afterMs` on, while `active`.
 * Leaving Home or a change of `active` starts over.
 */
export function useWhenCalm(
  active: boolean,
  fn: () => void,
  { afterMs = 0, settleMs = 1200, extra }: { afterMs?: number; settleMs?: number; extra?: () => boolean } = {},
): void {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const extraRef = useRef(extra);
  extraRef.current = extra;
  useEffect(() => {
    if (!active) return;
    const start = Date.now() + afterMs;
    let calmSince = 0;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (now < start || !calmNow() || (extraRef.current && !extraRef.current())) {
        calmSince = 0;
        return;
      }
      calmSince ||= now;
      if (now - calmSince < settleMs) return;
      window.clearInterval(id);
      fnRef.current();
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [active, afterMs, settleMs]);
}
