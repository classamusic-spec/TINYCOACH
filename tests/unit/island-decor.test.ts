/**
 * Island decor (decor engineer, 2026-12): the catalog (sizes, prices, totals, nothing timed), the slot rules, the
 * pet v1 → v2 migration, the framed-set unlock, and the 3D pieces — every bench keeps the visitors' perches, every
 * piece stays in its footprint and clear of the path, the week bed and every place's own scenery, everything placed
 * is still one merged draw, the cottage repaints into its own batch, and the companion's walk map stays valid.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ALL_DECOR, DECOR_ITEMS, DECOR_SECTIONS, FRAME_ITEMS, decorById, decorShowsIn } from '@/features/garden/decorCatalog';
import { CATALOG } from '@/features/garden/catalog';
import {
  framedSetsUnlocked,
  inSlot,
  isDefaultDecor,
  isPlaced,
  LEGACY_LANTERNS,
  migrateDecorV1,
  normalizeDecor,
  placeDecor,
  removeDecor,
  slotOf,
  STYLE_SLOTS,
} from '@/game/rules/decor';
import { POSTCARD_SETS, withoutRiding } from '@/game/rules/postcards';
import { normalizePet, PET_PERSIST, usePet } from '@/stores/petStore';
import { DECOR_BUILDERS, DECOR_SPOTS, DecorLayer, decorWalk, FRAME_SLOTS, underPiece } from '@/game/world/decor';
import { buildCottage, COTTAGE_DOOR_LEAF } from '@/game/world/props';
import { buildRealms } from '@/game/world/realms';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, HOME, isRealm, planPath, walkable, type Piece } from '@/game/world/walkMap';
import { BENCH, BUSHES, HOUSE, LANTERN, MAILBOX, pathDistance, inPond, TOADSTOOLS } from '@/game/world/layout';
import { inBedFootprint } from '@/game/world/weeklyBed';
import { groundHeight } from '@/game/world/island';
import { VISITOR_SPOTS, visitorPlaces } from '@/game/world/visitors';
import { gaitFor } from '@/game/pet/gait';
import { DECOR_STICKERS as LAZY_STICKERS } from '@/design-system/stickers/decorLazy';
import { DECOR_STICKERS } from '@/design-system/stickers/decor';

const PAID = DECOR_ITEMS.filter((i) => i.price > 0);
const ALL_PLACED = [
  'bench-swing',
  'lantern-star',
  'bed-herb',
  'paint-rose',
  'decor-birdbath',
  'decor-blanket',
  'decor-chime',
  'decor-bunting',
  ...FRAME_ITEMS.map((f) => f.id),
];

describe('island decor catalog', () => {
  it('has 16–22 pieces to buy, priced 30–300, about 2,000–2,600 Dewdrops in all, with nothing timed', () => {
    expect(PAID.length).toBeGreaterThanOrEqual(16);
    expect(PAID.length).toBeLessThanOrEqual(22);
    for (const i of PAID) {
      expect(i.price, i.id).toBeGreaterThanOrEqual(30);
      expect(i.price, i.id).toBeLessThanOrEqual(300);
      expect(i.season, i.id).toBeUndefined();
      expect(i.kind).toBe('decor');
    }
    const total = PAID.reduce((n, i) => n + i.price, 0);
    expect(total).toBeGreaterThanOrEqual(2000);
    expect(total).toBeLessThanOrEqual(2600);
    // the shop as it was (hats + places) was 760: decor more than doubles what a daily player can work toward
    const before = CATALOG.filter((i) => i.price > 0).reduce((n, i) => n + i.price, 0);
    expect(total).toBeGreaterThan(before * 2.5);
  });

  it('gives each style slot exactly one free default and a few form gates purely for flavour', () => {
    for (const slot of STYLE_SLOTS) {
      const defaults = DECOR_ITEMS.filter((i) => i.slot === slot && i.isDefault);
      expect(defaults.length, slot).toBe(slot === 'bed' ? 0 : 1);
      for (const d of defaults) {
        expect(d.price).toBe(0);
        expect(isDefaultDecor(d.id)).toBe(true);
      }
    }
    const gated = ALL_DECOR.filter((i) => i.minStage);
    expect(gated.length).toBeGreaterThan(0);
    expect(gated.length).toBeLessThanOrEqual(3);
    for (const g of gated) expect(g.minStage).toBeLessThanOrEqual(5);
  });

  it('has unique ids, a slot that matches the rules, and drawn art for every piece', () => {
    expect(new Set(ALL_DECOR.map((i) => i.id)).size).toBe(ALL_DECOR.length);
    for (const i of ALL_DECOR) {
      expect(slotOf(i.id), i.id).toBe(i.slot);
      expect(normalizeDecor([i.id]), i.id).toEqual(i.isDefault ? [] : [i.id]);
      expect(DECOR_STICKERS[i.sticker], i.sticker).toBeTypeOf('function');
      expect(LAZY_STICKERS[i.sticker], i.sticker).toBeTypeOf('function');
      expect(decorById(i.id)).toBe(i);
      expect(i.description.length).toBeGreaterThan(10);
      // typographic apostrophes only, few exclamation marks
      expect(`${i.name} ${i.description} ${i.where}`).not.toMatch(/'|!/);
    }
    // every section is shown, and every piece is in one
    expect(DECOR_SECTIONS.flatMap((s) => s.items).length).toBe(ALL_DECOR.length);
  });

  it('offers one free framed set per postcard set, hung on the cottage', () => {
    // (arc batch: the seasons' sets have no frame; the cottage wall holds the six form and place sets)
    expect(FRAME_ITEMS.map((f) => f.set)).toEqual(POSTCARD_SETS.filter((s) => !s.season).map((s) => s.id));
    for (const f of FRAME_ITEMS) {
      expect(f.price).toBe(0);
      expect(f.shows).toBe('cottage');
      expect(FRAME_SLOTS[f.id]).toBeDefined();
    }
  });

  it('shows free-standing pieces in every place and cottage pieces wherever the cottage stands', () => {
    const envs = ['env-meadow', 'env-moonlight', 'env-greenhouse', 'env-woodland', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'];
    for (const env of envs) {
      for (const i of ALL_DECOR) expect(decorShowsIn(i, env), `${i.id} in ${env}`).toBe(i.shows === 'everywhere' || cottageShown(env));
    }
    // (b11: the decor sets' seaside and toadstool paints)
    expect(DECOR_ITEMS.filter((i) => i.shows === 'cottage').map((i) => i.slot)).toEqual(['paint', 'paint', 'paint', 'paint', 'paint', 'paint', 'paint', 'decor-chime', 'decor-bunting']);
  });
});

describe('island decor slot rules', () => {
  it('puts every piece in its slot: styles share theirs, extras and frames are their own', () => {
    expect(slotOf('bench-swing')).toBe('bench');
    expect(slotOf('lantern-classic')).toBe('lantern');
    expect(slotOf('bed-tulip')).toBe('bed');
    expect(slotOf('paint-sage')).toBe('paint');
    expect(slotOf('decor-birdbath')).toBe('decor-birdbath');
    expect(slotOf('frame-meadow')).toBe('frame-meadow');
  });

  it('holds one piece per slot; placing a default or removing a piece brings the default back', () => {
    let d: string[] = [];
    expect(inSlot(d, 'bench')).toBe('bench-classic');
    expect(inSlot(d, 'bed')).toBeNull();
    expect(inSlot(d, 'decor-chime')).toBeNull();
    expect(isPlaced(d, 'bench-classic')).toBe(true);
    d = placeDecor(d, 'bench-log');
    d = placeDecor(d, 'bench-swing');
    expect(d).toEqual(['bench-swing']);
    expect(isPlaced(d, 'bench-classic')).toBe(false);
    d = placeDecor(d, 'decor-chime');
    d = placeDecor(d, 'bed-tulip');
    d = placeDecor(d, 'bed-herb');
    expect(d).toEqual(['bench-swing', 'decor-chime', 'bed-herb']);
    d = placeDecor(d, 'bench-classic');
    expect(d).toEqual(['decor-chime', 'bed-herb']);
    expect(inSlot(d, 'bench')).toBe('bench-classic');
    d = removeDecor(d, 'bed-herb');
    expect(inSlot(d, 'bed')).toBeNull();
    // removing a default changes nothing; placing the same piece twice keeps one
    expect(removeDecor(d, 'lantern-classic')).toEqual(d);
    expect(placeDecor(placeDecor(d, 'frame-pond'), 'frame-pond')).toEqual([...d, 'frame-pond']);
  });

  it('shape-checks any saved list: well-formed ids, no defaults, the last piece per slot', () => {
    expect(normalizeDecor(null)).toEqual([]);
    expect(normalizeDecor('bench-swing')).toEqual([]);
    expect(normalizeDecor(['bench-swing', 7, null, '', 'BENCH-LOG', 'bench-classic', '<script>', 'lantern-paper', 'bench-log'])).toEqual(['lantern-paper', 'bench-log']);
    expect(normalizeDecor(Array.from({ length: 200 }, (_, i) => `frame-x${'abcdefghij'[i % 10]}`)).length).toBeLessThanOrEqual(40);
    // idempotent
    const once = normalizeDecor(['decor-chime', 'paint-sky', 'paint-butter']);
    expect(normalizeDecor(once)).toEqual(once);
  });
});

describe('pet v2: island decor', () => {
  const v1 = {
    joy: 3,
    joyUpdatedAt: 1,
    lastCare: {},
    careCount: 0,
    asleep: false,
    wokeAt: 0,
    owned: ['env-meadow', 'decor-lanterns', 'hat-bow'],
    equippedHat: 'hat-bow',
    environment: 'env-woodland',
    decor: ['decor-lanterns'],
  };

  it('moves v1’s always-on lanterns to the lantern slot’s free default, and keeps everything else', () => {
    // v3 (care batch: 'feed' may sit in lastCare) changes no field; decor's v1 → v2 move still runs from v1
    // (b11: v4 adds the look, night look and room; still no decor change)
    expect(PET_PERSIST.version).toBe(4);
    const s = PET_PERSIST.migrate(v1, 1);
    expect(s.decor).toEqual([]);
    expect(s.owned).toEqual(v1.owned);
    expect(s.equippedHat).toBe('hat-bow');
    expect(s.environment).toBe('env-woodland');
    expect(migrateDecorV1([LEGACY_LANTERNS, 'bench-log'])).toEqual(['bench-log']);
    expect(PET_PERSIST.migrate({ ...v1, decor: [] }, 1).decor).toEqual([]);
    expect(PET_PERSIST.migrate({ ...v1, decor: null }, 1).decor).toEqual([]);
    // a v2 save loads as saved
    const v2 = { ...v1, decor: ['bench-swing', 'frame-meadow'] };
    expect(PET_PERSIST.migrate(v2, 2).decor).toEqual(['bench-swing', 'frame-meadow']);
    expect(normalizePet(normalizePet(v2))).toEqual(normalizePet(v2));
  });

  it('starts a new garden with nothing placed and places, swaps and removes through the store', () => {
    usePet.getState().reset();
    const p = usePet.getState();
    expect(p.decor).toEqual([]);
    expect(p.owned).not.toContain(LEGACY_LANTERNS);
    p.placeDecor('lantern-paper');
    p.placeDecor('lantern-star');
    expect(usePet.getState().decor).toEqual(['lantern-star']);
    p.toggleDecor('lantern-star');
    expect(usePet.getState().decor).toEqual([]);
    p.toggleDecor('decor-blanket');
    p.removeDecor('decor-blanket');
    expect(usePet.getState().decor).toEqual([]);
    p.toggleDecor('lantern-classic');
    expect(usePet.getState().decor).toEqual([]);
  });
});

describe('framed sets', () => {
  const meadow = POSTCARD_SETS.find((s) => s.id === 'meadow')!.cardIds;

  it('offers a frame only for a complete set, counting repeats once', () => {
    expect(framedSetsUnlocked([])).toEqual([]);
    expect(framedSetsUnlocked(meadow.slice(1))).toEqual([]);
    expect(framedSetsUnlocked([...meadow, meadow[0]!, 'pc-unknown'])).toEqual(['frame-meadow']);
    const everything = POSTCARD_SETS.flatMap((s) => s.cardIds);
    expect(framedSetsUnlocked(everything)).toEqual(FRAME_ITEMS.map((f) => f.id));
  });

  it('waits for a postcard still riding home in a packed bag', () => {
    const at = '2026-12-01T09:00:00.000Z';
    const album = meadow.map((id) => ({ id, at, dateKey: '2026-12-01' }));
    const riding = meadow.at(-1)!;
    expect(framedSetsUnlocked(withoutRiding(album, riding).map((p) => p.id))).toEqual([]);
    expect(framedSetsUnlocked(withoutRiding(album, null).map((p) => p.id))).toEqual(['frame-meadow']);
  });
});

// ------------------------------------------------------------------ 3D

/** World-space vertices of a list of geometries. */
function* verts(geos: THREE.BufferGeometry[]) {
  const v = new THREE.Vector3();
  for (const g of geos) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i += 1) yield v.fromBufferAttribute(p, i);
  }
}

