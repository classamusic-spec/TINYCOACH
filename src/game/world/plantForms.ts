/**
 * Habit plants' forms (b8, daily growth): what a habit's plant looks like on a given done day — the young stages (a
 * seedling, a leafy plant, a bud) and the six kinds, rooted and in bloom — built from rules/growth.ts's counts, so
 * every done day adds exactly the piece the rules name (and the plant's story and Mallow's lines say). Local space:
 * origin on the ground, +y up, +z toward the Home camera; world/rooted.ts places, tags and merges them.
 *
 * - Young: a seedling grows a little taller and a new leaf by turns, a leafy plant a leaf a day (the newest small,
 *   reaching full size two days later), and a bud swells.
 * - Rooted: each kind grows from a young version of itself toward its full size over its 44 days, and gets its pieces
 *   one a day: a round shrub's leaf sprigs and flower buds, a berry bush's sprigs and green berries, a birch's sprigs
 *   and catkins (its trunk grows taller), lavender's leaves and flower stems, a moonflower's vine climbing its hoop leaf
 *   by leaf with a bud every fourth day, a reed pond's reeds, lily pads, lily buds and cattails.
 * - In bloom: every bud it grew opens (flowers, ripe berries, golden catkins, purple lavender, moonflowers that glow at
 *   night, pink lilies and brown cattails).
 *
 * Every piece keeps its place as days are added: piece k of a kind always sits where piece k sits (a seeded spiral
 * round the crown, the next spot along the vine, the next reed in the bed), so a new day adds one thing and moves
 * nothing else (a growing crown carries its pieces outward with it).
 *
 * The day's own piece is "fresh": its vertices carry `aFresh` (xyz: the point it grows from; w = 1), so the layer can
 * grow it out of that point when the tiny-step moment pops (`uFresh`): a new leaf unfurls from its stem, a bigger bud
 * swells from its last size, a taller seedling stretches up from its last height (`Form.freshFrom`).
 *
 * Shadows: the plant's body (stems, trunks, crowns, hoops, young leaves) casts; the small pieces (sprigs, buds,
 * berries, flowers, catkins, reeds, pads) go in `small`, which casts none, so a full-grown plant costs about the shadow
 * it always did.
 */
import * as THREE from 'three';
import { growthCounts, growthOn, ROOTED_BASE, youngLeaves, type GrowthPiece } from '@/game/rules/growth';
import { BLOOM_DAYS, ROOT_DAYS, YOUNG_COLORS, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
import { ball, emptyGeometry, Parts, post, puff, tube, vgrad, type Paint, type PartOpts } from './islandsKit';
import { seededRandom } from './noise';

/* ------------------------------------------------------------------ parts that know the day's piece */

export interface FormOpts extends PartOpts {
  /** A small piece: casts no shadow. */
  small?: boolean;
  /** The day's own piece: the point it grows from (null: not fresh). */
  fresh?: THREE.Vector3 | null;
}

/** Give a geometry `aFresh`: its anchor and w = 1 for the day's own piece; zeros otherwise. */
export function freshAttr(g: THREE.BufferGeometry, at: THREE.Vector3 | null = null): THREE.BufferGeometry {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 4);
  if (at) for (let i = 0; i < n; i += 1) a.set([at.x, at.y, at.z, 1], i * 4);
  g.setAttribute('aFresh', new THREE.BufferAttribute(a, 4));
  return g;
}

/** The body (casts a shadow) and the small pieces (no shadow), each part carrying `aFresh`. */
export class PlantParts {
  readonly body = new Parts();
  readonly small = new Parts();
  add(geo: THREE.BufferGeometry, paint: Paint, o: FormOpts = {}): this {
    const list = o.small ? this.small : this.body;
    list.add(geo, paint, o);
    freshAttr(list.list[list.list.length - 1]!, o.fresh ?? null);
    return this;
  }
  /** Merge both lists (each with `aFresh`, also when empty). */
  merge(): { body: THREE.BufferGeometry; small: THREE.BufferGeometry } {
    const out = (p: Parts) => {
      const g = p.list.length ? p.merge() : emptyGeometry();
      if (!g.getAttribute('aFresh')) freshAttr(g);
      return g;
    };
    return { body: out(this.body), small: out(this.small) };
  }
}

/* ------------------------------------------------------------------ days and stages */

/** The days each stage spans (a bloom adds nothing after its day). */
const RANGE: Readonly<Record<PlantStage, readonly [number, number]>> = { seedling: [0, 6], leafy: [7, 13], bud: [14, 20], rooted: [ROOT_DAYS, BLOOM_DAYS - 1], bloom: [BLOOM_DAYS, BLOOM_DAYS] };
/** A stage's fullest day (a view without days: QA's sample plants, tests). */
const FULL: Readonly<Record<PlantStage, number>> = { seedling: 6, leafy: 13, bud: 20, rooted: BLOOM_DAYS - 1, bloom: BLOOM_DAYS };

/** The done days a form is built for: the view's days held within its stage (its fullest day when none are given). */
export function formDays(stage: PlantStage, days?: number): number {
  const [lo, hi] = RANGE[stage];
  const d = days === undefined || !Number.isFinite(days) ? FULL[stage] : Math.floor(days);
  return Math.min(hi, Math.max(lo, d));
}

