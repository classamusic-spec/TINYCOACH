/**
 * World art polish: rules the island's look depends on (art audits 2026-11-29 and 2026-11-30) — the lawn's
 * lighting, winter's resting meadow, dawn vs dusk, the realms' figure-ground and their own nights, the visitors'
 * spots, the snow caps that must keep fitting the reshaped roof and pines, round canopies, rooted trunks, the kit
 * lantern and mailbox (inside the walk map's footprints) and soft snow drifts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createPalette, paletteAt, SEASON_UNIFORMS, SKY_SHAPE } from '@/game/world/palette';
import { buildGrass, buildTree, flowerRests, WINTER_KEEP, WINTER_REST } from '@/game/world/foliage';
import { buildBench, buildCottage, buildLantern, buildMailbox } from '@/game/world/props';
import { buildWinterDressing, DRIFTS, snowDrift } from '@/game/world/atmosphere';
import { batchStatic } from '@/game/world/batch';
import { buildRealms, CROWN_CLEAR_X, CRYSTAL_GLOW, CRYSTAL_VALUE, GIANT_BLOOMS, LOW_HEAD_Y, scaleValue, SIDE_X } from '@/game/world/realms';
import { VISITOR_SPOTS } from '@/game/world/visitors';
import { groundHeight } from '@/game/world/island';
import { PATH, pathDistance, pathX } from '@/game/world/layout';

/** Every vertex of `mesh` in the top `cover` of its cone must sit inside the snow cap atmosphere.ts builds. */
function underSnowCap(mesh: THREE.Mesh, cover: number): boolean {
  const { radius: R, height: H } = (mesh.geometry as THREE.ConeGeometry).parameters;
  const h = H * cover + 0.018;
  const r = R * cover * 1.06 + 0.012;
  const top = H / 2 + 0.016;
  const pos = mesh.geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    if (y < top - h + 0.03) continue; // the cap's drips cover its lower edge
    const capR = (r * (top - y)) / h;
    if (Math.hypot(pos.getX(i), pos.getZ(i)) > capR + 1e-3) return false;
  }
  return true;
}

