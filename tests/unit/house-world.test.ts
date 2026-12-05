/**
 * b10, Mallow's house in 3D:
 * - the bigger cottage (1.5×, about 2.1 tall) with Mallow's round door on a hinge (one draw, outward), on the island
 *   and clear of every plant spot (every place's nudge), mark, decor slot, find, year tree, the week bed, the snowman,
 *   the path, and the blossom tree's crown (measured from the meshes, per direction: walkMeasure.ts measureFootprint);
 * - the walk map at the new size: the cottage's footprint per direction, the door's sector under the eaves, the `door`
 *   spot (every cottage place, every form) on the door's line, facing the doorway, walkable and reachable;
 * - the wander brain's `door` want: to the door, a hold there facing it, then home;
 * - the house in the world (scene/houseWorld.ts): the rig through the doorway (hidden inside, squished on the way),
 *   the door on its hinge, the windows' halo, reduced motion's fade, `useStage.inside` published (houseBridge.ts), and
 *   every knock (`house:knock`) answered by the world;
 * - the phone Home landmark on the door side, kept in view without stepping back; the walk map's copy of the decor slots;
 *   the tiny-step glance from the new door spot (moment-r3.test.ts keeps the reviewer's case where the old door was).
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { buildCottage, COTTAGE_DOOR_GLOW, COTTAGE_DOOR_HINGE, COTTAGE_DOOR_LEAF, COTTAGE_WINDOW_GLOW, ROOF_H, ROOF_R, ROOF_Y } from '@/game/world/props';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { measureFootprint, measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, CROWN_SECTORS, CROWN_SLICES, DECOR_SLOTS, DOOR_TRIES, HOME, isRealm, planPath, walkable, type Piece, type WalkMap } from '@/game/world/walkMap';
import { COTTAGE_DOOR, COTTAGE_SCALE, COTTAGE_YAW, doorAt, GROVE, HOUSE, ISLAND_R, LANDMARK, PATH, pathDistance, SNOWMAN, TREE_B, WEEK_BED } from '@/game/world/layout';
import { DECOR_RESERVED, PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { COTTAGE_FOOT, MARK_PLACES, MARK_REACH, markSpots } from '@/game/world/markSpots';
import { FIND_SPOTS } from '@/game/world/findSpots';
import { bedSpot } from '@/game/world/weeklyBed';
import { gaitFor } from '@/game/pet/gait';
import { WanderBrain, type WanderInput } from '@/game/pet/wander';
import { PetRig } from '@/game/pet/PetRig';
import { DOOR_Z, HouseWorld, INSIDE_LOOK_D, type HouseContext } from '@/game/scene/houseWorld';
import { SLEEP_AJAR } from '@/game/pet/houseVisit';
import { bindHouse, houseFrame, houseQa } from '@/game/scene/houseBridge';
import { useStage } from '@/game/scene/stageStore';
import { gameEvents } from '@/game/core/events';
import { phoneHomeDir, phoneHomeShot, phoneProject, PHONE_HOME } from '@/game/scene/cameraFit';
import { plantShot, type PlantShot } from '@/game/scene/stepMoment';
import { groundHeight } from '@/game/world/island';
import { DecorLayer } from '@/game/world/decor';
import type { VfxSystem } from '@/game/vfx/VfxSystem';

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

const PIECES: Record<string, Piece[]> = { 'env-meadow': [] };
for (const [id, g] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(g, id);
for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);
const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;
/** The cottage's reach on the ground per direction, measured from its mesh. */
const FOOT = measureFootprint(buildCottage().group, HOUSE.x, HOUSE.z);
const ENVS = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'] as const;
const COTTAGE_ENVS = ENVS.filter((e) => cottageShown(e));

/** The cottage's reach toward (x, z) — its sector and both neighbours (a thing straddles a sector's edge). */
function reachToward(x: number, z: number, foot: readonly number[] = FOOT): number {
  const n = foot.length;
  const k = Math.floor(((Math.atan2(z - HOUSE.z, x - HOUSE.x) + Math.PI) / (Math.PI * 2)) * n) % n;
  return Math.max(foot[k]!, foot[(k + 1) % n]!, foot[(k + n - 1) % n]!);
}
const fromHouse = (x: number, z: number) => Math.hypot(x - HOUSE.x, z - HOUSE.z);