/** How far through its rooted days a plant is (0 the day it took root … 1 the day before it blooms; 1 in bloom). */
const rootedT = (d: number) => THREE.MathUtils.clamp((d - ROOT_DAYS) / (BLOOM_DAYS - 1 - ROOT_DAYS), 0, 1);

export interface FormView {
  species: PlantSpecies;
  stage: PlantStage;
  /** Done days (rules `islandDays`); missing: the stage's fullest day. */
  days?: number;
  spot: number;
}

export interface Form {
  /** The day's own piece (null on a stage's first day, before the first day and once in bloom). */
  fresh: GrowthPiece | null;
  /** What size the day's piece grows from: 0 (a new piece), or its last size (a bigger bud, a taller seedling). */
  freshFrom: number;
}

/* ------------------------------------------------------------------ small shapes */

const GA = Math.PI * (3 - Math.sqrt(5));
const ORIGIN = new THREE.Vector3();
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The n-th term of the base-2 van der Corput sequence: evenly spread in 0..1 at any count. */
export function vdc(n: number): number {
  let v = 0;
  let d = 1;
  let k = Math.floor(n);
  while (k > 0) {
    d *= 2;
    v += (k % 2) / d;
    k = Math.floor(k / 2);
  }
  return v;
}

/** A stable 0..1 hash of an integer and a seed (pieces keep their looks as days are added). */
function hash(i: number, seed: number): number {
  return seededRandom(seed * 7919 + i * 104729 + 17)();
}

/**
 * A slot's direction round a crown (piece k of a plant): heights spread evenly at any count (van der Corput), turning by
 * the golden angle, leaning a little toward the camera.
 */
function slotDir(k: number, seed: number, high: number, low: number, out = new THREE.Vector3()): THREE.Vector3 {
  const y = high - (high - low) * vdc(k + 1);
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const a = seed * 1.7 + k * GA;
  return out.set(Math.cos(a) * r, y, Math.sin(a) * r + 0.22).normalize();
}

const ray = new THREE.Ray();
const ta = new THREE.Vector3();
const tb = new THREE.Vector3();
const tc = new THREE.Vector3();
const hit = new THREE.Vector3();

/** Where a ray from `from` along `dir` last leaves a mesh (its outer surface), or `from` itself if it never meets it. */
function exitPoint(g: THREE.BufferGeometry, from: THREE.Vector3, dir: THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
  ray.set(from, dir);
  const pos = g.getAttribute('position');
  const idx = g.index;
  const n = idx ? idx.count : pos.count;
  let best = 0;
  for (let i = 0; i < n; i += 3) {
    ta.fromBufferAttribute(pos, idx ? idx.getX(i) : i);
    tb.fromBufferAttribute(pos, idx ? idx.getX(i + 1) : i + 1);
    tc.fromBufferAttribute(pos, idx ? idx.getX(i + 2) : i + 2);
    if (ray.intersectTriangle(ta, tb, tc, false, hit)) best = Math.max(best, hit.distanceTo(from));
  }
  return out.copy(dir).multiplyScalar(best).add(from);
}

/** A frame whose +z points along `dir` and whose +y leans toward `up` (for leaves, petals and buds). */
function frame(dir: THREE.Vector3, up: THREE.Vector3): THREE.Matrix4 {
  const z = dir.clone().normalize();
  let x = new THREE.Vector3().crossVectors(up, z);
  if (x.lengthSq() < 1e-6) x = new THREE.Vector3().crossVectors(Math.abs(z.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), z);
  x.normalize();
  const y = new THREE.Vector3().crossVectors(z, x).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z);
}

/** A small leaf: a diamond folded along its midrib (4 triangles), its base at the origin, lying along +z, top +y. */
function diamond(len: number, w: number, fold = 0.25): THREE.BufferGeometry {
  const rib = len * fold * 0.35;
  const pts = [
    [0, 0, 0],
    [-w, 0, len * 0.42],
    [0, len * 0.06, len],
    [w, 0, len * 0.42],
  ];
  const mid = [0, rib, len * 0.45];
  // (wound so its top, +y, is the front face: seen from above, never culled)
  const tri = [pts[0]!, pts[1]!, mid, pts[1]!, pts[2]!, mid, pts[2]!, pts[3]!, mid, pts[3]!, pts[0]!, mid].flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3));
  g.computeVertexNormals();
  return g;
}

/** A leaf sprig: three small leaves fanned out of one point on a crown, pointing outward along `n`. */
function sprig(at: THREE.Vector3, n: THREE.Vector3, len: number, twist: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const base = frame(n, new THREE.Vector3(0, 1, 0));
  for (let j = 0; j < 3; j += 1) {
    const a = twist + (j / 3) * Math.PI * 2;
    // each leaf leans out from the sprig's middle (a fan), the middle one shortest
    const d = new THREE.Vector3(Math.cos(a) * 0.75, Math.sin(a) * 0.75, 1).applyMatrix4(base).normalize();
    const g = diamond(len * (j === 0 ? 0.85 : 1), len * 0.38).applyMatrix4(frame(d, n));
    out.push(g.translate(at.x, at.y, at.z));
  }
  return out;
}

