/**
 * WorldCanvas ↔ islands (kept out of WorldCanvas so its hooks stay one line each): the per-frame input for the islands
 * layer (memoized from the islands store, the habit titles and their done days), the QA overrides (`islets=`,
 * `isletReveal=`, `isletSlots=`, `plants=`, `plantGrow=`; plants: `focus=`, `tend=`), the diagnostics block, the
 * look-out stroll after a reveal and (plants) Mallow tending plants (plantsBridge.ts).
 */
import * as THREE from 'three';
import { isletOrder } from '@/game/rules/islets';
import { daysDoneByHabit, plantName, plantStage, PLANT_STAGES, PLANT_SPOTS, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
import { islandDays } from '@/game/rules/growth';
// plants: Mallow tends a checked habit's plant; "Show me on the island" requests (QA)
import { heldDays, plantHoldVersion, plantsDiagnostics, pollPlants, qaTend } from './plantsBridge';
import { setIslandFocus, type FocusKind } from './islandFocus';
import { useHabits } from '@/stores/habitStore';
import { useIslandMoments, useIslands } from '@/stores/islandStore';
import { useProgress } from '@/stores/progressStore';
import type { IslandsInput } from '@/game/world/islandsLayer';
import type { PlantView } from '@/game/world/rooted';
import { groundHeight } from '@/game/world/island';
import type { WorldDirector } from './WorldDirector';

/**
 * QA overrides (cleared by the hooks' `clear()`). `mix`: rooted and in bloom by turns; `mixed`: every stage by turns;
 * (b8) a number: every sample plant on that many done days; `grow`: a spread of days, one per plant.
 */
type SampleMode = 'mix' | 'mixed' | 'grow' | PlantStage | number;
const qa: { islets?: number; plants?: { n: number; mode: SampleMode } } = {};
/** b8: `grow`'s days, plant by plant: a seedling, leafy, a bud, then rooted days, then in bloom. */
const GROW_DAYS = [2, 9, 17, 21, 30, 40, 50, 60, 65, 66];
let qaVersion = 0;

const SAMPLE_SPECIES: readonly PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
const SAMPLE_NAMES = [
  'Drink water',
  'Stretch for 2 minutes',
  'Three slow breaths',
  'Lights out by 11',
  'Eat a piece of fruit',
  'Read 5 pages',
  'Morning walk',
  'Tea, slowly',
  'Make the bed',
  'Call a friend',
  'Water the plants',
  'Plan tomorrow’s top 3',
];

function samplePlants(n: number, mode: SampleMode): PlantView[] {
  return Array.from({ length: Math.min(PLANT_SPOTS, n) }, (_, i) => {
    // (b8: a number or `grow` sets the days; a stage alone wears its fullest day)
    const days = typeof mode === 'number' ? mode : mode === 'grow' ? GROW_DAYS[i % GROW_DAYS.length]! : undefined;
    const stage: PlantStage = days !== undefined ? plantStage(days) : mode === 'mix' ? (i % 2 === 1 ? 'bloom' : 'rooted') : mode === 'mixed' ? PLANT_STAGES[i % PLANT_STAGES.length]! : (mode as PlantStage);
    return { habitId: `qa-${i}`, name: SAMPLE_NAMES[i % SAMPLE_NAMES.length]!, species: SAMPLE_SPECIES[i % SAMPLE_SPECIES.length]!, spot: i, stage, days };
  });
}

const memo: { deps: unknown[]; value: IslandsInput } = { deps: [null, null, null, null, null, null, -1, -1], value: { islets: [], plants: [] } };

/** The islands layer's input: memoized, so an ordinary frame hands the director the same object (and allocates nothing). */
export function islandsInput(): IslandsInput {
  const s = useIslands.getState();
  const h = useHabits.getState();
  const habits = h.habits;
  const seed = useProgress.getState().deckSeed;
  const holds = plantHoldVersion();
  const d = memo.deps;
  if (d[0] === s.islets && d[1] === s.plants && d[2] === habits && d[3] === seed && d[4] === s.young && d[5] === h.completions && d[6] === qaVersion && d[7] === holds) return memo.value;
  memo.deps = [s.islets, s.plants, habits, seed, s.young, h.completions, qaVersion, holds];
  const islets = qa.islets !== undefined ? isletOrder(seed).slice(0, qa.islets) : s.islets.map((i) => i.id);
  memo.value = { islets, plants: qa.plants ? samplePlants(qa.plants.n, qa.plants.mode) : livePlants(s.plants, s.young, habits, h.completions) };
  return memo.value;
}

/**
 * plants: every plant with a spot, in the stage and (b8) on the days it wears on the island (rooting and blooming wait
 * for their card; a plant just checked on Home keeps its last day until the tiny-step moment's pop).
 */
function livePlants(rooted: ReturnType<typeof useIslands.getState>['plants'], young: ReturnType<typeof useIslands.getState>['young'], habits: ReturnType<typeof useHabits.getState>['habits'], completions: ReturnType<typeof useHabits.getState>['completions']): PlantView[] {
  const days = daysDoneByHabit(completions);
  const live = new Map(habits.map((x) => [x.id, x]));
  const out: PlantView[] = [];
  const held = (id: string, d: number): number => {
    const h = heldDays(id);
    return h !== null && h < d ? h : d;
  };
  for (const p of rooted) {
    if (p.spot < 0) continue;
    const d = held(p.habitId, islandDays(days.get(p.habitId) ?? 0, p));
    out.push({ habitId: p.habitId, name: plantName(p, habits), species: p.species, spot: p.spot, stage: plantStage(d), days: d });
  }
  for (const y of young) {
    const habit = live.get(y.habitId);
    if (y.spot < 0 || !habit || habit.archived) continue;
    const d = held(y.habitId, islandDays(days.get(y.habitId) ?? 0, null));
    out.push({ habitId: y.habitId, name: plantName(y, habits), species: y.species, spot: y.spot, stage: plantStage(d), days: d });
  }
  return out;
}

/**
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `islets=0…6|auto` (this person's order), `isletReveal=<slot>` (play its arrival again), `isletSlots=x:z:top:r/…` (try slot positions live), `plants=<n>|<n>:<stage>|<n>:mixed|<n>:<days>|<n>:grow|auto` (sample plants on the first n
 * spots; plain n mixes rooted and blooming; a stage is seedling, leafy, bud, rooted or bloom; mixed takes every stage by
 * turns), `plantGrow=<spot>`; plants: `focus=plant:<habitId>|find:<id>|off` ("Show me on the island"), `tend=<habitId>`
 * (as if checked on Home: Mallow walks over, or the plant only sparkles). Returns true when the key was one of these.
 */
export function islandsQa(director: WorldDirector, k: string, v: string | undefined, reduced: boolean): boolean {
  switch (k) {
    case 'islets':
      if (!v || v === 'auto') delete qa.islets;
      else qa.islets = Math.max(0, Math.min(6, Math.floor(Number(v) || 0)));
      break;
    case 'isletReveal':
      director.islands.islets.reveal(Math.floor(Number(v) || 0), reduced);
      return true;
    case 'plants': {
      if (!v || v === 'auto') delete qa.plants;
      else {
        const [n, mode] = v.split(':');
        const stage = (PLANT_STAGES as readonly string[]).includes(mode ?? '') ? (mode as PlantStage) : null;
        // (b8: `plants=6:30` puts every sample plant on day 30; `plants=10:grow` spreads the days)
        const days = mode && /^\d+$/.test(mode) ? Math.min(400, Number(mode)) : null;
        qa.plants = { n: Math.max(0, Math.floor(Number(n) || 0)), mode: days ?? stage ?? (mode === 'mixed' ? 'mixed' : mode === 'grow' ? 'grow' : 'mix') };
      }
      break;
    }
    case 'focus': {
      // plants: "Show me on the island" as a page asks it (kind:id), or `off`
      const [kind, ...rest] = (v ?? '').split(':');
      setIslandFocus(kind === 'plant' || kind === 'find' ? { kind: kind as FocusKind, id: rest.join(':') } : null);
      return true;
    }
    case 'tend':
      if (v) qaTend(v);
      return true;
    case 'isletSlots': {
      // x:z:top:r/x:z:top:r/… (QA: try positions live; empty restores the tables; `,` and `;` split hook keys)
      const slots = (v ?? '')
        .split('/')
        .map((s) => s.split(':').map(Number))
        .filter((a) => a.length === 4 && a.every(Number.isFinite))
        .map(([x, z, top, r]) => ({ x: x!, z: z!, top: top!, r: r! }));
      director.islands.islets.setSlots(slots.length ? slots : null);
      return true;
    }
    case 'isletFocus':
      // the reveal's camera look at a slot (`off` returns to the usual framing)
      useIslandMoments.getState().setFocus(!v || v === 'off' ? null : Math.floor(Number(v) || 0));
      return true;
    case 'plantGrow':
      director.islands.plants.play(Math.floor(Number(v) || 0), reduced);
      return true;
    default:
      return false;
  }
  qaVersion += 1;
  return true;
}

export function clearIslandsQa(): void {
  delete qa.islets;
  delete qa.plants;
  qaVersion += 1;
}

/** Diagnostics: where each islet and plant is, and where it lands on screen (0..1, y down; z > 1 = behind). */
export function islandsDiagnostics(director: WorldDirector, camera: THREE.Camera) {
  const info = director.islands.info();
  const v = new THREE.Vector3();
  const screen = (x: number, y: number, z: number) => {
    v.set(x, y, z).project(camera);
    return { x: +((v.x + 1) / 2).toFixed(4), y: +((1 - v.y) / 2).toFixed(4), z: +v.z.toFixed(4) };
  };
  return {
    islets: info.islets.map((i) => ({ ...i, screen: screen(i.x, i.y + 0.3, i.z) })),
    plants: info.plants.map((p) => ({ ...p, screen: screen(p.x, groundHeight(p.x, p.z) + p.top * 0.5, p.z) })),
    lookout: director.wander.walkMap.spots.find((s) => s.id === 'islet') ?? null,
    // plants: Mallow tending, and "Show me on the island" (what it frames, where that lands on screen)
    tend: plantsDiagnostics(),
    focus: (() => {
      const f = director.islandFocus.info();
      const t = f.target;
      return { ...f, screen: t ? screen(t.x, groundHeight(t.x, t.z) + t.r * 0.42, t.z) : null };
    })(),
  };
}

let lookoutSeen = 0;

/** A reveal's camera look (while its card is up) and, after it, the companion's stroll to the newest islet's look-out. */
export function pollIslandMoments(director: WorldDirector): void {
  // plants: Mallow tends a checked habit's plant (plantsBridge.ts)
  pollPlants(director);
  const m = useIslandMoments.getState();
  director.islands.setFocus(m.focus);
  if (m.lookout === lookoutSeen) return;
  lookoutSeen = m.lookout;
  director.wander.walkTo('islet');
}
