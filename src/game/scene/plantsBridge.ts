/**
 * plants (the world side): Mallow tends a habit's plant when the habit is checked on Home. Run once a frame from
 * islandsBridge's poll (so WorldCanvas needs no hook of its own); the decisions about where to stand are pure
 * (world/plantTend.ts).
 *
 * moment batch: the plant now grows in the tiny-step moment itself (scene/stepMoment.ts), in view, about 1.5 s after
 * the check: a growth pop, or its new stage popping up (the hold below lets go then). The stroll over to the plant
 * comes after the moment, quietly, and ends with a small wiggle and a few sparkles. What follows is that stroll.
 *
 * - A check on Home, with strolls allowed (the wander brain's want is `roam`: awake, no cinematic, the first-run tour
 *   done, not in focus or onboarding, motion not reduced) and not in Watch mode: after the tiny-step moment (about 4 s)
 *   and once no dialog is up (the packing card), Mallow walks to the nearest open lawn toward the plant and bends to
 *   it (the stroll's `smell` clip) or, from further off, waves to it (`greet`) while a short trail of sparkles crosses
 *   to it; the plant gives a small happy wiggle and a few sparkles.
 * - One stroll at a time: checks made while one is on its way grow their plants in their own moments, with no walk.
 * - Otherwise (reduced motion, asleep, a cinematic, the tour, focus, Watch mode) no walk: the moment's growth is all.
 * - A check that brings a young plant to a new stage (leafy at 7 days, a bud at 14) keeps the old look on the island
 *   until the moment's pop (`releasePlantHold`), then it pops up into the new stage. b8 (daily growth): every check
 *   on Home holds the plant's last day the same way, so the day's own piece (a new leaf, a bud a little bigger) grows
 *   out at the pop, in view.
 * - Each growth and each tend is published (features/plants/tendState.ts) for Home, which may say a line about it.
 */
import * as THREE from 'three';
import { gameEvents } from '@/game/core/events';
import { groundHeight } from '@/game/world/island';
import { plantName, plantStage, stageRank, type PlantStage } from '@/game/rules/rooted';
import { islandDays } from '@/game/rules/growth';
import { tendSpot, TEND_SPOT } from '@/game/world/plantTend';
import { modalLayerOpen } from '@/design-system/layers';
import { isWatching } from '@/features/watch/watchStore';
import { publishTended } from '@/features/plants/tendState';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useStage } from './stageStore';
import type { WorldDirector } from './WorldDirector';

/** After the check: the tiny-step moment (its beat, the plant's growth, ≈2.5 s) and a short linger come first (s). */
const AFTER_CHECK_S = 4.2;
/** A held stage lets go after this long even if its moment never got to it (it left Home part-way) (seconds). */
const HOLD_MAX_S = 4;
/** Give up waiting to set off (a dialog stayed up, it stayed busy) after this long. */
const WAIT_S = 25;
/** A walk that hasn't arrived by now is over (it was sent home, say). */
const WALK_S = 30;
/** The sparkle lands as it bends to the plant. */
const BEND_S = 0.55;
/** A reaction on the way can make it decide afresh: it sets off again this many times at most. */
const MAX_RETRIES = 2;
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
  /** (QA) the walk map it set off on, and where it was going. */
  map: unknown;
  spot: { x: number; z: number } | null;
  /** Times it set off again after a reaction on the way made it decide afresh. */
  retries: number;
}

const checks: Check[] = [];
let tend: Tend | null = null;
/**
 * The days a plant keeps on the island until its moment's pop (a new stage pops then; b8: a new day's piece grows out
 * then), and since when (s).
 */
