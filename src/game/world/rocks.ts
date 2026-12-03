/**
 * Rocks that are rocks (world kit, batch 4): stylized stones chiselled from an icosphere by a few random planes (broad
 * flat facets with crisp edges, the way a vinyl-toy rock is sculpted), a little noise, faceted normals and painted
 * vertex colour (strata, moss on what faces up, contact shade underneath, a per-facet jitter). Used by the pond's rim
 * stones, the stepping stones, the floating rocks and the islets. Pure geometry: build-time only.
 *
 * (b4 r3, world: rocks up close) `smooth` rounds the shading over the body while the chisel cuts keep crisp edges,
 * `cracks` presses a few short crevices into the stone, and `paintStone`'s `smooth` paints every vertex from soft
 * fields instead of one flat colour a facet: strata that blend, a sun-bleached top, lighter worn edges, and moss that
 * grows in the creases (the crevices, the hollows of the noise and the damp foot). The kit's stone grain
 * (`kit.ts`, `stone`) adds a fine world-anchored grain up close.
 */
import * as THREE from 'three';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise3, seededRandom } from './noise';

export interface RockShape {
  /** Icosphere detail before chiselling (1 = 80 faces, 2 = 320). */
  detail?: number;
  /** How many flat cuts. */
  cuts?: number;
  /** How deep the cuts go (0.6 deep … 0.9 shallow), as a range. */
  depth?: readonly [number, number];
  /** Scale after chiselling. */
  scale?: readonly [number, number, number];
  /** Narrow the lower half toward a point (0 = none, 0.7 = a floating rock's keel). */
  keel?: number;
  /** Flatten the top (cut it level) at this height, if given. */
  flatTop?: number;
  /** Noise wobble. */
  wobble?: number;
  /** (b4 r3) Smooth shading over the body, crisp at the chisel cuts: the crease angle in degrees (off when absent). */
  smooth?: number;
  /** (b4 r3) Short crevices pressed into the stone (how many) and how deep (share of the radius). */
  cracks?: number;
  crackDepth?: number;
}

/** (b4 r3) Per-vertex crease (0 open stone … 1 deep in a crevice or hollow) that `paintStone` grows moss into. */
export const CREASE_ATTR = 'aStoneCrease';
/** (b4 r3) Per-vertex smooth (welded) normal: where it parts from the shading normal, an edge (worn lighter). */
export const SMOOTH_N_ATTR = 'aStoneSmoothN';

