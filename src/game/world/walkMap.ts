/**
 * The companion's walk map — where it may stroll on the island and what is worth visiting there. Pure (no
 * three.js): the WorldDirector builds one per place / season / year trees / set of visitors / form, the wander brain plans on
 * it, and the unit tests check it.
 *
 * - Obstacles have a body reach `r` (ground to 0.75 high) and, for tall things, a crown: their reach in each of
 *   CROWN_SLICES height bands (0.75–1.75) and CROWN_SECTORS directions, measured from the meshes (walkMeasure.ts:
 *   the meadow's trees, the cottage's eaves, a place's pines, blooms, crystals, gems). The walking form has its own
 *   body clearance and crown span per band (gait.ts, measured from the rig), so wide ears never brush a canopy and
 *   the body never touches a prop. Low props are plain circles sized from their built meshes.
 * - The pond is an ellipse with its rim stones; the sandy path is walkable. A radius cap around home and a front cap
 *   keep the phone framing good (the Home camera follows the companion, but never shows the island's edge).
 * - Spots are curated per place: home, the pond's bank, the front lawn's flowers, along the path, the cottage door
 *   (or the greenhouse), this week's flower bed, the mailbox, the bench, a few of the place's own pieces, a
 *   greeting spot near each visitor and, after Prism, a look-out toward the newest islet. A spot a place hides, or that
 *   would be blocked or hidden from the camera, is dropped.
 * - Rooted habits' plants (world/rooted.ts) stand on the outer ring, outside the stroll radius; each is still added as
 *   a low obstacle where it stands in this place.
 */
import type { VisitorId } from '@/game/rules/visitors';
import type { Season } from './seasons';
import { BENCH, BUSH_REACH, BUSHES, COTTAGE_YAW, GROVE, HOUSE, LANTERN, MAILBOX, PET_SPOT, POND, SEASON_NOOK, SNOWMAN, TOADSTOOLS, pathX } from './layout';

// (b7 morning) `stargaze`: it sits and watches the sky (a night of shooting stars, an aurora); never picked on a stroll
export type Activity = 'smell' | 'peek' | 'sky' | 'sit' | 'stretch' | 'greet' | 'admire' | 'knock' | 'look' | 'stargaze';

/** Crown bands: CROWN_SLICES slices of CROWN_SLICE from CROWN_BASE up; CROWN_SECTORS directions around. */
export const CROWN_BASE = 0.75;
export const CROWN_SLICE = 0.25;
export const CROWN_SLICES = 4;
export const CROWN_SECTORS = 16;

export interface Obstacle {
  x: number;
  z: number;
  /** Reach at body height (ground to 0.75). */
  r: number;
  /** Largest crown reach (0.75–1.75); 0 for low things. */
  rTop: number;
  /** Highest point above the ground (tall things in front can hide the companion from the camera). */
  top: number;
  tag: string;
  /** Crown reach per [slice * CROWN_SECTORS + sector] (sector of atan2(dz, dx) from its centre); else `rTop` all round. */
  crown?: readonly number[];
  /**
   * Set when home itself is within this crown's reach for the walking form (a big canopy behind the clearing): home is
   * the art-checked spot, so anywhere at least this far from it (moving away from it) is fine for that crown.
   */
  homeDist?: number;
}

/** A piece of scenery measured from its meshes (walkMeasure.ts). */
export type Piece = Omit<Obstacle, 'tag'> & { tag?: string };

export interface VisitorPlace {
  id: VisitorId;
  x: number;
  z: number;
  /** Footprint: how far it roams from its spot plus its body. */
  r: number;
  /** Perched on the bench or sitting in the pond: greeted from the bench's front / the pond's bank. */
  perch?: 'bench' | 'pond';
}

export interface Spot {
  id: string;
  x: number;
  z: number;
  /** Heading to face while there (0 = +z, toward the Home camera). */
  face: number;
  activity: Activity;
  /** The visitor greeted from here. */
  visitor?: VisitorId;
  /** Relative chance of being picked. */
  weight: number;
}

/**
 * moment (b4 r2): the Home camera's line of sight to the companion's face, for judging spots: the horizontal direction
 * toward the camera (unit), how steeply it looks down (tan of its pitch) and the face's height. Phones pass their own
 * (home's phone camera turns a little left and looks down 22°); without one, the wide Home camera (in front, 16°).
 */
