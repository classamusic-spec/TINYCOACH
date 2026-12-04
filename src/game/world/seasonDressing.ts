/**
 * The island dressed for its season (winter's snow, frost and snowman live in atmosphere.ts / palette.ts), drawn
 * together with the year grove (datedMoments.ts):
 *  - the meadow's tree crowns take the season's colours in their own shaders (`seasonalCrown`): fresher in spring,
 *    deep and saturated in summer, amber, rust and gold in autumn (the blossom tree turns ember-red);
 *  - one vertex-coloured mesh per season (1 draw + 1 shadow draw while shown), built the first time that season
 *    shows: spring blossoms on the puff tree and the bushes, fallen petals and tulips; summer sunflowers and tall
 *    grass; autumn leaf litter, leafy bush tops, pumpkins and leaf piles — merged with the year trees when both show.
 *    Tulips, sunflowers and grass sway in the wind;
 *  - the season's fall through the atmosphere's one shared Points draw (spring petals, autumn leaves, winter snow)
 *    and summer's fireflies from dusk (the atmosphere's motes).
 * Realms keep their own look (nothing here shows there). Props stand at the snowman's spot by the cottage door and in
 * a nook at the bench's left end (layout.ts SEASON_NOOK, both in the companion's walk map) or lie flat on the lawn
 * (litter), clear of the path and the companion's spot. No per-frame allocations.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canopy, WIND, WORLD_TIME } from './foliage';
import { kitShade } from './kit';
import { puffyFlowerGeometry } from '@/game/pet/geometry';
import { groundHeight } from './island';
import { BENCH, BUSHES, inPond, pathDistance, PET_SPOT, SNOWMAN, TREE_A, TREE_B } from './layout';
import { noise3, seededRandom } from './noise';
import { glslColor, REALM_FX, SEASON_UNIFORMS, type SeasonWeights } from './palette';
import type { FallKind } from './atmosphere';
import type { Season } from './seasons';

// ------------------------------------------------------------------ crowns

/** How each crown leans per season: [light top, dark underside] targets and how strongly (0..1). */
const CROWN_LOOK = {
  puff: {
    base: ['#9ad66c', '#4f9a45'],
    spring: { to: ['#b8ea7a', '#62b04a'], k: 0.7 },
    summer: { to: ['#7cc556', '#2e7c38'], k: 0.75 },
  },
  blossom: {
    base: ['#ffd0dc', '#f39cb6'],
    spring: { to: ['#ffe2eb', '#f7aec6'], k: 0.6 },
    summer: { to: ['#ffc4d6', '#ec8cab'], k: 0.45 },
  },
} as const;

/** Autumn: the puff tree in gold, amber and rust by patches; the blossom tree in ember orange and red. */
const AUTUMN_PUFF = ['#c4502a', '#ee8a2c', '#f7c548'] as const;
const AUTUMN_BLOSSOM = ['#c8452e', '#ee6f3a', '#ffae5c'] as const;

/**
 * Season colours on a meadow tree crown's own material (vertex-coloured canopy; the blossom crown keeps its glow
 * hook). The crown's light → dark gradient maps onto the season's, with soft patches by world position in autumn.
 */
