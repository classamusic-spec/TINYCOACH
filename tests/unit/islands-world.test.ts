/**
 * Islands in 3D: where the islets float (past the rim, never in front, short level bridges that step around what
 * stands at the edge in every place), where rooted plants stand (the outer ring, clear of everything and of each
 * place's own pieces), their triangle budgets, the walk map (a look-out toward the newest islet, plants as obstacles)
 * and the reveal's animation states (rise and lay the bridge; a fade under reduced motion).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { bridgeEnds, buildIslet, IsletLayer, ISLET_SLOTS, MAX_ISLETS, type IsletUniforms } from '@/game/world/islets';
import { buildPlant, buildPlantParts, PlantLayer, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { ISLET_IDS } from '@/game/rules/islets';
import { PLANT_SPOTS as SPOT_COUNT, type PlantSpecies } from '@/game/rules/rooted';
import { BENCH, BUSHES, HOUSE, ISLAND_R, LANTERN, MAILBOX, PET_SPOT, POND, SNOWMAN, TOADSTOOLS, TREE_A, TREE_B, pathDistance } from '@/game/world/layout';
import { inBedFootprint } from '@/game/world/weeklyBed';
import { DRIFTS } from '@/game/world/atmosphere';
import { buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, MAX_RADIUS, type Piece } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';
import { buildMeadowTrees } from '@/game/world/places';

const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;

/** Every place's own pieces, measured from its meshes (what the director measures before batching). */
const placePieces: Record<string, Piece[]> = (() => {
  const out: Record<string, Piece[]> = { 'env-meadow': [] };
  const places = buildPlaces();
  for (const [id, g] of Object.entries(places.groups)) out[id] = measurePieces(g, id);
  for (const r of buildRealms()) out[r.id] = measurePieces(r.group, r.id);
  return out;
})();

describe('islets in 3D', () => {
  it('float past the island’s rim, around the back and sides, never between the camera and the companion', () => {
    expect(ISLET_SLOTS).toHaveLength(MAX_ISLETS);
    for (const s of ISLET_SLOTS) {
      const d = Math.hypot(s.x, s.z);
      expect(d - s.r).toBeGreaterThan(ISLAND_R + 0.6);
      // never in front of the island, where it would stand between the camera and the companion
      if (s.z > 0) expect(Math.abs(s.x)).toBeGreaterThan(4.2);
      expect(s.z).toBeLessThan(2.2);
    }
    for (let i = 0; i < ISLET_SLOTS.length; i += 1) {
      for (let j = i + 1; j < ISLET_SLOTS.length; j += 1) {
        const a = ISLET_SLOTS[i]!;
        const b = ISLET_SLOTS[j]!;
        expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(a.r + b.r + 0.4);
      }
    }
  });

  it('are joined by a small, nearly level bridge whose rim end steps around props and each place’s pieces', () => {
    const props: [number, number, number][] = [[HOUSE.x, HOUSE.z, 1.0], ...BUSHES.map(([x, z]) => [x, z, 0.45] as [number, number, number]), [BENCH.x, BENCH.z, 0.4]];
    for (const [env, pieces] of Object.entries(placePieces)) {
      for (const s of ISLET_SLOTS) {
        const { a, b } = bridgeEnds(s, pieces);
        const run = Math.hypot(b.x - a.x, b.z - a.z);
        expect(run).toBeGreaterThan(0.6);
        // (≈1.1–1.7 at the rim; where a place's pieces crowd the rim — Honey bloom's giant blooms — it steps along
        // and runs a little longer)
        expect(run, `${env} slot at ${s.x},${s.z}`).toBeLessThan(env === 'env-meadow' ? 1.9 : 2.5);
        expect(Math.abs(b.y - a.y)).toBeLessThan(0.6);
        for (const [x, z, r] of props) expect(Math.hypot(a.x - x, a.z - z), `${env} slot at ${s.x},${s.z} vs prop ${x},${z}`).toBeGreaterThan(r);
        for (const p of pieces) expect(Math.hypot(a.x - p.x, a.z - p.z), `${env} slot at ${s.x},${s.z} vs ${p.tag}`).toBeGreaterThan(p.r + 0.2);
        // never through the picket fence on the right rim
        const ang = Math.atan2(a.z, a.x);
        expect(ang > -0.2 && ang < 0.74).toBe(false);
      }
    }
  });

  it('stay light: each islet (with its bridge and landmark) ≤ 3.3k triangles, all six ≤ 17k, one draw', () => {
    let total = 0;
    for (const id of ISLET_IDS) {
      const g = buildIslet(id, ISLET_SLOTS[0]!, 0);
      expect(tris(g), id).toBeLessThanOrEqual(3300);
      total += tris(g);
    }
    expect(total).toBeLessThanOrEqual(17000);
    const layer = new IsletLayer();
    layer.set(ISLET_IDS, 'env-meadow', [], false);
    expect(layer.mesh.castShadow).toBe(false); // outside the sun's shadow box: no shadow draw
    expect(layer.mesh.geometry.getAttribute('aIslet')).toBeTruthy();
  });

  it('rise and lay their bridge when they arrive (on first sight they are simply there); fade under reduced motion', () => {
    const layer = new IsletLayer();
    const u = (layer as unknown as { uniforms: IsletUniforms }).uniforms;
    layer.set(['tea-islet'], 'env-meadow', [], false);
    expect([u.uRise.value[0], u.uShow.value[0], u.uBuild.value[0]]).toEqual([1, 1, 1]);
    // a new arrival
    layer.set(['tea-islet', 'star-well'], 'env-meadow', [], false);
    expect(u.uRise.value[1]).toBe(0);
    expect(u.uBuild.value[1]).toBe(0);
    layer.update(1.0, 0, false);
    expect(u.uRise.value[1]).toBeGreaterThan(0.5);
    expect(u.uBuild.value[1]).toBe(0); // the bridge is laid once it has risen
    for (let i = 0; i < 40; i += 1) layer.update(0.1, 0, false);
    expect([u.uRise.value[1], u.uShow.value[1], u.uBuild.value[1]]).toEqual([1, 1, 1]);
    // reduced motion: no rising, no plank-by-plank: a plain fade
    layer.set(['tea-islet', 'star-well', 'bell-meadow'], 'env-meadow', [], true);
    expect([u.uRise.value[2], u.uBuild.value[2], u.uShow.value[2]]).toEqual([1, 1, 0]);
    layer.update(0.5, 0, true);
    expect(u.uRise.value[2]).toBe(1);
    expect(u.uShow.value[2]).toBeCloseTo(0.5, 1);
    expect(u.uBob.value).toBe(0);
    // another place only re-lays the bridges: a quick fade, nothing rises again
    layer.update(1, 0, false);
    layer.set(['tea-islet', 'star-well', 'bell-meadow'], 'env-woodland', placePieces['env-woodland']!, false);
    expect(u.uRise.value.slice(0, 3)).toEqual([1, 1, 1]);
    expect(u.uShow.value[0]).toBe(0);
  });
});

