/**
 * b11 collection: the Supporter pack's two island themes (catalog.ts, world/palette.ts, world/places.ts, markSpots.ts).
 * - Catalog: pack items with no Dewdrop price, never a form's world, with the cottage (Mallow's house) standing.
 * - Light: Cherry hillside is a soft pink morning by day in every season (pink and blue make lavender, never grey) with
 *   its own plum night; Lantern cove is always a warm dusk with its lanterns lit; winter's frost and the seasons'
 *   grades still reach both.
 * - Dressing: the cherry trees' crowns sit above the companion's height and follow the seasons (snow in winter); the
 *   drifting petals rest under reduced motion and in winter; the cove's six lanterns glow with the night; the flat
 *   petals and sand stay out of the walk map; every piece keeps clear of the cottage, path, pond, week bed and decor
 *   slots; the walk map's spots stay walkable and reachable for every form, winter included; light on draws.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { CATALOG, worldForStage } from '@/features/garden/catalog';
import { placeShows } from '@/features/garden/journal/pages';
import { worldLines } from '@/features/home/petLines';
import { THEME_WORLD_LINES } from '@/features/home/lines/themes';
import { COVE_HOUR, createPalette, effectiveHour, paletteAt, SEASON_UNIFORMS } from '@/game/world/palette';
import { buildMeadowTrees, buildPlaces, CHERRY_TREES, COVE_ARCHES } from '@/game/world/places';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, DECOR_SLOTS, HOME, isRealm, planPath, walkable, type Piece } from '@/game/world/walkMap';
import { buildCottage } from '@/game/world/props';
import { batchStatic } from '@/game/world/batch';
import { groundHeight } from '@/game/world/island';
import { HOUSE, inPond, ISLAND_R, pathDistance } from '@/game/world/layout';
import { inBedFootprint } from '@/game/world/weeklyBed';
import { gaitFor } from '@/game/pet/gait';
import { SWAY } from '@/game/world/decor';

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

const THEMES = ['env-cherry', 'env-cove'] as const;
const hsl = (c: THREE.Color) => {
  const o = { h: 0, s: 0, l: 0 };
  c.getHSL(o);
  return o;
};

describe('the island themes in the catalog', () => {
  it('are pack items with no Dewdrop price, never a form’s world, shown in Places, with the cottage standing', () => {
    for (const id of THEMES) {
      const item = CATALOG.find((i) => i.id === id)!;
      expect(item.kind).toBe('environment');
      expect(item.supporter).toBe(true);
      expect(item.price).toBe(0);
      expect(item.minStage).toBeUndefined();
      expect(placeShows({ id, price: item.price, minStage: item.minStage }, { owned: [], stage: 1, wardrobeOpen: false })).toBe(true);
      expect(cottageShown(id)).toBe(true);
      expect(isRealm(id)).toBe(false);
      expect(worldLines(id)).toEqual(THEME_WORLD_LINES[id]);
    }
    expect([3, 4, 5].map((s) => worldForStage(s)?.id)).toEqual(['env-blossom', 'env-starbloom', 'env-prism']);
  });
});

describe('the island themes’ light', () => {
  it('makes Cherry hillside a soft pink morning by day in every season, never grey, with a lower sun', () => {
    const noon = paletteAt(12, 'env-meadow', createPalette()).sunElevation;
    for (const s of [undefined, 'spring', 'summer', 'autumn'] as const) {
      const p = paletteAt(12, 'env-cherry', createPalette(), 0, s ? { [s]: 1 } : undefined);
      const where = `cherry ${s ?? 'plain'}`;
      // the haze: pink or lavender (red at least as strong as blue, more than green), light and coloured
      expect(p.skyHorizon.r, where).toBeGreaterThanOrEqual(p.skyHorizon.b - 0.02);
      expect(p.skyHorizon.r, where).toBeGreaterThan(p.skyHorizon.g);
      expect(hsl(p.skyHorizon).s, where).toBeGreaterThan(0.2);
      expect(hsl(p.skyHorizon).l, where).toBeGreaterThan(0.6);
      expect(p.sunElevation, where).toBeLessThan(noon - 8);
    }
    // the meadow at noon keeps its own blue haze (the look is the theme's own)
    const meadow = paletteAt(12, 'env-meadow', createPalette());
    expect(meadow.skyHorizon.b).toBeGreaterThan(meadow.skyHorizon.r);
    // winter reaches it: frost on the lawn, the season's uniform; its sky stays coloured
    const winter = paletteAt(12, 'env-cherry', createPalette(), 1, { winter: 1 });
    expect(SEASON_UNIFORMS.uWinter.value).toBe(1);
    expect(winter.frost).toBeGreaterThan(0);
    expect(hsl(winter.skyTop).s).toBeGreaterThan(0.3);
    // its own plum-blue night
    const night = paletteAt(23, 'env-cherry', createPalette());
    expect(hsl(night.skyTop).l).toBeLessThan(0.3);
    expect(night.skyHorizon.b).toBeGreaterThan(night.skyHorizon.g);
    paletteAt(12, 'env-meadow', createPalette());
  });

  it('holds Lantern cove at a warm dusk all day, its lamps lit in every season, the seasons’ grades still reaching it', () => {
    for (const h of [0, 7, 12.5, 19, 23]) expect(effectiveHour(h, 'env-cove')).toBe(COVE_HOUR);
    const a = paletteAt(3, 'env-cove', createPalette());
    const b = paletteAt(13, 'env-cove', createPalette());
    expect(a.skyHorizon.getHex()).toBe(b.skyHorizon.getHex());
    expect(a.sunElevation).toBeLessThan(20);
    // warm: the horizon coral, the sun low and golden; not night (no nap-time dark), a first star or two
    expect(a.skyHorizon.r).toBeGreaterThan(a.skyHorizon.b + 0.2);
    expect(a.sun.r).toBeGreaterThan(a.sun.b);
    expect(a.night).toBeLessThan(0.3);
    for (const s of [undefined, 'spring', 'summer', 'autumn', 'winter'] as const) {
      const p = paletteAt(12, 'env-cove', createPalette(), s === 'winter' ? 1 : 0, s ? { [s]: 1 } : undefined);
      expect(p.lamps, `cove ${s ?? 'plain'}`).toBeGreaterThanOrEqual(0.55);
      expect(p.skyHorizon.r, `cove ${s ?? 'plain'}`).toBeGreaterThan(p.skyHorizon.b);
    }
    const autumn = paletteAt(12, 'env-cove', createPalette(), 0, { autumn: 1 });
    expect(autumn.skyHorizon.getHex()).not.toBe(a.skyHorizon.getHex());
    const winter = paletteAt(12, 'env-cove', createPalette(), 1, { winter: 1 });
    expect(winter.frost).toBeGreaterThan(0);
    paletteAt(12, 'env-meadow', createPalette());
  });
});

describe('the island themes’ dressing', () => {
  const places = buildPlaces();
  const groups = places.groups as Record<string, THREE.Group>;
  const pieces: Record<string, Piece[]> = Object.fromEntries(THEMES.map((id) => [id, measurePieces(groups[id]!, id)]));

  it('builds both, every piece (each vertex below the crowns) clear of the cottage, path, pond, week bed and decor slots', () => {
    const cottage = measurePiece(buildCottage().group, 'cottage')!;
    const reach = (x: number, z: number) => {
      const n = cottage.foot!.length;
      const k = Math.floor(((Math.atan2(z - HOUSE.z, x - HOUSE.x) + Math.PI) / (Math.PI * 2)) * n) % n;
      return Math.max(cottage.foot![k]!, cottage.foot![(k + 1) % n]!, cottage.foot![(k + n - 1) % n]!);
    };
    for (const id of THEMES) {
      const g = groups[id]!;
      expect(g, id).toBeTruthy();
      expect(pieces[id]!.length, id).toBeGreaterThanOrEqual(4);
      g.updateMatrixWorld(true);
      let checked = 0;
      for (const child of g.children) {
        if (child.userData.dynamic) continue;
        child.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const pos = m.geometry.getAttribute('position');
          for (let i = 0; i < pos.count; i += 3) {
            const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
            if (v.y - groundHeight(v.x, v.z) > 0.75) continue;
            checked += 1;
            const where = `${id} ${m.name || 'piece'} at ${v.x.toFixed(2)}, ${v.z.toFixed(2)}`;
            expect(Math.hypot(v.x - HOUSE.x, v.z - HOUSE.z), where).toBeGreaterThan(reach(v.x, v.z));
            expect(pathDistance(v.x, v.z), where).toBeGreaterThan(0.3);
            expect(inPond(v.x, v.z, 0.05), where).toBe(false);
            expect(inBedFootprint(v.x, v.z, 0.02), where).toBe(false);
            for (const d of DECOR_SLOTS) expect(Math.hypot(v.x - d.x, v.z - d.z), where).toBeGreaterThan(d.r);
            expect(Math.hypot(v.x, v.z), where).toBeLessThan(ISLAND_R - 0.12);
          }
        });
      }
      expect(checked, id).toBeGreaterThan(1000);
    }
  });

  it('grows Cherry hillside’s cherries with their crowns above the companion, in one season-aware material', () => {
    const trees = pieces['env-cherry']!.filter((p) => p.top > 1.2);
    expect(trees).toHaveLength(CHERRY_TREES.length);
    // on the ground each is only its trunk; its crown sits above body height
    for (const t of trees) {
      expect(t.r).toBeLessThan(0.15);
      expect(t.rTop).toBeGreaterThan(0.3);
    }
    const crowns: THREE.Mesh[] = [];
    groups['env-cherry']!.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name === 'crown') crowns.push(o as THREE.Mesh);
    });
    expect(crowns).toHaveLength(CHERRY_TREES.length);
    const mat = crowns[0]!.material as THREE.MeshStandardMaterial;
    for (const c of crowns) expect(c.material).toBe(mat);
    // (seasonDressing.ts's crown colours, and winter's snow on what faces up)
    expect(mat.customProgramCacheKey()).toContain('season-crown-blossom');
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(shader, {} as THREE.WebGLRenderer);
    expect(shader.fragmentShader).toContain('uWinter');
    expect(shader.fragmentShader).toContain('uAutumn');
  });

  it('keeps the flat petals and sand out of the walk map, and the drifting petals at rest under reduced motion and in winter', () => {
    for (const id of THEMES) {
      const layers = groups[id]!.children.filter((c) => c.userData.dynamic && !(c as THREE.Points).isPoints);
      expect(layers.length, id).toBe(1);
      const box = new THREE.Box3();
      layers[0]!.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const pos = m.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i += 1) {
          const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          // lying on the lawn, a hair above it, never in the pond's water
          expect(v.y - groundHeight(v.x, v.z), id).toBeLessThan(0.03);
          expect(v.y - groundHeight(v.x, v.z), id).toBeGreaterThan(0);
          box.expandByPoint(v);
        }
      });
      expect(box.isEmpty(), id).toBe(false);
    }
    const petals = groups['env-cherry']!.children.find((c) => (c as THREE.Points).isPoints) as THREE.Points;
    expect(petals).toBeTruthy();
    expect(petals.geometry.getAttribute('position').count).toBeLessThanOrEqual(60);
    const u = (petals.material as THREE.ShaderMaterial).uniforms;
    const render = () => petals.onBeforeRender({} as THREE.WebGLRenderer, {} as THREE.Scene, {} as THREE.Camera, petals.geometry, petals.material as THREE.Material, null as unknown as THREE.Group);
    SWAY.value = 1;
    render();
    expect(u.uShow!.value).toBeGreaterThan(0);
    SWAY.value = 0;
    render();
    expect(u.uShow!.value).toBe(0);
    SWAY.value = 1;
    expect(u.uWinter).toBe(SEASON_UNIFORMS.uWinter);
    expect((petals.material as THREE.ShaderMaterial).vertexShader).toContain('(1.0 - uWinter)');
  });

  it('hangs Lantern cove’s six paper lanterns in the glow the night drives, on poles that stand on the ground', () => {
    let lanterns = 0;
    const glow = new Set<THREE.Material>(places.glow);
    groups['env-cove']!.traverse((o) => {
      if (o.name !== 'paper-lanterns') return;
      lanterns += o.userData.lanterns as number;
      expect(glow.has((o as THREE.Mesh).material as THREE.Material)).toBe(true);
    });
    expect(lanterns).toBe(6);
    expect(THEME_WORLD_LINES['env-cove']).toContain('The lanterns are on. I counted six.');
    // each string's two poles reach the lawn at their own feet
    groups['env-cove']!.updateMatrixWorld(true);
    for (const [x, z] of COVE_ARCHES) {
      const arch = groups['env-cove']!.children.find((c) => Math.hypot(c.position.x - x, c.position.z - z) < 1e-6)!;
      const poles = arch.children.find((c) => c.name === 'lantern-poles') as THREE.Mesh;
      const pos = poles.geometry.getAttribute('position');
      const feet: THREE.Vector3[] = [];
      for (let i = 0; i < pos.count; i += 1) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(poles.matrixWorld);
        if (v.y - groundHeight(v.x, v.z) < 0.02) feet.push(v);
      }
      // both feet in the ground (none floats)
      const sides = new Set(feet.map((v) => Math.sign((v.x - x) * Math.cos(arch.rotation.y) - (v.z - z) * Math.sin(arch.rotation.y))));
      expect(sides.size).toBe(2);
    }
  });

  it('keeps every walk-map spot walkable and reachable for every form, in winter too, with the door to knock on', () => {
    const trees = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
    const cottage = measurePiece(buildCottage().group, 'cottage')!;
    for (const id of THEMES) {
      for (const stage of [1, 3, 5]) {
        for (const winter of [false, true]) {
          const g = gaitFor(stage);
          const map = buildWalkMap({ env: id, winter, pieces: [...trees, cottage, ...pieces[id]!], bedBlooms: 3, body: g.body, crown: g.crown });
          const ids = map.spots.map((s) => s.id);
          expect(ids, `${id} ${stage}`).toContain('door');
          // the everyday visits are all still there
          for (const everyday of ['pond', 'flowers-right', 'flowers-left', 'path', 'week-bed', 'mailbox']) expect(ids, `${id} ${stage} ${everyday}`).toContain(everyday);
          for (const s of map.spots) {
            expect(walkable(map, s.x, s.z), `${id} ${stage} ${winter} ${s.id}`).toBe(true);
            expect(planPath(map, HOME, s), `${id} ${stage} ${winter} ${s.id} reachable`).not.toBeNull();
          }
        }
      }
    }
  });

  it('stays light: a handful of draws and under 8k triangles a theme (the year-in island with a decor set is near 280k)', () => {
    const dyn = new Set<THREE.Material>(places.glow);
    for (const id of THEMES) {
      // what it adds, and what of that the shadow pass draws again (world-r3-budget.spec.ts measures the whole island)
      let tris = 0;
      let cast = 0;
      groups[id]!.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        const n = (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
        tris += n;
        if (m.castShadow) cast += n;
      });
      expect(tris, id).toBeLessThan(8000);
      expect(cast, id).toBeLessThan(3600);
      // (as the director does: the place's group is batched by material, its dynamic layers left whole)
      const g = groups[id]!.clone(true);
      batchStatic(g, dyn);
      let draws = 0;
      g.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Points).isPoints) draws += 1;
      });
      expect(draws, id).toBeLessThanOrEqual(8);
    }
  });
});
