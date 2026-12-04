/**
 * A slow day (batch b7, energy): when today's energy is "Low" (stores/energyStore.ts), Mallow takes it slow too, on
 * Home and in the Garden. Pure and seeded like the wander brain it tunes and Watch mode's pottering (watchPotter.ts):
 *
 * - **Shorter wander** (`SLOW_TEMPO`, passed to the WanderBrain as `WanderInput.tempo`): longer rests at home (18–40 s;
 *   Home's own are 10–28), shorter visits (3–6 s; 4–9), never a second spot (otherwise a quarter of the time), and at
 *   home it mostly sits or watches the sky.
 * - **Calmer idle** (`SLOW_IDLE`, PetRig `setSlowDay`): its own little idle bits (a look around, a wiggle, a curious
 *   tilt, a happy hop) come about half as often, and only the quiet ones: a look around or a small wiggle, never a hop.
 *
 * Watch mode keeps its own pottering, reduced motion keeps Mallow home and still as always, and nothing else changes:
 * reactions to a tap, care and the tiny-step moment stay as they are.
 */
import type { Activity } from '@/game/world/walkMap';
import type { WanderTempo } from './wander';

/** What it does during a rest at home on a slow day: mostly a sit, or the sky (the stars at night). */
export function slowHomeActivity(rng: () => number, night: number): Activity {
  const r = rng();
  if (night >= 0.6) return r < 0.5 ? 'sky' : 'sit';
  return r < 0.55 ? 'sit' : r < 0.85 ? 'sky' : 'look';
}

export const SLOW_TEMPO: WanderTempo = {
  rest: [18, 40],
  firstRest: [10, 18],
  activity: [3, 6],
  chainChance: 0,
  homeActChance: 0.55,
  homeAct: [6, 10],
  homeActivity: slowHomeActivity,
};

/**
 * The rig's own idle bits on a slow day: one every `every` seconds (7–15 on other days), drawn from the quiet share of
 * the usual picks only (`quiet`: a look around 0–0.35, a small wiggle 0.35–0.6; never the curious tilt or the hop).
 */
export const SLOW_IDLE = { every: [14, 30] as const, quiet: 0.6 };