function mapFor(env: string, stage: number): WalkMap {
  const g = gaitFor(stage);
  const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
  return buildWalkMap({ env, pieces, bedBlooms: 3, body: g.body, crown: g.crown });
}

describe('the bigger cottage (props.ts buildCottage)', () => {
  it('is 1.5 times the old one: about 2.1 to its roof’s tip, its door Mallow’s own (most of a Blossom’s height)', () => {
    expect(COTTAGE_SCALE / 0.95).toBeCloseTo(1.5, 6);
    expect(COTTAGE.top).toBeGreaterThan(2.0);
    expect(COTTAGE.top).toBeLessThan(2.35);
    // the round-topped door on the island (it was 0.29 by 0.44, less than half of Mallow)
    const doorH = (COTTAGE_DOOR.top - COTTAGE_DOOR.bottom) * COTTAGE_SCALE;
    const doorW = COTTAGE_DOOR.half * 2 * COTTAGE_SCALE;
    expect(doorH).toBeGreaterThan(0.8);
    expect(doorW).toBeGreaterThan(0.58);
    // most of every form's own height to the top of its head (its leaves, flowers and crystals squish through above):
    // the Sprout's whole head fits under it, the tallest forms squish a little (the old door was 0.44 of a Blossom's)
    const STAGE_SCALE = [0.95, 0.92, 0.9, 0.86, 0.84, 0.82];
    for (let stage = 1; stage <= 5; stage += 1) {
      const rig = new PetRig(stage);
      expect(doorH / (rig.headTop.y * STAGE_SCALE[stage]!), `form ${stage}`).toBeGreaterThan(0.8);
      rig.dispose();
    }
  });

  it('hangs its door’s leaf on a hinge, out of the static batch: one draw (its ink in it), swinging outward', () => {
    const c = buildCottage();
    const hinge = c.group.getObjectByName(COTTAGE_DOOR_HINGE)!;
    expect(hinge).toBe(c.door);
    expect(hinge.userData.dynamic).toBe(true);
    const leaf = hinge.getObjectByName(COTTAGE_DOOR_LEAF) as THREE.Mesh;
    expect(leaf.isMesh).toBe(true);
    const ink = leaf.geometry.getAttribute('aKitInk');
    let surfaces = 0;
    let shells = 0;
    for (let i = 0; i < ink.count; i += 1) (ink.getX(i) > 0 ? (shells += 1) : (surfaces += 1));
    expect(surfaces).toBeGreaterThan(0);
    expect(shells).toBeGreaterThan(0);
    // its free edge (the vertex furthest from the hinge) moves away from the cottage's middle as it opens
    c.group.updateMatrixWorld(true);
    const far = () => {
      const pos = leaf.geometry.getAttribute('position');
      const v = new THREE.Vector3();
      let best = new THREE.Vector3();
      let bestD = -1;
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i);
        const d = Math.hypot(v.x, v.z);
        if (d > bestD) {
          bestD = d;
          best = v.clone();
        }
      }
      return best.applyMatrix4(leaf.matrixWorld);
    };
    const shut = far();
    hinge.rotation.y = -COTTAGE_DOOR.open;
    c.group.updateMatrixWorld(true);
    const open = far();
    expect(fromHouse(open.x, open.z)).toBeGreaterThan(fromHouse(shut.x, shut.z) + 0.3);
    // the window's halo and the doorway's glow are drawn only when shown
    expect(c.group.getObjectByName(COTTAGE_WINDOW_GLOW)!.visible).toBe(false);
  });

  it('keeps its door when a decor paint rebuilds it', () => {
    const c = buildCottage();
    const layer = new DecorLayer(c.group, c.window);
    layer.set(['paint-rose'], 'env-meadow', false);
    const hinge = c.group.getObjectByName(COTTAGE_DOOR_HINGE);
    expect(hinge).toBeTruthy();
    expect(hinge!.parent).toBe(c.group);
    expect(hinge!.getObjectByName(COTTAGE_DOOR_LEAF)).toBeTruthy();
  });

  it('stands on the island: its wall, doorstep, barrel and eaves inside the rim, its pad clear of the path', () => {
    for (let k = 0; k < 64; k += 1) {
      const a = (k / 64) * Math.PI * 2;
      const r = Math.max(reachToward(HOUSE.x + Math.cos(a), HOUSE.z + Math.sin(a)), COTTAGE.rTop);
      const x = HOUSE.x + Math.cos(a) * r;
      const z = HOUSE.z + Math.sin(a) * r;
      expect(Math.hypot(x, z), `${a.toFixed(2)}`).toBeLessThan(ISLAND_R - 0.08);
      expect(pathDistance(x, z)).toBeGreaterThan(PATH.halfWidth);
    }
    // the island's pad and the marks' table cover the measured footprint
    for (let k = 0; k < FOOT.length; k += 1) expect(COTTAGE_FOOT[k]!, `sector ${k}`).toBeGreaterThanOrEqual(FOOT[k]! - 1e-3);
    expect(HOUSE.r).toBeGreaterThan(Math.max(...FOOT));
  });
});

