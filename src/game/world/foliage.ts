/**
 * Living foliage: instanced wind-swayed grass, a flower meadow that grows
 * with the user's progress (every completed step can bloom a flower),
 * puff trees, a blossom tree, bushes, and mushroom clusters.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom, fbm2, noise3 } from './noise';
import { blocked, ISLAND_R, TREE_A, TREE_B } from './layout';
import { groundHeight } from './island';
import { glslColor, NIGHT, SEASON_UNIFORMS } from './palette';

export const WORLD_TIME = { value: 0 };
export const WIND = { value: 1 };

/** Extra shader work layered on the wind sway (per material). */
interface ShaderHooks {
  uniforms?: Record<string, THREE.IUniform>;
  /** Declarations prepended to the vertex shader. */
  vertexPars?: string;
  /** Runs after the sway, in local space (`transformed`). */
  vertex?: string;
  /** Edits the fragment shader. */
  fragment?: (fs: string) => string;
}

/** Wind sway (shader-cookbook recipe c) for instanced foliage. */
function windify(mat: THREE.Material, key: string, strength = 0.09, hooks: ShaderHooks = {}) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WORLD_TIME;
    shader.uniforms.uWind = WIND;
    Object.assign(shader.uniforms, hooks.uniforms);
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + (hooks.vertexPars ?? '') + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
       #ifdef USE_INSTANCING
         float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 1.3;
       #else
         float phase = 0.0;
       #endif
       float hgt = max(position.y, 0.0);
       float gust = 0.6 + 0.4 * sin(uTime * 0.6 + phase * 0.3);
       transformed.x += sin(uTime * 1.7 + phase) * ${strength.toFixed(3)} * hgt * 4.0 * gust * uWind;
       transformed.z += cos(uTime * 1.3 + phase) * ${(strength * 0.6).toFixed(3)} * hgt * 4.0 * gust * uWind;
       ${hooks.vertex ?? ''}`,
    );
    if (hooks.fragment) shader.fragmentShader = hooks.fragment(shader.fragmentShader);
  };
  mat.customProgramCacheKey = () => `wind-${key}`;
}

/** Average the normals of coincident vertices (seams, apexes, cap rims) so reshaped primitives shade smoothly. */
export function smoothByPosition(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const groups = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i += 1) {
    const k = `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
    const ids = groups.get(k);
    if (ids) ids.push(i);
    else groups.set(k, [i]);
  }
  const v = new THREE.Vector3();
  for (const ids of groups.values()) {
    if (ids.length < 2) continue;
    v.set(0, 0, 0);
    for (const i of ids) v.x += nor.getX(i), v.y += nor.getY(i), v.z += nor.getZ(i);
    v.normalize();
    for (const i of ids) nor.setXYZ(i, v.x, v.y, v.z);
  }
  nor.needsUpdate = true;
  return g;
}

function scatter(count: number, seed: number, pad: number, filter?: (x: number, z: number) => boolean): THREE.Vector3[] {
  const rand = seededRandom(seed);
  const out: THREE.Vector3[] = [];
  let guard = 0;
  while (out.length < count && guard < count * 30) {
    guard += 1;
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * (ISLAND_R - 0.2);
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blocked(x, z, pad)) continue;
    if (filter && !filter(x, z)) continue;
    out.push(new THREE.Vector3(x, groundHeight(x, z), z));
  }
  return out;
}

function bladeGeometry(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const w = 0.032;
  const h = 0.15;
  const rows = 4;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const root = new THREE.Color('#79bd58');
  const tip = new THREE.Color('#cdee94');
  const c = new THREE.Color();
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    const ww = w * (1 - t * 0.92);
    const bend = t * t * 0.06;
    pos.push(-ww, t * h, bend, ww, t * h, bend);
    c.copy(root).lerp(tip, Math.pow(t, 1.3));
    col.push(c.r, c.g, c.b, c.r, c.g, c.b);
  }
  for (let i = 0; i < rows; i += 1) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Normals point up so blades shade like the lawn they grow from (no dark backsides).
  const n = g.getAttribute('normal');
  for (let i = 0; i < n.count; i += 1) n.setXYZ(i, 0, 1, 0.25);
  return g;
}

