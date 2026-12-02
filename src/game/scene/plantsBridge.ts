/**
 * plants (the world side): Mallow tends a habit's plant when the habit is checked on Home. Run once a frame from
 * islandsBridge's poll (so WorldCanvas needs no hook of its own); the decisions about where to stand are pure
 * (world/plantTend.ts).
 *
 * - A check on Home, with strolls allowed (the wander brain's want is `roam`: awake, no cinematic, the first-run tour
 *   done, not in focus or onboarding, motion not reduced) and not in Watch mode: after its own little hop (the step's
 *   reaction) and once no dialog is up (the packing card), Mallow walks to the nearest open lawn toward the plant and
 *   bends to it (the stroll's `smell` clip) or, from further off, waves to it (`greet`) while a short trail of
 *   sparkles crosses to it; the plant gives a small happy wiggle and a few sparkles.
 * - One tend at a time: checks made while one is on its way only sparkle their plants.
 * - Otherwise (reduced motion, asleep, a cinematic, the tour, focus, Watch mode) no walk: the plant only sparkles —
 *   under reduced motion a few still sparkles that fade in and out; with low stimulation a third of them.
 * - A check that brings a young plant to a new stage (leafy at 7 days, a bud at 14) keeps the old look on the island
 *   until Mallow gets there, then it pops up into the new stage.
 * - Each tend is published (features/plants/tendState.ts) for Home, which may say a line about it.
 */
import * as THREE from 'three';
import { gameEvents } from '@/game/core/events';
import { groundHeight } from '@/game/world/island';
import { islandStage, stageRank, type PlantStage } from '@/game/rules/rooted';
import { tendSpot, TEND_SPOT } from '@/game/world/plantTend';
import { modalLayerOpen } from '@/design-system/layers';
import { isWatching } from '@/features/watch/watchStore';
import { publishTended } from '@/features/plants/tendState';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useStage } from './stageStore';
import type { WorldDirector } from './WorldDirector';

/** After the check: the step's own hop and line come first (seconds). */
const AFTER_CHECK_S = 1.2;
/** Give up waiting to set off (a dialog stayed up, it stayed busy) after this long. */
const WAIT_S = 25;
/** A walk that hasn't arrived by now is over (it was sent home, say). */
const WALK_S = 30;
/** The sparkle lands as it bends to the plant. */
const BEND_S = 0.55;
/** Waving from further off: the trail sets off as the arm goes up, for TRAIL_S, each sparkle flying TRAIL_FLIGHT. */
const TRAIL_AT = 0.45;
const TRAIL_S = 0.3;
const TRAIL_FLIGHT = 0.45;
const TRAIL_COLORS = ['#fff6c8', '#d8f5a8', '#ffffff'];
const trailFrom = new THREE.Vector3();
const trailVel = new THREE.Vector3();

interface Check {
  habitId: string;
  /** Checked while Home was showing (elsewhere the world isn't drawn: nothing to see). */
  home: boolean;
  /** The island stage before and after this check. */
  before: PlantStage;
  after: PlantStage;
}

interface Tend {
  habitId: string;
  phase: 'wait' | 'walk' | 'tend';
  since: number;
  fireAt: number;
  fired: boolean;
  stageUp: boolean;
  undone: boolean;
  /** Waving from further off: the sparkle trail's window (seconds, performance clock); 0 when bending close by. */
  trailFrom: number;
  trailTo: number;
}

const checks: Check[] = [];
let tend: Tend | null = null;
/** The stage a plant keeps on the island until its tend lands (a new stage pops then). */
const holds = new Map<string, PlantStage>();
let holdVersion = 0;
const stats = { tends: 0, cheers: 0, last: null as null | { habitId: string; walked: boolean; stageUp: boolean } };

/** What a habit's plant shows on the island from its live days (and its rooted record). */
function stageNow(habitId: string, extraDays = 0): PlantStage {
  let days = extraDays;
  for (const c of Object.values(useHabits.getState().completions)) if (c.habitId === habitId) days += 1;
  const rooted = useIslands.getState().plants.find((p) => p.habitId === habitId) ?? null;
  return islandStage(Math.max(0, days), rooted);
}

gameEvents.on('habit:completed', ({ habitId }) => {
  const after = stageNow(habitId);
  checks.push({ habitId, home: useStage.getState().view === 'home', before: stageNow(habitId, -1), after });
});

gameEvents.on('habit:undone', ({ habitId }) => {
  if (tend?.habitId === habitId) tend.undone = true;
  release(habitId);
});

function release(habitId: string): void {
  if (holds.delete(habitId)) holdVersion += 1;
}

/** The stage the island should show for this habit while its tend is on the way (else null). */
export function heldStage(habitId: string): PlantStage | null {
  return holds.get(habitId) ?? null;
}

/** Changes whenever a held stage is set or released (the islands input's memo follows it). */
export function plantHoldVersion(): number {
  return holdVersion;
}

const reducedNow = () => prefersReducedMotion(useSettings.getState().motion);

/** Can Mallow walk over now? Strolls allowed (want `roam`), Home showing, not watching. */
function canWalk(director: WorldDirector): boolean {
  return useStage.getState().view === 'home' && !isWatching() && !reducedNow() && director.wanderInfo().want === 'roam';
}