describe('island decor in 3D', () => {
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

  it('keeps every bench inside the bench’s footprint, with the owl’s seat and the songbird’s perch where they were', () => {
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    for (const [id, build] of Object.entries(DECOR_BUILDERS.benches)) {
      const geos = build();
      let reach = 0;
      for (const v of verts(geos)) if (v.y < 0.75) reach = Math.max(reach, Math.hypot(v.x, v.z));
      expect(reach, id).toBeLessThanOrEqual(0.355);
      const mesh = new THREE.Mesh(mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)))!, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      // the owl sits at lx −0.19 on the seat (visitors.ts puts it at 0.222)
      ray.set(new THREE.Vector3(-0.19, 0.3, 0), down);
      const seat = ray.intersectObject(mesh)[0]?.point.y ?? -1;
      expect(seat, `${id} seat`).toBeGreaterThan(0.205);
      expect(seat, `${id} seat`).toBeLessThan(0.24);
      // the songbird hops along the backrest's top around lx 0.2 (0.405), under the swing's beam
      ray.set(new THREE.Vector3(0.2, 0.6, -0.135), down);
      const back = ray.intersectObject(mesh)[0]?.point.y ?? -1;
      expect(back, `${id} backrest`).toBeGreaterThan(0.385);
      expect(back, `${id} backrest`).toBeLessThan(0.425);
    }
  });

  it('keeps every lantern inside the old lantern’s reach and height, each with one glowing part', () => {
    for (const [id, build] of Object.entries(DECOR_BUILDERS.lamps)) {
      const lamp = build();
      let reach = 0;
      let top = 0;
      for (const v of verts([...lamp.kit, lamp.glass])) {
        reach = Math.max(reach, Math.hypot(v.x, v.z));
        top = Math.max(top, v.y);
      }
      expect(reach, id).toBeLessThanOrEqual(0.27);
      expect(top, id).toBeLessThanOrEqual(0.815);
      expect(lamp.glass.getAttribute('position').count, id).toBeGreaterThan(0);
      expect(Math.hypot(lamp.glow[0], lamp.glow[2]), id).toBeLessThanOrEqual(0.27);
    }
  });

  it('keeps the beds, the birdbath and the blanket in their spots, clear of the path, the pond, the week bed and the fixed props', () => {
    const at = (s: { x: number; z: number; yaw: number }) =>
      new THREE.Matrix4().compose(new THREE.Vector3(s.x, groundHeight(s.x, s.z), s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw), new THREE.Vector3(1, 1, 1));
    const pieces: [string, THREE.BufferGeometry[], { x: number; z: number }][] = [
      ...Object.entries(DECOR_BUILDERS.beds).map(([id, b]) => [id, b().map((g) => g.applyMatrix4(at(DECOR_SPOTS.bed))), DECOR_SPOTS.bed] as [string, THREE.BufferGeometry[], { x: number; z: number }]),
      ['decor-birdbath', DECOR_BUILDERS.extras['decor-birdbath']!(), DECOR_SPOTS.birdbath],
      ['decor-blanket', DECOR_BUILDERS.extras['decor-blanket']!(), DECOR_SPOTS.blanket],
    ];
    const fixed: [string, number, number, number][] = [
      ...BUSHES.map(([x, z], i) => [`bush-${i}`, x, z, 0.4] as [string, number, number, number]),
      ['mailbox', MAILBOX.x, MAILBOX.z, 0.17],
      ['lantern', LANTERN.x, LANTERN.z, 0.27],
      ['bench', BENCH.x, BENCH.z, 0.35],
      ['toadstools', TOADSTOOLS.x, TOADSTOOLS.z, 0.27],
      ...Object.entries(VISITOR_SPOTS).map(([id, s]) => [`visitor-${id}`, s.x, s.z, 0.12] as [string, number, number, number]),
    ];
    for (const [id, geos, spot] of pieces) {
      let reach = 0;
      for (const v of verts(geos)) {
        reach = Math.max(reach, Math.hypot(v.x - spot.x, v.z - spot.z));
        expect(pathDistance(v.x, v.z), `${id} on the path`).toBeGreaterThan(0.3);
        expect(inPond(v.x, v.z, 0.1), `${id} in the pond`).toBe(false);
        expect(inBedFootprint(v.x, v.z), `${id} in the week bed`).toBe(false);
        expect(Math.hypot(v.x, v.z), `${id} off the island`).toBeLessThan(3.3);
        for (const [what, x, z, r] of fixed) expect(Math.hypot(v.x - x, v.z - z), `${id} in ${what}`).toBeGreaterThan(r);
      }
      expect(reach, id).toBeLessThanOrEqual(0.4);
    }
  });

  it('never stands a free-standing piece in another place’s scenery (realm blooms, crystals, gems, pines, toadstools)', () => {
    const scenery: Piece[] = [];
    for (const g of Object.values(buildPlaces().groups)) scenery.push(...measurePieces(g));
    for (const r of buildRealms()) scenery.push(...measurePieces(r.group));
    const at = (s: { x: number; z: number; yaw: number }) =>
      new THREE.Matrix4().compose(new THREE.Vector3(s.x, groundHeight(s.x, s.z), s.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw), new THREE.Vector3(1, 1, 1));
    const pieces: [string, THREE.BufferGeometry[]][] = [
      ...Object.entries(DECOR_BUILDERS.beds).map(([id, b]) => [id, b().map((g) => g.applyMatrix4(at(DECOR_SPOTS.bed)))] as [string, THREE.BufferGeometry[]]),
      ['decor-birdbath', DECOR_BUILDERS.extras['decor-birdbath']!()],
      ['decor-blanket', DECOR_BUILDERS.extras['decor-blanket']!()],
    ];
    // every vertex stays outside each piece's measured reach (its widest point, all round)
    for (const [id, geos] of pieces) {
      for (const p of scenery) {
        let nearest = Infinity;
        for (const v of verts(geos)) nearest = Math.min(nearest, Math.hypot(v.x - p.x, v.z - p.z));
        expect(nearest, `${id} vs ${p.tag} at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`).toBeGreaterThan(p.r);
      }
    }
  });

  it('draws everything placed as one merged mesh plus the lantern’s glass and glow, and repaints the cottage into one batch', () => {
    const cottage = buildCottage();
    const windowMat = cottage.window;
    const grass = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshStandardMaterial(), 4);
    const m = new THREE.Matrix4();
    const blades: [number, number][] = [[DECOR_SPOTS.blanket.x, DECOR_SPOTS.blanket.z], [DECOR_SPOTS.bed.x, DECOR_SPOTS.bed.z], [0, 0], [DECOR_SPOTS.birdbath.x, DECOR_SPOTS.birdbath.z]];
    blades.forEach(([x, z], i) => grass.setMatrixAt(i, m.makeTranslation(x, 0, z)));
    const layer = new DecorLayer(cottage.group, windowMat, grass);
    const drawables = () => {
      let n = 0;
      layer.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh || (o as THREE.Sprite).isSprite) n += 1;
      });
      return n;
    };
    // (world kit, batch 4: the pieces' sticker ink is a fourth drawable — the same material, no shadow)
    layer.set([], 'env-meadow', false);
    expect(drawables()).toBe(4);
    expect(layer.info().shown).toEqual(['bench-classic', 'lantern-classic', 'paint-classic']);
    layer.set(ALL_PLACED, 'env-meadow', false);
    expect(drawables()).toBe(4);
    expect(layer.info().shown).toEqual(expect.arrayContaining(ALL_PLACED));
    // no more than ~12k triangles for everything at once (shadows draw them again); the ink is drawn once, ≤ 9k
    expect(layer.info().tris).toBeLessThan(12000);
    expect(layer.info().inkTris).toBeLessThan(9000);
    // the cottage: one kit draw (walls, frames), its ink (world kit: one non-casting draw) + the director's glowing
    // window, still the same material; (b10, Mallow's house) and its door's leaf, which swings open (kept out of the
    // batch: one draw, its ink in the same geometry), rebuilt in the new paint; (b11, a peek inside) and its lid, which
    // lifts off: the roof (its ink in the same draw) and the chimney
    const meshes: THREE.Mesh[] = [];
    cottage.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    expect(meshes).toHaveLength(6);
    expect(meshes.filter((x) => x.name === COTTAGE_DOOR_LEAF)).toHaveLength(1);
    expect(meshes.filter((x) => x.material === windowMat)).toHaveLength(1);
    expect(meshes.filter((x) => !x.castShadow && x.material !== windowMat)).toHaveLength(1);
    // grass never pokes through the blanket or the herb planter; the clearing keeps its blades
    const scaleOf = (i: number) => {
      grass.getMatrixAt(i, m);
      return new THREE.Vector3().setFromMatrixScale(m).x;
    };
    expect(scaleOf(0)).toBe(0);
    expect(scaleOf(1)).toBe(0);
    expect(scaleOf(2)).toBe(1);
    expect(scaleOf(3)).toBe(0);
    // taking them off brings the lawn back
    layer.set([], 'env-meadow', false);
    expect([0, 1, 2, 3].map(scaleOf)).toEqual([1, 1, 1, 1]);
    // where the cottage is replaced, its pieces wait
    layer.set(ALL_PLACED, 'env-starbloom', false);
    const shown = layer.info().shown;
    for (const id of ['decor-chime', 'decor-bunting', 'paint-rose', 'frame-meadow']) expect(shown).not.toContain(id);
    for (const id of ['bench-swing', 'lantern-star', 'bed-herb', 'decor-birdbath', 'decor-blanket']) expect(shown).toContain(id);
    expect(underPiece('decor-blanket', DECOR_SPOTS.blanket.x, DECOR_SPOTS.blanket.z)).toBe(true);
    // flowers, flags and chimes hold still under reduced motion
    layer.set(ALL_PLACED, 'env-meadow', true);
    expect(layer.info().sway).toBe(0);
    layer.set(ALL_PLACED, 'env-meadow', false);
    expect(layer.info().sway).toBe(1);
  });

  it('frames a slot for the Garden camera, and nothing for an unknown one', () => {
    const layer = new DecorLayer(buildCottage().group, new THREE.MeshStandardMaterial());
    const target = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (const slot of ['bench', 'lantern', 'bed', 'paint', 'decor-chime', 'decor-bunting', 'decor-birdbath', 'decor-blanket', 'frame-prism']) {
      expect(layer.frame(slot, target, offset, 1), slot).toBe(true);
      expect(offset.y, slot).toBeGreaterThan(1);
    }
    expect(layer.frame(null, target, offset, 1)).toBe(false);
    expect(layer.frame('nope', target, offset, 1)).toBe(false);
  });
});

