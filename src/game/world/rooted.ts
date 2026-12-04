/**
 * Habit plants (3D) — every habit is a named plant on the island's outer ring from its first day (rules:
 * game/rules/rooted.ts, saved in stores/islandStore.ts). Young plants are generic, in the kit's vinyl-toy look: a
 * seedling with its first two leaves, a leafy plant, then a bud whose colour and leaves hint at what it will be.
 * Rooted at 21 days it becomes its species: water → a little pool with a lily and reeds; movement → a young birch;
 * mind and breath → lavender; sleep → a moonflower on a hoop (it glows softly at night); food → a berry bush; anything
 * else → a round shrub; at 66 days it flowers or fruits. Each stands on a turned-soil mound with a tiny wooden name
 * tag (the habit's own title, painted into a small text atlas).
 *
 * Draw cost: every plant and tag is ONE merged mesh (one draw + one shadow draw); the tags' names come from one canvas
 * texture on the same material (plants sample its white corner). A new plant grows in, a plant that reaches a new
 * stage pops up into it (both fade in under reduced motion); leaves sway in the vertex shader, and a tended plant
 * gives a small wiggle (a per-spot uniform: no new draws). Rebuilt only when a plant is planted, changes stage or
 * place.
 *
 * Spots (`PLANT_SPOTS`, most visible first) ring the island between r ≈ 2.2 and 3.0, clear of the path, the pond, the
 * cottage pad and the week bed, the bench, mailbox, lantern, bushes, trees, the fence, winter's drifts and snowman, and
 * outside the companion's stroll radius (walkMap MAX_RADIUS 2.0; the walk map also gets each plant as an obstacle). A
 * place whose own pieces stand on a spot (a woodland pine, a giant bloom, a gem cluster) nudges that plant along the
 * ring to the nearest clear ground, so every plant shows in every place. "Show me on the island" asks this layer where
 * a habit's plant stands (`registerFocusResolver('plant', …)`, scene/islandFocus.ts).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOOM_PARTS, LEAFY_LEAVES, PLANT_SPOTS as SPOT_COUNT, SEEDLING_LEAVES, stageRank, YOUNG_COLORS, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
// plants: "Show me on the island" — this layer says where a habit's plant stands
import { registerFocusResolver, type FocusTarget } from '@/game/scene/islandFocus';
import { WIND, WORLD_TIME } from './foliage';
import { groundHeight } from './island';
import { inPond, ISLAND_R, LANTERN, MAILBOX, pathX } from './layout';
import { noise3, seededRandom } from './noise';
import { kitShade, shadowPass } from './kit';
import { setLawnPlots } from './lawnClear';
import { glslColor, SEASON_UNIFORMS } from './palette';
import { ball, bakePart, bloomHead, emptyGeometry, Parts, post, puff, tube, vgrad } from './islandsKit';
import type { Piece } from './walkMap';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

/** Planting spots (x, z), most visible first: front-right and front-left lawns, the right and left sides, the back. */
export const PLANT_SPOTS: readonly (readonly [number, number])[] = [
  [1.74, 2.27],
  [-1.45, 2.37],
  [2.3, 0.06],
  [-2.85, -0.24],
  [0.47, 2.98],
  [-0.86, 2.9],
  [-2.35, 1.9],
  [1.86, 1.21],
  [0.3, -2.84],
  [-2.57, -1.58],
];

/**
 * The decor slots on the lawn (world/decor.ts `DECOR_SPOTS`, at their largest footprints: the flower bed, the picnic
 * blanket, the birdbath). Plants never stand there, whether or not a piece is placed, so buying or taking off a piece
 * never moves a plant. tests/unit/islands-decor.test.ts keeps this in step with DECOR_SPOTS.
 */
export const DECOR_RESERVED: readonly { x: number; z: number; r: number }[] = [
  { x: 1.55, z: 2.5, r: 0.33 },
  { x: -1.53, z: 2.47, r: 0.36 },
  { x: -1.75, z: -0.1, r: 0.2 },
];

/** The mailbox (its tap box and flag stay in view: trips) and the lantern post, which a plant stepping aside keeps off. */
const FIXED_PROPS: readonly { x: number; z: number; r: number }[] = [
  { x: MAILBOX.x, z: MAILBOX.z, r: 0.3 },
  { x: LANTERN.x, z: LANTERN.z, r: 0.15 },
  // plants: the picket fence on the right rim (props.ts buildFence: 9 pickets at r 3.05 from −0.15 rad, 0.105 apart,
  // rails between), so a plant stepping aside never stands in it (moonlight's spot 0 did, 0.17 from a picket)
  ...Array.from({ length: 17 }, (_, i) => {
    const a = -0.15 + i * 0.0525;
    return { x: Math.cos(a) * 3.05, z: Math.sin(a) * 3.05, r: 0.04 };
  }),
];

/** A plant's reach on the ground (walk map) and its tallest point, by species and bloom (young plants by stage). */
const REACH = 0.2;
const TOP: Record<PlantSpecies, number> = { reeds: 0.4, birch: 0.85, lavender: 0.4, moonflower: 0.55, berry: 0.45, shrub: 0.45 };
const YOUNG_TOP: Record<'seedling' | 'leafy' | 'bud', number> = { seedling: 0.14, leafy: 0.24, bud: 0.34 };
/** Young plants are drawn a little larger than life (their tag is not), so a seedling still reads next to its tag. */
const YOUNG_SCALE: Record<'seedling' | 'leafy' | 'bud', number> = { seedling: 1.35, leafy: 1.25, bud: 1.12 };
const isYoung = (s: PlantStage): s is 'seedling' | 'leafy' | 'bud' => s === 'seedling' || s === 'leafy' || s === 'bud';
/** How tall a plant stands in this stage (walk map, diagnostics, the camera's framing). */
export function plantTop(species: PlantSpecies, stage: PlantStage): number {
  return isYoung(stage) ? YOUNG_TOP[stage] * YOUNG_SCALE[stage] : TOP[species] * (stage === 'bloom' ? 1 : 0.86);
}

/** Where the Home camera stands (tags turn to face it). */
const CAMERA_AT = { x: 0, z: 7.5 };
/** The name tag's place beside the plant, in the plant's own frame (it faces CAMERA_AT): right and in front. */
const TAG_AT = { x: 0.11, z: 0.17 } as const;
/** The tag's board (plant frame): its width and height, the height of its middle, its lean back (radians about x). */
const TAG_BOARD = { w: 0.2, h: 0.1, y: 0.12, tilt: -0.32 } as const;

/**
 * moment (b4 r2): the direction (azimuth, radians, atan2(x, z)) from a plant standing at (x, z) to its name tag, so the
 * tiny-step moment's close shot can keep the tag beside the plant rather than in front of it.
 */
export function plantTagAz(x: number, z: number): number {
  return plantTagFaceAz(x, z) + Math.atan2(TAG_AT.x, TAG_AT.z);
}

/**
 * (b6, moment) How far a plant's name board is turned on its stake (radians about y, from facing the Home camera):
 * half way toward the plant's own side of the island, where the tiny-step close-up looks from (stepMoment.ts swings
 * its view 0.55 of the way there, at most 0.65), at most TAG_TURN_MAX. Home still reads it (≤ 29° off), and the
 * close-up sees its face rather than its edge.
 */
const TAG_TURN_MAX = 0.5;
export function plantTagTurn(x: number, z: number): number {
  const home = Math.atan2(CAMERA_AT.x - x, CAMERA_AT.z - z);
  const close = Math.max(-0.65, Math.min(0.65, Math.atan2(x, z) * 0.55));
  const d = Math.atan2(Math.sin(close - home), Math.cos(close - home));
  return Math.max(-TAG_TURN_MAX, Math.min(TAG_TURN_MAX, d * 0.5));
}

/**
 * (b6, moment) The way a plant's name board faces (azimuth, radians, atan2(x, z)): toward the Home camera, as the plant
 * does, turned by `plantTagTurn`. The close-up stays within a readable angle of it (from the side, the name is a sliver).
 */
export function plantTagFaceAz(x: number, z: number): number {
  return Math.atan2(CAMERA_AT.x - x, CAMERA_AT.z - z) + plantTagTurn(x, z);
}

/**
 * (b6, moment) The name tag's four board corners and its stake's foot, in world space, for a plant standing at (x, z)
 * on ground height `gy` (as `buildPlantParts` places them): the close-up frames all five inside the free band. Writes
 * the first five vectors of `out` and returns it.
 */
export function plantTagPoints(x: number, z: number, gy: number, out: THREE.Vector3[]): THREE.Vector3[] {
  const yaw = Math.atan2(CAMERA_AT.x - x, CAMERA_AT.z - z);
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const turn = plantTagTurn(x, z);
  const tc = Math.cos(turn);
  const ts = Math.sin(turn);
  for (let k = 0; k < 5; k += 1) {
    let bx = 0;
    // (the stake's foot where it meets the ground)
    let ly = 0.01;
    let bz = 0;
    if (k < 4) {
      // (the board's corner, leaned back about x by its tilt, then turned on the stake)
      const u = k === 1 || k === 2 ? 0.5 : -0.5;
      const v = k >= 2 ? 0.5 : -0.5;
      bx = u * TAG_BOARD.w;
      ly = TAG_BOARD.y + v * TAG_BOARD.h * Math.cos(TAG_BOARD.tilt);
      bz = v * TAG_BOARD.h * Math.sin(TAG_BOARD.tilt);
    }
    const lx = TAG_AT.x + bx * tc + bz * ts;
    const lz = TAG_AT.z - bx * ts + bz * tc;
    out[k]!.set(x + lx * c + lz * s, gy - 0.01 + ly, z - lx * s + lz * c);
  }
  return out;
}