const holds = new Map<string, number>();
const holdsSince = new Map<string, number>();
/** b8: whether a habit's last check grew its plant a piece (a plant waiting for its card doesn't grow), for Home's line. */
const grewOnCheck = new Map<string, boolean>();
let holdVersion = 0;
/** Why the last tend ended without a walk (QA): it couldn't stroll then, it waited too long, no spot, lost its way. */
type NoWalk = 'one-at-a-time' | 'no-stroll' | 'waited' | 'no-spot' | 'sent-elsewhere' | 'walk-timeout' | 'undone';
const stats = {
  tends: 0,
  cheers: 0,
  last: null as null | { habitId: string; walked: boolean; stageUp: boolean },
  noWalk: null as NoWalk | null,
  /** (QA) where the stroll was when a tend lost its way. */
  lost: null as null | Record<string, unknown>,
};

/** The days a habit's plant wears on the island from its live days (and its rooted record): rules `islandDays`. */
function daysNow(habitId: string, extraDays = 0): number {
  let days = extraDays;
  for (const c of Object.values(useHabits.getState().completions)) if (c.habitId === habitId) days += 1;
  const rooted = useIslands.getState().plants.find((p) => p.habitId === habitId) ?? null;
  return islandDays(Math.max(0, days), rooted);
}

/** What a habit's plant shows on the island from its live days (and its rooted record). */
function stageNow(habitId: string, extraDays = 0): PlantStage {
  return plantStage(daysNow(habitId, extraDays));
}

gameEvents.on('habit:completed', ({ habitId }) => {
  const after = daysNow(habitId);
  const before = daysNow(habitId, -1);
  const home = useStage.getState().view === 'home';
  // (held from this very moment, so the island never shows the new stage — b8: or the day's new piece — for a frame
  // before the moment gets there)
  if (home && after > before) {
    holds.set(habitId, before);
    holdsSince.set(habitId, performance.now() / 1000);
    holdVersion += 1;
  }
  grewOnCheck.set(habitId, after > before);
  checks.push({ habitId, home, before: plantStage(before), after: plantStage(after) });
});

gameEvents.on('habit:undone', ({ habitId }) => {
  if (tend?.habitId === habitId) tend.undone = true;
  release(habitId);
});

function release(habitId: string): void {
  holdsSince.delete(habitId);
  if (holds.delete(habitId)) holdVersion += 1;
}

/** moment batch: the tiny-step moment's pop: a new stage the plant was keeping may show now (stepMoment.ts hook). */
export function releasePlantHold(habitId: string): void {
  release(habitId);
}

/** moment batch: the plant grew in the tiny-step moment (stepMoment.ts hook): counted, and Home may say a line. */
export function plantGrew(director: WorldDirector, habitId: string, stageUp: boolean): void {
  stats.cheers += 1;
  stats.last = { habitId, walked: false, stageUp };
  publish(director, habitId, false, stageUp);
}

/** Tell Home about the plant (features/plants/tendState.ts): it may say a line. */
function publish(director: WorldDirector, habitId: string, walked: boolean, stageUp: boolean): void {
  const info = director.islands.plants.where(habitId);
  // (the stage from the data: the layer shows a released stage from its next frame on; QA's sample plants have none)
  const isl = useIslands.getState();
  const record = isl.young.find((y) => y.habitId === habitId) ?? isl.plants.find((p) => p.habitId === habitId);
  const name = record ? plantName(record, useHabits.getState().habits) : '';
  if (info) publishTended({ habitId, name, species: info.species, stage: record ? stageNow(habitId) : info.stage, stageUp, walked, days: record ? daysNow(habitId) : info.days, grew: grewOnCheck.get(habitId) ?? false });
}