export interface Sight {
  dx: number;
  dz: number;
  rise: number;
  face: number;
}

export interface WalkMapInput {
  /** moment (b4 r2): the camera's line of sight (phones); spots where a prop (even the one visited) hides the face drop. */
  sight?: Sight | null;
  env: string;
  /** Winter (kept for older callers: the same as `season: 'winter'`). */
  winter?: boolean;
  /** The season the island wears (seasonDressing.ts props by the door and the bench); null/absent = none. */
  season?: Season | null;
  /** Year trees standing by the cottage (datedMoments.ts; layout.ts GROVE spots, in order). */
  grove?: number;
  visitors?: readonly VisitorPlace[];
  /**
   * Measured scenery that is standing in this place: the meadow's trees (not in the realms), the cottage (not in the
   * greenhouse, Starlight grove or Prism isle) and the place's own pieces.
   */
  pieces?: readonly Piece[];
  /** Flowers growing in this week's bed (none: nothing to smell there yet). */
  bedBlooms?: number;
  /** The walking form's clearances (gait.ts): body radius and crown span per band. */
  body?: number;
  crown?: readonly number[];
  /** Island decor placed here (world/decor.ts `decorWalk`): its footprints, and the pieces worth a visit. */
  decor?: { obstacles: readonly Obstacle[]; spots: readonly DecorSpot[] };
  /** Rooted habits' plants on the outer ring (world/rooted.ts): low obstacles where they stand in this place. */
  plants?: readonly { x: number; z: number; r: number; top: number }[];
  /** The newest islet (world/islets.ts), after Prism: a look-out spot on its side of the lawn. */
  islet?: { x: number; z: number } | null;
  /** flavor pass (watch): Watch mode adds a spot to sit and watch the snail from, when it has no greeting spot. */
  watchSnail?: boolean;
}

/** A placed decor piece the companion may visit: it stands just outside `r`, facing it. */
export interface DecorSpot {
  id: string;
  x: number;
  z: number;
  r: number;
  activity: Activity;
  weight: number;
}

export interface WalkMap {
  env: string;
  /** moment (b4 r2): the line of sight spots were judged with (null: the wide Home camera's). */
  sight?: Sight | null;
  body: number;
  crown: readonly number[];
  crownMax: number;
  obstacles: Obstacle[];
  spots: Spot[];
  /** Waypoints for planning around obstacles (all walkable). */
  nodes: { x: number; z: number }[];
  /** Clear / blocked segments between waypoints, filled in as plans need them. */
  edges: Map<number, boolean>;
}

export const HOME = { x: PET_SPOT.x, z: PET_SPOT.z } as const;
/** How far from home it may stroll (the Home camera follows; beyond this the island's rim crowds the frame). */
export const MAX_RADIUS = 2.0;
/** Never closer to the camera than this (z): the front edge of the island would show under the companion. */
export const MAX_FRONT = 1.7;
/** Pond rim stones reach about this far past the water's edge (they are low: feet may brush their outer edge). */
const POND_RIM = 0.1;
/** Path checks sample segments this finely (world units). */
const SAMPLE = 0.04;
/** Pitch of the Home camera's line of sight (≈16°) and the face height it aims at. */
const SIGHT_RISE = 0.29;
const FACE_Y = 0.55;
const BODY_Y = 0.35;
/** Default clearances (a Budling). */
const DEFAULT_CROWN: readonly number[] = [0.59, 0.74, 0.73, 0.24];

/** Realms hide the meadow's trees; Starlight grove and Prism isle hide the cottage; the greenhouse replaces it. */
export const REALMS = ['env-blossom', 'env-starbloom', 'env-prism'] as const;
export const isRealm = (env: string) => (REALMS as readonly string[]).includes(env);
export const cottageShown = (env: string) => env !== 'env-greenhouse' && env !== 'env-starbloom' && env !== 'env-prism';

/** Week bed (weeklyBed.ts): an arc around the cottage, radii 0.735–1.045, from 46° to 106° (90° = toward +z). */
const BED = { r: 0.89, half: 0.155, a0: 46, a1: 106 } as const;

