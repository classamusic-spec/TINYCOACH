/**
 * moment (b4 r3): what a close camera must see past — the island's small rocks (the pond's rim stones, the path's
 * stepping stones), measured from the built meshes themselves, and the props standing on the island (the walk map's
 * obstacles). "Show me where" (scene/focusCamera.ts) tests a few candidate views of a find against these once per
 * request, and takes one whose line of sight to the find is clear (the sea glass sat behind a rim stone). Pure apart
 * from reading the meshes once; no per-frame work.
 */
import * as THREE from 'three';
import { groundHeight } from './island';
import { CROWN_BASE, CROWN_SECTORS, CROWN_SLICE, CROWN_SLICES, type Obstacle } from './walkMap';

/** A rock's bounds for lines of sight: an upright ellipsoid round (x, (y0 + y1) / 2, z), `r` across, y0 to y1 high. */
export interface SightRock {
  x: number;
  z: number;
  r: number;
  y0: number;
  y1: number;
}

/** The rocks a camera must see past, by mesh name (instanced: one rock per instance). */
export const SIGHT_ROCK_MESHES = ['pond-stones', 'path-stones'] as const;

const box = new THREE.Box3();
const corner = new THREE.Vector3();
const inst = new THREE.Matrix4();
const world = new THREE.Matrix4();

/** Measure the rocks under `root` (build time: the instanced rim and stepping stones, in world space). */
export function sightRocks(root: THREE.Object3D): SightRock[] {
  root.updateMatrixWorld(true);
  const out: SightRock[] = [];
  root.traverse((o) => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || !(SIGHT_ROCK_MESHES as readonly string[]).includes(m.name)) return;
    if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    for (let i = 0; i < m.count; i += 1) {
      m.getMatrixAt(i, inst);
      world.multiplyMatrices(m.matrixWorld, inst);
      box.makeEmpty();
      for (let k = 0; k < 8; k += 1) {
        corner.set(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z).applyMatrix4(world);
        box.expandByPoint(corner);
      }
      const x = (box.min.x + box.max.x) / 2;
      const z = (box.min.z + box.max.z) / 2;
      // (its plan's half-extent, the long way: a rim stone is half again as long as it is wide, and turned)
      const r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
      out.push({ x, z, r, y0: box.min.y, y1: box.max.y });
    }
  });
  return out;
}

/** Props' bounds as the walk map measures them (body to 0.75 up, crown above to its top). */
export type SightProp = Pick<Obstacle, 'x' | 'z' | 'r' | 'rTop' | 'top' | 'crown'>;

/**
 * How far a prop reaches at `above` (height over its ground) toward (dx, dz) from its centre: its body below
 * CROWN_BASE; above, its crown as measured per height band and direction (walkMeasure.ts) — a lumpy canopy is as wide
 * as it really is on each side — and, above the measured bands, the widest band in that direction (a round canopy is
 * widest about its middle). Without a measured crown: `rTop` all round.
 */
export function propReach(p: SightProp, dx: number, dz: number, above: number): number {
  if (above < CROWN_BASE || p.rTop <= 0) return p.r;
  if (!p.crown) return p.rTop;
  const k = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * CROWN_SECTORS) % CROWN_SECTORS;
  const j = Math.floor((above - CROWN_BASE) / CROWN_SLICE);
  if (j < CROWN_SLICES) return p.crown[j * CROWN_SECTORS + k] ?? p.rTop;
  let m = 0;
  for (let i = 0; i < CROWN_SLICES; i += 1) m = Math.max(m, p.crown[i * CROWN_SECTORS + k] ?? 0);
  return m;
}

/** Is (x, y, z) inside a prop (its body, or its crown as measured)? `margin` widens it. */
export function insideProp(p: SightProp, gy: number, x: number, y: number, z: number, margin = 0): boolean {
  const above = y - gy;
  if (above < -0.02 || above >= p.top + margin) return false;
  const dx = x - p.x;
  const dz = z - p.z;
  const d = Math.hypot(dx, dz);
  if (d > Math.max(p.r, p.rTop) + margin) return false;
  return d < propReach(p, dx, dz, above) + margin;
}

/**
 * A prop the find is tucked by (its reach holds the find: the toadstool ring, the bench, the mailbox post, the lantern
 * post) is judged by its core only — the walk map's reach is where a body stops, not the prop's own shape (a post is a
 * few centimetres across).
 */
const HOME_CORE = 0.06;

/**
 * The whole find must show, not just its middle: a rock's top counts this much higher (about a find's own height), so a
 * view that only grazes over a rim stone — the find half hidden behind it — is not clear. (Not wider: a find may rest
 * against a stone's side, and is seen from its open side.)
 */
export const SIGHT_PAD = 0.03;

/**
 * Does the segment from the camera to a point (the find, a little above its ground) pass through a rock or a prop?
 * Sampled every couple of centimetres. The last `keep` of the way (world units) is the find itself; rocks' tops count
 * `SIGHT_PAD` higher, so a find never peeks half-hidden over a rim stone's edge.
 */
export function sightBlockedTo(
  cam: { x: number; y: number; z: number },
  to: { x: number; y: number; z: number },
  rocks: readonly SightRock[],
  props: readonly SightProp[] = [],
  keep = 0.035,
): SightHit | null {
  const dx = to.x - cam.x;
  const dy = to.y - cam.y;
  const dz = to.z - cam.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-4) return null;
  const n = Math.max(24, Math.ceil(len / 0.02));
  for (let i = 1; i < n; i += 1) {
    const s = i / n;
    if (len * (1 - s) < keep) break;
    const x = cam.x + dx * s;
    const y = cam.y + dy * s;
    const z = cam.z + dz * s;
    for (let j = 0; j < rocks.length; j += 1) {
      const r = rocks[j]!;
      const rr = r.r;
      if (y > r.y1 + SIGHT_PAD || y < r.y0) continue;
      if (Math.abs(x - r.x) > rr || Math.abs(z - r.z) > rr) continue;
      // (an upright ellipsoid from its foot to its top raised by the pad)
      const hy = (r.y1 + SIGHT_PAD - r.y0) / 2;
      const ey = (y - (r.y0 + hy)) / hy;
      if (((x - r.x) ** 2 + (z - r.z) ** 2) / (rr * rr) + ey * ey < 1) return { kind: 'rock', index: j, s };
    }
    for (let j = 0; j < props.length; j += 1) {
      const p = props[j]!;
      const home = Math.hypot(to.x - p.x, to.z - p.z) < p.r + 0.05;
      const reach = home ? HOME_CORE : Math.max(p.r, p.rTop);
      if (Math.abs(x - p.x) > reach || Math.abs(z - p.z) > reach) continue;
      const above = y - groundHeight(p.x, p.z);
      if (above < 0 || above >= p.top) continue;
      const pr = home ? HOME_CORE : propReach(p, x - p.x, z - p.z, above);
      if (Math.hypot(x - p.x, z - p.z) < pr) return { kind: 'prop', index: j, s };
    }
  }
  return null;
}

/** What blocked a line of sight (QA, tests): a rock or a prop (its index in the list) and how far along (0..1). */
export interface SightHit {
  kind: 'rock' | 'prop';
  index: number;
  s: number;
}
