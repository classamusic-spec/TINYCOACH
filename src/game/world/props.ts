/**
 * Island prop kit: lily pond with an animated water shader (it freezes over in winter and catches a full moon's
 * light), stepping stones,
 * a round glass lantern that glows at night, a picket fence, a round cottage (bellied plaster wall on a stone
 * footing, three rows of scalloped shingles, a plank door, a cross-barred window with a flower box, a brick
 * chimney), a rounded rural mailbox with a flag, a slatted bench, and the care-action watering can.
 *
 * The cottage, lantern, mailbox and bench are vertex-coloured "kit" pieces in the vinyl-toy style (rounded,
 * bevelled, smooth-shaded): each shares one material look, so static batching folds them into a single draw (the
 * cottage: one kit draw + its glowing window; the lantern: the kit draw + its glowing glass).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { seededRandom, noise3 } from './noise';
import { groundHeight } from './island';
import { HOUSE, POND, pathX } from './layout';
import { smoothByPosition, WORLD_TIME } from './foliage';
import { NIGHT, SEASON_UNIFORMS } from './palette';
import { puffyFlowerGeometry, radialTexture } from '@/game/pet/geometry';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export { NIGHT };

export function buildPond() {
  const g = new THREE.Group();
  g.name = 'pond';
  const geo = new THREE.CircleGeometry(1, 64);
  geo.rotateX(-Math.PI / 2);
  geo.scale(POND.rx, 1, POND.rz);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: WORLD_TIME,
      uNight: NIGHT,
      uIce: SEASON_UNIFORMS.uWinter,
      uMoon: SEASON_UNIFORMS.uMoon,
      uDeep: { value: new THREE.Color('#2f8fb0') },
      uShallow: { value: new THREE.Color('#8fe0e8') },
      uIceColor: { value: new THREE.Color('#d8ecf5') },
      uCrack: { value: new THREE.Color('#a9cde2') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uNight; uniform float uIce; uniform float uMoon; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uIceColor; uniform vec3 uCrack;
      varying vec2 vP; varying vec3 vW;
      void main(){
        vec2 q = vP / vec2(${POND.rx.toFixed(3)}, ${POND.rz.toFixed(3)});
        float r = length(q);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.15, 1.0, r));
        float ripple = sin(r * 26.0 - uTime * 2.2) * 0.5 + 0.5;
        ripple *= smoothstep(1.0, 0.2, r) * 0.18;
        float sparkle = pow(max(0.0, sin(vW.x * 23.0 + uTime * 1.7) * sin(vW.z * 19.0 - uTime * 1.3)), 24.0);
        col += ripple * vec3(0.8, 0.95, 1.0) + sparkle * 0.9;
        // winter: the pond freezes over — pale ice, deeper in the middle, a frosted rim, two hairline cracks
        // and the odd slow glint instead of ripples
        vec3 ice = mix(uIceColor * vec3(0.82, 0.9, 0.97), uIceColor, smoothstep(0.0, 0.85, r));
        ice = mix(ice, vec3(0.97, 0.99, 1.0), smoothstep(0.6, 0.97, r) * 0.7);
        float c1 = abs(q.y - 0.22 * sin(q.x * 3.1 + 0.6) - 0.06);
        float c2 = abs(q.x - 0.28 * q.y - 0.12 * sin(q.y * 5.0) - 0.18);
        float crack = max(smoothstep(0.03, 0.0, c1), smoothstep(0.025, 0.0, c2) * step(q.y, 0.1)) * smoothstep(0.9, 0.55, r);
        ice = mix(ice, uCrack, crack * 0.8);
        float glint = pow(max(0.0, sin(vW.x * 11.0 + uTime * 0.25) * sin(vW.z * 13.0 - uTime * 0.2)), 40.0);
        ice += glint * 0.5;
        col = mix(col, ice, uIce);
        col = mix(col, col * vec3(0.45, 0.55, 0.95), uNight * 0.6);
        // a full-moon night: the moon floats in the pond — a round reflection that wobbles with the ripples, and a
        // soft shimmering path of its light (on ice, a still disc and a quiet sheen)
        float fm = uMoon * smoothstep(0.35, 0.8, uNight);
        if (fm > 0.001) {
          vec2 mq = q - vec2(0.42, -0.02);
          float wob = (1.0 - uIce) * 0.035 * sin(mq.y * 22.0 - uTime * 1.6);
          vec2 md = vec2(mq.x + wob, mq.y * 1.35);
          float disc = smoothstep(0.24, 0.2, length(md));
          vec3 moon = mix(vec3(0.98, 0.97, 0.9), vec3(0.8, 0.83, 0.9), smoothstep(0.1, 0.0, length(md - vec2(-0.06, 0.05))) * 0.5);
          vec2 mn = vec2(mq.x / 0.22, (mq.y - 0.15) / 0.75);
          float path = exp(-dot(mn, mn));
          float shimmer = 0.6 + 0.4 * sin(vW.z * 31.0 - uTime * 1.4 + sin(vW.x * 17.0) * 1.5);
          col += vec3(0.78, 0.84, 1.0) * path * mix(shimmer, 0.8, uIce) * fm * 0.6;
          col = mix(col, moon * 1.15, disc * fm * 0.92);
        }
        float edge = smoothstep(1.0, 0.9, r);
        gl_FragColor = vec4(col, mix(0.88 * edge + 0.1, 0.97 * edge + 0.03, uIce));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set(POND.x, -0.035, POND.z);
  water.renderOrder = 2;
  g.add(water);
  const rand = seededRandom(31);
  const stoneMat = std('#c9bfae', 0.95, { flatShading: true });
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stoneMat, 16);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const sc = 0.08 + rand() * 0.07;
    const x = POND.x + Math.cos(a) * (POND.rx + 0.03);
    const z = POND.z + Math.sin(a) * (POND.rz + 0.03);
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)),
      new THREE.Vector3(sc * 1.3, sc * 0.55, sc),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.castShadow = true;
  g.add(stones);
  const padMat = std('#5fb04a', 0.7);
  for (let i = 0; i < 4; i += 1) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.11 + rand() * 0.05, 20, 0.3, Math.PI * 2 - 0.6), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rand() * 6;
    pad.position.set(POND.x + (rand() - 0.5) * 0.9, -0.025, POND.z + (rand() - 0.5) * 0.55);
    g.add(pad);
    if (i === 1) {
      const lotus = new THREE.Group();
      const petalMat = std('#ffb3cc', 0.5, { emissive: '#3a1020' });
      for (let k = 0; k < 6; k += 1) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), petalMat);
        p.scale.set(0.6, 1.2, 0.4);
        const a = (k / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03);
        p.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        lotus.add(p);
      }
      lotus.position.copy(pad.position).add(new THREE.Vector3(0, 0.01, 0));
      g.add(lotus);
    }
  }
  const reedMat = std('#4f8f3c', 0.9);
  const tipMat = std('#7a4e2c', 0.9);
  for (let i = 0; i < 4; i += 1) {
    const reed = new THREE.Group();
    const h = 0.35 + rand() * 0.2;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 5), reedMat);
    stalk.position.y = h / 2;
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), tipMat);
    tip.position.y = h - 0.02;
    reed.add(stalk, tip);
    const a = Math.PI * 0.9 + i * 0.22;
    reed.position.set(POND.x + Math.cos(a) * POND.rx * 0.95, -0.04, POND.z + Math.sin(a) * POND.rz * 0.95);
    reed.rotation.z = (rand() - 0.5) * 0.25;
    g.add(reed);
  }
  return g;
}

export function buildPathStones() {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + Math.sin(x * 5.1 + z * 3.7) * 0.06 + Math.cos(z * 4.3 - x * 2.1) * 0.05;
    pos.setXYZ(i, x * k, Math.max(-0.2, y) * 0.32 * k, z * k);
  }
  geo.computeVertexNormals();
  const mat = std('#efe2c8', 0.92);
  const stones = new THREE.InstancedMesh(geo, mat, 6);
  const rand = seededRandom(8);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 6; i += 1) {
    const z = 1.05 + i * 0.4;
    const x = pathX(z) + (rand() - 0.5) * 0.06;
    const r = 0.15 + rand() * 0.04;
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.012, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 3, 0)),
      new THREE.Vector3(r * 1.15, r * 0.55, r * 0.9),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.receiveShadow = true;
  g.add(stones);
  return g;
}

let glowTex: THREE.CanvasTexture | null = null;

export interface Lantern {
  group: THREE.Group;
  glow: THREE.Sprite;
  pane: THREE.MeshStandardMaterial;
}

/** A smooth lathe from [radius, y] pairs (bottom → top). */
const lathe = (pts: readonly (readonly [number, number])[], segments: number) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);

