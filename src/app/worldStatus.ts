/**
 * Whether the 3D world can run, and what happens when it can't.
 *
 * The world is optional: without WebGL (a blocklisted GPU, WebGL turned off) or when its code fails to load, the
 * adult screens sit on a static sky (WorldSky) and keep working. The world's boundary in App.tsx marks it failed.
 *
 * Cinematics are normally stepped by the 3D director (charging → swap → reveal). With no world to step them, a
 * hatch or an evolution would wait forever on its first phase (the hatch on "Here it comes…", an evolution with the
 * tab bar hidden), so `useCinematicFallback` moves it to its reveal on a timer: at once (after a short charge) when
 * the world failed, or after SLOW_WORLD_MS when it is still loading.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { useStage, type Cinematic } from '@/game/scene/stageStore';

interface WorldStatus {
  /** The world threw (no WebGL) or its code could not load: the static sky stands in for it. */
  failed: boolean;
  markFailed: () => void;
}

export const useWorldStatus = create<WorldStatus>((set, get) => ({
  failed: false,
  markFailed: () => {
    if (!get().failed) set({ failed: true });
  },
}));

/** How long the charge runs before the reveal when nothing draws it (ms after the cinematic started). */
export const FALLBACK_REVEAL_MS: Record<Cinematic['kind'], number> = { evolve: 2400, hatch: 1600 };
/** A world still loading this long into a cinematic is treated as missing, so the reveal still comes. */
export const SLOW_WORLD_MS = 10_000;

/** Step a cinematic of `kind` to its reveal when no 3D world is there to do it (see the file comment). */
export function useCinematicFallback(kind: Cinematic['kind']): void {
  const cinematic = useStage((s) => s.cinematic);
  const ready = useStage((s) => s.ready);
  const failed = useWorldStatus((s) => s.failed);
  const mine = cinematic?.kind === kind && cinematic.phase !== 'reveal' ? cinematic : null;
  const startedAt = mine?.startedAt ?? null;
  useEffect(() => {
    if (startedAt === null) return;
    if (ready && !failed) return; // the director steps the phases itself
    const due = (failed ? 0 : SLOW_WORLD_MS) + FALLBACK_REVEAL_MS[kind];
    const elapsed = typeof performance !== 'undefined' ? performance.now() - startedAt : 0;
    const id = window.setTimeout(() => {
      const st = useStage.getState();
      if (st.cinematic?.kind === kind && st.cinematic.startedAt === startedAt) st.setCinematicPhase('reveal');
    }, Math.max(0, due - elapsed));
    return () => window.clearTimeout(id);
  }, [startedAt, ready, failed, kind]);
}