export function seasonalCrown(mat: THREE.MeshStandardMaterial, kind: 'puff' | 'blossom'): void {
  const look = CROWN_LOOK[kind];
  const autumn = kind === 'puff' ? AUTUMN_PUFF : AUTUMN_BLOSSOM;
  const prev = mat.onBeforeCompile;
  const prevKey = mat.customProgramCacheKey.bind(mat);
  const c = (hex: string) => glslColor(hex);
  mat.onBeforeCompile = (shader, renderer) => {
    prev.call(mat, shader, renderer);
    shader.uniforms.uSpring = SEASON_UNIFORMS.uSpring;
    shader.uniforms.uSummer = SEASON_UNIFORMS.uSummer;
    shader.uniforms.uAutumn = SEASON_UNIFORMS.uAutumn;
    shader.vertexShader = 'varying vec3 vTcSW;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTcSW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader =
      'uniform float uSpring;\nuniform float uSummer;\nuniform float uAutumn;\nvarying vec3 vTcSW;\n' +
      // world (b4 r2): the crown's ink shares its material: a deep tone of the season's own colour, not summer's green
      `vec3 tcKitInkTint() {\n  vec3 tcB = max(${c(look.base[1])}, vec3(0.02));\n  vec3 tcT = vec3(1.0);\n` +
      `  tcT = mix(tcT, ${c(look.spring.to[1])} / tcB, uSpring * ${look.spring.k.toFixed(2)});\n` +
      `  tcT = mix(tcT, ${c(look.summer.to[1])} / tcB, uSummer * ${look.summer.k.toFixed(2)});\n` +
      `  tcT = mix(tcT, ${c(autumn[0])} / tcB, uAutumn * 0.9);\n  return tcT;\n}\n` +
      'float tcHash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\n' +
      'float tcNoise3(vec3 p) { vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);\n' +
      '  return mix(mix(mix(tcHash3(i), tcHash3(i + vec3(1,0,0)), f.x), mix(tcHash3(i + vec3(0,1,0)), tcHash3(i + vec3(1,1,0)), f.x), f.y),\n' +
      '             mix(mix(tcHash3(i + vec3(0,0,1)), tcHash3(i + vec3(1,0,1)), f.x), mix(tcHash3(i + vec3(0,1,1)), tcHash3(i + vec3(1,1,1)), f.x), f.y), f.z); }\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            // where this texel sits on the crown's own light → dark gradient (0 underside … 1 top)
            vec3 tcLight = ${c(look.base[0])};
            vec3 tcDark = ${c(look.base[1])};
            vec3 tcSpan = tcLight - tcDark;
            float tcL = clamp(dot(diffuseColor.rgb - tcDark, tcSpan) / dot(tcSpan, tcSpan), 0.0, 1.0);
            vec3 tcSpring = mix(${c(look.spring.to[1])}, ${c(look.spring.to[0])}, tcL);
            vec3 tcSummer = mix(${c(look.summer.to[1])}, ${c(look.summer.to[0])}, tcL);
            float tcN = tcNoise3(vTcSW * 2.6) * 0.75 + tcNoise3(vTcSW * 6.1) * 0.25;
            vec3 tcFall = mix(mix(${c(autumn[0])}, ${c(autumn[1])}, smoothstep(0.25, 0.55, tcN)), ${c(autumn[2])}, smoothstep(0.55, 0.85, tcN));
            tcFall *= mix(0.55, 1.08, tcL);
            diffuseColor.rgb = mix(diffuseColor.rgb, tcSpring, uSpring * ${look.spring.k.toFixed(2)});
            diffuseColor.rgb = mix(diffuseColor.rgb, tcSummer, uSummer * ${look.summer.k.toFixed(2)});
            diffuseColor.rgb = mix(diffuseColor.rgb, tcFall, uAutumn * 0.9);
          }`,
        )
        .replace(
          '#include <lights_fragment_begin>',
          // the blossom crown's rosy glow turns ember in autumn
          `totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(dot(totalEmissiveRadiance, vec3(0.5, 0.35, 0.15))) * vec3(1.0, 0.55, 0.25), uAutumn);
          #include <lights_fragment_begin>`,
        );
  };
  mat.customProgramCacheKey = () => `${prevKey()}|season-crown-${kind}`;
  mat.defines = { ...(mat.defines ?? {}), TC_KIT_INK_TINT: '' }; // world (b4 r2): its ink follows the season
  mat.needsUpdate = true;
}

// ------------------------------------------------------------------ geometry kit

/** Wind sway per vertex (0 = rigid): flower heads and grass tips move, stems a little, pumpkins never. */
const SWAY = 'aSway';

type Paint = THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color);

/** Non-indexed, colour + sway attributes (sway: constant, or by height above `y0` up to `h`). */
function paint(geo: THREE.BufferGeometry, color: Paint, sway: number | { y0: number; h: number; k: number } = 0): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const col = new Float32Array(pos.count * 3);
  const sw = new Float32Array(pos.count);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    p.fromBufferAttribute(pos, i);
    const c = fixed ?? (color as (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)(p, n.fromBufferAttribute(nor, i));
    col.set([c.r, c.g, c.b], i * 3);
    sw[i] = typeof sway === 'number' ? sway : sway.k * THREE.MathUtils.clamp((p.y - sway.y0) / sway.h, 0, 1) ** 1.5;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute(SWAY, new THREE.BufferAttribute(sw, 1));
  return g;
}

/** Place a local piece (origin on the ground) at world (x, z), turned by `yaw`, scaled by `s`. */
function place(g: THREE.BufferGeometry, x: number, z: number, yaw = 0, s = 1, lift = 0): THREE.BufferGeometry {
  return g.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, groundHeight(x, z) + lift, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
      new THREE.Vector3(s, s, s),
    ),
  );
}

const col = (hex: string) => new THREE.Color(hex);
const lerpCol = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), THREE.MathUtils.clamp(t, 0, 1));

// ------------------------------------------------------------------ spring

const TULIP_COLORS = ['#ff6f7d', '#ffa0c4', '#ffd84a', '#fff1dc', '#ff8f6b', '#c9a2f2'];