/** A tube along points (smooth Catmull-Rom). */
const tube = (pts: readonly (readonly [number, number, number])[], radius: number, tubular: number, radial: number) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), tubular, radius, radial);

const LANTERN_WOOD = '#8a5a36';
const LANTERN_IRON = '#33574a';
const KIT_GOLD = '#ffd23f';

/**
 * A garden lantern in the vinyl-toy kit: a turned wooden post on a rounded plinth, a chunky iron shepherd's crook
 * with a little scroll, and a round glass lantern (a barrel of glowing glass in a six-bar cage, a domed roof with a
 * rolled lip, gold finial and drop). Everything but the glass is vertex-coloured kit, so static batching folds it
 * into the kit draw (the bushes', the bench's, the mailbox's); the glass keeps its own glowing material (the
 * director brightens it at night) and the glow sprite. Footprint as before: the crook reaches 0.18 out, the roof's
 * lip 0.085 past that (the walk map's 0.27), and nothing stands taller than 0.81.
 */
export function buildLantern(x: number, z: number): Lantern {
  if (!glowTex) glowTex = radialTexture('rgba(255,214,140,0.95)', 'rgba(255,190,110,0)');
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const foot = new THREE.Color('#744a2b');
  const wood = new THREE.Color(LANTERN_WOOD);
  const c = new THREE.Color();
  // turned post: a rounded plinth, a gently tapering shaft, a collar and a domed cap (the plinth is darker)
  const post = lathe(
    [
      [0, -0.012], [0.079, -0.012], [0.082, 0.008], [0.072, 0.027], [0.05, 0.042], [0.04, 0.058],
      [0.036, 0.3], [0.03, 0.66], [0.031, 0.7], [0.038, 0.706], [0.039, 0.724], [0.03, 0.732],
      [0.026, 0.752], [0.016, 0.773], [0, 0.779],
    ],
    10,
  );
  parts.push(paint(post, (p) => c.copy(foot).lerp(wood, THREE.MathUtils.smoothstep(p.y, 0.03, 0.06))));
  // the crook out to the lantern, and a scroll bracing it
  const hx = 0.18;
  parts.push(paint(tube([[0, 0.722, 0], [0.012, 0.77, 0], [0.05, 0.795, 0], [0.11, 0.799, 0], [0.16, 0.792, 0], [hx, 0.781, 0]], 0.0115, 16, 6), LANTERN_IRON));
  parts.push(paint(tube([[0.02, 0.64, 0], [0.05, 0.665, 0], [0.074, 0.705, 0], [0.072, 0.738, 0], [0.056, 0.75, 0], [0.044, 0.738, 0], [0.05, 0.726, 0]], 0.0055, 12, 4), LANTERN_IRON));
  // hanging ring, roof, rims, cage, bottom dish
  parts.push(paint(new THREE.TorusGeometry(0.011, 0.0035, 4, 8).translate(hx, 0.774, 0), LANTERN_IRON));
  parts.push(paint(new THREE.SphereGeometry(0.015, 8, 6).translate(hx, 0.752, 0), KIT_GOLD));
  const roof = lathe(
    [[0.047, 0.656], [0.079, 0.66], [0.0855, 0.665], [0.084, 0.672], [0.07, 0.682], [0.052, 0.697], [0.034, 0.711], [0.019, 0.724], [0.009, 0.732], [0.009, 0.742], [0, 0.744]],
    12,
  );
  parts.push(paint(roof.translate(hx, 0, 0), LANTERN_IRON));
  for (const [y, r] of [[0.651, 0.05], [0.551, 0.05]] as const) parts.push(paint(new THREE.TorusGeometry(r, 0.0075, 4, 16).rotateX(Math.PI / 2).translate(hx, y, 0), LANTERN_IRON));
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const ring = (r: number, y: number) => [hx + Math.cos(a) * r, y, Math.sin(a) * r] as const;
    parts.push(paint(tube([ring(0.049, 0.552), ring(0.0565, 0.572), ring(0.0605, 0.6), ring(0.0565, 0.628), ring(0.049, 0.65)], 0.0052, 5, 4), LANTERN_IRON));
  }
  const dish = lathe([[0, 0.509], [0.014, 0.511], [0.032, 0.518], [0.047, 0.528], [0.056, 0.539], [0.057, 0.547], [0.048, 0.554], [0, 0.554]], 12);
  parts.push(paint(dish.translate(hx, 0, 0), LANTERN_IRON));
  parts.push(paint(new THREE.SphereGeometry(0.012, 8, 5).translate(hx, 0.5, 0), KIT_GOLD));
  const kit = new THREE.Mesh(mergeGeometries(parts)!, kitMaterial());
  kit.castShadow = true;
  kit.name = 'lantern';
  // the glowing glass: a little barrel
  const pane = std('#ffe9b8', 0.35, { emissive: '#ffbe5c', emissiveIntensity: 0.4 });
  const glass = new THREE.Mesh(lathe([[0, 0.549], [0.045, 0.551], [0.052, 0.566], [0.056, 0.6], [0.052, 0.634], [0.045, 0.649], [0, 0.651]], 12), pane);
  glass.position.x = hx;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.position.set(hx, 0.6, 0);
  glow.scale.setScalar(0.42);
  g.add(kit, glass, glow);
  g.position.set(x, groundHeight(x, z), z);
  return { group: g, glow, pane };
}