/** A closed bud: an octahedron stretched along `n` (8 triangles), its base at `at`. */
function closedBud(at: THREE.Vector3, n: THREE.Vector3, r: number, stretch = 1.6): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(r, 0);
  // smooth (round) normals: a small bud, not a gem
  const p = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) {
    const l = Math.hypot(p.getX(i), p.getY(i), p.getZ(i)) || 1;
    nor.setXYZ(i, p.getX(i) / l, p.getY(i) / l, p.getZ(i) / l);
  }
  g.scale(1, 1, stretch).translate(0, 0, r * stretch * 0.85);
  return g.applyMatrix4(frame(n, new THREE.Vector3(0, 1, 0))).translate(at.x, at.y, at.z);
}

/** An open flower facing `n`: five petals (folded diamonds) round a small round eye. */
function openFlower(at: THREE.Vector3, n: THREE.Vector3, r: number, twist: number): { petals: THREE.BufferGeometry[]; eye: THREE.BufferGeometry } {
  const f = frame(n, new THREE.Vector3(0, 1, 0));
  const petals: THREE.BufferGeometry[] = [];
  for (let j = 0; j < 5; j += 1) {
    const a = twist + (j / 5) * Math.PI * 2;
    // petals lie out in the flower's own plane, cupped a little toward its face
    const d = new THREE.Vector3(Math.cos(a), Math.sin(a), 0.35).applyMatrix4(f).normalize();
    petals.push(diamond(r, r * 0.62, 0.15).applyMatrix4(frame(d, n)).translate(at.x, at.y, at.z));
  }
  const eye = closedBud(at.clone().addScaledVector(n, -r * 0.12), n, r * 0.34, 0.8);
  return { petals, eye };
}

/* ------------------------------------------------------------------ young plants (seedling, leafy, bud) */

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

/**
 * A rounded leaf (an ellipsoid pinched to a soft tip, a little cupped), its base at the origin, lying along +z. `lite`
 * (b8): a leaf high on a young stem, small enough for a coarser outline (36 triangles, not 64).
 */
function leafShape(len: number, w: number, look?: LeafLook, lite = false): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, look?.segs ?? (lite ? 6 : 8), look?.rings ?? (lite ? 4 : 5));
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
function leafAt(len: number, w: number, y: number, yaw: number, pitch: number, out = 0.006, look?: LeafLook, lite = false): THREE.BufferGeometry {
  return leafShape(len, w, look, lite)
    .rotateX(-pitch)
    .translate(0, 0, out)
    .rotateY(yaw)
    .translate(0, y, 0);
}

/** A gently curved green stem from the ground to `h`. */
function stem(p: PlantParts, h: number, r: number, color: string, lean: number, fresh: THREE.Vector3 | null): void {
  p.add(tube([new THREE.Vector3(0, -0.01, 0), new THREE.Vector3(lean * 0.4, h * 0.5, 0), new THREE.Vector3(lean, h, 0.004)], r, 5, 4), color, { sway: 0.35, fresh });
}

/** A seedling's stem height: a little taller on each "taller" day, a touch more with each new leaf. */
const seedlingHeight = (taller: number, leaves: number) => 0.058 + 0.013 * taller + 0.004 * leaves;

/** A seedling: a short stem, its first two round leaves held up like hands, and its first true leaves at the tip. */
function seedling(p: PlantParts, species: PlantSpecies, d: number, fresh: GrowthPiece | null): number {
  const look = YOUNG_COLORS[species];
  const c = growthCounts(species, d);
  const extra = c.leaf;
  const h = seedlingHeight(c.taller, extra);
  // (a taller day stretches the whole seedling up from its last height)
  const all = fresh === 'taller' ? ORIGIN : null;
  stem(p, h, 0.008, look.dark, 0.006, all);
  // (b4 r3, moment: the close-up's leaves — a finer outline, a curl and a midrib)
  const close: LeafLook = { segs: 12, rings: 6, curl: 0.55, leaf: look.leaf, dark: look.dark };
  const k = 0.84 + 0.055 * c.taller;
  for (let i = 0; i < 2; i += 1) {
    const yaw = Math.PI / 2 + (i % 2 ? Math.PI : 0) + 0.25;
    p.add(leafAt(0.075 * k, 0.042 * k, h - 0.004, yaw, 0.55, 0.006, close), null, { sway: 0.6, fresh: all });
  }
  // its first true leaves, one a leaf day, up round the tip (the newest smallest)
  const small: LeafLook = { segs: 8, rings: 5, curl: 0.4, leaf: look.leaf, dark: look.dark };
  for (let j = 0; j < extra; j += 1) {
    const age = extra - 1 - j;
    const s = Math.min(1, 0.72 + 0.14 * age);
    const y = h + 0.002 + j * 0.007;
    const isNew = fresh === 'leaf' && j === extra - 1;
    p.add(leafAt(0.052 * s, 0.03 * s, y, 1.1 + j * GA, 0.95 - 0.08 * j, 0.003, small), null, { sway: 0.65, fresh: isNew ? v3(0.006, y, 0.004) : all });
  }
  p.add(ball(0.011, [0.006, h + 0.012 + extra * 0.007, 0.004], [1, 1.5, 1], 1), look.leaf, { sway: 0.6, fresh: all });
  return fresh === 'taller' ? seedlingHeight(c.taller - 1, extra) / h : 0;
}

