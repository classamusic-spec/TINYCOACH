/**
 * b8, daily growth in 3D (world/plantForms.ts, world/rooted.ts): every done day grows one piece on the island — the
 * day's own piece is marked to grow out of its anchor at the tiny-step moment's pop — and a plant only ever grows (its
 * top never drops within a stage, a rooted plant's pieces are only ever added, and a reed pond's earlier pieces never
 * move); plants stay within their own ground; the layer grows the day's piece out (simply there under reduced motion,
 * on first sight and after an Undo) and rebuilds only the plant that changed.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildPlantParts, FRESH_S, PlantLayer, PLANT_SPOTS } from '@/game/world/rooted';
import { formDays } from '@/game/world/plantForms';
import { growthOn } from '@/game/rules/growth';
import { plantStage, type PlantSpecies } from '@/game/rules/rooted';

const SPECIES: PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
const AT = { x: 1.7, z: 2.2 };
const build = (species: PlantSpecies, days: number) => buildPlantParts({ habitId: 'h', name: 'Drink water', species, spot: 0, stage: plantStage(days), days }, AT.x, AT.z);
const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;

/** The day's own piece: how many vertices are marked, and the distinct anchors they grow from. */
function freshOf(parts: ReturnType<typeof build>) {
  let n = 0;
  const anchors = new Set<string>();
  for (const g of [parts.cast, parts.small, parts.plot]) {
    const a = g.getAttribute('aFresh') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i += 1) {
      if (a.getW(i) < 0.5) continue;
      n += 1;
      anchors.add(`${a.getX(i).toFixed(4)},${a.getY(i).toFixed(4)},${a.getZ(i).toFixed(4)}`);
    }
  }
  return { n, anchors };
}

describe('daily growth on the island', () => {
  it('marks the day’s own piece, growing from one point, on every piece day — none on a stage’s first day or in bloom', () => {
    for (const species of SPECIES) {
      for (let d = 0; d <= 70; d += 1) {
        const parts = build(species, d);
        const piece = growthOn(species, d);
        const stageDay = !piece || piece === 'leafy' || piece === 'bud' || piece === 'rooted' || piece === 'bloom';
        const f = freshOf(parts);
        expect(parts.fresh, `${species} day ${d}`).toBe(stageDay ? null : piece);
        if (stageDay) expect(f.n, `${species} day ${d}`).toBe(0);
        else {
          expect(f.n, `${species} day ${d}`).toBeGreaterThan(0);
          expect(f.anchors.size, `${species} day ${d}: one anchor`).toBe(1);
          // a new piece grows from nothing; a bigger bud or a taller seedling from its last size
          if (piece === 'bigger-bud' || piece === 'taller') expect(parts.freshFrom).toBeGreaterThan(0.6);
          else expect(parts.freshFrom).toBe(0);
          expect(parts.freshFrom).toBeLessThan(1);
        }
      }
    }
  });

  it('only grows: its top never drops within a stage, and a rooted plant’s pieces are only ever added', () => {
    for (const species of SPECIES) {
      let prev = build(species, 0);
      for (let d = 1; d <= 66; d += 1) {
        const now = build(species, d);
        if (plantStage(d) === plantStage(d - 1)) {
          expect(now.top, `${species} day ${d} top`).toBeGreaterThanOrEqual(prev.top - 1e-6);
          if (plantStage(d) === 'rooted') expect(tris(now.cast) + tris(now.small), `${species} day ${d}`).toBeGreaterThan(tris(prev.cast) + tris(prev.small));
        }
        prev = now;
      }
    }
  });

  it('a reed pond’s earlier pieces never move as days are added (nothing of it grows in place)', () => {
    const points = (g: THREE.BufferGeometry) => {
      const p = g.getAttribute('position');
      const out = new Set<string>();
      for (let i = 0; i < p.count; i += 1) out.add(`${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`);
      return out;
    };
    let prev = build('reeds', 22);
    for (let d = 23; d <= 65; d += 1) {
      const now = build('reeds', d);
      const had = points(prev.small);
      const has = points(now.small);
      for (const k of had) expect(has.has(k), `day ${d}`).toBe(true);
      prev = now;
    }
  });

  it('stays on its own ground: full grown, every kind keeps within 0.35 of its foot, clear of the nearest other spot', () => {
    let nearest = Infinity;
    for (let i = 0; i < PLANT_SPOTS.length; i += 1) {
      for (let j = i + 1; j < PLANT_SPOTS.length; j += 1) nearest = Math.min(nearest, Math.hypot(PLANT_SPOTS[i]![0] - PLANT_SPOTS[j]![0], PLANT_SPOTS[i]![1] - PLANT_SPOTS[j]![1]));
    }
    for (const species of SPECIES) {
      for (const d of [20, 65, 66]) {
        const g = build(species, d).small;
        const p = g.getAttribute('position');
        let reach = 0;
        for (let i = 0; i < p.count; i += 1) reach = Math.max(reach, Math.hypot(p.getX(i) - AT.x, p.getZ(i) - AT.z));
        expect(reach, `${species} day ${d}`).toBeLessThanOrEqual(0.35);
        expect(reach * 2).toBeLessThan(nearest);
      }
    }
  });

  it('builds the same plant for the same day (seeded: a piece keeps its place and look)', () => {
    for (const species of SPECIES) {
      const a = build(species, 43).small.getAttribute('position').array;
      const b = build(species, 43).small.getAttribute('position').array;
      expect(Array.from(a)).toEqual(Array.from(b));
    }
  });

  it('holds a view’s days within its stage (a card still to come), and a stage alone wears its fullest day', () => {
    expect(formDays('bud', 25)).toBe(20);
    expect(formDays('rooted', 80)).toBe(65);
    expect(formDays('rooted', 3)).toBe(21);
    expect(formDays('bloom', 120)).toBe(66);
    expect(formDays('leafy')).toBe(13);
    expect(formDays('bloom')).toBe(66);
  });
});