export function buildFence() {
  const g = new THREE.Group();
  const mat = std('#fff6e6', 0.8);
  const shape = new THREE.Shape();
  shape.moveTo(-0.035, 0);
  shape.lineTo(0.035, 0);
  shape.lineTo(0.035, 0.3);
  shape.lineTo(0, 0.35);
  shape.lineTo(-0.035, 0.3);
  shape.closePath();
  const picket = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 });
  const n = 9;
  const arcStart = -0.15;
  const pickets = new THREE.InstancedMesh(picket, mat, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i += 1) {
    const a = arcStart + i * 0.105;
    const r = 3.05;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) - 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    pickets.setMatrixAt(i, m4);
  }
  pickets.instanceMatrix.needsUpdate = true;
  pickets.castShadow = true;
  g.add(pickets);
  for (const y of [0.12, 0.24]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = arcStart + i * 0.105;
      const x = Math.cos(a) * 3.02;
      const z = Math.sin(a) * 3.02;
      pts.push(new THREE.Vector3(x, groundHeight(x, z) + y, z));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.015, 5), mat));
  }
  return g;
}

export interface Cottage {
  group: THREE.Group;
  window: THREE.MeshStandardMaterial;
  chimneyTop: THREE.Vector3;
}

// ------------------------------------------------------------------ vertex-coloured kit pieces

