/**
 * WorldCanvas ↔ islands (kept out of WorldCanvas so its hooks stay one line each): the per-frame input for the islands
 * layer (memoized from the islands store and the habit titles), the QA overrides (`islets=`, `isletReveal=`,
 * `isletSlots=`, `plants=`, `plantGrow=`), the diagnostics block and the look-out stroll after a reveal.
 */
import * as THREE from 'three';
import { isletOrder } from '@/game/rules/islets';
import { plantName, PLANT_SPOTS, type PlantSpecies } from '@/game/rules/rooted';
import { useHabits } from '@/stores/habitStore';
import { useIslandMoments, useIslands } from '@/stores/islandStore';
import { useProgress } from '@/stores/progressStore';
import type { IslandsInput } from '@/game/world/islandsLayer';
import type { PlantView } from '@/game/world/rooted';
import { groundHeight } from '@/game/world/island';
import type { WorldDirector } from './WorldDirector';

/** QA overrides (cleared by the hooks' `clear()`). */
const qa: { islets?: number; plants?: { n: number; bloom: 'mix' | 'all' | 'none' } } = {};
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

function samplePlants(n: number, bloom: 'mix' | 'all' | 'none'): PlantView[] {
  return Array.from({ length: Math.min(PLANT_SPOTS, n) }, (_, i) => ({
    habitId: `qa-${i}`,
    name: SAMPLE_NAMES[i % SAMPLE_NAMES.length]!,
    species: SAMPLE_SPECIES[i % SAMPLE_SPECIES.length]!,
    spot: i,
    bloom: bloom === 'all' || (bloom === 'mix' && i % 2 === 1),
  }));
}

const memo: { deps: unknown[]; value: IslandsInput } = { deps: [null, null, null, null, -1], value: { islets: [], plants: [] } };

/** The islands layer's input: memoized, so an ordinary frame hands the director the same object (and allocates nothing). */
export function islandsInput(): IslandsInput {
  const s = useIslands.getState();
  const habits = useHabits.getState().habits;
  const seed = useProgress.getState().deckSeed;
  const d = memo.deps;
  if (d[0] === s.islets && d[1] === s.plants && d[2] === habits && d[3] === seed && d[4] === qaVersion) return memo.value;
  memo.deps = [s.islets, s.plants, habits, seed, qaVersion];
  const islets = qa.islets !== undefined ? isletOrder(seed).slice(0, qa.islets) : s.islets.map((i) => i.id);
  const plants = qa.plants
    ? samplePlants(qa.plants.n, qa.plants.bloom)
    : s.plants.filter((p) => p.spot >= 0).map((p) => ({ habitId: p.habitId, name: plantName(p, habits), species: p.species, spot: p.spot, bloom: !!p.bloomedOn }));
  memo.value = { islets, plants };
  return memo.value;
}

/**
 * QA (`__THREE_GAME_TEST_HOOKS__.setState`): `islets=0…6|auto` (this person's order), `isletReveal=<slot>` (play its arrival again), `isletSlots=x:z:top:r/…` (try slot positions live), `plants=<n>|<n>:bloom|<n>:rooted|auto` (sample plants on the first n
 * spots; plain n mixes rooted and blooming), `plantGrow=<spot>`. Returns true when the key was one of these.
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
        qa.plants = { n: Math.max(0, Math.floor(Number(n) || 0)), bloom: mode === 'bloom' ? 'all' : mode === 'rooted' ? 'none' : 'mix' };
      }
      break;
    }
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
  };
}

let lookoutSeen = 0;

/** A reveal's camera look (while its card is up) and, after it, the companion's stroll to the newest islet's look-out. */
export function pollIslandMoments(director: WorldDirector): void {
  const m = useIslandMoments.getState();
  director.islands.setFocus(m.focus);
  if (m.lookout === lookoutSeen) return;
  lookoutSeen = m.lookout;
  director.wander.walkTo('islet');
}
