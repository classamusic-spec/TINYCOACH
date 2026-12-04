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
/** The cottage turns this far about y (props.ts buildCottage): its door faces (sin, cos) of it, toward the clearing. */
export const COTTAGE_YAW = -0.55;
/** Garden bench (turned `rot` about y; its seat faces local +z), the mailbox (door on local +x), the lantern post. */
export const BENCH = { x: -1.05, z: -2.15, rot: 0.5 } as const;
export const MAILBOX = { x: 1.25, z: 1.75, rot: -0.4 } as const;
export const LANTERN = { x: 0.78, z: 2.35 } as const;
/**
 * Bushes around the rim: x, z, scale (the right-hand one is smaller so it frames the week bed's weekend). b6: the one
 * behind the bench stands further back on the rim and a size smaller (it used to push through the backrest), clear
 * of every bench style with air to spare (tests/unit/bench-clear.test.ts).
 */
export const BUSHES: readonly (readonly [number, number, number])[] = [
  [-2.7, 0.6, 0.85],
  [2.75, 1.25, 1.1],
  [-1.125, -2.9, 0.7],
  [2.95, -0.5, 0.86],
];
/**
 * Each bush's reach on the ground at its scale, measured from its built leaves (the walk map and the finds keep this
 * far from its middle; tests/unit/bench-clear.test.ts measures them again, so a bush that grows must update this).
 */
export const BUSH_REACH: readonly number[] = [0.53, 0.63, 0.33, 0.47];
/** The toadstool ring left of the companion's clearing. */
export const TOADSTOOLS = { x: -1.25, z: -1.05 } as const;
/** Winter's snowman beside the cottage door (left of the week bed, clear of the door → companion walk). */
export const SNOWMAN = { x: HOUSE.x - 0.67, z: HOUSE.z + 0.53, yaw: -0.45 } as const;
/**
 * The other seasons' corners (seasonDressing.ts): the snowman's spot by the door holds spring's tulips, summer's
 * sunflowers or autumn's leaf pile and pumpkins; this nook at the bench's left end holds a smaller clump of each.
 */
export const SEASON_NOOK = { x: -1.52, z: -2.12 } as const;
/**
 * Where the year trees grow (datedMoments.ts), first year first: on the lawn by the cottage path, in front of the
 * blossom tree (clear of its crown, the door's walk and the snowman's spot; phones see the first one on Home), then
 * beside the blossom tree's trunk, then on the far side of the cottage.
 */
export const GROVE = [
  { x: 0.82, z: -1.66 },
  { x: 1.14, z: -1.86 },
  { x: HOUSE.x + 0.63, z: HOUSE.z + 0.55 },
] as const;

/**
 * Winding path from the front edge to the companion's spot: centre line x = amp · sin(z · freq + phase) from
 * z = start to the front edge, `halfWidth` either side. The island-top shader paints it from these same
 * numbers (island.ts), so the sand, the grass scatter and the stepping stones always agree.
 */
export const PATH = { amp: 0.22, freq: 1.35, phase: 0.4, start: PET_SPOT.z + 0.4, halfWidth: 0.3 } as const;

export function pathX(z: number): number {
  return PATH.amp * Math.sin(z * PATH.freq + PATH.phase);
}

export function pathDistance(x: number, z: number): number {
  if (z < PATH.start) return 99;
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