describe('the plant layer grows the day’s piece out', () => {
  const uFresh = (layer: PlantLayer) => (layer as unknown as { uniforms: { uFresh: { value: number[] } } }).uniforms.uFresh.value;
  const v = (days: number) => [{ habitId: 'a', name: 'A', species: 'shrub' as const, spot: 2, stage: plantStage(days), days }];

  it('a new day in the same stage grows its piece out of its anchor, easing past and back to rest', () => {
    const layer = new PlantLayer();
    layer.set(v(30), 'env-meadow', [], false);
    expect(uFresh(layer)[2]).toBe(1); // (first sight: simply there)
    layer.set(v(31), 'env-meadow', [], false);
    expect(uFresh(layer)[2]).toBeLessThan(0.01);
    expect(layer.info()[0]).toMatchObject({ days: 31, piece: 'flower-bud', fresh: 0 });
    let peak = 0;
    for (let t = 0; t < FRESH_S + 0.2; t += 1 / 30) {
      layer.update(1 / 30, 0, false);
      peak = Math.max(peak, uFresh(layer)[2]!);
    }
    expect(peak).toBeGreaterThan(1.02);
    expect(uFresh(layer)[2]).toBe(1);
  });

  it('a bigger bud swells from its last size; reduced motion shows the piece at once; an Undo shows the day before', () => {
    const layer = new PlantLayer();
    layer.set(v(16), 'env-meadow', [], false);
    layer.set(v(17), 'env-meadow', [], false);
    expect(uFresh(layer)[2]).toBeGreaterThan(0.6);
    expect(uFresh(layer)[2]).toBeLessThan(1);
    layer.set(v(16), 'env-meadow', [], false);
    expect(uFresh(layer)[2]).toBe(1);
    const calm = new PlantLayer();
    calm.set(v(40), 'env-meadow', [], true);
    calm.set(v(41), 'env-meadow', [], true);
    expect(uFresh(calm)[2]).toBe(1);
  });

  it('rebuilds only the plant whose day changed', () => {
    const layer = new PlantLayer();
    const two = (a: number, b: number) => [
      { habitId: 'a', name: 'A', species: 'berry' as const, spot: 0, stage: plantStage(a), days: a },
      { habitId: 'b', name: 'B', species: 'birch' as const, spot: 1, stage: plantStage(b), days: b },
    ];
    layer.set(two(30, 40), 'env-meadow', [], false);
    const built = () => [...(layer as unknown as { built: Map<string, unknown> }).built.values()];
    const [, birch] = built();
    layer.set(two(31, 40), 'env-meadow', [], false);
    expect(built()).toContain(birch);
    expect(layer.info().map((p) => p.days)).toEqual([31, 40]);
  });
});