describe('world art', () => {
  it('lights grass blades from above on both sides (three flips back-face normals on DoubleSide)', () => {
    const grass = buildGrass(8);
    const shader = {
      uniforms: {},
      vertexShader: THREE.ShaderLib.standard.vertexShader,
      fragmentShader: THREE.ShaderLib.standard.fragmentShader,
    };
    expect(THREE.ShaderChunk.normal_fragment_begin).toContain('normal *= faceDirection;');
    (grass.material as THREE.Material).onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(shader.fragmentShader).not.toContain('#include <normal_fragment_begin>');
    expect(shader.fragmentShader).not.toContain('normal *= faceDirection;');
  });

  it('keeps dawn and dusk apart: a pale peach dawn over lavender mist, an ember dusk', () => {
    const dawn = paletteAt(6.5, 'env-meadow', createPalette());
    const dusk = paletteAt(18.5, 'env-meadow', createPalette());
    expect(dawn.skyHorizon.getHexString()).toBe('ffd6c0');
    expect(dusk.skyHorizon.getHexString()).toBe('ff8a5c');
    const warmth = (c: THREE.Color) => c.r - c.b;
    expect(warmth(dusk.skyHorizon)).toBeGreaterThan(warmth(dawn.skyHorizon) + 0.2);
    // dawn's haze leans lavender (blue over green), dusk's leans orange
    expect(dawn.fog.b).toBeGreaterThan(dawn.fog.g);
    expect(warmth(dusk.fog)).toBeGreaterThan(0.3);
  });

  it('drives the season uniforms from the palette (realms frost lightly)', () => {
    // (b4 light) frost is winter's weight × the hour's frost: light by day, so the lawn stays green under frosted
    // tips (a full frost by day washed winter to near white: median saturation 0.21), fuller at night
    paletteAt(12, 'env-meadow', createPalette(), 1);
    expect(SEASON_UNIFORMS.uWinter.value).toBe(1);
    const dayFrost = SEASON_UNIFORMS.uFrost.value;
    expect(dayFrost).toBeGreaterThan(0.08);
    expect(dayFrost).toBeLessThan(0.3);
    paletteAt(23, 'env-meadow', createPalette(), 1);
    expect(SEASON_UNIFORMS.uFrost.value).toBeGreaterThan(0.4);
    paletteAt(12, 'env-blossom', createPalette(), 1);
    expect(SEASON_UNIFORMS.uWinter.value).toBe(1);
    expect(SEASON_UNIFORMS.uFrost.value).toBeCloseTo(dayFrost * 0.45);
    paletteAt(12, 'env-meadow', createPalette());
    expect(SEASON_UNIFORMS.uWinter.value).toBe(0);
    expect(SEASON_UNIFORMS.uFrost.value).toBe(0);
  });

  it('rests about 70% of the meadow in winter, but never your newest blooms', () => {
    for (const shown of [36, 80, 220]) {
      let resting = 0;
      for (let i = 0; i < shown - WINTER_KEEP; i += 1) if (flowerRests(i, shown, 1) >= 1) resting += 1;
      expect(resting / (shown - WINTER_KEEP)).toBeGreaterThan(WINTER_REST - 0.07);
      expect(resting / (shown - WINTER_KEEP)).toBeLessThan(WINTER_REST + 0.05);
      for (let i = shown - WINTER_KEEP; i < shown; i += 1) expect(flowerRests(i, shown, 1)).toBe(0);
      for (let i = 0; i < shown; i += 1) expect(flowerRests(i, shown, 0)).toBe(0);
    }
  });

  it('keeps the Honey bloom garden’s giant blooms from standing behind the Blossom’s crown', () => {
    expect(GIANT_BLOOMS.length).toBeGreaterThanOrEqual(8);
    for (const [x, z, h] of GIANT_BLOOMS) {
      const sideways = Math.abs(x) >= SIDE_X;
      const low = groundHeight(x, z) + h <= LOW_HEAD_Y;
      expect(sideways || low).toBe(true);
      expect(Math.abs(x)).toBeGreaterThanOrEqual(CROWN_CLEAR_X);
      expect(Math.hypot(x, z)).toBeLessThan(3.35);
    }
  });

  it('sets the Starlight grove’s crystals back: −15% value, 60% of the glow', () => {
    const c = scaleValue('#d152d3', CRYSTAL_VALUE).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    expect(c.r * 255).toBeCloseTo(209 * 0.85, 0);
    expect(c.g * 255).toBeCloseTo(82 * 0.85, 0);
    expect(c.b * 255).toBeCloseTo(211 * 0.85, 0);
    expect(CRYSTAL_GLOW).toBeCloseTo(0.6);
  });

  it('keeps the visitors off the path and out of the companion’s clearing', () => {
    for (const [id, s] of Object.entries(VISITOR_SPOTS)) {
      expect(pathDistance(s.x, s.z), id).toBeGreaterThan(PATH.halfWidth + 0.25);
      expect(Math.hypot(s.x, s.z), id).toBeGreaterThan(0.9);
    }
    expect(pathX(PATH.start)).toBeCloseTo(PATH.amp * Math.sin(PATH.start * PATH.freq + PATH.phase));
  });

  it('keeps the shingled roof a cone the winter snow cap still fits', () => {
    const cottage = buildCottage();
    let roof: THREE.Mesh | null = null;
    let cones = 0;
    cottage.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === 'ConeGeometry') {
        roof = m;
        cones += 1;
      }
    });
    expect(cones).toBe(1); // the winter dressing takes the cottage's (last) cone as its roof
    const params = (roof!.geometry as THREE.ConeGeometry).parameters;
    expect(params.radius).toBeCloseTo(0.8);
    expect(params.height).toBeCloseTo(0.75);
    expect(underSnowCap(roof!, 0.6)).toBe(true);
  });

  it('keeps pine tiers findable as cones and lays winter snow on their visible skirts', () => {
    const pine = buildTree('pine', 40, 1);
    const tiers: THREE.Mesh[] = [];
    pine.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && m.geometry.type === 'ConeGeometry') tiers.push(m);
    });
    expect(tiers).toHaveLength(3);
    const snowman = { x: 1.4, z: -1.4, yaw: 0 };
    const count = (d: ReturnType<typeof buildWinterDressing>) => d.mesh.geometry.getAttribute('position').count;
    const bare = count(buildWinterDressing({ crowns: [], pineTiers: [], roof: null, snowman }));
    const snowy = count(buildWinterDressing({ crowns: [], pineTiers: tiers, roof: null, snowman }));
    expect(snowy - bare).toBeGreaterThan(300);
  });
});

// ------------------------------------------------------------------ art audit 2026-11-30

/** WCAG relative luminance of a palette colour (THREE.Color is linear). */
const lum = (c: THREE.Color) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
/** HSV saturation as an artist reads it (sRGB). */
const sat = (c: THREE.Color) => {
  const s = c.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const mx = Math.max(s.r, s.g, s.b);
  return mx ? (mx - Math.min(s.r, s.g, s.b)) / mx : 0;
};
const contrast = (a: THREE.Color, b: THREE.Color) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);