export interface PlantView {
  habitId: string;
  name: string;
  species: PlantSpecies;
  spot: number;
  /** plants: the stage it wears on the island (rules `islandStage`). */
  stage: PlantStage;
}

/**
 * A plant spot in a place: the spot itself, or the nearest clear ground along the ring if one of the place's pieces
 * stands there (in a crowded corner, the roomiest ground nearby).
 */
export function placeSpot(spot: number, pieces: readonly Pick<Piece, 'x' | 'z' | 'r'>[] = []): { x: number; z: number } {
  const [x0, z0] = PLANT_SPOTS[spot] ?? PLANT_SPOTS[0]!;
  const r0 = Math.hypot(x0, z0);
  const a0 = Math.atan2(z0, x0);
  // The decor slots are kept clear whether or not a piece stands there, and a plant stepping aside keeps off the
  // other plants' spots.
  const others = PLANT_SPOTS.flatMap(([x, z], k) => (k === spot ? [] : [{ x, z, r: REACH }]));
  const blockers = [...DECOR_RESERVED, ...FIXED_PROPS, ...others, ...pieces];
  /** How much room is left around (x, z): ≥ 0 when clear of every piece (with the plant's own reach and some air). */
  const room = (x: number, z: number) => {
    let m = Infinity;
    for (const p of blockers) m = Math.min(m, Math.hypot(x - p.x, z - p.z) - (p.r + REACH + 0.04));
    return m;
  };
  if (room(x0, z0) >= 0) return { x: x0, z: z0 };
  let best = { x: x0, z: z0, m: room(x0, z0) };
  for (let step = 1; step <= 14; step += 1) {
    for (const s of [1, -1]) {
      for (const dr of [0, -0.15, 0.12, -0.3]) {
        const a = a0 + s * step * 0.07;
        const r = Math.max(MAX_STROLL + 0.25, Math.min(ISLAND_R - 0.4, r0 + dr));
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        const m = room(x, z);
        if (m >= 0 && !nearPath(x, z)) return { x, z };
        if (m > best.m && !nearPath(x, z)) best = { x, z, m };
      }
    }
  }
  return { x: best.x, z: best.z };
}

/** The stroll radius (walkMap MAX_RADIUS): plants stay outside it. */
const MAX_STROLL = 2.0;
/** Keep off the sandy path and the pond when stepping aside. */
function nearPath(x: number, z: number): boolean {
  if (z > 0.4 && Math.abs(x - pathX(z)) < 0.55) return true;
  return inPond(x, z, 0.3);
}

/* ------------------------------------------------------------------ species (local: origin on the ground, +z to camera) */

const LEAF = '#6fbf54';
const LEAF_DARK = '#4f9a45';

/* ------------------------------------------------------------------ the plot (moment, b4 r3: Materials) */

/**
 * b4 r3 (moment, Materials 2 → 2.5+): the habit's plot is what the tiny-step moment's close-up lands on, so it is
 * finished for close range. b6 (Materials, "the soil looks rough"): soft, finished garden soil in the world's soil
 * browns (the week bed's and the flower beds'): a smooth tilled dome (more rings, smooth shading, no faceted mottling,
 * only a gentle hand-dug wobble), a softly rolled rim a shade darker where the soil was heaped, the lawn's moss creeping
 * up its outer slope, two small rounded pebbles bedded in it and a ring of small leaves at its edge; up close the shader
 * adds fine crumbs, a few shallow furrows and a faint crumb relief in the light (`SOIL_CRUMBS`, `SOIL_RELIEF`). The
 * kit's world-anchored painterly noise (the plants' material) runs over it too. About 200 triangles; it casts no shadow
 * (the plant layer draws only the plants and tags into the shadow map).
 */
export const PLOT_R = 0.185;
const SOIL_TOP = new THREE.Color('#8b6140');
const SOIL = new THREE.Color('#7a5236');
const SOIL_DEEP = new THREE.Color('#694530');
const SOIL_RIM = new THREE.Color('#5c3c27');
const MOSS_EDGE = new THREE.Color('#5f9440');
const PEBBLES = ['#cdbfa6', '#b8a68b'] as const;
const RING_LEAVES = ['#4f9a45', '#6fbf54', '#3f8a3c'] as const;
/**
 * The soil's texel in the name-tag atlas's white strip (the plants sample (0.5, 0.08)): the plant shader knows the soil
 * by it and gives it crumbs up close (`SOIL_CRUMBS`).
 */
const SOIL_UV: readonly [number, number] = [0.5, 0.03];
const SOIL_TEST = `vMapUv.y < ${((SOIL_UV[1] + 0.08) / 2).toFixed(3)}`;
/**
 * The soil up close (the plant shader, on the soil's texel only): fine crumbs at two sizes and a few shallow furrows,
 * from the kit's world-anchored noise (`vKitW`, `tcKitNoise`), fading out by Home's distance so far plots never
 * shimmer. b6: gentler (±10 %, was ±22 %), so the soil reads soft rather than rough. No triangles: the close-up's
 * texture is all in the shader.
 */
const SOIL_CRUMBS = /* glsl */ `
          if (${SOIL_TEST}) {
            vec2 tcSq = vKitW.xz;
            float tcSc = tcKitNoise(tcSq * 64.0) * 0.6 + tcKitNoise(tcSq * 150.0 + 4.1) * 0.4;
            float tcSr = smoothstep(0.65, 1.0, 0.5 + 0.5 * sin(dot(tcSq, vec2(0.83, 0.56)) * 70.0 + tcKitNoise(tcSq * 9.0) * 2.4));
            float tcNear = 1.0 - smoothstep(2.4, 5.5, distance(vKitW, cameraPosition));
            diffuseColor.rgb *= mix(1.0, 0.92 + 0.18 * tcSc - 0.07 * tcSr, tcNear);
          }`;
/**
 * (b6) The soil's faint crumb relief up close: its normal tilted a little by the crumbs' slope (the same world-anchored
 * noise, in view space), so the light catches a soft grain instead of flat paint (fading with distance like the
 * crumbs); and its edge, where the mound turns away from the lens, a shade deeper: a soft sticker edge like the kit's
 * ink outlines, at no cost in triangles.
 */
const SOIL_RELIEF = /* glsl */ `
          if (${SOIL_TEST}) {
            vec2 tcRq = vKitW.xz * 64.0;
            float tcR0 = tcKitNoise(tcRq);
            vec3 tcRg = vec3(tcKitNoise(tcRq + vec2(0.4, 0.0)) - tcR0, 0.0, tcKitNoise(tcRq + vec2(0.0, 0.4)) - tcR0);
            float tcRn = 1.0 - smoothstep(2.4, 5.5, distance(vKitW, cameraPosition));
            float tcEdge = smoothstep(0.62, 0.97, 1.0 - abs(dot(normal, normalize(vViewPosition))));
            diffuseColor.rgb *= 1.0 - 0.32 * tcEdge;
            normal = normalize(normal - (viewMatrix * vec4(tcRg, 0.0)).xyz * 0.55 * tcRn);
          }`;
/**
 * Radial segments of the soil and its rings (radius share of PLOT_R): the dome, the rolled rim's crest, its outer slope,
 * the foot (b6: 18 × 4, smooth-shaded; with one pebble fewer the plot keeps its old triangle count, about 200).
 */
const PLOT_SEGS = 18;
const PLOT_RINGS: readonly number[] = [0.55, 0.8, 0.92, 1];

/** The rolled rim's lip above the dome's line (world units). */
const plotLip = (dome: number) => 0.012 + dome * 0.12;

/** The soil's height at a share `rk` of the plot's radius (the dome's profile, without the hand-dug wobble). */
export function plotHeight(rk: number, dome: number): number {
  const lip = plotLip(dome);
  const prof: readonly (readonly [number, number])[] = [[0, dome], [0.55, dome * 0.88], [0.8, dome * 0.76 + lip], [0.92, dome * 0.36 + lip * 0.5], [1, -0.006]];
  if (rk >= 1) return -0.006;
  let i = 1;
  while (i < prof.length - 1 && rk > prof[i]![0]) i += 1;
  const [r0, h0] = prof[i - 1]!;
  const [r1, h1] = prof[i]!;
  // (eased between rings: a smooth dome and a rounded rim, not straight facets)
  const u = (Math.max(0, rk) - r0) / (r1 - r0);
  return h0 + (h1 - h0) * u * u * (3 - 2 * u);
}

