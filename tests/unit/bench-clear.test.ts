/**
 * b6 (world): the garden bench and what grows round it. The bush behind the bench used to push through its backrest
 * (the owner's screenshot from Home); it now stands further back on the rim, a size smaller. These pin it:
 * - every bush's footprint (measured from its built leaves at its scale, the lumps and the outline included) keeps
 *   clear of every bench style's footprint (garden bench, log bench, painted bench, swing seat), with air to spare;
 * - the reach the walk map and the finds keep from each bush is what that bush really reaches;
 * - every season's dressing (the bushes' blossoms and leafy tops, the tulips, sunflowers, tall grass, leaf pile and
 *   pumpkin in the nook at the bench's left end, winter's snow) stays out of every style's footprint, apart from the
 *   litter lying on the lawn under the seat and the crowns high over it;
 * - the owl and the songbird that perch on the bench, and the finds tucked round it, keep clear of the bushes.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DECOR_BUILDERS } from '@/game/world/decor';
import { buildBush } from '@/game/world/foliage';
import { groundHeight } from '@/game/world/island';
import { INK } from '@/game/world/kit';
import { BENCH, BUSH_REACH, BUSHES, SNOWMAN } from '@/game/world/layout';
import { SeasonalWorld } from '@/game/world/seasonDressing';
import { buildWinterDressing } from '@/game/world/atmosphere';
import { buildMeadowTrees } from '@/game/world/places';
import { VISITOR_SPOTS } from '@/game/world/visitors';
import { FIND_SPOTS } from '@/game/world/findSpots';
import type { Season } from '@/game/world/seasons';

/** An outline's widest reach on screen (kit.ts: a shell grows up to 2.1× its width with distance). */
const INK_MAX = INK.prop * 2.1;
/** The air every bush keeps from every bench style (world units, outline to outline). */
const AIR = 0.05;
/** The lawn's litter (fallen petals and leaves resting on the blades) lies at most this high; the seat is at 0.19. */
const LITTER = 0.13;

/** A world point in the bench's own frame (x along the seat, z out of its front), as decor.ts places every style. */
function benchLocal(x: number, z: number): { x: number; z: number } {
  const dx = x - BENCH.x;
  const dz = z - BENCH.z;
  const c = Math.cos(BENCH.rot);
  const s = Math.sin(BENCH.rot);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

interface Footprint {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  top: number;
}

/** Each bench style's footprint in its own frame (from its built parts), grown by its outline. */
const BENCHES: Record<string, Footprint> = Object.fromEntries(
  Object.entries(DECOR_BUILDERS.benches).map(([id, build]) => {
    const f: Footprint = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, top: 0 };
    for (const g of build()) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i += 1) {
        f.x0 = Math.min(f.x0, p.getX(i));
        f.x1 = Math.max(f.x1, p.getX(i));
        f.z0 = Math.min(f.z0, p.getZ(i));
        f.z1 = Math.max(f.z1, p.getZ(i));
        f.top = Math.max(f.top, p.getY(i));
      }
      g.dispose();
    }
    return [id, { x0: f.x0 - INK_MAX, x1: f.x1 + INK_MAX, z0: f.z0 - INK_MAX, z1: f.z1 + INK_MAX, top: f.top + INK_MAX }];
  }),
);

/** How far a world point (x, z) is outside a style's footprint (0 inside). */
function gapTo(f: Footprint, x: number, z: number): number {
  const l = benchLocal(x, z);
  return Math.hypot(Math.max(0, f.x0 - l.x, l.x - f.x1), Math.max(0, f.z0 - l.z, l.z - f.z1));
}

/** Every vertex of a bush as the director places it (world), and its reach on the ground from its middle. */
function builtBush(i: number): { points: THREE.Vector3[]; reach: number } {
  const [x, z, s] = BUSHES[i]!;
  const g = buildBush(30 + i);
  g.position.set(x, groundHeight(x, z), z);
  g.scale.setScalar(s);
  g.updateMatrixWorld(true);
  const points: THREE.Vector3[] = [];
  let reach = 0;
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || m.userData.kitInk) return;
    const p = m.geometry.getAttribute('position');
    for (let k = 0; k < p.count; k += 1) {
      const v = new THREE.Vector3().fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld);
      points.push(v);
      reach = Math.max(reach, Math.hypot(v.x - x, v.z - z));
    }
  });
  // (its outline, at its scale)
  return { points, reach: reach + INK_MAX * s };
}

