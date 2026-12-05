/**
 * Moment batch, round 3 (Materials and Rewards up close):
 * - "Show me where" always shows the find: for every find spot, in every place, on phones and wide screens, the
 *   segment from the chosen camera to the find misses the rocks (the pond's rim stones, the stepping stones, measured
 *   from the built meshes) and the props (the walk map's obstacles);
 * - the habit's plot: soil, pebbles and edge leaves merged into the plant mesh, out of the shadow pass; the lawn makes
 *   room for it (no blades on a plot) and for a close-up (the blades between the lens and the thing mown);
 * - the tiny-step moment's timeline: the glance holds the plant ≥ 12 % of the screen for ≥ 1.2 s, the moment ≈ 3 s;
 *   Calm and reduced motion's cut (a dip, a still close view, a dip back: no camera motion);
 * - wide screens: the glance's glide keeps Mallow's face out from under the HUD's card.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ASIDE_WAIT_MAX, FIND_SIGHT_KEEP, FIND_SIGHT_Y, IslandFocusCamera, type FocusBand, type FramePet } from '@/game/scene/focusCamera';
import { registerFocusResolver, setIslandFocus } from '@/game/scene/islandFocus';
import { buildPathStones, buildPond, buildCottage } from '@/game/world/props';
import { groundHeight } from '@/game/world/island';
import { buildMeadowTrees, buildPlaces } from '@/game/world/places';
import { buildRealms } from '@/game/world/realms';
import { FIND_IDS } from '@/game/rules/finds';
import { findSpotIn, FIND_FOCUS_R } from '@/game/world/findSpots';
import { measurePiece, measurePieces } from '@/game/world/walkMeasure';
import { buildWalkMap, cottageShown, isRealm, type Piece } from '@/game/world/walkMap';
import { sightBlockedTo, sightRocks } from '@/game/world/sightBounds';
import { gaitFor } from '@/game/pet/gait';
import { buildPlantParts, PlantLayer, placeSpot, plotHeight, PLANT_SPOTS } from '@/game/world/rooted';
import type { PlantSpecies, PlantStage } from '@/game/rules/rooted';
import { lawnKeep, setLawnFocus } from '@/game/world/lawnClear';
import { plantShot, StepMoment, type PlantShot } from '@/game/scene/stepMoment';
import { useStage } from '@/game/scene/stageStore';
import type { WorldDirector } from '@/game/scene/WorldDirector';

const TREES = buildMeadowTrees().map((t) => measurePiece(t, 'tree')!);
const COTTAGE = measurePiece(buildCottage().group, 'cottage')!;
const ENVS = ['env-meadow', 'env-woodland', 'env-moonlight', 'env-greenhouse', 'env-blossom', 'env-starbloom', 'env-prism', 'env-cherry', 'env-cove'] as const;

describe('"Show me where" always shows the find (focusCamera.ts, world/sightBounds.ts)', () => {
  const PHONE: FocusBand = { top: 0.197, bottom: 0.778, left: 0, right: 1 };
  const SHORT: FocusBand = { top: 0.202, bottom: 0.718, left: 0, right: 1 };
  const WIDE: FocusBand = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 };
  const g = gaitFor(2);
  const petAt = (x: number, z: number): FramePet => ({ x, y: groundHeight(x, z), z, h: 1.15, r: g.body, crown: 0.74 });
  const from = () => ({ pos: new THREE.Vector3(0, 6.2, 13.4), aim: new THREE.Vector3(0, 0.55, 0), focus: { x: 0.42, y: 0.53 } });
  // the rocks a camera must see past, measured from the built meshes (as the director does once)
  const scene = new THREE.Group();
  scene.add(buildPond(), buildPathStones());
  const ROCKS = sightRocks(scene);
  const PIECES: Record<string, Piece[]> = {};
  for (const [id, gr] of Object.entries(buildPlaces().groups)) PIECES[id] = measurePieces(gr, id);
  for (const r of buildRealms()) PIECES[r.id] = measurePieces(r.group, r.id);

  /** Run the camera side for `s` seconds (from the Home framing each frame); the last target and offset. */
  function run(cam: IslandFocusCamera, s: number, o: Parameters<IslandFocusCamera['frame']>[1]) {
    const target = new THREE.Vector3();
    const offset = new THREE.Vector3();
    for (let t = 0; t < s; t += 1 / 30) {
      target.set(0, 0.6, 0);
      offset.set(0, 5, 12);
      cam.frame(1 / 30, { ...o, cinematic: false, tour: false }, target, offset, 0.42, 0.53);
    }
    return { target, offset };
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    setIslandFocus(null);
  });
  afterEach(() => {
    setIslandFocus(null);
    vi.useRealTimers();
  });

  it('measures the 16 rim stones and the 6 stepping stones from the built meshes', () => {
    expect(ROCKS).toHaveLength(22);
    for (const r of ROCKS) {
      expect(r.r).toBeGreaterThan(0.05);
      expect(r.r).toBeLessThan(0.3);
      expect(r.y1).toBeGreaterThan(r.y0);
    }
  });

  // (one test per place: each well inside the unit limit when the whole suite shares the machine)
  for (const env of ENVS) it(`every find in ${env}, phones and wide screens: the segment from the chosen camera to the find misses rocks and props`, () => {
    const views = [
      { name: '390×664', portrait: true, aspect: 390 / 664, band: SHORT },
      { name: '390×844', portrait: true, aspect: 390 / 844, band: PHONE },
      { name: 'desktop', portrait: false, aspect: 1.6, band: WIDE },
    ];
    const blocked: string[] = [];
    let total = 0;
    {
      const pieces = [...(isRealm(env) ? [] : TREES), ...(cottageShown(env) ? [COTTAGE] : []), ...(PIECES[env] ?? [])];
      const m = buildWalkMap({ env, pieces, body: g.body, crown: g.crown });
      for (const v of views) {
        for (const id of FIND_IDS) {
          const sp = findSpotIn(id, env);
          const y = sp.float ? -0.033 : groundHeight(sp.x, sp.z);
          const t = { x: sp.x, z: sp.z, r: FIND_FOCUS_R, y, ...(sp.look ? { turn: sp.look.turn, elev: sp.look.elev } : {}) };
          registerFocusResolver('find', (x) => (x === id ? t : null));
          setIslandFocus(null);
          const cam = new IslandFocusCamera();
          setIslandFocus({ kind: 'find', id });
          // (the framing it holds — after any wait while Mallow steps aside)
          const target = new THREE.Vector3(0, 0.6, 0);
          const offset = new THREE.Vector3(0, 5, 12);
          cam.frame(1 / 30, { view: 'home', portrait: v.portrait, band: v.band, fov: 30, cinematic: false, tour: false, aspect: v.aspect, pet: petAt(0, 0), from: from(), obstacles: m.obstacles, rocks: ROCKS }, target, offset, 0.42, 0.53);
          expect(cam.framing(target, offset), `${env} ${v.name} ${id}`).toBe(true);
          expect(cam.info().sight, `${env} ${v.name} ${id}`).toBe(true);
          const c = target.clone().add(offset);
          total += 1;
          const hit = sightBlockedTo(c, { x: sp.x, y: y + FIND_SIGHT_Y, z: sp.z }, ROCKS, m.obstacles, FIND_SIGHT_KEEP);
          if (hit) blocked.push(`${env} ${v.name} ${id}: ${hit.kind} ${hit.kind === 'rock' ? hit.index : (m.obstacles[hit.index] as { tag?: string }).tag} at ${hit.s.toFixed(2)}`);
        }
      }
    }
    expect(blocked, blocked.join('\n')).toEqual([]);
    expect(total).toBe(3 * FIND_IDS.length);
  });

  it('frames a find lower than before (≈ 35° down, the find and its neighbours fill the shot), steeper only where something stands in the way', () => {
    const SEA = findSpotIn('sea-glass', 'env-meadow');
    const y = groundHeight(SEA.x, SEA.z);
    registerFocusResolver('find', (x) => (x === 'sea-glass' ? { x: SEA.x, z: SEA.z, r: FIND_FOCUS_R, y } : null));
    const m = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown });
    const cam = new IslandFocusCamera();
    setIslandFocus({ kind: 'find', id: 'sea-glass' });
    const { target, offset } = run(cam, ASIDE_WAIT_MAX + 0.3, { view: 'home', portrait: true, band: PHONE, fov: 30, cinematic: false, tour: false, aspect: 390 / 844, pet: petAt(0, 0), from: from(), obstacles: m.obstacles, rocks: ROCKS });
    const elev = Math.asin(offset.y / offset.length());
    // (the round-2 view looked down 52° from 3.1 away, and the sea glass sat behind a rim stone)
    expect(THREE.MathUtils.radToDeg(elev)).toBeLessThan(52);
    expect(offset.length()).toBeLessThan(3.0);
    expect(sightBlockedTo(target.clone().add(offset), { x: SEA.x, y: y + FIND_SIGHT_Y, z: SEA.z }, ROCKS, m.obstacles, FIND_SIGHT_KEEP)).toBeNull();
  });
});

