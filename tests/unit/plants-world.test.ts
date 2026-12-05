/**
 * Habit plants in 3D (plants batch): young stages built into the same merged plant mesh (no new draws) within a
 * triangle budget; a new plant grows in and a new stage pops (fades under reduced motion); a tended plant wiggles and
 * sparkles (still sparkles under reduced motion); "Show me on the island" resolves a habit's plant where it stands;
 * every spot keeps clear of the fence and the islet bridges too; Mallow can reach a tending spot by every plant in
 * every place and form (or the plant just sparkles); the wander brain's `visit` walks there and tends.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildPlant, buildPlantParts, PlantLayer, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { PLANT_STAGES, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';
import { resolveFocus } from '@/game/scene/islandFocus';
import { bridgeEnds, ISLET_SLOTS } from '@/game/world/islets';
import { buildPlaces, buildMeadowTrees } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { buildCottage } from '@/game/world/props';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, HOME, inView, isRealm, planPath, walkable, type Piece } from '@/game/world/walkMap';
import { tendSpot, TEND_CLOSE, TEND_REACH, TEND_SPOT } from '@/game/world/plantTend';
import { gaitFor } from '@/game/pet/gait';
import { WanderBrain, type WanderInput } from '@/game/pet/wander';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;
const SPECIES: PlantSpecies[] = ['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'];
const view = (habitId: string, spot: number, stage: PlantStage, species: PlantSpecies = 'birch') => ({ habitId, name: habitId.toUpperCase(), species, spot, stage });

/** A VFX stand-in that counts what the plants ask for. */
function fakeVfx() {
  const calls = { burst: 0, emit: 0, emitVel: [] as number[] };
  const vfx = {
    burst: () => void (calls.burst += 1),
    emit: (_k: string, _at: THREE.Vector3, v: THREE.Vector3) => {
      calls.emit += 1;
      calls.emitVel.push(v.length());
    },
  } as unknown as VfxSystem;
  return { vfx, calls };
}

const uniforms = (layer: PlantLayer) => (layer as unknown as { uniforms: { uGrow: { value: number[] }; uShow: { value: number[] }; uWiggle: { value: number[] } } }).uniforms;

// the scenery the director measures: each place's pieces, the meadow's trees, the cottage
const PIECES: Record<string, Piece[]> = { 'env-meadow': [] };
for (const [id, g] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(g, id);
for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);
const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;
const ENVS = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'] as const;

