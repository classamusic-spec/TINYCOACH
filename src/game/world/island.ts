/**
 * Floating-island diorama: rolling grass top with a sandy path and pond bowl,
 * a soft turf lip, a faceted rock cliff with warm strata, hanging roots,
 * orbiting floating rocks, and distant islets for depth.
 */
import * as THREE from 'three';
import { fbm2, noise3, seededRandom } from './noise';
import { HOUSE, ISLAND_R, PATH, PET_SPOT, POND } from './layout';
import { glslColor, SEASON_UNIFORMS } from './palette';

const C = (h: string) => new THREE.Color(h);

const f = (v: number) => v.toFixed(4);

/**
 * The sandy path, painted per pixel from the analytic centre line (layout.ts PATH) instead of vertex colours
 * on the 0.1-unit terrain grid (which smeared it): a crisp, slightly wobbly edge, a 0.03-wide darker rim,
 * packed-sand variation inside, and a rounded end tucked under the companion's feet. Winter frosts the lawn;
 * spring, summer and autumn tint its green.
 * The island top's material is shared by its static batch (turf lip, week-bed soil), so the path only paints
 * up-facing ground and everything is driven by world position.
 */
const GROUND_PARS = /* glsl */ `
uniform float uFrost;
uniform float uSpring;
uniform float uSummer;
uniform float uAutumn;
varying vec3 vTcWorld;
varying float vTcUp;
float tcHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tcNoise(vec2 p) {
  vec2 i = floor(p); vec2 q = fract(p); vec2 u = q * q * (3.0 - 2.0 * q);
  return mix(mix(tcHash(i), tcHash(i + vec2(1.0, 0.0)), u.x), mix(tcHash(i + vec2(0.0, 1.0)), tcHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float tcPathX(float z) { return ${f(PATH.amp)} * sin(z * ${f(PATH.freq)} + ${f(PATH.phase)}); }
float tcPathDist(vec2 p) {
  if (p.y >= ${f(PATH.start)}) return abs(p.x - tcPathX(p.y));
  return length(vec2(p.x - tcPathX(${f(PATH.start)}), p.y - ${f(PATH.start)}));
}
`;

/** The lawn's main green and each season's (spring fresher, summer deeper, autumn an olive gold). */
const LAWN = { base: '#83c65c', spring: '#9ad86a', summer: '#5ea84a', autumn: '#a7b558' } as const;

const GROUND_FRAG = /* glsl */ `
{
  vec2 p = vTcWorld.xz;
  float up = smoothstep(0.45, 0.75, vTcUp);
  float d = tcPathDist(p) + 0.015 * (tcNoise(p * vec2(6.0, 3.5)) * 2.0 - 1.0);
  float hw = ${f(PATH.halfWidth)};
  float edge = smoothstep(hw + 0.01, hw - 0.01, d) * up;
  float sandIn = smoothstep(hw - 0.02, hw - 0.04, d) * up;
  // the season on the grass (only green, up-facing ground: the path, sand, soil and cliffs keep their colours),
  // as a ratio to the lawn's own green so its mottling stays
  float green = smoothstep(0.01, 0.08, diffuseColor.g - max(diffuseColor.r, diffuseColor.b)) * up;
  vec3 lawn = vec3(1.0);
  lawn = mix(lawn, ${glslColor(LAWN.spring)} / ${glslColor(LAWN.base)}, uSpring * 0.8);
  lawn = mix(lawn, ${glslColor(LAWN.summer)} / ${glslColor(LAWN.base)}, uSummer * 0.8);
  lawn = mix(lawn, ${glslColor(LAWN.autumn)} / ${glslColor(LAWN.base)}, uAutumn * 0.8);
  diffuseColor.rgb *= mix(vec3(1.0), lawn, green);
  float grain = tcNoise(p * 9.0) * 0.65 + tcNoise(p * 27.0) * 0.35;
  vec3 sand = mix(${glslColor('#dcc08c')}, ${glslColor('#f0dcb0')}, grain);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor('#cdb07a')}, edge);
  diffuseColor.rgb = mix(diffuseColor.rgb, sand, sandIn);
  diffuseColor.rgb = mix(diffuseColor.rgb, ${glslColor('#dfeee6')}, uFrost * 0.42 * (1.0 - 0.55 * edge));
}
`;