describe('the garden bench and the bushes round it (b6)', () => {
  it('measures six bench styles, each a little under 0.8 wide and 0.4 deep', () => {
    // (b11: the decor sets' driftwood and toadstool benches)
    expect(Object.keys(BENCHES).sort()).toEqual(['bench-classic', 'bench-driftwood', 'bench-log', 'bench-painted', 'bench-swing', 'bench-toadstool']);
    for (const [id, f] of Object.entries(BENCHES)) {
      expect(f.x1 - f.x0, id).toBeLessThan(0.8);
      expect(f.z1 - f.z0, id).toBeLessThan(0.4);
    }
  });

  it('keeps every bush, its lumps and outline included, clear of every bench style with air to spare', () => {
    const gaps: string[] = [];
    BUSHES.forEach(([x, z], i) => {
      const { points, reach } = builtBush(i);
      for (const [id, f] of Object.entries(BENCHES)) {
        // the bush's round footprint (its reach about its middle) against the style's footprint
        expect(gapTo(f, x, z) - reach, `bush ${i} (reach ${reach.toFixed(3)}) vs ${id}`).toBeGreaterThanOrEqual(AIR);
        // and every leaf and bloom of it, one by one (the outline grows each one by at most INK_MAX at its scale)
        let least = Infinity;
        for (const v of points) least = Math.min(least, gapTo(f, v.x, v.z) - INK_MAX * BUSHES[i]![2]);
        if (least < AIR) gaps.push(`bush ${i} vs ${id}: ${least.toFixed(3)}`);
      }
    });
    expect(gaps).toEqual([]);
    // the one behind the bench (it used to stand 0.47 from the bench's middle, through the backrest's right end)
    const [bx, bz] = BUSHES[2]!;
    expect(Math.hypot(bx - BENCH.x, bz - BENCH.z)).toBeGreaterThan(0.7);
    expect(benchLocal(bx, bz).z, 'behind the bench').toBeLessThan(BENCHES['bench-classic']!.z0);
  });

  it('gives the walk map and the finds each bush’s real reach on the ground', () => {
    BUSHES.forEach((_, i) => {
      const { reach } = builtBush(i);
      const leaves = reach - INK_MAX * BUSHES[i]![2];
      expect(BUSH_REACH[i], `bush ${i}`).toBeGreaterThanOrEqual(leaves);
      expect(BUSH_REACH[i], `bush ${i}`).toBeLessThan(leaves + 0.03);
    });
  });

  it('keeps every season’s dressing out of every bench style, apart from litter on the lawn and the crowns overhead', () => {
    const sw = new SeasonalWorld({ puffCrown: null, blossomCrown: null });
    const fall = { setFall: () => undefined };
    const sets: [string, THREE.BufferGeometry][] = [];
    for (const season of ['spring', 'summer', 'autumn'] as Season[]) {
      sw.update(0, season, { reduced: false, fall: false, atmosphere: fall as never });
      expect(sw.mesh.visible, season).toBe(true);
      sets.push([season, sw.mesh.geometry]);
    }
    // winter: snow on the meadow's crowns (the big tree's hangs over the bench), the snowman and the drifts
    const crowns: THREE.Mesh[] = [];
    const trees = new THREE.Group();
    trees.add(...buildMeadowTrees());
    trees.updateMatrixWorld(true);
    trees.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o.name === 'crown') crowns.push(o as THREE.Mesh);
    });
    expect(crowns.length).toBe(2);
    sets.push(['winter', buildWinterDressing({ crowns, pineTiers: [], roof: null, snowman: SNOWMAN }).mesh.geometry]);
    const hits: string[] = [];
    for (const [season, geo] of sets) {
      const p = geo.getAttribute('position');
      let near = 0;
      for (let i = 0; i < p.count; i += 1) {
        const x = p.getX(i);
        const z = p.getZ(i);
        if (Math.hypot(x - BENCH.x, z - BENCH.z) > 1.2) continue;
        near += 1;
        const up = p.getY(i) - groundHeight(x, z);
        for (const [id, f] of Object.entries(BENCHES)) {
          if (up <= LITTER || up >= f.top + 0.05) continue;
          if (gapTo(f, x, z) < 0.02) hits.push(`${season} at ${x.toFixed(2)},${z.toFixed(2)} (${up.toFixed(2)} up) in ${id}`);
        }
      }
      // (each season does dress the bench's corner: the nook, the bush behind it, the litter or the big tree's snow)
      expect(near, season).toBeGreaterThan(0);
    }
    expect(hits.slice(0, 12)).toEqual([]);
  });

  it('keeps the birds on the bench and the finds round it clear of the bushes', () => {
    const near = [VISITOR_SPOTS.owl, VISITOR_SPOTS.songbird, FIND_SPOTS.button, FIND_SPOTS.spool, FIND_SPOTS.whistle];
    for (const s of near) {
      BUSHES.forEach(([x, z], i) => expect(Math.hypot(s.x - x, s.z - z), `bush ${i} vs ${s.x},${s.z}`).toBeGreaterThan(BUSH_REACH[i]! + 0.1));
    }
  });
});
