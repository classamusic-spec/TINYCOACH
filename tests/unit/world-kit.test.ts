/**
 * World kit (world batch 4): one material language for the island — the toon ramp on the scene's own lights, painted
 * vertex colour with baked occlusion, painterly noise, and sticker ink shells that ride in their part's own draw call;
 * leaf-cluster canopies inside the old envelopes; rocks that are rocks (the floating rocks as one instanced draw, the
 * distant islets as one draw each); the old fence; Prism's closed outline. Budgets: shells add triangles, never draws.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildIsland, floatingRockGeometry, islet } from '@/game/world/island';
import { buildBush, buildMushrooms, buildTree, canopy } from '@/game/world/foliage';
import { buildBench, buildCottage, buildFence, buildLantern, buildMailbox, buildMailboxFlag, buildPathStones, buildPond } from '@/game/world/props';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { DecorLayer } from '@/game/world/decor';
import { batchStatic } from '@/game/world/batch';
import { createKitMaterial, INK_HIDERS, inkOf, inkShell, KIT, KIT_LIGHT_CHUNK, KIT_RAMP_OK, KIT_TOON_DEFAULT, kitInkMaterial, kitMaterial, kitShade, registerInkHiders, splitInk, weldIds } from '@/game/world/kit';
import { createOutline, PET_GLOBALS } from '@/game/pet/materials';
import { PetRig } from '@/game/pet/PetRig';

// jsdom has no 2D canvas: the lantern's glow sprite only needs a gradient-shaped stub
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

/** Every mesh under an object. */
const meshes = (o: THREE.Object3D) => {
  const out: THREE.Mesh[] = [];
  o.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) out.push(c as THREE.Mesh);
  });
  return out;
};

describe('world kit: building every piece', () => {
  it('builds the island, its props, trees, places, realms and decor without a missing geometry', () => {
    const groups: [string, THREE.Object3D][] = [
      ['island', buildIsland().group],
      ['pond', buildPond()],
      ['stones', buildPathStones()],
      ['fence', buildFence()],
      ['cottage', buildCottage().group],
      ['bench', buildBench(0, 0, 0)],
      ['lantern', buildLantern(0, 0).group],
      ['mailbox', buildMailbox(0, 0)],
      ['bush', buildBush(30)],
      ['shrooms', buildMushrooms(5)],
      ['glow shrooms', buildMushrooms(70, true)],
      ['islet', islet(100)],
      ...buildMeadowTrees().map((t, i) => [`tree ${i}`, t] as [string, THREE.Object3D]),
      ...Object.entries(buildPlaces().groups),
      ...buildRealms().map((r) => [r.id, r.group] as [string, THREE.Object3D]),
    ];
    for (const [name, g] of groups) {
      for (const m of meshes(g)) {
        expect(m.geometry, `${name}: ${m.name}`).toBeTruthy();
        expect(m.geometry.getAttribute('position'), `${name}: ${m.name}`).toBeTruthy();
      }
    }
    const decor = new DecorLayer(buildCottage().group, new THREE.MeshStandardMaterial(), null);
    decor.set(['bench-swing', 'lantern-star', 'bed-tulip', 'paint-sage', 'decor-birdbath', 'decor-blanket', 'decor-chime', 'decor-bunting'], 'env-meadow', false);
    for (const m of meshes(decor.group)) expect(m.geometry.getAttribute('position'), m.name).toBeTruthy();
    expect(buildMailboxFlag().getAttribute('position').count).toBeGreaterThan(0);
  });
});

