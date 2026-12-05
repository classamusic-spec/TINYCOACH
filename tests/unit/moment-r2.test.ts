/**
 * Moment batch, round 2 (Rewards 3):
 * - the tiny-step moment's close glance: every plant, small or grown, stands at least MIN_PLANT_SHARE of the screen's
 *   height on phones (390×844, 390×664) and wide screens, inside the free band, its line of sight clear of props and
 *   of Mallow, its name tag beside it rather than in front of it;
 * - "Show me where" never blocked by Mallow: a view it doesn't stand in, else it steps aside first while the camera
 *   waits; the look leads the glide; wide screens keep the thing clear of the care dock;
 * - Mallow faces you on Home: day one's tour ends with a long rest at home facing you and strolls that keep facing
 *   you; phones judge spots along the phone camera's own line of sight, so no prop (the mailbox it came to admire
 *   included) stands in front of its face.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MIN_PLANT_SHARE, plantShot, type PlantShot } from '@/game/scene/stepMoment';
import { ASIDE_WAIT_MAX, IslandFocusCamera, LEAD_S, ShotProjector, type FocusBand, type FramePet } from '@/game/scene/focusCamera';
import { registerFocusResolver, setIslandFocus } from '@/game/scene/islandFocus';
import { placeSpot, plantTagAz, PLANT_SPOTS } from '@/game/world/rooted';
import { groundHeight } from '@/game/world/island';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { FIND_IDS } from '@/game/rules/finds';
import { findSpotIn, FIND_FOCUS_R } from '@/game/world/findSpots';
import { buildCottage } from '@/game/world/props';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, HOME, inView, isRealm, walkable, type Piece, type Sight, type WalkMap } from '@/game/world/walkMap';
import { ASIDE_PACE, FACE_FIRST, WanderBrain, WELCOME_REST, wrapAngle } from '@/game/pet/wander';
import { gaitFor } from '@/game/pet/gait';
import { insideProp } from '@/game/world/sightBounds';
import { visitorPlaces } from '@/game/world/visitors';

const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;

/** The director's camera for a shot: at aim + offset, looking at the aim, lens-shifted to (fx, fy). */
function cameraFor(aim: THREE.Vector3, offset: THREE.Vector3, fx: number, fy: number, aspect: number) {
  const cam = new THREE.PerspectiveCamera(30, aspect, 0.1, 200);
  cam.position.copy(aim).add(offset);
  cam.lookAt(aim);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const e = cam.projectionMatrix.elements;
  e[8] = 1 - 2 * fx;
  e[9] = -(1 - 2 * fy);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  return cam;
}
const screenY = (cam: THREE.Camera, x: number, y: number, z: number) => (1 - new THREE.Vector3(x, y, z).project(cam).y) / 2;

const VIEWS = [
  { name: '390×844', portrait: true, aspect: 390 / 844, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.197, bottom: 0.778, left: 0, right: 1 } },
  { name: '390×664', portrait: true, aspect: 390 / 664, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.202, bottom: 0.718, left: 0, right: 1 } },
  { name: 'desktop', portrait: false, aspect: 1280 / 800, viewAz: 0, band: { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 } },
] as const;