describe('rooted plants in 3D', () => {
  it('have up to ten spots on the outer ring, clear of everything on the island and outside the stroll radius', () => {
    expect(PLANT_SPOTS).toHaveLength(SPOT_COUNT);
    expect(SPOT_COUNT).toBe(10);
    const pad = 0.2;
    for (const [x, z] of PLANT_SPOTS) {
      const r = Math.hypot(x, z);
      expect(r).toBeGreaterThan(MAX_RADIUS + 0.2);
      expect(r).toBeLessThan(ISLAND_R - 0.35);
      expect(Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z)).toBeGreaterThan(PET_SPOT.r + 1);
      expect(pathDistance(x, z)).toBeGreaterThan(0.3 + pad);
      const dx = (x - POND.x) / (POND.rx + 0.12 + pad);
      const dz = (z - POND.z) / (POND.rz + 0.12 + pad);
      expect(dx * dx + dz * dz).toBeGreaterThan(1);
      expect(Math.hypot(x - HOUSE.x, z - HOUSE.z)).toBeGreaterThan(HOUSE.r + pad);
      expect(inBedFootprint(x, z, 0.15)).toBe(false);
      for (const [ox, oz, or] of [
        [BENCH.x, BENCH.z, 0.35],
        [MAILBOX.x, MAILBOX.z, 0.17],
        [LANTERN.x, LANTERN.z, 0.27],
        [TOADSTOOLS.x, TOADSTOOLS.z, 0.27],
        [SNOWMAN.x, SNOWMAN.z, 0.26],
        [TREE_A.x, TREE_A.z, 0.3],
        [TREE_B.x, TREE_B.z, 0.3],
        ...BUSHES.map(([bx, bz]) => [bx, bz, 0.45]),
        ...DRIFTS,
      ] as [number, number, number][]) {
        expect(Math.hypot(x - ox, z - oz), `spot ${x},${z} vs ${ox},${oz}`).toBeGreaterThan(or + pad - 0.02);
      }
    }
  });

  it('step aside, in each place, from that place’s own pieces (pines, giant blooms, crystals, gems)', () => {
    for (const [env, pieces] of Object.entries(placePieces)) {
      for (let k = 0; k < SPOT_COUNT; k += 1) {
        const { x, z } = placeSpot(k, pieces);
        for (const p of pieces) expect(Math.hypot(x - p.x, z - p.z), `${env} spot ${k} vs ${p.tag}`).toBeGreaterThan(p.r + 0.2);
        expect(Math.hypot(x, z)).toBeGreaterThan(MAX_RADIUS + 0.2);
        expect(pathDistance(x, z)).toBeGreaterThan(0.5);
      }
    }
  });

  // (b4 r3, moment: the plot — soil, pebbles, edge leaves, 196 triangles that cast no shadow — replaced the 50-triangle
  // mound. b8, daily growth: a plant on the day before it blooms and in bloom carries every piece it grew — up to 44 —
  // and those small pieces cast no shadow, so each is ≤ 1.5k and costs ≤ 2.1k drawn with its shadow, and the ten-plant
  // QA island in bloom costs less than before (18,236 drawn))
  it('stay light: every species, full grown (day 65) and in bloom, ≤ 1.5k triangles with its plot and name tag', () => {
    const drawn = (g: ReturnType<typeof buildPlantParts>) => tris(g.cast) * 2 + tris(g.plot) + tris(g.small);
    for (const species of ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'] as PlantSpecies[]) {
      for (const bloom of [false, true]) {
        const v = { habitId: 'h', name: 'Drink water', species, spot: 0, stage: bloom ? 'bloom' : 'rooted', days: bloom ? 66 : 65 } as const;
        const g = buildPlant(v, 1.7, 2.2);
        expect(tris(g), `${species} ${bloom}`).toBeLessThanOrEqual(1500);
        expect(g.getAttribute('uv')).toBeTruthy(); // the name tag samples the atlas; plants its white corner
        expect(drawn(buildPlantParts(v, 1.7, 2.2)), `${species} ${bloom} drawn`).toBeLessThanOrEqual(2100);
      }
    }
    // the QA island the budget spec measures (`plants=10:bloom`: the six kinds by turns, in bloom)
    const kinds: PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
    let total = 0;
    for (let i = 0; i < 10; i += 1) total += drawn(buildPlantParts({ habitId: `q${i}`, name: 'Q', species: kinds[i % 6]!, spot: i, stage: 'bloom' }, 1.7, 2.2));
    expect(total).toBeLessThan(18_236);
  });

  it('grow in when they take root (fade in under reduced motion); on first sight they are simply there', () => {
    const layer = new PlantLayer();
    const u = (layer as unknown as { uniforms: { uGrow: { value: number[] }; uShow: { value: number[] } } }).uniforms;
    layer.set([{ habitId: 'a', name: 'A', species: 'shrub', spot: 0, stage: 'rooted' }], 'env-meadow', [], false);
    expect(u.uGrow.value[0]).toBe(1);
    layer.set(
      [
        { habitId: 'a', name: 'A', species: 'shrub', spot: 0, stage: 'rooted' },
        { habitId: 'b', name: 'B', species: 'birch', spot: 1, stage: 'rooted' },
      ],
      'env-meadow',
      [],
      false,
    );
    expect(u.uGrow.value[1]).toBeLessThan(0.01);
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, false);
    expect(u.uGrow.value[1]).toBe(1);
    // a bloom pops (reduced motion: fades)
    layer.set(
      [
        { habitId: 'a', name: 'A', species: 'shrub', spot: 0, stage: 'bloom' },
        { habitId: 'b', name: 'B', species: 'birch', spot: 1, stage: 'rooted' },
      ],
      'env-meadow',
      [],
      true,
    );
    expect(u.uGrow.value[0]).toBe(1);
    // (plants batch: a plant that was already there fades from 35% into its new stage, not from nothing)
    expect(u.uShow.value[0]).toBe(0.35);
    expect(layer.info().map((p) => [p.spot, p.bloom])).toEqual([
      [0, true],
      [1, false],
    ]);
  });
});