/** Season props by the cottage door (the snowman's spot) and in the bench nook: [radius, height] (seasonDressing.ts). */
const SEASON_PROPS: Record<Season, { door: [number, number]; nook: [number, number] | null }> = {
  winter: { door: [0.26, 0.64], nook: null },
  spring: { door: [0.26, 0.32], nook: [0.2, 0.3] },
  summer: { door: [0.26, 0.82], nook: [0.2, 0.7] },
  autumn: { door: [0.26, 0.26], nook: [0.2, 0.22] },
};
/** A grown year tree's reach and height (datedMoments.ts: crown ≤ 0.25 across, ≤ 0.78 tall). */
const YEAR_TREE: [number, number] = [0.17, 0.8];

/**
 * The island's low fixed props, sized from their built meshes (the trees and cottage come measured, as pieces), plus
 * the season's props (the snowman, tulips, sunflowers, pumpkins) and the year trees.
 */
export function baseObstacles(winter = false, season: Season | null = winter ? 'winter' : null, grove = 0): Obstacle[] {
  const o: Obstacle[] = [];
  const add = (tag: string, x: number, z: number, r: number, rTop: number, top: number) => o.push({ tag, x, z, r, rTop, top });
  // Measured reaches (layout.ts BUSH_REACH; re-measured by tests/unit/bench-clear.test.ts).
  BUSHES.forEach(([x, z], i) => add(`bush-${i}`, x, z, BUSH_REACH[i] ?? 0.6, 0, 0.65));
  add('toadstools', TOADSTOOLS.x, TOADSTOOLS.z, 0.27, 0, 0.24);
  add('bench', BENCH.x, BENCH.z, 0.35, 0, 0.44);
  add('mailbox', MAILBOX.x, MAILBOX.z, 0.17, 0, 0.64);
  add('lantern', LANTERN.x, LANTERN.z, 0.27, 0.27, 0.8);
  // the week bed's soil arc (always there: it rings the cottage pad in every place)
  for (let a = BED.a0; a <= BED.a1 + 1e-6; a += 7.5) {
    const t = (a * Math.PI) / 180;
    add('bed', HOUSE.x + Math.cos(t) * BED.r, HOUSE.z + Math.sin(t) * BED.r, BED.half + 0.045, 0, 0.32);
  }
  const props = season ? SEASON_PROPS[season] : null;
  if (props) {
    add(season === 'winter' ? 'snowman' : `season-${season}`, SNOWMAN.x, SNOWMAN.z, props.door[0], 0, props.door[1]);
    if (props.nook) add(`season-${season}-nook`, SEASON_NOOK.x, SEASON_NOOK.z, props.nook[0], 0, props.nook[1]);
  }
  for (let i = 0; i < Math.min(grove, GROVE.length); i += 1) add('year-tree', GROVE[i]!.x, GROVE[i]!.z, YEAR_TREE[0], 0, YEAR_TREE[1]);
  return o;
}

/** Distance from (x, z) to the pond's water edge (first-order, accurate near the rim; negative inside). */
export function pondGap(x: number, z: number): number {
  const u = (x - POND.x) / POND.rx;
  const v = (z - POND.z) / POND.rz;
  const f = Math.hypot(u, v);
  if (f < 1e-6) return -Math.min(POND.rx, POND.rz);
  return (f - 1) / (Math.hypot(u / POND.rx, v / POND.rz) / f);
}

const SECTOR = (Math.PI * 2) / CROWN_SECTORS;
/** Unit vectors of the sector edges (edge e at angle −π + e·SECTOR). */
const EDGE_X = Array.from({ length: CROWN_SECTORS }, (_, e) => Math.cos(-Math.PI + e * SECTOR));
const EDGE_Z = Array.from({ length: CROWN_SECTORS }, (_, e) => Math.sin(-Math.PI + e * SECTOR));

/**
 * Does an obstacle's crown reach into the walking form's crown? Per height band, the crown is a star: sector k is a
 * wedge out to its measured reach. The form's crown is a disc of that band's span around (dx, dz) (relative to the
 * obstacle); they touch if the disc comes nearer the star than its span — measured exactly, to the arc of the
 * sector it faces and to every radial edge between sectors.
 */