/** The soil's dome: a centre point and four rings (the rolled rim's crest at 80 % of the radius, the foot at the lawn). */
function soilDome(dome: number, seed: number): THREE.BufferGeometry {
  const pos: number[] = [0, dome, 0];
  for (const rk of PLOT_RINGS) {
    for (let i = 0; i < PLOT_SEGS; i += 1) {
      const a = (i / PLOT_SEGS) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // a gently uneven outline (hand-dug, never a lathe's circle) and the softest of clods
      const wob = 1 + (noise3(ca * 1.7 + 3, sa * 1.7, seed * 0.37, seed) - 0.5) * 0.12;
      const r = PLOT_R * rk * wob;
      const clod = rk < 0.9 ? (noise3(ca * 3.1, sa * 3.1, seed * 0.71, seed + 7) - 0.5) * 0.005 : 0;
      pos.push(ca * r, plotHeight(rk, dome) + clod, sa * r);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < PLOT_SEGS; i += 1) idx.push(0, 1 + ((i + 1) % PLOT_SEGS), 1 + i);
  for (let ring = 0; ring < PLOT_RINGS.length - 1; ring += 1) {
    const a0 = 1 + ring * PLOT_SEGS;
    const b0 = a0 + PLOT_SEGS;
    for (let i = 0; i < PLOT_SEGS; i += 1) {
      const j = (i + 1) % PLOT_SEGS;
      idx.push(a0 + i, a0 + j, b0 + i, a0 + j, b0 + j, b0 + i);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A small rounded pebble bedded at height `y` (smooth normals: a vinyl-toy pebble, not a faceted lump). */
function plotPebble(r: number, x: number, y: number, z: number, yaw: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 0);
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  // (sphere normals; the scale below turns them into the flattened pebble's)
  for (let i = 0; i < p.count; i += 1) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1;
    n.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l);
  }
  return g.scale(r * 1.2, r * 0.7, r).rotateY(yaw).translate(x, y + r * 0.12, z);
}

/** A small leaf lying at the plot's edge, pointing out: a diamond folded along its midrib (four triangles). */
function edgeLeaf(a: number, r0: number, len: number, y0: number): THREE.BufferGeometry {
  const w = len * 0.34;
  const fold = len * 0.12;
  // (its base tucked at the soil's edge, `y0`; the tip curls up a little)
  const pts = [
    [0, y0, 0],
    [-w, y0 + 0.002, len * 0.45],
    [0, y0 + 0.006 + fold * 0.3, len],
    [w, y0 + 0.002, len * 0.45],
  ];
  const mid = [0, y0 + 0.003 + fold, len * 0.45];
  const tri = [pts[0]!, pts[1]!, mid, pts[1]!, pts[2]!, mid, pts[2]!, pts[3]!, mid, pts[3]!, pts[0]!, mid].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.computeVertexNormals();
  // (pointing outward from the plot's middle)
  return g.translate(0, 0, r0).rotateY(Math.PI / 2 - a);
}

/**
 * The plot (local: origin on the ground, +z toward the Home camera). `dome`: its middle's height (young plants stand
 * on a soft dome; a pool's soil is flat).
 */
function plot(p: Parts, seed: number, dome: number): number {
  const rnd = seededRandom(7000 + seed * 13);
  const c = new THREE.Color();
  p.add(soilDome(dome, seed), (v) => {
    const r = Math.hypot(v.x, v.z) / PLOT_R;
    // soft tilled soil: lighter where the top catches the sun, a shade deeper down the slope, a gentle crumbly mottle
    const mottle = (noise3(v.x * 17, v.y * 17, v.z * 17, seed + 3) - 0.5) * 0.1;
    c.copy(SOIL_TOP).lerp(SOIL, THREE.MathUtils.smoothstep(r, 0.2, 0.62)).lerp(SOIL_DEEP, THREE.MathUtils.smoothstep(r, 0.84, 0.98) * 0.7);
    // the rolled rim: a shade darker just inside it, where the soil was heaped, and its crest catching the light
    c.lerp(SOIL_RIM, (1 - Math.min(1, Math.abs(r - 0.66) / 0.12)) * 0.4);
    c.lerp(SOIL_TOP, (1 - Math.min(1, Math.abs(r - 0.8) / 0.07)) * 0.45);
    c.offsetHSL(0, 0, mottle * 0.5);
    // the foot: the lawn's moss creeps up the rim's outer slope, in patches
    const moss = THREE.MathUtils.smoothstep(r, 0.88, 1.0) * THREE.MathUtils.smoothstep(noise3(v.x * 9, 1.3, v.z * 9, seed + 11), 0.22, 0.5);
    return c.lerp(MOSS_EDGE, moss);
  });
  const soilVerts = p.list[p.list.length - 1]!.getAttribute('position').count;
  // two small pebbles turned up with the soil, bedded on the far side and the left (the name tag stands front right)
  for (let i = 0; i < 2; i += 1) {
    const a = Math.PI * (0.55 + i * 0.6) + (rnd() - 0.5) * 0.4;
    const rk = 0.5 + rnd() * 0.18;
    const r = PLOT_R * rk;
    p.add(plotPebble(0.017 + rnd() * 0.008, Math.cos(a) * r, plotHeight(rk, dome), Math.sin(a) * -r, rnd() * 6), PEBBLES[i % PEBBLES.length]!, { jitter: 0.02, seed: seed + i });
  }
  // small leaves round the foot (clover and chickweed in from the lawn), tucked under the soil's edge and lying out on
  // the lawn, leaving the tag's corner clear
  const n = 10;
  const tagA = Math.atan2(TAG_AT.z, TAG_AT.x);
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.35;
    if (Math.abs(Math.atan2(Math.sin(a - tagA), Math.cos(a - tagA))) < 0.32) continue;
    const len = 0.048 + rnd() * 0.022;
    const rk = 0.9 + rnd() * 0.08;
    p.add(edgeLeaf(a, PLOT_R * rk, len, Math.max(0, plotHeight(rk, dome)) + 0.002 + rnd() * 0.006), RING_LEAVES[i % RING_LEAVES.length]!, { jitter: 0.05, seed: seed + 20 + i });
  }
  return soilVerts;
}

/** How high a plot's soil domes (by what grows on it). */
function plotDome(species: PlantSpecies, stage: PlantStage): number {
  if (isYoung(stage)) return 0.05;
  return species === 'reeds' ? 0.006 : 0.032;
}

function reeds(p: Parts, bloom: boolean, rand: () => number): void {
  // a little pool with a lily pad or two, reeds behind it
  p.add(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 12).translate(0, 0.015, 0.02), '#7cc6e4', { glow: 0.02 });
  p.add(new THREE.TorusGeometry(0.155, 0.018, 3, 14).rotateX(Math.PI / 2).translate(0, 0.022, 0.02), '#b7a891', { flat: true, jitter: 0.08 });
  for (const [x, z, r] of [
    [-0.05, 0.06, 0.055],
    [0.07, -0.02, 0.045],
  ] as const) {
    p.add(new THREE.CylinderGeometry(r, r, 0.008, 10, 1, false, 0.4, Math.PI * 2 - 0.5).translate(x, 0.03, z), '#5fb24e');
  }
  const n = bloom ? 6 : 5;
  for (let i = 0; i < n; i += 1) {
    const x = -0.1 + i * 0.045 + (rand() - 0.5) * 0.02;
    const z = -0.11 + (rand() - 0.5) * 0.04;
    const h = 0.24 + rand() * 0.14;
    const lean = (rand() - 0.5) * 0.05;
    p.add(tube([new THREE.Vector3(x, 0, z), new THREE.Vector3(x + lean * 0.4, h * 0.55, z), new THREE.Vector3(x + lean, h, z)], 0.0085, 4, 3), i % 2 ? '#78b84e' : '#5c9e45', { sway: 0.8 });
    if (bloom && i % 2 === 0) p.add(new THREE.CylinderGeometry(0.014, 0.014, 0.06, 6).translate(x + lean * 0.95, h - 0.02, z), '#8a5a36', { sway: 0.9 });
  }
  if (bloom) {
    // a pink water lily open on the first pad
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.IcosahedronGeometry(0.022, 0).scale(0.7, 0.35, 1.6).translate(0, 0, 0.026).rotateX(-0.45).rotateY(a).translate(-0.05, 0.045, 0.06);
      p.add(petal, i % 2 ? '#ffb7cd' : '#ff9fbf');
    }
    p.add(ball(0.016, [-0.05, 0.052, 0.06], [1, 0.7, 1], 0), '#ffd23f');
  } else {
    p.add(ball(0.018, [0.07, 0.042, -0.02], [1, 1.3, 1], 0), '#f6c4d4');
  }
}

function birch(p: Parts, bloom: boolean, rand: () => number): void {
  const h = bloom ? 0.66 : 0.56;
  // a slim white trunk with the birch's dark marks
  const trunk = new THREE.CylinderGeometry(0.024, 0.038, h, 8, 7).translate(0, h / 2, 0);
  p.add(trunk, (v) => {
    const mark = Math.sin(v.y * 47 + Math.atan2(v.z, v.x) * 2) > 0.82 ? 1 : 0;
    return new THREE.Color(mark ? '#3d3630' : v.y < 0.04 ? '#8a7a66' : '#f3efe6');
  });
  p.add(tube([new THREE.Vector3(0, h * 0.62, 0), new THREE.Vector3(0.08, h * 0.74, 0.02), new THREE.Vector3(0.13, h * 0.82, 0.02)], 0.011, 4, 3), '#efe9df');
  // a light, fresh canopy (the meadow's canopy helper)
  const crown = puff(61 + Math.floor(rand() * 9), bloom ? 0.24 : 0.2, 4, '#cdf09a', '#7cbf5a', 2);
  crown.translate(0.02, h + 0.06, 0);
  p.add(crown, null, { sway: 0.25 });
  if (bloom) {
    const n = BLOOM_PARTS.birch;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * Math.PI * 2 + rand() * 0.3;
      const r = 0.17 + rand() * 0.04;
      p.add(new THREE.CylinderGeometry(0.008, 0.011, 0.06, 4).translate(Math.cos(a) * r, h - 0.03 + rand() * 0.05, Math.sin(a) * r * 0.85), '#e8c25a', { sway: 0.6 });
    }
  }
}

