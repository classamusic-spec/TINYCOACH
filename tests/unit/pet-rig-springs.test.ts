// The companion's leaves, ears, flower and crystals swing on little springs (PetRig.update). A frame with no time in it
// (two updates inside one tick, or the clock restarting when rendering resumes) used to divide by zero there and leave
// every swinging part NaN for good: the crown and leaves vanished while the body stayed (b4 integrate, round 2).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { PetRig } from '@/game/pet/PetRig';

// jsdom has no 2D canvas: the rig's glow sprites only need a gradient-shaped stub (as in world-kit.test.ts)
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

function allFinite(root: THREE.Object3D): { ok: boolean; n: number } {
  let ok = true;
  let n = 0;
  root.traverse((o) => {
    n++;
    const r = o.rotation;
    if (!Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.z)) ok = false;
  });
  return { ok, n };
}

describe('pet rig: the swinging parts', () => {
  it.each([1, 2, 3, 4, 5])('form %i stays whole through frames with no time in them', (stage) => {
    const rig = new PetRig(stage);
    rig.update(1 / 60);
    rig.update(0);
    rig.update(0);
    rig.update(Number.NaN);
    for (let i = 0; i < 20; i++) rig.update(1 / 60);
    const { ok, n } = allFinite(rig.root);
    expect(n).toBeGreaterThan(10);
    expect(ok).toBe(true);
    rig.dispose();
  });

  it('a spring that is somehow not finite starts again from rest', () => {
    const rig = new PetRig(4);
    rig.update(1 / 60);
    const inner = rig as unknown as { appendages: { x: number; vz: number }[]; prev: { vHop: number } };
    expect(inner.appendages.length).toBeGreaterThan(0);
    inner.appendages[0].x = Number.NaN;
    inner.appendages[0].vz = Number.POSITIVE_INFINITY;
    inner.prev.vHop = Number.NaN;
    for (let i = 0; i < 5; i++) rig.update(1 / 60);
    expect(allFinite(rig.root).ok).toBe(true);
    rig.dispose();
  });
});