/** Kit material look (vertex colours, roughness 0.9): the same look as the bushes, so batching merges them. */
const kitMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

type Painter = (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color;

/** Non-indexed, uv-free, normals kept, painted one colour (or per vertex by `color(p, n)`). */
function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (color as Painter)(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
}

/** Rounded box, one corner segment (smooth normals round it off; 108 triangles). */
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2, h / 2, d / 2) * 0.999);

/** Place a geometry facing outward on the cottage wall: `a` radians around from the door, at height y. */
function onWall(geo: THREE.BufferGeometry, a: number, y: number, out: number): THREE.BufferGeometry {
  const r = wallR(y) + out;
  return geo.rotateY(a).translate(Math.sin(a) * r, y, Math.cos(a) * r);
}

const WALL_H = 0.78;
/** The cottage wall's radius at height y: a gentle taper with a 6% belly. */
function wallR(y: number): number {
  const t = THREE.MathUtils.clamp(y / 0.75, 0, 1.05);
  return THREE.MathUtils.lerp(0.6, 0.55, t) * (1 + 0.06 * Math.sin(Math.PI * Math.min(1, t)));
}

/**
 * Island decor (world/decor.ts): the cottage's paint. CLASSIC_PAINT is the cottage as it has always been; a placed
 * paint rebuilds the cottage with its own walls, roof, door and trim (same shapes, so the walk map and the winter
 * roof cap still fit).
 */
export interface CottagePaint {
  plaster: string;
  warm: string;
  roof: readonly [string, string, string];
  underside: string;
  door: readonly [string, string];
  trim: string;
}

export const CLASSIC_PAINT: CottagePaint = {
  plaster: '#fff3dc',
  warm: '#f1dfc0',
  roof: ['#6f9be0', '#5f8bd8', '#6f9be0'],
  underside: '#3f62a8',
  door: ['#99633b', '#8a5732'],
  trim: '#b8854f',
};

/** Plaster wall (lathed, bellied) with soft colour variation. */
function cottageWall(look: CottagePaint = CLASSIC_PAINT): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 10; i += 1) {
    const y = (i / 10) * WALL_H;
    pts.push(new THREE.Vector2(wallR(y), y));
  }
  const plaster = new THREE.Color(look.plaster);
  const warm = new THREE.Color(look.warm);
  const c = new THREE.Color();
  return paint(new THREE.LatheGeometry(pts, 40), (p) =>
    c.copy(plaster).lerp(warm, (noise3(p.x * 6, p.y * 6, p.z * 6, 41) - 0.35) * 0.5 + THREE.MathUtils.smoothstep(0.32, 0.12, p.y) * 0.25),
  );
}

/** Stone footing: two staggered courses of rounded stones around the wall's foot. */
function cottageFooting(): THREE.BufferGeometry {
  const N = 14;
  const course = 0.07;
  const pts: THREE.Vector2[] = [new THREE.Vector2(wallR(0) + 0.008, -0.03)];
  for (let i = 0; i <= 6; i += 1) pts.push(new THREE.Vector2(wallR((i / 6) * course * 2) + 0.03, (i / 6) * course * 2));
  pts.push(new THREE.Vector2(wallR(course * 2 + 0.02), course * 2 + 0.02));
  const g = new THREE.LatheGeometry(pts, N * 4);
  const pos = g.getAttribute('position');
  const stones = ['#cfc5b3', '#bdb19c', '#d9cfbd', '#c4b7a2', '#b3a690'].map((h) => new THREE.Color(h));
  const mortar = new THREE.Color('#9d917e');
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const a = Math.atan2(x, z);
    const k = THREE.MathUtils.clamp(Math.floor(y / course), 0, 1);
    const ua = (a / (Math.PI * 2) + 1) * N + k * 0.5;
    const u = ua - Math.floor(ua);
    const v = THREE.MathUtils.clamp((y - k * course) / course, 0, 1);
    const inBand = y > 0.001 && y < course * 2 - 0.001;
    const bump = inBand ? Math.pow(Math.sin(Math.PI * u), 0.45) * Math.pow(Math.sin(Math.PI * v), 0.45) : 0;
    const rr = Math.hypot(x, z);
    const grow = inBand ? 0.012 * bump - 0.006 : 0;
    pos.setX(i, (x / rr) * (rr + grow));
    pos.setZ(i, (z / rr) * (rr + grow));
    c.copy(stones[(Math.floor(ua) * 3 + k * 7) % stones.length]!).lerp(mortar, inBand ? 1 - THREE.MathUtils.smoothstep(bump, 0.05, 0.45) : 0.3);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  smoothByPosition(g);
  return g.toNonIndexed();
}

const ROOF_R = 0.8;
const ROOF_H = 0.75;
/** Shingle rows, apex → eave: [top y, bottom y, tabs around, flare at the lower edge] in roof space. */
const ROOF_ROWS: [number, number, number, number][] = [
  [ROOF_H / 2, 0.11, 8, 0.022],
  [0.11, -0.14, 12, 0.04],
  [-0.14, -ROOF_H / 2, 16, 0.042],
];