/**
 * three r187 flips the normal on back faces of DoubleSide materials (`normal *= faceDirection`), which lit
 * every blade seen from behind from below — about half the lawn rendered dark. Blades keep their up-facing
 * normals on both sides.
 */
const NORMAL_NO_FLIP = THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', '');

/** Winter hoar frost on the blades (most on the tips). */
const FROST_TIP = '#dfeee6';
/** A blade's own gradient (bladeGeometry) and each season's: [root, tip]. */
const BLADE: [string, string] = ['#79bd58', '#cdee94'];
const SEASON_BLADE: Record<'spring' | 'summer' | 'autumn', [string, string]> = {
  // fresh, light yellow-green tips
  spring: ['#86d05c', '#e6f8a4'],
  // deep, saturated green
  summer: ['#4f9c3a', '#a2d65c'],
  // olive roots, honey-gold tips (still a little green)
  autumn: ['#7f9e48', '#dcc874'],
};
const blade = (c: [string, string]) => `mix(${glslColor(c[0])}, ${glslColor(c[1])}, tcT)`;

export function buildGrass(count = 2400): THREE.InstancedMesh {
  const geo = bladeGeometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  windify(mat, 'grass-up', 0.1, {
    uniforms: { uFrost: SEASON_UNIFORMS.uFrost, uSpring: SEASON_UNIFORMS.uSpring, uSummer: SEASON_UNIFORMS.uSummer, uAutumn: SEASON_UNIFORMS.uAutumn },
    vertexPars: 'varying float vTcTip;\n',
    vertex: 'vTcTip = clamp(position.y / 0.15, 0.0, 1.0);',
    fragment: (fs) =>
      'uniform float uFrost;\nuniform float uSpring;\nuniform float uSummer;\nuniform float uAutumn;\nvarying float vTcTip;\n' +
      fs.replace('#include <normal_fragment_begin>', NORMAL_NO_FLIP).replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // the season's blade colours, as a ratio to the blade's own (keeps every blade's tint variation); the
          // varying can dip a hair below 0 between vertices, and pow() of a negative is NaN (the bloom spreads it)
          float tcT = pow(clamp(vTcTip, 0.0, 1.0), 1.3);
          vec3 tcBase = ${blade(BLADE)};
          vec3 tcRatio = vec3(1.0);
          tcRatio = mix(tcRatio, ${blade(SEASON_BLADE.spring)} / tcBase, uSpring);
          tcRatio = mix(tcRatio, ${blade(SEASON_BLADE.summer)} / tcBase, uSummer);
          tcRatio = mix(tcRatio, ${blade(SEASON_BLADE.autumn)} / tcBase, uAutumn);
          diffuseColor.rgb *= tcRatio;
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor(FROST_TIP)}, uFrost * (0.3 + 0.5 * vTcTip));`,
      ),
  });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const pts = scatter(count, 21, 0.02, (x, z) => fbm2(x * 0.8, z * 0.8, 2, 6) > 0.32 || noise3(x * 5, 0, z * 5, 9) > 0.62);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const color = new THREE.Color();
  const rand = seededRandom(5);
  pts.forEach((p, i) => {
    e.set((rand() - 0.5) * 0.35, rand() * Math.PI * 2, (rand() - 0.5) * 0.35);
    q.setFromEuler(e);
    const k = 0.6 + rand() * 0.55;
    s.set(k * 1.2, k * (0.7 + rand() * 0.5), k * 1.2);
    m.compose(p, q, s);
    mesh.setMatrixAt(i, m);
    // Near-white tints: vary brightness/hue gently without double-darkening the vertex gradient.
    color.setHSL(0.2 + rand() * 0.09, 0.5, 0.86 + rand() * 0.1);
    mesh.setColorAt(i, color);
  });
  mesh.count = pts.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.name = 'grass';
  return mesh;
}

const FLOWER_COLORS = ['#ffb3c7', '#fff4e0', '#ffe27a', '#c9b3f2', '#9fd8f5', '#ff9e8a', '#ffd0e0'];

export interface FlowerField {
  group: THREE.Group;
  /** Reveal the first n flowers; newly revealed ones pop in. Returns their world positions. */
  setBloom: (count: number, animate?: boolean) => THREE.Vector3[];
  update: (dt: number) => void;
  max: number;
}

const BASE_MEADOW = 36;

/** Winter: the share of meadow flowers that rest, and how many of the newest blooms always stay up. */
export const WINTER_REST = 0.7;
export const WINTER_KEEP = 6;

/**
 * How far flower `i` (of `shown`) has gone to rest at this winter amount (0..1); mirrors the vertex shader
 * below. A golden-ratio sequence over the index decides who rests (exact on the GPU too, and evenly spread
 * over the meadow), so the same flowers go and come back every year; the newest WINTER_KEEP blooms (your
 * latest steps) never rest, so a fresh step still visibly blooms in winter.
 */
export function flowerRests(i: number, shown: number, winter: number): number {
  if (i >= shown - WINTER_KEEP) return 0;
  const h = restHash(i);
  return THREE.MathUtils.clamp(((WINTER_REST + 0.02) * winter - h) / 0.05, 0, 1);
}
const restHash = (i: number) => {
  const v = i * 0.618034 + 0.137;
  return v - Math.floor(v);
};

/**
 * Meadow flowers. The first BASE_MEADOW are scattered island-wide; every
 * later bloom (one per completed step) appears closer to the companion's
 * front lawn first, so the garden visibly grows outward from your pet.
 */
export function buildFlowers(max = 220): FlowerField {
  const group = new THREE.Group();
  group.name = 'flowers';
  const petals: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i += 1) {
    const p = new THREE.SphereGeometry(1, 8, 6);
    p.scale(0.032, 0.012, 0.045);
    p.translate(0, 0, 0.04);
    p.rotateY((i / 5) * Math.PI * 2);
    petals.push(p);
  }
  const head = mergeGeometries(petals)!;
  head.translate(0, 0.17, 0);
  const center = new THREE.SphereGeometry(0.022, 8, 6);
  center.translate(0, 0.18, 0);
  const stem = new THREE.CylinderGeometry(0.006, 0.009, 0.17, 5);
  stem.translate(0, 0.085, 0);

  const petalMat = new THREE.MeshStandardMaterial({ roughness: 0.6, emissive: '#1a1010' });
  const centerMat = new THREE.MeshStandardMaterial({ color: '#ffcf3a', roughness: 0.5, emissive: '#2a1a00' });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#5aa043', roughness: 0.9 });
  // Winter: most of the meadow rests (shrinks into the lawn as the season fades in) — see flowerRests.
  const shown = { value: 0 };
  const rest: ShaderHooks = {
    uniforms: { uWinter: SEASON_UNIFORMS.uWinter, uShown: shown },
    vertexPars: 'uniform float uWinter;\nuniform float uShown;\n',
    vertex: `#ifdef USE_INSTANCING
        float tcId = float(gl_InstanceID);
        float tcH = fract(tcId * 0.618034 + 0.137);
        float tcRest = clamp((${(WINTER_REST + 0.02).toFixed(2)} * uWinter - tcH) / 0.05, 0.0, 1.0) * step(tcId, uShown - ${WINTER_KEEP}.5);
        transformed *= 1.0 - tcRest;
      #endif`,
  };
  windify(petalMat, 'flower-petal-w', 0.12, rest);
  windify(centerMat, 'flower-center-w', 0.12, rest);
  windify(stemMat, 'flower-stem-w', 0.12, rest);
  const mPetal = new THREE.InstancedMesh(head, petalMat, max);
  const mCenter = new THREE.InstancedMesh(center, centerMat, max);
  const mStem = new THREE.InstancedMesh(stem, stemMat, max);
  const raw = scatter(max, 404, 0.08, (x, z) => noise3(x * 0.7, 0, z * 0.7, 2) > 0.38);
  const front = new THREE.Vector3(0, 0, 1.0);
  const pts = [
    ...raw.slice(0, BASE_MEADOW),
    ...raw.slice(BASE_MEADOW).sort((a, b) => a.distanceToSquared(front) - b.distanceToSquared(front)),
  ];
  const rand = seededRandom(12);
  const base: { p: THREE.Vector3; q: THREE.Quaternion; k: number }[] = [];
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  pts.forEach((p, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.3, rand() * Math.PI * 2, (rand() - 0.5) * 0.3));
    const k = 0.75 + rand() * 0.6;
    base.push({ p, q, k });
    m.compose(p, q, new THREE.Vector3(k, k, k));
    mPetal.setMatrixAt(i, m);
    mCenter.setMatrixAt(i, m);
    mStem.setMatrixAt(i, m);
    c.set(FLOWER_COLORS[Math.floor(rand() * FLOWER_COLORS.length)]!);
    mPetal.setColorAt(i, c);
  });
  for (const mesh of [mPetal, mCenter, mStem]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.count = 0;
    mesh.castShadow = false;
    group.add(mesh);
  }
  if (mPetal.instanceColor) mPetal.instanceColor.needsUpdate = true;
  const pops: { i: number; t: number }[] = [];
  const sv = new THREE.Vector3();
  const writeScale = (i: number, f: number) => {
    const b = base[i]!;
    m.compose(b.p, b.q, sv.setScalar(b.k * f));
    mPetal.setMatrixAt(i, m);
    mCenter.setMatrixAt(i, m);
    mStem.setMatrixAt(i, m);
  };
  return {
    group,
    max: pts.length,
    setBloom: (n, animate = true) => {
      const k = Math.max(0, Math.min(pts.length, Math.floor(n)));
      const prev = mPetal.count;
      const born: THREE.Vector3[] = [];
      if (animate && k > prev && prev > 0) {
        for (let i = prev; i < k; i += 1) {
          pops.push({ i, t: 0 });
          writeScale(i, 0.001);
          born.push(base[i]!.p.clone());
        }
        mPetal.instanceMatrix.needsUpdate = mCenter.instanceMatrix.needsUpdate = mStem.instanceMatrix.needsUpdate = true;
      }
      mPetal.count = mCenter.count = mStem.count = k;
      shown.value = k;
      return born;
    },
    update: (dt) => {
      if (!pops.length) return;
      for (let j = pops.length - 1; j >= 0; j -= 1) {
        const pop = pops[j]!;
        pop.t += dt;
        const x = Math.min(1, pop.t / 0.7);
        const c1 = 1.70158;
        const back = 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
        writeScale(pop.i, Math.max(0.001, back * 1.15));
        if (x >= 1) {
          writeScale(pop.i, 1);
          pops.splice(j, 1);
        }
      }
      mPetal.instanceMatrix.needsUpdate = mCenter.instanceMatrix.needsUpdate = mStem.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Icosphere detail by lump size (world units, before the tree's scale): big tree lumps 6, bush lumps 5 or 4. */
const canopyDetail = (r: number) => (r >= 0.34 ? 6 : r >= 0.26 ? 5 : 4);
/** The canopy's organic wobble: a ±4.5% radial lump at a low frequency (2.2 per unit). */
const CANOPY_WOBBLE = 0.09;
const CANOPY_WOBBLE_FREQ = 2.2;

/**
 * The lumps of a canopy: overlapping spheres, as fine icospheres (detail 6; 5 or 4 for small bush lumps) so their
 * silhouettes stay round in close shots (art audit 2026-11-30: detail 3 under a ±6% wobble at 3 per unit showed
 * straight runs and corners at 1× desktop). Every triangle buried inside a neighbouring lump is dropped — half to
 * two thirds of them — so the finer mesh costs about what the old one did (meadow trees +2–10%, bushes ±7%).
 */
function canopyLumps(seed: number, radius: number, lumps: number): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const spheres: { c: THREE.Vector3; r: number }[] = [];
  for (let i = 0; i < lumps; i += 1) {
    // (same random sequence as before: the lumps keep their sizes and places)
    const r = radius * (0.45 + rand() * 0.35);
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : radius * (0.35 + rand() * 0.4);
    const y = (i === 0 ? 0.15 : rand() * 0.5 - 0.15) * radius;
    spheres.push({ c: new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d * 0.85), r });
  }
  const out: number[] = [];
  const v = new THREE.Vector3();
  const inside = (j: number, x: number, y: number, z: number) => {
    const s = spheres[j]!;
    return v.set(x, y, z).distanceToSquared(s.c) < (s.r * 0.995) ** 2;
  };
  spheres.forEach((s, i) => {
    const ico = new THREE.IcosahedronGeometry(s.r, canopyDetail(s.r));
    ico.translate(s.c.x, s.c.y, s.c.z);
    const p = ico.getAttribute('position').array;
    for (let t = 0; t < p.length; t += 9) {
      let buried = false;
      for (let j = 0; j < spheres.length && !buried; j += 1) {
        // a triangle whose corners are all inside one other (convex) lump is hidden by it
        buried = j !== i && inside(j, p[t]!, p[t + 1]!, p[t + 2]!) && inside(j, p[t + 3]!, p[t + 4]!, p[t + 5]!) && inside(j, p[t + 6]!, p[t + 7]!, p[t + 8]!);
      }
      if (!buried) for (let k = 0; k < 9; k += 1) out.push(p[t + k]!);
    }
    ico.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}

/** Lumpy vertex-coloured canopy (light on top, dark below), shared by trees, bushes and the realms. */
export function canopy(seed: number, radius: number, light: string, dark: string, lumps = 7): THREE.BufferGeometry {
  const merged = mergeVertices(canopyLumps(seed, radius, lumps), 1e-4);
  const pos = merged.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const cl = new THREE.Color(light);
  const cd = new THREE.Color(dark);
  const tmp = new THREE.Color();
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i += 1) {
    minY = Math.min(minY, pos.getY(i));
    maxY = Math.max(maxY, pos.getY(i));
  }
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + (noise3(x * CANOPY_WOBBLE_FREQ, y * CANOPY_WOBBLE_FREQ, z * CANOPY_WOBBLE_FREQ, seed) - 0.5) * CANOPY_WOBBLE;
    pos.setXYZ(i, x * k, y * k, z * k);
    tmp.copy(cd).lerp(cl, THREE.MathUtils.smoothstep(y, minY, maxY));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeVertexNormals();
  return merged;
}

/** Trunk rows (fraction of the height), dense at the foot where the roots flare. */
const TRUNK_ROWS = [0, 0.025, 0.06, 0.1, 0.15, 0.21, 0.29, 0.39, 0.51, 0.64, 0.8, 1];
const TRUNK_AROUND = 20;

/**
 * A tree trunk: a gently tapered shaft (r0 at the foot → r1 at the top, a soft concave curve, a slightly irregular
 * section) leaning by `lean`, with `roots` buttress roots flaring out to `rootR` at the foot and tucking just under
 * the lawn. One wrapped ring of vertices (no seam), smooth-shaded; open at both ends (the foot is underground, the
 * top inside the crown). The companion's walk map measures each tree from its meshes (walkMeasure.ts), so the
 * roots stay inside the old cylinder's reach at body height.
 */
export function trunkGeometry(height: number, r0: number, r1: number, lean: number, rootR = r0 * 1.3, roots = 5, seed = 1): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const phase = rand() * Math.PI * 2;
  const wob = rand() * Math.PI * 2;
  const pos: number[] = [];
  for (const t of TRUNK_ROWS) {
    const y = t * height - (t === 0 ? 0.045 : 0);
    const shaft = r1 + (r0 - r1) * Math.pow(1 - t, 1.3);
    // the flare climbs the first ~22% of the trunk
    const flare = Math.pow(1 - THREE.MathUtils.smoothstep(t, 0, 0.22), 2);
    const leanX = Math.sin(t * 2.4) * lean * t;
    for (let j = 0; j < TRUNK_AROUND; j += 1) {
      const a = (j / TRUNK_AROUND) * Math.PI * 2;
      const lobe = Math.pow(0.5 + 0.5 * Math.cos(roots * (a - phase)), 3);
      const section = 1 + 0.035 * Math.sin(3 * a + wob) * (1 - flare);
      const r = shaft * section * (1 + 0.1 * flare) + Math.max(0, rootR - shaft * 1.1) * lobe * flare;
      pos.push(Math.cos(a) * r + leanX, y, Math.sin(a) * r);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < TRUNK_ROWS.length - 1; i += 1) {
    for (let j = 0; j < TRUNK_AROUND; j += 1) {
      const a = i * TRUNK_AROUND + j;
      const b = i * TRUNK_AROUND + ((j + 1) % TRUNK_AROUND);
      idx.push(a, b + TRUNK_AROUND, b, a, a + TRUNK_AROUND, b + TRUNK_AROUND);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Pine tier profile, apex → rim: [radius factor, height from the tier's base (0..1)]. */
const TIER: [number, number][] = [
  [0, 1],
  [0.17, 0.83],
  [0.34, 0.66],
  [0.5, 0.5],
  [0.7, 0.33],
  [0.9, 0.17],
  [1.0, 0.07],
  [0.9, 0],
];

/**
 * One soft pine tier: straight shoulders up top (winter's snow cap sits there — atmosphere.ts `coneCap`
 * builds it from this cone's radius and height), then a rounded skirt that flares, droops in lobes and tucks
 * under. Still a ConeGeometry (the winter dressing finds pine tiers by type), reshaped, vertex-coloured
 * (light shoulders → deep green underneath) and smooth-shaded.
 */
function pineTier(R: number, H: number, lobes: number, phase: number, light: THREE.Color, dark: THREE.Color): THREE.ConeGeometry {
  const rows = TIER.length - 1;
  const g = new THREE.ConeGeometry(R, H, 20, rows);
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const under = dark.clone().multiplyScalar(0.72);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const row = THREE.MathUtils.clamp(Math.round(((H / 2 - pos.getY(i)) / H) * rows), 0, rows);
    const nominal = (row / rows) * R;
    // false for the apex and the base cap's centre
    const onSide = nominal > 1e-6 && Math.hypot(x, z) > nominal * 0.5;
    const a = Math.atan2(z, x);
    const [kr, t] = TIER[row]!;
    const lobe = 0.5 + 0.5 * Math.cos(a * lobes + phase);
    const skirt = THREE.MathUtils.smoothstep(row / rows, 0.5, 1);
    const r = onSide ? R * kr * (1 + 0.05 * lobe * skirt) : 0;
    pos.setXYZ(i, Math.cos(a) * r, -H / 2 + t * H - (onSide ? 0.07 * H * lobe * skirt : 0), Math.sin(a) * r);
    if (row === rows) c.copy(under);
    else c.copy(dark).lerp(light, THREE.MathUtils.smoothstep(t, 0.04, 0.95));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  smoothByPosition(g);
  return g;
}

/** The blossom crown's soft glow (it keeps the shaded side rosy, not muddy); it fades as night falls. */
function blossomCrownMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: '#f39cb6', emissiveIntensity: 0.25 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = NIGHT;
    shader.fragmentShader =
      'uniform float uNight;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 1.0 - 0.7 * uNight;');
  };
  mat.customProgramCacheKey = () => 'blossom-crown-glow';
  return mat;
}

export function buildTree(kind: 'puff' | 'blossom' | 'pine', seed: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: '#7d5333', roughness: 1 });
  if (kind === 'pine') {
    // (mostly under the skirts: a short flared foot)
    const trunk = new THREE.Mesh(trunkGeometry(0.5, 0.09, 0.066, 0, 0.125, 4, Math.floor(seed * 7)), bark);
    trunk.castShadow = true;
    g.add(trunk);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    const rand = seededRandom(Math.floor(seed * 13));
    for (let i = 0; i < 3; i += 1) {
      const light = new THREE.Color('#6cb872').offsetHSL((rand() - 0.5) * 0.02, 0, i * 0.025);
      const dark = new THREE.Color('#2f7a4a').offsetHSL((rand() - 0.5) * 0.02, 0, i * 0.02);
      const c = new THREE.Mesh(pineTier(0.56 - i * 0.13, 0.66, 6 + i, rand() * 6.28, light, dark), mat);
      c.position.y = 0.6 + i * 0.36;
      c.castShadow = true;
      c.receiveShadow = true;
      g.add(c);
    }
  } else {
    // A tapered, rooted trunk; the roots reach no further than the old cylinder's lean does at body height.
    const trunk = new THREE.Mesh(
      kind === 'blossom' ? trunkGeometry(1.25, 0.14, 0.088, -0.18, 0.195, 4, seed) : trunkGeometry(1.25, 0.14, 0.088, 0.15, 0.182, 5, seed),
      bark,
    );
    trunk.castShadow = true;
    g.add(trunk);
    // (the blossom's shaded side used to go muddy: a lighter rose underneath and a soft glow of its own)
    const [light, dark] = kind === 'blossom' ? ['#ffd0dc', '#f39cb6'] : ['#9ad66c', '#4f9a45'];
    const crown = new THREE.Mesh(
      canopy(seed, kind === 'blossom' ? 0.78 : 0.95, light, dark, kind === 'blossom' ? 8 : 7),
      kind === 'blossom' ? blossomCrownMaterial() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    );
    crown.position.set(kind === 'blossom' ? -0.12 : 0.12, 1.45, 0);
    crown.castShadow = true;
    crown.receiveShadow = true;
    g.add(crown);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildBush(seed: number, color = '#5fae4e', flowers = '#ffffff'): THREE.Group {
  const g = new THREE.Group();
  const geo = canopy(seed, 0.42, new THREE.Color(color).offsetHSL(0, 0, 0.12).getStyle(), color, 5);
  const bush = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }));
  bush.position.y = 0.2;
  bush.castShadow = true;
  g.add(bush);
  const rand = seededRandom(seed + 3);
  const fm = new THREE.MeshStandardMaterial({ color: flowers, roughness: 0.6, emissive: '#151010' });
  const blooms: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = rand() * Math.PI * 2;
    blooms.push(new THREE.SphereGeometry(0.035, 8, 6).translate(Math.cos(a) * 0.3, 0.25 + rand() * 0.25, Math.sin(a) * 0.3 + 0.05));
  }
  g.add(new THREE.Mesh(mergeGeometries(blooms)!, fm));
  return g;
}

