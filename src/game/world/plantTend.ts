/**
 * plants: where Mallow stands to tend a habit's plant (pure; the walk map's own checks, no three.js). Plants grow on
 * the outer ring, outside the stroll radius, so Mallow walks to the nearest open lawn toward the plant that it can
 * reach and the Home camera can see, and faces the plant there (scene/plantsBridge.ts walks it over). No standing
 * spot → no walk (the plant still sparkles).
 */
import { HOME, inView, MAX_RADIUS, planPath, walkable, type Spot, type WalkMap } from './walkMap';

/** The id of the stroll destination while tending (wander frame `spot`). */
export const TEND_SPOT = 'tend';
/** It stands no further than this from the plant's centre (further away it would read as standing somewhere else). */
export const TEND_REACH = 1.45;

/** Rings it tries, outermost first (just inside the stroll radius), and the steps around the plant's direction. */
const RINGS = [MAX_RADIUS - 0.04, 1.86, 1.74, 1.6, 1.45, 1.3];
const STEP = 0.13;

/**
 * The spot to tend the plant at (x, z) from where the companion stands now (`from`), or null. Closest to the plant
 * first; it must be walkable, in view of the Home camera (the plant itself may stand in front) and reachable.
 */
export function tendSpot(map: WalkMap, plant: { x: number; z: number }, from: { x: number; z: number } = HOME): Spot | null {
  const toPlant = Math.atan2(plant.x - HOME.x, plant.z - HOME.z);
  const cands: { x: number; z: number; d: number }[] = [];
  for (const r of RINGS) {
    for (let k = 0; k <= 10; k += 1) {
      const a = toPlant + Math.ceil(k / 2) * (k % 2 ? 1 : -1) * STEP;
      const x = HOME.x + Math.sin(a) * r;
      const z = HOME.z + Math.cos(a) * r;
      const d = Math.hypot(plant.x - x, plant.z - z);
      if (d <= TEND_REACH) cands.push({ x, z, d });
    }
  }
  cands.sort((a, b) => a.d - b.d);
  for (const c of cands) {
    if (!walkable(map, c.x, c.z) || !inView(map.obstacles, c.x, c.z, [plant.x, plant.z])) continue;
    if (!planPath(map, from, c)) continue;
    return { id: TEND_SPOT, x: c.x, z: c.z, face: Math.atan2(plant.x - c.x, plant.z - c.z), activity: 'smell', weight: 0 };
  }
  return null;
}
