/**
 * World art polish: rules the island's look depends on (art audit 2026-11-29) — the lawn's lighting, winter's
 * resting meadow, dawn vs dusk, the realms' figure-ground, the visitors' spots, and the snow caps that must
 * keep fitting the reshaped roof and pines.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createPalette, paletteAt, SEASON_UNIFORMS } from '@/game/world/palette';
import { buildGrass, buildTree, flowerRests, WINTER_KEEP, WINTER_REST } from '@/game/world/foliage';
import { buildCottage } from '@/game/world/props';
import { buildWinterDressing } from '@/game/world/atmosphere';
import { CROWN_CLEAR_X, CRYSTAL_GLOW, CRYSTAL_VALUE, GIANT_BLOOMS, LOW_HEAD_Y, scaleValue, SIDE_X } from '@/game/world/realms';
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
    paletteAt(12, 'env-meadow', createPalette(), 1);
    expect(SEASON_UNIFORMS.uWinter.value).toBe(1);
    expect(SEASON_UNIFORMS.uFrost.value).toBe(1);
    paletteAt(12, 'env-blossom', createPalette(), 1);
    expect(SEASON_UNIFORMS.uWinter.value).toBe(1);
    expect(SEASON_UNIFORMS.uFrost.value).toBeCloseTo(0.45);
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