describe('the habit’s plot (world/rooted.ts) and the lawn making room (world/lawnClear.ts)', () => {
  const view = (spot: number, stage: PlantStage = 'seedling', species: PlantSpecies = 'birch') => ({ habitId: `h${spot}`, name: 'Morning walk', species, spot, stage });
  const tris = (g: THREE.BufferGeometry) => g.getAttribute('position').count / 3;

  it('a plot of its own: soil, pebbles and edge leaves (~190 triangles), the same size through the young stages', () => {
    const sizes: number[] = [];
    for (const stage of ['seedling', 'leafy', 'bud'] as PlantStage[]) {
      const { cast, plot } = buildPlantParts(view(0, stage), 1.7, 2.2);
      expect(tris(plot)).toBeGreaterThan(150);
      expect(tris(plot)).toBeLessThan(220);
      plot.computeBoundingBox();
      sizes.push(plot.boundingBox!.max.x - plot.boundingBox!.min.x);
      // the plot is part of the plant's own attributes (one mesh, one draw)
      for (const name of Object.keys(cast.attributes)) expect(plot.getAttribute(name), name).toBeTruthy();
    }
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(1e-6);
    // the soil domes gently and its turned rim stands proud of the dome's line
    expect(plotHeight(0, 0.05)).toBeCloseTo(0.05, 5);
    expect(plotHeight(0.8, 0.05)).toBeGreaterThan(plotHeight(0.6, 0.05) - 0.01);
    expect(plotHeight(1, 0.05)).toBeLessThan(0);
  });

  it('ten plants are still one mesh, and the shadow map draws only the plants and tags (no plots)', () => {
    const layer = new PlantLayer();
    layer.set(PLANT_SPOTS.map((_, i) => view(i, 'bloom', (['reeds', 'birch', 'lavender', 'moonflower', 'berry', 'shrub'] as PlantSpecies[])[i % 6]!)), 'env-meadow', [], false);
    const info = layer.shadowInfo();
    expect(layer.mesh.children).toHaveLength(0);
    expect(info.triangles - info.shadowTriangles).toBeGreaterThan(10 * 150); // the plots
    // the shadow pass narrows the draw range to the plants and tags, and gives it back afterwards
    const geo = layer.mesh.geometry;
    const before = { ...geo.drawRange };
    layer.mesh.onBeforeShadow(null as never, null as never, new THREE.Camera(), null as never, geo, null as never, null as never);
    expect(geo.drawRange.count).toBe(info.shadowTriangles * 3);
    layer.mesh.onAfterShadow(null as never, null as never, new THREE.Camera(), null as never, geo, null as never, null as never);
    expect(geo.drawRange).toEqual(before);
  });

  it('no blade on a plot; a close-up mows the blades between the lens and the plant, not those beyond; Home is untouched', () => {
    const layer = new PlantLayer();
    layer.set([view(0)], 'env-meadow', [], false);
    const p = layer.where('h0')!;
    const gy = groundHeight(p.x, p.z);
    const farCam = { x: 0, y: 3, z: 9.5 };
    setLawnFocus(0, 0, 0, 0);
    expect(lawnKeep(p.x, gy, p.z, farCam)).toBe(0); // on the plot
    expect(lawnKeep(p.x + 0.6, gy, p.z, farCam)).toBe(1); // the lawn round it
    // the step moment's close-up from the plant's front-right
    const cam = { x: p.x + 0.6, y: gy + 1.1, z: p.z + 1.4 };
    setLawnFocus(p.x, gy + 0.1, p.z, 1);
    // (mown short toward the lens: gone at its foot, shorter half-way, full height beyond the plant)
    const foot = lawnKeep(p.x + 0.6, gy, p.z + 1.4, cam);
    const between = lawnKeep(p.x + 0.36, gy, p.z + 0.84, cam);
    const beyond = lawnKeep(p.x - 0.5, gy, p.z - 1.2, cam);
    expect(foot).toBeLessThan(0.15);
    expect(between).toBeLessThan(0.5);
    expect(between).toBeGreaterThan(foot);
    expect(beyond).toBeGreaterThan(0.95);
    // (and nothing changes at Home, far away from any close-up)
    setLawnFocus(0, 0, 0, 0);
    expect(lawnKeep(p.x + 0.36, gy, p.z + 0.84, cam)).toBe(1);
  });
});

