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

export const WORLD_TIME = { value: 0 };
export const WIND = { value: 1 };

/** Wind sway (shader-cookbook recipe c) for instanced foliage. */
function windify(mat: THREE.Material, key: string, strength = 0.09) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WORLD_TIME;
    shader.uniforms.uWind = WIND;
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + shader.vertexShader.replace(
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
       transformed.z += cos(uTime * 1.3 + phase) * ${(strength * 0.6).toFixed(3)} * hgt * 4.0 * gust * uWind;`,
    );
  };
  mat.customProgramCacheKey = () => `wind-${key}`;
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
  const root = new THREE.Color('#6db152');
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

export function buildGrass(count = 2400): THREE.InstancedMesh {
  const geo = bladeGeometry();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  windify(mat, 'grass', 0.1);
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
  windify(petalMat, 'flower-petal', 0.12);
  windify(centerMat, 'flower-center', 0.12);
  windify(stemMat, 'flower-stem', 0.12);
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

/** Lumpy vertex-coloured canopy (light on top, dark below), shared by trees, bushes and the realms. */
export function canopy(seed: number, radius: number, light: string, dark: string, lumps = 7): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < lumps; i += 1) {
    const r = radius * (0.45 + rand() * 0.35);
    const g = new THREE.IcosahedronGeometry(r, 3);
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : radius * (0.35 + rand() * 0.4);
    g.translate(Math.cos(a) * d, (i === 0 ? 0.15 : rand() * 0.5 - 0.15) * radius, Math.sin(a) * d * 0.85);
    parts.push(g);
  }
  for (const p of parts) {
    p.deleteAttribute('normal');
    p.deleteAttribute('uv');
  }
  const merged = mergeVertices(mergeGeometries(parts)!, 1e-4);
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
    const k = 1 + (noise3(x * 3, y * 3, z * 3, seed) - 0.5) * 0.12;
    pos.setXYZ(i, x * k, y * k, z * k);
    tmp.copy(cd).lerp(cl, THREE.MathUtils.smoothstep(y, minY, maxY));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.computeVertexNormals();
  return merged;
}

function trunkGeometry(height: number, r0: number, r1: number, lean: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r1, r0, height, 10, 8);
  g.translate(0, height / 2, 0);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) / height;
    pos.setX(i, pos.getX(i) + Math.sin(y * 2.4) * lean * y);
  }
  g.computeVertexNormals();
  return g;
}

export function buildTree(kind: 'puff' | 'blossom' | 'pine', seed: number, scale = 1): THREE.Group {
  const g = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: '#7d5333', roughness: 1 });
  if (kind === 'pine') {
    const trunk = new THREE.Mesh(trunkGeometry(0.5, 0.1, 0.07, 0), bark);
    trunk.castShadow = true;
    g.add(trunk);
    const mat = new THREE.MeshStandardMaterial({ color: '#3f8f5a', roughness: 0.9, flatShading: true });
    for (let i = 0; i < 3; i += 1) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.55 - i * 0.13, 0.65, 9), mat);
      c.position.y = 0.6 + i * 0.36;
      c.castShadow = true;
      g.add(c);
    }
  } else {
    const trunk = new THREE.Mesh(trunkGeometry(1.25, 0.15, 0.09, kind === 'blossom' ? -0.18 : 0.15), bark);
    trunk.castShadow = true;
    g.add(trunk);
    const [light, dark] = kind === 'blossom' ? ['#ffd0dc', '#f28aa8'] : ['#9ad66c', '#4f9a45'];
    const crown = new THREE.Mesh(
      canopy(seed, kind === 'blossom' ? 0.78 : 0.95, light, dark, kind === 'blossom' ? 8 : 7),
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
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
