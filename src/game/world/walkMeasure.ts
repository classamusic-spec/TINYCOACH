/**
 * Measures scenery for the companion's walk map (walkMap.ts), from the actual vertices: its reach at body height
 * (up to 0.75 above the ground) and its crown — the reach in each of CROWN_SLICES height bands (0.75–1.75) and
 * CROWN_SECTORS directions around it — so a lumpy canopy, an eave or a crystal cluster is as wide as it really is
 * on each side. `measurePieces` takes each direct child of a group (a giant bloom, a crystal cluster, a pine, the
 * greenhouse…); moving pieces (`userData.dynamic`), points, sprites, anything off the island and flat things
 * (puddles) are skipped. Runs once, before static batching merges the pieces away.
 */
import * as THREE from 'three';
import { groundHeight } from './island';
import { ISLAND_R } from './layout';
import { CROWN_BASE, CROWN_SECTORS, CROWN_SLICE, CROWN_SLICES, type Piece } from './walkMap';

const v = new THREE.Vector3();
const anchor = new THREE.Vector3();
const mw = new THREE.Matrix4();
const inst = new THREE.Matrix4();

/** One object as one piece (anchored at its world position), or null if it is flat or off the island. */
export function measurePiece(object: THREE.Object3D, tag = 'piece'): Piece | null {
  object.updateMatrixWorld(true);
  object.getWorldPosition(anchor);
  if (Math.hypot(anchor.x, anchor.z) > ISLAND_R) return null;
  const gy = groundHeight(anchor.x, anchor.z);
  let r = 0;
  let top = -Infinity;
  const crown = new Array<number>(CROWN_SLICES * CROWN_SECTORS).fill(0);
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !o.visible) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const im = (mesh as unknown as THREE.InstancedMesh).isInstancedMesh ? (mesh as unknown as THREE.InstancedMesh) : null;
    const copies = im ? im.count : 1;
    for (let c = 0; c < copies; c += 1) {
      if (im) {
        im.getMatrixAt(c, inst);
        mw.multiplyMatrices(mesh.matrixWorld, inst);
      } else {
        mw.copy(mesh.matrixWorld);
      }
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(mw);
        const h = v.y - gy;
        if (h > top) top = h;
        const dx = v.x - anchor.x;
        const dz = v.z - anchor.z;
        const d = Math.hypot(dx, dz);
        if (h < CROWN_BASE) {
          if (d > r) r = d;
          continue;
        }
        const slice = Math.floor((h - CROWN_BASE) / CROWN_SLICE);
        if (slice >= CROWN_SLICES) continue;
        const sector = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * CROWN_SECTORS) % CROWN_SECTORS;
        const k = slice * CROWN_SECTORS + sector;
        if (d > crown[k]!) crown[k] = d;
      }
    }
  });
  if (!(top > 0.08)) return null; // flat: puddles, decals
  const rTop = Math.max(...crown);
  // (b10: the cottage, round its wall but with a doorstep and a rain barrel reaching further, keeps its reach per direction)
  const foot = tag === 'cottage' ? measureFootprint(object, anchor.x, anchor.z) : null;
  return { x: anchor.x, z: anchor.z, r, rTop, top, tag, ...(rTop > 0 ? { crown } : {}), ...(foot ? { foot } : {}) };
}

/** Each direct child of a group as a piece. */
export function measurePieces(group: THREE.Object3D, tag = 'piece'): Piece[] {
  group.updateMatrixWorld(true);
  const out: Piece[] = [];
  for (const child of group.children) {
    if (child.userData.dynamic || (child as THREE.Points).isPoints || (child as THREE.Sprite).isSprite) continue;
    const p = measurePiece(child, tag);
    if (p) out.push(p);
  }
  return out;
}

/**
 * b10 (Mallow's house): an object's reach on the ground (up to CROWN_BASE high) in each of `sectors` directions round
 * (cx, cz) — sector k holds the directions atan2(dz, dx) from −π + k·2π/sectors — measured from its vertices, so a big
 * round cottage whose doorstep reaches further than its wall is as wide as it really is on each side.
 */
export function measureFootprint(object: THREE.Object3D, cx: number, cz: number, sectors = CROWN_SECTORS): number[] {
  object.updateMatrixWorld(true);
  const gy = groundHeight(cx, cz);
  const out = new Array<number>(sectors).fill(0);
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !o.visible || (o as THREE.Sprite).isSprite) return;
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (v.y - gy >= CROWN_BASE) continue;
      const dx = v.x - cx;
      const dz = v.z - cz;
      const k = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (Math.PI * 2)) * sectors) % sectors;
      const d = Math.hypot(dx, dz);
      if (d > out[k]!) out[k] = d;
    }
  });
  return out;
}
