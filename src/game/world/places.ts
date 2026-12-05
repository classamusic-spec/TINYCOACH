/**
 * The meadow's trees and the bought places' own dressing on the shared island (the evolution realms live in
 * realms.ts): Magical woodland (pines and glowing toadstools), Moonlit meadow (glowing toadstools) and the Rainy
 * greenhouse (a glass greenhouse where the cottage stands, and puddles). Built once by the WorldDirector, which
 * shows the active place's group; the companion's walk map measures the same objects (walkMeasure.ts), so tests
 * can build them too.
 */
import * as THREE from 'three';
import { buildMushrooms, buildTree } from './foliage';
import { groundHeight } from './island';
import { TREE_A, TREE_B } from './layout';
import { buildGreenhouse, buildPuddles } from './props';

/** The meadow's two trees (a big puff tree and a pink blossom tree); the evolution realms swap them out. */
export function buildMeadowTrees(): THREE.Object3D[] {
  const treeA = buildTree('puff', 4, 1.15);
  treeA.position.set(TREE_A.x, groundHeight(TREE_A.x, TREE_A.z), TREE_A.z);
  const treeB = buildTree('blossom', 9, 0.95);
  treeB.position.set(TREE_B.x, groundHeight(TREE_B.x, TREE_B.z), TREE_B.z);
  return [treeA, treeB];
}

export interface PlaceDressing {
  groups: Record<'env-woodland' | 'env-moonlight' | 'env-greenhouse', THREE.Group>;
  /** Glowing toadstool materials (their glow follows the night). */
  glow: THREE.MeshStandardMaterial[];
}

/** Woodland pines: x, z, scale. */
export const WOODLAND_PINES: readonly (readonly [number, number, number])[] = [
  [-2.4, -0.9, 1.1],
  // (b10: the right-hand pine at (2.6, 0.2) stood under the bigger cottage's eaves and on the right lawn's plant; the
  // cottage frames the woodland's right side now)
  [-0.2, -2.95, 1.2],
  [-2.9, 1.5, 0.8],
];
/** Woodland's big glowing toadstools: x, z, seed. */
export const WOODLAND_SHROOMS: readonly (readonly [number, number, number])[] = [
  // (b10: from (1.6, 0.7), a little forward: with the bigger cottage nearer, it closed the lawn's way to the right side)
  [1.6, 1.0, 1.6],
  [-0.9, 2.2, -0.9],
  // (b10: the third, on the right lawn at (1.75, 0.15), stood where the bigger cottage's week bed and door are now)
];
/** Moonlit meadow's glowing toadstools: x, z. */
export const MOON_SHROOMS: readonly (readonly [number, number])[] = [
  // (b10: from (0.9, 0.9), a little forward: with the bigger cottage nearer, it closed the lawn's way to the right side)
  [1.0, 1.2],
  [-1.0, 0.5],
  [1.9, 1.9],
  [-2.2, -0.4],
];

export function buildPlaces(): PlaceDressing {
  const glow: THREE.MeshStandardMaterial[] = [];
  const collectGlow = (o: THREE.Object3D) =>
    o.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh && (mesh.material as THREE.MeshStandardMaterial).emissiveIntensity > 0) glow.push(mesh.material as THREE.MeshStandardMaterial);
    });
  const woodland = new THREE.Group();
  for (const [x, z, s] of WOODLAND_PINES) {
    const p = buildTree('pine', 40 + x, s);
    p.position.set(x, groundHeight(x, z), z);
    woodland.add(p);
  }
  for (const [x, z, seed] of WOODLAND_SHROOMS) {
    const m = buildMushrooms(70 + seed * 10, true);
    m.position.set(x, groundHeight(x, z), z);
    m.scale.setScalar(1.6);
    collectGlow(m);
    woodland.add(m);
  }
  const moon = new THREE.Group();
  for (const [x, z] of MOON_SHROOMS) {
    const m = buildMushrooms(90 + x * 7, true);
    m.position.set(x, groundHeight(x, z), z);
    moon.add(m);
    collectGlow(m);
  }
  const greenhouse = new THREE.Group();
  greenhouse.add(buildGreenhouse(), buildPuddles());
  return { groups: { 'env-woodland': woodland, 'env-moonlight': moon, 'env-greenhouse': greenhouse }, glow };
}