/** A cartoon tulip (origin on the ground, ~0.2 tall): a stem, two long leaves and a cup with three lobes. */
function tulip(h: number, petal: string, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lean = (rand() - 0.5) * 0.25;
  const stem = new THREE.CylinderGeometry(0.0075, 0.011, h, 5).translate(0, h / 2, 0).rotateZ(lean);
  parts.push(paint(stem, '#5aa043', { y0: 0, h, k: 0.5 }));
  for (const side of [-1, 1]) {
    const leaf = new THREE.SphereGeometry(1, 5, 4).scale(0.02, h * 0.42, 0.007).translate(0, h * 0.36, 0).rotateZ(side * (0.32 + rand() * 0.2)).rotateY(rand() * Math.PI);
    parts.push(paint(leaf, (p) => lerpCol('#4e9a3c', '#86c95c', p.y / (h * 0.8)), { y0: 0, h, k: 0.4 }));
  }
  const cup = new THREE.SphereGeometry(1, 10, 7);
  const cp = cup.getAttribute('position');
  for (let i = 0; i < cp.count; i += 1) {
    const x = cp.getX(i);
    const y = cp.getY(i);
    const z = cp.getZ(i);
    const a = Math.atan2(z, x);
    // three petal lobes rise at the top; the cup narrows a little at its base
    const lobe = y > 0.2 ? 0.28 * Math.max(0, Math.cos(3 * a)) * THREE.MathUtils.smoothstep(y, 0.2, 1) : 0;
    const waist = 1 - 0.16 * THREE.MathUtils.smoothstep(-y, 0.2, 1);
    cp.setXYZ(i, x * 0.034 * waist, (y + lobe) * 0.046, z * 0.034 * waist);
  }
  cup.computeVertexNormals();
  const dark = col(petal).multiplyScalar(0.78);
  const light = col(petal).lerp(col('#ffffff'), 0.22);
  const top = new THREE.Vector3(Math.sin(-lean) * h, Math.cos(lean) * h, 0);
  cup.translate(top.x, top.y + 0.032, top.z);
  parts.push(paint(cup, (p) => dark.clone().lerp(light, THREE.MathUtils.smoothstep(p.y, top.y + 0.01, top.y + 0.07)), { y0: 0, h, k: 0.5 }));
  return mergeGeometries(parts)!;
}

/** A clump of tulips around (x, z) within `r`. */
function tulipClump(x: number, z: number, r: number, n: number, seed: number, scale = 1.25): THREE.BufferGeometry[] {
  const rand = seededRandom(seed);
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.6;
    const d = i === 0 ? 0 : r * (0.45 + rand() * 0.55);
    const h = 0.15 + rand() * 0.07;
    out.push(place(tulip(h, TULIP_COLORS[(seed + i * 3) % TULIP_COLORS.length]!, rand), x + Math.cos(a) * d, z + Math.sin(a) * d, rand() * 6.28, scale));
  }
  return out;
}

/** One small cookie blossom (puffy five petals), facing +z, pale petals around a rosy eye. */
function blossomFlower(r: number, petal: string): THREE.BufferGeometry {
  const g = puffyFlowerGeometry(r, r * 0.28, 5, 0.56, 3, 1);
  const pale = col(petal);
  const eye = col('#f27aa2');
  return paint(g, (p) => eye.clone().lerp(pale, THREE.MathUtils.smoothstep(Math.hypot(p.x, p.y), r * 0.12, r * 0.42)));
}

/**
 * Spring blossom on a crown mesh (world space): clusters of three or four small cookie blossoms set into its surface,
 * facing out, over the top and the sides that face the camera.
 */
function blossomsOn(mesh: THREE.Mesh, clusters: number, seed: number, colors: readonly string[], size: [number, number], minUp = -0.15): THREE.BufferGeometry[] {
  mesh.updateWorldMatrix(true, false);
  const pos = mesh.geometry.getAttribute('position');
  const nor = mesh.geometry.getAttribute('normal');
  const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  const rand = seededRandom(seed);
  const out: THREE.BufferGeometry[] = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const picked: THREE.Vector3[] = [];
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const spread = size[1] * 2.4;
  let guard = 0;
  while (picked.length < clusters && guard < clusters * 80) {
    guard += 1;
    const i = Math.floor(rand() * pos.count);
    n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
    // the top and the camera's side (+z); never underneath
    if (n.y < minUp || n.z < -0.35) continue;
    p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    if (picked.some((o) => o.distanceToSquared(p) < spread * spread)) continue;
    picked.push(p.clone());
    const count = 3 + Math.floor(rand() * 2);
    for (let k = 0; k < count; k += 1) {
      const r = size[0] + rand() * (size[1] - size[0]);
      const g = blossomFlower(r, colors[Math.floor(rand() * colors.length)]!);
      // spin it, face it out along the surface (a little tilted), and nudge it around the cluster's centre
      g.rotateZ(rand() * Math.PI * 2);
      const tilt = new THREE.Vector3((rand() - 0.5) * 0.7, (rand() - 0.5) * 0.7, 0);
      q.setFromUnitVectors(zAxis, n.clone().add(tilt).normalize());
      g.applyQuaternion(q);
      const off = new THREE.Vector3((rand() - 0.5) * 2, (rand() - 0.5) * 2, (rand() - 0.5) * 2).multiplyScalar(r * 0.9);
      off.addScaledVector(n, -off.dot(n));
      g.translate(p.x + n.x * r * 0.2 + off.x, p.y + n.y * r * 0.2 + off.y, p.z + n.z * r * 0.2 + off.z);
      out.push(g);
    }
  }
  return out;
}

