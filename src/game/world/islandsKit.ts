/**
 * A small parts kit for the islands' merged meshes (world/islets.ts, world/rooted.ts): every part is baked into
 * non-indexed triangles with a vertex colour (constant or painted per vertex) and two shader channels — `aGlow`
 * (0..1: how much the part lights up at night, e.g. a lighthouse lamp) and `aSway` (0..1: how much the breeze moves it,
 * e.g. a wind chime) — so a whole islet, its bridge and its landmark draw in ONE call with the world's soft PBR look
 * (ART_BIBLE "World"). Rocks are faceted (face normals), everything else smooth. No per-frame work lives here.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise3 } from './noise';

/** A part's colour: one colour, a painter per vertex, or null to keep the geometry's own vertex colours (canopies). */
export type Paint = THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) | null;

export interface PartOpts {
  /** Night glow 0..1 (emissive, follows the night like the lanterns). */
  glow?: number;
  /** Breeze sway 0..1 (hanging chimes, bells, leaf tips). */
  sway?: number;
  /** Faceted (flat-shaded) — rocks and stones. */
  flat?: boolean;
  /** ± lightness jitter per triangle (a hand-painted, vinyl-toy variation). */
  jitter?: number;
  seed?: number;
}

const tmpP = new THREE.Vector3();
const tmpN = new THREE.Vector3();

/** Bake one part: non-indexed, position + normal + colour + aGlow + aSway (other attributes dropped). */
export function bakePart(geo: THREE.BufferGeometry, paint: Paint, o: PartOpts = {}): THREE.BufferGeometry {
  let g = geo;
  if (!o.flat && !g.getAttribute('normal')) g.computeVertexNormals();
  if (g.index) g = g.toNonIndexed();
  const keep = paint === null && !!g.getAttribute('color');
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && !(keep && name === 'color')) g.deleteAttribute(name);
  if (o.flat || !g.getAttribute('normal')) g.computeVertexNormals(); // non-indexed: one normal per face
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const n = pos.count;
  const kept = keep ? (g.getAttribute('color') as THREE.BufferAttribute) : null;
  const col = new Float32Array(n * 3);
  const painter = typeof paint === 'function' ? paint : null;
  const fixed = painter || paint === null ? null : new THREE.Color(paint as THREE.ColorRepresentation);
  const c = new THREE.Color();
  const jitter = o.jitter ?? 0;
  const seed = o.seed ?? 7;
  for (let i = 0; i < n; i += 3) {
    // (one jitter per triangle: faceted parts read as painted facets, smooth ones as gentle mottling)
    const j = jitter ? (noise3(pos.getX(i) * 9.1, pos.getY(i) * 9.1, pos.getZ(i) * 9.1, seed) - 0.5) * jitter : 0;
    for (let k = 0; k < 3; k += 1) {
      const v = i + k;
      if (fixed) c.copy(fixed);
      else if (kept) c.fromBufferAttribute(kept, v);
      else if (paint === null) c.set('#ffffff');
      else c.copy(painter!(tmpP.fromBufferAttribute(pos, v), tmpN.fromBufferAttribute(nor, v)));
      if (j) c.offsetHSL(0, 0, j);
      col[v * 3] = c.r;
      col[v * 3 + 1] = c.g;
      col[v * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(o.glow ?? 0), 1));
  g.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(n).fill(o.sway ?? 0), 1));
  return g;
}

/** A list of baked parts that merges into one geometry. */
export class Parts {
  readonly list: THREE.BufferGeometry[] = [];
  add(geo: THREE.BufferGeometry, paint: Paint, o?: PartOpts): this {
    this.list.push(bakePart(geo, paint, o));
    return this;
  }
  /** Merge (and dispose the pieces). Empty → an empty geometry with the same attributes. */
  merge(): THREE.BufferGeometry {
    if (!this.list.length) return emptyGeometry();
    const out = mergeGeometries(this.list, false) ?? emptyGeometry();
    for (const g of this.list) g.dispose();
    this.list.length = 0;
    return out;
  }
}

export function emptyGeometry(extra: string[] = []): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['aGlow', 1], ['aSway', 1]] as const) {
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), size));
  }
  for (const name of extra) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), 1));
  return g;
}

/** Add a constant float attribute to every vertex of a geometry. */
export function tag(geo: THREE.BufferGeometry, name: string, value: number): THREE.BufferGeometry {
  geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(value), 1));
  return geo;
}

/* ------------------------------------------------------------------ primitives (local units, +y up) */

type V3 = readonly [number, number, number];

export const ball = (r: number, at: V3, s: V3 = [1, 1, 1], detail = 1): THREE.BufferGeometry =>
  new THREE.IcosahedronGeometry(r, detail).scale(s[0], s[1], s[2]).translate(at[0], at[1], at[2]);

/** A rounded rock (faceted icosahedron, wobbled). */
export function pebble(r: number, at: V3, seed: number, s: V3 = [1, 0.7, 1], detail = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const k = 1 + (noise3(p.getX(i) * 7, p.getY(i) * 7, p.getZ(i) * 7, seed) - 0.5) * 0.35;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  return g.scale(s[0], s[1], s[2]).translate(at[0], at[1], at[2]);
}

