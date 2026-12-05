/**
 * Where the island keeps its marks (batch b7, marks track): a fixed table of small lawn spots for each place, the same
 * in every season and year, so a mark never moves once it is laid. Pure (no three.js): rules/marks.ts lays the marks
 * on it, world/marks.ts draws them, and tests/unit/marks.test.ts measures every spot against everything that stands on
 * the island, in every place (the built meshes), as the finds' spots are measured.
 *
 * - **A garden, not a scatter.** A year of marks should read as a lovingly kept island, so the spots have a shape:
 *   a border of pebbles along both edges of the path, and small patches on the open lawn with grass between them,
 *   each patch one look: clover patches, drifts of petals and small flowers, the fireflies' glow buds where it is damp
 *   and shady (the pond's bank, under the trees and bushes, round the toadstools), and little rings of mushrooms by
 *   the rim (they stand up, so only where the companion never strolls).
 * - **Clear of everything.** Each spot keeps clear, by its reach plus a mark's, of the companion's spot at home, the
 *   path's sand, the pond and its rim stones, the cottage pad (and the greenhouse or a shrine), the trees, bushes,
 *   toadstools, bench, mailbox and lantern (every style), the week bed, the season corners and winter's drifts, the
 *   year trees, the plants' plots and tags (at the place's nudge), the decor slots, every find, the visitors' corners,
 *   the fence, the islets' bridges and the place's own pieces (pines, glowing toadstools, giant blooms, crystals,
 *   gems). One layout serves every place: a place only drops the spots its own things stand on.
 * - **Order.** Each look fills its spots in a fixed order: the pebbles from the companion's end of the path down to
 *   the front, the patches nearest the front lawn first (where the phone's Home camera looks), each patch from its
 *   middle out before the next begins, so the island fills outward from the companion in visible patches.
 */
import { BENCH, BUSH_REACH, BUSHES, GROVE, HOUSE, ISLAND_R, LANTERN, MAILBOX, PATH, PET_SPOT, POND, SEASON_NOOK, SNOWMAN, TOADSTOOLS, TREE_A, TREE_B, WEEK_BED, pathDistance, pathX } from './layout';
import { FIND_SPOTS, FIND_SPOTS_IN } from './findSpots';

export type MarkZone = 'path' | 'meadow' | 'rim';
export type MarkKind = 'pebble' | 'petal' | 'clover' | 'firefly' | 'mushroom';

export interface MarkSpot {
  /** Its index in its place's table. */
  i: number;
  x: number;
  z: number;
  zone: MarkZone;
  /** The look its patch (or the path's border) gives it. */
  kind: MarkKind;
  /** A turn (radians) and a 0..1 tone seeded by where it lies, so neighbours differ. */
  yaw: number;
  tone: number;
}

