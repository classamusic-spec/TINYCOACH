/**
 * world (b4 r3): materials up close and room in the triangle budget.
 * - Rocks: smooth shading over the body with crisp chisel cuts, colour painted per vertex (no patchwork), moss in the
 *   creases; the stone grain compiles only into stone materials; the pond's rim stones draw their finer detail only
 *   while the camera is near the pond (one draw either way, Home's triangles unchanged).
 * - Crystals: an inner gradient (`aGemT`), facet edges that skip the diagonals splitting a flat facet (`aGemB`), the
 *   crystal shader patch chained after a material's own edits, attributes kept through batching.
 * - Budget: the winter dressing's snow caps cast no shadow (only the snowman does); the meadow's flowers are lighter.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CREASE_ATTR, paintStone, rockGeometry, SMOOTH_N_ATTR } from '@/game/world/rocks';
import { crystalize, GEM_B, GEM_T, paintGem } from '@/game/world/crystals';
import { createKitMaterial, kitShade, shadowPass, stoneMaterial } from '@/game/world/kit';
import { buildWinterDressing } from '@/game/world/atmosphere';
import { buildFlowers, domePetal } from '@/game/world/foliage';
import { buildPathStones, buildPond } from '@/game/world/props';
import { batchStatic } from '@/game/world/batch';
import { crystalGeometry, gemGeometry } from '@/game/pet/geometry';
import { POND } from '@/game/world/layout';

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

/** A standard material's shader as three hands it to onBeforeCompile. */
function standardShader(): THREE.WebGLProgramParametersWithUniforms {
  return {
    uniforms: {},
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
  } as unknown as THREE.WebGLProgramParametersWithUniforms;
}

