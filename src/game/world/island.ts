/**
 * Floating-island diorama: rolling grass top with a sandy path and pond bowl,
 * a soft turf lip, a faceted rock cliff with warm strata, hanging roots,
 * orbiting floating rocks, and distant islets for depth.
 */
import * as THREE from 'three';
import { fbm2, noise3, seededRandom } from './noise';
import { HOUSE, ISLAND_R, PATH, PET_SPOT, POND } from './layout';
import { glslColor, SEASON_UNIFORMS } from './palette';
import { createKitMaterial, INK, inkOf, inkShell, KIT, kitInkMaterial, kitMaterial, kitShade, mergeKit, surface } from './kit';
import { paintStone, rockGeometry } from './rocks';
import { canopy, WORLD_TIME } from './foliage';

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
    // world kit: the lawn takes the toon ramp too, gently (it is most of the screen), and no ink
    kitShade(shader, { toon: KIT.uKitToonGround, ink: false, paint: false, fade: false });
  };
  mat.customProgramCacheKey = () => 'island-ground-path|kit';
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
  // (b10: the bigger cottage's pad, flat out to 1.0 and easing back by 1.75; it was 0.7 → 1.3)
  const house = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  h = THREE.MathUtils.lerp(0.06, h, THREE.MathUtils.smoothstep(house, 1.0, 1.75));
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
  // (28 rings: the path and its sand are painted per pixel and every height is analytic — world batch 4 trimmed it)
  const rings = 28;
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
      // (b10: the sandy ring round the bigger cottage's foot; it was within 0.9)
      if (hx < 1.3) tmp.lerp(sand, (1.3 - hx) * 0.42);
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
  // (9 tube segments: half the lip is buried in the island; world batch 4 trimmed it from 14)
  const geo = new THREE.TorusGeometry(ISLAND_R - 0.04, 0.2, 9, 128);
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
  // (world kit: faceted by its own face normals — the geometry is non-indexed — so it shares the kit's one draw)
  geo.deleteAttribute('uv');
  geo.computeVertexNormals();
  // (it shades nothing: in the kit's non-casting batch with the shells)
  const mesh = new THREE.Mesh(mergeKit([surface(geo), inkShell(geo, inkOf('#6c4630', 0.9), { width: INK.big, weld: 2e-3 })]), kitInkMaterial());
  mesh.name = 'cliff';
  mesh.receiveShadow = true;
  return mesh;
}