/** A chiselled rock, centred on the origin, unit-ish radius, non-indexed with faceted normals. */
export function rockGeometry(seed: number, o: RockShape = {}): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const base = new THREE.IcosahedronGeometry(1, o.detail ?? 1);
  base.deleteAttribute('normal');
  base.deleteAttribute('uv');
  const g = mergeVertices(base, 1e-4);
  base.dispose();
  const pos = g.getAttribute('position');
  const cuts: { n: THREE.Vector3; d: number }[] = [];
  const [d0, d1] = o.depth ?? [0.64, 0.86];
  for (let k = 0; k < (o.cuts ?? 6); k += 1) {
    // mostly round the sides and over the top, so facets catch the light like a sculpted stone
    const a = rand() * Math.PI * 2;
    const y = k === 0 ? 0.75 + rand() * 0.25 : (rand() - 0.35) * 1.3;
    const n = new THREE.Vector3(Math.cos(a), y, Math.sin(a)).normalize();
    cuts.push({ n, d: d0 + rand() * (d1 - d0) });
  }
  const v = new THREE.Vector3();
  const wob = o.wobble ?? 0.1;
  // (b4 r3) crevices: a groove across part of the stone (a plane through it, limited to a cap round a point on it)
  const cracks: { n: THREE.Vector3; at: THREE.Vector3 }[] = [];
  if (o.cracks) {
    const crand = seededRandom(seed * 31 + 7);
    for (let k = 0; k < o.cracks; k += 1) {
      const at = new THREE.Vector3(crand() * 2 - 1, 0.2 + crand() * 0.8, crand() * 2 - 1).normalize();
      const n = new THREE.Vector3(crand() * 2 - 1, crand() * 2 - 1, crand() * 2 - 1).cross(at).normalize();
      cracks.push({ n, at });
    }
  }
  const crease = o.cracks || o.smooth ? new Float32Array(pos.count) : null;
  const dir = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    for (const c of cuts) {
      const t = v.dot(c.n);
      if (t > c.d) v.addScaledVector(c.n, c.d - t);
    }
    if (o.flatTop !== undefined && v.y > o.flatTop) v.y = o.flatTop + (v.y - o.flatTop) * 0.15;
    const nz = noise3(v.x * 2.3, v.y * 2.3, v.z * 2.3, seed);
    v.multiplyScalar(1 + (nz - 0.5) * wob);
    // (the noise's hollows hold a little moss too)
    if (crease) crease[i] = THREE.MathUtils.smoothstep(0.5 - nz, 0.05, 0.3) * 0.5;
    for (const c of cracks) {
      dir.copy(v).normalize();
      const along = THREE.MathUtils.smoothstep(dir.dot(c.at), 0.35, 0.8);
      const g2 = Math.exp(-((dir.dot(c.n) / 0.11) ** 2)) * along;
      if (g2 <= 0.001) continue;
      v.multiplyScalar(1 - (o.crackDepth ?? 0.07) * g2);
      if (crease) crease[i] = Math.max(crease[i]!, g2);
    }
    if (o.keel) {
      const k = THREE.MathUtils.lerp(1 - o.keel, 1, THREE.MathUtils.smoothstep(v.y, -1, 0.35));
      v.x *= k;
      v.z *= k;
    }
    const s = o.scale ?? [1, 1, 1];
    pos.setXYZ(i, v.x * s[0], v.y * s[1], v.z * s[2]);
  }
  if (o.smooth === undefined) {
    const out = g.toNonIndexed();
    g.dispose();
    out.computeVertexNormals();
    return out;
  }
  // (b4 r3) the welded normals (for worn edges) and the creases ride along as attributes; the shading normal is smooth
  // over the body and crisp where a cut meets it
  g.computeVertexNormals();
  g.setAttribute(SMOOTH_N_ATTR, g.getAttribute('normal').clone());
  g.setAttribute(CREASE_ATTR, new THREE.BufferAttribute(crease!, 1));
  const out = toCreasedNormals(g, THREE.MathUtils.degToRad(o.smooth));
  if (out !== g) g.dispose();
  return out;
}

/**
 * (b4 r3) Smooth-shade a non-indexed geometry that was scaled after `rockGeometry` (the stepping stones are squashed):
 * the shading normals again, crisp past `degrees`, and the welded ones for worn edges.
 */
export function reshadeStone(geo: THREE.BufferGeometry, degrees: number): THREE.BufferGeometry {
  const welded = mergeVertices(new THREE.BufferGeometry().setAttribute('position', geo.getAttribute('position').clone()), 1e-4);
  welded.computeVertexNormals();
  const idx = welded.index!;
  const wn = welded.getAttribute('normal');
  const smoothN = new Float32Array(geo.getAttribute('position').count * 3);
  for (let i = 0; i < idx.count; i += 1) {
    const k = idx.getX(i);
    smoothN[i * 3] = wn.getX(k);
    smoothN[i * 3 + 1] = wn.getY(k);
    smoothN[i * 3 + 2] = wn.getZ(k);
  }
  welded.dispose();
  const out = toCreasedNormals(geo, THREE.MathUtils.degToRad(degrees));
  out.setAttribute(SMOOTH_N_ATTR, new THREE.BufferAttribute(smoothN, 3));
  return out;
}

const STONE_STRATA = ['#b9ad9a', '#c8bca8', '#a99c88', '#d2c7b4', '#b3a691'].map((c) => new THREE.Color(c));
const MOSS = new THREE.Color('#7fae5a');