describe('clear of everything round it (measured per direction)', () => {
  it('every plant spot, where each place puts it', () => {
    for (const env of ENVS) {
      PLANT_SPOTS.forEach((_, k) => {
        const p = placeSpot(k, PIECES[env] ?? []);
        expect(fromHouse(p.x, p.z), `${env} plant ${k}`).toBeGreaterThan(reachToward(p.x, p.z) + 0.2);
      });
    }
  });

  it('every mark, in every place', () => {
    for (const env of MARK_PLACES) for (const s of markSpots(env)) expect(fromHouse(s.x, s.z), `${env} mark ${s.i}`).toBeGreaterThan(reachToward(s.x, s.z) + MARK_REACH * 0.55);
  });

  it('the decor slots, the finds, the year trees, the snowman and the week bed (in front of it, by the doorstep)', () => {
    for (const d of DECOR_RESERVED) expect(fromHouse(d.x, d.z)).toBeGreaterThan(reachToward(d.x, d.z) + d.r);
    for (const [id, f] of Object.entries(FIND_SPOTS)) expect(fromHouse(f.x, f.z), id).toBeGreaterThan(reachToward(f.x, f.z) + f.r);
    for (const g of GROVE) expect(fromHouse(g.x, g.z)).toBeGreaterThan(reachToward(g.x, g.z) + 0.17);
    expect(fromHouse(SNOWMAN.x, SNOWMAN.z)).toBeGreaterThan(reachToward(SNOWMAN.x, SNOWMAN.z) + 0.13);
    expect(Math.hypot(SNOWMAN.x - HOME.x, SNOWMAN.z - HOME.z)).toBeGreaterThan(1.5);
    // the bed rings the wall in front of the cottage, past its footing (under the window's flower box, which hangs
    // above it), beside (not on) the doorstep
    const v = new THREE.Vector3();
    const footing = Math.min(...FOOT);
    for (let i = 0; i < 7; i += 1) {
      bedSpot(i, v);
      expect(fromHouse(v.x, v.z)).toBeGreaterThan(footing + 0.06);
      const deg = (Math.atan2(v.z - HOUSE.z, v.x - HOUSE.x) * 180) / Math.PI;
      expect(deg).toBeGreaterThan(30);
      expect(deg).toBeLessThan(112);
    }
    // the doorstep (the door faces 133°) is left of the bed's Monday soil
    const doorDeg = (Math.atan2(Math.cos(COTTAGE_YAW), Math.sin(COTTAGE_YAW)) * 180) / Math.PI;
    expect(doorDeg - 21).toBeGreaterThan(WEEK_BED.mon + 7);
  });

  it('the blossom tree’s crown never pokes into the roof (every vertex of its crown outside the roof’s cone)', () => {
    const tree = buildMeadowTrees()[1]!;
    tree.updateMatrixWorld(true);
    expect(Math.hypot(tree.position.x - TREE_B.x, tree.position.z - TREE_B.z)).toBeLessThan(1e-6);
    const gy = groundHeight(HOUSE.x, HOUSE.z);
    const eaveY = gy + (ROOF_Y - ROOF_H / 2) * COTTAGE_SCALE;
    const tipY = gy + (ROOF_Y + ROOF_H / 2) * COTTAGE_SCALE;
    const eaveR = (ROOF_R + 0.05) * COTTAGE_SCALE;
    let nearest = Infinity;
    const v = new THREE.Vector3();
    tree.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.name !== 'crown') return;
      const pos = m.geometry.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
        if (v.y < eaveY - 0.05 || v.y > tipY) continue;
        const roofR = eaveR * Math.min(1, (tipY - v.y) / (tipY - eaveY));
        nearest = Math.min(nearest, fromHouse(v.x, v.z) - roofR);
      }
    });
    expect(nearest).toBeGreaterThan(0);
    void CROWN_SECTORS;
    void CROWN_SLICES;
  });
});