describe('world (b4 r3): rocks up close', () => {
  it('shades the body smoothly and keeps the chisel cuts crisp', () => {
    const flat = rockGeometry(31, { detail: 2, cuts: 5, depth: [0.62, 0.8], wobble: 0.08 });
    const smooth = rockGeometry(31, { detail: 2, cuts: 5, depth: [0.62, 0.8], wobble: 0.08, smooth: 38 });
    expect(tris(smooth)).toBe(tris(flat));
    // count the triangles whose three corner normals differ (smooth) vs all equal (faceted)
    const varied = (g: THREE.BufferGeometry) => {
      const n = g.getAttribute('normal');
      let k = 0;
      for (let i = 0; i < n.count; i += 3) {
        const a = new THREE.Vector3().fromBufferAttribute(n, i);
        const b = new THREE.Vector3().fromBufferAttribute(n, i + 1);
        const c = new THREE.Vector3().fromBufferAttribute(n, i + 2);
        if (a.dot(b) < 0.9999 || a.dot(c) < 0.9999) k += 1;
      }
      return k / (n.count / 3);
    };
    expect(varied(flat)).toBe(0);
    expect(varied(smooth)).toBeGreaterThan(0.4);
    // the cuts stay crisp: where a cut meets the body, one point carries two normals far apart (a crease kept)
    const byPoint = new Map<string, THREE.Vector3[]>();
    const p = smooth.getAttribute('position');
    const n = smooth.getAttribute('normal');
    for (let i = 0; i < p.count; i += 1) {
      const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
      const list = byPoint.get(k) ?? [];
      list.push(new THREE.Vector3().fromBufferAttribute(n, i));
      byPoint.set(k, list);
    }
    let creased = 0;
    for (const list of byPoint.values()) if (list.some((a) => list.some((b) => a.dot(b) < Math.cos((30 * Math.PI) / 180)))) creased += 1;
    expect(creased).toBeGreaterThan(4);
    expect(creased).toBeLessThan(byPoint.size * 0.6);
  });

  it('paints every vertex (no one-tone triangles), grows moss in a crevice and drops the helper attributes', () => {
    const g = paintStone(rockGeometry(31, { detail: 2, cuts: 5, depth: [0.62, 0.8], wobble: 0.08, smooth: 38, cracks: 1, crackDepth: 0.08 }), {
      moss: 0.55,
      shadeBelow: -0.2,
      band: 0.5,
      seed: 31,
      smooth: true,
      foot: -0.3,
    });
    expect(g.getAttribute(CREASE_ATTR)).toBeUndefined();
    expect(g.getAttribute(SMOOTH_N_ATTR)).toBeUndefined();
    const col = g.getAttribute('color');
    let mixed = 0;
    let greener = 0;
    for (let i = 0; i < col.count; i += 3) {
      const d = Math.abs(col.getX(i) - col.getX(i + 1)) + Math.abs(col.getY(i) - col.getY(i + 2));
      if (d > 0.004) mixed += 1;
    }
    for (let i = 0; i < col.count; i += 1) {
      expect(Number.isFinite(col.getX(i) + col.getY(i) + col.getZ(i))).toBe(true);
      if (col.getY(i) > col.getX(i) * 1.04) greener += 1;
    }
    expect(mixed / (col.count / 3)).toBeGreaterThan(0.5);
    // moss somewhere (green over red), but a stone, not a lawn
    expect(greener).toBeGreaterThan(col.count * 0.03);
    expect(greener).toBeLessThan(col.count * 0.6);
  });

  it('a crevice presses into the stone where it says, and only a little', () => {
    const plain = rockGeometry(9, { detail: 2, smooth: 38 });
    const cracked = rockGeometry(9, { detail: 2, smooth: 38, cracks: 1, crackDepth: 0.08 });
    const crease = cracked.getAttribute(CREASE_ATTR);
    const p0 = plain.getAttribute('position');
    const p1 = cracked.getAttribute('position');
    let deepest = 0;
    let moved = 0;
    for (let i = 0; i < p0.count; i += 1) {
      const r0 = Math.hypot(p0.getX(i), p0.getY(i), p0.getZ(i));
      const r1 = Math.hypot(p1.getX(i), p1.getY(i), p1.getZ(i));
      if (r0 - r1 > 1e-4) {
        moved += 1;
        expect(crease.getX(i)).toBeGreaterThan(0);
      }
      deepest = Math.max(deepest, (r0 - r1) / r0);
    }
    expect(moved).toBeGreaterThan(5);
    expect(deepest).toBeLessThanOrEqual(0.081);
  });

  it('compiles the stone grain only into stone materials, faded by its own on-screen size', () => {
    const plain = standardShader();
    kitShade(plain);
    expect(plain.fragmentShader).not.toContain('tcKitNoise3');
    const stone = standardShader();
    kitShade(stone, { stone: { below: 0.64 } });
    expect(stone.fragmentShader).toContain('tcKitNoise3');
    expect(stone.fragmentShader).toContain('fwidth(tcSq)');
    expect(stone.fragmentShader).toContain('step(vKitLocalY, 0.640)');
    expect(stone.vertexShader).toContain('vKitLocalY = position.y;');
    expect(stoneMaterial().customProgramCacheKey()).toContain('|stone');
    expect(createKitMaterial({ key: 'x' }).customProgramCacheKey()).not.toContain('stone');
  });

  it('the rim stones draw their finer detail only while the camera is near the pond, in one draw', () => {
    const pond = buildPond();
    const stones = pond.getObjectByName('pond-stones') as THREE.InstancedMesh;
    expect(stones.isInstancedMesh).toBe(true);
    const geo = stones.geometry;
    const all = geo.getAttribute('position').count;
    const cam = new THREE.PerspectiveCamera();
    const at = (x: number, y: number, z: number) => {
      cam.position.set(x, y, z);
      cam.updateMatrixWorld(true);
      stones.onBeforeRender(null as never, null as never, cam, geo, stones.material as THREE.Material, null as never);
      return { start: geo.drawRange.start, count: geo.drawRange.count };
    };
    const far = at(0, 8, 14);
    const near = at(POND.x + 0.6, 0.8, POND.z + 1.2);
    expect(far.start).toBe(0);
    expect(near.start).toBe(far.count);
    expect(near.start + near.count).toBe(all);
    // Home's detail is the old one: 16 stones × (80 faces + 80 ink) = 2,560 triangles; near is 180 faces + 180 ink
    expect((far.count / 3) * stones.count).toBe(2560);
    expect(near.count).toBe(far.count * 2.25);
    // the shadow map: nothing from Home's distance, the light level near the pond
    const shadow = (x: number, y: number, z: number) => {
      cam.position.set(x, y, z);
      cam.updateMatrixWorld(true);
      stones.onBeforeShadow(null as never, null as never, cam, cam, geo, null as never, null as never);
      const r = { start: geo.drawRange.start, count: geo.drawRange.count };
      stones.onAfterShadow(null as never, null as never, cam, cam, geo, null as never, null as never);
      return r;
    };
    expect(shadow(0, 8, 14).count).toBe(0);
    expect(shadow(POND.x + 0.6, 0.8, POND.z + 1.2)).toEqual({ start: 0, count: far.count });
  });

  it('the rim and stepping stones stay 22 named instanced rocks with the same bounds (moment measures lines of sight on them)', () => {
    const rim = buildPond().getObjectByName('pond-stones') as THREE.InstancedMesh;
    const steps = buildPathStones().getObjectByName('path-stones') as THREE.InstancedMesh;
    expect(rim.isInstancedMesh && steps.isInstancedMesh).toBe(true);
    expect(rim.count + steps.count).toBe(22);
    // the rim stone's bounds are the old stone's (no crevice) and hold everything either level draws
    const plain = rockGeometry(31, { detail: 1, cuts: 5, depth: [0.62, 0.8], wobble: 0.08 });
    plain.computeBoundingBox();
    expect(rim.geometry.boundingBox!.equals(plain.boundingBox!)).toBe(true);
    const drawn = new THREE.Box3().setFromBufferAttribute(rim.geometry.getAttribute('position') as THREE.BufferAttribute);
    expect(rim.geometry.boundingBox!.containsBox(drawn)).toBe(true);
    // the stepping stones' geometry is the same slab (smooth shading moves no vertex)
    const slab = rockGeometry(8, { detail: 2, cuts: 7, depth: [0.7, 0.92], flatTop: 0.62, wobble: 0.06 });
    slab.scale(1, 0.45, 1);
    slab.computeBoundingBox();
    steps.geometry.computeBoundingBox();
    expect(steps.geometry.boundingBox!.min.distanceTo(slab.boundingBox!.min)).toBeLessThan(1e-6);
    expect(steps.geometry.boundingBox!.max.distanceTo(slab.boundingBox!.max)).toBeLessThan(1e-6);
  });

  it('the stepping stones and rim stones wear the stone material (their draws were their own already)', () => {
    const pond = buildPond();
    const path = buildPathStones();
    const rim = pond.getObjectByName('pond-stones') as THREE.Mesh;
    const steps = path.getObjectByName('path-stones') as THREE.Mesh;
    expect(rim.material).toBe(stoneMaterial());
    expect(steps.material).toBe(stoneMaterial());
  });
});