/** Leaves up a young stem: leaf i at a fixed height, smaller toward the top, the newest at 62 % of its size. */
const LEAF_STEP = 0.019;
const youngStemTop = (leaves: number) => 0.045 + LEAF_STEP * (leaves - 1) + 0.024;

function leafyStem(p: PlantParts, species: PlantSpecies, n: number, freshLeaf: boolean): number {
  const look = YOUNG_COLORS[species];
  const h = youngStemTop(n);
  stem(p, h, 0.0095, look.dark, 0.015, null);
  for (let i = 0; i < n; i += 1) {
    const age = n - 1 - i;
    const grow = Math.min(1, 0.62 + 0.19 * age);
    const y = 0.045 + LEAF_STEP * i;
    const shrink = 1 - 0.028 * i;
    const len = (look.long ? 0.1 : 0.085) * shrink * grow;
    const w = (look.long ? 0.034 : 0.042) * shrink * grow;
    // the golden angle: no leaf hides another
    const yaw = 0.4 + i * GA;
    const isNew = freshLeaf && i === n - 1;
    // (the first five keep the finer outline; the smaller ones above them a coarser one)
    p.add(leafAt(len, w, y, yaw, 0.35 + 0.03 * i, 0.006, undefined, i >= 5), vgrad(look.leaf, look.dark, y + 0.03, y - 0.02), { sway: 0.55 + 0.025 * i, fresh: isNew ? v3(0.012 * (y / h), y, 0.002) : null });
  }
  return h;
}

/** Leafy: a small plant with five leaves on its first day, a leaf a day after. */
function leafy(p: PlantParts, species: PlantSpecies, d: number, fresh: GrowthPiece | null): number {
  leafyStem(p, species, youngLeaves(d), fresh === 'leaf');
  return 0;
}

/** A bud's size on its n-th day in bud (0 on the first). */
const budSize = (grown: number) => 0.72 + 0.1 * grown;

/** In bud: the leafy plant, full, with a closed bud at its top in its kind's colour that grows bigger each day. */
function budding(p: PlantParts, species: PlantSpecies, d: number, fresh: GrowthPiece | null): number {
  const look = YOUNG_COLORS[species];
  const h = leafyStem(p, species, youngLeaves(d), false);
  const grown = growthCounts(species, d)['bigger-bud'];
  const s = budSize(grown);
  const top = new THREE.Vector3(0.015, h, 0.004);
  const anchor = fresh === 'bigger-bud' ? top : null;
  const bud = new THREE.SphereGeometry(1, 9, 7);
  const bp = bud.getAttribute('position');
  for (let i = 0; i < bp.count; i += 1) {
    const y = bp.getY(i);
    const k = y > 0 ? 1 - 0.55 * y * y : 1;
    bp.setXYZ(i, bp.getX(i) * k, y * (look.long ? 1.9 : 1.35), bp.getZ(i) * k);
  }
  bud.deleteAttribute('normal');
  const r = 0.026 * s;
  bud.scale(r, r, r).translate(top.x, top.y + r * 0.92, top.z);
  // (as it swells, more of its colour shows at the tip)
  const show = grown / 6;
  p.add(bud, vgrad(look.budTip, look.bud, top.y + r * (2.4 - show * 0.9), top.y + r * 0.3), { sway: 0.8, fresh: anchor });
  for (const yaw of [0.3, 0.3 + Math.PI]) p.add(leafAt(0.032 * (0.85 + 0.15 * s), 0.016, top.y + 0.002, yaw, 1.05, 0.004).translate(top.x, 0, top.z), look.dark, { sway: 0.8, fresh: anchor });
  return anchor ? budSize(grown - 1) / s : 0;
}

/* ------------------------------------------------------------------ rooted kinds and their blooms */

/** A rooted kind's builder: its parts on done day `d` (21…66), its pieces counted by the rules. */
type KindBuilder = (p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number) => void;

/** The piece number (0…43) a rooted day's piece sits at: its day after taking root, less one. */
const slotOf = (d: number) => d - ROOT_DAYS - 1;

/** The rooted days on which a kind grew a given piece, in order (so piece k always sits at the k-th such day's slot). */
function slotsOf(species: PlantSpecies, piece: GrowthPiece, d: number): number[] {
  const out: number[] = [];
  const top = Math.min(d, BLOOM_DAYS - 1);
  for (let n = ROOT_DAYS + 1; n <= top; n += 1) if (growthOn(species, n) === piece) out.push(slotOf(n));
  return out;
}

/** A crown and where its pieces sit (on its surface along each slot's direction). */
interface Crown {
  geo: THREE.BufferGeometry;
  centre: THREE.Vector3;
  /** The point on the crown's surface along a direction from its centre (local). */
  at: (dir: THREE.Vector3) => THREE.Vector3;
}

function crown(seed: number, radius: number, lumps: number, light: string, dark: string, centre: THREE.Vector3): Crown {
  const geo = puff(seed, radius, lumps, light, dark, 2);
  // (the surface is found on the crown before it is moved into place)
  const at = (dir: THREE.Vector3) => exitPoint(geo, ORIGIN, dir).add(centre);
  return { geo, centre, at };
}