/** Flat litter (petals or leaves) lying on the lawn in a ring around (cx, cz): off the path, the pond, home. */
function litter(cx: number, cz: number, r0: number, r1: number, n: number, seed: number, colors: readonly string[], shape: 'petal' | 'leaf'): THREE.BufferGeometry[] {
  const rand = seededRandom(seed);
  const out: THREE.BufferGeometry[] = [];
  let guard = 0;
  while (out.length < n && guard < n * 20) {
    guard += 1;
    const a = rand() * Math.PI * 2;
    const d = r0 + Math.sqrt(rand()) * (r1 - r0);
    const x = cx + Math.cos(a) * d;
    const z = cz + Math.sin(a) * d;
    if (pathDistance(x, z) < 0.34 || inPond(x, z, 0.1) || Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z) < PET_SPOT.r || Math.hypot(x, z) > 3.25) continue;
    const g = shape === 'petal' ? new THREE.CircleGeometry(1, 7) : leafShape();
    if (shape === 'petal') g.scale(0.034, 0.023, 1);
    else g.scale(0.04, 0.04, 1);
    g.rotateX(-Math.PI / 2).rotateY(rand() * Math.PI * 2);
    // a slight tilt so they catch the light differently
    g.rotateX((rand() - 0.5) * 0.35).rotateZ((rand() - 0.5) * 0.35);
    // resting on the lawn's blades (they're 0.1–0.2 tall): low by the trunk, where the grass thins out
    g.translate(x, groundHeight(x, z) + 0.02 + Math.min(0.07, (d - r0) * 0.12) + rand() * 0.03, z);
    const tone = col(colors[Math.floor(rand() * colors.length)]!).offsetHSL((rand() - 0.5) * 0.02, 0, (rand() - 0.5) * 0.06);
    out.push(paint(g, tone));
  }
  return out;
}

/** A flat leaf outline (pointed almond with a stalk), in the xy plane, unit length along y. */
function leafShape(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.62);
  s.lineTo(0.04, -0.5);
  s.quadraticCurveTo(0.5, -0.2, 0, 0.62);
  s.quadraticCurveTo(-0.5, -0.2, -0.04, -0.5);
  s.closePath();
  return new THREE.ShapeGeometry(s, 3);
}

// ------------------------------------------------------------------ summer

/** A sunflower (origin on the ground, `h` tall), its face turned toward +z and a little up. */
function sunflower(h: number, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stem = new THREE.CylinderGeometry(0.012, 0.018, h, 6, 3).translate(0, h / 2, 0);
  parts.push(paint(stem, '#5f9e3c', { y0: 0, h, k: 0.35 }));
  for (let i = 0; i < 3; i += 1) {
    const y = h * (0.3 + i * 0.17);
    const side = i % 2 ? 1 : -1;
    const leaf = new THREE.SphereGeometry(1, 6, 4).scale(0.05, 0.012, 0.035).translate(side * 0.05, 0, 0).rotateZ(side * -0.35).translate(0, y, 0).rotateY(rand() * 0.6);
    parts.push(paint(leaf, (p) => lerpCol('#4a8e36', '#7cbf52', (p.y - y + 0.02) / 0.04), { y0: 0, h, k: 0.35 }));
  }
  // the head: a green back, a ring of petals, a brown seed face
  const head: THREE.BufferGeometry[] = [];
  const R = 0.06 + h * 0.03;
  head.push(paint(new THREE.SphereGeometry(R * 0.95, 12, 6).scale(1, 1, 0.4).translate(0, 0, -0.012), '#5a9a3a'));
  const petals = 14;
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * Math.PI * 2;
    const pg = new THREE.SphereGeometry(1, 5, 3).scale(R * 0.32, R * 0.85, 0.008).translate(0, R * 1.18, 0.004).rotateZ(a);
    head.push(paint(pg, (p) => lerpCol('#f5a91a', '#ffd84a', Math.hypot(p.x, p.y) / (R * 1.9))));
  }
  head.push(
    paint(new THREE.SphereGeometry(R * 0.72, 12, 6).scale(1, 1, 0.34).translate(0, 0, 0.012), (p) =>
      lerpCol('#5a3218', '#94602e', Math.hypot(p.x, p.y) / (R * 0.72)),
    ),
  );
  const headGeo = mergeGeometries(head)!;
  headGeo.rotateX(-0.35).rotateY((rand() - 0.5) * 0.5).translate(0, h + R * 0.2, 0.02);
  // the head sways as one with the stem's top
  const sw = headGeo.getAttribute(SWAY) as THREE.BufferAttribute;
  for (let i = 0; i < sw.count; i += 1) sw.setX(i, 0.35);
  parts.push(headGeo);
  return mergeGeometries(parts)!;
}