describe('the walk map with islands', () => {
  const trees = new THREE.Group();
  trees.add(...buildMeadowTrees());
  const treePieces = measurePieces(trees, 'tree');

  it('offers Prism Guardian a look-out toward the newest islet, in every slot', () => {
    for (const stage of [5]) {
      const g = gaitFor(stage);
      for (const s of ISLET_SLOTS) {
        const map = buildWalkMap({ env: 'env-meadow', pieces: treePieces, body: g.body, crown: g.crown, islet: { x: s.x, z: s.z } });
        const spot = map.spots.find((x) => x.id === 'islet');
        expect(spot, `stage ${stage} slot ${s.x},${s.z}`).toBeTruthy();
        // the first islet (behind the bench): looked at from its own side of the clearing; on the left the pond and the
        // trees hem the big form in, so it looks across from the open lawn
        if (s === ISLET_SLOTS[0]) expect(spot!.x * s.x + spot!.z * s.z).toBeGreaterThan(0);
      }
    }
    expect(buildWalkMap({ env: 'env-meadow', pieces: treePieces }).spots.some((s) => s.id === 'islet')).toBe(false);
  });

  it('keeps clear of every plant', () => {
    const plants = PLANT_SPOTS.map(([x, z]) => ({ x, z, r: 0.2, top: 0.6 }));
    const map = buildWalkMap({ env: 'env-meadow', pieces: treePieces, plants });
    expect(map.obstacles.filter((o) => o.tag === 'plant')).toHaveLength(PLANT_SPOTS.length);
    for (const s of map.spots) for (const p of plants) expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeGreaterThan(p.r + map.body - 0.01);
  });
});