function lavender(p: Parts, bloom: boolean, rand: () => number): void {
  p.add(new THREE.IcosahedronGeometry(0.1, 1).scale(1.2, 0.45, 1).translate(0, 0.035, 0), vgrad('#a8c4a0', '#6f8f6a', 0, 0.08));
  const stems = bloom ? BLOOM_PARTS.lavender : 7;
  for (let i = 0; i < stems; i += 1) {
    const a = (i / stems) * Math.PI * 2 + rand() * 0.4;
    const spread = 0.04 + rand() * 0.07;
    const h = (bloom ? 0.3 : 0.22) + rand() * 0.08;
    const tip = new THREE.Vector3(Math.cos(a) * spread * 1.6, h, Math.sin(a) * spread * 1.6);
    p.add(tube([new THREE.Vector3(Math.cos(a) * 0.02, 0.03, Math.sin(a) * 0.02), new THREE.Vector3(Math.cos(a) * spread, h * 0.55, Math.sin(a) * spread), tip], 0.0055, 3, 3), '#8fae8a', { sway: 0.7 });
    const buds = bloom ? 4 : 3;
    for (let k = 0; k < buds; k += 1) {
      const t = k / buds;
      p.add(ball(bloom ? 0.018 - t * 0.005 : 0.012, [tip.x * (1 + t * 0.06), tip.y - 0.005 + t * (bloom ? 0.07 : 0.035), tip.z * (1 + t * 0.06)], [1, 1.25, 1], 0), bloom ? (k % 2 ? '#a585e0' : '#8e6fd2') : '#a8a3c4', { sway: 0.9 });
    }
  }
}

function moonflower(p: Parts, bloom: boolean): void {
  // a little bent-willow hoop for the vine to climb
  p.add(new THREE.TorusGeometry(0.16, 0.011, 4, 14, Math.PI).translate(0, 0.17, -0.04), '#a8794e');
  p.add(post(0.011, 0.011, 0.17, [-0.16, 0, -0.04], 5), '#a8794e');
  p.add(post(0.011, 0.011, 0.17, [0.16, 0, -0.04], 5), '#a8794e');
  // the vine winding up one side and over
  const vine = Array.from({ length: 10 }, (_, k) => {
    const t = k / 9;
    const a = Math.PI - t * Math.PI;
    const r = 0.16 + Math.sin(t * 18) * 0.012;
    return new THREE.Vector3(Math.cos(a) * r, 0.02 + (t < 0.15 ? t * 1.1 : 0.17 + Math.sin(a) * r), -0.04 + Math.sin(t * 9) * 0.015);
  });
  p.add(tube(vine, 0.007, 14, 3), '#4f9a45', { sway: 0.3 });
  // heart-shaped leaves along it
  for (let i = 0; i < 7; i += 1) {
    const v = vine[1 + i]!;
    const leaf = new THREE.IcosahedronGeometry(0.032, 0).scale(1, 0.28, 0.9).rotateX(0.6 * (i % 2 ? 1 : -1)).translate(v.x, v.y, v.z + 0.02);
    p.add(leaf, i % 2 ? LEAF : LEAF_DARK, { sway: 0.5 });
  }
  const spots = [vine[3]!, vine[5]!, vine[7]!].slice(0, BLOOM_PARTS.moonflower);
  spots.forEach((v, i) => {
    if (bloom) {
      // a moon-white trumpet that glows softly at night
      const trumpet = new THREE.LatheGeometry(
        [new THREE.Vector2(0.004, 0), new THREE.Vector2(0.012, 0.025), new THREE.Vector2(0.024, 0.05), new THREE.Vector2(0.05, 0.068), new THREE.Vector2(0.058, 0.072)],
        8,
      )
        .rotateX(Math.PI / 2 - 0.3)
        .rotateY((i - 1) * 0.5)
        .translate(v.x, v.y, v.z + 0.025);
      p.add(trumpet, vgrad('#fcfcff', '#d9f0c8', 0.0, 0.07), { glow: 0.55, sway: 0.5 });
      p.add(ball(0.009, [v.x, v.y, v.z + 0.05], [1, 1, 1], 0), '#fff6b8', { glow: 0.8, sway: 0.5 });
    } else {
      p.add(new THREE.ConeGeometry(0.014, 0.05, 6).rotateX(Math.PI / 2 - 0.4).translate(v.x, v.y + 0.01, v.z + 0.025), '#e6f2d6', { sway: 0.5 });
    }
  });
}

function roundBush(p: Parts, bloom: boolean, rand: () => number, light: string, dark: string, fruit: readonly string[], fruitCount: number, unripe: string): void {
  const crown = puff(83 + Math.floor(rand() * 9), bloom ? 0.24 : 0.21, 3, light, dark, 2);
  crown.translate(0, 0.17, 0);
  p.add(crown, null, { sway: 0.08 });
  const n = bloom ? fruitCount : 4;
  for (let i = 0; i < n; i += 1) {
    const a = rand() * Math.PI * 2;
    const y = 0.12 + rand() * 0.16;
    const r = 0.2 + rand() * 0.03;
    const toward = 0.6 + 0.4 * Math.max(0, Math.sin(a)); // more on the side facing the camera
    p.add(ball(bloom ? 0.024 : 0.017, [Math.cos(a) * r, y, Math.sin(a) * r * toward + 0.03], [1, 1, 1], 0), bloom ? fruit[i % fruit.length]! : unripe, { sway: 0.08 });
  }
}

function berry(p: Parts, bloom: boolean, rand: () => number): void {
  roundBush(p, bloom, rand, '#7cc35a', '#3f8f45', ['#ef4f5f', '#5a6fd8', '#e8364f'], BLOOM_PARTS.berry, '#b5dc86');
  if (bloom) {
    for (let i = 0; i < 3; i += 1) {
      const a = 0.6 + i * 0.9;
      const head = bloomHead(0.018, 5, [Math.cos(a) * 0.15, 0.36, Math.sin(a) * 0.12 + 0.04]);
      p.add(head.petals, '#ffffff', { sway: 0.1 });
      p.add(head.eye, '#ffd23f', { sway: 0.1 });
    }
  }
}

function shrub(p: Parts, bloom: boolean, rand: () => number): void {
  roundBush(p, bloom, rand, '#9ad66c', '#4f9a45', [], 0, '#cde8a8');
  if (bloom) {
    const colors = ['#ffd0e0', '#fff4e0', '#c9b3f2', '#ffe27a'];
    for (let i = 0; i < BLOOM_PARTS.shrub; i += 1) {
      const a = rand() * Math.PI * 2;
      const y = 0.18 + rand() * 0.18;
      const r = 0.21 + rand() * 0.02;
      const head = bloomHead(0.022, 5, [Math.cos(a) * r, y, Math.sin(a) * r * (0.6 + 0.4 * Math.max(0, Math.sin(a))) + 0.03]);
      p.add(head.petals, colors[i % colors.length]!, { sway: 0.1 });
      p.add(head.eye, '#ffcf3a', { sway: 0.1 });
    }
  }
}

const SPECIES: Record<PlantSpecies, (p: Parts, bloom: boolean, rand: () => number) => void> = { reeds, birch, lavender, moonflower, berry, shrub };

/* ------------------------------------------------------------------ young plants (seedling, leafy, bud) */

/** plants: each kind's young leaves and its closed bud (rules YOUNG_COLORS: the stickers use the same). */
const YOUNG_LOOK = YOUNG_COLORS;

/**
 * (b4 r3, moment) A leaf seen up close: a finer outline, a little curl toward the tip, and its own colours — darker at
 * the base, lighter toward the tip, a pale midrib down the middle. The tiny-step moment's close-up mostly lands on a
 * seedling, whose two leaves fill the frame.
 */
export interface LeafLook {
  segs: number;
  rings: number;
  curl: number;
  leaf: string;
  dark: string;
}

/** A rounded leaf (an ellipsoid pinched to a soft tip, a little cupped), its base at the origin, lying along +z. */
function leafShape(len: number, w: number, look?: LeafLook): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, look?.segs ?? 8, look?.rings ?? 5);
  const p = g.getAttribute('position');
  const col = look ? new Float32Array(p.count * 3) : null;
  const light = look ? new THREE.Color(look.leaf) : null;
  const dark = look ? new THREE.Color(look.dark) : null;
  const rib = new THREE.Color('#eaf7c6');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const tip = Math.max(0, z);
    const back = Math.max(0, -z);
    const narrow = (1 - 0.62 * tip * tip) * (1 - 0.45 * back * back);
    const along = (z + 1) / 2;
    p.setXYZ(i, x * w * narrow, y * w * 0.2 + 0.18 * w * (1 - x * x) + (look?.curl ?? 0) * w * along * along, along * len);
    if (col && light && dark) {
      c.copy(dark).lerp(light, THREE.MathUtils.smoothstep(along, 0.05, 0.75));
      // the pale midrib on top, fading out toward the tip
      if (y > 0) c.lerp(rib, (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.08, 0.45)) * 0.38 * (1 - along * 0.6));
      col.set([c.r, c.g, c.b], i * 3);
    }
  }
  g.deleteAttribute('normal');
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** A leaf on the stem at height `y`, turned `yaw` around it and lifted `pitch` from flat. */
function leafAt(len: number, w: number, y: number, yaw: number, pitch: number, out = 0.006, look?: LeafLook): THREE.BufferGeometry {
  return leafShape(len, w, look)
    .rotateX(-pitch)
    .translate(0, 0, out)
    .rotateY(yaw)
    .translate(0, y, 0);
}