function roots(): THREE.Group {
  const g = new THREE.Group();
  const rand = seededRandom(77);
  // (the roots shade nothing: in the kit's non-casting batch)
  const kit = kitInkMaterial();
  const parts: THREE.BufferGeometry[] = [];
  const rootDark = new THREE.Color('#4e3422');
  const rootLight = new THREE.Color('#7d5739');
  const vineDark = new THREE.Color('#3c7431');
  const vineLight = new THREE.Color('#6aa94c');
  const c = new THREE.Color();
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
    // (b4 r2: 10 segments × 4 sides — they hang under the rim, a sliver of a phone's Home view)
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, vine ? 0.022 : 0.035 - rand() * 0.012, 4);
    tube.deleteAttribute('uv');
    const flat = tube.toNonIndexed();
    tube.dispose();
    const top = y0;
    const bottom = y0 - len;
    const pos = flat.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k += 1) {
      const t = THREE.MathUtils.smoothstep(pos.getY(k), bottom, top);
      // dark where it leaves the cliff, lighter toward the tip
      if (vine) c.copy(vineLight).lerp(vineDark, t);
      else c.copy(rootLight).lerp(rootDark, t * 0.8);
      col.set([c.r, c.g, c.b], k * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(surface(flat));
    parts.push(inkShell(flat, inkOf(vine ? vineDark : rootDark, 0.9), { width: INK.small }));
  }
  // under the island (a trip place): moss tufts where roots leave the cliff, and a few pale toadstools on its side
  const moss = new THREE.Color('#6fae4e');
  const mossDeep = new THREE.Color('#3f7a32');
  const tuftRand = seededRandom(78);
  for (let i = 0; i < 9; i += 1) {
    const a = tuftRand() * Math.PI * 2;
    const r = ISLAND_R - 0.12 - tuftRand() * 0.18;
    const y = -0.42 - tuftRand() * 0.28;
    const tuft = new THREE.IcosahedronGeometry(0.06 + tuftRand() * 0.05, 1);
    tuft.scale(1.4, 0.8, 1.4).translate(Math.cos(a) * r, y, Math.sin(a) * r);
    const flat = tuft;
    const pos = flat.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k += 1) {
      c.copy(mossDeep).lerp(moss, THREE.MathUtils.smoothstep(pos.getY(k), y - 0.05, y + 0.05));
      col.set([c.r, c.g, c.b], k * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    flat.deleteAttribute('uv');
    flat.computeVertexNormals();
    parts.push(surface(flat));
    parts.push(inkShell(flat, inkOf(mossDeep, 0.9), { width: INK.small }));
  }
  for (let i = 0; i < 5; i += 1) {
    const a = 0.4 + i * 1.23 + tuftRand() * 0.3;
    const y = -0.75 - tuftRand() * 0.45;
    // on the cliff's face (the lathe's radius there, a hair out)
    const r = ISLAND_R - 0.02 - (-0.22 - y) * 0.42 + 0.03;
    const cap = new THREE.SphereGeometry(0.035, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    cap.scale(1, 0.7, 1);
    const stem = new THREE.CylinderGeometry(0.01, 0.013, 0.035, 6).translate(0, -0.016, 0);
    const shroom = mergeKit([cap, stem]);
    shroom.rotateZ(-0.5).rotateY(-a).translate(Math.cos(a) * r, y, Math.sin(a) * r);
    const pos = shroom.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k += 1) {
      const top = pos.getY(k) > y - 0.002;
      c.set(top ? '#f3e6cf' : '#e2d2b6');
      col.set([c.r, c.g, c.b], k * 3);
    }
    shroom.setAttribute('color', new THREE.BufferAttribute(col, 3));
    parts.push(shroom);
    parts.push(inkShell(shroom, inkOf('#b8a27e', 0.9), { width: INK.small * 0.8 }));
  }
  g.add(new THREE.Mesh(mergeKit(parts), kit));
  for (const p of parts) p.dispose();
  g.name = 'roots';
  return g;
}

export interface FloatingRock {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

/** The floating rocks' bob (vertex shader: no per-frame work), ±0.12 at 0.6 rad/s, each with its own phase. */
const ROCK_BOB = 0.12;

/**
 * One floating rock (world kit, batch 4; a trip place: "the floating rocks"): a chiselled rock with a keel, strata and
 * moss, a grassy cap with a rolled turf lip, a tuft and two tiny flowers on top, a root and a vine hanging below, and
 * sticker ink. Unit size; every rock is an instance of it (turned and sized differently).
 */
export function floatingRockGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const STRATA = ['#8d5d3c', '#a8744a', '#7a4f34', '#c08e5e', '#94603f'].map((h) => new THREE.Color(h));
  // (b4 r3, world: rocks up close) smooth over the body, crisp at the cuts, a crevice, painted per vertex
  const body = paintStone(rockGeometry(9, { detail: 1, cuts: 7, depth: [0.66, 0.86], keel: 0.62, scale: [1, 1.25, 1], flatTop: 0.55, wobble: 0.1, smooth: 38, cracks: 1 }), {
    strata: STRATA,
    band: 0.34,
    moss: 0.6,
    mossColor: '#6f9f48',
    shadeBelow: -0.6,
    jitter: 0.07,
    seed: 9,
    smooth: true,
  });
  parts.push(surface(body));
  // the grassy cap: a soft dome over the flat top, rolled down at its rim
  const capTop = 0.55 * 1.25;
  // (b4 r2: 10 × 3 and a 3 × 12 lip — seven of them float around the island, a few dozen pixels each on a phone)
  const cap = new THREE.SphereGeometry(0.86, 10, 3, 0, Math.PI * 2, 0, Math.PI / 2);
  cap.deleteAttribute('uv');
  cap.scale(1, 0.32, 1).translate(0, capTop - 0.02, 0);
  const grassA = new THREE.Color('#8acb5e');
  const grassB = new THREE.Color('#5d9f45');
  const c = new THREE.Color();
  const paintBy = (g: THREE.BufferGeometry, fn: (p: THREE.Vector3) => THREE.Color) => {
    const pos = g.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      const cc = fn(v.fromBufferAttribute(pos, i));
      col.set([cc.r, cc.g, cc.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  };
  const capFlat = cap.toNonIndexed();
  cap.dispose();
  capFlat.computeVertexNormals();
  paintBy(capFlat, (p) => c.copy(grassB).lerp(grassA, THREE.MathUtils.smoothstep(p.y, capTop - 0.02, capTop + 0.25)));
  parts.push(surface(capFlat));
  const lip = new THREE.TorusGeometry(0.84, 0.07, 3, 12);
  lip.deleteAttribute('uv');
  lip.rotateX(Math.PI / 2).scale(1, 0.8, 1).translate(0, capTop - 0.03, 0);
  const lipFlat = lip.toNonIndexed();
  lip.dispose();
  paintBy(lipFlat, (p) => c.copy(new THREE.Color('#4b8a3e')).lerp(new THREE.Color('#6eb252'), THREE.MathUtils.smoothstep(p.y, capTop - 0.09, capTop + 0.02)));
  parts.push(surface(lipFlat));
  // a tuft and two little flowers on top
  const tuft = new THREE.IcosahedronGeometry(0.2, 1);
  tuft.deleteAttribute('uv');
  tuft.scale(1.2, 0.7, 1).translate(0.25, capTop + 0.2, -0.15);
  paintBy(tuft, (p) => c.copy(new THREE.Color('#5fa64a')).lerp(new THREE.Color('#a5d96c'), THREE.MathUtils.smoothstep(p.y, capTop + 0.08, capTop + 0.34)));
  tuft.computeVertexNormals();
  parts.push(surface(tuft));
  for (const [x, z, col] of [[-0.3, 0.2, '#ffb3c7'], [-0.05, 0.42, '#fff4e0']] as const) {
    const head = new THREE.IcosahedronGeometry(0.075, 0);
    head.scale(1, 0.55, 1).translate(x, capTop + 0.2, z);
    paintBy(head, () => c.set(col));
    head.computeVertexNormals();
    parts.push(surface(head));
    const eye = new THREE.IcosahedronGeometry(0.03, 0);
    eye.translate(x, capTop + 0.235, z);
    paintBy(eye, () => c.set('#ffcf3a'));
    eye.computeVertexNormals();
    parts.push(surface(eye));
  }
  // a root and a vine hanging from under the cap
  for (const [a, len, r, vine] of [[0.6, 0.7, 0.06, false], [2.6, 0.95, 0.04, true]] as const) {
    const pts = [0, 0.33, 0.66, 1].map((t) => new THREE.Vector3(Math.cos(a + t * 0.25) * (0.7 - t * 0.25), capTop - 0.15 - t * len, Math.sin(a + t * 0.25) * (0.7 - t * 0.25)));
    const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 6, r, 4);
    tube.deleteAttribute('uv');
    const flat = tube.toNonIndexed();
    tube.dispose();
    paintBy(flat, () => c.set(vine ? '#4f8f3c' : '#6b4a30'));
    parts.push(surface(flat));
  }
  // (the line goes round the rock, its cap and its lip: the tuft, flowers and roots are too small for their own)
  const outline = mergeKit(parts.slice(0, 3).map((p) => p.clone()));
  const merged = mergeKit(parts);
  for (const p of parts) p.dispose();
  const shell = inkShell(outline, inkOf('#5b3a24', 0.9), { width: INK.prop, weld: 1e-3 });
  outline.dispose();
  const out = mergeKit([merged, shell]);
  merged.dispose();
  shell.dispose();
  return out;
}

/** The floating rocks' material: the kit with the bob in the vertex shader (per instance, from its position). */
function floatingRockMaterial(): THREE.MeshStandardMaterial {
  return createKitMaterial({
    key: 'floating-rock',
    // (b4 r3, world) the stone's grain up close, on the rock under its grassy cap (the cap's top is at 0.6875)
    stone: { below: 0.64 },
    extra: (shader) => {
      shader.uniforms.uTime = WORLD_TIME;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float tcRp = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
          // (in world units: divided by the instance's scale, which the instance matrix applies after)
          transformed.y += sin(uTime * 0.6 + tcRp) * ${ROCK_BOB.toFixed(2)} / max(length(instanceMatrix[1].xyz), 1e-3);
        #endif`,
      );
    },
  });
}

function floatingRocks(): { group: THREE.Group; rocks: FloatingRock[] } {
  const group = new THREE.Group();
  const rand = seededRandom(9);
  // one instanced draw for all seven (was two draws each), the same places, sizes and turns as before
  const mesh = new THREE.InstancedMesh(floatingRockGeometry(), floatingRockMaterial(), 7);
  mesh.name = 'floating-rocks';
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const tint = new THREE.Color();
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5;
    const d = ISLAND_R + 0.7 + rand() * 1.6;
    const s = 0.16 + rand() * 0.28;
    const y = -0.6 - rand() * 1.8;
    // (the old rocks tipped a little on x and z: these stay level, so their grassy caps face the sky)
    rand();
    e.set(0, rand() * 6, 0);
    rand();
    q.setFromEuler(e);
    m4.compose(new THREE.Vector3(Math.cos(a) * d, y, Math.sin(a) * d), q, new THREE.Vector3(s, s, s));
    mesh.setMatrixAt(i, m4);
    rand(); // (the old bob phase: the shader now derives it from the rock's place)
    tint.setHSL(0.08, 0.15, 0.92 + (i % 3) * 0.04);
    mesh.setColorAt(i, tint);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  if (mesh.boundingSphere) mesh.boundingSphere.radius += ROCK_BOB + 0.2;
  // (bobbing in the shader: not static scenery for batching)
  mesh.userData.dynamic = true;
  group.add(mesh);
  group.name = 'floatingRocks';
  // (nothing to move on the CPU any more: the director's per-frame loop over rocks has nothing to do)
  return { group, rocks: [] };
}

/**
 * A distant islet (world kit): a chiselled rock body with strata and a keel (no more bare cone), a grassy top with a
 * turf lip, a trunk and a leafy crown — one kit mesh with sticker ink (one draw each; was six).
 */
export function islet(seed: number, treeColor = '#7cc35a'): THREE.Group {
  const rand = seededRandom(seed);
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const STRATA = ['#a9774f', '#b98858', '#94673f', '#c49a6a'].map((h) => new THREE.Color(h));
  // (b4 r3, world) smooth over the body with crisp cuts, painted per vertex (one far draw, no more triangles)
  const body = paintStone(rockGeometry(seed, { detail: 1, cuts: 8, depth: [0.66, 0.86], keel: 0.5, scale: [1.05, 1.35, 1.05], flatTop: 0.32, wobble: 0.14, smooth: 38 }), {
    strata: STRATA,
    band: 0.42,
    moss: 0.5,
    mossColor: '#6f9f48',
    shadeBelow: -1.1,
    jitter: 0.06,
    seed,
    smooth: true,
  });
  body.translate(0, -0.48, 0);
  parts.push(surface(body));
  const c = new THREE.Color();
  const paintAll = (geo: THREE.BufferGeometry, fn: (p: THREE.Vector3) => THREE.Color) => {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    flat.deleteAttribute('uv');
    flat.computeVertexNormals();
    const pos = flat.getAttribute('position');
    const col = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      const cc = fn(v.fromBufferAttribute(pos, i));
      col.set([cc.r, cc.g, cc.b], i * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return surface(flat);
  };
  const top = new THREE.CylinderGeometry(1.06, 0.98, 0.22, 12);
  top.translate(0, 0.05, 0);
  parts.push(paintAll(top, (p) => c.set(p.y > 0.12 ? '#83c65c' : '#5fa64a')));
  const trunkX = rand() * 0.3 - 0.15;
  const trunkZ = rand() * 0.3 - 0.15;
  const trunk = new THREE.CylinderGeometry(0.06, 0.1, 0.6, 6);
  trunk.translate(trunkX, 0.45, trunkZ);
  parts.push(paintAll(trunk, (p) => c.set('#6b4a30').lerp(new THREE.Color('#8a5f3c'), THREE.MathUtils.smoothstep(p.y, 0.2, 0.7))));
  const crownGeo = canopy(seed + 5, 0.5, new THREE.Color(treeColor).offsetHSL(0, 0, 0.1).getStyle(), new THREE.Color(treeColor).offsetHSL(0, 0, -0.12).getStyle(), 4, 2);
  crownGeo.translate(trunkX + (rand() - 0.5) * 0.2, 0.95 + rand() * 0.15, trunkZ);
  const crownFlat = crownGeo.toNonIndexed();
  crownGeo.dispose();
  parts.push(surface(crownFlat));
  // (the line goes round the rock, its top and the trunk: the far crown keeps its soft edge)
  const outline = mergeKit(parts.slice(0, 3).map((p) => p.clone()));
  const merged = mergeKit(parts);
  for (const p of parts) p.dispose();
  const shell = inkShell(outline, inkOf('#5b3a24', 0.9), { width: INK.prop, weld: 1e-3 });
  outline.dispose();
  const mesh = new THREE.Mesh(mergeKit([merged, shell]), kitMaterial());
  merged.dispose();
  shell.dispose();
  mesh.name = 'distant-islet';
  g.add(mesh);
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