describe('the close glance (stepMoment.ts plantShot)', () => {
  const g = gaitFor(2);
  const plants = PLANT_SPOTS.map((_, k) => ({ ...placeSpot(k, [...TREES, COTTAGE]), r: 0.2, top: 0.3 }));
  const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, plants });
  const pet = { x: HOME.x, y: groundHeight(HOME.x, HOME.z), z: HOME.z, h: 1.15, r: g.body };

  it('every plant spot, seedling to bloom, on phones and wide screens: ≥ 12 % of the screen height, in the band, a clear view', () => {
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    let clear = 0;
    let total = 0;
    for (const v of VIEWS) {
      for (const [k, p] of plants.entries()) {
        for (const top of [0.19, 0.3, 0.85]) {
          plantShot({ plant: { x: p.x, z: p.z, top }, viewAz: v.viewAz, portrait: v.portrait, band: v.band, fov: 30, aspect: v.aspect, pet, obstacles: map.obstacles }, out);
          const label = `${v.name} spot ${k} top ${top}`;
          total += 1;
          if (out.clear) clear += 1;
          const cam = cameraFor(out.aim, out.offset, out.fx, out.fy, v.aspect);
          const gy = groundHeight(p.x, p.z);
          const share = screenY(cam, p.x, gy, p.z) - screenY(cam, p.x, gy + top, p.z);
          expect(share, label).toBeGreaterThanOrEqual(MIN_PLANT_SHARE);
          expect(share, label).toBeLessThan(0.36);
          const mid = new THREE.Vector3(p.x, gy + top * 0.5, p.z).project(cam);
          expect((1 - mid.y) / 2, label).toBeGreaterThan(v.band.top);
          expect((1 - mid.y) / 2, label).toBeLessThan(v.band.bottom);
          expect((mid.x + 1) / 2, label).toBeGreaterThan(v.band.left);
          expect((mid.x + 1) / 2, label).toBeLessThan(v.band.right);
          // the camera stands above the ground, looking down
          expect(cam.position.y, label).toBeGreaterThan(groundHeight(cam.position.x, cam.position.z) + 0.5);
          expect(out.offset.y, label).toBeGreaterThan(0);
        }
      }
    }
    // a clear line of sight nearly everywhere (the back of the island, behind the trees, looks down from high above)
    expect(clear / total).toBeGreaterThan(0.9);
  });

  it('keeps the name tag beside the plant, not standing in front of it (the front spots, as phones see them)', () => {
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    for (const k of [0, 1, 4, 5]) {
      const p = plants[k]!;
      plantShot({ plant: { x: p.x, z: p.z, top: 0.19 }, viewAz: VIEWS[0].viewAz, portrait: true, band: VIEWS[0].band, fov: 30, aspect: VIEWS[0].aspect, pet, obstacles: map.obstacles }, out);
      const az = Math.atan2(out.offset.x, out.offset.z);
      expect(Math.abs(wrapAngle(az - plantTagAz(p.x, p.z))), `spot ${k}`).toBeGreaterThan(0.6);
    }
  });

  it('a prop or Mallow on the line of sight makes it turn or look down from higher up', () => {
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    const p = plants[0]!;
    const base = { plant: { x: p.x, z: p.z, top: 0.19 }, viewAz: 0, portrait: true, band: VIEWS[0].band, fov: 30, aspect: VIEWS[0].aspect, pet, obstacles: [] as WalkMap['obstacles'] };
    const post = (x: number, z: number): WalkMap['obstacles'] => [{ x, z, r: 0.25, rTop: 0, top: 3, tag: 'post' }];
    plantShot(base, out);
    const free = out.offset.clone();
    // a tall post right where the camera's line of sight passed
    const mid = out.aim.clone().addScaledVector(free, 0.45);
    plantShot({ ...base, obstacles: post(mid.x, mid.z) }, out);
    expect(out.clear).toBe(true);
    expect(out.offset.angleTo(free)).toBeGreaterThan(0.2);
    // Mallow standing there instead
    plantShot({ ...base, pet: { x: mid.x, y: 0, z: mid.z, h: 3, r: 0.4 } }, out);
    expect(out.offset.angleTo(free)).toBeGreaterThan(0.2);
  });
});