function groundShader(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFrost = SEASON_UNIFORMS.uFrost;
    shader.uniforms.uSpring = SEASON_UNIFORMS.uSpring;
    shader.uniforms.uSummer = SEASON_UNIFORMS.uSummer;
    shader.uniforms.uAutumn = SEASON_UNIFORMS.uAutumn;
    shader.vertexShader =
      'varying vec3 vTcWorld;\nvarying float vTcUp;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vTcWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vTcUp = normalize(mat3(modelMatrix) * objectNormal).y;`,
      );
    shader.fragmentShader = GROUND_PARS + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${GROUND_FRAG}`);
  };
  mat.customProgramCacheKey = () => 'island-ground-path';
}

export function groundHeight(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = (fbm2(x * 0.55 + 10, z * 0.55 - 4, 4, 3) - 0.5) * 0.16;
  h += 0.32 * Math.exp(-((x + 1.9) ** 2 + (z + 2.0) ** 2) / 1.3);
  h += 0.18 * Math.exp(-((x - 2.4) ** 2 + (z + 0.6) ** 2) / 1.0);
  h += 0.14 * Math.exp(-((x - 0.2) ** 2 + (z + 2.8) ** 2) / 1.6);
  // flatten the companion's stage and the house pad
  const pet = Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z);
  h *= THREE.MathUtils.smoothstep(pet, 0.7, 1.6);
  const house = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  h = THREE.MathUtils.lerp(0.06, h, THREE.MathUtils.smoothstep(house, 0.7, 1.3));
  // pond bowl
  const dx = (x - POND.x) / POND.rx;
  const dz = (z - POND.z) / POND.rz;
  const pd = Math.sqrt(dx * dx + dz * dz);
  h -= 0.16 * (1 - THREE.MathUtils.smoothstep(pd, 0.75, 1.25));
  // soft rolled edge
  h -= 0.2 * THREE.MathUtils.smoothstep(r, ISLAND_R - 0.45, ISLAND_R);
  return h;
}

function islandTop(): THREE.Mesh {
  const rings = 34;
  const segs = 128;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const grassA = C('#83c65c');
  const grassB = C('#a5d96c');
  const grassDark = C('#5fa64a');
  const sand = C('#e9d1a0');
  const moss = C('#4f9446');
  const tmp = new THREE.Color();
  pos.push(0, groundHeight(0, 0), 0);
  col.push(grassA.r, grassA.g, grassA.b);
  for (let i = 1; i <= rings; i += 1) {
    const r = (i / rings) * ISLAND_R;
    for (let j = 0; j < segs; j += 1) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = groundHeight(x, z);
      pos.push(x, y, z);
      const n = fbm2(x * 0.9, z * 0.9, 3, 9);
      tmp.copy(grassA).lerp(grassB, n);
      tmp.lerp(grassDark, Math.max(0, fbm2(x * 0.45 + 3, z * 0.45, 3, 4) - 0.55) * 1.6);
      // (the path is painted per pixel by groundShader)
      const pet = Math.hypot(x, z);
      if (pet < 0.9) tmp.lerp(C('#9bd36c'), (0.9 - pet) * 0.5);
      const dx = (x - POND.x) / POND.rx;
      const dz = (z - POND.z) / POND.rz;
      const pd = Math.sqrt(dx * dx + dz * dz);
      if (pd < 1.35) tmp.lerp(moss, (1.35 - pd) * 0.6);
      const hx = Math.hypot(x - HOUSE.x, z - HOUSE.z);
      if (hx < 0.9) tmp.lerp(sand, (0.9 - hx) * 0.6);
      if (r > ISLAND_R - 0.3) tmp.lerp(grassDark, (r - (ISLAND_R - 0.3)) * 2.2);
      col.push(tmp.r, tmp.g, tmp.b);
    }
  }
  for (let j = 0; j < segs; j += 1) idx.push(0, 1 + ((j + 1) % segs), 1 + j);
  for (let i = 1; i < rings; i += 1) {
    const a0 = 1 + (i - 1) * segs;
    const b0 = 1 + i * segs;
    for (let j = 0; j < segs; j += 1) {
      const a = a0 + j;
      const b = a0 + ((j + 1) % segs);
      const c = b0 + j;
      const d = b0 + ((j + 1) % segs);
      idx.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  groundShader(mat);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'islandTop';
  return mesh;
}

function turfLip(): THREE.Mesh {
  const geo = new THREE.TorusGeometry(ISLAND_R - 0.04, 0.2, 14, 128);
  geo.rotateX(Math.PI / 2);
  geo.scale(1, 0.8, 1);
  const pos = geo.getAttribute('position');
  const colors = new Float32Array(pos.count * 3);
  const top = C('#6eb252');
  const under = C('#4b8a3e');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const wob = 0.05 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13 + 1);
    const y = pos.getY(i);
    pos.setY(i, y + wob - 0.2 + groundHeight(x * 0.96, z * 0.96) * 0.6);
    tmp.copy(under).lerp(top, THREE.MathUtils.smoothstep(y, -0.12, 0.12));
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.name = 'turfLip';
  return mesh;
}

function cliff(): THREE.Mesh {
  const profile = [
    new THREE.Vector2(ISLAND_R + 0.08, -0.22),
    new THREE.Vector2(ISLAND_R - 0.02, -0.5),
    new THREE.Vector2(ISLAND_R - 0.25, -0.95),
    new THREE.Vector2(ISLAND_R - 0.7, -1.45),
    new THREE.Vector2(ISLAND_R - 1.25, -1.95),
    new THREE.Vector2(ISLAND_R - 1.95, -2.5),
    new THREE.Vector2(0.95, -3.05),
    new THREE.Vector2(0.35, -3.45),
    new THREE.Vector2(0, -3.6),
  ];
  let geo: THREE.BufferGeometry = new THREE.LatheGeometry(profile, 56);
  geo = geo.toNonIndexed();
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const top = THREE.MathUtils.smoothstep(-y, 0.15, 0.6);
    const n = (noise3(x * 0.9, y * 1.3, z * 0.9, 2) - 0.5) * 0.55 * top;
    const k = (r + n) / r;
    pos.setX(i, x * k);
    pos.setZ(i, z * k);
    pos.setY(i, y + (noise3(x * 1.4, y, z * 1.4, 8) - 0.5) * 0.12 * top);
  }
  geo.computeVertexNormals();
  const colors = new Float32Array(pos.count * 3);
  const strata = ['#8d5d3c', '#a8744a', '#7a4f34', '#c08e5e', '#94603f', '#6c4630'].map(C);
  const moss = C('#5a8f3e');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const band = Math.floor((-cy + noise3(cx, cy, cz, 5) * 0.35) * 2.6);
    tmp.copy(strata[((band % strata.length) + strata.length) % strata.length]!);
    tmp.offsetHSL(0, 0, (noise3(cx * 3, cy * 3, cz * 3, 11) - 0.5) * 0.08);
    if (cy > -0.5) tmp.lerp(moss, THREE.MathUtils.smoothstep(cy, -0.5, -0.25) * 0.8);
    tmp.multiplyScalar(THREE.MathUtils.lerp(0.62, 1, THREE.MathUtils.smoothstep(cy, -3.4, -0.6)));
    for (let k = 0; k < 3; k += 1) colors.set([tmp.r, tmp.g, tmp.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'cliff';
  mesh.receiveShadow = true;
  return mesh;
}

function roots(): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRandom(77);
  const rootMat = new THREE.MeshStandardMaterial({ color: '#6b4a30', roughness: 1 });
  const vineMat = new THREE.MeshStandardMaterial({ color: '#4f8f3c', roughness: 0.9 });
  for (let i = 0; i < 11; i += 1) {
    const a = rand() * Math.PI * 2;
    const vine = i % 3 === 0;
    const startR = ISLAND_R - 0.15 - rand() * 0.25;
    const y0 = -0.35 - rand() * 0.5;
    const len = 0.8 + rand() * 1.6;
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k += 1) {
      const t = k / 6;
      const r = startR + 0.18 * Math.sin(t * Math.PI) + t * 0.1;
      const aa = a + Math.sin(t * 4 + i) * 0.05;
      pts.push(new THREE.Vector3(Math.cos(aa) * r, y0 - t * len, Math.sin(aa) * r));
    }
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, vine ? 0.022 : 0.035 - rand() * 0.012, 6);
    g.add(new THREE.Mesh(tube, vine ? vineMat : rootMat));
  }
  g.name = 'roots';
  return g;
}

export interface FloatingRock {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

function floatingRocks(): { group: THREE.Group; rocks: FloatingRock[] } {
  const group = new THREE.Group();
  const rand = seededRandom(9);
  const rocks: FloatingRock[] = [];
  const rockMat = new THREE.MeshStandardMaterial({ color: '#9a6b48', roughness: 1, flatShading: true });
  const capMat = new THREE.MeshStandardMaterial({ color: '#76b956', roughness: 0.95 });
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5;
    const d = ISLAND_R + 0.7 + rand() * 1.6;
    const s = 0.16 + rand() * 0.28;
    const geo = new THREE.DodecahedronGeometry(s, 0);
    geo.scale(1, 1.25, 1);
    const rock = new THREE.Mesh(geo, rockMat);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(s * 0.95, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    cap.scale.set(1.02, 0.35, 1.02);
    cap.position.y = s * 0.55;
    rock.add(cap);
    const y = -0.6 - rand() * 1.8;
    rock.position.set(Math.cos(a) * d, y, Math.sin(a) * d);
    rock.userData.dynamic = true;
    rock.rotation.set(rand() * 0.3, rand() * 6, rand() * 0.3);
    group.add(rock);
    rocks.push({ mesh: rock, baseY: y, phase: rand() * 6.28 });
  }
  group.name = 'floatingRocks';
  return { group, rocks };
}

/** Small distant islet with a puff tree — background depth & scale cue. */
export function islet(seed: number, treeColor = '#7cc35a'): THREE.Group {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const r = 1;
  const cone = new THREE.ConeGeometry(r, 2.2, 9, 3);
  cone.rotateX(Math.PI);
  cone.translate(0, -1.1, 0);
  const cp = cone.getAttribute('position');
  for (let i = 0; i < cp.count; i += 1) {
    const x = cp.getX(i);
    const z = cp.getZ(i);
    const y = cp.getY(i);
    const k = 1 + (noise3(x * 2, y * 2, z * 2, seed) - 0.5) * 0.35;
    cp.setX(i, x * k);
    cp.setZ(i, z * k);
  }
  cone.computeVertexNormals();
  g.add(new THREE.Mesh(cone, new THREE.MeshStandardMaterial({ color: '#a9774f', roughness: 1, flatShading: true })));
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.04, r * 1.0, 0.22, 18),
    new THREE.MeshStandardMaterial({ color: '#79bd58', roughness: 0.95 }),
  );
  top.position.y = 0.05;
  g.add(top);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.6, 7), new THREE.MeshStandardMaterial({ color: '#7a5235' }));
  trunk.position.set(rand() * 0.3 - 0.15, 0.45, rand() * 0.3 - 0.15);
  g.add(trunk);
  const canopyMat = new THREE.MeshStandardMaterial({ color: treeColor, roughness: 0.9 });
  for (let i = 0; i < 3; i += 1) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32 + rand() * 0.15, 1), canopyMat);
    s.position.set(trunk.position.x + (rand() - 0.5) * 0.4, 0.85 + rand() * 0.25, trunk.position.z + (rand() - 0.5) * 0.3);
    g.add(s);
  }
  return g;
}

export function buildIsland() {
  const group = new THREE.Group();
  group.name = 'island';
  group.add(islandTop(), turfLip(), cliff(), roots());
  const fr = floatingRocks();
  group.add(fr.group);
  return { group, rocks: fr.rocks };
}