/** A cylinder standing on `at` (r0 at the foot, r1 at the top). */
export const post = (r0: number, r1: number, h: number, at: V3, segs = 8): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r1, r0, h, segs).translate(at[0], at[1] + h / 2, at[2]);

/** A tube through points (Catmull-Rom). */
export const tube = (pts: THREE.Vector3[], r: number, segs = 12, radial = 5): THREE.BufferGeometry =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs, r, radial, false);

/** A small puffy bloom (petal balls on a ring, a round centre) facing +y. */
export function bloomHead(r: number, petals: number, at: V3): { petals: THREE.BufferGeometry; eye: THREE.BufferGeometry } {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * Math.PI * 2;
    parts.push(new THREE.IcosahedronGeometry(r * 0.48, 0).scale(1, 0.55, 1).translate(Math.cos(a) * r * 0.62, 0, Math.sin(a) * r * 0.62));
  }
  // (icosahedra are already non-indexed: three warns on toNonIndexed, so only indexed parts are flattened)
  const petalsGeo = mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
  for (const g of parts) g.dispose();
  petalsGeo.translate(at[0], at[1], at[2]);
  const eye = new THREE.IcosahedronGeometry(r * 0.42, 0).scale(1, 0.6, 1).translate(at[0], at[1] + r * 0.12, at[2]);
  return { petals: petalsGeo, eye };
}

/** Vertical colour bands: `stops` are [height, colour] from the bottom up (hard bands, like painted stripes). */
export function bands(stops: readonly (readonly [number, string])[]): (p: THREE.Vector3) => THREE.Color {
  const cols = stops.map(([h, c]) => [h, new THREE.Color(c)] as const);
  const out = new THREE.Color();
  return (p) => {
    let c = cols[0]![1];
    for (const [h, col] of cols) if (p.y >= h) c = col;
    return out.copy(c);
  };
}

/** Light on top, darker below (a soft vertical gradient between two colours over [y0, y1]). */
export function vgrad(light: string, dark: string, y0: number, y1: number): (p: THREE.Vector3) => THREE.Color {
  const l = new THREE.Color(light);
  const d = new THREE.Color(dark);
  const out = new THREE.Color();
  return (p) => out.copy(d).lerp(l, THREE.MathUtils.smoothstep(p.y, y0, y1));
}

/**
 * A light puffy crown (the meadow canopy's recipe — overlapping lumps, triangles buried inside a neighbour dropped, a
 * soft wobble, light on top and darker below — at a lower detail for small, far things: islet trees, rooted shrubs).
 */
export function puff(seed: number, radius: number, lumps: number, light: string, dark: string, detail = 2): THREE.BufferGeometry {
  const rand = (() => {
    let a = (seed * 2654435761) >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  })();
  const spheres: { c: THREE.Vector3; r: number }[] = [];
  for (let i = 0; i < lumps; i += 1) {
    const r = radius * (0.5 + rand() * 0.3);
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : radius * (0.35 + rand() * 0.35);
    const y = (i === 0 ? 0.12 : rand() * 0.45 - 0.12) * radius;
    spheres.push({ c: new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d * 0.85), r });
  }
  const out: number[] = [];
  const v = new THREE.Vector3();
  const inside = (j: number, x: number, y: number, z: number) => v.set(x, y, z).distanceToSquared(spheres[j]!.c) < (spheres[j]!.r * 0.995) ** 2;
  spheres.forEach((s, i) => {
    const ico = new THREE.IcosahedronGeometry(s.r, detail).translate(s.c.x, s.c.y, s.c.z);
    const p = ico.getAttribute('position').array;
    for (let t = 0; t < p.length; t += 9) {
      let buried = false;
      for (let j = 0; j < spheres.length && !buried; j += 1) {
        buried = j !== i && inside(j, p[t]!, p[t + 1]!, p[t + 2]!) && inside(j, p[t + 3]!, p[t + 4]!, p[t + 5]!) && inside(j, p[t + 6]!, p[t + 7]!, p[t + 8]!);
      }
      if (!buried) for (let k = 0; k < 9; k += 1) out.push(p[t + k]!);
    }
    ico.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  const merged = mergeVertices(g, 1e-4);
  g.dispose();
  const pos = merged.getAttribute('position');
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
  }
  const cl = new THREE.Color(light);
  const cd = new THREE.Color(dark);
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + (noise3(x * 2.2 / radius, y * 2.2 / radius, z * 2.2 / radius, seed) - 0.5) * 0.08;
    pos.setXYZ(i, x * k, y * k, z * k);
    c.copy(cd).lerp(cl, THREE.MathUtils.smoothstep(y, minY, maxY));
    col.set([c.r, c.g, c.b], i * 3);
  }
  merged.setAttribute('color', new THREE.BufferAttribute(col, 3));
  merged.computeVertexNormals();
  return merged;
}