/**
 * Three rows of scalloped shingles (alternating blues), each row's rounded tabs lapping over the one below.
 * Still a ConeGeometry of the old roof's radius and height, reshaped: the winter dressing finds the roof by
 * type and sizes its snow cap from those parameters (the top row stays inside the cap).
 */
function cottageRoof(look: CottagePaint = CLASSIC_PAINT): THREE.ConeGeometry {
  const rings: { y: number; flare: number; tab: number; row: number; under: boolean }[] = [];
  ROOF_ROWS.forEach(([top, bottom, , flare], row) => {
    const us = row === 0 ? [0, 0.35, 0.7, 0.88, 1] : [0, 0.4, 0.75, 0.9, 1];
    for (const u of us) {
      rings.push({
        y: THREE.MathUtils.lerp(top, bottom, u) + (row > 0 && u === 0 ? 0.03 : 0),
        flare: flare * u * u,
        tab: u >= 1 ? 1 : u >= 0.88 ? 0.35 : 0,
        row,
        under: row > 0 && u === 0,
      });
    }
  });
  const steps = rings.length - 1;
  const radial = 96;
  const g = new THREE.ConeGeometry(ROOF_R, ROOF_H, radial, steps);
  g.deleteAttribute('uv');
  const pos = g.getAttribute('position');
  const col = new Float32Array(pos.count * 3);
  const rows = look.roof.map((h) => new THREE.Color(h));
  const underside = new THREE.Color(look.underside);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const idx = THREE.MathUtils.clamp(Math.round(((ROOF_H / 2 - pos.getY(i)) / ROOF_H) * steps), 0, steps);
    const nominal = (idx / steps) * ROOF_R;
    const onSide = nominal > 1e-6 && Math.hypot(x, z) > nominal * 0.5;
    const ring = rings[idx]!;
    const a = Math.atan2(x, z);
    const tabs = ROOF_ROWS[ring.row]![2];
    const ph = (a / (Math.PI * 2) + 1) * tabs + ring.row * 0.5;
    const f = ph - Math.floor(ph);
    const round = Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2));
    const y = ring.y - 0.03 * ring.tab * round;
    const r = onSide ? (ROOF_R * (ROOF_H / 2 - ring.y)) / ROOF_H + ring.flare + 0.008 * ring.tab * round : 0;
    pos.setXYZ(i, Math.sin(a) * r, onSide ? y : idx === steps ? y + 0.05 : y, Math.cos(a) * r);
    if (ring.under || (idx === steps && !onSide)) c.copy(underside);
    else c.copy(rows[ring.row]!).multiplyScalar(0.9 + 0.1 * (ring.tab ? round : 1));
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  smoothByPosition(g);
  return g;
}

/** An arched door of four rounded planks on a dark recess, a wooden arch trim, iron straps and a brass knob. */
function cottageDoor(parts: THREE.BufferGeometry[], look: CottagePaint = CLASSIC_PAINT) {
  const bottom = 0.05;
  const springY = 0.36;
  const archR = 0.15;
  const archAt = (x: number, R: number) => springY + Math.sqrt(Math.max(0, R * R - x * x));
  // recess, bent to the wall
  const recess = new THREE.PlaneGeometry(0.3, 0.48, 12, 10);
  const rp = recess.getAttribute('position');
  for (let i = 0; i < rp.count; i += 1) {
    const x = rp.getX(i);
    const y = Math.min(bottom + rp.getY(i) + 0.24, archAt(x, archR));
    const r = wallR(y) + 0.004;
    const a = Math.asin(x / r);
    rp.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
  }
  recess.computeVertexNormals();
  parts.push(paint(recess, '#4a2f1d'));
  // planks
  const rand = seededRandom(11);
  [-0.108, -0.036, 0.036, 0.108].forEach((x, k) => {
    const top = archAt(x, archR - 0.012);
    const h = top - bottom;
    const y = bottom + h / 2;
    const plank = rbox(0.064, h, 0.03, 0.011);
    const a = Math.asin(x / wallR(y));
    parts.push(paint(onWall(plank, a, y, 0.014), new THREE.Color(k % 2 ? look.door[1] : look.door[0]).offsetHSL(0, 0, (rand() - 0.5) * 0.03)));
  });
  // arch trim
  const pts: THREE.Vector3[] = [];
  const outline: [number, number][] = [[-archR, bottom]];
  for (let i = 0; i <= 12; i += 1) {
    const t = Math.PI - (i / 12) * Math.PI;
    outline.push([Math.cos(t) * archR, springY + Math.sin(t) * archR]);
  }
  outline.push([archR, bottom]);
  for (const [x, y] of outline) {
    const r = wallR(y) + 0.01;
    const a = Math.asin(x / r);
    pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
  }
  parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.1), 32, 0.016, 5), look.trim));
  // iron straps and the knob
  for (const y of [0.13, 0.36]) parts.push(paint(onWall(rbox(0.17, 0.022, 0.012, 0.005), Math.asin(-0.04 / wallR(y)), y, 0.034), '#3b3431'));
  parts.push(paint(onWall(new THREE.SphereGeometry(0.019, 8, 6), Math.asin(0.085 / wallR(0.25)), 0.25, 0.04), '#ffd23f'));
  // doorstep
  const step = new THREE.LatheGeometry([new THREE.Vector2(0, 0.05), new THREE.Vector2(0.19, 0.05), new THREE.Vector2(0.214, 0.036), new THREE.Vector2(0.222, 0.0)], 20);
  step.scale(1, 1, 0.72);
  step.translate(0, -0.005, wallR(0) + 0.1);
  parts.push(paint(step, '#e3d6bd'));
}