/** A tuft of tall summer grass (origin on the ground): `n` blades fanned out, deep green to sunlit tips. */
function grassTuft(n: number, h: number, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i += 1) {
    const g = new THREE.BufferGeometry();
    const w = 0.022;
    const hh = h * (0.65 + rand() * 0.4);
    const pos: number[] = [];
    const idx: number[] = [];
    const rows = 4;
    for (let k = 0; k <= rows; k += 1) {
      const t = k / rows;
      const ww = w * (1 - t * 0.9);
      const bend = t * t * 0.08;
      pos.push(-ww, t * hh, bend, ww, t * hh, bend);
    }
    for (let k = 0; k < rows; k += 1) idx.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.rotateY((i / n) * Math.PI * 2 + rand() * 0.5).rotateZ((rand() - 0.5) * 0.4);
    g.translate((rand() - 0.5) * 0.06, 0, (rand() - 0.5) * 0.06);
    const painted = paint(g, (p) => lerpCol('#3f8a34', '#c8e070', p.y / (h * 1.05)), { y0: 0, h, k: 0.8 });
    // blades face up, so both sides shade like the lawn
    const nn = painted.getAttribute('normal');
    for (let k = 0; k < nn.count; k += 1) nn.setXYZ(k, 0, 1, 0.25);
    parts.push(painted);
  }
  return mergeGeometries(parts)!;
}

// ------------------------------------------------------------------ autumn

/** A ribbed pumpkin (origin on the ground) with a curly stem and a leaf. */
function pumpkin(r: number, rand: () => number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const body = new THREE.SphereGeometry(1, 16, 10);
  const bp = body.getAttribute('position');
  for (let i = 0; i < bp.count; i += 1) {
    const x = bp.getX(i);
    const y = bp.getY(i);
    const z = bp.getZ(i);
    const a = Math.atan2(z, x);
    const rib = 0.9 + 0.1 * Math.pow(Math.abs(Math.cos(a * 4)), 0.6);
    // a soft dip at the top and bottom
    const yy = y * 0.74 - 0.12 * Math.pow(Math.max(0, y), 6) + 0.06 * Math.pow(Math.max(0, -y), 6);
    bp.setXYZ(i, x * r * rib, (yy + 0.74) * r, z * r * rib);
  }
  body.computeVertexNormals();
  const deep = col('#d9661a');
  const bright = col('#ffa23c');
  parts.push(
    paint(body, (p, n) => {
      const a = Math.atan2(p.z, p.x);
      const groove = 1 - Math.pow(Math.abs(Math.cos(a * 4)), 0.6);
      return deep.clone().lerp(bright, THREE.MathUtils.clamp(0.55 + n.y * 0.4 - groove * 0.45, 0, 1));
    }),
  );
  const stem = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([new THREE.Vector3(0, r * 1.38, 0), new THREE.Vector3(0.01, r * 1.62, 0), new THREE.Vector3(r * 0.22, r * 1.78, 0.01), new THREE.Vector3(r * 0.36, r * 1.72, 0.02)]),
    6,
    r * 0.1,
    5,
  );
  parts.push(paint(stem, '#6e7a34'));
  const leaf = leafShape().scale(r * 0.55, r * 0.55, 1).rotateX(-1.2).rotateY(rand() * 6.28).translate(-r * 0.25, r * 1.42, r * 0.1);
  parts.push(paint(leaf, '#7aa84a'));
  return mergeGeometries(parts)!;
}

/** A low pile of fallen leaves (origin on the ground, radius r): a soft mound in mottled ambers with loose leaves on top. */
function leafPile(r: number, seed: number): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  const mound = new THREE.SphereGeometry(1, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const mp = mound.getAttribute('position');
  for (let i = 0; i < mp.count; i += 1) {
    const x = mp.getX(i);
    const y = mp.getY(i);
    const z = mp.getZ(i);
    const lump = 1 + (noise3(x * 2.2 + seed, y * 2.2, z * 2.2, 77) - 0.5) * 0.35;
    mp.setXYZ(i, x * r * lump, y * r * 0.42 * lump - 0.01, z * r * lump * 0.9);
  }
  mound.computeVertexNormals();
  const tones = [col('#c4502a'), col('#e07a35'), col('#f7c548'), col('#b8662c')];
  parts.push(
    paint(mound, (p) => {
      const t = noise3(p.x * 18 + seed, p.y * 18, p.z * 18, 91);
      return tones[Math.min(3, Math.floor(t * 4.2))]!.clone().multiplyScalar(0.85 + t * 0.25);
    }),
  );
  for (let i = 0; i < 11; i += 1) {
    const a = rand() * Math.PI * 2;
    const d = rand() * r * 0.85;
    const g = leafShape().scale(0.045, 0.045, 1).rotateX(-Math.PI / 2 + (rand() - 0.5) * 0.9).rotateY(rand() * 6.28);
    const y = r * 0.42 * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) + 0.004;
    g.translate(Math.cos(a) * d, y, Math.sin(a) * d);
    parts.push(paint(g, tones[i % 4]!.clone().offsetHSL(0, 0, (rand() - 0.5) * 0.08)));
  }
  return mergeGeometries(parts)!;
}