describe('the glance holds the plant ≥ 12 % of the screen for ≥ 1.2 s (stepMoment.ts, the director’s glide)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    useStage.setState({ view: 'home' });
  });
  afterEach(() => vi.useRealTimers());

  const VIEWS = [
    { name: '390×844', aspect: 390 / 844, band: { top: 0.197, bottom: 0.778, left: 0, right: 1 }, fx: 0.45, fy: 0.45 },
    { name: '390×664', aspect: 390 / 664, band: { top: 0.202, bottom: 0.718, left: 0, right: 1 }, fx: 0.45, fy: 0.45 },
    { name: 'desktop', aspect: 1.6, band: { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 }, fx: 0.33, fy: 0.57 },
  ];

  it('every plant spot, on phones and wide screens, as the director glides there and back', () => {
    const g = gaitFor(2);
    const report: string[] = [];
    for (const v of VIEWS) {
      for (const spot of PLANT_SPOTS.keys()) {
        const layer = new PlantLayer();
        layer.set([{ habitId: 'h', name: 'Morning walk', species: 'birch', spot, stage: 'seedling' }], 'env-meadow', [], false);
        const camera = new THREE.PerspectiveCamera(30, v.aspect, 0.1, 200);
        const home = { target: new THREE.Vector3(0, 0.55, 0), offset: new THREE.Vector3(0, 2.6, 9.2) };
        const camPos = home.target.clone().add(home.offset);
        const camTarget = home.target.clone();
        const focus = { x: v.fx, y: v.fy };
        const pet = { root: { position: new THREE.Vector3(0, groundHeight(0, 0), 0) }, height: 1, getBase: () => 'idle', play: () => undefined };
        const brain = { interrupt: () => undefined, frame: { x: 0, z: 0 }, faceToward: () => undefined, faceViewerQuick: () => undefined };
        const d = { pet, wander: brain, islands: { plants: layer }, vfx: { burst: () => undefined, emit: () => undefined } } as unknown as WorldDirector;
        const m = new StepMoment(camera, { release: () => undefined, grew: () => undefined });
        const place = () => {
          camera.position.copy(camPos);
          camera.lookAt(camTarget);
          camera.updateMatrixWorld();
          camera.updateProjectionMatrix();
          const e = camera.projectionMatrix.elements;
          e[8] = 1 - 2 * focus.x;
          e[9] = -(1 - 2 * focus.y);
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
        };
        place();
        const input = { band: v.band, portrait: v.aspect < 0.95, fov: 30, aspect: v.aspect, follow: new THREE.Vector3(), pet: pet.root.position, petHeight: 1.15, petRadius: g.body, obstacles: [], from: { pos: camPos, aim: camTarget, focus } };
        m.beat(d, { reduced: false, lowStim: false, view: 'home', watching: false, cinematic: false });
        m.plant(d, 'h', false, { band: v.band, portrait: v.aspect < 0.95, tour: false, reduced: false, lowStim: false });
        const dt = 1 / 60;
        const k = 1 - Math.exp(-9 * dt);
        let at12 = 0;
        let run = 0;
        for (let t = 0; t < 3.2; t += dt) {
          vi.advanceTimersByTime(1000 / 60);
          m.update(dt, d, { view: 'home', reduced: false });
          layer.update(dt, 0, false);
          const target = home.target.clone();
          const offset = home.offset.clone();
          const f = m.shapeCamera(dt, input, target, offset, v.fx, v.fy);
          camPos.lerp(target.clone().add(offset), m.glancing ? k : 1 - Math.exp(-2.2 * dt));
          camTarget.lerp(target, m.glancing ? k : 1 - Math.exp(-2.2 * dt));
          focus.x += (f.x - focus.x) * k;
          focus.y += (f.y - focus.y) * k;
          place();
          const s = m.measure(d, 'h');
          const inFrame = !!s && s.x > 0 && s.x < 1 && s.y > 0 && s.y < 1;
          run = inFrame && s!.share >= 0.12 ? run + dt : 0;
          at12 = Math.max(at12, run);
        }
        report.push(`${v.name} spot ${spot}: ${at12.toFixed(2)} s`);
        expect(at12, `${v.name} spot ${spot}`).toBeGreaterThanOrEqual(1.2);
        // (and the whole moment is about 3 s)
        expect(m.info().t).toBe(-1);
      }
    }
    expect(report).toHaveLength(30);
  });

  it('wide screens: the glide there and back keeps Mallow’s face out from under the HUD’s card (the reviewer’s case)', () => {
    const g = gaitFor(2);
    const plants = PLANT_SPOTS.map((_, k) => ({ ...placeSpot(k, [...TREES, COTTAGE]), r: 0.2, top: 0.3 }));
    const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, plants });
    const WIDE = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 };
    // Mallow at the cottage door (the reviewer walked it there), the Morning walk's plant on the front-right lawn.
    // (b10, Mallow's house: the old cottage's door spot, (1.15, −0.95), kept as the reviewer's case: the glide logic is
    // the same wherever Mallow stands. The bigger cottage's door spot is nearer home, where the glance to this plant
    // passes the card about as long as it did from the flowers beside it before: measured in house-world.test.ts.)
    const px = 1.15;
    const pz = -0.95;
    const pet = { x: px, y: groundHeight(px, pz), z: pz, h: 1.15, r: g.body };
    const from = { pos: { x: px * 0.6, y: 3.2, z: pz * 0.6 + 9.6 }, aim: { x: px * 0.6, y: 0.55, z: pz * 0.6 }, focus: { x: 0.33, y: 0.57 } };
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    const p = plants[0]!;
    plantShot({ plant: { x: p.x, z: p.z, top: 0.19 }, viewAz: 0, portrait: false, band: WIDE, fov: 30, aspect: 1.6, pet, obstacles: map.obstacles, from }, out);
    expect(out.clear).toBe(true);
    expect(out.hud).toBe(0);
    // the plant still stands clear of the care dock along the band's right edge
    expect(out.fx).toBeLessThan(WIDE.right - 0.085 - 0.05);
    // every other spot: never more than a brief pass (and most none)
    let none = 0;
    for (const q of plants) {
      plantShot({ plant: { x: q.x, z: q.z, top: 0.19 }, viewAz: 0, portrait: false, band: WIDE, fov: 30, aspect: 1.6, pet, obstacles: map.obstacles, from }, out);
      expect(out.hud).toBeLessThanOrEqual(0.4);
      if (out.hud === 0) none += 1;
    }
    expect(none).toBeGreaterThanOrEqual(7);
  });
});