let GLOW_CAP: THREE.MeshStandardMaterial | null = null;

export function buildMushrooms(seed: number, glow = false): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRandom(seed);
  const capMat = glow
    ? (GLOW_CAP ??= new THREE.MeshStandardMaterial({ color: '#8fe8ff', roughness: 0.55, emissive: '#2aa6c8', emissiveIntensity: 0.9 }))
    : new THREE.MeshStandardMaterial({ color: '#ef5f57', roughness: 0.55 });
  const stemMat = new THREE.MeshStandardMaterial({ color: '#fff3e0', roughness: 0.8 });
  const dotMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  for (let i = 0; i < 3; i += 1) {
    const s = 0.6 + rand() * 0.6;
    const m = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * s, 0.055 * s, 0.14 * s, 10), stemMat);
    stem.position.y = 0.07 * s;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    cap.scale.y = 0.75;
    cap.position.y = 0.13 * s;
    m.add(stem, cap);
    if (!glow) {
      const dots: THREE.BufferGeometry[] = [];
      for (let k = 0; k < 4; k += 1) {
        const a = (k / 4) * Math.PI * 2 + rand();
        dots.push(new THREE.SphereGeometry(0.014 * s, 6, 4).translate(Math.cos(a) * 0.065 * s, 0.17 * s, Math.sin(a) * 0.065 * s));
      }
      m.add(new THREE.Mesh(mergeGeometries(dots)!, dotMat));
    }
    m.position.set((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3);
    m.rotation.z = (rand() - 0.5) * 0.2;
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

export const TREE_SPOTS = { a: TREE_A, b: TREE_B };
