/**
 * Explore (flavor pass): finds on the island. Every find has a fixed spot in its area; no stroll ever passes through
 * one (a walk-map sweep for every form's body in every place); spots keep clear of everything else on the island
 * (plants in every place's nudge, decor slots, the path, the pond, the cottage, the mailbox and lantern, the week bed,
 * the season corners and drifts, the year trees, visitors, the fence, the islets' bridges, the pond's stones and lily
 * pads, every place's own pieces) and of each other.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FIND_AREA, FIND_IDS, type FindId } from '@/game/rules/finds';
import { FIND_SPOTS, FIND_SPOTS_IN, findSpotIn, type FindSpot } from '@/game/world/findSpots';
import { BENCH, BUSHES, GROVE, HOUSE, ISLAND_R, LANTERN, MAILBOX, SEASON_NOOK, SNOWMAN, TOADSTOOLS, TREE_A, TREE_B, pathDistance } from '@/game/world/layout';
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

const ENVS = ['env-meadow', 'env-moonlight', 'env-greenhouse', 'env-woodland', 'env-blossom', 'env-starbloom', 'env-prism'];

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
      const bushR = [0.53, 0.63, 0.4, 0.47];
      BUSHES.forEach(([x, z], i) => clear(id, `bush ${i}`, Math.hypot(s.x - x, s.z - z), bushR[i]! + s.r));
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