describe('the walk map at the new size (walkMap.ts)', () => {
  it('knows the cottage’s footprint per direction (the doorstep reaches further than the wall) and walks by it', () => {
    expect(COTTAGE.foot).toBeTruthy();
    expect(Math.max(...COTTAGE.foot!)).toBeCloseTo(COTTAGE.r, 6);
    expect(Math.min(...COTTAGE.foot!)).toBeLessThan(1.0);
    // the body test takes the reach toward where it stands: a low piece reaching 0.8 on one side and 0.3 elsewhere
    const foot = Array.from({ length: CROWN_SECTORS }, (_, k) => (k === 12 ? 0.8 : 0.3));
    const map = buildWalkMap({ env: 'env-meadow', pieces: [{ x: 0.3, z: -0.6, r: 0.8, rTop: 0, top: 0.3, tag: 'test', foot }], body: 0.4, crown: [0, 0, 0, 0] });
    // sector 12 holds the directions 90°…112.5° from +x toward +z: toward the camera from the piece
    const at = (deg: number, d: number) => ({ x: 0.3 + Math.cos((deg * Math.PI) / 180) * d, z: -0.6 + Math.sin((deg * Math.PI) / 180) * d });
    const wide = at(100, 1.0);
    const narrow = at(-80, 1.0);
    expect(walkable(map, wide.x, wide.z)).toBe(false);
    expect(walkable(map, narrow.x, narrow.z)).toBe(true);
  });

  it('lets a walking form’s crown under the eaves only in front of the door', () => {
    const map = mapFor('env-meadow', 3);
    const inSector = doorAt(1.85);
    expect(walkable(map, inSector.x, inSector.z)).toBe(true);
    // the same distance off to the side of the door's sector: the eaves are in the way of a Blossom's ears
    const a = Math.atan2(inSector.z - HOUSE.z, inSector.x - HOUSE.x) - 1.2;
    expect(walkable(map, HOUSE.x + Math.cos(a) * 1.85, HOUSE.z + Math.sin(a) * 1.85)).toBe(false);
  });

  it('has the door spot in every place the cottage stands, for every form: on the door’s line, facing the doorway', () => {
    const doorway = doorAt(0.9);
    for (const env of COTTAGE_ENVS) {
      for (let stage = 1; stage <= 5; stage += 1) {
        const map = mapFor(env, stage);
        const door = map.spots.find((s) => s.id === 'door');
        expect(door, `${env} ${stage}`).toBeTruthy();
        expect(walkable(map, door!.x, door!.z)).toBe(true);
        expect(planPath(map, HOME, door!)).not.toBeNull();
        expect(DOOR_TRIES.some(([d, side]) => Math.hypot(doorAt(d, side).x - door!.x, doorAt(d, side).z - door!.z) < 1e-9)).toBe(true);
        const toDoorway = Math.atan2(doorway.x - door!.x, doorway.z - door!.z);
        expect(Math.abs(Math.atan2(Math.sin(door!.face - toDoorway), Math.cos(door!.face - toDoorway)))).toBeLessThan(1e-6);
        // its body clear of the doorstep
        expect(fromHouse(door!.x, door!.z)).toBeGreaterThanOrEqual(reachToward(door!.x, door!.z) + map.body - 1e-6);
      }
    }
    // and none where the cottage isn't
    expect(mapFor('env-starbloom', 3).spots.some((s) => s.id === 'door')).toBe(false);
  });

  it('keeps its copy of the lawn’s decor slots in step with the plants’ (rooted.ts DECOR_RESERVED)', () => {
    expect(DECOR_SLOTS).toEqual(DECOR_RESERVED);
  });
});