/**
 * Autumn tops on a bush: a leafy shell over the up-facing half of the bush's own canopy (the same seeded canopy the
 * bush is built from), in ambers and golds by patches. The bush itself stays in the island's kit batch.
 */
function bushCap(i: number, x: number, z: number, s: number, colors: readonly string[], minUp = -0.05): THREE.BufferGeometry {
  const geo = canopy(30 + i, 0.42, '#000000', '#000000', 5);
  geo.translate(0, 0.2, 0).scale(s, s, s);
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const index = geo.index;
  const tris = index ? index.count / 3 : pos.count / 3;
  const at = (k: number) => (index ? index.getX(k) : k);
  const out: number[] = [];
  const nrm: number[] = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const lift = 0.009;
  for (let t = 0; t < tris; t += 1) {
    const a = at(t * 3);
    const b = at(t * 3 + 1);
    const c = at(t * 3 + 2);
    const ny = Math.min(nor.getY(a), nor.getY(b), nor.getY(c));
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    if (ny < minUp + (noise3(cx * 6 + i, cy * 6, cz * 6, 23) - 0.5) * 0.5) continue;
    for (const k of [a, b, c]) {
      n.fromBufferAttribute(nor, k);
      v.fromBufferAttribute(pos, k).addScaledVector(n, lift);
      out.push(v.x, v.y, v.z);
      nrm.push(n.x, n.y, n.z);
    }
  }
  geo.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const tones = colors.map(col);
  const shell = paint(g, (p, nn) => {
    const t = noise3(p.x * 4.5 + i * 3, p.y * 4.5, p.z * 4.5, 41);
    const c = tones[Math.min(tones.length - 1, Math.floor(t * tones.length * 1.05))]!.clone();
    return c.multiplyScalar(0.62 + 0.42 * THREE.MathUtils.smoothstep(nn.y, -0.4, 0.9));
  });
  return place(shell, x, z, 0, 1);
}

// ------------------------------------------------------------------ the season's set

export interface SeasonSources {
  /** The meadow's tree crowns (the puff tree, the blossom tree), in place, before batching. */
  puffCrown: THREE.Mesh | null;
  blossomCrown: THREE.Mesh | null;
}

interface SeasonSet {
  geo: THREE.BufferGeometry;
  /** Vertices in the trees' slice (drawn only where the meadow's trees stand). */
  trees: number;
  total: number;
}

const DOOR = SNOWMAN;

/**
 * (b6) A spot by the bench nook (layout.ts SEASON_NOOK, at the bench's back-left corner) given in the bench's own
 * frame (x along the seat, z out of its front: layout.ts BENCH): the nook's tulips, sunflowers, tall grass and leaves
 * stand past the bench's left end and behind it, never in any bench style's footprint (they used to reach into its
 * left end; tests/unit/bench-clear.test.ts measures every season's set against every style).
 */
function byBench(lx: number, lz: number): [number, number] {
  const c = Math.cos(BENCH.rot);
  const s = Math.sin(BENCH.rot);
  return [BENCH.x + lx * c + lz * s, BENCH.z - lx * s + lz * c];
}

function springSet(src: SeasonSources): THREE.BufferGeometry[][] {
  const trees: THREE.BufferGeometry[] = [];
  if (src.puffCrown) trees.push(...blossomsOn(src.puffCrown, 34, 11, ['#ffc6d8', '#ffe2ec', '#fff7fa'], [0.046, 0.066]));
  if (src.blossomCrown) trees.push(...blossomsOn(src.blossomCrown, 10, 12, ['#ffffff', '#fff0f5'], [0.038, 0.052]));
  trees.push(...litter(TREE_B.x, TREE_B.z, 0.25, 0.95, 64, 13, ['#ffd6e4', '#ffb3cb', '#fff1f4'], 'petal'));
  trees.push(...litter(TREE_A.x, TREE_A.z, 0.3, 0.9, 34, 14, ['#ffd0df', '#ffe8ef', '#fff8fb'], 'petal'));
  const ground: THREE.BufferGeometry[] = [];
  ground.push(...tulipClump(DOOR.x, DOOR.z, 0.18, 7, 21, 1.55));
  ground.push(...tulipClump(...byBench(-0.55, -0.26), 0.11, 6, 22, 1.55));
  // a few blossoms on the bushes
  BUSHES.forEach(([x, z, s], i) => {
    const g = new THREE.Mesh(canopy(30 + i, 0.42, '#000', '#000', 5));
    g.position.set(x, groundHeight(x, z) + 0.2 * s, z);
    g.scale.setScalar(s);
    ground.push(...blossomsOn(g, 3, 40 + i, ['#ffd0df', '#fff7fa'], [0.03, 0.04], 0.1));
    g.geometry.dispose();
  });
  return [trees, ground];
}

