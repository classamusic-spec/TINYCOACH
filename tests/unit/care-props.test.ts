/**
 * Care batch: the 3D care props (world/careProps.ts) — the striped toy ball and every snack build into one finite,
 * vertex-coloured geometry with its ink baked in (the body first, then the hull).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildToyBall, buildSnackGeometry } from '@/game/world/careProps';
import { SNACKS } from '@/game/rules/snacks';

function finite(g: THREE.BufferGeometry): boolean {
  for (const name of ['position', 'normal', 'color']) {
    const a = g.getAttribute(name);
    if (!a) return false;
    for (let i = 0; i < a.array.length; i += 1) if (!Number.isFinite(a.array[i] as number)) return false;
  }
  return true;
}

describe('care props', () => {
  it('builds the toy ball as one finite geometry with its ink after the body', () => {
    const { geometry, bodyCount } = buildToyBall();
    expect(finite(geometry)).toBe(true);
    const n = geometry.getAttribute('position').count;
    expect(bodyCount).toBeGreaterThan(0);
    expect(n).toBeGreaterThan(bodyCount);
    expect(geometry.groups.length).toBe(0);
    geometry.computeBoundingSphere();
    expect(geometry.boundingSphere!.radius).toBeGreaterThan(0.12);
    expect(geometry.boundingSphere!.radius).toBeLessThan(0.2);
  });

  it('builds every snack as one finite geometry about 0.16 across', () => {
    for (const s of SNACKS) {
      const { geometry, bodyCount } = buildSnackGeometry(s.look);
      expect(finite(geometry), s.id).toBe(true);
      expect(bodyCount, s.id).toBeGreaterThan(0);
      geometry.computeBoundingSphere();
      const r = geometry.boundingSphere!.radius;
      expect(Number.isFinite(r), s.id).toBe(true);
      expect(r, s.id).toBeGreaterThan(0.05);
      expect(r, s.id).toBeLessThan(0.14);
      geometry.dispose();
    }
  });
});
