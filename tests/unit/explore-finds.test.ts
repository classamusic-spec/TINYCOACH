/**
 * Explore (flavor pass): finds on the island. Every find has a fixed spot in its area; no stroll ever passes through
 * one (a walk-map sweep for every form's body in every place); spots keep clear of everything else on the island
 * (plants in every place's nudge, decor slots, the path, the pond, the cottage, the mailbox and lantern, the week bed,
 * the season corners and drifts, the year trees, visitors, the fence, the islets' bridges, the pond's stones and lily
 * pads, every place's own pieces) and of each other. The layer: one merged mesh, light models that fit their spots,
 * grow-in on arrival (a fade under reduced motion), the "Show me where" resolver, seeds that sprout by days showed up
 * and never un-sprout, and placing derived from the finds themselves (the same in every tab, after a reload, and for a
 * save from before finds stood on the island).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { emptyFinds, FIND_AREA, FIND_IDS, findOrder, isSeedFind, sproutStage, SPROUT_STAGES, type FindId } from '@/game/rules/finds';
import { buildFind, FindLayer } from '@/game/world/finds';
import { FIND_FOCUS_R } from '@/game/world/findSpots';
import { resolveFocus } from '@/game/scene/islandFocus';
import { findsInput } from '@/game/scene/findsBridge';
import { FINDS_PERSIST, FINDS_STORE_KEY, pickFindsData, useFinds } from '@/stores/findsStore';
import { useProgress } from '@/stores/progressStore';
import { FIND_SPOTS, FIND_SPOTS_IN, findSpotIn, type FindSpot } from '@/game/world/findSpots';
import { BENCH, BUSH_REACH, BUSHES, GROVE, HOUSE, ISLAND_R, LANTERN, MAILBOX, SEASON_NOOK, SNOWMAN, TOADSTOOLS, TREE_A, TREE_B, pathDistance } from '@/game/world/layout';
import { DECOR_RESERVED, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { DRIFTS } from '@/game/world/atmosphere';
import { inBedFootprint } from '@/game/world/weeklyBed';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { buildCottage, buildPond } from '@/game/world/props';
import { buildMushrooms } from '@/game/world/foliage';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { bridgeEnds, ISLET_SLOTS } from '@/game/world/islets';
import { FROG_PADS, VISITOR_ROAM, VISITOR_SPOTS } from '@/game/world/visitors';
import { buildWalkMap, cottageShown, isRealm, pondGap, walkable, type Piece } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';

// (b11: and the Supporter pack's island themes)
const ENVS = ['env-meadow', 'env-moonlight', 'env-greenhouse', 'env-woodland', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'];

/** Every place's own pieces, the meadow's trees and the cottage, measured from their meshes (as the director does). */
const placePieces: Record<string, Piece[]> = (() => {
  const out: Record<string, Piece[]> = { 'env-meadow': [] };
  const places = buildPlaces();
  for (const [id, g] of Object.entries(places.groups)) out[id] = measurePieces(g, id);
  for (const r of buildRealms()) out[r.id] = measurePieces(r.group, r.id);
  return out;
})();
const treePieces = (() => {
  const g = new THREE.Group();
  g.add(...buildMeadowTrees());
  return measurePieces(g, 'tree');
})();
const cottagePiece = measurePiece(buildCottage().group, 'cottage')!;
const scenery = (env: string): Piece[] => [...(isRealm(env) ? [] : treePieces), ...(cottageShown(env) ? [cottagePiece] : []), ...(placePieces[env] ?? [])];

/** The pond's rim stones, lily pads and reeds, from the built pond. */
const pondBits = (() => {
  const g = buildPond();
  const stones: { x: number; z: number; r: number }[] = [];
  const pads: { x: number; z: number; r: number }[] = [];
  const reeds: { x: number; z: number }[] = [];
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  g.children.forEach((o) => {
    const inst = o as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      for (let i = 0; i < inst.count; i += 1) {
        inst.getMatrixAt(i, m);
        m.decompose(p, q, s);
        stones.push({ x: p.x, z: p.z, r: Math.max(s.x, s.z) });
      }
    } else if ((o as THREE.Mesh).isMesh && (o as THREE.Mesh).geometry.type === 'CircleGeometry' && o.position.y > -0.03) {
      const geo = (o as THREE.Mesh).geometry as THREE.CircleGeometry;
      pads.push({ x: o.position.x, z: o.position.z, r: geo.parameters.radius });
    } else if (o.type === 'Group' && o.children.length === 2) {
      reeds.push({ x: o.position.x, z: o.position.z });
    }
  });
  return { stones, pads, reeds };
})();