function summerSet(): THREE.BufferGeometry[][] {
  const rand = seededRandom(31);
  const ground: THREE.BufferGeometry[] = [];
  const flowers: [number, number, number][] = [
    [DOOR.x - 0.07, DOOR.z - 0.05, 0.74],
    [DOOR.x + 0.1, DOOR.z + 0.04, 0.6],
    [DOOR.x - 0.02, DOOR.z + 0.12, 0.5],
    [...byBench(-0.5, -0.33), 0.62],
    [...byBench(-0.53, -0.14), 0.48],
  ];
  for (const [x, z, h] of flowers) {
    // faces turned toward the Home camera (and a touch toward home)
    const yaw = Math.atan2(-x, 6 - z) * 0.6;
    ground.push(place(sunflower(h, rand), x, z, yaw, 1));
  }
  // tall grass at the clumps' feet
  const tufts: [number, number, number][] = [
    [DOOR.x + 0.2, DOOR.z - 0.1, 0.3],
    [DOOR.x - 0.19, DOOR.z + 0.03, 0.24],
    [...byBench(-0.62, -0.19), 0.28],
    [...byBench(-0.38, -0.4), 0.24],
  ];
  tufts.forEach(([x, z, h], i) => ground.push(place(grassTuft(9, h, rand), x, z, i * 1.3, 1)));
  return [[], ground];
}

function autumnSet(): THREE.BufferGeometry[][] {
  const rand = seededRandom(41);
  const trees: THREE.BufferGeometry[] = [];
  trees.push(...litter(TREE_A.x, TREE_A.z, 0.25, 1.0, 54, 15, ['#e07a35', '#f6a24a', '#f7cf55', '#c4502a'], 'leaf'));
  trees.push(...litter(TREE_B.x, TREE_B.z, 0.22, 0.9, 40, 16, ['#c8452e', '#ee6f3a', '#ffae5c'], 'leaf'));
  const ground: THREE.BufferGeometry[] = [];
  ground.push(place(leafPile(0.2, 3), DOOR.x + 0.02, DOOR.z - 0.04, 0.4, 1));
  ground.push(place(pumpkin(0.095, rand), DOOR.x - 0.16, DOOR.z + 0.12, 0.5, 1));
  ground.push(place(pumpkin(0.07, rand), DOOR.x + 0.17, DOOR.z + 0.1, -0.6, 1));
  ground.push(place(leafPile(0.13, 5), ...byBench(-0.5, -0.32), 1.1, 1));
  ground.push(place(pumpkin(0.085, rand), ...byBench(-0.54, -0.16), 0.2, 1));
  BUSHES.forEach(([x, z, s], i) => ground.push(bushCap(i, x, z, s, ['#8a9a3e', '#c4602a', '#e07a35', '#f2a13e', '#f2c64e'], 0.05)));
  return [trees, ground];
}

function buildSet(season: Season, src: SeasonSources): SeasonSet | null {
  const [trees, ground] = season === 'spring' ? springSet(src) : season === 'summer' ? summerSet() : season === 'autumn' ? autumnSet() : [[], []];
  const parts = [...trees!, ...ground!];
  if (!parts.length) return null;
  const count = (list: THREE.BufferGeometry[]) => list.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  geo.computeBoundingSphere();
  return { geo, trees: count(trees!), total: geo.getAttribute('position').count };
}