/** A mark's own reach on the ground at its fullest (world units): what every clearance below adds. */
export const MARK_REACH = 0.095;
/** Where the companion stands at home (its widest form's body, with room to turn): no mark under its feet. */
const HOME_CLEAR = 0.62;
/** The places a table is laid for (any other place uses the meadow's). */
export const MARK_PLACES = ['env-meadow', 'env-moonlight', 'env-greenhouse', 'env-woodland', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'] as const;
const placeOf = (env: string): string => ((MARK_PLACES as readonly string[]).includes(env) ? env : 'env-meadow');
/** The scatter's seed (changing it moves every mark on every island: never change it). */
const SEED = 0x7c3a91;

/* ------------------------------------------------------------------ what stands on the island */

type Circle = readonly [number, number, number];

/**
 * Each place's own pieces, measured from their meshes (walkMeasure.ts, as the director does): x, z, reach.
 * tests/unit/marks.test.ts measures them again, so a piece that moves or grows fails the test until this list follows.
 */
const PLACE_PIECES: Readonly<Record<string, readonly Circle[]>> = {
  'env-meadow': [],
  'env-moonlight': [[1, 1.2, 0.23], [-1, 0.5, 0.2], [1.9, 1.9, 0.27], [-2.2, -0.4, 0.24]],
  'env-greenhouse': [[1.85, -1.2, 1.15]],
  'env-woodland': [[-2.4, -0.9, 0.65], [-0.2, -2.95, 0.7], [-2.9, 1.5, 0.47], [1.6, 1, 0.44], [-0.9, 2.2, 0.36]],
  'env-blossom': [[-2.4, -1.45, 0.66], [-2.25, -2.2, 0.52], [-2.75, -0.4, 0.42], [-2.8, 0.25, 0.38], [2.85, 0.95, 0.37], [-1.75, -1.55, 0.51], [-1.35, -2.6, 0.4], [0.95, -2.95, 0.37], [-0.012, -2.215, 0.11], [0.86, 1.062, 0.16], [1.174, -2.895, 0.14], [1.46, 2.032, 0.15], [0.135, -2.567, 0.13], [-0.783, 1.407, 0.11], [0.325, 3.157, 0.17], [-2.499, -1.076, 0.12], [-1.111, 1.896, 0.15], [2.793, 0.907, 0.13], [-2.378, -0.66, 0.13], [0.18, -1.554, 0.14], [0.459, 1.993, 0.12], [0.136, -1.576, 0.14], [-0.974, -2.181, 0.13], [3.047, -0.074, 0.16], [-2.363, -0.723, 0.17]],
  'env-starbloom': [[-1.75, -1.55, 0.65], [1.75, -2.62, 0.49], [1.85, -1.2, 1], [-0.649, -2.057, 0.25], [-1.161, -2.066, 0.22], [1.92, 1.44, 0.23], [-2.855, -0.886, 0.21], [2.957, 0.944, 0.19], [0.314, -1.658, 0.34], [-2.051, 2.097, 0.27], [-0.898, -1.624, 0.28]],
  'env-prism': [[-1.75, -1.55, 0.15], [0.56, -2.7, 0.13], [1.85, -1.2, 1.01], [-2.75, 0.3, 0.34], [2.9, 0.7, 0.31], [-2.383, -0.081, 0.18], [-0.145, -1.409, 0.21], [-2.489, 1.719, 0.16], [-1.129, -1.431, 0.17], [-1.877, 2.107, 0.18]],
  // (b11) the Supporter pack's island themes: Cherry hillside's three cherry trunks and its azalea; Lantern cove's string
  // of lanterns, its lantern post, its rowboat and its beach rocks (their sand and fallen petals lie flat: marks may lie on them)
  'env-cherry': [[-2.6, -0.55, 0.09], [-0.7, -2.95, 0.1], [-2.9, 1.5, 0.08], [-0.9, 2.2, 0.23]],
  'env-cove': [[-2.65, -0.45, 0.45], [2.75, 0.15, 0.19], [-2.85, 1.55, 0.31], [-0.9, 2.2, 0.24]],
};

/**
 * The habits' ten plant spots where they stand in each place (world/rooted.ts `placeSpot`: a place's pieces nudge a few
 * along the ring), with their plot and name tag: no mark lies on a plot, whether or not a plant has grown there yet.
 */
const PLANT_AT: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  'env-meadow': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-2.85, -0.24], [0.47, 2.98], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
  'env-moonlight': [[0.892, 2.844], [-1.809, 1.907], [2.18, 0.55], [-2.85, -0.24], [0.47, 2.98], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
  'env-greenhouse': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-2.85, -0.24], [0.47, 2.98], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
  'env-woodland': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-2.86, -0.04], [0.47, 2.98], [-0.86, 2.9], [-2.211, 2.06], [2.33, 0.203], [0.802, -2.6], [-1.686, -2.13]],
  'env-blossom': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-1.735, 1.882], [0.677, 2.94], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [-0.436, -2.259], [-0.745, -2.923]],
  'env-starbloom': [[2.04, 2.005], [-0.824, 2.337], [2.18, 0.55], [-2.85, -0.24], [0.47, 2.98], [-0.86, 2.9], [-2.541, 1.776], [2.119, 0.989], [0.05, -2.6], [-2.674, -1.396]],
  'env-prism': [[2.04, 2.005], [-0.824, 2.337], [2.18, 0.55], [-2.826, -0.439], [0.47, 2.98], [-0.86, 2.9], [-2.942, -0.689], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
  'env-cherry': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-2.85, -0.24], [0.47, 2.98], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
  'env-cove': [[2.04, 2.005], [-1.809, 1.907], [2.18, 0.55], [-2.975, 0.167], [0.47, 2.98], [-0.86, 2.9], [-2.35, 1.9], [1.86, 1.21], [0.05, -2.6], [-2.57, -1.58]],
};
/** A plant's plot (0.21) and its tag beside it (in front and to the right), with a little air. */
const PLANT_CLEAR = 0.34;