describe('young plants in 3D', () => {
  // (b4 r3, moment: the plot that replaced the mound adds 146 triangles and the seedling's close-up leaves ~110; b8: a
  // young plant grows to eleven leaves and a bud, the leaves above its first five a coarser outline, so a young plant on
  // its fullest day is ≤ 1.1k and costs ≤ 2k drawn with its shadow)
  it('stay light: every stage of every kind on its fullest day, with plot and tag; young ≤ 1.1k, rooted ≤ 1.5k', () => {
    for (const species of SPECIES) {
      for (const stage of PLANT_STAGES) {
        const g = buildPlant(view('h', 0, stage, species), 1.7, 2.2);
        expect(tris(g), `${species} ${stage}`).toBeLessThanOrEqual(stage === 'rooted' || stage === 'bloom' ? 1500 : 1100);
        expect(g.getAttribute('aPlant')).toBeTruthy();
        expect(g.getAttribute('uv')).toBeTruthy();
        expect(g.getAttribute('aFresh')).toBeTruthy();
        const parts = buildPlantParts(view('h', 0, stage, species), 1.7, 2.2);
        // drawn: the main pass, plus the shadow map's pass over what casts
        expect(tris(parts.cast) * 2 + tris(parts.plot) + tris(parts.small), `${species} ${stage} drawn`).toBeLessThanOrEqual(2100);
      }
    }
  });

  it('share the one plant mesh with the rooted ones (no new draws): ten plants in every stage are one mesh', () => {
    const layer = new PlantLayer();
    layer.set(
      PLANT_SPOTS.map((_, i) => view(`p${i}`, i, PLANT_STAGES[i % PLANT_STAGES.length]!, SPECIES[i % SPECIES.length]!)),
      'env-meadow',
      [],
      false,
    );
    expect(layer.mesh).toBeInstanceOf(THREE.Mesh);
    expect(layer.mesh.children).toHaveLength(0);
    expect(layer.info().map((p) => p.stage)).toEqual(PLANT_STAGES.flatMap((s) => [s]).concat(PLANT_STAGES));
    // the tallest young plant still stands lower than a rooted birch (the walk map's obstacles follow the stage)
    const top = (s: PlantStage) => layer.info().find((p) => p.stage === s)!.top;
    expect(top('seedling')).toBeLessThan(top('leafy'));
    expect(top('leafy')).toBeLessThan(top('bud'));
  });

  it('grow in when planted and pop up into a new stage; fade under reduced motion; on first sight simply there', () => {
    const { vfx, calls } = fakeVfx();
    const layer = new PlantLayer(vfx);
    const u = uniforms(layer);
    layer.set([view('a', 0, 'seedling')], 'env-meadow', [], false);
    expect([u.uGrow.value[0], u.uShow.value[0]]).toEqual([1, 1]);
    // a new habit: its seedling grows in from nothing
    layer.set([view('a', 0, 'seedling'), view('b', 1, 'seedling')], 'env-meadow', [], false);
    expect(u.uGrow.value[1]).toBeLessThan(0.01);
    // a's 7th day: it pops up from 55% into leafy, with a few sparkles
    const before = calls.burst;
    layer.set([view('a', 0, 'leafy'), view('b', 1, 'seedling')], 'env-meadow', [], false);
    expect(u.uGrow.value[0]).toBeCloseTo(0.55, 5);
    expect(calls.burst).toBeGreaterThan(before);
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, false);
    expect([u.uGrow.value[0], u.uGrow.value[1]]).toEqual([1, 1]);
    // reduced motion: no growing, a fade (from 35% for a plant that was already there)
    layer.set([view('a', 0, 'bud'), view('b', 1, 'seedling')], 'env-meadow', [], true);
    expect([u.uGrow.value[0], u.uShow.value[0]]).toEqual([1, 0.35]);
    layer.update(0.3, 0, true);
    expect(u.uShow.value[0]).toBeGreaterThan(0.35);
    expect(u.uGrow.value[0]).toBe(1);
    // undo takes the day back: back to leafy, quietly (no pop going down)
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, true);
    layer.set([view('a', 0, 'leafy'), view('b', 1, 'seedling')], 'env-meadow', [], false);
    expect([u.uGrow.value[0], u.uShow.value[0]]).toEqual([1, 1]);
  });

  it('wiggle and sparkle when tended; under reduced motion only still sparkles that fade; low stimulation wiggles less', () => {
    const { vfx, calls } = fakeVfx();
    const layer = new PlantLayer(vfx);
    const u = uniforms(layer);
    layer.set([view('a', 0, 'leafy'), view('b', 1, 'bud')], 'env-meadow', [], false);
    expect(layer.cheer('nobody', { reduced: false })).toBe(false);
    expect(layer.cheer('a', { reduced: false })).toBe(true);
    expect(calls.burst).toBeGreaterThan(0);
    let peak = 0;
    for (let i = 0; i < 30; i += 1) {
      layer.update(1 / 30, 0, false);
      peak = Math.max(peak, u.uWiggle.value[0]!);
    }
    expect(peak).toBeGreaterThan(0.5);
    for (let i = 0; i < 60; i += 1) layer.update(1 / 30, 0, false);
    expect(u.uWiggle.value[0]).toBe(0);
    // low stimulation: half the wiggle
    layer.cheer('a', { reduced: false, lowStim: true });
    let calmPeak = 0;
    for (let i = 0; i < 30; i += 1) {
      layer.update(1 / 30, 0, false);
      calmPeak = Math.max(calmPeak, u.uWiggle.value[0]!);
    }
    expect(calmPeak).toBeLessThanOrEqual(0.5);
    // reduced motion: no wiggle at all, five still sparkles (no velocity)
    const emits = calls.emit;
    layer.cheer('b', { reduced: true });
    layer.update(0.2, 0, true);
    expect(u.uWiggle.value[1]).toBe(0);
    expect(calls.emit - emits).toBe(5);
    expect(calls.emitVel.every((v) => v === 0)).toBe(true);
  });

  it('say where a habit’s plant stands for "Show me on the island" (null when it has no spot here)', () => {
    const layer = new PlantLayer();
    layer.set([view('a', 3, 'leafy'), view('b', 0, 'bloom', 'shrub')], 'env-woodland', PIECES['env-woodland']!, false);
    const at = layer.where('a')!;
    expect(resolveFocus({ kind: 'plant', id: 'a' })).toEqual({ x: at.x, z: at.z, r: expect.any(Number) });
    // a plant in bloom is framed with a little more room than a young one
    expect(resolveFocus({ kind: 'plant', id: 'b' })!.r).toBeGreaterThan(resolveFocus({ kind: 'plant', id: 'a' })!.r);
    expect(resolveFocus({ kind: 'plant', id: 'resting-one' })).toBeNull();
  });
});

