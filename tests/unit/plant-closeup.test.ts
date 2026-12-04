/**
 * b6 (world, Materials 2 → 2.5): the plant close-up. The previous review: "the plant close-up: the soil looks rough and
 * the habit's sign gets cut off at the edge". These pin:
 * - the tiny-step close-up frames the plant and its name tag inside the free band, the tag and the plant's foot with a
 *   margin, on 390×844 and 390×664 phones (the Today sheet at its peek, and half up when a check comes from the
 *   keyboard) and on a 1280×800 desktop, for every plant spot, small or grown: nothing of the board under the HUD, the
 *   sheet, the care button, the care dock or a toast;
 * - the board is seen from the front: within TAG_FACE of the way it faces for nearly every shot (it is turned a little
 *   on its stake toward the side the close-up looks from, still reading on Home);
 * - the soil reads soft and finished: smooth shading and smooth colour (no faceted mottling), the world's soil browns
 *   (not near-black), a rolled rim whose crest catches the light, gentler crumbs and a faint relief up close in the
 *   shader, and about the same triangles as before.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FRAME_MARGIN, frameBox, MIN_PLANT_SHARE, plantShot, TAG_FACE, type PlantShot } from '@/game/scene/stepMoment';
import { buildPlantParts, PlantLayer, placeSpot, PLANT_SPOTS, plantTagFaceAz, plantTagPoints, plantTagTurn, PLOT_R } from '@/game/world/rooted';
import { groundHeight } from '@/game/world/island';
import { buildMeadowTrees } from '@/game/world/places';
import { buildCottage } from '@/game/world/props';
import { measurePiece } from '@/game/world/walkMeasure';
import { buildWalkMap, HOME } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';
import { wrapAngle } from '@/game/pet/wander';
import type { PlantSpecies, PlantStage } from '@/game/rules/rooted';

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
const onScreen = (cam: THREE.Camera, v: THREE.Vector3) => {
  const p = v.clone().project(cam);
  return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
};

/** The bands Home leaves the world (useStage band): phones with the sheet at its peek, and half up (the keyboard). */
const VIEWS = [
  { name: '390×844', portrait: true, aspect: 390 / 844, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.197, bottom: 0.778, left: 0, right: 1 } },
  { name: '390×664', portrait: true, aspect: 390 / 664, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.202, bottom: 0.718, left: 0, right: 1 } },
  { name: '390×844 keyboard', portrait: true, aspect: 390 / 844, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.197, bottom: 0.486, left: 0, right: 1 } },
  { name: '390×664 keyboard', portrait: true, aspect: 390 / 664, viewAz: THREE.MathUtils.degToRad(-7), band: { top: 0.202, bottom: 0.443, left: 0, right: 1 } },
  { name: '1280×800', portrait: false, aspect: 1280 / 800, viewAz: 0, band: { top: 0.1, bottom: 0.94, left: 0.02, right: 0.633 } },
] as const;