/** The decor slots on the lawn at their largest (world/rooted.ts DECOR_RESERVED: the flower bed, the blanket, the birdbath). */
const DECOR_SLOTS: readonly Circle[] = [
  [1.55, 2.5, 0.33],
  [-1.53, 2.47, 0.36],
  [-1.75, -0.1, 0.2],
];

/** Where the islets' six bridges meet the rim in each place (world/islets.ts `bridgeEnds`). */
const BRIDGE_ENDS: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  'env-meadow': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.922, 1.489]],
  'env-moonlight': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.922, 1.489]],
  'env-greenhouse': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.922, 1.489]],
  'env-woodland': [[-1.738, -2.782], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.437, 2.195]],
  'env-blossom': [[-0.456, -3.248], [-3.153, -0.904], [0.286, -3.268], [-3.153, -0.904], [-0.513, -3.24], [-2.922, 1.489]],
  'env-starbloom': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.922, 1.489]],
  'env-prism': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.922, 1.489]],
  'env-cherry': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.23, -0.57], [-1.928, -2.654], [-2.751, 1.786]],
  'env-cove': [[-0.456, -3.248], [-2.719, -1.834], [0.793, -3.183], [-3.153, -0.904], [-1.928, -2.654], [-2.549, 2.064]],
};
const BRIDGE_CLEAR = 0.4;

/** Winter's snow drifts (world/atmosphere.ts DRIFTS): x, z, reach. A mark is never buried in winter. */
const DRIFTS: readonly Circle[] = [
  [-0.62, 0.72, 0.2], [0.42, -0.98, 0.17], [-1.6, 0.08, 0.24], [1.3, 0.9, 0.22], [0.98, 2.06, 0.19], [-1.18, 1.86, 0.18],
  // (b10: the right lawn's drift lies at the bush's foot now, as atmosphere.ts DRIFTS)
  [-2.35, -0.6, 0.26], [2.45, 0.95, 0.22], [-0.3, -2.3, 0.25],
];

/** The visitors who sit on the lawn (world/visitors.ts VISITOR_SPOTS: hedgehog, bunny, ladybug, snail), with their roam. */
const VISITOR_CORNERS: readonly Circle[] = [
  [-0.85, -0.85, 0.28],
  [-1.15, -0.33, 0.37],
  [-0.74, 1.36, 0.18],
  [-1.05, -1.5, 0.23],
];

/** The week bed's soil arc round the cottage pad (world/weeklyBed.ts, layout.ts WEEK_BED; degrees from +x toward +z). */
function inBed(x: number, z: number, pad: number): boolean {
  const r = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  if (r < WEEK_BED.rIn - 0.035 - pad || r > WEEK_BED.rOut + 0.035 + pad) return false;
  const a = (Math.atan2(z - HOUSE.z, x - HOUSE.x) * 180) / Math.PI;
  return a <= WEEK_BED.mon + 7 + pad * 60 && a >= WEEK_BED.sun - 7 - pad * 60;
}

/**
 * b10 (Mallow's house): the cottage's reach on the ground round its middle, in 16 directions (sector k: atan2(dz, dx)
 * from −π + k·22.5°), measured from its mesh (walkMeasure.ts measureFootprint; tests/unit/marks.test.ts measures it
 * again). The bigger cottage's wall and footing reach 0.92, its rain barrel and woodpile 1.19 at the back, its
 * doorstep 1.28 in front of the door: one radius for all of it (it was 1.01 round the old cottage) left the lawn
 * beside its wall bare. Places without the cottage (the greenhouse, a realm's shrine) keep this pad too.
 */
