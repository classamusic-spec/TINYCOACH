/**
 * World layout — one place that knows where things live on the island so
 * terrain, grass scatter, flowers, and props never overlap.
 */
export const ISLAND_R = 3.5;
export const PET_SPOT = { x: 0, z: 0, r: 0.95 };
export const POND = { x: -1.85, z: 0.95, rx: 0.86, rz: 0.62 };
export const HOUSE = { x: 2.05, z: -1.95, r: 0.95 };
export const TREE_A = { x: -1.75, z: -1.55 };
export const TREE_B = { x: 1.05, z: -2.45 };

/** Winding path from the front edge to the companion's spot. */
export function pathX(z: number): number {
  return 0.22 * Math.sin(z * 1.35 + 0.4);
}

export function pathDistance(x: number, z: number): number {
  if (z < PET_SPOT.z + 0.4) return 99;
  return Math.abs(x - pathX(z));
}

export function inPond(x: number, z: number, pad = 0): boolean {
  const dx = (x - POND.x) / (POND.rx + pad);
  const dz = (z - POND.z) / (POND.rz + pad);
  return dx * dx + dz * dz < 1;
}

export function blocked(x: number, z: number, pad = 0): boolean {
  if (Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z) < PET_SPOT.r + pad) return true;
  if (pathDistance(x, z) < 0.3 + pad) return true;
  if (inPond(x, z, 0.12 + pad)) return true;
  if (Math.hypot(x - HOUSE.x, z - HOUSE.z) < HOUSE.r + pad) return true;
  if (Math.hypot(x - TREE_A.x, z - TREE_A.z) < 0.28 + pad) return true;
  if (Math.hypot(x - TREE_B.x, z - TREE_B.z) < 0.25 + pad) return true;
  return Math.hypot(x, z) > ISLAND_R - 0.18;
}