/** Leaf sprigs on a crown at each of these slots (the day's own last, if fresh). */
function sprigs(p: PlantParts, cr: Crown, slots: readonly number[], seed: number, colors: readonly string[], len: number, high: number, low: number, freshLast: boolean): void {
  slots.forEach((k, i) => {
    const dir = slotDir(k, seed, high, low);
    const at = cr.at(dir).addScaledVector(dir, -0.006);
    const isNew = freshLast && i === slots.length - 1;
    for (const g of sprig(at, dir, len * (0.9 + 0.2 * hash(k, seed)), hash(k, seed + 3) * 6)) p.add(g, colors[k % colors.length]!, { small: true, sway: 0.3, jitter: 0.05, seed: seed + k, fresh: isNew ? at : null });
  });
}

function roundBush(p: PlantParts, d: number, bloom: boolean, seed: number, light: string, dark: string): Crown {
  const t = bloom ? 1 : rootedT(d);
  const r = 0.165 + 0.05 * t + (bloom ? 0.008 : 0);
  const centre = v3(0, 0.05 + r * 0.55, 0);
  const cr = crown(83 + (seed % 9), r, 3, light, dark, centre);
  p.add(cr.geo.clone().translate(centre.x, centre.y, centre.z), null, { sway: 0.08 });
  return cr;
}

const SHRUB_SPRIGS = ['#b3e27f', '#9fd66c', '#c2ea8e'] as const;
const SHRUB_FLOWERS = ['#ffb3cf', '#ffffff', '#c9a6f5', '#ffd84a'] as const;

function shrub(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  const cr = roundBush(p, d, bloom, seed, '#9ad66c', '#4f9a45');
  sprigs(p, cr, slotsOf('shrub', 'leaves', d), seed, SHRUB_SPRIGS, 0.045, 0.95, -0.35, fresh === 'leaves');
  const buds = slotsOf('shrub', 'flower-bud', d);
  buds.forEach((k, i) => {
    const dir = slotDir(k, seed, 0.95, -0.35);
    const at = cr.at(dir);
    const isNew = fresh === 'flower-bud' && i === buds.length - 1;
    if (bloom) {
      const f = openFlower(at.clone().addScaledVector(dir, 0.012), dir, 0.03, hash(k, seed) * 6);
      for (const g of f.petals) p.add(g, SHRUB_FLOWERS[i % SHRUB_FLOWERS.length]!, { small: true, sway: 0.1 });
      p.add(f.eye, '#ffcf3a', { small: true, sway: 0.1 });
    } else p.add(closedBud(at.addScaledVector(dir, -0.004), dir, 0.011, 1.5), '#ffc2d6', { small: true, sway: 0.1, fresh: isNew ? at : null });
  });
}

const BERRY_SPRIGS = ['#8fd065', '#7cc35a', '#a3da7a'] as const;
const BERRIES_RIPE = ['#ef4f5f', '#5a6fd8', '#e8364f'] as const;

function berry(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  const cr = roundBush(p, d, bloom, seed, '#7cc35a', '#3f8f45');
  sprigs(p, cr, slotsOf('berry', 'leaves', d), seed, BERRY_SPRIGS, 0.042, 0.95, -0.35, fresh === 'leaves');
  const list = slotsOf('berry', 'berry', d);
  list.forEach((k, i) => {
    const dir = slotDir(k, seed, 0.9, -0.45);
    const r = bloom ? 0.021 : 0.0155;
    const at = cr.at(dir).addScaledVector(dir, r * 0.35);
    const isNew = fresh === 'berry' && i === list.length - 1;
    p.add(ball(r, [at.x, at.y, at.z], [1, 1, 1], 0), bloom ? BERRIES_RIPE[i % BERRIES_RIPE.length]! : '#b5dc86', { small: true, sway: 0.08, fresh: isNew ? at.clone().addScaledVector(dir, -r) : null });
  });
}

const BIRCH_SPRIGS = ['#7cc94e', '#93d462', '#6abb45'] as const;

function birch(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  const t = bloom ? 1 : rootedT(d);
  const h = 0.46 + 0.17 * t + (bloom ? 0.03 : 0);
  // a slim white trunk with the birch's dark marks
  const trunk = new THREE.CylinderGeometry(0.02 + 0.004 * t, 0.032 + 0.006 * t, h, 8, 7).translate(0, h / 2, 0);
  p.add(trunk, (v) => {
    const mark = Math.sin(v.y * 47 + Math.atan2(v.z, v.x) * 2) > 0.82 ? 1 : 0;
    return new THREE.Color(mark ? '#3d3630' : v.y < 0.04 ? '#8a7a66' : '#f3efe6');
  });
  p.add(tube([v3(0, h * 0.62, 0), v3(0.08, h * 0.74, 0.02), v3(0.13, h * 0.82, 0.02)], 0.011, 4, 3), '#efe9df');
  const r = 0.165 + 0.065 * t + (bloom ? 0.01 : 0);
  const centre = v3(0.02, h + 0.06, 0);
  const cr = crown(61 + (seed % 9), r, 4, '#cdf09a', '#7cbf5a', centre);
  p.add(cr.geo.clone().translate(centre.x, centre.y, centre.z), null, { sway: 0.25 });
  sprigs(p, cr, slotsOf('birch', 'leaves', d), seed, BIRCH_SPRIGS, 0.055, 0.95, -0.2, fresh === 'leaves');
  // catkins hang from round the crown's rim, below its outline
  const list = slotsOf('birch', 'catkin', d);
  list.forEach((k, i) => {
    // (round the front of the crown, low on its rim, so they hang below its outline in view)
    const a = Math.PI / 2 + (vdc(k + 1) - 0.5) * 3.4;
    const dir = v3(Math.cos(a), -0.15 - 0.25 * hash(k, seed + 4), Math.sin(a)).normalize();
    const at = cr.at(dir).addScaledVector(dir, -0.008);
    const len = 0.065 + 0.02 * hash(k, seed);
    const g = new THREE.CylinderGeometry(0.0065, 0.0095, len, 5, 1).translate(0, -len / 2, 0).rotateZ((hash(k, seed + 1) - 0.5) * 0.35).translate(at.x, at.y, at.z);
    const isNew = fresh === 'catkin' && i === list.length - 1;
    p.add(g, bloom ? '#f2c443' : '#a7c766', { small: true, sway: 0.6, fresh: isNew ? at : null });
  });
}