/** The plant sparkles (and wiggles, motion allowing) where it stands; published for Home's line. */
function cheer(director: WorldDirector, habitId: string, walked: boolean, stageUp: boolean): void {
  release(habitId);
  const ok = director.islands.plants.cheer(habitId, { reduced: reducedNow(), lowStim: useSettings.getState().calm?.lowStim ?? false });
  if (!ok) return;
  if (walked) stats.tends += 1;
  else stats.cheers += 1;
  stats.last = { habitId, walked, stageUp };
  const info = director.islands.plants.where(habitId);
  // (the stage from the data: the layer shows a released stage from its next frame on; QA's sample plants have none)
  const known = useIslands.getState().young.some((y) => y.habitId === habitId) || useIslands.getState().plants.some((p) => p.habitId === habitId);
  if (info) publishTended({ habitId, species: info.species, stage: known ? stageNow(habitId) : info.stage, stageUp, walked });
}

/** Stop this tend; the plant still answers the check (sparkles) when Home is showing. */
function abort(director: WorldDirector, sparkle: boolean): void {
  const t = tend;
  tend = null;
  if (!t) return;
  release(t.habitId);
  if (sparkle && !t.undone && useStage.getState().view === 'home') cheer(director, t.habitId, false, t.stageUp);
}

/** Once a frame (after the director's update). Allocates nothing on an ordinary frame. */
export function pollPlants(director: WorldDirector): void {
  const now = performance.now() / 1000;
  if (checks.length) {
    const batch = checks.splice(0, checks.length);
    for (const c of batch) {
      if (!c.home || !director.islands.plants.where(c.habitId)) continue;
      const stageUp = stageRank(c.after) > stageRank(c.before);
      if (tend || !canWalk(director)) {
        // one tend at a time; and no walk while it can't stroll: the plant only sparkles
        cheer(director, c.habitId, false, stageUp);
        continue;
      }
      tend = { habitId: c.habitId, phase: 'wait', since: now, fireAt: 0, fired: false, stageUp, undone: false, trailFrom: 0, trailTo: 0 };
      if (stageUp) {
        holds.set(c.habitId, c.before);
        holdVersion += 1;
      }
    }
  }
  const t = tend;
  if (!t) return;
  const f = director.wander.frame;
  if (t.phase === 'wait') {
    if (t.undone) return abort(director, false);
    if (now - t.since > WAIT_S) return abort(director, true);
    if (now - t.since < AFTER_CHECK_S || director.pet.busy || modalLayerOpen()) return;
    if (!canWalk(director)) return abort(director, true);
    const plant = director.islands.plants.where(t.habitId);
    const spot = plant ? tendSpot(director.wander.walkMap, plant, f) : null;
    if (!spot || !director.wander.visit(spot)) return abort(director, true);
    t.phase = 'walk';
    t.since = now;
    return;
  }
  if (t.phase === 'walk') {
    // (the brain shows the new destination from its next update on)
    if (now - t.since > 0.2 && f.spot !== TEND_SPOT) return abort(director, true);
    if (now - t.since > WALK_S) return abort(director, true);
    if (f.activity && f.spot === TEND_SPOT) {
      t.phase = 'tend';
      if (f.activity === 'greet') {
        t.trailFrom = now + TRAIL_AT;
        t.trailTo = t.trailFrom + TRAIL_S;
        t.fireAt = t.trailFrom + TRAIL_FLIGHT;
      } else t.fireAt = now + BEND_S;
    }
    return;
  }
  // tending: (waving) the sparkle trail; then the wiggle and sparkles; done once it moves on
  if (!t.fired && !t.undone && now >= t.trailFrom && now < t.trailTo) trail(director, t.habitId);
  if (!t.fired && now >= t.fireAt) {
    t.fired = true;
    if (t.undone) release(t.habitId);
    else cheer(director, t.habitId, true, t.stageUp);
  }
  if (t.fired && (f.spot !== TEND_SPOT || f.state !== 'activity' || now - t.since > WALK_S + 15)) tend = null;
}

/** One sparkle of the trail from Mallow's raised paw toward the plant (no allocation: reused vectors). */
function trail(director: WorldDirector, habitId: string): void {
  const p = director.islands.plants.where(habitId);
  if (!p) return;
  const P = director.pet.root.position;
  trailFrom.set(P.x, P.y + director.pet.height * 0.62, P.z);
  trailVel.set(p.x, groundHeight(p.x, p.z) + p.top * 0.7 + 0.05, p.z).sub(trailFrom).multiplyScalar(1 / TRAIL_FLIGHT);
  director.vfx.emit('sparkle', trailFrom, trailVel, { color: TRAIL_COLORS, size: 0.075, life: TRAIL_FLIGHT + 0.05 });
}

/** QA (`tend=<habitId>`): as if that habit were checked on Home just now. */
export function qaTend(habitId: string): void {
  const s = stageNow(habitId);
  checks.push({ habitId, home: true, before: s, after: s });
}

/** Diagnostics: the tend on its way (if any) and what happened last. */
export function plantsDiagnostics() {
  return {
    phase: tend?.phase ?? null,
    habitId: tend?.habitId ?? null,
    tends: stats.tends,
    cheers: stats.cheers,
    last: stats.last ? { ...stats.last } : null,
    held: [...holds.entries()].map(([habitId, stage]) => ({ habitId, stage })),
  };
}