/** The days the island should show for this habit until its moment's pop (else null). */
export function heldDays(habitId: string): number | null {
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

/** Mallow got there: the plant wiggles and sparkles where it stands (motion allowing); published for Home's line. */
function cheer(director: WorldDirector, habitId: string): void {
  const ok = director.islands.plants.cheer(habitId, { reduced: reducedNow(), lowStim: useSettings.getState().calm?.lowStim ?? false });
  if (!ok) return;
  stats.tends += 1;
  stats.last = { habitId, walked: true, stageUp: false };
  publish(director, habitId, true, false);
}

/** Stop this stroll (the plant already grew in the moment: nothing more to show). */
function abort(_director: WorldDirector, _sparkle: boolean, why: NoWalk): void {
  if (!tend) return;
  tend = null;
  stats.noWalk = why;
}

/** Once a frame (after the director's update). Allocates nothing on an ordinary frame. */
export function pollPlants(director: WorldDirector): void {
  const now = performance.now() / 1000;
  // (moment batch: a hold whose moment never got to it — Home left part-way — lets go)
  if (holdsSince.size) for (const [id, since] of holdsSince) if (now - since > HOLD_MAX_S) release(id);
  if (checks.length) {
    const batch = checks.splice(0, checks.length);
    for (const c of batch) {
      if (!c.home || !director.islands.plants.where(c.habitId)) {
        release(c.habitId);
        continue;
      }
      const stageUp = stageRank(c.after) > stageRank(c.before);
      // moment batch: the plant grows in the tiny-step moment, in view, about 1.5 s from now (stepMoment.ts)
      if (!director.stepPlant(c.habitId, stageUp)) release(c.habitId);
      if (tend || !canWalk(director)) {
        // one stroll at a time; and none while it can't stroll (the plant grew in the moment all the same)
        stats.noWalk = tend ? 'one-at-a-time' : 'no-stroll';
        continue;
      }
      tend = { habitId: c.habitId, phase: 'wait', since: now, fireAt: 0, fired: false, stageUp: false, undone: false, trailFrom: 0, trailTo: 0, map: null, spot: null, retries: 0 };
    }
  }
  const t = tend;
  if (!t) return;
  const f = director.wander.frame;
  if (t.phase === 'wait') {
    if (t.undone) return abort(director, false, 'undone');
    if (now - t.since > WAIT_S) return abort(director, true, 'waited');
    // (b4 r4, lead) and not while the tiny-step moment still plays: a check from the open Today sheet holds it until the
    // sheet has made way (stageStore STEP_HOLD_MS, 1.5 s at most), so it can end after AFTER_CHECK_S
    if (now - t.since < AFTER_CHECK_S || director.step.active || director.pet.busy || modalLayerOpen()) return;
    if (!canWalk(director)) return abort(director, true, 'no-stroll');
    const plant = director.islands.plants.where(t.habitId);
    const spot = plant ? tendSpot(director.wander.walkMap, plant, f) : null;
    if (!spot || !director.wander.visit(spot)) return abort(director, true, 'no-spot');
    t.phase = 'walk';
    t.since = now;
    t.map = director.wander.walkMap;
    t.spot = { x: spot.x, z: spot.z };
    return;
  }
  if (t.phase === 'walk') {
    // (the brain shows the new destination from its next update on)
    if (now - t.since > 0.2 && f.spot !== TEND_SPOT) {
      // A reaction on the way (a tap, closing the packing card waves) makes it linger and then decide afresh if it
      // had just arrived: once the reaction is over, set off again (twice at most).
      if (t.retries < MAX_RETRIES && !t.undone && canWalk(director)) {
        if (director.pet.busy || modalLayerOpen()) return;
        const plant = director.islands.plants.where(t.habitId);
        const spot = plant ? tendSpot(director.wander.walkMap, plant, f) : null;
        if (spot && director.wander.visit(spot)) {
          t.retries += 1;
          t.since = now;
          t.map = director.wander.walkMap;
          t.spot = { x: spot.x, z: spot.z };
          return;
        }
      }
      stats.lost = { state: f.state, spot: f.spot, x: +f.x.toFixed(2), z: +f.z.toFixed(2), after: +(now - t.since).toFixed(2), mapChanged: director.wander.walkMap !== t.map, to: t.spot, retries: t.retries };
      return abort(director, true, 'sent-elsewhere');
    }
    if (now - t.since > WALK_S) return abort(director, true, 'walk-timeout');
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
    if (!t.undone) cheer(director, t.habitId);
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
    noWalk: stats.noWalk,
    lost: stats.lost,
    held: [...holds.entries()].map(([habitId, days]) => ({ habitId, days, stage: plantStage(days) })),
  };
}