export const COTTAGE_FOOT: readonly number[] = [0.92, 0.92, 0.92, 0.92, 1.11, 1.1, 1.19, 1.14, 0.92, 0.92, 0.92, 0.99, 1.04, 1.28, 1.27, 0.92];
/** Is (x, z) on the cottage's pad (its footprint in that direction, plus `pad`)? */
function onCottage(x: number, z: number, pad: number): boolean {
  const dx = x - HOUSE.x;
  const dz = z - HOUSE.z;
  const k = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * COTTAGE_FOOT.length) % COTTAGE_FOOT.length;
  // (the neighbouring sectors too: a mark straddles a sector's edge)
  const n = COTTAGE_FOOT.length;
  const reach = Math.max(COTTAGE_FOOT[k]!, COTTAGE_FOOT[(k + 1) % n]!, COTTAGE_FOOT[(k + n - 1) % n]!);
  return dx * dx + dz * dz < (reach + pad) * (reach + pad);
}

/** The pond with its rim stones (they reach about 0.1 past the water), as an ellipse test with a pad. */
function nearPond(x: number, z: number, pad: number): boolean {
  const dx = (x - POND.x) / (POND.rx + pad);
  const dz = (z - POND.z) / (POND.rz + pad);
  return dx * dx + dz * dz < 1;
}

const near = (x: number, z: number, cx: number, cz: number, r: number) => (x - cx) * (x - cx) + (z - cz) * (z - cz) < r * r;

/**
 * Clear of everything every place shares (the island itself, its props, the seasons, the visitors)? Each thing is
 * kept clear by its reach plus a mark's (`MARK_REACH`), so even a mark at its fullest never touches it.
 */
function sharedClear(x: number, z: number): boolean {
  const m = MARK_REACH;
  // (low, flat things — a find, a drift's edge, a visitor's corner — only need a mark's own half-width of air)
  const h = MARK_REACH * 0.55;
  // the island's edge (the rim's last grass), where the companion stands at home, and the path's sand
  if (Math.hypot(x, z) > ISLAND_R - 0.24) return false;
  if (near(x, z, PET_SPOT.x, PET_SPOT.z, HOME_CLEAR + m)) return false;
  if (z > PATH.start - 0.3 && pathDistance(x, z) < PATH.halfWidth + 0.02 + h) return false;
  // the pond and its rim stones, the cottage pad (the greenhouse, a shrine), the trees
  if (nearPond(x, z, 0.14 + h)) return false;
  if (onCottage(x, z, 0.03 + h)) return false;
  if (near(x, z, TREE_A.x, TREE_A.z, 0.3 + m) || near(x, z, TREE_B.x, TREE_B.z, 0.27 + m)) return false;
  // the island's own props (every bench and lantern style at its largest)
  for (let i = 0; i < BUSHES.length; i += 1) if (near(x, z, BUSHES[i]![0], BUSHES[i]![1], (BUSH_REACH[i] ?? 0.6) + h)) return false;
  if (near(x, z, TOADSTOOLS.x, TOADSTOOLS.z, 0.3 + h)) return false;
  if (near(x, z, BENCH.x, BENCH.z, 0.42 + h)) return false;
  if (near(x, z, MAILBOX.x, MAILBOX.z, 0.2 + h)) return false;
  if (near(x, z, LANTERN.x, LANTERN.z, 0.2 + h)) return false;
  if (inBed(x, z, 0.02 + h)) return false;
  // the seasons' corners and the year trees
  if (near(x, z, SNOWMAN.x, SNOWMAN.z, 0.3 + h) || near(x, z, SEASON_NOOK.x, SEASON_NOOK.z, 0.26 + h)) return false;
  for (const g of GROVE) if (near(x, z, g.x, g.z, 0.22 + h)) return false;
  for (const [dx, dz, dr] of DRIFTS) if (near(x, z, dx, dz, dr + h)) return false;
  // the decor slots and the visitors' corners
  for (const [cx, cz, cr] of DECOR_SLOTS) if (near(x, z, cx, cz, cr + h)) return false;
  for (const [cx, cz, cr] of VISITOR_CORNERS) if (near(x, z, cx, cz, cr + h)) return false;
  // the fence's pickets on the right rim (r 3.05, from −0.15 rad, 17 posts 0.0525 apart)
  const a = Math.atan2(z, x);
  return !(a > -0.24 && a < 0.78 && Math.hypot(x, z) > 2.9);
}

/**
 * May a mark lie here in this place? Clear of everything every place shares (`sharedClear`), and of this place's
 * plants (at its nudge), bridges, finds (where it puts them) and own pieces.
 */
