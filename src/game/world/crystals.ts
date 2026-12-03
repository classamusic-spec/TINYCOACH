/**
 * world (b4 r3): crystals that read as crystals up close — Prism isle's gems and Starlight grove's crystals were flat
 * prisms (one tone a facet). The kit way: build-time vertex data plus a shader patch on the crystals' own materials, so
 * nothing new is drawn (no textures, no extra draws, no new meshes):
 *
 * - **An inner gradient** (`aGemT`, 0 at a crystal's base → 1 at its tip): deeper at the base, lighter toward the tip.
 * - **A rim highlight on the facets**: each facet brightens as it turns edge-on to the camera (a fresnel on the facet's
 *   own flat normal), and a thin bright line runs along the facet edges (`aGemB`, barycentric coordinates with the
 *   diagonals that only split a flat facet in two masked out, so only true facet edges light up), like a polished
 *   bevel catching the light.
 * - **A faint inner band**: a band of light inside the crystal where the view ray, bent at the facet, crosses slanted
 *   planes — it breaks at facet edges like light inside a gem. It depends on the view only, never on time: it holds
 *   still on a still Home view (Calm and reduced motion included) and slides gently as the camera drifts in Watch mode.
 *
 * Batching keeps the two attributes (`userData.keepAttributes`), so the crystals still merge into their draws.
 */
import * as THREE from 'three';

/** A crystal's height share (0 base → 1 tip), per vertex. */
export const GEM_T = 'aGemT';
/** Barycentric coordinates per vertex, a facet's inner diagonals masked (see `paintGem`). */
export const GEM_B = 'aGemB';

export interface GemPaintOptions {
  /** The local axis the crystal grows along (default +Y). */
  axis?: THREE.Vector3;
}

const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
const e1 = new THREE.Vector3();
const e2 = new THREE.Vector3();

/**
 * Give a crystal's geometry (in its own space, before it is placed) the gem attributes: `aGemT` from its height along
 * `axis`, `aGemB` per triangle. An edge two triangles share while lying in one plane (a lathe quad's diagonal) is not a
 * facet edge: the coordinate opposite it is held at 1 so the line never draws there. Returns a non-indexed geometry.
 */