describe('world (b4 r3): crystals', () => {
  it('a crystal knows its height share and its true facet edges', () => {
    const g = paintGem(crystalGeometry(1, 0.2));
    const t = g.getAttribute(GEM_T);
    const b = g.getAttribute(GEM_B);
    const pos = g.getAttribute('position');
    let lo = 1;
    let hi = 0;
    for (let i = 0; i < t.count; i += 1) {
      lo = Math.min(lo, t.getX(i));
      hi = Math.max(hi, t.getX(i));
      // the base is low, the tip is high
      if (pos.getY(i) < 0.001) expect(t.getX(i)).toBeLessThan(0.01);
      if (pos.getY(i) > 0.999) expect(t.getX(i)).toBeGreaterThan(0.99);
    }
    expect(lo).toBe(0);
    expect(hi).toBe(1);
    // six sides × (the 0.18→0.72 band and the 0.05→0.18 band) are flat quads: each split by a masked diagonal
    let masked = 0;
    for (let f = 0; f < b.count / 3; f += 1) {
      for (let k = 0; k < 3; k += 1) {
        // a masked coordinate is 1 at all three corners
        if (b.getComponent(f * 3, k) === 1 && b.getComponent(f * 3 + 1, k) === 1 && b.getComponent(f * 3 + 2, k) === 1) masked += 1;
      }
    }
    expect(masked).toBeGreaterThanOrEqual(12 * 2);
    // every triangle keeps at least one drawn edge
    for (let f = 0; f < b.count / 3; f += 1) {
      let open = 0;
      for (let k = 0; k < 3; k += 1) if (!(b.getComponent(f * 3, k) === 1 && b.getComponent(f * 3 + 1, k) === 1 && b.getComponent(f * 3 + 2, k) === 1)) open += 1;
      expect(open).toBeGreaterThan(0);
    }
  });

  it('the crystal look runs after a material’s own shader edits, with its own program key', () => {
    const mat = createKitMaterial({ key: 'realm-gem-test', extra: (s) => (s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n// own-edit')) });
    const before = mat.customProgramCacheKey();
    crystalize(mat, { rim: '#ffffff' });
    expect(mat.customProgramCacheKey()).toBe(`${before}|gem-v1`);
    expect(mat.userData.keepAttributes).toEqual(expect.arrayContaining(['aKitInk', GEM_T, GEM_B]));
    const shader = standardShader();
    mat.onBeforeCompile(shader, null as never);
    expect(shader.fragmentShader).toContain('// own-edit');
    expect(shader.fragmentShader).toContain('uGemRimK');
    expect(shader.fragmentShader).toContain('mix(uGemBase, uGemTip');
    expect(shader.vertexShader).toContain('vGemT = aGemT;');
    // the kit's own work is still there (the ramp, the paint)
    expect(shader.fragmentShader).toContain('tcKitRamp');
  });

  it('crystals still merge into one draw per material, gem attributes and all', () => {
    const mat = crystalize(new THREE.MeshStandardMaterial({ color: '#37d4e0', flatShading: true }));
    const root = new THREE.Group();
    for (let i = 0; i < 4; i += 1) {
      const m = new THREE.Mesh(paintGem(gemGeometry(0.7, 0.2)), mat);
      m.position.set(i, 0, 0);
      root.add(m);
    }
    const r = batchStatic(root);
    expect(r.after).toBe(1);
    const merged = root.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh;
    expect(merged.geometry.getAttribute(GEM_T).itemSize).toBe(1);
    expect(merged.geometry.getAttribute(GEM_B).itemSize).toBe(3);
  });
});

describe('world (b4 r3): room in the triangle budget', () => {
  it('a shadow slice can start inside a mesh, within the main pass’s own range, and is restored after', () => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(300 * 3), 3));
    g.setDrawRange(30, 240);
    const m = new THREE.Mesh(g);
    shadowPass(m, { start: 120, count: 60 });
    m.onBeforeShadow(null as never, null as never, new THREE.Camera(), new THREE.Camera(), g, null as never, null as never);
    expect([g.drawRange.start, g.drawRange.count]).toEqual([120, 60]);
    m.onAfterShadow(null as never, null as never, new THREE.Camera(), new THREE.Camera(), g, null as never, null as never);
    expect([g.drawRange.start, g.drawRange.count]).toEqual([30, 240]);
    // a slice past the main range is cut to it
    g.setDrawRange(0, 150);
    m.onBeforeShadow(null as never, null as never, new THREE.Camera(), new THREE.Camera(), g, null as never, null as never);
    expect([g.drawRange.start, g.drawRange.count]).toEqual([120, 30]);
  });

  it('winter: only the snowman draws into the shadow map, not the snow caps or the drifts', () => {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12));
    crown.position.set(-1.7, 1.6, -1.5);
    const d = buildWinterDressing({ crowns: [crown], pineTiers: [], roof: null, snowman: { x: 1.4, z: -1.4, yaw: 0 } });
    const geo = d.mesh.geometry;
    const all = geo.getAttribute('position').count;
    d.setScene({ pines: false, trees: true, roof: false });
    const main = { start: geo.drawRange.start, count: geo.drawRange.count };
    d.mesh.onBeforeShadow(null as never, null as never, new THREE.Camera(), new THREE.Camera(), geo, null as never, null as never);
    const shadow = { start: geo.drawRange.start, count: geo.drawRange.count };
    d.mesh.onAfterShadow(null as never, null as never, new THREE.Camera(), new THREE.Camera(), geo, null as never, null as never);
    expect(geo.drawRange.start).toBe(main.start);
    // the crown's caps come first: the shadow slice starts after them and is a part of the main range
    expect(shadow.start).toBeGreaterThan(main.start);
    expect(shadow.count).toBeGreaterThan(0);
    expect(shadow.count).toBeLessThan(all - shadow.start);
  });

  it('the meadow’s flowers: 76 triangles each (were 224), the same petal outline from above', () => {
    const field = buildFlowers(10);
    const [petals, centre, stem] = field.group.children as THREE.InstancedMesh[];
    expect(tris(petals!.geometry)).toBe(50);
    expect(tris(centre!.geometry)).toBe(18);
    expect(tris(stem!.geometry)).toBe(8);
    // the petal's rim is the 6-segment sphere's equator
    const old = new THREE.SphereGeometry(1, 6, 4);
    const ring: string[] = [];
    const op = old.getAttribute('position');
    for (let i = 0; i < op.count; i += 1) if (Math.abs(op.getY(i)) < 1e-6) ring.push(`${op.getX(i).toFixed(3)},${op.getZ(i).toFixed(3)}`);
    const p = domePetal().getAttribute('position');
    for (let i = 1; i <= 6; i += 1) expect(ring).toContain(`${p.getX(i).toFixed(3)},${p.getZ(i).toFixed(3)}`);
  });
});