/** Round window (the glass is the director's glowing pane) with a frame, cross bars and a flower box. */
function cottageWindow(parts: THREE.BufferGeometry[], glass: THREE.MeshStandardMaterial): THREE.Mesh {
  const a = 0.62;
  const y = 0.48;
  const pane = new THREE.Mesh(onWall(new THREE.CircleGeometry(0.1, 28), a, y, 0.008), glass);
  parts.push(paint(onWall(new THREE.TorusGeometry(0.1, 0.019, 6, 24), a, y, 0.012), '#8a5a36'));
  parts.push(paint(onWall(rbox(0.19, 0.016, 0.012, 0.005), a, y, 0.016), '#8a5a36'));
  parts.push(paint(onWall(rbox(0.016, 0.19, 0.012, 0.005), a, y, 0.016), '#8a5a36'));
  // flower box under the sill, with five puffy flowers and a few leaves
  parts.push(paint(onWall(rbox(0.25, 0.055, 0.075, 0.014), a, 0.36, 0.04), '#9a6a3f'));
  const rand = seededRandom(3);
  const colors = ['#ff8fb0', '#ffe27a', '#ffffff', '#c9b3f2'];
  for (let i = 0; i < 4; i += 1) {
    const da = (i - 1.5) * 0.095;
    const hy = 0.405 + rand() * 0.03;
    const tilt = -0.5 + (rand() - 0.5) * 0.3;
    const head = puffyFlowerGeometry(0.032, 0.009, 5, 0.56, 5, 2);
    head.rotateX(tilt);
    parts.push(paint(onWall(head, a + da, hy, 0.06), colors[i]!));
    const eye = new THREE.SphereGeometry(0.011, 6, 4);
    eye.scale(1, 1, 0.6);
    eye.translate(0, 0, 0.008).rotateX(tilt);
    parts.push(paint(onWall(eye, a + da, hy, 0.06), '#ffd23f'));
    if (i % 2 === 0) {
      const leaf = new THREE.SphereGeometry(0.026, 6, 4);
      leaf.scale(1.1, 0.5, 0.7);
      parts.push(paint(onWall(leaf, a + da + 0.04, 0.39, 0.06), '#5fae4e'));
    }
  }
  return pane;
}

/** The cottage (`look`, `windowMat`: island decor repaints it and keeps the director's glowing window — world/decor.ts). */
export function buildCottage(look: CottagePaint = CLASSIC_PAINT, windowMat = std('#ffe9b0', 0.4, { emissive: '#ffb84a', emissiveIntensity: 0.15 })): Cottage {
  const g = new THREE.Group();
  const kit = kitMaterial();
  const parts: THREE.BufferGeometry[] = [cottageWall(look), cottageFooting()];
  cottageDoor(parts, look);
  const pane = cottageWindow(parts, windowMat);
  // brick chimney with a darker cap, and a little finial on the roof's tip
  const chimney = new THREE.CylinderGeometry(0.07, 0.08, 0.35, 12, 6);
  const brick = [new THREE.Color('#cf8061'), new THREE.Color('#bb6c4f')];
  parts.push(paint(chimney.translate(-0.28, 1.25, -0.05), (p) => brick[Math.floor((p.y - 1.075) / 0.058) % 2 === 0 ? 0 : 1]!));
  parts.push(paint(rbox(0.19, 0.05, 0.19, 0.02).translate(-0.28, 1.42, -0.05), '#94503c'));
  parts.push(paint(new THREE.SphereGeometry(0.032, 10, 6).translate(0, 1.05 + ROOF_H / 2 + 0.012, 0), '#ffd23f'));
  const body = new THREE.Mesh(mergeGeometries(parts)!, kit);
  body.castShadow = true;
  body.receiveShadow = true;
  const roof = new THREE.Mesh(cottageRoof(look), kit);
  roof.position.y = 1.05;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(body, roof, pane);
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  g.rotation.y = -0.55;
  g.scale.setScalar(0.95);
  g.updateMatrixWorld(true);
  const chimneyTop = new THREE.Vector3(-0.28, 1.47, -0.05).applyMatrix4(g.matrixWorld);
  return { group: g, window: windowMat, chimneyTop };
}

/** A soft extrusion: a generous rounded bevel all round, smooth-shaded (ExtrudeGeometry alone shades flat). */
function softExtrude(shape: THREE.Shape, depth: number, bevel: number, thickness = bevel, segments = 4, curves = 6): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: thickness, bevelSize: bevel, bevelSegments: segments, curveSegments: curves });
  g.deleteAttribute('uv');
  return smoothByPosition(g);
}