describe('the companion’s walk map with everything placed', () => {
  const PIECES: Record<string, Piece[]> = {};
  for (const [id, g] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(g, id);
  for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);
  const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
  const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;
  // (b11: and the Supporter pack's island themes)
  const ENVS = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'];
  const mapFor = (env: string, stage: number, decor: readonly string[], visitors: Parameters<typeof visitorPlaces>[0] = []) => {
    const g = gaitFor(stage);
    const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
    return buildWalkMap({ env, winter: false, visitors: visitorPlaces(visitors), pieces, bedBlooms: 3, body: g.body, crown: g.crown, decor: decorWalk(decor, env) });
  };

  it('keeps every spot walkable and reachable, keeps the everyday spots, and adds a visit or two', () => {
    let combos = 0;
    let lostHellos = 0;
    for (const env of ENVS) {
      for (const stage of [1, 3, 5]) {
        for (const visitors of [[], ['frog', 'owl', 'bunny'], ['hedgehog', 'songbird', 'snail']] as Parameters<typeof visitorPlaces>[0][]) {
          const plain = mapFor(env, stage, [], visitors);
          const decorated = mapFor(env, stage, ALL_PLACED, visitors);
          for (const s of decorated.spots) {
            expect(walkable(decorated, s.x, s.z), `${env} ${stage} ${s.id}`).toBe(true);
            expect(planPath(decorated, HOME, s), `${env} ${stage} ${s.id} reachable`).not.toBeNull();
          }
          // the everyday spots (pond, flowers, path, door or greenhouse, week bed, mailbox, bench, the place's own
          // pieces) are all still there; a hello may move, and is dropped only in a rare crowd (below)
          const ids = new Set(decorated.spots.map((s) => s.id));
          for (const s of plain.spots) {
            combos += 1;
            if (s.id.startsWith('greet-')) lostHellos += ids.has(s.id) ? 0 : 1;
            else expect(ids.has(s.id), `${env} ${stage} ${visitors.join('+')} lost ${s.id}`).toBe(true);
          }
        }
      }
    }
    // (the birdbath stands where the companion greets the snail when the hedgehog is also over in Honey bloom or
    // Starlight grove: it says hello to the others then)
    expect(lostHellos / combos).toBeLessThan(0.02);
    // the birdbath is worth a visit in the meadow (a Blossom's ears don't fit under the big tree's canopy there)
    expect(mapFor('env-meadow', 1, ALL_PLACED).spots.map((s) => s.id)).toContain('birdbath');
    expect(mapFor('env-meadow', 2, ALL_PLACED).spots.map((s) => s.id)).toContain('birdbath');
  });

  it('adds footprints only off the sandy path, outside the clearing', () => {
    const w = decorWalk(ALL_PLACED, 'env-meadow');
    expect(w.obstacles.map((o) => o.tag).sort()).toEqual(['decor-bed', 'decor-bench', 'decor-birdbath', 'decor-blanket']);
    for (const o of w.obstacles) {
      expect(pathDistance(o.x, o.z), o.tag).toBeGreaterThan(0.3 + o.r);
      expect(Math.hypot(o.x - HOME.x, o.z - HOME.z), o.tag).toBeGreaterThan(0.95 + o.r);
      expect(Math.hypot(o.x - HOUSE.x, o.z - HOUSE.z), o.tag).toBeGreaterThan(1.2);
    }
    // the classic bench needs no extra footprint (the walk map's own bench covers it)
    expect(decorWalk([], 'env-meadow').obstacles).toEqual([]);
  });
});