function crownHits(map: Pick<WalkMap, 'crown' | 'crownMax'>, ob: Obstacle, dx: number, dz: number, d: number): boolean {
  if (!ob.crown) return d < ob.rTop + map.crownMax;
  const k = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * CROWN_SECTORS) % CROWN_SECTORS;
  for (let j = 0; j < CROWN_SLICES; j += 1) {
    const span = map.crown[j] ?? 0;
    if (span <= 0) continue;
    const base = j * CROWN_SECTORS;
    // the arc it faces
    if (d - ob.crown[base + k]! < span) return true;
    // the radial edges (edge e lies between sectors e − 1 and e, as long as the longer of the two)
    for (let e = 0; e < CROWN_SECTORS; e += 1) {
      const along = dx * EDGE_X[e]! + dz * EDGE_Z[e]!;
      if (along <= 0) continue; // behind the centre: no nearer than d
      const len = Math.max(ob.crown[base + e]!, ob.crown[base + ((e + CROWN_SECTORS - 1) % CROWN_SECTORS)]!);
      const t = Math.min(along, len);
      const ex = dx - EDGE_X[e]! * t;
      const ez = dz - EDGE_Z[e]! * t;
      if (ex * ex + ez * ez < span * span) return true;
    }
  }
  return false;
}

/** Is (x, z) a place the companion's centre may stand? (`slack` > 0 forgives that much, < 0 asks for more room.) */
export function walkable(map: Pick<WalkMap, 'obstacles' | 'body' | 'crown' | 'crownMax'>, x: number, z: number, slack = 0): boolean {
  const hx = x - HOME.x;
  const hz = z - HOME.z;
  const rm = MAX_RADIUS + slack;
  if (hx * hx + hz * hz > rm * rm || z > MAX_FRONT + slack) return false;
  if (pondGap(x, z) < POND_RIM + map.body - slack) return false;
  for (const ob of map.obstacles) {
    const dx = x - ob.x;
    const dz = z - ob.z;
    const d2 = dx * dx + dz * dz;
    const rb = ob.r + map.body - slack;
    if (d2 < rb * rb) return false;
    if (ob.rTop > 0) {
      const far = ob.rTop + map.crownMax - slack;
      if (d2 < far * far) {
        const d = Math.sqrt(d2);
        // never deeper into a crown than home (the spot it has always stood on); farther away is always fine
        if (ob.homeDist === undefined || d < ob.homeDist - 1e-9) {
          if (crownHits(map, ob, dx, dz, d + slack)) return false;
        }
      }
    }
  }
  return true;
}

/** Every sample along a → b is walkable (the ends get a hair of slack for rounding). */
export function segmentClear(map: Pick<WalkMap, 'obstacles' | 'body' | 'crown' | 'crownMax'>, ax: number, az: number, bx: number, bz: number): boolean {
  const len = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(len / SAMPLE));
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const slack = i === 0 || i === n ? 0.005 : 0;
    if (!walkable(map, ax + (bx - ax) * t, az + (bz - az) * t, slack)) return false;
  }
  return true;
}

/**
 * Can the Home camera (in front, looking down ~16°) see a companion standing at (x, z)? Tall things in front hide its
 * face; mid-height things right in front (the lantern, the mailbox, a bush) would stand across its body.
 * moment (b4 r2): with a `sight` (phones), along that camera's own line of sight and to the form's own face height, and
 * what it came to see counts too (from behind the mailbox, the mailbox stood in front of a Sprout's face).
 */