/** Like walkMeasure.ts: reach at body height (ground to 0.75) and the highest point, from every vertex. */
function footprint(o: THREE.Object3D, ax: number, az: number) {
  o.updateMatrixWorld(true);
  const gy = groundHeight(ax, az);
  const v = new THREE.Vector3();
  let reach = 0;
  let top = 0;
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i += 1) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      top = Math.max(top, v.y - gy);
      if (v.y - gy < 0.75) reach = Math.max(reach, Math.hypot(v.x - ax, v.z - az));
    }
  });
  return { reach, top };
}

describe('world art (2026-11-30)', () => {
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

  it('gives the Honey bloom garden a saturated honey sky the Blossom stands out against', () => {
    const noon = paletteAt(12, 'env-blossom', createPalette());
    expect(sat(noon.skyHorizon)).toBeGreaterThanOrEqual(0.3);
    expect(sat(noon.skyBelow)).toBeGreaterThanOrEqual(0.3);
    // Home looks down ~16°: behind the companion is the below-horizon haze, a deeper amber than its ears
    const ear = new THREE.Color('#fbc624');
    expect(contrast(ear, noon.skyBelow)).toBeGreaterThanOrEqual(1.6);
    expect(lum(noon.skyBelow)).toBeLessThan(lum(ear));
    // still warm honey, not a blue day
    expect(noon.skyHorizon.r).toBeGreaterThan(noon.skyHorizon.b + 0.3);
    expect(noon.skyBelow.r).toBeGreaterThan(noon.skyBelow.b + 0.2);
    // winter frosts the garden, but the realm keeps its own sky
    // (b4 r3: a pale honey-cream horizon in winter now — warm, not white — over the same honey haze)
    const snowy = paletteAt(12, 'env-blossom', createPalette(), 1);
    expect(sat(snowy.skyHorizon)).toBeGreaterThanOrEqual(0.12);
    expect(snowy.skyHorizon.r).toBeGreaterThan(snowy.skyHorizon.b + 0.15);
    expect(contrast(ear, snowy.skyBelow)).toBeGreaterThanOrEqual(1.6);
    // the haze takes over sooner there; every other place keeps the old sky shape
    expect(SKY_SHAPE.uBelowReach.value).toBeGreaterThan(5);
    paletteAt(12, 'env-meadow', createPalette());
    expect(SKY_SHAPE.uBelowReach.value).toBeCloseTo(2.2);
    expect(SKY_SHAPE.uBelowCurve.value).toBeCloseTo(0.7);
  });

  it('keeps night dark and coloured in every place and season (no day cream, pastel, rain or snow grey in navy)', () => {
    // (b11: Cherry hillside's plum night too; Lantern cove is always a warm dusk, never night)
    for (const env of ['env-meadow', 'env-moonlight', 'env-woodland', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry']) {
      for (const winter of [0, 1]) {
        const p = paletteAt(22.5, env, createPalette(), winter);
        const where = `${env} winter ${winter}`;
        expect(lum(p.skyHorizon), where).toBeLessThan(0.16);
        expect(lum(p.fog), where).toBeLessThan(0.1);
        expect(sat(p.skyHorizon), where).toBeGreaterThan(0.3);
        expect(sat(p.skyBelow), where).toBeGreaterThan(0.3);
      }
    }
    // and the Honey bloom garden's dawn and dusk stay coloured too
    for (const h of [6.5, 18.5]) {
      const p = paletteAt(h, 'env-blossom', createPalette());
      expect(sat(p.skyHorizon), String(h)).toBeGreaterThan(0.3);
      expect(sat(p.skyBelow), String(h)).toBeGreaterThan(0.2);
    }
  });

  it('keeps every place’s daytime sky its own (b4 r2: clearer, less milky blues; Prism’s blush)', () => {
    // (b4 r2) the reviewer read the old noon horizons (#c2e4fd meadow, #c4e9f1 woodland) as a flat white haze on
    // phones; the day keys now keep the horizon in the zenith's blue family. Pinned so a change is deliberate.
    const noon = (env: string) => '#' + paletteAt(12, env, createPalette()).skyHorizon.getHexString();
    expect(noon('env-meadow')).toBe('#aed9fa');
    expect(noon('env-prism')).toBe('#e7dbf0');
    expect(noon('env-greenhouse')).toBe('#b5cee2');
    expect(noon('env-woodland')).toBe('#b7e1ef');
  });

  it('rounds the tree crowns: fine lumps with short edges, buried triangles dropped, about the old cost', () => {
    for (const [kind, seed, oldTris] of [['puff', 4, 2240], ['blossom', 9, 2560]] as const) {
      const tree = buildTree(kind, seed, 1);
      // (world kit, batch 4: trunks are vertex-coloured kit too, so the crown is found by name, as the director does)
      const crown = tree.children.find((c) => c.name === 'crown') as THREE.Mesh;
      const g = crown.geometry;
      const pos = g.getAttribute('position');
      const idx = g.index!;
      const a = new THREE.Vector3();
      const b = new THREE.Vector3();
      let longest = 0;
      for (let t = 0; t < idx.count; t += 3) {
        for (let e = 0; e < 3; e += 1) {
          a.fromBufferAttribute(pos, idx.getX(t + e));
          b.fromBufferAttribute(pos, idx.getX(t + ((e + 1) % 3)));
          longest = Math.max(longest, a.distanceTo(b));
        }
      }
      // detail 3 lumps had edges up to ~0.22 long (polygon silhouettes at 1× desktop)
      expect(longest, kind).toBeLessThan(0.16);
      // (world kit, batch 4: leaf clusters press creases into each lump, so the biggest lumps go one detail finer to
      // keep edges short: up to 1.4× the smooth crown's cost, was 1.25×)
      expect(idx.count / 3, kind).toBeLessThan(oldTris * 1.4);
    }
  });

  it('roots and tapers the trunks without widening any tree at body height', () => {
    const trees: [THREE.Object3D, number, number, number][] = [];
    const a = buildTree('puff', 4, 1.15);
    a.position.set(-1.75, groundHeight(-1.75, -1.55), -1.55);
    trees.push([a, -1.75, -1.55, 0.2159]);
    const b = buildTree('blossom', 9, 0.95);
    b.position.set(1.05, groundHeight(1.05, -2.45), -2.45);
    trees.push([b, 1.05, -2.45, 0.2109]);
    const prism = buildRealms().find((r) => r.id === 'env-prism')!.group.children[0]!;
    trees.push([prism, prism.position.x, prism.position.z, 0.1495]);
    for (const [tree, x, z, oldReach] of trees) {
      expect(footprint(tree, x, z).reach).toBeLessThanOrEqual(oldReach + 1e-3);
      const trunk = tree.children[0] as THREE.Mesh;
      // never mistaken for a pine tier (cones) or a crown by the winter dressing (world kit, batch 4: crowns are found
      // by name now that trunks are vertex-coloured kit too)
      expect(trunk.geometry.type).not.toBe('ConeGeometry');
      expect(trunk.name).not.toBe('crown');
      // the foot flares well past the shaft
      const pos = trunk.geometry.getAttribute('position');
      let foot = 0;
      let shaft = Infinity;
      const v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i);
        if (v.y < 0.01) foot = Math.max(foot, Math.hypot(v.x, v.z));
        if (Math.abs(v.y - 0.36) < 0.03) shaft = Math.min(shaft, Math.hypot(v.x, v.z));
      }
      expect(foot / shaft).toBeGreaterThan(1.25);
    }
  });

  it('keeps the lantern and the mailbox inside the walk map’s footprints, as one kit draw', () => {
    const lantern = buildLantern(0.78, 2.35);
    lantern.group.rotation.y = Math.PI;
    const l = footprint(lantern.group, 0.78, 2.35);
    expect(l.reach).toBeLessThanOrEqual(0.27);
    expect(l.top).toBeLessThanOrEqual(0.815);
    const mailbox = buildMailbox(1.25, 1.75);
    const m = footprint(mailbox, 1.25, 1.75);
    expect(m.reach).toBeLessThanOrEqual(0.17);
    expect(m.top).toBeLessThanOrEqual(0.64);
    // only the glowing glass keeps its own material; everything else is the kit look, so batching folds the
    // lantern, the mailbox and the bench into one draw (the old lantern alone was three: wood, iron, glass)
    const root = new THREE.Group();
    root.add(lantern.group, mailbox, buildBench(-1.05, -2.15, 0.5));
    batchStatic(root, new Set([lantern.pane]));
    const meshes: THREE.Mesh[] = [];
    root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    expect(meshes).toHaveLength(2);
    expect(meshes.filter((x) => x.material === lantern.pane)).toHaveLength(1);
  });

  it('lays soft snow drifts that follow the lawn and tuck their rims under it', () => {
    DRIFTS.forEach(([x, z, r], i) => {
      const pos = snowDrift(x, z, r, i).getAttribute('position');
      let crest = 0;
      let reach = 0;
      let buried = 0;
      for (let k = 0; k < pos.count; k += 1) {
        const h = pos.getY(k) - groundHeight(pos.getX(k), pos.getZ(k));
        crest = Math.max(crest, h);
        reach = Math.max(reach, Math.hypot(pos.getX(k) - x, pos.getZ(k) - z));
        if (h < -0.005) buried += 1;
      }
      expect(crest, `drift ${i}`).toBeGreaterThan(r * 0.25); // a mound, not a flat disc
      expect(reach, `drift ${i}`).toBeLessThanOrEqual(r * 1.12); // inside the old drift's outline
      expect(buried, `drift ${i}`).toBeGreaterThan(20); // the whole rim (every face touching it) sits under the lawn
    });
  });
});