function lavender(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  const t = bloom ? 1 : rootedT(d);
  const mr = 0.08 + 0.035 * t;
  p.add(new THREE.IcosahedronGeometry(mr, 1).scale(1.2, 0.45, 1).translate(0, 0.035, 0), vgrad('#a8c4a0', '#6f8f6a', 0, 0.08));
  // its leaves: narrow grey-green leaves round the mound, pointing out and up
  const leaves = slotsOf('lavender', 'leaves', d);
  leaves.forEach((k, i) => {
    const a = seed * 1.3 + k * GA;
    const at = v3(Math.cos(a) * mr * 0.95, 0.035 + mr * 0.2, Math.sin(a) * mr * 0.8);
    const dir = v3(Math.cos(a), 0.55 + 0.4 * hash(k, seed), Math.sin(a)).normalize();
    const isNew = fresh === 'leaves' && i === leaves.length - 1;
    p.add(diamond(0.05 + 0.015 * hash(k, seed + 2), 0.012, 0.3).applyMatrix4(frame(dir, new THREE.Vector3(0, 1, 0))).translate(at.x, at.y, at.z), k % 2 ? '#9fbc98' : '#8fae8a', { small: true, sway: 0.4, fresh: isNew ? at : null });
  });
  // flower stems: five on its first rooted day, one more on each flower-stem day
  const grown = slotsOf('lavender', 'flower-stem', d);
  const stems = ROOTED_BASE.lavenderStems + grown.length;
  for (let j = 0; j < stems; j += 1) {
    const a = seed * 0.9 + j * GA;
    const spread = 0.025 + 0.065 * vdc(j + 1);
    const h = 0.19 + 0.08 * hash(j, seed) + 0.04 * t + (bloom ? 0.02 : 0);
    const foot = v3(Math.cos(a) * 0.02, 0.03, Math.sin(a) * 0.02);
    const tip = v3(Math.cos(a) * spread * 1.6, h, Math.sin(a) * spread * 1.6);
    const isNew = fresh === 'flower-stem' && j === stems - 1;
    const anchor = isNew ? foot : null;
    p.add(tube([foot, v3(Math.cos(a) * spread, h * 0.55, Math.sin(a) * spread), tip], 0.005, 3, 3), '#8fae8a', { small: j >= ROOTED_BASE.lavenderStems, sway: 0.7, fresh: anchor });
    for (let b = 0; b < 2; b += 1) {
      const r = bloom ? 0.017 - b * 0.004 : 0.011 - b * 0.002;
      const y = tip.y - 0.004 + b * (bloom ? 0.03 : 0.02);
      p.add(closedBud(v3(tip.x * (1 + b * 0.05), y, tip.z * (1 + b * 0.05)), v3(0, 1, 0), r, 1.5), bloom ? (b % 2 ? '#a585e0' : '#8e6fd2') : '#a8a3c4', { small: true, sway: 0.9, fresh: anchor });
    }
  }
}

/** The moonflower's hoop: a bent-willow arch over two posts (radius, height of the posts, its depth). */
const HOOP = { r: 0.16, post: 0.17, z: -0.04 } as const;
const HOOP_ARC = Math.PI * HOOP.r;
const HOOP_PATH = HOOP.post * 2 + HOOP_ARC;

/** A point `s` along the vine's way (up the left post, over the arch, down the right post), wound about the hoop. */
function vinePoint(s: number, out = new THREE.Vector3()): THREE.Vector3 {
  const wob = Math.sin(s * 70) * 0.011;
  const zw = Math.cos(s * 70) * 0.013;
  if (s <= HOOP.post) return out.set(-HOOP.r + wob, s, HOOP.z + zw);
  if (s <= HOOP.post + HOOP_ARC) {
    const a = Math.PI - ((s - HOOP.post) / HOOP_ARC) * Math.PI;
    const r = HOOP.r + wob;
    return out.set(Math.cos(a) * r, HOOP.post + Math.sin(a) * r, HOOP.z + zw);
  }
  return out.set(HOOP.r + wob, Math.max(0, HOOP.post - (s - HOOP.post - HOOP_ARC)), HOOP.z + zw);
}