describe('world kit: shading', () => {
  it('runs the direct light through the ramp in this three.js build', () => {
    expect(KIT_RAMP_OK).toBe(true);
    expect(KIT_LIGHT_CHUNK).toContain('tcKitRamp( dot( geometryNormal, directLight.direction ) )');
  });

  it('injects the ramp, the painterly noise and the ink into a standard shader, and leaves the lawn without ink', () => {
    const shader = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    kitShade(shader);
    expect(shader.fragmentShader).toContain('tcKitRamp');
    expect(shader.fragmentShader).toContain('tcKitNoise');
    expect(shader.fragmentShader).toContain('vKitInk > 0.5');
    expect(shader.vertexShader).toContain('attribute float aKitInk');
    expect(shader.uniforms.uKitToon).toBe(KIT.uKitToon);
    const lawn = {
      uniforms: {} as Record<string, THREE.IUniform>,
      vertexShader: THREE.ShaderLib.physical.vertexShader,
      fragmentShader: THREE.ShaderLib.physical.fragmentShader,
    } as unknown as THREE.WebGLProgramParametersWithUniforms;
    kitShade(lawn, { toon: KIT.uKitToonGround, ink: false, paint: false });
    expect(lawn.vertexShader).not.toContain('aKitInk');
    expect(lawn.fragmentShader).not.toContain('vKitInk');
    expect(lawn.uniforms.uKitToon).toBe(KIT.uKitToonGround);
  });

  it('shares one kit material for still props, and gives kit materials a shell-free shadow pass', () => {
    expect(kitMaterial()).toBe(kitMaterial());
    const m = createKitMaterial({ key: 'x' });
    expect(m).not.toBe(kitMaterial());
    expect(m.userData.depthMaterial).toBeInstanceOf(THREE.MeshDepthMaterial);
    expect(m.customProgramCacheKey()).not.toBe(kitMaterial().customProgramCacheKey());
  });

  it('inks a colour as a deeper, darker tone of the same hue', () => {
    const base = new THREE.Color('#5fae4e');
    const ink = inkOf(base);
    const b = { h: 0, s: 0, l: 0 };
    const k = { h: 0, s: 0, l: 0 };
    base.getHSL(b);
    ink.getHSL(k);
    expect(Math.abs(b.h - k.h)).toBeLessThan(0.02);
    expect(k.l).toBeLessThan(0.25);
    expect(k.l).toBeLessThan(b.l);
  });
});

describe('world kit: ink shells', () => {
  it('weld a part (no cracks at seams), flip its winding and carry the ink colour and width', () => {
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const shell = inkShell(box, '#123456', { width: 0.02 });
    const pos = shell.getAttribute('position');
    expect(pos.count).toBe(box.getAttribute('position').count);
    const ink = shell.getAttribute('aKitInk');
    for (let i = 0; i < ink.count; i += 1) expect(ink.getX(i)).toBeCloseTo(0.02);
    // smooth (welded) normals: a corner's normal points out along the diagonal, not along one face
    const nor = shell.getAttribute('normal');
    for (let i = 0; i < nor.count; i += 1) {
      expect(Math.abs(nor.getX(i))).toBeGreaterThan(0.4);
      expect(Math.abs(nor.getY(i))).toBeGreaterThan(0.4);
    }
    // flipped: the first triangle's face normal points inward
    const a = new THREE.Vector3().fromBufferAttribute(pos, 0);
    const b = new THREE.Vector3().fromBufferAttribute(pos, 1);
    const c = new THREE.Vector3().fromBufferAttribute(pos, 2);
    const n = new THREE.Vector3().crossVectors(b.clone().sub(a), c.clone().sub(a));
    const centre = a.clone().add(b).add(c).divideScalar(3);
    expect(n.dot(centre)).toBeLessThan(0);
  });

  it('fold into one non-casting draw per batched group: the trees are trunks, two crowns and one ink draw', () => {
    const g = new THREE.Group();
    g.add(...buildMeadowTrees());
    const before = meshes(g).length;
    const stats = batchStatic(g);
    expect(stats.before).toBe(before);
    // the trunks (casting), each crown (its own seasonal material) and every shell in one ink draw (no shadow)
    expect(meshes(g).length).toBe(4);
    const kit = meshes(g).find((m) => m.material === kitMaterial())!;
    expect(kit.castShadow).toBe(true);
    expect(kit.customDepthMaterial).toBeInstanceOf(THREE.MeshDepthMaterial);
    const ink = meshes(g).find((m) => m.material === kitInkMaterial())!;
    expect(ink.castShadow).toBe(false);
    const w = ink.geometry.getAttribute('aKitInk');
    let shells = 0;
    for (let i = 0; i < w.count; i += 1) if (w.getX(i) > 0 && w.getX(i) < 0.2) shells += 1;
    expect(shells).toBe(w.count);
  });
});

