/**
 * Evolution realms — a place for each later form, built from that form's own look (owner refs):
 *  - env-blossom   "Honey bloom garden": golden light, giant cookie blooms (cream daisy, pink, lilac,
 *                   sky) on tall stalks, golden leaf fronds, drifting petals.
 *  - env-starbloom "Starlight grove": a starry dusk that lasts all day, an aurora, glowing crystal
 *                   spires (magenta / sapphire / aqua) with green leaves, floating gold stars.
 *  - env-prism     "Prism isle": pastel sky, a rainbow arch, teal glitter trees with gem fruit,
 *                   faceted gems (amber / rose / periwinkle), a floating pale diamond, rainbow sparkles.
 * A realm replaces the meadow's trees, the distant islets and (Starbloom, Prism) the cottage with its
 * own pieces. Static pieces are merged by material by the director; anything that moves sits under a
 * `userData.dynamic` group and is animated in `update`.
 */
import * as THREE from 'three';
import { crystalGeometry, gemGeometry, puffyFlowerGeometry } from '@/game/pet/geometry';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import { canopy, trunkGeometry, WORLD_TIME } from './foliage';
import { groundHeight } from './island';
import { blocked, HOUSE, TREE_A, TREE_B } from './layout';
import { seededRandom } from './noise';

export type RealmId = 'env-blossom' | 'env-starbloom' | 'env-prism';
export const REALM_IDS: readonly RealmId[] = ['env-blossom', 'env-starbloom', 'env-prism'];

export interface Realm {
  id: RealmId;
  group: THREE.Group;
  hideCottage: boolean;
  /** Materials whose glow animates at runtime (merged only with their own instance). */
  glowMats: THREE.Material[];
  update: (t: number, night: number) => void;
}

type Mat = THREE.MeshStandardMaterial;

const std = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}): Mat =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });

/** Starlight grove crystals: HSV value scale (in sRGB, as an artist reads it) and glow scale. */
export const CRYSTAL_VALUE = 0.85;
export const CRYSTAL_GLOW = 0.6;

/** A hex colour with its sRGB value scaled by `k` (hue and saturation kept). */
export function scaleValue(hex: string, k: number): THREE.Color {
  const s = new THREE.Color(hex).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  return new THREE.Color().setRGB(s.r * k, s.g * k, s.b * k, THREE.SRGBColorSpace);
}

function on<T extends THREE.Object3D>(o: T, x: number, z: number, lift = 0): T {
  o.position.set(x, groundHeight(x, z) + lift, z);
  return o;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}

/** A soft "pillow" leaf: an ellipsoid with a pointed tip, base at the origin, growing up +Y. */
function pillowLeaf(len: number, width: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 18, 12);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    const y = p.getY(i);
    const t = (y + 1) / 2; // 0 base → 1 tip
    const k = Math.pow(Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.92)), 0.9) * (1 - 0.25 * t);
    p.setXYZ(i, p.getX(i) * width * k, t * len, p.getZ(i) * width * 0.22 * k);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** Five-point star, extruded and bevelled, centred on the origin, facing +Z. */
function starGeometry(r: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.46;
    if (i === 0) s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: r * 0.22, bevelEnabled: true, bevelThickness: r * 0.12, bevelSize: r * 0.1, bevelSegments: 3 });
  g.center();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}

/** A floating islet far off in the sky (rock cone + flat top); props go on top at y ≈ 0.16. */
function skyIslet(rand: () => number, rock: Mat, top: Mat): THREE.Group {
  const g = new THREE.Group();
  const cone = new THREE.ConeGeometry(1, 2.0, 8, 2);
  cone.rotateX(Math.PI);
  cone.translate(0, -1.0, 0);
  const cp = cone.getAttribute('position');
  for (let i = 0; i < cp.count; i += 1) {
    const k = 0.85 + rand() * 0.3;
    cp.setX(i, cp.getX(i) * k);
    cp.setZ(i, cp.getZ(i) * k);
  }
  cone.computeVertexNormals();
  g.add(mesh(cone, rock, false));
  const cap = new THREE.CylinderGeometry(1.04, 1.0, 0.2, 16);
  cap.translate(0, 0.06, 0);
  g.add(mesh(cap, top, false));
  return g;
}

