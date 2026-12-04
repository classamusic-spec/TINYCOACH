/**
 * The welcome-back offers wait for the opening (owner, 2026-12-03: the transfer code card covered the whole zoom into
 * the island). A fresh install opens on the splash and then the camera's descent from the clouds into the island
 * (game/scene/introCamera.ts, published as `useStage.opening`); the web's "Already growing a garden?" card and the
 * phone app's "Bring … back?" offer open once the splash has lifted and the camera has landed, after a short beat.
 *
 * - No shot (reduced motion, Calm's low stimulation, a reload in the same session): the beat after the splash lifts.
 * - A world that can't run (no WebGL, its code failed): the beat after the splash lifts.
 * - A world that hasn't said yet (still loading, or paused in a background tab): at most OPENING_WAIT_MAX_MS after the
 *   splash lifts, so the offer always comes.
 * - Once clear, it stays clear: the card never closes and reopens because the world remounted.
 */
import { useEffect, useState } from 'react';
import { useWorldStatus } from '@/app/worldStatus';
import { useStage } from '@/game/scene/stageStore';

/** The beat between the camera landing (or the splash lifting, with no shot) and the card. */
export const AFTER_OPENING_MS = 800;
/** The longest the card waits for a shot that is still playing or a world that hasn't decided (the shot is ~3 s). */
export const OPENING_WAIT_MAX_MS = 6000;

/** Whether the opening is over for a card that is due (`active`); false while it isn't. */
export function useOpeningClear(active: boolean): boolean {
  const splashUp = useStage((s) => s.splashUp);
  const opening = useStage((s) => s.opening);
  const failed = useWorldStatus((s) => s.failed);
  const [clear, setClear] = useState(false);
  useEffect(() => {
    if (!active || clear || splashUp) return;
    const landed = failed || opening === false;
    const t = window.setTimeout(() => setClear(true), landed ? AFTER_OPENING_MS : OPENING_WAIT_MAX_MS);
    return () => window.clearTimeout(t);
  }, [active, clear, splashUp, opening, failed]);
  return active && clear;
}