export function paintGem(geo: THREE.BufferGeometry, o: GemPaintOptions = {}): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  const pos = g.getAttribute('position');
  const n = pos.count;
  const axis = (o.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < n; i += 1) {
    const h = va.fromBufferAttribute(pos, i).dot(axis);
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
  const span = Math.max(1e-6, hi - lo);
  const t = new Float32Array(n);
  for (let i = 0; i < n; i += 1) t[i] = (va.fromBufferAttribute(pos, i).dot(axis) - lo) / span;
  // each triangle's plane, and its edges keyed by their two (rounded) end points
  const tris = n / 3;
  const normals = new Float32Array(tris * 3);
  const area = new Float32Array(tris);
  const key = (i: number) => `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;
  const edges = new Map<string, number[]>();
  for (let f = 0; f < tris; f += 1) {
    va.fromBufferAttribute(pos, f * 3);
    vb.fromBufferAttribute(pos, f * 3 + 1);
    vc.fromBufferAttribute(pos, f * 3 + 2);
    e1.subVectors(vb, va);
    e2.subVectors(vc, va);
    e1.cross(e2);
    area[f] = e1.length();
    e1.normalize();
    normals[f * 3] = e1.x;
    normals[f * 3 + 1] = e1.y;
    normals[f * 3 + 2] = e1.z;
    for (let k = 0; k < 3; k += 1) {
      const a = key(f * 3 + ((k + 1) % 3));
      const b = key(f * 3 + ((k + 2) % 3));
      const id = a < b ? `${a}|${b}` : `${b}|${a}`;
      const list = edges.get(id) ?? [];
      list.push(f * 3 + k);
      edges.set(id, list);
    }
  }
  // the coordinate opposite edge k of triangle f is k; masked when a coplanar neighbour (or a sliver) shares the edge
  const mask = new Uint8Array(n);
  for (const list of edges.values()) {
    if (list.length !== 2) continue;
    const f0 = Math.floor(list[0]! / 3);
    const f1 = Math.floor(list[1]! / 3);
    const dot = normals[f0 * 3]! * normals[f1 * 3]! + normals[f0 * 3 + 1]! * normals[f1 * 3 + 1]! + normals[f0 * 3 + 2]! * normals[f1 * 3 + 2]!;
    if (dot > 0.995 || area[f0]! < 1e-9 || area[f1]! < 1e-9) {
      mask[list[0]!] = 1;
      mask[list[1]!] = 1;
    }
  }
  const b = new Float32Array(n * 3);
  for (let f = 0; f < tris; f += 1) {
    for (let v = 0; v < 3; v += 1) {
      for (let k = 0; k < 3; k += 1) b[(f * 3 + v) * 3 + k] = v === k || mask[f * 3 + k] ? 1 : 0;
    }
  }
  g.setAttribute(GEM_T, new THREE.BufferAttribute(t, 1));
  g.setAttribute(GEM_B, new THREE.BufferAttribute(b, 3));
  return g;
}

export interface CrystalLook {
  /** The inner gradient: the base's and the tip's value (multipliers on the crystal's colour). */
  base?: number;
  tip?: number;
  /** The rim's colour (added light) and strength; the facet-edge line's strength. */
  rim?: THREE.ColorRepresentation;
  rimK?: number;
  edgeK?: number;
  /** The inner band's strength. */
  bandK?: number;
}

const GEM_VERT_HEAD = /* glsl */ `
attribute float aGemT;
attribute vec3 aGemB;
varying float vGemT;
varying vec3 vGemB;
varying vec3 vGemW;
`;
const GEM_VERT_MAIN = /* glsl */ `
  vGemT = aGemT;
  vGemB = aGemB;
  #ifdef USE_INSTANCING
    vGemW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vGemW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif
`;
const GEM_FRAG_HEAD = /* glsl */ `
varying float vGemT;
varying vec3 vGemB;
varying vec3 vGemW;
uniform float uGemBase;
uniform float uGemTip;
uniform vec3 uGemRim;
uniform float uGemRimK;
uniform float uGemEdgeK;
uniform float uGemBandK;
`;
const GEM_COLOR = /* glsl */ `
  {
    // (b4 r3, world) the inner gradient: deeper at the base, lighter at the tip
    float tcGt = clamp(vGemT, 0.0, 1.0);
    diffuseColor.rgb *= mix(uGemBase, uGemTip, tcGt * tcGt * (3.0 - 2.0 * tcGt));
  }
`;
const GEM_LIGHT = /* glsl */ `
  {
    // (b4 r3, world) the facet's rim (its own flat normal turning edge-on), a thin line along true facet edges, and a
    // faint band of light inside, bent at each facet (view-dependent only: still while the camera holds still)
    vec3 tcGv = normalize(vViewPosition);
    float tcGf = 1.0 - clamp(abs(dot(normal, tcGv)), 0.0, 1.0);
    float tcGrim = tcGf * tcGf * (0.35 + 0.65 * tcGf);
    float tcGe = min(min(vGemB.x, vGemB.y), vGemB.z);
    float tcGw = fwidth(tcGe);
    float tcGline = 1.0 - smoothstep(tcGw * 0.5, tcGw * 1.3 + 0.012, tcGe);
    // (a line fades where a facet is only a few pixels across, so far crystals never fizz; it is brightest on the facets
    // turning away, like a bevel catching the light at the crystal's edge, and faint across its face)
    tcGline *= (1.0 - smoothstep(0.08, 0.22, tcGw)) * (0.3 + 0.7 * tcGf);
    vec3 tcGn = inverseTransformDirection(normal, viewMatrix);
    vec3 tcGr = refract(-inverseTransformDirection(tcGv, viewMatrix), tcGn, 0.7);
    // one soft band of light up through each crystal, bent at every facet
    float tcGb = vGemT * 1.15 + dot(tcGr, vec3(0.9, 0.35, -0.6)) * 0.45 + dot(vGemW, vec3(0.35, 0.2, 0.25)) * 0.35;
    float tcGband = smoothstep(0.55, 1.0, sin(tcGb * 6.2832)) * smoothstep(0.1, 0.5, vGemT);
    vec3 tcGlit = diffuseColor.rgb * 0.5 + uGemRim * 0.5;
    totalEmissiveRadiance += uGemRim * tcGrim * uGemRimK + tcGlit * tcGline * uGemEdgeK + tcGlit * tcGband * uGemBandK;
  }
`;

/**
 * Turn a crystal's material into the kit's crystal: the gradient, the facet rim and edges, the inner band. Chains the
 * material's own shader edits (it runs after them) and program key; adds the gem attributes to what batching keeps.
 * Its geometry must carry `paintGem`'s attributes. Uniforms are per material (one crystal colour each).
 */
export function crystalize<T extends THREE.MeshStandardMaterial>(mat: T, o: CrystalLook = {}): T {
  // (once per material: a shared material built twice keeps its first look)
  if (mat.userData.gem) return mat;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  const u = {
    uGemBase: { value: o.base ?? 0.66 },
    uGemTip: { value: o.tip ?? 1.16 },
    uGemRim: { value: new THREE.Color(o.rim ?? '#ffffff') },
    uGemRimK: { value: o.rimK ?? 0.42 },
    uGemEdgeK: { value: o.edgeK ?? 0.45 },
    uGemBandK: { value: o.bandK ?? 0.14 },
  };
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = GEM_VERT_HEAD + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${GEM_VERT_MAIN}`);
    shader.fragmentShader = GEM_FRAG_HEAD + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${GEM_COLOR}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GEM_LIGHT}`);
  };
  mat.customProgramCacheKey = () => `${prevKey()}|gem-v1`;
  const keep = (mat.userData.keepAttributes as string[] | undefined) ?? [];
  mat.userData.keepAttributes = [...new Set([...keep, GEM_T, GEM_B])];
  mat.userData.gem = u;
  mat.needsUpdate = true;
  return mat;
}