describe('the plant close-up frames the habit’s name tag (stepMoment.ts plantShot, b6)', () => {
  const g = gaitFor(2);
  const plants = PLANT_SPOTS.map((_, k) => ({ ...placeSpot(k, [...TREES, COTTAGE]), r: 0.2, top: 0.3 }));
  const map = buildWalkMap({ env: 'env-meadow', pieces: [...TREES, COTTAGE], body: g.body, crown: g.crown, plants });
  const pet = { x: HOME.x, y: groundHeight(HOME.x, HOME.z), z: HOME.z, h: 1.15, r: g.body };
  const tagPts = Array.from({ length: 5 }, () => new THREE.Vector3());

  it('keeps the whole name tag and the plant’s foot inside the band with a margin, on phones (sheet down or half up) and desktop', () => {
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    const bad: string[] = [];
    let n = 0;
    for (const v of VIEWS) {
      const box = frameBox(v.band, v.portrait);
      for (const [k, p] of plants.entries()) {
        for (const top of [0.19, 0.3, 0.85]) {
          plantShot({ plant: { x: p.x, z: p.z, top }, viewAz: v.viewAz, portrait: v.portrait, band: v.band, fov: 30, aspect: v.aspect, pet, obstacles: map.obstacles }, out);
          const label = `${v.name} spot ${k} top ${top}`;
          n += 1;
          expect(out.tagOut, label).toBe(0);
          const cam = cameraFor(out.aim, out.offset, out.fx, out.fy, v.aspect);
          const gy = groundHeight(p.x, p.z);
          const pts = [...plantTagPoints(p.x, p.z, gy, tagPts), new THREE.Vector3(p.x, gy, p.z)];
          for (const q of pts) {
            const s = onScreen(cam, q);
            // (a hair of slack for the projection's rounding)
            if (s.x < box.left - 0.003 || s.x > box.right + 0.003 || s.y < box.top - 0.003 || s.y > box.bottom + 0.003) bad.push(`${label}: ${s.x.toFixed(3)},${s.y.toFixed(3)}`);
          }
          // the plant's top stays in the band too (the margin is the tag's and the foot's)
          const tip = onScreen(cam, new THREE.Vector3(p.x, gy + top, p.z));
          if (tip.y < v.band.top - 0.003) bad.push(`${label}: top at ${tip.y.toFixed(3)}`);
          // and it still stands big: ≥ 12 % with the sheet down, ≥ 10 % in the keyboard's small band
          const share = onScreen(cam, new THREE.Vector3(p.x, gy, p.z)).y - tip.y;
          expect(share, label).toBeGreaterThanOrEqual(v.name.includes('keyboard') ? 0.1 : MIN_PLANT_SHARE);
        }
      }
    }
    expect(n).toBe(VIEWS.length * PLANT_SPOTS.length * 3);
    expect(bad.slice(0, 12)).toEqual([]);
    // the margin is real: a few percent of the screen on every side
    expect(FRAME_MARGIN.y).toBeGreaterThanOrEqual(0.03);
    expect(FRAME_MARGIN.x).toBeGreaterThanOrEqual(0.03);
    // phones keep clear of the care button's column, wide screens of the dock and the toast's lane
    expect(frameBox(VIEWS[0].band, true).right).toBeLessThanOrEqual(0.8);
    expect(frameBox(VIEWS[4].band, false).bottom).toBeLessThanOrEqual(0.76);
  });

  it('sees the board from the front: within TAG_FACE of the way it faces for nearly every shot, and every front spot', () => {
    const out: PlantShot = { aim: new THREE.Vector3(), offset: new THREE.Vector3(), fx: 0, fy: 0, clear: false, petBehind: false };
    let readable = 0;
    let n = 0;
    const misses: string[] = [];
    for (const v of VIEWS) {
      for (const [k, p] of plants.entries()) {
        for (const top of [0.19, 0.3]) {
          plantShot({ plant: { x: p.x, z: p.z, top }, viewAz: v.viewAz, portrait: v.portrait, band: v.band, fov: 30, aspect: v.aspect, pet, obstacles: map.obstacles }, out);
          const face = Math.abs(wrapAngle(Math.atan2(out.offset.x, out.offset.z) - plantTagFaceAz(p.x, p.z)));
          n += 1;
          if (face <= TAG_FACE + 0.06) readable += 1;
          // the front lawns' spots (the first habits' plants, the ones phones show on Home) always read
          else if ([0, 1, 4, 5, 6, 7].includes(k)) misses.push(`${v.name} spot ${k}: ${face.toFixed(2)}`);
        }
      }
    }
    expect(misses).toEqual([]);
    expect(readable / n).toBeGreaterThan(0.85);
  });

  it('turns each board a little on its stake toward its close-up side, still facing the Home camera within 29°', () => {
    for (const [x, z] of PLANT_SPOTS) {
      const t = plantTagTurn(x, z);
      expect(Math.abs(t)).toBeLessThanOrEqual(0.5);
      const home = Math.atan2(0 - x, 7.5 - z);
      expect(Math.abs(wrapAngle(plantTagFaceAz(x, z) - home))).toBeLessThanOrEqual(0.5 + 1e-9);
    }
    // the side spots turn the most, the front-middle ones hardly at all
    expect(Math.abs(plantTagTurn(...(PLANT_SPOTS[3] as [number, number])))).toBeGreaterThan(0.4);
    expect(Math.abs(plantTagTurn(...(PLANT_SPOTS[4] as [number, number])))).toBeLessThan(0.15);
    // the built board matches the points the camera frames (its corners, turned with it)
    const { cast } = buildPlantParts({ habitId: 'h', name: 'Drink water', species: 'reeds', spot: 3, stage: 'bud' }, PLANT_SPOTS[3]![0], PLANT_SPOTS[3]![1]);
    const gy = groundHeight(PLANT_SPOTS[3]![0], PLANT_SPOTS[3]![1]);
    const pts = plantTagPoints(PLANT_SPOTS[3]![0], PLANT_SPOTS[3]![1], gy, tagPts).slice(0, 4);
    const pos = cast.getAttribute('position');
    for (const c of pts) {
      let best = Infinity;
      for (let i = 0; i < pos.count; i += 1) best = Math.min(best, Math.hypot(pos.getX(i) - c.x, pos.getY(i) - c.y, pos.getZ(i) - c.z));
      // (a corner of the board's front face: within its thickness)
      expect(best).toBeLessThan(0.012);
    }
  });
});

