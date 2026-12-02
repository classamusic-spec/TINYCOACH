/**
 * The moment gate's state (fewer surprises, Calm mode) — the small part Home's first load needs: what's waiting, the
 * turn, "Later", and whether an evolution may start. The gate itself (`canSurprise`, "Show me") is momentGate.ts,
 * which loads with the moments that use it.
 */
import { create } from 'zustand';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';

export interface GateState {
  /** Moments waiting for the person, in the order they first asked. */
  waiting: string[];
  /** The moment the person asked to see now, or null. */
  turn: string | null;
  /** "Later" on the Today note: it rests until the next visit (the `usePresence().wake` it was tapped at). */
  restingAt: number | null;
  /** "Watch now" on the evolution note: the evolution may start. */
  watch: boolean;
}

export const useMomentGate = create<GateState>(() => ({ waiting: [], turn: null, restingAt: null, watch: false }));

/** With fewer surprises an evolution waits for "Watch now" (the Today note) instead of starting by itself. */
export function useEvolutionHeld(): boolean {
  const fewer = useSettings((s) => s.calm?.fewerSurprises ?? false);
  const watch = useMomentGate((s) => s.watch);
  return fewer && !watch;
}

// An evolution that ended (or was left part-way: D-074 keeps it pending) waits for the next "Watch now".
useStage.subscribe((s, prev) => {
  if (prev.cinematic?.kind === 'evolve' && !s.cinematic && useMomentGate.getState().watch) useMomentGate.setState({ watch: false });
});