/** An arch (flat bottom with rounded corners, straight sides, a round top): half-width w, side height h, corner rc. */
function archShape(w: number, h: number, rc: number): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-w + rc, 0);
  s.lineTo(w - rc, 0);
  s.quadraticCurveTo(w, 0, w, rc);
  s.lineTo(w, h);
  s.absarc(0, h, w, 0, Math.PI, false);
  s.lineTo(-w, rc);
  s.quadraticCurveTo(-w, 0, -w + rc, 0);
  return s;
}

/** A rounded rectangle centred on the origin. */
function roundRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = w / 2;
  const y = h / 2;
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** The mailbox flag's pivot on the mailbox (local: +x is the door, +z the flag's side): `buildMailboxFlag` turns about it. */
export const MAILBOX_FLAG_PIVOT = { x: -0.035, y: 0.53, z: 0.047 + 0.02 + 0.006 } as const;

/**
 * A rural mailbox in the vinyl-toy kit: a chunky coral "loaf" (round top, rounded bottom corners, a soft bevel all
 * round) on a rounded post with a flared foot, a domed door with a gold knob on the front (+x, the walk map's door
 * side), and a raised flag with a rounded pennant. One kit draw. Footprint as before: within 0.17 of the post and
 * no taller than 0.64. `flag: false` leaves the flag off (only its pivot button stays) for a moving one
 * (`buildMailboxFlag`, world/mailboxFlag.ts).
 */
export function buildMailbox(x: number, z: number, { flag = true }: { flag?: boolean } = {}) {
  const parts: THREE.BufferGeometry[] = [];
  const dark = '#76492b';
  parts.push(paint(lathe([[0, -0.02], [0.056, -0.02], [0.054, -0.002], [0.045, 0.014], [0.034, 0.028], [0.029, 0.04]], 10), dark));
  parts.push(paint(rbox(0.052, 0.44, 0.052, 0.018).translate(0, 0.235, 0), '#8a5a36'));
  parts.push(paint(rbox(0.18, 0.024, 0.078, 0.01).translate(0, 0.456, 0), dark));
  // the body: an arch extruded along x, bottom resting on the bracket at 0.468
  const w = 0.047;
  const bevel = 0.02;
  const body = softExtrude(archShape(w, 0.05, 0.016), 0.2, bevel, 0.022, 4, 6);
  body.translate(0, 0, -0.1).rotateY(Math.PI / 2).translate(0, 0.468 + bevel, 0);
  parts.push(paint(body, '#ef7f6f'));
  // a domed door on the front face (x = 0.122), and its knob
  const door = softExtrude(archShape(0.03, 0.036, 0.01), 0.004, 0.006, 0.006, 2, 4);
  door.rotateY(Math.PI / 2).translate(0.127, 0.468 + bevel + 0.012, 0);
  parts.push(paint(door, '#d9604f'));
  parts.push(paint(new THREE.SphereGeometry(0.013, 10, 6).translate(0.148, 0.536, 0), KIT_GOLD));
  // the flag, raised: a pivot button, a rounded arm and a rounded pennant on the +z side
  const side = w + bevel;
  const P = MAILBOX_FLAG_PIVOT;
  parts.push(paint(new THREE.SphereGeometry(0.017, 10, 6).scale(1, 1, 0.55).translate(P.x, P.y, side + 0.006), '#c9a53a'));
  if (flag) parts.push(buildMailboxFlag().translate(P.x, P.y, P.z));
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, kitMaterial());
  mesh.castShadow = true;
  mesh.position.set(x, groundHeight(x, z), z);
  mesh.rotation.y = -0.4;
  mesh.name = 'mailbox';
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

/**
 * The mailbox flag alone (a kit-painted geometry, raised): the rounded arm and pennant, with its pivot at the origin
 * so it can turn about z (down = −π/2, flat along the box toward its door). Same shapes and colours as the baked flag.
 */
export function buildMailboxFlag(): THREE.BufferGeometry {
  const parts = [paint(rbox(0.017, 0.11, 0.011, 0.0055).translate(0, 0.048, 0.006), KIT_GOLD)];
  const pennant = softExtrude(roundRect(0.068, 0.04, 0.013), 0.003, 0.004, 0.003, 2, 3);
  pennant.translate(0.031, 0.082, 0.003);
  parts.push(paint(pennant, KIT_GOLD));
  const geo = mergeGeometries(parts)!;
  for (const g of parts) g.dispose();
  return geo;
}