const DISTANT: [number, number, number, number][] = [
  [-13, 1.8, -16, 1.4],
  [15, 0.2, -18, 1.6],
  [-21, -1.5, -6, 1.1],
  [21, 3.2, -5, 1.0],
  [3, 6, -28, 1.9],
];

// ------------------------------------------------------------------ motes (one Points per realm)

interface MoteOptions {
  seed: number;
  count: number;
  colors: string[];
  /** 0 soft dot · 1 petal · 2 four-point sparkle */
  kind: 0 | 1 | 2;
  /** +1 rises, -1 falls */
  dir: 1 | -1;
  size: number;
  speed: number;
  rainbow?: boolean;
}

function buildMotes(o: MoteOptions): THREE.Points {
  const rand = seededRandom(o.seed);
  const pos = new Float32Array(o.count * 3);
  const seed = new Float32Array(o.count);
  const col = new Float32Array(o.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < o.count; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 0.9 + Math.sqrt(rand()) * 3.4;
    pos.set([Math.cos(a) * r, 0, Math.sin(a) * r - 0.4], i * 3);
    seed[i] = rand();
    c.set(o.colors[i % o.colors.length]!);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: o.kind === 1 ? THREE.NormalBlending : THREE.AdditiveBlending,
    uniforms: {
      uTime: WORLD_TIME,
      uPointScale: POINT_SCALE,
      uPointMax: POINT_MAX,
      uSize: { value: o.size },
      uSpeed: { value: o.speed },
      uDir: { value: o.dir },
      uKind: { value: o.kind },
      uRainbow: { value: o.rainbow ? 1 : 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed; attribute vec3 aColor;
      uniform float uTime, uPointScale, uPointMax, uSize, uSpeed, uDir, uRainbow;
      varying vec3 vColor; varying float vA; varying float vRot;
      void main(){
        vec3 p = position;
        float t = uTime * uSpeed * (0.6 + aSeed * 0.8);
        float h = mod(t + aSeed * 3.2, 3.2);
        p.y = uDir > 0.0 ? 0.05 + h : 3.25 - h;
        p.x += sin(t * 1.7 + aSeed * 40.0) * 0.4;
        p.z += cos(t * 1.3 + aSeed * 25.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float edge = smoothstep(0.0, 0.5, h) * smoothstep(3.2, 2.5, h);
        float tw = 0.55 + 0.45 * sin(uTime * (1.6 + aSeed * 2.5) + aSeed * 60.0);
        vA = edge * mix(1.0, tw, step(0.5, uRainbow + float(uDir > 0.0))) * smoothstep(1.4, 3.0, -mv.z) * smoothstep(0.6, 1.6, -mv.z);
        vec3 rb = 0.62 + 0.38 * cos(6.2831 * (aSeed + uTime * 0.05 + vec3(0.0, 0.33, 0.67)));
        vColor = mix(aColor, rb, uRainbow);
        vRot = aSeed * 6.2831 + uTime * (0.4 + aSeed) * (uDir < 0.0 ? 1.0 : 0.15);
        // never larger than POINT_MAX (a tenth of the screen) however close one drifts
        gl_PointSize = min(uSize * (0.7 + aSeed * 0.6) * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uKind;
      varying vec3 vColor; varying float vA; varying float vRot;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float a;
        if (uKind < 0.5) {
          a = smoothstep(0.5, 0.0, length(q));
        } else if (uKind < 1.5) {
          float cs = cos(vRot), sn = sin(vRot);
          vec2 r = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
          float petal = length(vec2(r.x * 2.4, r.y * 1.25 + 0.05 * sign(r.y)));
          a = smoothstep(0.5, 0.42, petal);
        } else {
          float cross = max(smoothstep(0.08, 0.0, abs(q.x)) * smoothstep(0.5, 0.0, abs(q.y)),
                            smoothstep(0.08, 0.0, abs(q.y)) * smoothstep(0.5, 0.0, abs(q.x)));
          a = max(cross, smoothstep(0.18, 0.0, length(q)));
        }
        a *= vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor * (uKind > 1.5 ? 1.5 : 1.0), a * (uKind > 0.5 && uKind < 1.5 ? 0.9 : 1.0));
        #include <colorspace_fragment>
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

// ------------------------------------------------------------------ Blossom: honey bloom garden

type Petal = 'cream' | 'pink' | 'lilac' | 'sky';
/** [x, z, stalk height, head radius, petal, lean, yaw] */
type BloomSpot = readonly [number, number, number, number, Petal, number, number];

/** Tall heads stand at |x| ≥ this; anything nearer the middle keeps its head at or below LOW_HEAD_Y. */
export const SIDE_X = 2.2;
export const LOW_HEAD_Y = 0.9;
/**
 * …and stays out of the strip straight behind the companion: the desktop camera sits lower, so even a low
 * head far back there lands behind the crown on screen (checked by projecting every head at stage 3).
 */
export const CROWN_CLEAR_X = 0.9;

/**
 * The Honey bloom garden's giant blooms. Tall ones frame the island from the sides; the ones behind the
 * companion stay low, so on a phone none of them sits behind the Blossom's own crown blooms.
 */
export const GIANT_BLOOMS: readonly BloomSpot[] = [
  [-2.4, -1.45, 1.9, 0.56, 'cream', -0.12, 0.35],
  [-2.25, -2.2, 1.5, 0.46, 'lilac', -0.08, 0.2],
  [-2.75, -0.4, 1.3, 0.42, 'pink', -0.2, 0.5],
  [-2.8, 0.25, 0.95, 0.32, 'sky', -0.12, 0.7],
  [2.55, -0.25, 1.7, 0.5, 'sky', 0.14, -0.45],
  [2.95, -0.75, 1.1, 0.36, 'lilac', 0.15, -0.6],
  [2.85, 0.95, 0.75, 0.28, 'cream', 0.1, -0.7],
  [TREE_A.x, TREE_A.z, 0.5, 0.4, 'pink', -0.1, 0.25],
  [TREE_B.x, TREE_B.z, 0.66, 0.42, 'lilac', 0.08, -0.1],
  [-1.35, -2.6, 0.55, 0.34, 'cream', -0.05, 0.3],
  [0.95, -2.95, 0.62, 0.32, 'pink', 0.06, -0.2],
];

function buildBlossomRealm(): Realm {
  const group = new THREE.Group();
  group.name = 'realm-blossom';
  const rand = seededRandom(303);
  const petals: Record<string, Mat> = {
    cream: std('#fff6dc', { roughness: 0.55, emissive: '#3a3220' }),
    pink: std('#f38d9a', { roughness: 0.55, emissive: '#3a1418' }),
    lilac: std('#a47bca', { roughness: 0.55, emissive: '#22143a' }),
    sky: std('#82d9f4', { roughness: 0.55, emissive: '#10303a' }),
  };
  const centre = std('#ffd63c', { roughness: 0.5, emissive: '#4a3600' });
  const stalk = std('#79bb4c', { roughness: 0.8 });
  const gold = std('#fbc624', { roughness: 0.55, emissive: '#2a1c00' });
  const bloomGeo = new Map<string, THREE.BufferGeometry>();
  const bloomShape = (r: number) => {
    const key = r.toFixed(3);
    let g = bloomGeo.get(key);
    if (!g) {
      g = puffyFlowerGeometry(r, r * 0.2, 5, 0.56, r < 0.2 ? 6 : 10, r < 0.2 ? 3 : 5); // lighter than the companion's
      bloomGeo.set(key, g);
    }
    return g;
  };

  const bloom = (x: number, z: number, h: number, r: number, petal: keyof typeof petals, lean = 0, yaw = 0, leaves = true) => {
    const g = on(new THREE.Group(), x, z);
    const top = new THREE.Vector3(lean, h, 0.06);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.15, h * 0.55, 0), top);
    g.add(mesh(new THREE.TubeGeometry(curve, 12, Math.max(0.022, r * 0.085), 7), stalk));
    const head = new THREE.Group();
    head.position.copy(top);
    head.rotation.set(-0.32, yaw, (rand() - 0.5) * 0.5);
    // Heads cast no shadow: their batches (with the islets' heads) were ~35k of the phone's shadow triangles.
    head.add(mesh(bloomShape(r), petals[petal]!, false));
    const eye = mesh(new THREE.SphereGeometry(r * 0.34, 12, 8), centre, false);
    eye.scale.z = 0.55;
    eye.position.z = r * 0.17;
    head.add(eye);
    g.add(head);
    if (leaves) {
      for (const side of [-1, 1]) {
        const leaf = mesh(pillowLeaf(Math.min(0.9, h * 0.42), Math.min(0.2, r * 0.42)), side > 0 ? gold : stalk);
        leaf.rotation.set(0.1, yaw, side * (0.75 + rand() * 0.3));
        leaf.position.y = 0.02;
        g.add(leaf);
      }
    }
    group.add(g);
  };

  // Giant blooms: the tall ones frame the island from the sides (|x| ≥ 2.2); behind the companion they stay
  // low (heads below y 0.9) so the Blossom's own crown — the same cream / pink / lilac / sky — never sits in
  // front of a look-alike (GIANT_BLOOMS, checked in tests).
  for (const [x, z, h, r, petal, lean, yaw] of GIANT_BLOOMS) bloom(x, z, h, r, petal, lean, yaw);
  // a scatter of small blooms across the lawn
  const kinds = Object.keys(petals) as (keyof typeof petals)[];
  let placed = 0;
  for (let i = 0; i < 120 && placed < 18; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.25 + rand() * 1.95;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blocked(x, z, 0.12)) continue;
    placed += 1;
    bloom(x, z, 0.14 + rand() * 0.22, 0.08 + rand() * 0.06, kinds[placed % kinds.length]!, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.8, false);
  }
  // distant flower islets (far away and small on screen: a lighter head than the lawn's blooms)
  const isletHead = puffyFlowerGeometry(0.42, 0.084, 5, 0.56, 6, 3);
  const rock = std('#c99a6a', { roughness: 1, flatShading: true });
  const turf = std('#b9df6a', { roughness: 0.95 });
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, rock, turf);
    for (let k = 0; k < 3; k += 1) {
      const kind = kinds[(i + k) % kinds.length]!;
      const head = mesh(isletHead, petals[kind]!, false);
      const st = mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), stalk, false);
      const px = (k - 1) * 0.55;
      st.position.set(px, 0.6, (k % 2) * 0.2);
      head.position.set(px, 1.08 + (k % 2) * 0.12, 0.05 + (k % 2) * 0.2);
      isl.add(st, head);
    }
    isl.position.set(x, y, z);
    isl.scale.setScalar(s);
    group.add(isl);
  });

  const motes = buildMotes({ seed: 31, count: 70, colors: ['#ffc2cf', '#fff3d8', '#ffd96a', '#d9c2f2'], kind: 1, dir: -1, size: 0.11, speed: 0.22 });
  const dyn = new THREE.Group();
  dyn.userData.dynamic = true;
  dyn.add(motes);
  group.add(dyn);
  return { id: 'env-blossom', group, hideCottage: false, glowMats: [], update: () => undefined };
}