/** A gently curved green stem from the ground to `h`. */
function stem(p: Parts, h: number, r: number, color: string, lean = 0.015): void {
  p.add(tube([new THREE.Vector3(0, -0.01, 0), new THREE.Vector3(lean * 0.4, h * 0.5, 0), new THREE.Vector3(lean, h, 0.004)], r, 5, 4), color, { sway: 0.35 });
}

/** A seedling: a short stem with its first two round leaves held up like hands, a nub of a shoot between them. */
function seedling(p: Parts, species: PlantSpecies): void {
  const look = YOUNG_LOOK[species];
  const h = 0.085;
  stem(p, h, 0.008, look.dark, 0.006);
  // (b4 r3, moment: the close-up's leaves — a finer outline, a curl and a midrib; ~110 more triangles, young plants only)
  const close: LeafLook = { segs: 12, rings: 6, curl: 0.55, leaf: look.leaf, dark: look.dark };
  for (let i = 0; i < SEEDLING_LEAVES; i += 1) {
    const yaw = Math.PI / 2 + (i % 2 ? Math.PI : 0) + 0.25;
    p.add(leafAt(0.075, 0.042, h - 0.004, yaw, 0.55, 0.006, close), null, { sway: 0.6 });
  }
  p.add(ball(0.011, [0.006, h + 0.012, 0.004], [1, 1.5, 1], 1), look.leaf, { sway: 0.6 });
}

/** A leafy young plant: its stem and LEAFY_LEAVES leaves, turning up it, smaller toward the top. */
function leafyPlant(p: Parts, species: PlantSpecies, h: number, scale: number): void {
  const look = YOUNG_LOOK[species];
  stem(p, h, 0.0095, look.dark);
  for (let i = 0; i < LEAFY_LEAVES; i += 1) {
    const t = i / (LEAFY_LEAVES - 1);
    const y = h * (0.28 + 0.62 * t);
    const yaw = 0.4 + i * 2.39; // the golden angle: no leaf hides another
    const len = (look.long ? 0.1 : 0.085) * scale * (1 - 0.35 * t);
    const w = (look.long ? 0.034 : 0.042) * scale * (1 - 0.3 * t);
    p.add(leafAt(len, w, y, yaw, 0.35 + 0.35 * t), vgrad(look.leaf, look.dark, y + 0.03, y - 0.02), { sway: 0.55 + 0.3 * t });
  }
}

/** Leafy: a small plant with five leaves. */
function leafy(p: Parts, species: PlantSpecies): void {
  leafyPlant(p, species, 0.16, 1);
}

/** In bud: taller and fuller, with a closed bud at the top in its kind's colour, held in two green sepals. */
function budding(p: Parts, species: PlantSpecies): void {
  const look = YOUNG_LOOK[species];
  const h = 0.24;
  leafyPlant(p, species, h, 1.18);
  const top = new THREE.Vector3(0.015, h, 0.004);
  const bud = new THREE.SphereGeometry(1, 9, 7);
  const bp = bud.getAttribute('position');
  for (let i = 0; i < bp.count; i += 1) {
    const y = bp.getY(i);
    const k = y > 0 ? 1 - 0.55 * y * y : 1;
    bp.setXYZ(i, bp.getX(i) * k, y * (look.long ? 1.9 : 1.35), bp.getZ(i) * k);
  }
  bud.deleteAttribute('normal');
  bud.scale(0.026, 0.026, 0.026).translate(top.x, top.y + 0.024, top.z);
  p.add(bud, vgrad(look.budTip, look.bud, top.y + 0.06, top.y + 0.01), { sway: 0.8 });
  for (const yaw of [0.3, 0.3 + Math.PI]) p.add(leafAt(0.032, 0.016, top.y + 0.002, yaw, 1.05, 0.004).translate(top.x, 0, top.z), look.dark, { sway: 0.8 });
}

const YOUNG: Record<'seedling' | 'leafy' | 'bud', (p: Parts, species: PlantSpecies) => void> = { seedling, leafy, bud: budding };


/* ------------------------------------------------------------------ name tags (a small text atlas) */

const ATLAS_W = 1024;
const ATLAS_H = 512;
const CELL_W = 256;
const CELL_H = 128;
/** A white texel the plants sample (the atlas's bottom strip). */
const WHITE_UV: readonly [number, number] = [0.5, 0.08];
const TAG_WOOD = '#d8b07a';

function cellUv(k: number): { u0: number; u1: number; v0: number; v1: number } {
  const col = k % 4;
  const row = Math.floor(k / 4);
  const pad = 6;
  return {
    u0: (col * CELL_W + pad) / ATLAS_W,
    u1: ((col + 1) * CELL_W - pad) / ATLAS_W,
    v0: 1 - ((row + 1) * CELL_H - pad) / ATLAS_H,
    v1: 1 - (row * CELL_H + pad) / ATLAS_H,
  };
}

/** Name-tag atlas: one wooden board per planting spot, the habit's title in Fredoka. */
class TagAtlas {
  readonly texture: THREE.Texture;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private names: string[] = new Array(SPOT_COUNT).fill('');
  private fontsAsked = false;

  constructor() {
    try {
      this.canvas = document.createElement('canvas');
      this.canvas.width = ATLAS_W;
      this.canvas.height = ATLAS_H;
      this.ctx = this.canvas.getContext('2d');
    } catch {
      this.ctx = null;
    }
    const tex = this.canvas && this.ctx ? new THREE.CanvasTexture(this.canvas) : new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    this.texture = tex;
    this.paintAll();
  }

  /** Paint the names (by spot). Returns true when anything changed. */
  set(names: readonly string[]): boolean {
    let changed = false;
    for (let k = 0; k < SPOT_COUNT; k += 1) {
      const n = names[k] ?? '';
      if (n !== this.names[k]) {
        this.names[k] = n;
        changed = true;
      }
    }
    if (changed) this.paintAll();
    return changed;
  }

  private paintAll(): void {
    const c = this.ctx;
    if (!c) return;
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, ATLAS_W, ATLAS_H);
    for (let k = 0; k < SPOT_COUNT; k += 1) this.paintCell(k);
    this.texture.needsUpdate = true;
    // once the display font has loaded, paint again in it (the boards first paint in the fallback)
    if (!this.fontsAsked && typeof document !== 'undefined' && document.fonts?.load) {
      this.fontsAsked = true;
      void document.fonts.load('600 44px "Fredoka Variable"').then(() => this.paintAll(), () => undefined);
    }
  }

  private paintCell(k: number): void {
    const c = this.ctx!;
    const x = (k % 4) * CELL_W;
    const y = Math.floor(k / 4) * CELL_H;
    c.fillStyle = TAG_WOOD;
    c.fillRect(x, y, CELL_W, CELL_H);
    // wood grain and a darker rim
    c.strokeStyle = 'rgba(120, 80, 40, 0.22)';
    c.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      c.beginPath();
      const gy = y + 18 + i * 23;
      c.moveTo(x + 8, gy);
      c.bezierCurveTo(x + 80, gy - 6, x + 170, gy + 6, x + CELL_W - 8, gy - 2);
      c.stroke();
    }
    c.strokeStyle = 'rgba(110, 70, 35, 0.55)';
    c.lineWidth = 8;
    c.strokeRect(x + 4, y + 4, CELL_W - 8, CELL_H - 8);
    const name = this.names[k] ?? '';
    if (!name) return;
    c.fillStyle = '#4a3020';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const max = CELL_W - 36;
    const font = (px: number) => `600 ${px}px "Fredoka Variable", "Fredoka", "Nunito Variable", system-ui, sans-serif`;
    let px = 46;
    c.font = font(px);
    while (px > 32 && c.measureText(name).width > max) {
      px -= 2;
      c.font = font(px);
    }
    if (c.measureText(name).width <= max) {
      c.fillText(name, x + CELL_W / 2, y + CELL_H / 2 + 2);
      return;
    }
    // two lines, the second shortened with an ellipsis if it still doesn't fit
    const words = name.split(/\s+/);
    let first = '';
    let i = 0;
    while (i < words.length && c.measureText(`${first}${first ? ' ' : ''}${words[i]}`).width <= max) {
      first = `${first}${first ? ' ' : ''}${words[i]}`;
      i += 1;
    }
    if (!first) {
      first = words[0]!;
      i = 1;
    }
    let second = words.slice(i).join(' ');
    while (second && c.measureText(`${second}…`).width > max) second = second.slice(0, -1);
    if (i < words.length && second !== words.slice(i).join(' ')) second = `${second.trimEnd()}…`;
    c.fillText(first, x + CELL_W / 2, y + CELL_H / 2 - px * 0.52);
    c.fillText(second, x + CELL_W / 2, y + CELL_H / 2 + px * 0.55);
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/**
 * The tag: a stake, a board and the board's painted front (atlas cell `k`). Local: in front of the plant. (b6) The
 * board is turned on its stake by `turn` (`plantTagTurn`).
 */