/** A garden bench: three rounded seat slats, a two-slat backrest, rounded legs and a stretcher. */
export function buildBench(x: number, z: number, rotY: number) {
  const parts: THREE.BufferGeometry[] = [];
  const rand = seededRandom(17);
  const wood = () => new THREE.Color('#c48c55').offsetHSL(0, 0, (rand() - 0.5) * 0.06);
  for (let k = 0; k < 3; k += 1) parts.push(paint(rbox(0.66, 0.03, 0.056, 0.012).translate(0, 0.21, -0.062 + k * 0.064), wood()));
  for (let k = 0; k < 2; k += 1) {
    const slat = rbox(0.64, 0.052, 0.026, 0.011);
    slat.rotateX(-0.16).translate(0, 0.3 + k * 0.078, -0.118 - k * 0.013);
    parts.push(paint(slat, wood()));
  }
  const dark = '#8a5a36';
  for (const sx of [-0.27, 0.27]) {
    parts.push(paint(rbox(0.045, 0.2, 0.045, 0.014).translate(sx, 0.1, 0.066), dark));
    parts.push(paint(rbox(0.045, 0.44, 0.045, 0.014).translate(0, 0.22, 0).rotateX(-0.14).translate(sx, 0, -0.098), dark));
  }
  parts.push(paint(rbox(0.56, 0.026, 0.026, 0.01).translate(0, 0.07, -0.016), dark));
  const mesh = new THREE.Mesh(mergeGeometries(parts)!, kitMaterial());
  mesh.castShadow = true;
  mesh.name = 'bench';
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(x, groundHeight(x, z), z);
  g.rotation.y = rotY;
  return g;
}

/** Watering can used by the "water" care action (animated by the scene). */
export function buildWateringCan() {
  const g = new THREE.Group();
  const metal = std('#7fd0c4', 0.35, { metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 24), metal);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.36, 10), metal);
  spout.position.set(0.24, 0.06, 0);
  spout.rotation.z = -1.0;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 12), std('#5fb0a4', 0.4));
  rose.position.set(0.39, 0.16, 0);
  rose.rotation.z = -1.0;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 20, Math.PI), metal);
  handle.position.set(-0.02, 0.15, 0);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 30), std('#ffd23f', 0.4));
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.06;
  g.add(body, spout, rose, handle, band);
  g.visible = false;
  return { group: g, nozzle: new THREE.Vector3(0.42, 0.18, 0) };
}

/** Glass greenhouse (Rainy Greenhouse place) — swaps in for the cottage. */
export function buildGreenhouse(): THREE.Group {
  const g = new THREE.Group();
  const frame = std('#ffffff', 0.5);
  const glass = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const stone = std('#cfc6b6', 0.95, { flatShading: true });
  const W = 1.15;
  const D = 0.85;
  const H = 0.62;
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.14, D + 0.08), stone);
  base.position.y = 0.07;
  base.castShadow = true;
  g.add(base);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glass);
  walls.position.y = 0.14 + H / 2;
  g.add(walls);
  // gabled glass roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-W / 2, 0);
  roofShape.lineTo(0, 0.38);
  roofShape.lineTo(W / 2, 0);
  roofShape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: D, bevelEnabled: false }), glass);
  roof.position.set(0, 0.14 + H, -D / 2);
  g.add(roof);
  // white frame bars
  const bars: THREE.BufferGeometry[] = [];
  const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    bars.push(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) {
    for (const z of [-D / 2, D / 2]) bar(x, 0.14 + H / 2, z, 0.035, H, 0.035);
  }
  for (const z of [-D / 2, D / 2]) bar(0, 0.14 + H, z, W, 0.035, 0.035);
  bar(0, 0.14 + H + 0.38, 0, 0.04, 0.04, D);
  for (const side of [-1, 1]) {
    const rafter = new THREE.BoxGeometry(Math.hypot(W / 2, 0.38), 0.03, 0.03);
    rafter.rotateZ(side * -Math.atan2(0.38, W / 2));
    for (const z of [-D / 2, 0, D / 2]) bars.push(rafter.clone().translate((side * W) / 4, 0.14 + H + 0.19, z));
  }
  g.add(new THREE.Mesh(mergeGeometries(bars)!, frame));
  // potted plants inside
  const pot = std('#d9825b', 0.85);
  const leafy = std('#5fae4e', 0.8);
  for (const [x, z, s] of [
    [-0.3, -0.1, 1],
    [0.05, 0.15, 0.8],
    [0.32, -0.15, 1.15],
  ] as [number, number, number][]) {
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.055 * s, 0.11 * s, 12), pot);
    pp.position.set(x, 0.2 + 0.055 * s, z);
    const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 * s, 1), leafy);
    plant.position.set(x, 0.32 + 0.08 * s, z);
    g.add(pp, plant);
  }
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  g.rotation.y = -0.55;
  return g;
}

export function buildPuddles(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#9cc2e4', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.75 });
  for (const [x, z, rx, rz] of [
    [0.55, 1.25, 0.22, 0.14],
    [-0.5, 2.1, 0.28, 0.16],
    [1.4, 0.4, 0.2, 0.13],
  ] as [number, number, number, number][]) {
    const pd = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat);
    pd.rotation.x = -Math.PI / 2;
    pd.scale.set(rx, rz, 1);
    pd.position.set(x, groundHeight(x, z) + 0.012, z);
    pd.renderOrder = 1;
    g.add(pd);
  }
  return g;
}

// Island decor (world/decor.ts) builds its pieces from the same kit: one vertex-coloured look, rounded and bevelled.
export { kitMaterial, paint, rbox, lathe, tube, softExtrude, roundRect, onWall, wallR, KIT_GOLD, LANTERN_IRON, LANTERN_WOOD, ROOF_R, ROOF_H };
