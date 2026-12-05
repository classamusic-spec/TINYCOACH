/**
 * World layout — one place that knows where things live on the island so
 * terrain, grass scatter, flowers, and props never overlap.
 */
export const ISLAND_R = 3.5;
export const PET_SPOT = { x: 0, z: 0, r: 0.95 };
export const POND = { x: -1.85, z: 0.95, rx: 0.86, rz: 0.62 };
/**
 * The cottage's middle and its pad (no grass or meadow flowers within `r`). b10 (Mallow's house): it stood at
 * (2.05, −1.95) with a 0.95 pad; the cottage is 1.5 times the size now, so it stands further in, where its eaves and
 * back stay on the island, and its pad is as much bigger.
 */
export const HOUSE = { x: 1.85, z: -1.2, r: 1.4 };
export const TREE_A = { x: -1.75, z: -1.55 };
/** The blossom tree (b10: from (1.05, −2.45), back and left, so its crown clears the bigger cottage's roof). */
export const TREE_B = { x: 0.56, z: -2.7 };
/**
 * The cottage turns this far about y (props.ts buildCottage): its door faces (sin, cos) of it, toward the clearing.
 * b10 (Mallow's house): −0.75, from −0.55 — the door faces Mallow's home a little more, so its leaf swings open toward
 * the clearing, where the camera sees it, and the cottage's front (the window over the week bed) faces the camera.
 */
export const COTTAGE_YAW = -0.75;
/**
 * b10 (Mallow's house): the cottage's size. It was 0.95 (about 1.4 to the roof's tip, its door less than half of
 * Mallow); now 1.5 times that, so the house is Mallow's own (about 2.1 to the tip) and its round door one Mallow can
 * squish through.
 */
export const COTTAGE_SCALE = 1.425;
/**
 * b10: Mallow's round-topped door in the cottage's own frame (before COTTAGE_SCALE; props.ts cottageDoor): half its
 * width, its foot, where the round top springs from, its top, the wall's radius at its foot and the doorstep's reach
 * in front of the wall. The leaf is hinged on its left (as you face it) and swings outward to `open` radians.
 */
export const COTTAGE_DOOR = { half: 0.21, bottom: 0.05, spring: 0.42, top: 0.63, wall: 0.6, step: 0.27, open: 2.0 } as const;

/**
 * b10: a point on the ground `d` in front of the cottage's door (world units from the cottage's middle, along the way
 * the door faces), `side` to the door's right as you face it.
 */
export function doorAt(d: number, side = 0): { x: number; z: number } {
  const fx = Math.sin(COTTAGE_YAW);
  const fz = Math.cos(COTTAGE_YAW);
  return { x: HOUSE.x + fx * d + fz * side, z: HOUSE.z + fz * d - fx * side };
}
/**
 * The place's landmark's middle that the phone Home framing keeps in view beside Mallow (scene/cameraFit.ts
 * phoneHomeShot): every place has its landmark on the cottage's spot (the cottage, the greenhouse, the crystal cluster,
 * the gem shrine). b10 (Mallow's house): on the bigger cottage's door side, at its eaves (it was the old cottage's
 * middle, 0.8 up), so the door shows with Mallow without the camera stepping back from it.
 */
export const LANDMARK = { ...doorAt(0.3), y: 0.9 } as const;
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
  // (b10: from (2.95, −0.5) at 0.86, out to the rim at the fence's end and smaller, clear of the bigger cottage and
  // still beside the week bed's weekend)
  [3.15, -0.3, 0.6],
];
/**
 * Each bush's reach on the ground at its scale, measured from its built leaves (the walk map and the finds keep this
 * far from its middle; tests/unit/bench-clear.test.ts measures them again, so a bush that grows must update this).
 */
export const BUSH_REACH: readonly number[] = [0.53, 0.63, 0.33, 0.33];
/** The toadstool ring left of the companion's clearing. */
export const TOADSTOOLS = { x: -1.25, z: -1.05 } as const;
/** b10: a point round the cottage, `deg` degrees from +x toward +z (90° faces the camera), `r` from its middle. */
export function aroundHouse(deg: number, r: number): { x: number; z: number } {
  const a = (deg * Math.PI) / 180;
  return { x: HOUSE.x + Math.cos(a) * r, z: HOUSE.z + Math.sin(a) * r };
}

/**
 * Winter's snowman beside the cottage door. b10: at the wall on the door's left as you face it, behind the open leaf
 * (the door swings out that way), clear of the way Mallow walks to the door; it looks toward the Home camera.
 */
export const SNOWMAN = { ...aroundHouse(190, 1.08), yaw: 0.35 } as const;
/**
 * "Week in bloom" (weeklyBed.ts): the bed's soil ring round the cottage (inner and outer radius), its front and back
 * planting rows, and Monday's and Sunday's angles (degrees from +x toward +z; 90° faces the camera). One source for the
 * bed, the walk map and the marks. b10 (Mallow's house): the bigger cottage's footing reaches 0.9 from its middle, so
 * the ring sits further out (it was 0.77–1.01, Monday at 99°, Sunday at 53°), in front of the cottage under its
 * window, from just right of the doorstep.
 */
export const WEEK_BED = { rIn: 1.0, rOut: 1.24, front: 1.18, back: 1.06, mon: 104, sun: 62 } as const;
/**
 * The other seasons' corners (seasonDressing.ts): the snowman's spot by the door holds spring's tulips, summer's
 * sunflowers or autumn's leaf pile and pumpkins; this nook at the bench's left end holds a smaller clump of each.
 */
export const SEASON_NOOK = { x: -1.52, z: -2.12 } as const;
/**
 * Where the year trees grow (datedMoments.ts), first year first: on the lawn in front of the blossom tree (clear of its
 * crown, the cottage and the snowman's spot; phones see the first one on Home), then by the cottage's back wall, under
 * its eaves, round toward its far side. (b10: the bigger cottage stands where the first two grew.)
 */
export const GROVE = [
  { x: 0.45, z: -1.85 },
  { ...aroundHouse(222, 1.12) },
  { ...aroundHouse(246, 1.12) },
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