function tagParts(k: number, turn = 0): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const tilt = TAG_BOARD.tilt;
  const at = new THREE.Vector3(TAG_AT.x, 0, TAG_AT.z);
  const stake = bakePart(post(0.008, 0.007, 0.13, [at.x, -0.02, at.z], 5), '#8a5a36');
  out.push(uvConst(stake));
  const W = TAG_BOARD.w;
  const H = TAG_BOARD.h;
  const board = new THREE.BoxGeometry(W, H, 0.012).rotateX(tilt).rotateY(turn).translate(at.x, TAG_BOARD.y, at.z);
  out.push(uvConst(bakePart(board, TAG_WOOD)));
  const face = new THREE.PlaneGeometry(W * 0.985, H * 0.97);
  const { u0, u1, v0, v1 } = cellUv(k);
  const uv = face.getAttribute('uv');
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) > 0.5 ? u1 : u0, uv.getY(i) > 0.5 ? v1 : v0);
  face.rotateX(tilt).translate(0, Math.sin(-tilt) * 0.0065, Math.cos(tilt) * 0.0065).rotateY(turn).translate(at.x, TAG_BOARD.y, at.z);
  const faceUv = face.getAttribute('uv').clone();
  const baked = bakePart(face, '#ffffff');
  // (bakePart keeps position + normal; put the cell's UVs back, unrolled like the triangles)
  baked.setAttribute('uv', unrollUv(face, faceUv));
  out.push(baked);
  return out;
}

function unrollUv(indexed: THREE.BufferGeometry, uv: THREE.BufferAttribute): THREE.BufferAttribute {
  const idx = indexed.index;
  const n = idx ? idx.count : uv.count;
  const arr = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    const j = idx ? idx.getX(i) : i;
    arr[i * 2] = uv.getX(j);
    arr[i * 2 + 1] = uv.getY(j);
  }
  return new THREE.BufferAttribute(arr, 2);
}

function uvConst(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 2);
  for (let i = 0; i < n; i += 1) {
    arr[i * 2] = WHITE_UV[0];
    arr[i * 2 + 1] = WHITE_UV[1];
  }
  g.setAttribute('uv', new THREE.BufferAttribute(arr, 2));
  return g;
}

/* ------------------------------------------------------------------ one plant, placed */

/**
 * One plant in world space at (x, z), facing the Home camera: its mound, the plant in its stage (young, rooted or in
 * bloom) and its tag (atlas cell = its spot). Every vertex carries `aPlant` (spot), `aBase` (the plant's foot, for
 * growing in and wiggling) and a uv.
 */
export function buildPlant(view: PlantView, x: number, z: number): THREE.BufferGeometry {
  const { cast, plot } = buildPlantParts(view, x, z);
  const all = mergeGeometries([cast, plot], false) ?? emptyGeometry(['aPlant']);
  cast.dispose();
  plot.dispose();
  return all;
}

/**
 * (b4 r3, moment) One plant in two pieces: what casts a shadow (the plant and its name tag) and its plot (the soil,
 * pebbles and edge leaves, which cast none). The layer merges every plant's first piece before every plot, so the
 * shadow pass draws only the first part of the one mesh (no new draws).
 */
export function buildPlantParts(view: PlantView, x: number, z: number): { cast: THREE.BufferGeometry; plot: THREE.BufferGeometry } {
  const parts = new Parts();
  const rand = seededRandom(1000 + view.spot * 31 + view.species.length);
  if (isYoung(view.stage)) YOUNG[view.stage](parts, view.species);
  else SPECIES[view.species](parts, view.stage === 'bloom', rand);
  const local = parts.merge();
  if (isYoung(view.stage)) local.scale(YOUNG_SCALE[view.stage], YOUNG_SCALE[view.stage], YOUNG_SCALE[view.stage]);
  uvConst(local);
  const tags = tagParts(Math.max(0, view.spot) % SPOT_COUNT, plantTagTurn(x, z));
  const cast = mergeGeometries([local, ...tags], false) ?? emptyGeometry();
  local.dispose();
  for (const t of tags) t.dispose();
  // the plot keeps its size through the young stages (the plant on it grows; the soil doesn't jump)
  const plotParts = new Parts();
  const soilVerts = plot(plotParts, Math.max(0, view.spot) + 1, plotDome(view.species, view.stage));
  const soil = uvConst(plotParts.merge());
  // (the soil first: its own texel, so the shader gives it crumbs up close)
  const suv = soil.getAttribute('uv');
  for (let i = 0; i < soilVerts; i += 1) suv.setXY(i, SOIL_UV[0], SOIL_UV[1]);
  const scale = view.stage === 'rooted' ? 0.86 : 1;
  const y = groundHeight(x, z) - 0.01;
  const yaw = Math.atan2(CAMERA_AT.x - x, CAMERA_AT.z - z);
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(scale, scale, scale));
  for (const g of [cast, soil]) {
    g.applyMatrix4(m);
    const n = g.getAttribute('position').count;
    g.setAttribute('aPlant', new THREE.BufferAttribute(new Float32Array(n).fill(Math.max(0, view.spot)), 1));
    const base = new Float32Array(n * 3);
    for (let i = 0; i < n; i += 1) base.set([x, y, z], i * 3);
    g.setAttribute('aBase', new THREE.BufferAttribute(base, 3));
  }
  return { cast, plot: soil };
}

/* ------------------------------------------------------------------ material + layer */

interface PlantUniforms {
  uGrow: { value: number[] };
  /** moment (b4 r2): the tiny-step moment's growth pop, per spot: it springs the plant up, not its mound or name tag. */
  uPop: { value: number[] };
  uShow: { value: number[] };
  /** plants: a tended plant's happy wiggle, per spot (0 at rest). */
  uWiggle: { value: number[] };
  /** (b4 r3, moment) reduced motion's growth: a soft glow per spot (0 at rest), instead of a pop. */
  uLift: { value: number[] };
  uGlowK: { value: number };
  uSwayK: { value: number };
}