describe('the habit’s plot reads as soft, finished soil (world/rooted.ts, b6)', () => {
  const view = (stage: PlantStage, species: PlantSpecies = 'reeds') => ({ habitId: 'h', name: 'Drink water', species, spot: 0, stage });
  /** The soil's own vertices (they carry the soil's texel in the atlas). */
  function soil(stage: PlantStage) {
    const { plot } = buildPlantParts(view(stage), 1.74, 2.27);
    const uv = plot.getAttribute('uv');
    const pos = plot.getAttribute('position');
    const nor = plot.getAttribute('normal');
    const col = plot.getAttribute('color');
    const idx: number[] = [];
    for (let i = 0; i < uv.count; i += 1) if (Math.abs(uv.getY(i) - 0.03) < 1e-4) idx.push(i);
    return { plot, idx, pos, nor, col };
  }
  const lum = (r: number, g: number, b: number) => {
    const c = new THREE.Color(r, g, b);
    const s = { r: 0, g: 0, b: 0 };
    c.getRGB(s, THREE.SRGBColorSpace);
    return 0.2126 * s.r + 0.7152 * s.g + 0.0722 * s.b;
  };

  it('is smooth: one normal and one colour wherever its triangles meet (no faceted mottling)', () => {
    const { idx, pos, nor, col } = soil('bud');
    expect(idx.length).toBeGreaterThan(300);
    const seen = new Map<string, number>();
    let worstN = 0;
    let worstC = 0;
    for (const i of idx) {
      const key = `${pos.getX(i).toFixed(5)},${pos.getY(i).toFixed(5)},${pos.getZ(i).toFixed(5)}`;
      const j = seen.get(key);
      if (j === undefined) {
        seen.set(key, i);
        continue;
      }
      worstN = Math.max(worstN, Math.hypot(nor.getX(i) - nor.getX(j), nor.getY(i) - nor.getY(j), nor.getZ(i) - nor.getZ(j)));
      worstC = Math.max(worstC, Math.abs(col.getX(i) - col.getX(j)) + Math.abs(col.getY(i) - col.getY(j)) + Math.abs(col.getZ(i) - col.getZ(j)));
    }
    expect(worstN).toBeLessThan(1e-4);
    expect(worstC).toBeLessThan(1e-4);
  });

  it('wears the world’s soil browns, light enough to read, with a rolled rim whose crest catches the light', () => {
    const { idx, pos, col } = soil('bud');
    let lo = Infinity;
    let hi = 0;
    const ring = (rk: number) => {
      let sum = 0;
      let k = 0;
      for (const i of idx) {
        const r = Math.hypot(pos.getX(i) - 1.74, pos.getZ(i) - 2.27) / PLOT_R;
        if (Math.abs(r - rk) < 0.06) {
          sum += lum(col.getX(i), col.getY(i), col.getZ(i));
          k += 1;
        }
      }
      return sum / Math.max(1, k);
    };
    for (const i of idx) {
      const r = Math.hypot(pos.getX(i) - 1.74, pos.getZ(i) - 2.27) / PLOT_R;
      if (r > 0.86) continue; // (the moss creeping up its foot)
      const l = lum(col.getX(i), col.getY(i), col.getZ(i));
      lo = Math.min(lo, l);
      hi = Math.max(hi, l);
    }
    // never near-black (the old rim was #432817), never pale
    expect(lo).toBeGreaterThan(0.25);
    expect(hi).toBeLessThan(0.5);
    // the crest (80 % of the radius) lighter than the heaped soil just inside it
    expect(ring(0.8)).toBeGreaterThan(ring(0.55));
  });

  it('keeps its triangles: about 200 (it casts no shadow), the same plot through the young stages', () => {
    for (const stage of ['seedling', 'leafy', 'bud'] as PlantStage[]) {
      const { plot } = buildPlantParts(view(stage), 1.74, 2.27);
      const tris = plot.getAttribute('position').count / 3;
      expect(tris).toBeGreaterThan(170);
      expect(tris).toBeLessThanOrEqual(210);
    }
  });

  it('gives the soil gentle crumbs and a faint relief up close, in the plants’ own shader (no new draw)', () => {
    const layer = new PlantLayer();
    const mat = layer.mesh.material as THREE.MeshStandardMaterial;
    const lib = THREE.ShaderLib.standard;
    const shader = { uniforms: THREE.UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader } as unknown as THREE.WebGLProgramParametersWithUniforms;
    mat.onBeforeCompile(shader, null as never);
    const fs = THREE.ShaderChunk.normal_fragment_maps ? shader.fragmentShader : '';
    // the crumbs: ±10 % (they were ±22 %), fading by Home's distance
    expect(fs).toContain('0.92 + 0.18 * tcSc');
    // the relief: the soil's normal tilted by the crumbs' slope, after the normal is set up and before the light
    const relief = fs.indexOf('normal = normalize(normal - (viewMatrix');
    expect(relief).toBeGreaterThan(fs.indexOf('#include <normal_fragment_begin>'));
    expect(relief).toBeLessThan(fs.indexOf('#include <lights_fragment_begin>'));
    // its edge a shade deeper, like the kit's ink outlines
    expect(fs).toContain('1.0 - 0.32 * tcEdge');
    expect(mat.customProgramCacheKey()).toContain('rooted-plants-v6');
    layer.dispose();
  });
});