describe('world kit: canopies and rocks', () => {
  it('press canopies into leaf clusters that never leave the old envelope', () => {
    const geo = canopy(4, 0.95, '#9ad66c', '#4f9a45', 7);
    const pos = geo.getAttribute('position');
    let maxR = 0;
    const radii: number[] = [];
    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
      maxR = Math.max(maxR, r);
      radii.push(r);
    }
    // (the lumps reach ≤ 0.95·(0.35+0.4) + 0.95·0.8 from the centre, wobble included)
    expect(maxR).toBeLessThan(0.95 * 1.6);
    // clumps: the surface is not a smooth blob (radii vary within a lump)
    const sd = Math.sqrt(radii.reduce((s, r) => s + (r - radii.reduce((a, b) => a + b, 0) / radii.length) ** 2, 0) / radii.length);
    expect(sd).toBeGreaterThan(0.05);
  });

  it('builds the floating rocks as one instanced draw with a grassy cap and ink, bobbing on the GPU', () => {
    const island = buildIsland();
    const rocks = meshes(island.group).filter((m) => (m as THREE.InstancedMesh).isInstancedMesh);
    expect(rocks).toHaveLength(1);
    expect((rocks[0] as THREE.InstancedMesh).count).toBe(7);
    // nothing to move on the CPU
    expect(island.rocks).toHaveLength(0);
    const geo = floatingRockGeometry();
    const ink = geo.getAttribute('aKitInk');
    let shell = 0;
    for (let i = 0; i < ink.count; i += 1) if (ink.getX(i) > 0) shell += 1;
    expect(shell).toBeGreaterThan(0);
    expect(geo.getAttribute('position').count / 3).toBeLessThan(5000);
  });

  it('draws a distant islet in one draw (was six), with a rock body instead of a cone', () => {
    const g = islet(101, '#f2a6bf');
    expect(meshes(g)).toHaveLength(1);
    const pos = meshes(g)[0]!.geometry.getAttribute('position');
    let minY = Infinity;
    for (let i = 0; i < pos.count; i += 1) minY = Math.min(minY, pos.getY(i));
    expect(minY).toBeLessThan(-1.5);
  });
});

describe('world kit: trees', () => {
  it('names the crown (the seasons and the winter caps find it) and keeps the trunk out of it', () => {
    for (const kind of ['puff', 'blossom'] as const) {
      const tree = buildTree(kind, kind === 'puff' ? 4 : 9, 1);
      expect(tree.children.map((c) => c.name)).toEqual(['trunk', 'crown']);
      const crown = tree.children[1] as THREE.Mesh;
      expect(crown.material).not.toBe(kitMaterial());
      // the crown's ink shares the crown's own material, so it follows the season's colours (b4 r2: it rode in the
      // shared ink draw and stayed summer green on an autumn crown); it casts no shadow
      const shell = crown.children[0] as THREE.Mesh;
      expect(shell.userData.kitInk).toBe(true);
      expect(shell.material).toBe(crown.material);
      expect(shell.material).not.toBe(kitInkMaterial());
      expect(shell.castShadow).toBe(false);
    }
  });
});