// ------------------------------------------------------------------ Starbloom: starlight grove

function buildStarbloomRealm(): Realm {
  const group = new THREE.Group();
  group.name = 'realm-starbloom';
  const rand = seededRandom(404);
  // The grove's crystals share the Starbloom's own palette, so they sit back: base value −15% and 60% of
  // the old glow, letting the companion's crown read in front of them.
  const glow = (color: string, emissive: string) =>
    std(scaleValue(color, CRYSTAL_VALUE), {
      roughness: 0.22,
      metalness: 0.05,
      flatShading: true,
      emissive,
      emissiveIntensity: 0.8 * CRYSTAL_GLOW,
    });
  const crystals = {
    magenta: glow('#d152d3', '#8a1f9a'),
    sapphire: glow('#3986de', '#1a43b0'),
    aqua: glow('#37d4e0', '#0f8aa6'),
  };
  const slate = std('#2c3870', { roughness: 0.9, flatShading: true });
  const leafMat = std('#52a442', { roughness: 0.7, emissive: '#06180a' });
  const goldMat = std('#ffd25a', { roughness: 0.35, metalness: 0.3, emissive: '#c69713', emissiveIntensity: 0.55 });
  const palette = Object.values(crystals);

  const cluster = (x: number, z: number, scale: number, main: Mat, sides: Mat[], leaves = true) => {
    const g = on(new THREE.Group(), x, z);
    const base = mesh(new THREE.DodecahedronGeometry(0.32 * scale, 0), slate);
    base.scale.set(1.2, 0.45, 1.0);
    g.add(base);
    const tall = mesh(crystalGeometry(1.0 * scale, 0.2 * scale), main);
    tall.position.y = -0.02;
    g.add(tall);
    sides.forEach((m, i) => {
      const a = (i / sides.length) * Math.PI * 2 + rand() * 0.6;
      const c = mesh(crystalGeometry((0.45 + rand() * 0.25) * scale, (0.1 + rand() * 0.05) * scale), m);
      c.position.set(Math.cos(a) * 0.17 * scale, -0.02, Math.sin(a) * 0.14 * scale);
      c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      g.add(c);
    });
    if (leaves) {
      for (const side of [-1, 1]) {
        const leaf = mesh(pillowLeaf(0.42 * scale, 0.11 * scale), leafMat);
        leaf.rotation.set(0.25, 0, side * 1.05);
        leaf.position.set(side * 0.12 * scale, 0.02, 0.12 * scale);
        g.add(leaf);
      }
    }
    group.add(g);
    return g;
  };

  // crystal spires where the meadow trees stand (smaller than they were, and the right-hand one moved out
  // toward the grand cluster, so neither towers behind the companion's crown), a grand cluster where the
  // cottage was
  cluster(TREE_A.x, TREE_A.z, 1.3, crystals.sapphire, [crystals.magenta, crystals.aqua, crystals.sapphire, crystals.magenta]);
  cluster(1.75, -2.62, 1.0, crystals.magenta, [crystals.aqua, crystals.sapphire, crystals.aqua]);
  cluster(HOUSE.x, HOUSE.z, 2.05, crystals.aqua, [crystals.sapphire, crystals.magenta, crystals.sapphire, crystals.magenta, crystals.aqua]);
  let placed = 0;
  for (let i = 0; i < 140 && placed < 10; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.4 + rand() * 1.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blocked(x, z, 0.18)) continue;
    // keep the camera's view of the companion clear
    if (z > 0.6 && Math.abs(x) < 1.6) continue;
    placed += 1;
    const main = palette[placed % 3]!;
    cluster(x, z, 0.38 + rand() * 0.3, main, [palette[(placed + 1) % 3]!, palette[(placed + 2) % 3]!], rand() > 0.4);
  }
  // distant crystal islets
  const rock = std('#3a3f7a', { roughness: 1, flatShading: true });
  const top = std('#4a5aa0', { roughness: 0.95 });
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, rock, top);
    for (let k = 0; k < 3; k += 1) {
      const c = mesh(crystalGeometry(0.9 - k * 0.2, 0.16), palette[(i + k) % 3]!, false);
      c.position.set((k - 1) * 0.4, 0.1, (k % 2) * 0.2);
      c.rotation.z = (k - 1) * -0.35;
      isl.add(c);
    }
    isl.position.set(x, y, z);
    isl.scale.setScalar(s);
    group.add(isl);
  });

  // floating gold stars (moving) + rising star motes
  const dyn = new THREE.Group();
  dyn.userData.dynamic = true;
  const starGeo = starGeometry(0.16);
  const stars: { m: THREE.Mesh; base: THREE.Vector3; phase: number }[] = [];
  const spots: [number, number, number][] = [
    [HOUSE.x, groundHeight(HOUSE.x, HOUSE.z) + 2.4, HOUSE.z],
    [TREE_A.x, groundHeight(TREE_A.x, TREE_A.z) + 1.75, TREE_A.z],
    [1.85, groundHeight(1.75, -2.62) + 1.4, -2.62],
  ];
  spots.forEach(([x, y, z], i) => {
    const m = mesh(starGeo, goldMat, false);
    m.position.set(x, y, z);
    m.scale.setScalar(i === 0 ? 1.5 : 1);
    dyn.add(m);
    stars.push({ m, base: m.position.clone(), phase: i * 2.1 });
  });
  dyn.add(buildMotes({ seed: 41, count: 80, colors: ['#cfefff', '#e8d2ff', '#ffe9a8', '#9ff0ff'], kind: 2, dir: 1, size: 0.13, speed: 0.12 }));
  group.add(dyn);

  const mats = [...palette];
  return {
    id: 'env-starbloom',
    group,
    hideCottage: true,
    glowMats: mats,
    update: (t, night) => {
      mats.forEach((m, i) => {
        m.emissiveIntensity = (0.55 + night * 0.7 + 0.18 * Math.sin(t * 1.3 + i * 2.1)) * CRYSTAL_GLOW;
      });
      for (const s of stars) {
        s.m.position.y = s.base.y + Math.sin(t * 0.9 + s.phase) * 0.08;
        s.m.rotation.y = Math.sin(t * 0.6 + s.phase) * 0.6;
      }
    },
  };
}