describe('"Show me where" never blocked by Mallow (focusCamera.ts)', () => {
  const SEA_GLASS = { x: -0.969, z: 0.858, r: 0.2, y: -0.048 };
  const PHONE: FocusBand = { top: 0.197, bottom: 0.778, left: 0, right: 1 };
  const WIDE: FocusBand = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 };
  const g = gaitFor(2);
  const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown });
  const petAt = (x: number, z: number): FramePet => ({ x, y: groundHeight(x, z), z, h: 1.15, r: g.body, crown: 0.74 });
  const from = () => ({ pos: new THREE.Vector3(0, 6.2, 13.4), aim: new THREE.Vector3(0, 0.55, 0), focus: { x: 0.42, y: 0.53 } });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    registerFocusResolver('find', (id) => (id === 'sea-glass' ? SEA_GLASS : null));
    setIslandFocus(null);
  });
  afterEach(() => {
    setIslandFocus(null);
    vi.useRealTimers();
  });

  /** Run the camera side for `s` seconds; returns the last target/offset/focus. */
  function run(cam: IslandFocusCamera, s: number, o: Parameters<IslandFocusCamera['frame']>[1]) {
    const target = new THREE.Vector3();
    const offset = new THREE.Vector3();
    let shown = { x: 0, y: 0 };
    for (let t = 0; t < s; t += 1 / 30) {
      target.set(0, 0.6, 0);
      offset.set(0, 5, 12);
      const r = cam.frame(1 / 30, o, target, offset, 0.42, 0.53);
      shown = { x: r.x, y: r.y };
    }
    return { target, offset, shown };
  }

  it('Mallow right by the thing: no view clears it, so it steps aside first (out of the frame) and the camera waits', () => {
    const cam = new IslandFocusCamera();
    const pet = petAt(-0.49, 0.46);
    const o = { view: 'home', portrait: true, band: PHONE, fov: 30, cinematic: false, tour: false, aspect: 390 / 844, pet, from: from() };
    setIslandFocus({ kind: 'find', id: 'sea-glass' });
    const first = run(cam, 1 / 30, o);
    expect(cam.info().aside).toBe(true);
    expect(cam.takeStart()).toBe(true);
    // the camera waits while it steps aside: the view's own framing is handed back
    expect(first.target.toArray()).toEqual([0, 0.6, 0]);
    const aside = cam.takeAside(map, pet)!;
    expect(aside).not.toBeNull();
    expect(walkable(map, aside.x, aside.z)).toBe(true);
    expect(cam.takeAside(map, pet)).toBeNull(); // once per framing
    // (the camera waits until it has nearly got there: never past ASIDE_WAIT_MAX)
    const after = run(cam, ASIDE_WAIT_MAX + 0.1, o);
    expect(after.target.distanceTo(new THREE.Vector3(SEA_GLASS.x, SEA_GLASS.y + SEA_GLASS.r * 0.42, SEA_GLASS.z))).toBeLessThan(1e-6);
    // standing at the aside spot, Mallow is wholly out of the frame
    const proj = new ShotProjector().set(after.target, after.offset, after.shown.x, after.shown.y, 30, 390 / 844);
    const box = { top: 0, bottom: 0, left: 0, right: 0 };
    const seen = proj.petBox(petAt(aside.x, aside.z), box);
    expect(!seen || box.right < 0 || box.left > 1 || box.bottom < 0 || box.top > 1).toBe(true);
    expect(cam.leading).toBe(true); // the look leads the glide once it starts
  });

  // b10 (Mallow's house): the bigger cottage and its week bed stand where it used to step aside to, right of home. From
  // the pond's bank on a wide screen, what is still out of the frame is a strip between the bed and the front lawn,
  // which the sixteen ways round all miss: focusCamera.ts takeAside looks again, finer, before settling for a spot on
  // screen (tests/e2e/moment-r2.spec.ts, the same case through the real app)
  it('wide screens, Mallow on the pond’s bank right by the sea glass: it still steps aside to a spot wholly out of the frame', () => {
    const cam = new IslandFocusCamera();
    const bank = buildWalkMap({ env: 'env-meadow', visitors: visitorPlaces(['frog', 'bunny', 'snail']), pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown });
    const pond = bank.spots.find((s) => s.id === 'pond')!;
    const pet = petAt(pond.x, pond.z);
    const o = { view: 'home', portrait: false, band: WIDE, fov: 30, cinematic: false, tour: false, aspect: 1.6, pet, from: from(), obstacles: bank.obstacles };
    setIslandFocus({ kind: 'find', id: 'sea-glass' });
    run(cam, 1 / 30, o);
    expect(cam.info().aside).toBe(true);
    const aside = cam.takeAside(bank, pet)!;
    expect(walkable(bank, aside.x, aside.z)).toBe(true);
    const after = run(cam, ASIDE_WAIT_MAX + 0.1, o);
    const proj = new ShotProjector().set(after.target, after.offset, after.shown.x, after.shown.y, 30, 1.6);
    const box = { top: 0, bottom: 0, left: 0, right: 0 };
    const seen = proj.petBox(petAt(aside.x, aside.z), box);
    expect(!seen || box.right < -0.03 || box.left > 1.03 || box.bottom < -0.03 || box.top > 1.03).toBe(true);
  });

  it('Mallow at home: the thing’s own view (or one turned a little) leaves it out; the look leads the glide for LEAD_S', () => {
    const cam = new IslandFocusCamera();
    const pet = petAt(0, 0);
    const o = { view: 'home', portrait: true, band: PHONE, fov: 30, cinematic: false, tour: false, aspect: 390 / 844, pet, from: from() };
    setIslandFocus({ kind: 'find', id: 'sea-glass' });
    const r = run(cam, 0.2, o);
    expect(cam.info().aside).toBe(false);
    const proj = new ShotProjector().set(r.target, r.offset, r.shown.x, r.shown.y, 30, 390 / 844);
    const box = { top: 0, bottom: 0, left: 0, right: 0 };
    if (proj.petBox(pet, box)) {
      const w = Math.max(0, Math.min(box.right, 1) - Math.max(box.left, 0));
      const h = Math.max(0, Math.min(box.bottom, 1) - Math.max(box.top, 0));
      expect(w * h).toBeLessThan(0.06);
    }
    expect(cam.leading).toBe(true);
    run(cam, LEAD_S, o);
    expect(cam.leading).toBe(false);
  });

  // (b4 r3: one test per place — the view search tries more views now, and seven places in one test ran past the unit
  // limit when the whole suite shares the machine)
  const SWEEP_PIECES: Record<string, Piece[]> = {};
  for (const [id, gr] of Object.entries(buildPlaces().groups)) SWEEP_PIECES[id] = measurePieces(gr, id);
  for (const r of buildRealms()) SWEEP_PIECES[r.id] = measurePieces(r.group, r.id);
  for (const env of ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove']) it(`every find in ${env}: the camera never stands inside a crown or a prop (phones and wide screens)`, () => {
    const PIECES = SWEEP_PIECES;
    const views = [
      { name: '390×664', portrait: true, aspect: 390 / 664, band: { top: 0.202, bottom: 0.718, left: 0, right: 1 } },
      { name: '390×844', portrait: true, aspect: 390 / 844, band: PHONE },
      { name: 'desktop', portrait: false, aspect: 1.6, band: WIDE },
    ];
    {
      const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
      const m = buildWalkMap({ env, pieces, body: g.body, crown: g.crown });
      for (const v of views) {
        for (const id of FIND_IDS) {
          const sp = findSpotIn(id, env);
          const t = { x: sp.x, z: sp.z, r: FIND_FOCUS_R, y: sp.float ? -0.033 : groundHeight(sp.x, sp.z), ...(sp.look ? { turn: sp.look.turn, elev: sp.look.elev } : {}) };
          registerFocusResolver('find', (x) => (x === id ? t : null));
          setIslandFocus(null);
          const cam = new IslandFocusCamera();
          setIslandFocus({ kind: 'find', id });
          // (b4 r3: the framing it holds after any wait while Mallow steps aside; crowns as measured per height band and
          // side — world/sightBounds.ts `insideProp` — since finds are framed lower and may stand under a crown's edge)
          const target = new THREE.Vector3(0, 0.6, 0);
          const offset = new THREE.Vector3(0, 5, 12);
          cam.frame(1 / 30, { view: 'home', portrait: v.portrait, band: v.band, fov: 30, cinematic: false, tour: false, aspect: v.aspect, pet: petAt(0, 0), from: from(), obstacles: m.obstacles }, target, offset, 0.42, 0.53);
          expect(cam.framing(target, offset)).toBe(true);
          const c = target.clone().add(offset);
          for (const ob of m.obstacles) {
            expect(insideProp(ob, groundHeight(ob.x, ob.z), c.x, c.y, c.z), `${env} ${v.name} ${id}: the camera in ${ob.tag}`).toBe(false);
          }
        }
      }
    }
  });

  it('wide screens keep the thing clear of the care dock along the band’s right edge', () => {
    const cam = new IslandFocusCamera();
    const o = { view: 'home', portrait: false, band: WIDE, fov: 30, cinematic: false, tour: false, aspect: 1.6, pet: petAt(0, 0), from: from() };
    setIslandFocus({ kind: 'find', id: 'sea-glass' });
    const r = run(cam, 0.2, o);
    expect(r.shown.x).toBeLessThan(WIDE.right - 0.2);
    expect(r.shown.x).toBeGreaterThan(WIDE.left);
  });
});