describe('world kit: the companion’s ink under its feet (Prism’s outline gaps)', () => {
  it('lifts outline vertices that fall below the lawn onto it, along their own view ray (same place on screen)', () => {
    const m = createOutline('#4f5f9e', 0.04);
    expect(m.uniforms.uGroundY).toBe(PET_GLOBALS.uGroundY);
    const vs = m.vertexShader;
    expect(vs).toContain('uniform float uGroundY');
    expect(vs).toContain('uGroundY - wp.y');
    // only the depth moves: the screen position (x, y, w) is kept
    expect(vs).toContain('gl_Position.z = front.z / front.w * gl_Position.w');
  });

  it('the rig tells the outline where its lawn is, every frame', () => {
    const rig = new PetRig(5);
    rig.root.position.set(0.3, 0.071, -0.2);
    rig.update(1 / 60);
    expect(PET_GLOBALS.uGroundY.value).toBeCloseTo(0.071);
  });
});

describe('world kit: helpers', () => {
  it('welds by position with a numeric hash (seams share one vertex)', () => {
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    const { count, ids } = weldIds(box.getAttribute('position'));
    expect(count).toBe(8);
    expect(ids.length).toBe(box.getAttribute('position').count);
  });

  it('splits a kit geometry into its surface and its ink shell', () => {
    const box = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
    box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(box.getAttribute('position').count * 3).fill(1), 3));
    box.setAttribute('aKitInk', new THREE.BufferAttribute(new Float32Array(box.getAttribute('position').count), 1));
    const shell = inkShell(box, '#000000', { width: 0.01 });
    const { surface, ink } = splitInk(new THREE.BufferGeometry().copy(box).setAttribute('position', box.getAttribute('position')));
    expect(ink.getAttribute('position').count).toBe(0);
    expect(surface.getAttribute('position').count).toBe(box.getAttribute('position').count);
    const both = new THREE.BufferGeometry();
    for (const name of ['position', 'normal', 'color', 'aKitInk']) {
      const a = box.getAttribute(name);
      const b = shell.getAttribute(name);
      const arr = new Float32Array(a.array.length + b.array.length);
      arr.set(a.array as Float32Array);
      arr.set(b.array as Float32Array, a.array.length);
      both.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    const split = splitInk(both);
    expect(split.ink.getAttribute('position').count).toBe(shell.getAttribute('position').count);
    expect(split.surface.getAttribute('position').count).toBe(box.getAttribute('position').count);
  });

  it('starts every material at its default ramp and ink (QA `ink=` / `toon=` restore to these)', () => {
    expect(KIT.uKitToon.value).toBe(KIT_TOON_DEFAULT);
    expect(KIT.uKitInkW.value).toBe(1);
    expect(KIT.uKitToonGround.value).toBeLessThan(KIT.uKitToon.value);
  });
});

describe('world kit: a camera inside a canopy', () => {
  it('registers the crowns, bushes, gem crowns and pine tiers as spheres (crowns and bushes first)', () => {
    const g = new THREE.Group();
    g.add(...buildMeadowTrees(), buildBush(30), buildBush(31));
    const n = registerInkHiders(g);
    expect(n).toBe(4);
    const used = KIT.uKitHide.value.filter((v) => v.w > 0);
    expect(used).toHaveLength(4);
    // every sphere sits up in the canopy, with a real radius
    for (const v of used) expect(v.w).toBeGreaterThan(0.2);
    // the shader drops a canopy's shell while the camera is inside that canopy's sphere
    const shader = { uniforms: {} as Record<string, THREE.IUniform>, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    kitShade(shader);
    expect(shader.vertexShader).toContain(`uniform vec4 uKitHide[${INK_HIDERS}]`);
    expect(shader.vertexShader).toContain('distance(cameraPosition, tcH.xyz) < tcH.w');
    expect(shader.uniforms.uKitHide).toBe(KIT.uKitHide);
    // the whole woodland and realms register too, capped
    const all = new THREE.Group();
    for (const grp of Object.values(buildPlaces().groups)) all.add(grp);
    for (const r of buildRealms()) all.add(r.group);
    expect(registerInkHiders(all)).toBeLessThanOrEqual(INK_HIDERS);
  });
});