export function inView(obstacles: readonly Obstacle[], x: number, z: number, target?: readonly [number, number], sight?: Sight | null): boolean {
  const dx = sight ? sight.dx : 0;
  const dz = sight ? sight.dz : 1;
  const rise = sight ? sight.rise : SIGHT_RISE;
  const face = sight ? sight.face : FACE_Y;
  const body = sight ? Math.min(BODY_Y, face * 0.65) : BODY_Y;
  const low = sight ? Math.min(0.4, face * 0.8) : 0.4;
  for (const ob of obstacles) {
    const ox = ob.x - x;
    const oz = ob.z - z;
    const along = ox * dx + oz * dz; // toward the camera
    if (along <= 0 || ob.top < low) continue;
    // (what it came to see may stand in front of it — the wide view only)
    if (!sight && target && Math.hypot(ob.x - target[0], ob.z - target[1]) < 0.05) continue;
    const rad = Math.max(ob.r, ob.rTop);
    const ahead = Math.max(0, along - rad); // how far in front (toward the camera) its near edge is
    const side = Math.abs(ox * dz - oz * dx);
    if (side < rad + 0.3 && face + rise * ahead < ob.top) return false;
    if (side < rad + 0.25 && body + rise * ahead < ob.top) return false;
  }
  return true;
}

const headingTo = (fx: number, fz: number, tx: number, tz: number) => Math.atan2(tx - fx, tz - fz);

/** The first candidate that is walkable, in view of the camera and reachable from home; null if none. */
function firstFree(map: WalkMap, list: readonly [number, number][], target?: readonly [number, number]): [number, number] | null {
  for (const [x, z] of list) {
    if (walkable(map, x, z) && inView(map.obstacles, x, z, target, map.sight) && planPath(map, HOME, { x, z })) return [x, z];
  }
  return null;
}

/** Standing spots around (cx, cz) at the given distances, nearest-to-home side first. */
function ringAround(cx: number, cz: number, dists: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  const toHome = Math.atan2(HOME.x - cx, HOME.z - cz);
  for (const d of dists) {
    for (let k = 0; k < 12; k += 1) {
      // 0, +30°, −30°, +60°, … around the direction toward home
      const off = (Math.ceil(k / 2) * (k % 2 ? 1 : -1) * Math.PI) / 6;
      const a = toHome + off;
      out.push([cx + Math.sin(a) * d, cz + Math.cos(a) * d]);
    }
  }
  return out;
}

/** A point on the pond's bank (ellipse parameter t), `out` beyond the water's edge. */
function bank(t: number, out: number): [number, number] {
  const ex = Math.cos(t) * POND.rx;
  const ez = Math.sin(t) * POND.rz;
  const nx = Math.cos(t) / POND.rx;
  const nz = Math.sin(t) / POND.rz;
  const nl = Math.hypot(nx, nz);
  return [POND.x + ex + (nx / nl) * out, POND.z + ez + (nz / nl) * out];
}

