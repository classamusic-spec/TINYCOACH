// world (b4 r3): Mallow's body ink hulls are drawn from a lighter body (pet/geometry.ts HULL_DETAIL) — a quarter of the
// triangles on every view, with the same line. The line a hull draws is its surface pushed out along its own smooth
// normals by the ink width (OutlineMaterial), so the test compares that surface, for every form and each of its inks,
// against the old hull (the full body welded): every point of the old line lies within 0.002 of the new one (under a
// pixel in the Design studio's big view; the gold line, twice as wide, 0.003 at the arch between the feet) — and the reverse.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';
import { chibiProfile, hullGeometry, simplifyProfile, HULL_DETAIL } from '@/game/pet/geometry';

const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
  })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.getAttribute('position').count) / 3;

/** The surface an ink draws: each vertex pushed out along its normal by the width. */
function pushed(g: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const out = g.clone();
  const p = out.getAttribute('position') as THREE.BufferAttribute;
  const n = out.getAttribute('normal');
  for (let i = 0; i < p.count; i += 1) p.setXYZ(i, p.getX(i) + n.getX(i) * width, p.getY(i) + n.getY(i) * width, p.getZ(i) + n.getZ(i) * width);
  return out;
}

/**
 * The largest distance from `from`'s vertices (every `step`th) to the surface `to`, searched within `reach` (a point
 * farther than that counts as `reach`: the test fails either way). Triangles are bucketed in a uniform grid once, so
 * each point checks only a few of them.
 */
function farthest(from: THREE.BufferGeometry, to: THREE.BufferGeometry, step: number, reach = 0.01): number {
  const p = from.getAttribute('position');
  const q = to.getAttribute('position');
  const idx = to.index!;
  const cell = 0.03;
  const grid = new Map<string, THREE.Triangle[]>();
  for (let t = 0; t < idx.count; t += 3) {
    const tri = new THREE.Triangle(
      new THREE.Vector3().fromBufferAttribute(q, idx.getX(t)),
      new THREE.Vector3().fromBufferAttribute(q, idx.getX(t + 1)),
      new THREE.Vector3().fromBufferAttribute(q, idx.getX(t + 2)),
    );
    const box = new THREE.Box3().setFromPoints([tri.a, tri.b, tri.c]);
    for (let x = Math.floor(box.min.x / cell); x <= Math.floor(box.max.x / cell); x += 1)
      for (let y = Math.floor(box.min.y / cell); y <= Math.floor(box.max.y / cell); y += 1)
        for (let z = Math.floor(box.min.z / cell); z <= Math.floor(box.max.z / cell); z += 1) {
          const k = `${x},${y},${z}`;
          const list = grid.get(k) ?? [];
          list.push(tri);
          grid.set(k, list);
        }
  }
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  let worst = 0;
  for (let i = 0; i < p.count; i += step) {
    v.fromBufferAttribute(p, i);
    let best = reach;
    const lo = [v.x - reach, v.y - reach, v.z - reach];
    const hi = [v.x + reach, v.y + reach, v.z + reach];
    for (let x = Math.floor(lo[0]! / cell); x <= Math.floor(hi[0]! / cell); x += 1)
      for (let y = Math.floor(lo[1]! / cell); y <= Math.floor(hi[1]! / cell); y += 1)
        for (let z = Math.floor(lo[2]! / cell); z <= Math.floor(hi[2]! / cell); z += 1) {
          for (const tri of grid.get(`${x},${y},${z}`) ?? []) {
            tri.closestPointToPoint(v, c);
            best = Math.min(best, c.distanceTo(v));
          }
        }
    worst = Math.max(worst, best);
  }
  return worst;
}

describe('world (b4 r3): the ink hulls come from a lighter body', () => {
  it('keeps a crease and both ends, thins the straight runs', () => {
    const line: [number, number][] = [[0, 0], [0.5, 0], [1, 0], [1, 0.5], [1, 1]];
    expect(simplifyProfile(line, 1e-4)).toEqual([[0, 0], [1, 0], [1, 1]]);
    const profile = chibiProfile({ rx: 0.54, ryTop: 0.824, ryBot: 0.7, neckY: 0.85, neckR: 0.68, hipR: 0.62, hipY: 0.45, baseY: 0 });
    const thin = simplifyProfile(profile, HULL_DETAIL.tolerance);
    expect(thin.length).toBeLessThan(profile.length * 0.7);
    expect(thin[0]).toEqual(profile[0]);
    expect(thin[thin.length - 1]).toEqual(profile[profile.length - 1]);
  });

  it.each([0, 1, 2, 3, 4, 5])('form %i: about a third of the triangles, the same line', (stage) => {
    const rig = new PetRig(stage);
    const body = rig.root.getObjectByName('body') as THREE.Mesh;
    expect(body).toBeTruthy();
    const inks = body.children.filter((c): c is THREE.Mesh => (c as THREE.Mesh).isMesh && c.name === 'body-ink');
    expect(inks.length).toBeGreaterThan(0);
    const light = inks[0]!.geometry;
    // every ink of the body shares one light hull
    for (const m of inks) expect(m.geometry).toBe(light);
    const old = hullGeometry(body.geometry);
    expect(tris(light)).toBeLessThan(tris(old) * 0.4);
    for (const m of inks) {
      const width = (m.material as THREE.ShaderMaterial).uniforms.uThickness!.value as number;
      const a = pushed(old, width);
      const b = pushed(light, width);
      // the old line within about 0.002 of the new one, and the new within that of the old: at most 0.0023 for the usual
      // lines and 0.003 for the gold one (0.084), both at the walls of the arch between the feet; 0.0018 elsewhere
      const limit = 0.0018 + width * 0.018;
      expect(farthest(a, b, 1)).toBeLessThan(limit);
      expect(farthest(b, a, 1)).toBeLessThan(limit);
      a.dispose();
      b.dispose();
    }
    old.dispose();
  });

  it('drops the triangles welding collapses (no area, nothing drawn)', () => {
    const g = hullGeometry(new THREE.SphereGeometry(1, 12, 8));
    const idx = g.index!;
    for (let t = 0; t < idx.count; t += 3) {
      const [a, b, c] = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
      expect(a !== b && b !== c && a !== c).toBe(true);
    }
    // a 12 × 8 sphere: 12 × 6 × 2 quads' triangles + the two pole fans
    expect(tris(g)).toBe(12 * 6 * 2 + 24);
  });
});
