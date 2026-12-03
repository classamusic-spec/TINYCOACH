/**
 * Static batching (technical-art: "merge repeated world detail by material").
 * Collapses every non-moving MeshStandardMaterial mesh under `container` into
 * one mesh per unique material look. Skips instanced meshes, sprites, points,
 * custom shaders, animated objects (userData.dynamic on any ancestor), and
 * meshes whose material is animated at runtime.
 *
 * World kit (world batch 4, world/kit.ts): a material may name its batching identity (`userData.batchKey`, so two
 * kit materials with different shader edits never merge), the extra attributes its geometry carries
 * (`userData.keepAttributes`, e.g. the ink shells' `aKitInk`: kept, and filled with zeros on meshes that lack them)
 * and its shadow-pass material (`userData.depthMaterial`, given to the merged mesh). Materials without these merge
 * exactly as before.
 *
 * world (b4 r2): a merged mesh lists its source meshes (`userData.pieces`: bounding sphere x, y, z, r and vertex range
 * start, count each, in its own space) for the face fade (faceFade.ts), and its geometry is ordered [meshes that cast | meshes that don't], the
 * shadow pass drawing only the first part (kit.ts `shadowPass`): a mesh authored without a shadow no longer casts one
 * because it shares a material with one that does (phones count every shadow-map triangle against the 300k).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shadowPass } from './kit';

function isDynamic(o: THREE.Object3D, stop: THREE.Object3D): boolean {
  let n: THREE.Object3D | null = o;
  while (n && n !== stop) {
    if (n.userData.dynamic) return true;
    n = n.parent;
  }
  return false;
}

export function batchStatic(container: THREE.Object3D, dynamicMaterials: Set<THREE.Material> = new Set()): { before: number; after: number } {
  container.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(container.matrixWorld).invert();
  const groups = new Map<string, { mat: THREE.MeshStandardMaterial; geos: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; casts: boolean[]; cast: boolean; receive: boolean }>();
  let before = 0;
  container.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material)) return;
    before += 1;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || isDynamic(m, container)) return;
    if (mat.vertexColors && !m.geometry.getAttribute('color')) return;
    // Animated materials only merge with meshes sharing the exact same instance.
    const key = dynamicMaterials.has(mat) ? `dyn:${mat.uuid}` : [
      mat.type,
      mat.color.getHex(),
      mat.roughness,
      mat.metalness,
      mat.flatShading,
      mat.vertexColors,
      mat.emissive.getHex(),
      mat.emissiveIntensity,
      mat.side,
      mat.transparent,
      mat.opacity,
      mat.map?.uuid ?? '',
      mat.depthWrite,
      // (world kit: a material's own batching identity; '' for everything else, so nothing else changes)
      (mat.userData.batchKey as string | undefined) ?? '',
    ].join('|');
    let g = m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const keep = (mat.userData.keepAttributes as readonly string[] | undefined) ?? [];
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal' && !(name === 'color' && mat.vertexColors) && !keep.includes(name)) g.deleteAttribute(name);
    }
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    // (world kit: every merged geometry carries the material's extra attributes, zero where a mesh had none)
    for (const name of keep) if (!g.getAttribute(name)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    if (g.index) g = g.toNonIndexed();
    const entry = groups.get(key) ?? { mat, geos: [], meshes: [], casts: [], cast: false, receive: false };
    entry.geos.push(g);
    entry.meshes.push(m);
    entry.casts.push(m.castShadow);
    entry.cast ||= m.castShadow;
    entry.receive ||= m.receiveShadow;
    groups.set(key, entry);
  });
  let removed = 0;
  let added = 0;
  for (const { mat, geos, meshes, casts, cast, receive } of groups.values()) {
    if (geos.length < 2) {
      for (const g of geos) g.dispose();
      continue;
    }
    // (b4 r2) casting meshes first: the shadow pass draws [0, castCount) only
    const order = geos.map((_, i) => i).sort((a, b) => Number(casts[b]) - Number(casts[a]));
    const ordered = order.map((i) => geos[i]!);
    let castCount = 0;
    let at = 0;
    // (b4 r2) each source mesh: bounding sphere x, y, z, r and its vertex range start, count (faceFade.ts)
    const pieces = new Float32Array(ordered.length * 6);
    ordered.forEach((g, k) => {
      const n = g.getAttribute('position').count;
      if (casts[order[k]!]) castCount += n;
      g.computeBoundingSphere();
      const bs = g.boundingSphere!;
      pieces.set([bs.center.x, bs.center.y, bs.center.z, bs.radius, at, n], k * 6);
      at += n;
    });
    const merged = mergeGeometries(ordered, false);
    for (const g of geos) g.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'static-batch';
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.matrixAutoUpdate = false;
    mesh.userData.pieces = pieces;
    const total = merged.getAttribute('position').count;
    if (cast && castCount < total) shadowPass(mesh, { count: castCount });
    const depth = mat.userData.depthMaterial as THREE.Material | undefined;
    if (depth) mesh.customDepthMaterial = depth;
    container.add(mesh);
    added += 1;
    for (const m of meshes) {
      m.parent?.remove(m);
      removed += 1;
    }
  }
  return { before, after: before - removed + added };
}