describe('plant spots keep clear of the fence and the islets’ bridges (measured for the plants batch)', () => {
  it('never touch a picket (spot 0 steps aside from the flower-bed slot to beside the fence’s end) nor a bridge’s rim end', () => {
    const pickets = Array.from({ length: 9 }, (_, i) => -0.15 + i * 0.105).map((a) => [Math.cos(a) * 3.05, Math.sin(a) * 3.05] as const);
    for (const [env, pieces] of Object.entries(PIECES)) {
      for (let k = 0; k < PLANT_SPOTS.length; k += 1) {
        const { x, z } = placeSpot(k, pieces);
        // (measured: 0.32 at the closest, spot 0 by the last picket; a plant's reach is 0.2, a picket 0.035 thick)
        for (const [px, pz] of pickets) expect(Math.hypot(x - px, z - pz), `${env} spot ${k} vs fence`).toBeGreaterThan(0.27);
        for (const s of ISLET_SLOTS) {
          // the bridge's two rim posts (islets.ts: 0.175 to each side of its rim end, 0.03 toward the island)
          const { a, b } = bridgeEnds(s, pieces);
          const flat = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
          for (const side of [-1, 1]) {
            const px = a.x - flat.y * side * 0.175 - flat.x * 0.03;
            const pz = a.z + flat.x * side * 0.175 - flat.y * 0.03;
            // never intersecting: mound 0.14 + post 0.026 = 0.166 (measured, pre-existing since the islets: 0.175 at the
            // closest — the woodland's spot 9 by the second islet's bridge —, 0.194 woodland spot 6, 0.24 meadow spot 9)
            expect(Math.hypot(x - px, z - pz), `${env} spot ${k} vs a bridge post`).toBeGreaterThan(0.17);
          }
        }
      }
    }
  });
});