/** Where leaf j sits along the vine (its first six by the day it took root, one more on each vine-leaf day). */
const vineLeafAt = (j: number) => 0.05 + 0.02 * j;

function moonflower(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  p.add(new THREE.TorusGeometry(HOOP.r, 0.011, 4, 14, Math.PI).translate(0, HOOP.post, HOOP.z), '#a8794e');
  p.add(post(0.011, 0.011, HOOP.post, [-HOOP.r, 0, HOOP.z], 5), '#a8794e');
  p.add(post(0.011, 0.011, HOOP.post, [HOOP.r, 0, HOOP.z], 5), '#a8794e');
  const leafDays = slotsOf('moonflower', 'vine-leaf', d);
  const leaves = ROOTED_BASE.vineLeaves + leafDays.length;
  const len = Math.min(HOOP_PATH, vineLeafAt(leaves - 1) + 0.035);
  const pts: THREE.Vector3[] = [];
  const n = Math.max(4, Math.ceil(len / 0.03));
  for (let i = 0; i <= n; i += 1) pts.push(vinePoint(0.01 + ((len - 0.01) * i) / n));
  p.add(tube(pts, 0.0065, n * 2, 3), '#4f9a45', { sway: 0.3 });
  // heart-ish leaves along it, by turns to the front and the back of the hoop
  for (let j = 0; j < leaves; j += 1) {
    const s = vineLeafAt(j);
    const at = vinePoint(s);
    const out = at.clone().sub(v3(0, HOOP.post, HOOP.z)).setZ(0).normalize();
    const side = j % 2 ? 1 : -1;
    // (by turns either side of the vine, lying in the hoop's plane, their faces to the camera)
    const along = vinePoint(s + 0.01).sub(at).normalize();
    const dir = out.clone().multiplyScalar(0.75).addScaledVector(along, 0.45 * side).add(v3(0, 0, 0.18)).normalize();
    const isNew = fresh === 'vine-leaf' && j === leaves - 1;
    const g = diamond(0.055 + 0.01 * hash(j, seed), 0.032, 0.22).applyMatrix4(frame(dir, v3(0, 0, 1)));
    p.add(g.translate(at.x, at.y, at.z), j % 3 ? '#4f9a45' : '#3f8a3c', { small: true, sway: 0.5, fresh: isNew ? at : null });
  }
  // buds: one by the day it took root, one more every fourth day (each where the vine's tip was that day)
  const budDays = slotsOf('moonflower', 'flower-bud', d);
  // (the vine's tip on a bud day: its leaves that day, less one)
  const buds = [vineLeafAt(2) + 0.01, ...budDays.map((k) => vineLeafAt(ROOTED_BASE.vineLeaves + Math.floor(((k + 1) * 3) / 4) - 1) + 0.01)];
  buds.forEach((s, i) => {
    const at = vinePoint(s);
    const out = at.clone().sub(v3(0, HOOP.post, HOOP.z)).setZ(0).normalize();
    // (an open flower faces the camera; a bud points out and up from the vine)
    const dir = bloom ? out.clone().multiplyScalar(0.4).add(v3(0, 0.15, 0.9)).normalize() : out.clone().multiplyScalar(0.7).add(v3(0, 0.45, 0.3)).normalize();
    const isNew = fresh === 'flower-bud' && i === buds.length - 1;
    if (bloom) {
      // a moon-white flower facing out, that glows softly at night
      const f = openFlower(at.clone().addScaledVector(dir, 0.006), dir, 0.034, hash(i, seed) * 6);
      for (const g of f.petals) p.add(g, '#fcfcff', { small: true, glow: 0.55, sway: 0.5 });
      p.add(f.eye, '#fff6b8', { small: true, glow: 0.8, sway: 0.5 });
    } else p.add(closedBud(at, dir, 0.014, 1.7), '#f1f7e4', { small: true, sway: 0.5, fresh: isNew ? at : null });
  });
}

/** The pond's water (radius) and where its lily pads float. */
const POND_R = 0.16;

function padAt(j: number, seed: number): { x: number; z: number; r: number } {
  if (j === 0) return { x: -0.05, z: 0.04, r: 0.05 };
  const r = 0.028 + 0.012 * hash(j, seed);
  const a = 0.9 + j * GA;
  const d = Math.min(POND_R - r - 0.012, 0.035 + 0.08 * vdc(j + 1));
  return { x: Math.cos(a) * d, z: Math.sin(a) * d * 0.85, r };
}

function reedAt(k: number, seed: number): { x: number; z: number; h: number; lean: number } {
  // a crescent bed behind the pond, filling in row by row
  const u = vdc(k + 1);
  const a = Math.PI * (1.08 + 0.84 * u);
  const row = 0.18 + 0.06 * hash(k, seed);
  return { x: Math.cos(a) * row, z: Math.sin(a) * row * 0.8, h: 0.22 + 0.15 * hash(k, seed + 1), lean: (hash(k, seed + 2) - 0.5) * 0.05 };
}

const REED_GREENS = ['#5c9e45', '#4f8f3c', '#78b84e'] as const;