export function markClear(x: number, z: number, env = 'env-meadow'): boolean {
  if (!sharedClear(x, z)) return false;
  const place = placeOf(env);
  const m = MARK_REACH;
  const h = MARK_REACH * 0.55;
  for (const [px, pz] of PLANT_AT[place]!) if (near(x, z, px, pz, PLANT_CLEAR + h)) return false;
  for (const [bx, bz] of BRIDGE_ENDS[place]!) if (near(x, z, bx, bz, BRIDGE_CLEAR + h)) return false;
  const moved = FIND_SPOTS_IN[place] ?? {};
  for (const [id, f] of Object.entries(FIND_SPOTS)) {
    const at = (moved as Record<string, readonly [number, number] | undefined>)[id];
    if (near(x, z, at ? at[0] : f.x, at ? at[1] : f.z, f.r + 0.02 + h)) return false;
  }
  for (const [cx, cz, cr] of PLACE_PIECES[place]!) if (near(x, z, cx, cz, cr + m)) return false;
  return true;
}

/* ------------------------------------------------------------------ the scatter */

/** A small deterministic PRNG (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A smooth 2D value noise (0..1), for the meadow's patches. */
function patch(x: number, z: number): number {
  const h = (ix: number, iz: number) => {
    const v = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const fx = Math.floor(x);
  const fz = Math.floor(z);
  const ux = x - fx;
  const uz = z - fz;
  const sx = ux * ux * (3 - 2 * ux);
  const sz = uz * uz * (3 - 2 * uz);
  const a = h(fx, fz) + (h(fx + 1, fz) - h(fx, fz)) * sx;
  const b = h(fx, fz + 1) + (h(fx + 1, fz + 1) - h(fx, fz + 1)) * sx;
  return a + (b - a) * sz;
}

/** Bridson's Poisson-disc scatter over the island's disc, seeded: the same points every time. */
function scatter(seed: number, spacing: number, radius: number): { x: number; z: number }[] {
  const rand = rng(seed);
  const cell = spacing / Math.SQRT2;
  const n = Math.ceil((radius * 2) / cell);
  const grid = new Int32Array(n * n).fill(-1);
  const pts: { x: number; z: number }[] = [];
  const active: number[] = [];
  const at = (x: number, z: number) => [Math.floor((x + radius) / cell), Math.floor((z + radius) / cell)] as const;
  const add = (x: number, z: number) => {
    const [gx, gz] = at(x, z);
    grid[gz * n + gx] = pts.length;
    active.push(pts.length);
    pts.push({ x, z });
  };
  add(0, 1.4);
  while (active.length) {
    const k = Math.floor(rand() * active.length);
    const p = pts[active[k]!]!;
    let placed = false;
    for (let t = 0; t < 24; t += 1) {
      const a = rand() * Math.PI * 2;
      const r = spacing * (1 + rand());
      const x = p.x + Math.cos(a) * r;
      const z = p.z + Math.sin(a) * r;
      if (Math.hypot(x, z) > radius) continue;
      const [gx, gz] = at(x, z);
      let ok = true;
      for (let j = Math.max(0, gz - 2); ok && j <= Math.min(n - 1, gz + 2); j += 1) {
        for (let i = Math.max(0, gx - 2); i <= Math.min(n - 1, gx + 2); i += 1) {
          const q = grid[j * n + i]!;
          if (q >= 0 && Math.hypot(pts[q]!.x - x, pts[q]!.z - z) < spacing) {
            ok = false;
            break;
          }
        }
      }
      if (!ok) continue;
      add(x, z);
      placed = true;
      break;
    }
    if (!placed) active.splice(k, 1);
  }
  return pts;
}

/**
 * Mushrooms stand up, so their fairy rings go round the rim, where the companion never strolls (walkMap.ts: 2.0 from
 * home and 1.7 to the front, plus its body). Where a place's own pieces crowd the rim, the lawn's patches nearest it
 * make up their share; those duck into the grass while the companion walks over them (world/marks.ts).
 */
export const RIM_R = 2.5;
export const FRONT_CAP = 2.2;
/**
 * The lawn's patches have their middles within this of the island's middle. b10 (Mallow's house): 2.55, from 2.35
 * (RIM_R − 0.15): the bigger cottage stands on lawn that held patches, so they reach a little further toward the rim
 * (where the fairy rings lean to mushrooms).
 */
const LAWN_R = 2.55;
/** The pebble border: this far from the path's middle line, a pebble every PATH_STEP along it. */
const PATH_EDGE = 0.43;
const PATH_STEP = 0.2;
/** Patches: their middles at least PATCH_SPACING apart, their spots at least SPOT_SPACING apart (world units). */
const PATCH_SPACING = 0.78;
export const SPOT_SPACING = 0.19;
/** Each look's patch: rings of spots round its middle (radius, count) and whether the middle holds one too. */
const PATCHES: Readonly<Record<Exclude<MarkKind, 'pebble'>, { middle: boolean; rings: readonly (readonly [number, number])[] }>> = {
  clover: { middle: true, rings: [[0.19, 5], [0.37, 8]] },
  petal: { middle: true, rings: [[0.2, 5], [0.39, 7]] },
  firefly: { middle: true, rings: [[0.2, 5]] },
  // a little fairy ring
  mushroom: { middle: false, rings: [[0.2, 5]] },
};
/** Where the lawn fills out from (the front lawn, where the phone's Home camera looks). */
const FRONT = { x: 0.15, z: 1.15 } as const;

/** How far from damp, shady ground (negative: in it): the pond's bank, under the trees and bushes, by the toadstools. */
function shade(x: number, z: number): number {
  let d = (Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) - 1.9) * 0.6;
  d = Math.min(d, Math.hypot(x - TREE_A.x, z - TREE_A.z) - 1.0, Math.hypot(x - TREE_B.x, z - TREE_B.z) - 0.95, Math.hypot(x - TOADSTOOLS.x, z - TOADSTOOLS.z) - 0.72);
  BUSHES.forEach(([bx, bz], i) => {
    d = Math.min(d, Math.hypot(x - bx, z - bz) - (BUSH_REACH[i] ?? 0.6) - 0.42);
  });
  return d;
}
/** The fairy rings' middles round the rim (out of the strolls' reach), and how many. */
const RIM_RING_R = 2.86;
const RIM_RINGS = 20;
/** Each look's share of the lawn's spots (the rim's mushrooms count toward theirs). */
const SHARES: Readonly<Record<Exclude<MarkKind, 'pebble'>, number>> = { clover: 0.31, petal: 0.31, firefly: 0.2, mushroom: 0.18 };