describe('tending a plant (walk map)', () => {
  const mapFor = (env: string, stage: number) => {
    const g = gaitFor(stage);
    const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
    const plants = PLANT_SPOTS.map((_, k) => ({ ...placeSpot(k, PIECES[env] ?? []), r: 0.2, top: 0.4 }));
    return { map: buildWalkMap({ env, pieces, bedBlooms: 3, body: g.body, crown: g.crown, plants }), plants };
  };

  it('finds a reachable spot in view toward the plant, facing it — bending close by, waving from further off', () => {
    let found = 0;
    let total = 0;
    const misses: string[] = [];
    for (const env of ENVS) {
      for (const stage of [1, 2, 3, 4, 5]) {
        const { map, plants } = mapFor(env, stage);
        plants.forEach((p, k) => {
          total += 1;
          const s = tendSpot(map, p);
          if (!s) {
            misses.push(`${env}/${stage}/spot ${k}`);
            return;
          }
          found += 1;
          expect(s.id).toBe(TEND_SPOT);
          expect(Math.hypot(s.x - p.x, s.z - p.z)).toBeLessThanOrEqual(TEND_REACH);
          expect(walkable(map, s.x, s.z)).toBe(true);
          expect(inView(map.obstacles, s.x, s.z, [p.x, p.z])).toBe(true);
          expect(planPath(map, HOME, s)).toBeTruthy();
          // it faces the plant: bends to it when close, waves from further off
          const toPlant = Math.atan2(p.x - s.x, p.z - s.z);
          expect(Math.abs(Math.atan2(Math.sin(s.face - toPlant), Math.cos(s.face - toPlant)))).toBeLessThan(1e-6);
          expect(s.activity).toBe(Math.hypot(s.x - p.x, s.z - p.z) <= TEND_CLOSE ? 'smell' : 'greet');
        });
      }
    }
    // (measured 84%: the rest only sparkle — the left and back plants behind the trees, 3, 8 and 9, for the bigger
    // forms, and spot 6 past the pond in Honey bloom and Prism isle)
    expect(found / total, misses.join(', ')).toBeGreaterThan(0.8);
  });

  it('the front and side plants (the ones Home shows) can always be tended, in every place and form', () => {
    for (const env of ENVS) {
      for (const stage of [1, 2, 3, 4, 5]) {
        const { map, plants } = mapFor(env, stage);
        for (const k of [0, 1, 2, 4, 5, 7]) expect(tendSpot(map, plants[k]!), `${env} form ${stage} spot ${k}`).toBeTruthy();
      }
    }
  });

  it('keeps walking to the plant when the walk map is rebuilt on the way (a visitor arrives, a plant grows)', () => {
    const { map, plants } = mapFor('env-meadow', 2);
    const brain = new WanderBrain(map, 2, 11);
    const spot = tendSpot(map, plants[0]!)!;
    brain.visit(spot);
    const input: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0 };
    for (let t = 0; t < 1; t += 1 / 30) brain.update(1 / 30, input);
    expect(brain.frame.spot).toBe(TEND_SPOT);
    // a new map mid-walk (here: the same place rebuilt with a visitor on the far lawn)
    brain.setMap(mapFor('env-meadow', 2).map);
    let tended = false;
    for (let t = 0; t < 20 && !tended; t += 1 / 30) {
      const f = brain.update(1 / 30, input);
      if (f.activity === spot.activity && f.spot === TEND_SPOT) tended = true;
      expect(f.spot).toBe(TEND_SPOT);
    }
    expect(tended).toBe(true);
    // and once it is there, a rebuild (the plant popping into its new stage) lets it finish
    brain.setMap(mapFor('env-meadow', 2).map);
    const f = brain.update(1 / 30, input);
    expect([f.state, f.spot]).toEqual(['activity', TEND_SPOT]);
  });

  it('the wander brain walks there with `visit`, tends the plant (its gesture), then goes home', () => {
    const { map, plants } = mapFor('env-meadow', 2);
    const brain = new WanderBrain(map, 2, 7);
    const spot = tendSpot(map, plants[0]!)!;
    expect(brain.visit(spot)).toBe(true);
    const input: WanderInput = { want: 'roam', busy: false, faceHeading: 0, night: 0 };
    let tended = -1;
    let home = -1;
    for (let t = 0; t < 40; t += 1 / 30) {
      const f = brain.update(1 / 30, input);
      if (tended < 0 && f.activity === spot.activity && f.spot === TEND_SPOT) {
        tended = t;
        expect(Math.hypot(f.x - spot.x, f.z - spot.z)).toBeLessThan(0.02);
      }
      if (tended >= 0 && f.atHome && f.state === 'rest') {
        home = t;
        break;
      }
    }
    expect(tended).toBeGreaterThan(0);
    expect(tended).toBeLessThan(15);
    expect(home).toBeGreaterThan(tended);
  });
});