function plantMaterial(map: THREE.Texture): { material: THREE.MeshStandardMaterial; uniforms: PlantUniforms } {
  const uniforms: PlantUniforms = {
    uGrow: { value: new Array(SPOT_COUNT).fill(1) },
    uPop: { value: new Array(SPOT_COUNT).fill(1) },
    uShow: { value: new Array(SPOT_COUNT).fill(1) },
    uWiggle: { value: new Array(SPOT_COUNT).fill(0) },
    uLift: { value: new Array(SPOT_COUNT).fill(0) },
    uGlowK: { value: 0.3 },
    uSwayK: { value: 1 },
  };
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, map });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uTime: WORLD_TIME, uWind: WIND, uFrost: SEASON_UNIFORMS.uFrost });
    shader.vertexShader =
      `attribute float aPlant;\nattribute vec3 aBase;\nattribute float aGlow;\nattribute float aSway;\n` +
      `uniform float uGrow[${SPOT_COUNT}];\nuniform float uPop[${SPOT_COUNT}];\nuniform float uShow[${SPOT_COUNT}];\nuniform float uWiggle[${SPOT_COUNT}];\nuniform float uLift[${SPOT_COUNT}];\nuniform float uTime;\nuniform float uWind;\nuniform float uSwayK;\n` +
      `varying float vTcShow;\nvarying float vTcGlow;\nvarying float vTcUp;\nvarying float vTcLift;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        int tcP = int(aPlant + 0.5);
        float tcH = max(0.0, transformed.y - aBase.y);
        transformed.x += sin(uTime * 1.6 + aBase.x * 1.7 + aBase.z) * 0.035 * tcH * aSway * uWind * uSwayK;
        transformed.z += cos(uTime * 1.3 + aBase.z * 1.3) * 0.02 * tcH * aSway * uWind * uSwayK;
        float tcW = uWiggle[tcP];
        transformed.x += sin(uTime * 13.0) * 0.16 * tcH * tcW;
        transformed.z += cos(uTime * 10.0) * 0.05 * tcH * tcW;
        transformed.y = aBase.y + (transformed.y - aBase.y) * (1.0 + 0.07 * tcW * sin(uTime * 13.0 + 1.6));
        // (the moment's pop springs up what grows — the parts the breeze moves — and leaves the mound and tag be)
        transformed = aBase + (transformed - aBase) * max(0.0001, uGrow[tcP]) * mix(1.0, uPop[tcP], step(0.001, aSway));
        vTcShow = uShow[tcP];
        // (b4 r3, moment: reduced motion's growth glow lights the plant, not its plot or tag)
        vTcLift = uLift[tcP] * step(0.001, aSway);
        vTcGlow = aGlow;
        vTcUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader =
      `uniform float uGlowK;\nuniform float uFrost;\nvarying float vTcShow;\nvarying float vTcGlow;\nvarying float vTcUp;\nvarying float vTcLift;\n` +
      `float tcBayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;\n` +
      `  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);\n` +
      `  return (m[i] + 0.5) / 16.0; }\n` +
      shader.fragmentShader
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vTcShow < 0.999 && tcBayer(gl_FragCoord.xy) >= vTcShow) discard;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor('#f4f8ff')}, uFrost * smoothstep(0.6, 0.95, vTcUp) * (1.0 - vTcGlow) * 0.55);
          ${SOIL_CRUMBS}`,
        )
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${SOIL_RELIEF}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * (vTcGlow * uGlowK + vTcLift * 0.55);`);
    // world kit (batch 4): the kit's toon ramp and painterly noise, look only (growth is untouched; no ink shells)
    kitShade(shader, { ink: false });
  };
  material.customProgramCacheKey = () => 'rooted-plants-v5|kit';
  material.userData.kitFade = true; // world (b4 r2): plants fade between the camera and the companion's face
  return { material, uniforms };
}

export interface PlantInfo {
  habitId: string;
  spot: number;
  species: PlantSpecies;
  stage: PlantStage;
  /** (kept for older QA) stage === 'bloom'. */
  bloom: boolean;
  x: number;
  z: number;
  top: number;
  shown: number;
  /** plants: the tend wiggle playing now (0 at rest). */
  wiggle: number;
  /** moment batch: its size now (1 at rest; the tiny-step moment's growth pop dips and stretches it). */
  size?: number;
  /** moment batch: the growth pop is playing. */
  popping?: boolean;
  /** moment (b4 r2, QA): how many leaf bursts this plant has thrown (the pop's, as it springs up). */
  bursts?: number;
  /** (b4 r3, moment, QA) reduced motion's growth glow now (0 at rest). */
  lift?: number;
}

const GROW_S = 1.1;
/** A plant reaching a new stage pops up into it from this size. */
const STAGE_FROM = 0.55;
const FADE_S = 0.9;
/** (b4 r3, moment) Reduced motion's growth glow, up and back (seconds). */
export const LIFT_S = 1.2;
/** A tended plant's wiggle (seconds). */
const WIGGLE_S = 1.5;
/**
 * moment batch: the tiny-step moment's growth pop (seconds): a dip, a stretch up past its size, a settle. Low
 * stimulation takes it gentler and slower, with a smaller leaf burst; reduced motion glows it instead (b4 r3: a soft
 * glow and a few still sparkles; no motion). b4 r2 (Rewards 3): a stronger stretch (1.4×) and a small burst of leaves
 * as it springs up.
 */
export const POP_S = 0.8;
const POP_CALM_S = 1.1;
/** The pop's shape: [time 0..1, size] keyframes (size relative to the plant's own; scaled by the pop's strength). */
const POP_KEYS: readonly (readonly [number, number])[] = [
  [0, 1],
  [0.13, 0.92],
  [0.42, 1.4],
  [0.68, 0.95],
  [1, 1],
];
/** The leaf burst leaves as the plant springs up out of its dip (a share of the pop's time). */
export const POP_BURST_AT = 0.13;
/** The pop's size at `x` (0..1) with strength `amp` (1, or 0.5 for low stimulation). Pure. */
export function popScale(x: number, amp = 1): number {
  if (x <= 0 || x >= 1) return 1;
  let i = 1;
  while (i < POP_KEYS.length - 1 && x > POP_KEYS[i]![0]) i += 1;
  const [x0, v0] = POP_KEYS[i - 1]!;
  const [x1, v1] = POP_KEYS[i]!;
  const u = (x - x0) / (x1 - x0);
  const v = v0 + (v1 - v0) * u * u * (3 - 2 * u);
  return 1 + (v - 1) * amp;
}
const PUFF_LEAVES = ['#9ad66c', '#c8ec8a', '#7cc455', '#b6e47a'];
const PUFF_SPARKS = ['#fff6c8', '#d8f5a8', '#ffffff'];

export class PlantLayer {
  readonly mesh: THREE.Mesh;
  private atlas = new TagAtlas();
  private uniforms: PlantUniforms;
  private key = '';
  private seen = false;
  /** What each plant last showed (its stage and spot): a new stage pops, a new plant (or a new spot) grows in. */
  private shown = new Map<string, { stage: PlantStage; spot: number }>();
  private anims: { t: number; calm: boolean; from: number }[] = Array.from({ length: SPOT_COUNT }, () => ({ t: -1, calm: false, from: 0 }));
  private wiggles: { t: number; amp: number }[] = Array.from({ length: SPOT_COUNT }, () => ({ t: -1, amp: 1 }));
  /**
   * moment batch: the tiny-step moment's growth pop per spot (t < 0 at rest; `fade` under reduced motion; `burst`: the
   * leaf burst still to come — 2 full, 1 Calm's smaller one, 0 none or done).
   */
  private pops: { t: number; amp: number; dur: number; fade: boolean; burst: 0 | 1 | 2 }[] = Array.from({ length: SPOT_COUNT }, () => ({ t: -1, amp: 1, dur: POP_S, fade: false, burst: 0 }));
  private placed: PlantInfo[] = [];
  private readonly at = new THREE.Vector3();
  private readonly still = new THREE.Vector3();
  /** Bumped on every rebuild (the walk map follows). */
  version = 0;
  /** (b4 r3, moment) Vertices of the plants and tags at the front of the mesh: all the shadow pass draws (no plots). */
  private castCount = 0;

  constructor(private vfx?: VfxSystem) {
    const { material, uniforms } = plantMaterial(this.atlas.texture);
    this.uniforms = uniforms;
    this.mesh = new THREE.Mesh(emptyGeometry(['aPlant']), material);
    this.mesh.name = 'rooted-plants';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.userData.dynamic = true;
    this.mesh.visible = false;
    // (b4 r3, moment) the plots lie flat on the lawn: their soil, pebbles and leaves stay out of the shadow map
    shadowPass(this.mesh, { count: () => this.castCount });
  }

  /** (b4 r3, moment, QA) Triangles in the plant mesh, and how many of them go into the shadow map. */
  shadowInfo(): { triangles: number; shadowTriangles: number } {
    return { triangles: Math.round(this.mesh.geometry.getAttribute('position').count / 3), shadowTriangles: Math.round(this.castCount / 3) };
  }

  /** plants: "Show me on the island" asks this layer where a habit's plant stands (see `set`). */
  private readonly resolve = (id: string) => this.focusTarget(id);

  /** The plants to show (with a spot), in this place (its measured pieces nudge spots that are taken). */
  set(plants: readonly PlantView[], env: string, pieces: readonly Pick<Piece, 'x' | 'z' | 'r'>[], reduced: boolean): void {
    // (registered by the layer that is actually being drawn: React's StrictMode builds a second director in dev, and a
    // resolver from its constructor could answer for a world nobody sees)
    registerFocusResolver('plant', this.resolve);
    const shown = plants.filter((p) => p.spot >= 0 && p.spot < SPOT_COUNT);
    const names = new Array<string>(SPOT_COUNT).fill('');
    for (const p of shown) names[p.spot] = p.name;
    this.atlas.set(names);
    const key = `${env}|${shown.map((p) => `${p.habitId}:${p.spot}:${p.species}:${p.stage}`).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    this.placed = shown.map((p) => {
      const { x, z } = placeSpot(p.spot, pieces);
      return { habitId: p.habitId, spot: p.spot, species: p.species, stage: p.stage, bloom: p.stage === 'bloom', x, z, top: plantTop(p.species, p.stage), shown: 1, wiggle: 0 };
    });
    // (b4 r3, moment: every plant and tag first, then every plot — the shadow pass draws only the first part)
    const geos = shown.map((p, i) => buildPlantParts(p, this.placed[i]!.x, this.placed[i]!.z));
    const list = [...geos.map((g) => g.cast), ...geos.map((g) => g.plot)];
    const merged = list.length ? (mergeGeometries(list, false) ?? emptyGeometry(['aPlant'])) : emptyGeometry(['aPlant']);
    this.castCount = geos.reduce((n, g) => n + g.cast.getAttribute('position').count, 0);
    for (const g of list) g.dispose();
    setLawnPlots(this.placed);
    merged.computeBoundingSphere();
    this.mesh.geometry.dispose();
    this.mesh.geometry = merged;
    this.mesh.visible = shown.length > 0;
    this.version += 1;
    // first sight: simply there; later a new plant grows in and a new stage pops up (both fade with reduced motion)
    for (const p of shown) {
      const was = this.shown.get(p.habitId);
      if (this.seen) {
        if (!was || was.spot !== p.spot) this.play(p.spot, reduced);
        else if (stageRank(p.stage) > stageRank(was.stage)) this.play(p.spot, reduced, STAGE_FROM);
      }
      this.shown.set(p.habitId, { stage: p.stage, spot: p.spot });
    }
    this.seen = true;
  }

  /** QA / a new plant: grow spot `k` in (from nothing, or from `from` of its size for a new stage). */
  play(k: number, reduced: boolean, from = 0): void {
    const a = this.anims[k];
    if (!a) return;
    a.t = 0;
    a.calm = reduced;
    a.from = from;
    this.uniforms.uGrow.value[k] = reduced ? 1 : Math.max(0.0001, from);
    this.uniforms.uShow.value[k] = reduced ? (from > 0 ? 0.35 : 0) : 1;
    const info = this.placed.find((p) => p.spot === k);
    if (info && this.vfx && !reduced) {
      this.vfx.burst('sparkle', this.at.set(info.x, groundHeight(info.x, info.z) + 0.25, info.z), { count: from > 0 ? 8 : 12, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 1.1, size: 0.09, life: 1.0 });
      this.vfx.burst('leaf', this.at, { count: from > 0 ? 3 : 5, color: ['#9ad66c', '#c8ec8a'], speed: 0.8, size: 0.07, life: 1.1 });
    }
  }

  /**
   * plants: Mallow tended this habit's plant — a small happy wiggle and a few sparkles (low stimulation: a gentler
   * wiggle, a third of the sparkles). Reduced motion: no wiggle, only a few still sparkles that fade in and out.
   * Returns false when the habit has no plant on the island here.
   */
  cheer(habitId: string, o: { reduced: boolean; lowStim?: boolean }): boolean {
    const info = this.placed.find((p) => p.habitId === habitId);
    if (!info) return false;
    const y = groundHeight(info.x, info.z);
    if (o.reduced) {
      if (this.vfx) {
        for (let i = 0; i < 5; i += 1) {
          const a = (i / 5) * Math.PI * 2 + 0.4;
          this.at.set(info.x + Math.cos(a) * 0.17, y + 0.08 + info.top * (0.35 + 0.45 * ((i * 0.37) % 1)), info.z + Math.sin(a) * 0.12);
          this.vfx.emit('sparkle', this.at, this.still, { color: ['#fff6c8', '#d8f5a8', '#ffffff'], size: 0.075, life: 1.6 });
        }
      }
      return true;
    }
    const w = this.wiggles[info.spot]!;
    w.t = 0;
    w.amp = o.lowStim ? 0.5 : 1;
    if (this.vfx) {
      this.vfx.burst('sparkle', this.at.set(info.x, y + info.top * 0.7 + 0.06, info.z), { count: 9, color: ['#fff6c8', '#d8f5a8', '#ffffff'], speed: 0.9, size: 0.08, life: 1.0, up: 0.8 });
      this.vfx.burst('leaf', this.at, { count: 3, color: ['#9ad66c', '#c8ec8a'], speed: 0.6, size: 0.06, life: 1.0 });
    }
    return true;
  }

  /**
   * moment batch: the habit was just done — its plant grows in the tiny-step moment: a growth pop (a dip, a stretch up
   * to 1.4× its size, a settle) and, as it springs up, a small burst of leaves with a few sparkles. Low stimulation: a
   * gentler, slower pop (1.2×) and a smaller, slower burst of leaves, no sparkles. Reduced motion (b4 r3): no motion —
   * the plant glows softly up and back (`uLift`, LIFT_S) while a few sparkles appear around it and fade where they are
   * (it was a dithered fade pulse, which up close read as the plant breaking up). Returns false when it has no plant here.
   */
  grow(habitId: string, o: { reduced: boolean; lowStim?: boolean }): boolean {
    const info = this.placed.find((p) => p.habitId === habitId);
    if (!info) return false;
    const pop = this.pops[info.spot]!;
    pop.t = 0;
    pop.fade = o.reduced;
    pop.amp = o.lowStim ? 0.5 : 1;
    pop.dur = o.reduced ? LIFT_S : o.lowStim ? POP_CALM_S : POP_S;
    pop.burst = o.reduced || !this.vfx ? 0 : o.lowStim ? 1 : 2;
    if (o.reduced && this.vfx) {
      // (still sparkles: they appear and fade where they are)
      const y = groundHeight(info.x, info.z);
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.7;
        this.at.set(info.x + Math.cos(a) * 0.16, y + 0.06 + info.top * (0.4 + 0.5 * ((i * 0.37) % 1)), info.z + Math.sin(a) * 0.12);
        this.vfx.emit('sparkle', this.at, this.still, { color: PUFF_SPARKS, size: 0.07, life: LIFT_S + 0.3 });
      }
    }
    return true;
  }

  /** The pop's leaf burst, from the plant's middle: a ring of leaves flung out and up (sized to the plant). */
  private leafBurst(info: PlantInfo, full: boolean): void {
    if (!this.vfx) return;
    info.bursts = (info.bursts ?? 0) + 1;
    const y = groundHeight(info.x, info.z);
    // (a taller plant, a bigger burst; a seedling's stays small enough to read as its own leaves)
    const k = THREE.MathUtils.clamp(0.55 + info.top * 1.3, 0.75, 1.5);
    this.at.set(info.x, y + info.top * 0.55, info.z);
    if (full) {
      this.vfx.burst('leaf', this.at, { count: 12, color: PUFF_LEAVES, speed: 1.05 * k, up: 0.75, spread: 1.25, size: 0.085 * k, life: 1.15, radius: 0.08 * k });
      this.vfx.burst('sparkle', this.at.set(info.x, y + info.top * 0.8 + 0.04, info.z), { count: 7, color: PUFF_SPARKS, speed: 0.75 * k, up: 1.1, size: 0.075 * k, life: 0.9 });
    } else {
      // Calm: fewer, slower leaves (the particle system keeps a third of a burst in Calm mode), no sparkles
      this.vfx.burst('leaf', this.at, { count: 6, color: PUFF_LEAVES, speed: 0.6 * k, up: 0.9, spread: 0.9, size: 0.075 * k, life: 1.0, radius: 0.05 * k });
    }
  }

  update(dt: number, night: number, reduced: boolean): void {
    const u = this.uniforms;
    u.uGlowK.value = 0.2 + THREE.MathUtils.smoothstep(night, 0.15, 0.7) * 1.4;
    u.uSwayK.value = reduced ? 0 : 1;
    for (let k = 0; k < SPOT_COUNT; k += 1) {
      const w = this.wiggles[k]!;
      if (w.t >= 0) {
        w.t += dt;
        const x = w.t / WIGGLE_S;
        // a quick wiggle that settles: in fast, out slowly
        u.uWiggle.value[k] = x >= 1 || reduced ? 0 : w.amp * Math.min(1, x * 8) * Math.pow(1 - x, 1.6);
        if (x >= 1 || reduced) w.t = -1;
      }
      // moment batch: the growth pop scales the plant on top of any grow-in; the reduced version fades it
      const pop = this.pops[k]!;
      let popMul = 1;
      if (pop.t >= 0) {
        pop.t += dt;
        const x = Math.min(1, pop.t / pop.dur);
        if (pop.burst > 0 && x >= POP_BURST_AT) {
          const info = this.placed.find((p) => p.spot === k);
          if (info) this.leafBurst(info, pop.burst === 2);
          pop.burst = 0;
        }
        // (b4 r3: reduced motion glows the plant softly up and back — no motion, no dither)
        if (pop.fade) u.uLift.value[k] = x >= 1 ? 0 : Math.sin(Math.PI * x);
        else popMul = popScale(x, pop.amp);
        if (x >= 1) pop.t = -1;
      }
      u.uPop.value[k] = popMul;
      const a = this.anims[k]!;
      if (a.t < 0) continue;
      a.t += dt;
      if (a.calm) {
        const s0 = a.from > 0 ? 0.35 : 0;
        u.uShow.value[k] = Math.min(1, s0 + (1 - s0) * (a.t / FADE_S));
        if (a.t >= FADE_S) a.t = -1;
        continue;
      }
      const x = Math.min(1, a.t / GROW_S);
      const c1 = 1.6;
      const ease = 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
      u.uGrow.value[k] = Math.max(0.0001, a.from + (1 - a.from) * ease);
      if (x >= 1) {
        u.uGrow.value[k] = 1;
        a.t = -1;
      }
    }
  }

  /** Where each plant stands (diagnostics, walk map). */
  info(): readonly PlantInfo[] {
    for (const p of this.placed) {
      const a = this.anims[p.spot]!;
      p.shown = a.t < 0 ? 1 : +(a.calm ? Math.min(1, a.t / FADE_S) : Math.min(1, a.t / GROW_S)).toFixed(2);
      p.wiggle = +(this.uniforms.uWiggle.value[p.spot] ?? 0).toFixed(3);
      // moment batch: its size now (1 at rest; the growth pop dips and stretches it) and how far it shows (a fade)
      p.size = +((this.uniforms.uGrow.value[p.spot] ?? 1) * (this.uniforms.uPop.value[p.spot] ?? 1)).toFixed(3);
      p.popping = this.pops[p.spot]!.t >= 0;
      p.lift = +(this.uniforms.uLift.value[p.spot] ?? 0).toFixed(3);
    }
    return this.placed;
  }

  /** Where a habit's plant stands here (ground x, z), or null when it has no spot on the island. */
  where(habitId: string): PlantInfo | null {
    return this.placed.find((p) => p.habitId === habitId) ?? null;
  }

  /** "Show me on the island": the plant's ground and how much of it to frame (its height, its tag, a little air). */
  focusTarget(habitId: string): FocusTarget | null {
    const p = this.where(habitId);
    return p ? { x: p.x, z: p.z, r: 0.32 + p.top * 0.5 } : null;
  }

  /** Walk-map obstacles (body reach and top) for the plants in this place. */
  obstacles(): { x: number; z: number; r: number; top: number }[] {
    return this.placed.map((p) => ({ x: p.x, z: p.z, r: REACH, top: p.top }));
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.atlas.dispose();
  }
}