function buildSpots(map: WalkMap, input: WalkMapInput): Spot[] {
  const spots: Spot[] = [];
  const env = input.env;
  const visitors = input.visitors ?? [];
  const push = (s: Spot | null) => {
    if (s) spots.push(s);
  };
  const spotAt = (id: string, p: [number, number] | null, faceTo: [number, number] | number, activity: Activity, weight = 1, visitor?: VisitorId): Spot | null => {
    if (!p) return null;
    const face = typeof faceTo === 'number' ? faceTo : headingTo(p[0], p[1], faceTo[0], faceTo[1]);
    return { id, x: p[0], z: p[1], face, activity, weight, ...(visitor ? { visitor } : {}) };
  };
  const reach = map.body + 0.05;

  // The pond's bank (right side, toward home): peek in — or say hello to the frog on its lily pad.
  const frog = visitors.find((v) => v.id === 'frog');
  const bankAt = (deg: number, extra = 0) => bank((deg * Math.PI) / 180, POND_RIM + map.body + 0.02 + extra);
  const pondSpot = firstFree(map, [-20, -5, 10, -35, 25, -50, 40].flatMap((d) => [bankAt(d), bankAt(d, 0.12)]));
  push(spotAt('pond', pondSpot, frog ? [frog.x, frog.z] : [POND.x, POND.z], frog ? 'greet' : 'peek', 1.2, frog?.id));

  // Flowers on the front lawn (each step blooms nearest it), right and left of the path.
  // (to the side of the lantern's line of sight: from the camera it would stand in front of the companion's feet)
  push(spotAt('flowers-right', firstFree(map, [[1.02, 0.5], [0.98, 0.7], [1.1, 0.3], [0.78, 0.85]]), 0.55, 'smell'));
  push(spotAt('flowers-left', firstFree(map, [[-0.42, 1.22], [-0.3, 1.45], [-0.55, 0.95]]), -0.5, 'smell'));
  // Along the path toward the camera: look up at the sky.
  push(spotAt('path', firstFree(map, [[pathX(1.45), 1.45], [pathX(1.3), 1.3], [pathX(1.15), 1.15]]), 0, 'sky', 0.8));

  // The cottage door — or the greenhouse — and this week's flower bed.
  const door = [Math.sin(COTTAGE_YAW), Math.cos(COTTAGE_YAW)] as const;
  const doorAt = (d: number, side = 0): [number, number] => [HOUSE.x + door[0] * d + door[1] * side, HOUSE.z + door[1] * d - door[0] * side];
  const doorTries = [doorAt(1.3), doorAt(1.4), doorAt(1.5), doorAt(1.5, -0.15), doorAt(1.62), doorAt(1.62, -0.2), doorAt(1.75, -0.25)];
  if (cottageShown(env)) push(spotAt('door', firstFree(map, doorTries), [HOUSE.x, HOUSE.z], 'knock', 0.9));
  else if (env === 'env-greenhouse') push(spotAt('greenhouse', firstFree(map, doorTries), [HOUSE.x, HOUSE.z], 'peek', 0.9));
  if ((input.bedBlooms ?? 0) > 0) {
    const bedAt = (deg: number, r: number): [number, number] => [HOUSE.x + Math.cos((deg * Math.PI) / 180) * r, HOUSE.z + Math.sin((deg * Math.PI) / 180) * r];
    const p = firstFree(map, [bedAt(100, 1.62), bedAt(100, 1.7), bedAt(96, 1.7), bedAt(104, 1.65), bedAt(108, 1.65), bedAt(94, 1.78), bedAt(110, 1.75)]);
    push(spotAt('week-bed', p, [HOUSE.x + Math.cos(1.33) * BED.r, HOUSE.z + Math.sin(1.33) * BED.r], 'smell', 0.9));
  }

  // The mailbox (look up at its flag) and the bench (sit by it — or greet whoever perches there).
  push(spotAt('mailbox', firstFree(map, ringAround(MAILBOX.x, MAILBOX.z, [0.17 + reach + 0.04, 0.8, 0.9]), [MAILBOX.x, MAILBOX.z]), [MAILBOX.x, MAILBOX.z], 'admire', 0.8));
  const perched = visitors.filter((v) => v.perch === 'bench');
  const benchFront = (d: number, side: number): [number, number] => [
    BENCH.x + Math.sin(BENCH.rot) * d + Math.cos(BENCH.rot) * side,
    BENCH.z + Math.cos(BENCH.rot) * d - Math.sin(BENCH.rot) * side,
  ];
  const benchSpot = firstFree(map, [benchFront(0.88, 0.15), benchFront(0.95, 0.35), benchFront(1.05, 0.5), benchFront(1.2, 0.6), benchFront(1.35, 0.75), benchFront(1.5, 0.9)]);
  if (perched.length) push(spotAt(`greet-${perched[0]!.id}`, benchSpot, [perched[0]!.x, perched[0]!.z], 'greet', 1.3, perched[0]!.id));
  else push(spotAt('bench', benchSpot, 0.25, 'sit', 0.8));

  // Visitors on the lawn: stand a little way off, facing them, and wave.
  for (const v of visitors) {
    if (v.perch) continue;
    const p = firstFree(map, ringAround(v.x, v.z, [v.r + reach + 0.08, v.r + reach + 0.3, v.r + reach + 0.55]), [v.x, v.z]);
    push(spotAt(`greet-${v.id}`, p, [v.x, v.z], 'greet', 1.3, v.id));
  }
  // flavor pass (watch): in Watch mode the bigger forms (no room beside the snail by the bench) sit a little way off
  // and watch it instead (pet/watchPotter.ts)
  const snail = input.watchSnail ? visitors.find((v) => v.id === 'snail') : undefined;
  if (snail && !spots.some((s) => s.visitor === 'snail')) {
    const p = firstFree(map, ringAround(snail.x, snail.z, [0.8, 1.05, 1.3, 1.55].map((d) => snail.r + reach + d)), [snail.x, snail.z]);
    push(spotAt('watch-snail', p, [snail.x, snail.z], 'sit', 1.3, 'snail'));
  }

  // The newest islet: a look-out on its side of the lawn, gazing up toward it over a shoulder (a profile, not a back).
  if (input.islet) {
    const d = Math.hypot(input.islet.x, input.islet.z) || 1;
    const ux = input.islet.x / d;
    const uz = input.islet.z / d;
    // straight toward it first; behind the clearing the trees' crowns often close the way for the bigger forms, so
    // then further round to the side of the lawn that faces it
    const tries: [number, number][] = [];
    for (const off of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5]) {
      for (const r of [1.85, 1.6, 1.35, 1.1]) {
        tries.push([HOME.x + (ux * Math.cos(off) - uz * Math.sin(off)) * r, HOME.z + (uz * Math.cos(off) + ux * Math.sin(off)) * r]);
      }
    }
    let at = firstFree(map, tries);
    if (!at) {
      // a big form hemmed in on that side (the pond, the trees): the open lawn that faces it best
      const nodes = map.nodes
        .filter((n) => Math.hypot(n.x - HOME.x, n.z - HOME.z) > 0.7)
        .sort((a, b) => (b.x - HOME.x) * ux + (b.z - HOME.z) * uz - ((a.x - HOME.x) * ux + (a.z - HOME.z) * uz));
      at = firstFree(map, nodes.map((n) => [n.x, n.z] as [number, number]));
    }
    if (at) push(spotAt('islet', at, headingTo(at[0], at[1], input.islet.x, input.islet.z) * 0.55, 'sky', 0.7));
  }

  // The place's own pieces: smell a lawn bloom, admire a crystal or a gem, look up at something tall.
  const pieces = (input.pieces ?? [])
    .filter((p) => p.tag !== 'tree' && p.tag !== 'cottage' && Math.hypot(p.x - HOME.x, p.z - HOME.z) < MAX_RADIUS + 0.9)
    .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
  let n = 0;
  for (const piece of pieces) {
    if (n >= 3) break;
    const near = piece.r + reach;
    const p = firstFree(map, ringAround(piece.x, piece.z, [near, near + 0.15, near + 0.3, near + 0.5, near + 0.75]), [piece.x, piece.z]);
    if (!p || spots.some((s) => Math.hypot(s.x - p[0], s.z - p[1]) < 0.45)) continue;
    const activity: Activity = env === 'env-blossom' && piece.top < 0.6 ? 'smell' : piece.top > 1.2 ? 'sky' : 'admire';
    push(spotAt(`piece-${n}`, p, [piece.x, piece.z], activity, 0.9));
    n += 1;
  }

  // Island decor: smell the flower bed, admire the birdbath, sit by the picnic blanket (when there is room).
  for (const d of input.decor?.spots ?? []) {
    const near = d.r + reach;
    const p = firstFree(map, ringAround(d.x, d.z, [near, near + 0.15, near + 0.3]), [d.x, d.z]);
    if (!p || spots.some((s) => Math.hypot(s.x - p[0], s.z - p[1]) < 0.35)) continue;
    push(spotAt(d.id, p, [d.x, d.z], d.activity, d.weight));
  }
  return spots;
}