/** The toadstools' stems (world x/z, stem radius). */
const stems = (() => {
  const g = buildMushrooms(5);
  return g.children.map((m) => ({ x: TOADSTOOLS.x + m.position.x * m.scale.x, z: TOADSTOOLS.z + m.position.z * m.scale.z, r: 0.06 }));
})();

/** Every find at its spot in a place (a place's own pieces may move a few: FIND_SPOTS_IN). */
const each = (env: string, fn: (id: FindId, s: FindSpot) => void) => {
  for (const id of FIND_IDS) fn(id, findSpotIn(id, env));
};

describe('finds on the island: spots', () => {
  it('give every find one spot, on the island, in the area its card names', () => {
    expect(Object.keys(FIND_SPOTS).sort()).toEqual([...FIND_IDS].sort());
    const landmark: Record<string, [number, number, number]> = {
      toadstools: [TOADSTOOLS.x, TOADSTOOLS.z, 0.27],
      bench: [BENCH.x, BENCH.z, 0.45],
      mailbox: [MAILBOX.x, MAILBOX.z, 0.17],
      lantern: [LANTERN.x, LANTERN.z, 0.27],
      'big-tree': [TREE_A.x, TREE_A.z, 0.4],
      'blossom-tree': [TREE_B.x, TREE_B.z, 0.4],
    };
    for (const env of ENVS) each(env, (id, s) => {
      expect(Math.hypot(s.x, s.z), id).toBeLessThan(ISLAND_R - 0.12);
      const area = FIND_AREA[id];
      const l = landmark[area];
      // (the trees' finds are under them where the meadow's trees stand; in a realm "at the back of the island")
      const treeless = (area === 'big-tree' || area === 'blossom-tree') && isRealm(env);
      if (l && !treeless) expect(Math.hypot(s.x - l[0], s.z - l[1]), `${id} in ${area} (${env})`).toBeLessThan(l[2]);
      if (area === 'pond') expect(pondGap(s.x, s.z), id).toBeLessThan(0.1);
      if (area === 'reeds') expect(pondGap(s.x, s.z), id).toBeLessThan(0.2);
      if (area === 'pond-water') expect(pondGap(s.x, s.z), id).toBeLessThan(-0.15);
      if (area === 'stones') expect(pathDistance(s.x, s.z), id).toBeLessThan(0.65);
      if (area === 'fence') expect(Math.hypot(s.x, s.z), id).toBeGreaterThan(3.08);
      if (area === 'far-side') expect(s.z, id).toBeLessThan(-2.0);
      // (in a realm the trees' finds are "at the back of the island")
      if (area === 'big-tree' || area === 'blossom-tree') expect(s.z, `${id} in ${env}`).toBeLessThan(-1.15);
    });
    // a place moves only the finds its own pieces stand on, and not far
    for (const [env, moved] of Object.entries(FIND_SPOTS_IN)) {
      expect(ENVS).toContain(env);
      for (const [id, [x, z]] of Object.entries(moved) as [FindId, readonly [number, number]][]) {
        // (along the back rim a sapling may move further: it is still on the far side)
        expect(Math.hypot(x - FIND_SPOTS[id].x, z - FIND_SPOTS[id].z), `${id} in ${env}`).toBeLessThan(FIND_AREA[id] === 'far-side' ? 2.0 : 0.9);
      }
    }
  });

  it('are never walked through: no form, in any place, can stand within its body of a find', () => {
    const bad: string[] = [];
    for (const env of ENVS) {
      for (const stage of [1, 2, 3, 4, 5]) {
        const g = gaitFor(stage);
        // (the fewest obstacles: no visitors, decor, plants, season props or year trees, which only take room away)
        const map = buildWalkMap({ env, pieces: scenery(env), body: g.body, crown: g.crown });
        each(env, (id, s) => {
          if (s.float) return; // (the pond itself keeps everyone out)
          const reach = map.body + s.r;
          for (let dx = -reach; dx <= reach; dx += 0.02) {
            for (let dz = -reach; dz <= reach; dz += 0.02) {
              if (dx * dx + dz * dz > reach * reach) continue;
              if (walkable(map, s.x + dx, s.z + dz)) {
                bad.push(`${id} in ${env} (stage ${stage}) from ${(s.x + dx).toFixed(2)},${(s.z + dz).toFixed(2)}`);
                return;
              }
            }
          }
        });
      }
    }
    expect(bad).toEqual([]);
  });

  it('keep clear of everything else on the island', () => {
    const bad: string[] = [];
    const clear = (id: string, what: string, d: number, need: number) => {
      if (d < need) bad.push(`${id} vs ${what}: ${d.toFixed(3)} < ${need.toFixed(3)}`);
    };
    for (const env of ENVS) each(env, (id, s) => {
      const area = FIND_AREA[id];
      // plants, at their spot in this place (a place's pieces nudge them along the ring)
      PLANT_SPOTS.forEach((_, k) => {
        const p = placeSpot(k, placePieces[env]);
        clear(id, `plant ${k} in ${env}`, Math.hypot(s.x - p.x, s.z - p.z), 0.2 + s.r + 0.04);
      });
      for (const d of DECOR_RESERVED) clear(id, 'a decor slot', Math.hypot(s.x - d.x, s.z - d.z), d.r + s.r);
      if (area !== 'pond-water') {
        clear(id, 'the path', pathDistance(s.x, s.z), 0.3 + s.r);
        clear(id, 'the water', pondGap(s.x, s.z), Math.min(0.02, s.r));
      } else {
        clear(id, 'the pond edge', -pondGap(s.x, s.z), s.r + 0.12);
        for (const pad of pondBits.pads) clear(id, 'a lily pad', Math.hypot(s.x - pad.x, s.z - pad.z), pad.r + s.r + 0.02);
        for (const [fx, fz] of FROG_PADS) clear(id, 'the frog', Math.hypot(s.x - (VISITOR_SPOTS.frog.x + fx), s.z - (VISITOR_SPOTS.frog.z + fz)), 0.12 + s.r + 0.05);
      }
      clear(id, 'the cottage', Math.hypot(s.x - HOUSE.x, s.z - HOUSE.z), cottagePiece.r + s.r);
      clear(id, 'the week bed', inBedFootprint(s.x, s.z, s.r + 0.03) ? 0 : 1, 1);
      if (area !== 'mailbox') clear(id, 'the mailbox', Math.hypot(s.x - MAILBOX.x, s.z - MAILBOX.z), 0.3 + s.r);
      else clear(id, 'the mailbox post', Math.hypot(s.x - MAILBOX.x, s.z - MAILBOX.z), 0.056 + s.r);
      if (area !== 'lantern') clear(id, 'the lantern', Math.hypot(s.x - LANTERN.x, s.z - LANTERN.z), 0.27 + s.r);
      else clear(id, 'the lantern post', Math.hypot(s.x - LANTERN.x, s.z - LANTERN.z), 0.09 + s.r);
      if (area !== 'bench') clear(id, 'the bench', Math.hypot(s.x - BENCH.x, s.z - BENCH.z), 0.35 + s.r);
      if (area !== 'toadstools') clear(id, 'the toadstools', Math.hypot(s.x - TOADSTOOLS.x, s.z - TOADSTOOLS.z), 0.27 + s.r);
      for (const st of stems) clear(id, 'a toadstool stem', Math.hypot(s.x - st.x, s.z - st.z), st.r + s.r);
      clear(id, 'the season corner by the door', Math.hypot(s.x - SNOWMAN.x, s.z - SNOWMAN.z), 0.32 + s.r);
      clear(id, 'the season nook', Math.hypot(s.x - SEASON_NOOK.x, s.z - SEASON_NOOK.z), 0.28 + s.r);
      for (const [x, z, r] of DRIFTS) clear(id, `a drift at ${x},${z}`, Math.hypot(s.x - x, s.z - z), r + s.r);
      for (const g of GROVE) clear(id, 'a year tree', Math.hypot(s.x - g.x, s.z - g.z), 0.17 + s.r + 0.05);
      BUSHES.forEach(([x, z], i) => clear(id, `bush ${i}`, Math.hypot(s.x - x, s.z - z), BUSH_REACH[i]! + s.r));
      for (const [v, p] of Object.entries(VISITOR_SPOTS)) {
        if (v === 'owl' || v === 'songbird' || v === 'frog') continue; // perched on the bench, or in the pond
        clear(id, `the ${v}`, Math.hypot(s.x - p.x, s.z - p.z), VISITOR_ROAM[v as keyof typeof VISITOR_ROAM] + 0.13 + s.r);
      }
      // the fence's pickets (r 3.02–3.05 on the right rim)
      const a = Math.atan2(s.z, s.x);
      if (a > -0.2 && a < 0.74) clear(id, 'the fence', Math.abs(Math.hypot(s.x, s.z) - 3.04), 0.06 + s.r);
      // the islets' bridges in this place
      for (const slot of ISLET_SLOTS) {
        const { a: end } = bridgeEnds(slot, placePieces[env]);
        clear(id, `a bridge in ${env}`, Math.hypot(s.x - end.x, s.z - end.z), 0.35 + s.r);
      }
      // the pond's rim stones and reeds
      // (rim stones are low: a find may rest against one)
      for (const st of pondBits.stones) clear(id, 'a rim stone', Math.hypot(s.x - st.x, s.z - st.z), st.r * 0.75 + s.r * 0.5);
      for (const rd of pondBits.reeds) clear(id, 'a reed', Math.hypot(s.x - rd.x, s.z - rd.z), 0.03 + s.r);
      // this place's own pieces (pines, giant blooms, crystals, gems) and, where they stand, the trees and cottage
      for (const p of scenery(env)) if (p.tag !== 'cottage') clear(id, `${p.tag ?? 'a piece'} in ${env}`, Math.hypot(s.x - p.x, s.z - p.z), p.r + s.r);
    });
    // and each other, in every place
    for (const env of ENVS) {
      for (let i = 0; i < FIND_IDS.length; i += 1) {
        for (let j = i + 1; j < FIND_IDS.length; j += 1) {
          const a = findSpotIn(FIND_IDS[i]!, env);
          const b = findSpotIn(FIND_IDS[j]!, env);
          if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r + 0.015) bad.push(`${FIND_IDS[i]} vs ${FIND_IDS[j]} in ${env}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});

/* ------------------------------------------------------------------ the 3D layer */

describe('finds on the island: the layer', () => {
  const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;

  it('every model fits its spot’s footprint and stays light (seeds grown included)', () => {
    let total = 0;
    for (const id of FIND_IDS) {
      for (const stage of isSeedFind(id) ? [0, 1, 2, 3] : [0]) {
        const g = buildFind({ id, stage }, 0, 0, 0, false, false);
        const p = g.getAttribute('position');
        let reach = 0;
        for (let i = 0; i < p.count; i += 1) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
        expect(reach, `${id} at stage ${stage}`).toBeLessThanOrEqual(FIND_SPOTS[id].r);
        expect(tris(g), `${id} at stage ${stage}`).toBeLessThanOrEqual(isSeedFind(id) ? 700 : 420);
        if (stage === (isSeedFind(id) ? 3 : 0)) total += tris(g);
        g.dispose();
      }
    }
    // (arc batch: 52 finds — the first 36 and the seasons' 16 — in the same one merged mesh: measured 8,180)
    expect(total).toBeLessThanOrEqual(8500);
  });

  it('is one merged mesh with one shadow, rebuilt only when what it shows changes', () => {
    const layer = new FindLayer();
    expect(layer.mesh.isMesh).toBe(true);
    expect(layer.mesh.castShadow).toBe(true);
    expect(layer.mesh.visible).toBe(false);
    const all = FIND_IDS.map((id) => ({ id, stage: isSeedFind(id) ? 3 : 0 }));
    layer.set(all, 'env-meadow', false);
    expect(layer.mesh.visible).toBe(true);
    const v = layer.version;
    layer.set([...all], 'env-meadow', false); // same finds, a new array: no rebuild
    expect(layer.version).toBe(v);
    layer.set(all, 'env-blossom', false); // another place: rebuilt (a few finds stand elsewhere there)
    expect(layer.version).toBe(v + 1);
    const duck = layer.info().find((f) => f.id === 'rubber-duck')!;
    expect(duck.y).toBeLessThan(0); // on the water
    layer.dispose();
  });

  it('a find that arrives grows in (fades in under reduced motion); on first sight everything is simply there', () => {
    const layer = new FindLayer();
    const u = (layer as unknown as { uniforms: { uNewK: { value: number }; uNewShow: { value: number } } }).uniforms;
    layer.set([{ id: 'conker' }], 'env-meadow', false);
    expect(u.uNewK.value).toBe(1);
    layer.set([{ id: 'conker' }, { id: 'button' }], 'env-meadow', false);
    expect(u.uNewK.value).toBeLessThan(0.01);
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, false);
    expect(u.uNewK.value).toBe(1);
    layer.set([{ id: 'conker' }, { id: 'button' }, { id: 'thimble' }], 'env-meadow', true);
    expect(u.uNewK.value).toBe(1);
    expect(u.uNewShow.value).toBe(0);
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, true);
    expect(u.uNewShow.value).toBe(1);
    // a seed's new stage grows in too
    layer.set([{ id: 'conker' }, { id: 'button' }, { id: 'thimble' }, { id: 'maple-key', stage: 1 }], 'env-meadow', false);
    for (let i = 0; i < 20; i += 1) layer.update(0.1, 0, false);
    layer.set([{ id: 'conker' }, { id: 'button' }, { id: 'thimble' }, { id: 'maple-key', stage: 2 }], 'env-meadow', false);
    expect(u.uNewK.value).toBeLessThan(0.01);
    layer.dispose();
  });

  it('answers "Show me where" (shared contract 4) with the find’s spot in the place shown', () => {
    const layer = new FindLayer();
    layer.set([{ id: 'acorn-cap' }], 'env-meadow', false);
    // (lead: the target also carries the find's own base height, for its sparkles and a floating find's framing)
    expect(resolveFocus({ kind: 'find', id: 'acorn-cap' })).toMatchObject({ x: FIND_SPOTS['acorn-cap'].x, z: FIND_SPOTS['acorn-cap'].z, r: FIND_FOCUS_R });
    expect(resolveFocus({ kind: 'find', id: 'acorn-cap' })!.y).toBeTypeOf('number');
    expect(resolveFocus({ kind: 'find', id: 'rubber-duck' })!.y).toBeCloseTo(-0.033, 3); // floats: the pond's surface
    layer.set([{ id: 'acorn-cap' }], 'env-blossom', false);
    const moved = findSpotIn('acorn-cap', 'env-blossom');
    expect(moved).not.toEqual(FIND_SPOTS['acorn-cap']);
    expect(resolveFocus({ kind: 'find', id: 'acorn-cap' })).toMatchObject({ x: moved.x, z: moved.z });
    expect(resolveFocus({ kind: 'find', id: 'not-a-find' })).toBeNull();
    layer.dispose();
  });
});

describe('finds on the island: seeds and placing', () => {
  it('a seed grows a step after each day showed up (past days only), up to grown, and never back', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-07'];
    expect(sproutStage('2026-12-02', days, '2026-12-02')).toBe(0); // the day it arrived: a seed
    expect(sproutStage('2026-12-02', days, '2026-12-03')).toBe(1); // it arrived on a day showed up
    expect(sproutStage('2026-12-02', days, '2026-12-05')).toBe(2); // (today never counts yet)
    expect(sproutStage('2026-12-02', days, '2026-12-08')).toBe(SPROUT_STAGES);
    expect(sproutStage('2026-12-02', [...days, '2026-12-09', '2026-12-10'], '2026-12-30')).toBe(SPROUT_STAGES);
    // an undone step un-counts today only, which a seed never counted: nothing un-sprouts
    expect(sproutStage('2026-12-02', days.slice(0, -1), '2026-12-07')).toBe(sproutStage('2026-12-02', days, '2026-12-07'));
    expect(sproutStage('', days, '2026-12-08')).toBe(0);
  });

  it('places every find that has been shown, derived from the finds themselves: the same in every tab and after a reload', async () => {
    useProgress.setState({ deckSeed: 'placing', showedUpDays: ['2026-12-01', '2026-12-02'] });
    const first = findOrder('placing').slice(0, 3);
    useFinds.setState({
      ...emptyFinds(),
      since: 1,
      found: first.map((id, i) => ({ id, expeditionId: `trip-${i}`, at: i, dateKey: '2026-12-01' })),
      unseen: [first[2]!],
    });
    const shown = findsInput('2026-12-03');
    expect(shown.map((v) => v.id)).toEqual(first.slice(0, 2)); // the third waits for its card
    expect(findsInput('2026-12-03')).toBe(shown); // memoized: an ordinary frame allocates nothing
    // another tab writes the same finds, and a reload rehydrates them: the island shows exactly the same
    const raw = JSON.stringify({ state: pickFindsData(useFinds.getState()), version: FINDS_PERSIST.version });
    useFinds.setState(emptyFinds());
    localStorage.setItem(FINDS_STORE_KEY, raw);
    await useFinds.persist.rehydrate();
    expect(findsInput('2026-12-03').map((v) => v.id)).toEqual(shown.map((v) => v.id));
  });

  // lead (flavor pass): "Show me where" comes in close and steep; where scenery blocks that view, a find has its own
  it('"Show me where": a close, steep view, with views of their own only for real finds and places', async () => {
    const { FIND_LOOK_IN, FIND_SPOTS: SPOTS } = await import('@/game/world/findSpots');
    const { focusShot } = await import('@/game/scene/focusCamera');
    const THREE = await import('three');
    const aim = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const screen = { x: 0, y: 0 };
    const o = { view: 'garden', portrait: true, band: null, fov: 40 } as const;
    focusShot({ x: -1.17, z: -0.88, r: FIND_FOCUS_R }, o, aim, offset, screen);
    const near = offset.length();
    expect(near).toBeGreaterThanOrEqual(2);
    expect(near).toBeLessThan(3.2); // closer than any plant
    // (b4 r3, moment: framed lower — ≈ 35°, the find and its neighbours fill the shot; a steeper view is taken only where
    // a rock or a prop stands in the way: tests/unit/moment-r3.test.ts)
    expect(Math.asin(offset.y / near)).toBeGreaterThan(0.55);
    expect(Math.asin(offset.y / near)).toBeLessThan(0.7);
    focusShot({ x: -1.17, z: -0.88, r: 0.6 }, o, aim, offset, screen);
    expect(offset.length()).toBeGreaterThanOrEqual(3.2); // a plant-sized frame is unchanged
    for (const [env, looks] of Object.entries(FIND_LOOK_IN)) {
      expect(env).toMatch(/^env-/);
      for (const id of Object.keys(looks)) expect(id in SPOTS).toBe(true);
    }
    expect(findSpotIn('lavender', 'env-prism').look).toEqual({ turn: Math.PI / 2 });
    expect(findSpotIn('lavender', 'env-meadow').look).toBeUndefined();
    expect(findSpotIn('button', 'env-meadow').look).toEqual({ turn: Math.PI });
  });

  it('a save from before finds stood on the island: every find already found is placed, and Mallow says so once', () => {
    const v1 = { found: [{ id: 'conker', expeditionId: 'trip-a', at: 1, dateKey: '2026-11-20' }, { id: 'thimble', expeditionId: 'trip-b', at: 2, dateKey: '2026-11-21' }], unseen: [], since: 1, baseTrips: 0, completeShownOn: null };
    const migrated = FINDS_PERSIST.migrate(v1, 1);
    expect(migrated.islandNote).toBe('due');
    useFinds.setState(migrated);
    expect(findsInput('2026-12-03').map((v) => v.id)).toEqual(['conker', 'thimble']);
    expect(FINDS_PERSIST.migrate({ ...v1, found: [] }, 1).islandNote).toBeNull(); // nothing to say
    // only finds still waiting for their card (which says where each went): nothing to add
    expect(FINDS_PERSIST.migrate({ ...v1, unseen: ['conker', 'thimble'] }, 1).islandNote).toBeNull();
    expect(FINDS_PERSIST.migrate({ ...v1, unseen: ['thimble'] }, 1).islandNote).toBe('due');
    expect(FINDS_PERSIST.migrate({ ...v1, islandNote: null }, 2).islandNote).toBeNull(); // already v2
  });
});