describe('the wander brain’s `door` want (wander.ts)', () => {
  const want = (w: WanderInput['want']): WanderInput => ({ want: w, busy: false, faceHeading: 0, night: 0 });

  it('walks to the door spot, faces the doorway and holds there; let go, it walks home', () => {
    const map = mapFor('env-meadow', 3);
    const door = map.spots.find((s) => s.id === 'door')!;
    const brain = new WanderBrain(map, 3, 4);
    let f = brain.frame;
    for (let t = 0; t < 20 && !f.atDoor; t += 1 / 30) f = brain.update(1 / 30, want('door'));
    expect(f.atDoor).toBe(true);
    expect(f.state).toBe('door');
    expect(f.atHome).toBe(false);
    expect(Math.hypot(f.x - door.x, f.z - door.z)).toBeLessThan(1e-6);
    expect(Math.abs(Math.atan2(Math.sin(f.heading - door.face), Math.cos(f.heading - door.face)))).toBeLessThan(0.05);
    // it holds there however long the house keeps it
    for (let t = 0; t < 10; t += 1 / 30) f = brain.update(1 / 30, want('door'));
    expect(f.atDoor).toBe(true);
    expect(Math.hypot(f.x - door.x, f.z - door.z)).toBeLessThan(1e-6);
    // let go: home
    for (let t = 0; t < 20 && !f.atHome; t += 1 / 30) f = brain.update(1 / 30, want('home'));
    expect(f.atHome).toBe(true);
    expect(f.atDoor).toBe(false);
  });

  it('is at the door at once when the app opens with Mallow inside (placeAtDoor); a snap still wins', () => {
    const map = mapFor('env-meadow', 2);
    const brain = new WanderBrain(map, 2, 4);
    expect(brain.placeAtDoor()).toBe(true);
    expect(brain.frame.atDoor).toBe(true);
    const f = brain.update(1 / 30, want('snap'));
    expect(f.atHome).toBe(true);
    // no cottage, no door spot
    const none = new WanderBrain(mapFor('env-prism', 2), 2, 4);
    expect(none.placeAtDoor()).toBe(false);
  });
});