/** Waypoints on rings around home (plus home itself), kept only where walkable. */
function buildNodes(map: WalkMap): { x: number; z: number }[] {
  const nodes: { x: number; z: number }[] = [{ x: HOME.x, z: HOME.z }];
  for (const [r, n] of [
    [0.55, 8],
    [0.95, 12],
    [1.3, 14],
    [1.65, 16],
    [1.95, 18],
  ] as [number, number][]) {
    for (let k = 0; k < n; k += 1) {
      const a = (k / n) * Math.PI * 2 + r;
      const x = HOME.x + Math.sin(a) * r;
      const z = HOME.z + Math.cos(a) * r;
      if (walkable(map, x, z, -0.02)) nodes.push({ x, z });
    }
  }
  return nodes;
}

export function buildWalkMap(input: WalkMapInput): WalkMap {
  const obstacles = baseObstacles(!!input.winter, input.season !== undefined ? input.season : input.winter ? 'winter' : null, input.grove ?? 0);
  for (const v of input.visitors ?? []) {
    if (v.perch === 'pond') continue; // the pond itself keeps everyone out
    obstacles.push({ tag: `visitor-${v.id}`, x: v.x, z: v.z, r: v.r, rTop: 0, top: 0.3 });
  }
  for (const p of input.pieces ?? []) obstacles.push({ ...p, tag: p.tag ?? 'piece' });
  for (const o of input.decor?.obstacles ?? []) obstacles.push({ ...o });
  for (const p of input.plants ?? []) obstacles.push({ tag: 'plant', x: p.x, z: p.z, r: p.r, rTop: 0, top: p.top });
  const crown = input.crown ?? DEFAULT_CROWN;
  const crownMax = Math.max(0, ...crown);
  // home is the art-checked spot in every place: crowns that reach it never push the walk deeper in than it
  for (const ob of obstacles) {
    if (ob.rTop <= 0) continue;
    const dx = HOME.x - ob.x;
    const dz = HOME.z - ob.z;
    const d = Math.hypot(dx, dz);
    if (d < ob.rTop + crownMax && crownHits({ crown, crownMax }, ob, dx, dz, d)) ob.homeDist = d;
  }
  const map: WalkMap = {
    env: input.env,
    sight: input.sight ?? null,
    body: input.body ?? 0.5,
    crown,
    crownMax,
    obstacles,
    spots: [],
    nodes: [],
    edges: new Map(),
  };
  map.nodes = buildNodes(map);
  map.spots = buildSpots(map, input);
  return map;
}