/** A stable seed from a spot's place on the island (its turn and tone are the same whichever place shows it). */
function seedAt(x: number, z: number): number {
  const v = Math.sin(x * 91.7 + z * 47.3) * 24634.6345;
  return v - Math.floor(v);
}

/** The patches' middles: one seeded scatter for every place (a place drops those its own things stand on). */
let MIDDLES: { x: number; z: number }[] | null = null;
function middles(): readonly { x: number; z: number }[] {
  MIDDLES ??= scatter(SEED, PATCH_SPACING, ISLAND_R - 0.3);
  return MIDDLES;
}

const TABLES = new Map<string, readonly MarkSpot[]>();

/**
 * Every spot a mark may lie on in this place (built once a place), each look's in the order they fill: the pebble
 * border first, then the patches. `i` is the spot's index in this table.
 */
export function markSpots(env = 'env-meadow'): readonly MarkSpot[] {
  const place = placeOf(env);
  const done = TABLES.get(place);
  if (done) return done;
  const out: MarkSpot[] = [];
  const taken: { x: number; z: number }[] = [];
  const free = (x: number, z: number, gap: number) => taken.every((t) => (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) >= gap * gap);
  const add = (x: number, z: number, kind: MarkKind, zone: MarkZone) => {
    const r = seedAt(x, z);
    out.push({ i: out.length, x: +x.toFixed(3), z: +z.toFixed(3), zone, kind, yaw: r * Math.PI * 2, tone: seedAt(z + 1.7, x - 3.1) });
    taken.push({ x, z });
  };
  // the pebble border, both edges, from the companion's end of the path down to the front
  for (let z = PATH.start + 0.12; z < ISLAND_R; z += PATH_STEP) {
    for (const side of [-1, 1]) {
      const zz = z + (side > 0 ? PATH_STEP / 2 : 0);
      const x = pathX(zz) + side * PATH_EDGE;
      if (Math.hypot(x, zz) > ISLAND_R - 0.24 || !markClear(x, zz, place) || !free(x, zz, SPOT_SPACING)) continue;
      add(x, zz, 'pebble', 'path');
    }
  }
  // a patch's spots: its middle (if it has one) and its rings, each kept off the path's border and the rest
  const lay = (c: { x: number; z: number }, kind: Exclude<MarkKind, 'pebble'>) => {
    const shape = PATCHES[kind];
    const spin = seedAt(c.x, c.z) * Math.PI * 2;
    const tries: [number, number][] = shape.middle ? [[c.x, c.z]] : [];
    for (const [r, n] of shape.rings) for (let k = 0; k < n; k += 1) {
      const a = spin + (k / n) * Math.PI * 2 + (r > 0.3 ? Math.PI / n : 0);
      tries.push([c.x + Math.cos(a) * r, c.z + Math.sin(a) * r]);
    }
    let laid = 0;
    for (const [x, z] of tries) {
      if (pathDistance(x, z) < PATH_EDGE + 0.12 || !markClear(x, z, place) || !free(x, z, SPOT_SPACING)) continue;
      add(x, z, kind, kind === 'mushroom' ? 'rim' : 'meadow');
      laid += 1;
    }
    return laid;
  };
  // fairy rings round the rim, from the front round to the back
  let mushrooms = 0;
  for (let k = 0; k < RIM_RINGS; k += 1) {
    const a = Math.PI / 2 + ((k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI * 2) / RIM_RINGS;
    mushrooms += lay({ x: Math.cos(a) * RIM_RING_R, z: Math.sin(a) * RIM_RING_R }, 'mushroom');
  }
  // the lawn's patches, out from the front lawn: each takes the look furthest behind its share of the spots laid so far
  // (`SHARES`), leaning to glow buds where it is shady and to mushrooms out toward the rim, so every look has room in
  // every place however its own pieces crowd the lawn
  const laid: Record<Exclude<MarkKind, 'pebble'>, number> = { clover: 0, petal: 0, firefly: 0, mushroom: mushrooms };
  const lawn = middles()
    .filter((c) => Math.hypot(c.x, c.z) < LAWN_R && Math.hypot(c.x - PET_SPOT.x, c.z - PET_SPOT.z) > HOME_CLEAR + 0.35 && pathDistance(c.x, c.z) > PATH_EDGE + 0.2)
    .map((c) => ({ x: c.x, z: c.z, d: Math.hypot(c.x - FRONT.x, (c.z - FRONT.z) * 1.15) + patch(c.x * 2.3 + 11, c.z * 2.3 + 5) * 0.4 }))
    .sort((a, b) => a.d - b.d);
  for (const c of lawn) {
    const total = laid.clover + laid.petal + laid.firefly + laid.mushroom + 6;
    let best: Exclude<MarkKind, 'pebble'> = 'clover';
    let bestScore = -Infinity;
    for (const kind of ['clover', 'petal', 'firefly', 'mushroom'] as const) {
      const lean = kind === 'firefly' ? 4 * Math.max(-1, Math.min(1, -shade(c.x, c.z) / 0.5)) : kind === 'mushroom' ? 4 * Math.max(-1, Math.min(1, (Math.hypot(c.x, c.z) - 1.9) / 0.5)) : 0;
      const score = SHARES[kind] * total - laid[kind] + lean;
      if (score > bestScore) {
        bestScore = score;
        best = kind;
      }
    }
    laid[best] += lay(c, best);
  }
  TABLES.set(place, out);
  return out;
}

const ORDERS = new Map<string, Record<MarkKind, readonly MarkSpot[]>>();

/** Each kind's spots in this place, in the order they fill (the table's own order). */
export function spotsByKind(env = 'env-meadow'): Record<MarkKind, readonly MarkSpot[]> {
  const place = placeOf(env);
  let by = ORDERS.get(place);
  if (!by) {
    const lists: Record<MarkKind, MarkSpot[]> = { pebble: [], petal: [], clover: [], firefly: [], mushroom: [] };
    for (const s of markSpots(place)) lists[s.kind].push(s);
    by = lists;
    ORDERS.set(place, by);
  }
  return by;
}