describe('Mallow faces you on Home (wander.ts, walkMap.ts)', () => {
  const g = gaitFor(1);
  const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, bedBlooms: 3 });
  const roam = (faceHeading = 0) => ({ want: 'roam' as const, busy: false, faceHeading, night: 0 });

  it('day one: when the tour ends it stays home facing you a good while, then strolls only where it still faces you', () => {
    const brain = new WanderBrain(map, 1, 11);
    // the tour: held home
    for (let i = 0; i < 300; i += 1) brain.update(1 / 30, { ...roam(), want: 'home' });
    brain.welcome();
    let left = -1;
    for (let t = 0; t < WELCOME_REST[0] - 1; t += 1 / 30) {
      const f = brain.update(1 / 30, roam());
      if (!f.atHome && left < 0) left = t;
      expect(Math.abs(wrapAngle(f.heading))).toBeLessThan(0.4);
    }
    expect(left).toBe(-1);
    // its strolls from then on: every spot's activity still faces you, and it never sets off straight away from you
    const spots = new Set<string>();
    let away = 0;
    for (let t = 0; t < 1800; t += 1 / 30) {
      const f = brain.update(1 / 30, roam());
      if (f.spot && f.state === 'activity') spots.add(f.spot);
      if (f.state === 'activity' && Math.abs(wrapAngle(f.heading)) > FACE_FIRST + 0.05) away += 1;
    }
    expect(spots.size).toBeGreaterThan(1);
    expect(spots.has('door')).toBe(false);
    expect(away).toBe(0);
  });

  it('a stroll under way stops where it is for "Show me where"; stepping aside is brisk', () => {
    const brain = new WanderBrain(map, 2, 3);
    expect(brain.walkTo('flowers-right')).toBe(true);
    let f = brain.update(1 / 30, roam());
    for (let i = 0; i < 60 && f.state !== 'walk'; i += 1) f = brain.update(1 / 30, roam());
    expect(f.state).toBe('walk');
    brain.halt();
    for (let i = 0; i < 90; i += 1) f = brain.update(1 / 30, { ...roam(), busy: true });
    expect(f.moving).toBe(false);
    // briskly aside: the same way takes about 1 / ASIDE_PACE of a stroll's time
    const time = (aside: boolean) => {
      const b = new WanderBrain(map, 2, 3);
      b.update(1 / 30, roam());
      // (b10, Mallow's house: a lawn spot right of home, a little further forward than (0.95, 0.25), where the bigger
      // cottage's doorstep reaches now)
      expect(walkable(map, 0.95, 0.45)).toBe(true);
      const ok = aside ? b.stepAside(0.95, 0.45, 0) : b.visit({ id: 'there', x: 0.95, z: 0.45, face: 0, activity: 'look', weight: 1 });
      expect(ok).toBe(true);
      let t = 0;
      let fr = b.update(1 / 30, roam());
      while (fr.state !== 'arrive' && fr.state !== 'activity' && t < 30) {
        fr = b.update(1 / 30, roam());
        t += 1 / 30;
      }
      return t;
    };
    expect(time(true)).toBeLessThan(time(false) / (ASIDE_PACE * 0.7));
  });

  it('phones: no spot has a prop in front of its face along the phone camera’s line of sight — the mailbox included', () => {
    // (the old front view let the mailbox it came to admire stand in front of a small form's face)
    const sprout: Sight = { dx: Math.sin(THREE.MathUtils.degToRad(-7)), dz: Math.cos(THREE.MathUtils.degToRad(-7)), rise: Math.tan(THREE.MathUtils.degToRad(22)), face: 0.3 };
    const old = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, bedBlooms: 3 }).spots.find((s) => s.id === 'mailbox');
    expect(old && !inView(map.obstacles, old.x, old.z, undefined, sprout)).toBe(true);
    for (const yawDeg of [0, -7, -16]) {
      for (const face of [0.3, 0.45, 0.6]) {
        const yaw = THREE.MathUtils.degToRad(yawDeg);
        const sight: Sight = { dx: Math.sin(yaw), dz: Math.cos(yaw), rise: Math.tan(THREE.MathUtils.degToRad(22)), face };
        for (const stage of [1, 2, 3]) {
          const gg = gaitFor(stage);
          const m = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: gg.body, crown: gg.crown, bedBlooms: 3, sight });
          for (const s of m.spots) {
            const label = `yaw ${yawDeg} face ${face} stage ${stage} ${s.id}`;
            expect(inView(m.obstacles, s.x, s.z, undefined, sight), label).toBe(true);
            // an independent look: walk from the face toward the camera; nothing taller than the line of sight there
            for (const ob of m.obstacles) {
              const along = (ob.x - s.x) * sight.dx + (ob.z - s.z) * sight.dz;
              const side = Math.abs((ob.x - s.x) * sight.dz - (ob.z - s.z) * sight.dx);
              if (along <= 0 || side > Math.max(ob.r, ob.rTop)) continue;
              expect(face + sight.rise * Math.max(0, along - Math.max(ob.r, ob.rTop)), `${label} behind ${ob.tag}`).toBeGreaterThanOrEqual(ob.top);
            }
          }
        }
      }
    }
  });

  it('wide screens judge spots as before (no line of sight given)', () => {
    const before = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, bedBlooms: 3 });
    const again = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, bedBlooms: 3, sight: null });
    expect(again.spots).toEqual(before.spots);
  });
});