describe('the house in the world (houseWorld.ts, houseBridge.ts)', () => {
  const ctx = (o: Partial<HouseContext> = {}): HouseContext => ({ view: 'home', stage: 3, cottage: true, sleepInside: false, reduced: false, lowStim: false, cinematic: false, busy: false, bedtime: false, tour: false, rain: false, snap: false, night: 0, ...o });
  const vfx = () => {
    const calls: string[] = [];
    const emits: { kind: string; at: THREE.Vector3; v: THREE.Vector3 }[] = [];
    return { calls, emits, vfx: { burst: (k: string) => calls.push(k), emit: (kind: string, at: THREE.Vector3, v: THREE.Vector3) => emits.push({ kind, at: at.clone(), v: v.clone() }) } as unknown as VfxSystem };
  };

  function setup() {
    const c = buildCottage();
    const house = new HouseWorld(c.group, c.chimneyTop);
    const pet = new PetRig(3);
    const map = mapFor('env-meadow', 3);
    const door = map.spots.find((s) => s.id === 'door')!;
    pet.root.position.set(door.x, groundHeight(door.x, door.z), door.z);
    return { c, house, pet, door };
  }

  it('sleeping inside: through the doorway squished, hidden inside, the door swung and shut, the halo lit; `inside` published; out again', () => {
    const { c, house, pet, door } = setup();
    const { vfx: fx } = vfx();
    const director = { house } as unknown as Parameters<typeof houseFrame>[0];
    useStage.setState({ inside: false });
    const hinge = c.group.getObjectByName(COTTAGE_DOOR_HINGE)!;
    const halo = c.group.getObjectByName(COTTAGE_WINDOW_GLOW)!;
    let minAngle = 0;
    let squished = false;
    let deepest = 0;
    const step = (o: Partial<HouseContext>, atDoor: boolean, seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        house.update(1 / 30, ctx(o), atDoor);
        house.apply(1 / 30, pet, pet.root.position, door, ctx(o), fx);
        houseFrame(director);
        minAngle = Math.min(minAngle, hinge.rotation.y);
        if (pet.squeezeGroup.scale.z > 1.2) squished = true;
        if (pet.root.visible) deepest = Math.max(deepest, Math.hypot(pet.root.position.x - door.x, pet.root.position.z - door.z));
      }
    };
    step({ sleepInside: true }, true, 5);
    expect(squished).toBe(true);
    expect(minAngle).toBeCloseTo(-COTTAGE_DOOR.open, 3);
    // (b12) asleep inside, the door stands ajar
    expect(hinge.rotation.y).toBeCloseTo(-SLEEP_AJAR * COTTAGE_DOOR.open, 6);
    expect(pet.root.visible).toBe(false);
    expect(house.rigHidden).toBe(true);
    expect(useStage.getState().inside).toBe(true);
    // it went into the doorway toward the inside before vanishing
    expect(deepest).toBeGreaterThan(0.6);
    expect(halo.visible).toBe(true);
    // the camera's follow rests a little toward the house, on the door's line
    const look = house.followTarget()!;
    expect(Math.hypot(look.x - doorAt(INSIDE_LOOK_D).x, look.z - doorAt(INSIDE_LOOK_D).z)).toBeLessThan(1e-6);
    expect(Math.hypot(look.x - HOME.x, look.z - HOME.z)).toBeLessThan(1.3);
    // awake: out again, its own shape, drawn, `inside` off, the halo out
    step({ sleepInside: false }, true, 5);
    expect(pet.root.visible).toBe(true);
    expect(pet.squeezeGroup.scale.toArray()).toEqual([1, 1, 1]);
    expect(useStage.getState().inside).toBe(false);
    expect(house.followTarget()).toBeNull();
    expect(halo.visible).toBe(false);
    pet.dispose();
  });

  it('(b11) never lights the doorway by day — over a sunlit doorstep its glow was a grey smear — and does at night', () => {
    const lit = (night: number) => {
      const { c, house, pet, door } = setup();
      const { vfx: fx } = vfx();
      const glow = c.group.getObjectByName(COTTAGE_DOOR_GLOW)!;
      let shown = 0;
      for (const [sleepInside, seconds] of [[true, 5], [false, 5]] as const) {
        for (let t = 0; t < seconds; t += 1 / 30) {
          house.update(1 / 30, ctx({ sleepInside, night }), true);
          house.apply(1 / 30, pet, pet.root.position, door, ctx({ sleepInside, night }), fx);
          if (glow.visible) shown += 1;
        }
      }
      pet.dispose();
      return shown;
    };
    expect(lit(0)).toBe(0);
    expect(lit(1)).toBeGreaterThan(10);
  });

  it('reduced motion: a soft fade where it stands — no squash, no swing, nothing moved', () => {
    const { c, house, pet, door } = setup();
    const { vfx: fx } = vfx();
    const hinge = c.group.getObjectByName(COTTAGE_DOOR_HINGE)!;
    const dissolve = vi.spyOn(pet, 'setDissolve');
    const at = pet.root.position.clone();
    for (let t = 0; t < 2; t += 1 / 30) {
      house.update(1 / 30, ctx({ sleepInside: true, reduced: true }), false);
      house.apply(1 / 30, pet, pet.root.position, door, ctx({ sleepInside: true, reduced: true }), fx);
      // (shut while it fades, then ajar once it sleeps inside (b12): a cut, never a swing in between)
      expect([0, +(SLEEP_AJAR * COTTAGE_DOOR.open).toFixed(6)]).toContain(+Math.abs(hinge.rotation.y).toFixed(6));
      expect(pet.squeezeGroup.scale.toArray()).toEqual([1, 1, 1]);
    }
    expect(pet.root.position.distanceTo(at)).toBeLessThan(1e-9);
    expect(dissolve).toHaveBeenCalled();
    expect(pet.root.visible).toBe(false);
    expect(house.frame.inside).toBe(true);
    pet.dispose();
  });

  // b12, the owner: "have the door open and the Zs come out the doorway to show Mallow is sleeping"
  it('asleep inside: soft "z"s drift out of the ajar doorway (not the window), a few more at a knock; Mallow is never drawn', () => {
    const { house, pet, door } = setup();
    const { vfx: fx, emits } = vfx();
    const run = (o: Partial<HouseContext>, seconds: number, each?: () => void) => {
      for (let t = 0; t < seconds; t += 1 / 30) {
        house.update(1 / 30, ctx(o), true);
        house.apply(1 / 30, pet, pet.root.position, door, ctx(o), fx);
        each?.();
      }
    };
    run({ sleepInside: true, night: 1 }, 4);
    emits.length = 0;
    run({ sleepInside: true, night: 1 }, 8);
    expect(emits.length).toBeGreaterThanOrEqual(2);
    const ground = groundHeight(HOUSE.x, HOUSE.z);
    for (const z of emits) {
      expect(z.kind).toBe('z');
      // just out of the doorway, on its line, about its middle's height
      expect(Math.hypot(z.at.x - doorAt(DOOR_Z.d).x, z.at.z - doorAt(DOOR_Z.d).z)).toBeLessThan(0.1);
      expect(z.at.y - ground).toBeGreaterThan(COTTAGE_DOOR.bottom * COTTAGE_SCALE);
      expect(z.at.y - ground).toBeLessThan(COTTAGE_DOOR.top * COTTAGE_SCALE + 0.3);
      // drifting out (the way the door faces) and up, so they clear the eaves
      const out = z.v.x * Math.sin(COTTAGE_YAW) + z.v.z * Math.cos(COTTAGE_YAW);
      expect(out).toBeGreaterThan(0.2);
      expect(z.v.y).toBeGreaterThan(0.15);
    }
    // a knock: three at once, the door wider, then back to ajar; never Mallow
    emits.length = 0;
    house.knock(false);
    let drawn = false;
    run({ sleepInside: true, night: 1 }, 0.2, () => {
      if (pet.root.visible) drawn = true;
    });
    expect(emits.length).toBe(3);
    expect(house.info().doorAngle).toBeGreaterThan(SLEEP_AJAR * COTTAGE_DOOR.open);
    run({ sleepInside: true, night: 1 }, 4, () => {
      if (pet.root.visible) drawn = true;
    });
    expect(drawn).toBe(false);
    expect(house.info().doorAngle).toBeCloseTo(SLEEP_AJAR * COTTAGE_DOOR.open, 3);
    expect(house.info().lastAnswer).toBe('doze');
    // low stimulation: no "z"s at all (the ajar door and the app's cue still say where it is)
    emits.length = 0;
    run({ sleepInside: true, night: 1, lowStim: true }, 8);
    expect(emits).toHaveLength(0);
    pet.dispose();
  });

  it('answers every `house:knock` (a tap, the Knock button, QA "knock") in the world', () => {
    const knock = vi.fn();
    const off = bindHouse({ knock } as unknown as Parameters<typeof bindHouse>[0]);
    const seen: { inside: boolean }[] = [];
    const offSeen = gameEvents.on('house:knock', (e) => seen.push(e));
    useStage.setState({ inside: true });
    expect(houseQa({} as unknown as Parameters<typeof houseQa>[0], 'knock', undefined)).toBe(true);
    expect(knock).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([{ inside: true }]);
    gameEvents.emit('house:knock', { inside: false });
    expect(knock).toHaveBeenCalledTimes(2);
    off();
    offSeen();
    gameEvents.emit('house:knock', { inside: false });
    expect(knock).toHaveBeenCalledTimes(2);
    useStage.setState({ inside: false });
  });

  it('turns a stroll’s knock at the door into a visit only when nothing else is going on', () => {
    const { house } = setup();
    let visits = 0;
    for (let k = 0; k < 200; k += 1) {
      const h = new HouseWorld(new THREE.Group(), new THREE.Vector3());
      if (h.maybeVisit(ctx())) visits += 1;
      expect(h.maybeVisit(ctx({ busy: true }))).toBe(false);
      expect(h.maybeVisit(ctx({ tour: true }))).toBe(false);
      expect(h.maybeVisit(ctx({ cinematic: true }))).toBe(false);
      expect(h.maybeVisit(ctx({ reduced: true }))).toBe(false);
      expect(h.maybeVisit(ctx({ cottage: false }))).toBe(false);
    }
    expect(visits).toBeGreaterThan(30);
    expect(visits).toBeLessThan(120);
    // a scripted QA walk to the door (WorldDirector.walkTo) keeps its knock a knock, once
    house.quietDoor = true;
    expect(house.maybeVisit(ctx())).toBe(false);
    expect(house.quietDoor).toBe(false);
    // and the dice are seeded with the strolls (QA "wanderSeed"): the same seed, the same answers
    const a = new HouseWorld(new THREE.Group(), new THREE.Vector3());
    const b = new HouseWorld(new THREE.Group(), new THREE.Vector3());
    a.visit.seed(7);
    b.visit.seed(7);
    const rolls = (h: HouseWorld) => Array.from({ length: 12 }, () => h.visit.rollVisit(0.35));
    expect(rolls(a)).toEqual(rolls(b));
  });

  it('bedtime where it doesn’t sleep inside ends a visit (even one QA asked for) and starts none: it goes to bed at home', () => {
    const h = new HouseWorld(new THREE.Group(), new THREE.Vector3());
    expect(h.maybeVisit(ctx({ bedtime: true }))).toBe(false);
    h.force('in');
    for (let t = 0; t < 4; t += 1 / 30) h.update(1 / 30, ctx(), true);
    expect(h.frame).toMatchObject({ phase: 'inside', reason: 'visit' });
    // asleep, the choice outside: out it comes (a QA visit ignores what's going on, never bedtime)
    for (let t = 0; t < 4; t += 1 / 30) h.update(1 / 30, ctx({ bedtime: true }), true);
    expect(h.frame).toMatchObject({ phase: 'out', inside: false });
  });
});