export interface StonePaint {
  /** Strata colours, bottom → top bands (cycled). */
  strata?: readonly THREE.Color[];
  /** Band height (world units in the rock's space). */
  band?: number;
  /** Moss on faces looking up (0 none … 1 lots) and its colour. */
  moss?: number;
  mossColor?: THREE.ColorRepresentation;
  /** Contact shade: faces below this height and facing down go darker. */
  shadeBelow?: number;
  /** Per-facet lightness jitter. */
  jitter?: number;
  /** (b4 r2) How much a face that looks up bleaches in the sun (0 none … 1 the default). */
  bleach?: number;
  seed?: number;
  /**
   * (b4 r3) Paint every vertex from soft fields (a `rockGeometry` with `smooth`): strata that blend, the bleached top,
   * worn lighter edges, and moss in the creases (crevices, hollows) and at the damp foot. `creaseMoss` (0…1, default
   * 0.9) is how much moss the creases hold; `foot` the height below which the foot is damp (none when absent).
   */
  smooth?: boolean;
  creaseMoss?: number;
  foot?: number;
}

const face = new THREE.Vector3();
/** (b4 r2) The pale warm stone a sunlit top bleaches toward. */
const TOP_BLEACH = new THREE.Color('#efe4cf');
const mossTint = new THREE.Color();
const nrm = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();