/**
 * Straight segments from `from` to `to` around obstacles: the direct line if it is clear, else the shortest route
 * through the waypoints (A* over clear segments), pulled tight. Returns the points after `from`, or null.
 */
export function planPath(map: WalkMap, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number }[] | null {
  if (segmentClear(map, from.x, from.z, to.x, to.z)) return [{ x: to.x, z: to.z }];
  const nodes = map.nodes;
  const m = nodes.length;
  // indices: 0..m-1 waypoints, m = from, m + 1 = to (their segments are not cached: they move)
  const n = m + 2;
  const P = (i: number) => (i < m ? nodes[i]! : i === m ? from : to);
  const clear = (i: number, j: number) => {
    if (i >= m || j >= m) return segmentClear(map, P(i).x, P(i).z, P(j).x, P(j).z);
    const key = i < j ? i * m + j : j * m + i;
    let c = map.edges.get(key);
    if (c === undefined) {
      c = segmentClear(map, P(i).x, P(i).z, P(j).x, P(j).z);
      map.edges.set(key, c);
    }
    return c;
  };
  const h = (i: number) => Math.hypot(P(i).x - to.x, P(i).z - to.z);
  const g = new Array<number>(n).fill(Infinity);
  const prev = new Array<number>(n).fill(-1);
  const closed = new Array<boolean>(n).fill(false);
  g[m] = 0;
  for (;;) {
    let u = -1;
    let best = Infinity;
    for (let i = 0; i < n; i += 1) {
      if (closed[i] || g[i] === Infinity) continue;
      const f = g[i]! + h(i);
      if (f < best) {
        best = f;
        u = i;
      }
    }
    if (u < 0 || u === m + 1) break;
    closed[u] = true;
    for (let v = 0; v < n; v += 1) {
      if (closed[v] || v === u || v === m) continue;
      const w = Math.hypot(P(u).x - P(v).x, P(u).z - P(v).z);
      if (g[u]! + w >= g[v]!) continue;
      if (!clear(u, v)) continue;
      g[v] = g[u]! + w;
      prev[v] = u;
    }
  }
  if (g[m + 1] === Infinity) return null;
  const chain: number[] = [];
  for (let i = m + 1; i >= 0; i = prev[i]!) {
    chain.unshift(i);
    if (i === m) break;
  }
  // pull tight: from each point, jump to the farthest later point in plain sight
  const out: { x: number; z: number }[] = [];
  let i = 0;
  while (i < chain.length - 1) {
    let j = chain.length - 1;
    while (j > i + 1 && !clear(chain[i]!, chain[j]!)) j -= 1;
    out.push({ x: P(chain[j]!).x, z: P(chain[j]!).z });
    i = j;
  }
  return out;
}