describe('the phone Home landmark and the tiny-step glance by the door', () => {
  it('keeps the cottage’s door side in view beside Mallow without stepping back (layout.ts LANDMARK)', () => {
    const dir = phoneHomeDir();
    // on the door side of the cottage's middle, at its eaves
    expect(fromHouse(LANDMARK.x, LANDMARK.z)).toBeLessThan(0.5);
    expect(Math.hypot(LANDMARK.x - doorAt(0).x, LANDMARK.z - doorAt(0).z)).toBeGreaterThan(0.2);
    for (const [vw, vh, top, bottom] of [[390, 844, 164, 668], [390, 664, 132, 470]] as const) {
      const band = { top: top / vh, bottom: bottom / vh, left: 0, right: 1 };
      for (const petH of [1.2, 1.54]) {
        const s = phoneHomeShot({ band, aspect: vw / vh, fovDeg: 30, petH, aimY: petH * 0.46, dir, landmark: LANDMARK });
        const frac = Math.min(PHONE_HOME.petWidth * (vw / vh), PHONE_HOME.petBand * (band.bottom - band.top), PHONE_HOME.petMax);
        const base = petH / (2 * frac * Math.tan(Math.PI / 12));
        expect(s.dist).toBeCloseTo(base, 6);
        expect(phoneProject(LANDMARK, { ...s, aimY: petH * 0.46, aspect: vw / vh, fovDeg: 30, dir }).x).toBeLessThanOrEqual(PHONE_HOME.landmarkX + 1e-4);
      }
    }
  });

  it('from the door spot, the glance at the front-right plant passes the HUD’s card no longer than from the flowers before', () => {
    const g = gaitFor(2);
    const plants = PLANT_SPOTS.map((_, k) => ({ ...placeSpot(k, [...TREES, COTTAGE]), r: 0.2, top: 0.3 }));
    const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, plants });
    const door = map.spots.find((s) => s.id === 'door')!;
    const pet = { x: door.x, y: groundHeight(door.x, door.z), z: door.z, h: 1.15, r: g.body };
    const from = { pos: { x: door.x * 0.6, y: 3.2, z: door.z * 0.6 + 9.6 }, aim: { x: door.x * 0.6, y: 0.55, z: door.z * 0.6 }, focus: { x: 0.33, y: 0.57 } };
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    const WIDE = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 };
    plantShot({ plant: { x: plants[0]!.x, z: plants[0]!.z, top: 0.19 }, viewAz: 0, portrait: false, band: WIDE, fov: 30, aspect: 1.6, pet, obstacles: map.obstacles, from }, out);
    expect(out.clear).toBe(true);
    // (measured: 0.23 here; from the flowers on the right before b10, 0.33)
    expect(out.hud ?? 0).toBeLessThanOrEqual(0.33);
  });
});