function reeds(p: PlantParts, d: number, bloom: boolean, fresh: GrowthPiece | null, seed: number): void {
  p.add(new THREE.CylinderGeometry(POND_R, POND_R + 0.01, 0.02, 12).translate(0, 0.015, 0), '#7cc6e4', { glow: 0.02 });
  p.add(new THREE.TorusGeometry(POND_R + 0.005, 0.018, 3, 14).rotateX(Math.PI / 2).translate(0, 0.022, 0), '#b7a891', { flat: true, jitter: 0.08 });
  // lily pads: one by the day it took root, one more on each lily-pad day
  const padDays = slotsOf('reeds', 'lily-pad', d);
  const pads = ROOTED_BASE.lilyPads + padDays.length;
  for (let j = 0; j < pads; j += 1) {
    const { x, z, r } = padAt(j, seed);
    const g = new THREE.CircleGeometry(r, 9, 0.4 + j, Math.PI * 2 - 0.5).rotateX(-Math.PI / 2).translate(x, 0.027 + j * 0.0004, z);
    const isNew = fresh === 'lily-pad' && j === pads - 1;
    p.add(g, j % 2 ? '#6cbf58' : '#5fb24e', { small: true, fresh: isNew ? v3(x, 0.027, z) : null });
  }
  // lily buds on the pads (the first pad's by the day it took root): pink lilies when it blooms
  const budDays = slotsOf('reeds', 'lily-bud', d);
  const lilies = Math.min(pads, ROOTED_BASE.lilyBuds + budDays.length);
  for (let j = 0; j < lilies; j += 1) {
    const { x, z, r } = padAt(j, seed);
    const at = v3(x + r * 0.15, 0.03, z);
    const isNew = fresh === 'lily-bud' && j === lilies - 1;
    if (bloom) {
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2 + j;
        const dir = v3(Math.cos(a), 0.55, Math.sin(a)).normalize();
        p.add(diamond(0.026, 0.011, 0.2).applyMatrix4(frame(dir, v3(0, 1, 0))).translate(at.x, at.y, at.z), i % 2 ? '#ffb7cd' : '#ff9fbf', { small: true });
      }
      p.add(closedBud(at, v3(0, 1, 0), 0.009, 0.7), '#ffd23f', { small: true });
    } else p.add(closedBud(at, v3(0, 1, 0), 0.013, 1.4), '#f6c4d4', { small: true, fresh: isNew ? at : null });
  }
  // reeds: four by the day it took root, one more on each reed day; cattails on every other reed
  const reedDays = slotsOf('reeds', 'reed', d);
  const count = ROOTED_BASE.reeds + reedDays.length;
  const tails = slotsOf('reeds', 'cattail', d).length;
  for (let k = 0; k < count; k += 1) {
    const { x, z, h, lean } = reedAt(k, seed);
    const isNew = fresh === 'reed' && k === count - 1;
    const foot = v3(x, 0, z);
    p.add(tube([foot, v3(x + lean * 0.4, h * 0.55, z), v3(x + lean, h, z)], 0.0105, 3, 3), REED_GREENS[k % REED_GREENS.length]!, { small: k >= ROOTED_BASE.reeds, sway: 0.8, fresh: isNew ? foot : null });
  }
  for (let j = 0; j < tails; j += 1) {
    const k = (j * 2) % count;
    const { x, z, h, lean } = reedAt(k, seed);
    const top = v3(x + lean * 0.95, h - 0.035, z);
    const isNew = fresh === 'cattail' && j === tails - 1;
    p.add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.055, 6).translate(top.x, top.y, top.z), bloom ? '#8a5a36' : '#7e9b52', { small: true, sway: 0.9, fresh: isNew ? top : null });
  }
}

const KINDS: Readonly<Record<PlantSpecies, KindBuilder>> = { reeds, birch, lavender, moonflower, berry, shrub };

/** Young plants are drawn a little larger than life (their tag is not), so a seedling still reads next to its tag. */
export const YOUNG_SCALE: Readonly<Record<'seedling' | 'leafy' | 'bud', number>> = { seedling: 1.35, leafy: 1.2, bud: 1.2 };
export const isYoung = (s: PlantStage): s is 'seedling' | 'leafy' | 'bud' => s === 'seedling' || s === 'leafy' || s === 'bud';

/**
 * A plant's form on its day: its parts (body and small pieces) in local space, before the young scale, and the day's
 * own piece. `seed` keeps each spot's plant its own (its crown's lumps, where its pieces sit).
 */
export function buildForm(p: PlantParts, v: FormView, seed: number): Form {
  const d = formDays(v.stage, v.days);
  const piece = growthOn(v.species, d);
  // (a stage's first day pops the whole plant up into its new stage: no piece of its own)
  const fresh = piece && piece !== 'leafy' && piece !== 'bud' && piece !== 'rooted' && piece !== 'bloom' && v.stage !== 'bloom' ? piece : null;
  let freshFrom = 0;
  if (v.stage === 'seedling') freshFrom = seedling(p, v.species, d, fresh);
  else if (v.stage === 'leafy') freshFrom = leafy(p, v.species, d, fresh);
  else if (v.stage === 'bud') freshFrom = budding(p, v.species, d, fresh);
  else KINDS[v.species](p, d, v.stage === 'bloom', fresh, seed);
  return { fresh, freshFrom };
}