/** Paint a faceted rock: one colour per face (strata by height, moss up top, darker underneath, a facet jitter). */
export function paintStone(geo: THREE.BufferGeometry, o: StonePaint = {}): THREE.BufferGeometry {
  if (o.smooth) return paintStoneSmooth(geo, o);
  const pos = geo.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const strata = o.strata ?? STONE_STRATA;
  const band = o.band ?? 0.32;
  const moss = new THREE.Color(o.mossColor ?? MOSS);
  const c = new THREE.Color();
  const seed = o.seed ?? 3;
  for (let i = 0; i < pos.count; i += 3) {
    face.set(0, 0, 0);
    for (let k = 0; k < 3; k += 1) face.x += pos.getX(i + k) / 3, face.y += pos.getY(i + k) / 3, face.z += pos.getZ(i + k) / 3;
    e1.set(pos.getX(i + 1) - pos.getX(i), pos.getY(i + 1) - pos.getY(i), pos.getZ(i + 1) - pos.getZ(i));
    e2.set(pos.getX(i + 2) - pos.getX(i), pos.getY(i + 2) - pos.getY(i), pos.getZ(i + 2) - pos.getZ(i));
    nrm.crossVectors(e1, e2).normalize();
    const b = Math.floor((face.y + noise3(face.x * 1.7, face.y, face.z * 1.7, seed) * band * 0.9) / band);
    c.copy(strata[((b % strata.length) + strata.length) % strata.length]!);
    // (b4 r2, close-ups) a face that looks up is sun-bleached: lighter and a touch warm — the stone reads from above
    const up = THREE.MathUtils.smoothstep(nrm.y, 0.3, 0.85) * (o.bleach ?? 1);
    c.lerp(TOP_BLEACH, up * 0.2).multiplyScalar(1 + up * 0.1);
    // moss grows in patches on the tops (a noise field, with a fresher green where it is thickest), not a tint all over
    if (o.moss) {
      const patch = THREE.MathUtils.smoothstep(noise3(face.x * 4.2, face.y * 4.2, face.z * 4.2, seed + 2), 0.38, 0.62);
      const k = THREE.MathUtils.smoothstep(nrm.y, 0.35, 0.8) * Math.min(1, o.moss * 1.5) * patch;
      c.lerp(mossTint.copy(moss).offsetHSL(0, 0.04, 0.07 * patch), k);
    }
    if (o.shadeBelow !== undefined) c.multiplyScalar(THREE.MathUtils.lerp(0.62, 1, THREE.MathUtils.smoothstep(face.y, o.shadeBelow - 0.25, o.shadeBelow + 0.25)) * (0.86 + 0.14 * THREE.MathUtils.smoothstep(nrm.y, -0.8, 0.2)));
    c.multiplyScalar(1 + (noise3(face.x * 9.1, face.y * 9.1, face.z * 9.1, seed + 5) - 0.5) * 2 * (o.jitter ?? 0.06));
    for (let k = 0; k < 3; k += 1) col.set([c.r, c.g, c.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const sn = new THREE.Vector3();
const vp = new THREE.Vector3();
const band = new THREE.Color();
const WORN = new THREE.Color('#f4ecdd');
const DAMP_MOSS = new THREE.Color('#5f8f45');

/**
 * (b4 r3, world: rocks up close) Paint every vertex of a smooth-shaded rock from soft fields, so colour flows across
 * the facets instead of one tone a triangle: strata bands blended by a noisy height, the sun-bleached top, edges worn
 * a little lighter where the shading normal parts from the welded one, moss in the creases (`aStoneCrease`: crevices
 * and the noise's hollows) and over the damp foot, contact shade underneath and a low-frequency jitter. The helper
 * attributes are dropped afterwards (kit merges keep only the kit's own).
 */
function paintStoneSmooth(geo: THREE.BufferGeometry, o: StonePaint): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const creaseA = geo.getAttribute(CREASE_ATTR);
  const smoothA = geo.getAttribute(SMOOTH_N_ATTR);
  const col = new Float32Array(pos.count * 3);
  const strata = o.strata ?? STONE_STRATA;
  const bandH = o.band ?? 0.32;
  const moss = new THREE.Color(o.mossColor ?? MOSS);
  const seed = o.seed ?? 3;
  const c = new THREE.Color();
  const mossK = o.moss ?? 0;
  const creaseK = o.creaseMoss ?? 0.9;
  for (let i = 0; i < pos.count; i += 1) {
    vp.fromBufferAttribute(pos, i);
    nrm.fromBufferAttribute(nor, i);
    // strata: two neighbouring bands blended across a soft edge (a noisy height, as before)
    const h = (vp.y + noise3(vp.x * 1.7, vp.y, vp.z * 1.7, seed) * bandH * 0.9) / bandH;
    const b0 = Math.floor(h);
    const f = THREE.MathUtils.smoothstep(h - b0, 0.62, 0.98);
    c.copy(strata[((b0 % strata.length) + strata.length) % strata.length]!).lerp(band.copy(strata[(((b0 + 1) % strata.length) + strata.length) % strata.length]!), f);
    // the sunlit top bleaches (the welded normal: a whole facet looking up, not a single triangle)
    if (smoothA) sn.fromBufferAttribute(smoothA, i);
    else sn.copy(nrm);
    const up = THREE.MathUtils.smoothstep(sn.y, 0.3, 0.85) * (o.bleach ?? 1);
    c.lerp(TOP_BLEACH, up * 0.2).multiplyScalar(1 + up * 0.1);
    // worn edges: where a cut's crisp facet meets the rounded body
    const edge = smoothA ? THREE.MathUtils.smoothstep(1 - nrm.dot(sn), 0.04, 0.22) : 0;
    c.lerp(WORN, edge * 0.28);
    // moss: patches on the tops (as before), and in the creases and over a damp foot whatever way they face
    const crease = creaseA ? creaseA.getX(i) : 0;
    const patch = THREE.MathUtils.smoothstep(noise3(vp.x * 4.2, vp.y * 4.2, vp.z * 4.2, seed + 2), 0.38, 0.62);
    let k = mossK ? THREE.MathUtils.smoothstep(sn.y, 0.35, 0.8) * Math.min(1, mossK * 1.5) * patch : 0;
    k = Math.max(k, THREE.MathUtils.smoothstep(crease, 0.15, 0.7) * creaseK * (0.75 + 0.25 * patch));
    if (o.foot !== undefined) k = Math.max(k, (1 - THREE.MathUtils.smoothstep(vp.y, o.foot - 0.18, o.foot + 0.12)) * 0.55 * (0.4 + 0.6 * patch));
    c.lerp(mossTint.copy(moss).lerp(DAMP_MOSS, crease * 0.5).offsetHSL(0, 0.04, 0.06 * patch - 0.04 * crease), k);
    if (o.shadeBelow !== undefined) c.multiplyScalar(THREE.MathUtils.lerp(0.62, 1, THREE.MathUtils.smoothstep(vp.y, o.shadeBelow - 0.25, o.shadeBelow + 0.25)) * (0.86 + 0.14 * THREE.MathUtils.smoothstep(sn.y, -0.8, 0.2)));
    // a crevice is a little darker inside
    c.multiplyScalar(1 - crease * 0.16);
    c.multiplyScalar(1 + (noise3(vp.x * 5.3, vp.y * 5.3, vp.z * 5.3, seed + 5) - 0.5) * 2 * (o.jitter ?? 0.06));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (creaseA) geo.deleteAttribute(CREASE_ATTR);
  if (smoothA) geo.deleteAttribute(SMOOTH_N_ATTR);
  return geo;
}