/** The dressing's material: the island kit's look, plus a gentle wind sway for flowers and grass (aSway). */
function dressingMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WORLD_TIME;
    shader.uniforms.uWind = WIND;
    shader.vertexShader =
      'uniform float uTime;\nuniform float uWind;\nattribute float aSway;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tcPhase = position.x * 1.7 + position.z * 1.3;
        float tcGust = 0.6 + 0.4 * sin(uTime * 0.6 + tcPhase * 0.3);
        transformed.x += sin(uTime * 1.7 + tcPhase) * 0.035 * aSway * tcGust * uWind;
        transformed.z += cos(uTime * 1.3 + tcPhase) * 0.02 * aSway * tcGust * uWind;`,
      );
    // world kit (batch 4): the season's props take the kit's toon ramp and painterly noise (no ink shells)
    kitShade(shader, { ink: false });
  };
  mat.customProgramCacheKey = () => 'season-dressing-sway|kit';
  mat.userData.kitFade = true; // world (b4 r2): season props fade between the camera and the companion's face
  return mat;
}

/** Where the season's fall comes from (summer has none: its fireflies are the motes). */
const FALL_OF: Partial<Record<Season, FallKind>> = { winter: 'snow', spring: 'petal', autumn: 'leaf' };
const SEASON_OF_FALL: Record<FallKind, Season> = { snow: 'winter', petal: 'spring', leaf: 'autumn' };
const FALL_SEASONS: readonly Season[] = ['winter', 'spring', 'autumn'];
const ALL_SEASONS: readonly Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** The atmosphere's side of the seasons (atmosphere.ts). */
export interface FallTarget {
  setFall: (kind: FallKind, k: number, reduced: boolean) => void;
}

/**
 * The seasons on the island, per frame: eases each season's weight in or out (1.6 s), shows that season's dressing
 * (nothing in the realms) together with the year grove (datedMoments.ts) in ONE mesh — 1 draw + 1 shadow draw for all
 * of it —, and drives the shared fall.
 */
export class SeasonalWorld {
  readonly mesh: THREE.Mesh;
  readonly weights: SeasonWeights = { spring: 0, summer: 0, autumn: 0, winter: 0 };
  private sets: Partial<Record<Season, SeasonSet | null>> = {};
  private season: Season | null | undefined = undefined;
  private fallKind: FallKind = 'snow';
  private first = true;
  private scene = { realm: false };
  private groveGeo: THREE.BufferGeometry | null = null;
  private groveVisible = false;
  /** The dressing and the grove merged (owned), when both show. */
  private merged: THREE.BufferGeometry | null = null;
  private key = '';

  constructor(private src: SeasonSources) {
    if (src.puffCrown) seasonalCrown(src.puffCrown.material as THREE.MeshStandardMaterial, 'puff');
    if (src.blossomCrown) seasonalCrown(src.blossomCrown.material as THREE.MeshStandardMaterial, 'blossom');
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), dressingMaterial());
    this.mesh.name = 'season-dressing';
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.userData.dynamic = true;
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
  }

  /** A realm keeps its own look: no season dressing there (the year grove follows `setGrove`). */
  setScene(o: { realm: boolean }): void {
    this.scene = o;
    this.refresh();
  }

  /** The year trees' geometry (datedMoments.ts; null for none), and whether this place shows them. */
  setGrove(geo: THREE.BufferGeometry | null, visible: boolean): void {
    this.groveGeo = geo;
    this.groveVisible = visible;
    this.refresh();
  }

  /** The season's set, built the first time it shows. */
  private set(season: Season): SeasonSet | null {
    if (!(season in this.sets)) this.sets[season] = buildSet(season, this.src);
    return this.sets[season] ?? null;
  }

  /** Point the mesh at what shows now: the season's set, the grove, both merged, or nothing. */
  private refresh(): void {
    const set = this.season && !this.scene.realm ? this.set(this.season) : null;
    const grove = this.groveVisible ? this.groveGeo : null;
    const key = `${set ? this.season : '-'}|${grove ? grove.uuid : '-'}`;
    if (key === this.key) return;
    this.key = key;
    const old = this.merged;
    this.merged = set && grove ? mergeGeometries([set.geo, grove])! : null;
    this.merged?.computeBoundingSphere();
    const geo = this.merged ?? set?.geo ?? grove;
    this.mesh.visible = !!geo;
    if (geo) this.mesh.geometry = geo;
    old?.dispose();
  }

  /**
   * Ease the weights toward `season` (null: seasons off, everything fades out), show its dressing, drive the fall.
   * `fall`: where the fall may show (not in the rainy greenhouse, which keeps its rain).
   */
  update(dt: number, season: Season | null, opts: { reduced: boolean; fall: boolean; atmosphere: FallTarget }): SeasonWeights {
    const w = this.weights;
    for (const s of ALL_SEASONS) {
      const on = s === season ? 1 : 0;
      w[s] = this.first ? on : THREE.MathUtils.clamp(w[s] + (on ? dt : -dt) / 1.6, 0, 1);
    }
    this.first = false;
    // the dressing is simply there for its season (like winter's snow caps)
    if (season !== this.season) {
      this.season = season;
      this.refresh();
    }
    // the fall: the kind showing fades out before another fades in
    const cur = w[SEASON_OF_FALL[this.fallKind]];
    if (cur <= 0.01) {
      let best = 0.01;
      for (const s of FALL_SEASONS) {
        if (w[s] > best) {
          best = w[s];
          this.fallKind = FALL_OF[s]!;
        }
      }
    }
    // (realms keep their own look: only winter's snow falls there)
    // (b4 r3, light) …except the Starlight grove, where spring's petals and autumn's leaves fall glowing (palette.ts REALM_FX)
    const allowed = opts.fall && (!this.scene.realm || this.fallKind === 'snow' || REALM_FX.grove);
    const k = w[SEASON_OF_FALL[this.fallKind]] * (allowed ? 1 : 0);
    opts.atmosphere.setFall(this.fallKind, k, opts.reduced);
    return w;
  }

  dispose(): void {
    for (const set of Object.values(this.sets)) set?.geo.dispose();
    this.merged?.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

/** QA / tests: build a season's set without a director (vertex counts, slices). */
export function seasonSetForTests(season: Season, src: SeasonSources = { puffCrown: null, blossomCrown: null }): { trees: number; total: number } | null {
  const set = buildSet(season, src);
  if (!set) return null;
  set.geo.dispose();
  return { trees: set.trees, total: set.total };
}
