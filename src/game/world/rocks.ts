/**
 * Rocks that are rocks (world kit, batch 4): stylized stones chiselled from an icosphere by a few random planes (broad
 * flat facets with crisp edges, the way a vinyl-toy rock is sculpted), a little noise, faceted normals and painted
 * vertex colour (strata, moss on what faces up, contact shade underneath, a per-facet jitter). Used by the pond's rim
 * stones, the stepping stones, the floating rocks and the islets. Pure geometry: build-time only.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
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
}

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
  for (let i = 0; i < pos.count; i += 1) {
    v.fromBufferAttribute(pos, i);
    for (const c of cuts) {
      const t = v.dot(c.n);
      if (t > c.d) v.addScaledVector(c.n, c.d - t);
    }
    if (o.flatTop !== undefined && v.y > o.flatTop) v.y = o.flatTop + (v.y - o.flatTop) * 0.15;
    v.multiplyScalar(1 + (noise3(v.x * 2.3, v.y * 2.3, v.z * 2.3, seed) - 0.5) * wob);
    if (o.keel) {
      const k = THREE.MathUtils.lerp(1 - o.keel, 1, THREE.MathUtils.smoothstep(v.y, -1, 0.35));
      v.x *= k;
      v.z *= k;
    }
    const s = o.scale ?? [1, 1, 1];
    pos.setXYZ(i, v.x * s[0], v.y * s[1], v.z * s[2]);
  }
  const out = g.toNonIndexed();
  g.dispose();
  out.computeVertexNormals();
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