// ------------------------------------------------------------------ Prism: prism isle

function rainbowArch(radius: number, width: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius - width, radius + width, 96, 1, 0, Math.PI);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uR: { value: radius }, uW: { value: width }, uTime: WORLD_TIME, uNight: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uR, uW, uTime, uNight;
      varying vec2 vP;
      void main(){
        float t = (length(vP) - uR) / uW;          // -1 inner .. 1 outer
        vec3 rb = 0.5 + 0.5 * cos(6.2831 * (-t * 0.42 + 0.02 + vec3(0.0, 0.33, 0.67)));
        vec3 col = mix(rb, vec3(1.0), 0.32);        // pastel, like the Prism's belly arch
        float a = smoothstep(1.0, 0.7, abs(t)) * smoothstep(0.0, 1.4, vP.y) * 0.62;
        a *= (0.9 + 0.1 * sin(uTime * 0.8 + vP.x * 0.6)) * (1.0 - uNight * 0.55);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -1;
  return m;
}

function buildPrismRealm(): Realm {
  const group = new THREE.Group();
  group.name = 'realm-prism';
  const rand = seededRandom(505);
  const gem = (color: string, emissive: string) =>
    std(color, { roughness: 0.16, metalness: 0.08, flatShading: true, emissive, emissiveIntensity: 0.28 });
  const gems = {
    amber: gem('#f6b24a', '#f2a63c'),
    rose: gem('#e9a6c6', '#c290d2'),
    peri: gem('#a2b0ee', '#8f9fe0'),
  };
  const list = Object.values(gems);
  const birch = std('#f1e6d4', { roughness: 0.9 });
  const leafCanopy = std('#ffffff', { vertexColors: true, roughness: 0.75, emissive: '#04140f' });
  const diamondMat = std('#fffbe8', { roughness: 0.1, metalness: 0.05, flatShading: true, transparent: true, opacity: 0.74, emissive: '#fff4c8', emissiveIntensity: 0.35, depthWrite: false });
  const tealLeaf = std('#76c4a6', { roughness: 0.6, emissive: '#03100c' });

  const gemTree = (x: number, z: number, s: number, seed: number) => {
    const g = on(new THREE.Group(), x, z);
    // a slim rooted birch (the roots reach the old trunk's foot, 0.13, and no further: the walk map measures it)
    g.add(mesh(trunkGeometry(1.2, 0.1, 0.068, 0, 0.13, 4, seed), birch));
    const crown = mesh(canopy(seed, 0.85, '#a8ecd4', '#3f8b93', 7), leafCanopy);
    crown.position.y = 1.5;
    g.add(crown);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + rand();
      const f = mesh(gemGeometry(0.2, 0.06, 0.3, 0.3), list[i % 3]!);
      f.position.set(Math.cos(a) * 0.62, 1.12 + rand() * 0.35, Math.sin(a) * 0.5 + 0.1);
      f.rotation.z = Math.PI;
      g.add(f);
    }
    g.scale.setScalar(s);
    group.add(g);
  };
  const gemCluster = (x: number, z: number, s: number, centre: Mat, sides: Mat[]) => {
    const g = on(new THREE.Group(), x, z);
    const c = mesh(gemGeometry(1.0 * s, 0.3 * s, 0.27, 0.2), centre);
    c.position.y = -0.04 * s;
    g.add(c);
    sides.forEach((m, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const k = mesh(gemGeometry(0.7 * s, 0.22 * s, 0.27, 0.2), m);
      k.position.set(side * 0.3 * s, -0.04 * s, (i > 1 ? -0.18 : 0.05) * s);
      k.rotation.z = -side * 0.32;
      g.add(k);
    });
    for (const side of [-1, 1]) {
      const leaf = mesh(pillowLeaf(0.55 * s, 0.17 * s), tealLeaf);
      leaf.rotation.set(-0.15, 0, side * 1.0);
      leaf.position.set(side * 0.2 * s, 0.05, -0.12 * s);
      g.add(leaf);
    }
    group.add(g);
    return g;
  };

  gemTree(TREE_A.x, TREE_A.z, 1.15, 51);
  gemTree(TREE_B.x, TREE_B.z, 0.95, 52);
  gemCluster(HOUSE.x, HOUSE.z, 1.5, gems.rose, [gems.amber, gems.peri]);
  gemCluster(-2.75, 0.3, 0.5, gems.amber, [gems.rose, gems.peri]);
  gemCluster(2.9, 0.7, 0.45, gems.peri, [gems.amber, gems.rose]);
  let placed = 0;
  for (let i = 0; i < 140 && placed < 8; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.3 + rand() * 1.9;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blocked(x, z, 0.15) || (z > 0.6 && Math.abs(x) < 1.6)) continue;
    placed += 1;
    gemCluster(x, z, 0.22 + rand() * 0.12, list[placed % 3]!, [list[(placed + 1) % 3]!]);
  }
  // pastel distant islets with gems
  const rock = std('#e3c9d8', { roughness: 1, flatShading: true });
  const turf = std('#bfe8d0', { roughness: 0.95 });
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, rock, turf);
    for (let k = 0; k < 3; k += 1) {
      const c = mesh(gemGeometry(0.75 - Math.abs(k - 1) * 0.2, 0.2), list[(i + k) % 3]!, false);
      c.position.set((k - 1) * 0.42, 0.1, (k % 2) * 0.2);
      c.rotation.z = (k - 1) * -0.3;
      isl.add(c);
    }
    isl.position.set(x, y, z);
    isl.scale.setScalar(s);
    group.add(isl);
  });

  // moving pieces: the rainbow, a pale diamond over the gem shrine, orbiting gems, sparkles
  const dyn = new THREE.Group();
  dyn.userData.dynamic = true;
  const arch = rainbowArch(3.3, 0.34);
  arch.position.set(0, -0.35, -3.15);
  dyn.add(arch);
  const diamondGeo = new THREE.OctahedronGeometry(1, 0);
  diamondGeo.scale(0.3, 0.42, 0.3);
  const diamond = mesh(diamondGeo, diamondMat, false);
  const dBase = new THREE.Vector3(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z) + 2.25, HOUSE.z);
  diamond.position.copy(dBase);
  dyn.add(diamond);
  const orbiters: { m: THREE.Mesh; a: number; r: number; h: number; sp: number }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const m = mesh(gemGeometry(0.26, 0.08, 0.3, 0.3), list[i % 3]!, false);
    dyn.add(m);
    orbiters.push({ m, a: -Math.PI * (0.12 + (i / 6) * 0.76), r: 2.6 + (i % 2) * 0.5, h: 1.7 + (i % 3) * 0.35, sp: 0.4 + (i % 3) * 0.12 });
  }
  dyn.add(buildMotes({ seed: 51, count: 80, colors: ['#ffffff'], kind: 2, dir: 1, size: 0.12, speed: 0.1, rainbow: true }));
  group.add(dyn);

  return {
    id: 'env-prism',
    group,
    hideCottage: true,
    glowMats: [],
    update: (t, night) => {
      (arch.material as THREE.ShaderMaterial).uniforms.uNight!.value = night;
      diamond.position.y = dBase.y + Math.sin(t * 0.8) * 0.1;
      diamond.rotation.y = t * 0.45;
      for (const o of orbiters) {
        // drift back and forth across the far side of the island, never across the companion
        const a = o.a + Math.sin(t * 0.12 * o.sp + o.r) * 0.35;
        o.m.position.set(Math.cos(a) * o.r, o.h + Math.sin(t * o.sp + o.r) * 0.15, Math.sin(a) * o.r * 0.8 - 0.4);
        o.m.rotation.set(0.3, t * o.sp * 1.5, 0.2);
      }
    },
  };
}

export function buildRealms(): Realm[] {
  return [buildBlossomRealm(), buildStarbloomRealm(), buildPrismRealm()];
}
