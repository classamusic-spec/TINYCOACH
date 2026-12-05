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
import { canopy, paintTrunk, trunkGeometry, WORLD_TIME } from './foliage';
import { groundHeight } from './island';
import { blocked, HOUSE, inPond, ISLAND_R, pathDistance, PET_SPOT, TREE_A, TREE_B } from './layout';
import { noise3, seededRandom } from './noise';
import { createKitMaterial, INK, inked, inkOf, inkShell, kitInkMaterial, kitMaterial, kitShadow, mergeKit, surface } from './kit';
import { paintStone, rockGeometry } from './rocks';
import { crystalize, paintGem } from './crystals'; // (b4 r3, world: the crystals' material)
// (b4 r3, light) Honey bloom's far billows and the Starlight grove's season dressing
import { GroveSeasons, honeyBillows, type GroveCluster } from './realmLooks';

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

/**
 * b10 (Mallow's house): the island as it was laid out before b10 — the cottage at (2.05, −1.95) with a 0.95 pad, the
 * blossom tree at (1.05, −2.45) — which the realms' seeded scatters below judge their candidates by, so each keeps the
 * very picks it made then (the same random sequence: the finds, marks and plants were measured round them); a pick the
 * re-laid island stands on now (layout.ts `blocked`: the bigger cottage, the moved blossom tree) is then left out.
 */
function blockedAsBuilt(x: number, z: number, pad: number): boolean {
  if (Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z) < PET_SPOT.r + pad) return true;
  if (pathDistance(x, z) < 0.3 + pad) return true;
  if (inPond(x, z, 0.12 + pad)) return true;
  if (Math.hypot(x - 2.05, z + 1.95) < 0.95 + pad) return true;
  if (Math.hypot(x - TREE_A.x, z - TREE_A.z) < 0.28 + pad) return true;
  if (Math.hypot(x - 1.05, z + 2.45) < 0.25 + pad) return true;
  return Math.hypot(x, z) > ISLAND_R - 0.18;
}

function on<T extends THREE.Object3D>(o: T, x: number, z: number, lift = 0): T {
  o.position.set(x, groundHeight(x, z) + lift, z);
  return o;
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  // (world kit: a kit material's shadow pass skips ink shells)
  if ((mat as THREE.Material).userData?.depthMaterial) kitShadow(m);
  return m;
}

/** Vertex-colour a geometry (kit paint: by position and normal), uv dropped, marked as kit surface. */
function vpaint(geo: THREE.BufferGeometry, fn: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color): THREE.BufferGeometry {
  if (geo.getAttribute('uv')) geo.deleteAttribute('uv');
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const nor = geo.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fn(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return surface(geo);
}

/** A flat colour with a soft lift toward the top of a part (y0 → y1) and contact shade at its foot. */
function lifted(color: THREE.ColorRepresentation, y0: number, y1: number, lift = 0.12, foot = 0.2): (p: THREE.Vector3) => THREE.Color {
  const base = new THREE.Color(color);
  const c = new THREE.Color();
  return (p) => {
    c.copy(base).offsetHSL(0, 0, (THREE.MathUtils.smoothstep(p.y, y0, y1) - 0.5) * lift);
    return c.multiplyScalar(1 - foot * (1 - THREE.MathUtils.smoothstep(p.y, y0, y0 + (y1 - y0) * 0.25)));
  };
}

/** A faceted gem or crystal, one tone per facet (vinyl-toy gems read as cut facets). */
function facetPaint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, seed: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const out = new Float32Array(pos.count * 3);
  const base = new THREE.Color(color);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i += 3) {
    const ny = nor.getY(i);
    const j = (noise3(pos.getX(i) * 7.3, pos.getY(i) * 7.3, pos.getZ(i) * 7.3, seed) - 0.5) * 0.14;
    c.copy(base).offsetHSL(0, 0, j + ny * 0.06);
    for (let k = 0; k < 3; k += 1) out.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return surface(g);
}

/**
 * A forward-facing bloom head's ink: a shell over its back half and the rim band only (that is all of a head that can
 * show an outline from the Home and Watch cameras), so a giant head's line costs half its triangles. Non-casting.
 */
function headShell(geo: THREE.BufferGeometry, depth: number, ink: THREE.ColorRepresentation): THREE.Mesh {
  const flat = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = flat.getAttribute('position');
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i += 3) if ((pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3 < depth * 0.35) keep.push(i);
  const p = new Float32Array(keep.length * 9);
  keep.forEach((s0, k) => {
    for (let v = 0; v < 3; v += 1) p.set([pos.getX(s0 + v), pos.getY(s0 + v), pos.getZ(s0 + v)], (k * 3 + v) * 3);
  });
  flat.dispose();
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const shell = new THREE.Mesh(inkShell(back, ink, { width: INK.prop }), kitInkMaterial());
  back.dispose();
  shell.name = 'bloom-ink';
  shell.userData.kitInk = true;
  shell.castShadow = false;
  return shell;
}

/** Realm bloom heads: one kit draw for every colour (vertex-coloured), a faint warm lift so shade never goes muddy. */
let BLOOM_MAT: THREE.MeshStandardMaterial | null = null;
const bloomMaterial = () => (BLOOM_MAT ??= createKitMaterial({ emissive: '#2a2216', emissiveIntensity: 1, batchKey: 'realm-bloom', key: 'realm-bloom' }));

/** Gems that catch light: kit vertex colour with a soft glow of their own colour (one draw for every gem colour). */
let GEM_MAT: THREE.MeshStandardMaterial | null = null;
const gemMaterial = () =>
  (GEM_MAT ??= createKitMaterial({
    roughness: 0.3,
    key: 'realm-gem',
    batchKey: 'realm-gem',
    extra: (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * 0.24;');
    },
  }));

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

/**
 * A floating islet far off in the sky (world kit): a chiselled rock body with strata in the realm's rock colour and a
 * grassy top in its turf colour, one kit mesh with sticker ink (was a bare cone and a disc); props go on top at
 * y ≈ 0.16. Consumes the same random draws as the old cone, so every later piece keeps its place.
 */
function skyIslet(rand: () => number, rock: THREE.ColorRepresentation, top: THREE.ColorRepresentation): THREE.Group {
  const g = new THREE.Group();
  const old = new THREE.ConeGeometry(1, 2.0, 8, 2);
  const seed = Math.floor(rand() * 1e6);
  for (let i = 1; i < old.getAttribute('position').count; i += 1) rand();
  old.dispose();
  const rc = new THREE.Color(rock);
  const strata = [rc.clone(), rc.clone().offsetHSL(0, 0.04, 0.06), rc.clone().offsetHSL(0, -0.02, -0.07), rc.clone().offsetHSL(0.01, 0.02, 0.03)];
  const body = paintStone(rockGeometry(seed, { detail: 1, cuts: 7, depth: [0.66, 0.86], keel: 0.55, scale: [1.02, 1.25, 1.02], flatTop: 0.3, wobble: 0.12 }), { strata, band: 0.4, moss: 0.25, mossColor: top, shadeBelow: -1.0, seed });
  body.translate(0, -0.42, 0);
  const cap = new THREE.CylinderGeometry(1.04, 1.0, 0.2, 12);
  cap.translate(0, 0.06, 0);
  const tc = new THREE.Color(top);
  const capC = vpaint(cap.toNonIndexed(), (p) => tc.clone().offsetHSL(0, 0, p.y > 0.12 ? 0.04 : -0.1));
  cap.dispose();
  const merged = mergeKit([surface(body), capC]);
  const m = new THREE.Mesh(mergeKit([merged, inkShell(merged, inkOf(rock, 0.9), { width: INK.prop, weld: 1e-3 })]), kitMaterial());
  merged.dispose();
  m.name = 'sky-islet';
  g.add(m);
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
  // (b10, Mallow's house: the tall sky bloom at (2.55, −0.25) and the lilac at (2.95, −0.75) stood where the bigger
  // cottage's eaves and week bed are now; on the right the cottage itself frames the garden)
  [2.85, 0.95, 0.75, 0.28, 'cream', 0.1, -0.7],
  [TREE_A.x, TREE_A.z, 0.5, 0.4, 'pink', -0.1, 0.25],
  // (b10: the blossom tree moved in behind the companion's crown, x 0.6, so no bloom stands in its place; the pink one
  // just behind it keeps the garden's back)
  [-1.35, -2.6, 0.55, 0.34, 'cream', -0.05, 0.3],
  [0.95, -2.95, 0.62, 0.32, 'pink', 0.06, -0.2],
];

function buildBlossomRealm(): Realm {
  const group = new THREE.Group();
  group.name = 'realm-blossom';
  const rand = seededRandom(303);
  // world kit: every head is one vertex-coloured draw (bloomMaterial); stalks, leaves and centres the shared kit
  const PETAL: Record<Petal, string> = { cream: '#fff6dc', pink: '#f38d9a', lilac: '#a47bca', sky: '#82d9f4' };
  const kit = kitMaterial();
  const heads = bloomMaterial();
  const stalkC = '#79bb4c';
  const goldC = '#fbc624';
  const bloomGeo = new Map<string, THREE.BufferGeometry>();
  const bloomShape = (r: number, petal: Petal) => {
    const key = `${r.toFixed(3)}|${petal}`;
    let g = bloomGeo.get(key);
    if (!g) {
      const base = new THREE.Color(PETAL[petal]);
      const deep = base.clone().offsetHSL(0, 0.04, -0.1);
      const c = new THREE.Color();
      // a soft cookie: petal tips light, deeper toward the heart (lighter than the companion's: fewer segments)
      // (world batch 4: 8×4 a giant petal and 4×2 a small one — the inked outline carries the silhouette — so the
      // Honey bloom garden with everything shown stays within the phone's triangle contract)
      g = vpaint(puffyFlowerGeometry(r, r * 0.2, 5, 0.56, r < 0.2 ? 4 : 8, r < 0.2 ? 2 : 4), (p) => c.copy(deep).lerp(base, THREE.MathUtils.smoothstep(Math.hypot(p.x, p.y), r * 0.2, r * 0.75)));
      bloomGeo.set(key, g);
    }
    return g;
  };
  const centreGeo = new Map<number, THREE.BufferGeometry>();
  const centre = (r: number) => {
    let g = centreGeo.get(r);
    if (!g) {
      const c = new THREE.Color();
      // (b4 r2: a lawn bloom's heart is a few pixels across: 8×5, the giant ones keep 12×8)
      const small = r < 0.2;
      g = vpaint(new THREE.SphereGeometry(r * 0.34, small ? 8 : 12, small ? 5 : 8), (p) => c.set('#e9b21f').lerp(new THREE.Color('#ffe066'), THREE.MathUtils.smoothstep(p.z, -r * 0.1, r * 0.3)));
      centreGeo.set(r, g);
    }
    return g;
  };

  const bloom = (x: number, z: number, h: number, r: number, petal: Petal, lean = 0, yaw = 0, leaves = true, ink = false) => {
    const g = on(new THREE.Group(), x, z);
    const top = new THREE.Vector3(lean, h, 0.06);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(lean * 0.15, h * 0.55, 0), top);
    // (b4 r2: a lawn bloom's stalk is a short sprig — 5 segments × 4 sides; the giant ones keep 12 × 7)
    const sprig = r < 0.2;
    const stalk = mesh(vpaint(new THREE.TubeGeometry(curve, sprig ? 5 : 12, Math.max(0.022, r * 0.085), sprig ? 4 : 7), lifted(stalkC, 0, h, 0.14, 0.25)), kit);
    if (ink) inked(stalk, inkOf(stalkC), { width: INK.small });
    g.add(stalk);
    const head = new THREE.Group();
    head.position.copy(top);
    head.rotation.set(-0.32, yaw, (rand() - 0.5) * 0.5);
    // Heads cast no shadow: their batches (with the islets' heads) were ~35k of the phone's shadow triangles.
    const face = mesh(bloomShape(r, petal), heads, false);
    if (ink) face.add(headShell(face.geometry, r * 0.2, inkOf(PETAL[petal], 0.85)));
    head.add(face);
    const eye = mesh(centre(r), heads, false);
    eye.scale.z = 0.55;
    eye.position.z = r * 0.17;
    head.add(eye);
    g.add(head);
    if (leaves) {
      for (const side of [-1, 1]) {
        const len = Math.min(0.9, h * 0.42);
        const col = side > 0 ? goldC : stalkC;
        const lc = new THREE.Color(col);
        const tint = new THREE.Color();
        // a pillow leaf, lighter toward its tip, with a darker midrib
        const leaf = mesh(vpaint(pillowLeaf(len, Math.min(0.2, r * 0.42)), (p) => tint.copy(lc).offsetHSL(0, 0, (p.y / len - 0.5) * 0.12 - (Math.abs(p.x) < 0.008 ? 0.08 : 0))), kit);
        leaf.rotation.set(0.1, yaw, side * (0.75 + rand() * 0.3));
        leaf.position.y = 0.02;
        if (ink) inked(leaf, inkOf(col), { width: INK.small });
        g.add(leaf);
      }
    }
    group.add(g);
  };

  // Giant blooms: the tall ones frame the island from the sides (|x| ≥ 2.2); behind the companion they stay
  // low (heads below y 0.9) so the Blossom's own crown — the same cream / pink / lilac / sky — never sits in
  // front of a look-alike (GIANT_BLOOMS, checked in tests). Sticker-inked like the companion.
  for (const [x, z, h, r, petal, lean, yaw] of GIANT_BLOOMS) bloom(x, z, h, r, petal, lean, yaw, true, true);
  // a scatter of small blooms across the lawn
  const kinds = Object.keys(PETAL) as Petal[];
  let placed = 0;
  for (let i = 0; i < 120 && placed < 18; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.25 + rand() * 1.95;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    if (blockedAsBuilt(x, z, 0.12)) continue;
    placed += 1;
    bloom(x, z, 0.14 + rand() * 0.22, 0.08 + rand() * 0.06, kinds[placed % kinds.length]!, (rand() - 0.5) * 0.06, (rand() - 0.5) * 0.8, false);
    // (b10: where the bigger cottage or the moved blossom tree stands now, this one is left out)
    if (blocked(x, z, 0.12)) group.remove(group.children[group.children.length - 1]!);
  }
  // distant flower islets (far away and small on screen: a lighter head than the lawn's blooms)
  const isletHeads = new Map<Petal, THREE.BufferGeometry>();
  const isletHead = (kind: Petal) => {
    let g = isletHeads.get(kind);
    if (!g) {
      const c = new THREE.Color(PETAL[kind]);
      g = vpaint(puffyFlowerGeometry(0.42, 0.084, 5, 0.56, 4, 2), () => c);
      isletHeads.set(kind, g);
    }
    return g;
  };
  const isletStalk = vpaint(new THREE.CylinderGeometry(0.04, 0.05, 0.9, 6), lifted(stalkC, -0.45, 0.45));
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, '#c99a6a', '#b9df6a');
    for (let k = 0; k < 3; k += 1) {
      const kind = kinds[(i + k) % kinds.length]!;
      const head = mesh(isletHead(kind), heads, false);
      const st = mesh(isletStalk, kit, false);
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
  // (b4 r3, light) far honey billows behind the island (their own draw, kept out of the realm's batches)
  dyn.add(honeyBillows());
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
  // (b4 r3, world) the crystals' material: an inner gradient, a rim on the facets, a faint inner band (`paintGem` below)
  crystalize(crystals.magenta, { rim: '#ffd8ff', base: 0.62, tip: 1.18 });
  crystalize(crystals.sapphire, { rim: '#d2e6ff', base: 0.62, tip: 1.18 });
  crystalize(crystals.aqua, { rim: '#d6fdff', base: 0.62, tip: 1.18 });
  // world kit: slate bases (the same dodecahedra: same footprints), leaves and islets in the kit with sticker ink;
  // the crystals keep their animated glow and gain an indigo ink line
  const kit = kitMaterial();
  const slateC = '#2c3870';
  const slateGeo = (scale: number) => facetPaint(new THREE.DodecahedronGeometry(0.32 * scale, 0), slateC, 404);
  const leafC = new THREE.Color('#52a442');
  const leafGeo = (len: number, width: number) => {
    const t = new THREE.Color();
    return vpaint(pillowLeaf(len, width), (p) => t.copy(leafC).offsetHSL(0, 0, (p.y / len - 0.5) * 0.14 - (Math.abs(p.x) < 0.007 ? 0.1 : 0)));
  };
  const crystalInk = (m: THREE.Mesh, color: string) => inked(m, inkOf(color, 0.7), { width: INK.prop * 0.85 });
  const goldMat = std('#ffd25a', { roughness: 0.35, metalness: 0.3, emissive: '#c69713', emissiveIntensity: 0.55 });
  const palette = Object.values(crystals);

  // (b4 r3, light) every cluster as built, for the season dressing (winter's caps sit on these crystals' tips)
  const clusters: GroveCluster[] = [];
  const cluster = (x: number, z: number, scale: number, main: Mat, sides: Mat[], leaves = true) => {
    const g = on(new THREE.Group(), x, z);
    const rec: GroveCluster = { x, z, s: scale, crystals: [], tips: [] };
    clusters.push(rec);
    const base = mesh(slateGeo(scale), kit);
    base.scale.set(1.2, 0.45, 1.0);
    inked(base, inkOf(slateC, 0.7), { width: INK.small });
    g.add(base);
    const tall = mesh(paintGem(crystalGeometry(1.0 * scale, 0.2 * scale)), main); // (b4 r3, world: paintGem)
    tall.position.y = -0.02;
    crystalInk(tall, `#${main.color.getHexString()}`);
    g.add(tall);
    rec.crystals.push(tall);
    sides.forEach((m, i) => {
      const a = (i / sides.length) * Math.PI * 2 + rand() * 0.6;
      const c = mesh(paintGem(crystalGeometry((0.45 + rand() * 0.25) * scale, (0.1 + rand() * 0.05) * scale)), m); // (b4 r3, world: paintGem)
      c.position.set(Math.cos(a) * 0.17 * scale, -0.02, Math.sin(a) * 0.14 * scale);
      c.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
      crystalInk(c, `#${m.color.getHexString()}`);
      g.add(c);
      rec.crystals.push(c);
    });
    if (leaves) {
      for (const side of [-1, 1]) {
        const leaf = mesh(leafGeo(0.42 * scale, 0.11 * scale), kit);
        inked(leaf, inkOf(leafC), { width: INK.small });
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
    if (blockedAsBuilt(x, z, 0.18)) continue;
    // keep the camera's view of the companion clear
    if (z > 0.6 && Math.abs(x) < 1.6) continue;
    placed += 1;
    const main = palette[placed % 3]!;
    const c = cluster(x, z, 0.38 + rand() * 0.3, main, [palette[(placed + 1) % 3]!, palette[(placed + 2) % 3]!], rand() > 0.4);
    // (b10: where the bigger cottage's pad (the grand cluster's) or the moved blossom tree is now, this one is left out)
    if (blocked(x, z, 0.18)) {
      group.remove(c);
      clusters.pop();
    }
  }
  // distant crystal islets
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, '#3a3f7a', '#4a5aa0');
    for (let k = 0; k < 3; k += 1) {
      const c = mesh(paintGem(crystalGeometry(0.9 - k * 0.2, 0.16)), palette[(i + k) % 3]!, false); // (b4 r3, world: paintGem)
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
  // (b4 r3, light) the season's dressing, adapted to the night (realmLooks.ts): one mesh, one draw, no shadow
  const seasons = new GroveSeasons(group, clusters);
  dyn.add(seasons.mesh);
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
      // (b4 r3, light) the season's dressing follows the season showing now
      seasons.update();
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
  // (b4 r3, world) the orbiting gems wear the crystal look too (their geometry is `paintGem`'s)
  for (const m of list) crystalize(m, { base: 0.72, tip: 1.12, rim: '#fff6ea', rimK: 0.34, edgeK: 0.4, bandK: 0.12 });
  // world kit: the gem trees' birches and crowns, the gems (one glowing gem draw for every colour) and the teal leaves
  const kit = kitMaterial();
  const gemC = new Map<Mat, string>([[gems.amber, '#f6b24a'], [gems.rose, '#e9a6c6'], [gems.peri, '#a2b0ee']]);
  const gemMat = gemMaterial();
  // (b4 r3, world) the gems' material: an inner gradient, a rim on the facets, a faint inner band (`paintGem` below)
  crystalize(gemMat, { base: 0.7, tip: 1.12, rim: '#fff6ea', rimK: 0.34, edgeK: 0.4, bandK: 0.12 });
  const crownMat = createKitMaterial({ emissive: '#04140f', key: 'prism-crown', batchKey: 'prism-crown' });
  const birchMarks = (geo: THREE.BufferGeometry, h: number) => {
    paintTrunk(geo, h, '#f6efe2', '#d8ccb8', 51);
    const pos = geo.getAttribute('position');
    const col = geo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      // birch: a few dark lenticel marks across the bark
      const m = noise3(Math.atan2(pos.getZ(i), pos.getX(i)) * 1.3, pos.getY(i) * 7.5, 2, 77);
      if (m > 0.68) col.setXYZ(i, col.getX(i) * 0.45, col.getY(i) * 0.45, col.getZ(i) * 0.48);
    }
    return surface(geo);
  };
  const tealC = new THREE.Color('#76c4a6');
  const tealLeafGeo = (len: number, width: number) => {
    const t = new THREE.Color();
    return vpaint(pillowLeaf(len, width), (p) => t.copy(tealC).offsetHSL(0, 0, (p.y / len - 0.5) * 0.14 - (Math.abs(p.x) < 0.008 ? 0.08 : 0)));
  };
  const gemMesh = (geo: THREE.BufferGeometry, m: Mat, inkW: number = INK.small) => {
    const c = gemC.get(m) ?? '#a2b0ee';
    const g = mesh(paintGem(facetPaint(geo, c, 505)), gemMat); // (b4 r3, world: paintGem)
    inked(g, inkOf(c, 0.75), { width: inkW });
    return g;
  };
  const diamondMat = std('#fffbe8', { roughness: 0.1, metalness: 0.05, flatShading: true, transparent: true, opacity: 0.74, emissive: '#fff4c8', emissiveIntensity: 0.35, depthWrite: false });

  const gemTree = (x: number, z: number, s: number, seed: number) => {
    const g = on(new THREE.Group(), x, z);
    // a slim rooted birch (the roots reach the old trunk's foot, 0.13, and no further: the walk map measures it)
    const trunk = mesh(birchMarks(trunkGeometry(1.2, 0.1, 0.068, 0, 0.13, 4, seed), 1.2), kit);
    trunk.name = 'trunk';
    inked(trunk, inkOf('#a8957b', 0.8), { width: INK.big / s });
    g.add(trunk);
    const crown = mesh(surface(canopy(seed, 0.85, '#a8ecd4', '#3f8b93', 7)), crownMat);
    crown.name = 'gem-crown';
    crown.position.y = 1.5;
    inked(crown, inkOf('#3f8b93', 0.9), { width: INK.big / s });
    g.add(crown);
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + rand();
      const f = gemMesh(gemGeometry(0.2, 0.06, 0.3, 0.3), list[i % 3]!);
      f.position.set(Math.cos(a) * 0.62, 1.12 + rand() * 0.35, Math.sin(a) * 0.5 + 0.1);
      f.rotation.z = Math.PI;
      g.add(f);
    }
    g.scale.setScalar(s);
    group.add(g);
  };
  const gemCluster = (x: number, z: number, s: number, centre: Mat, sides: Mat[]) => {
    const g = on(new THREE.Group(), x, z);
    const c = gemMesh(gemGeometry(1.0 * s, 0.3 * s, 0.27, 0.2), centre, INK.prop);
    c.position.y = -0.04 * s;
    g.add(c);
    sides.forEach((m, i) => {
      const side = i % 2 === 0 ? -1 : 1;
      const k = gemMesh(gemGeometry(0.7 * s, 0.22 * s, 0.27, 0.2), m, INK.prop);
      k.position.set(side * 0.3 * s, -0.04 * s, (i > 1 ? -0.18 : 0.05) * s);
      k.rotation.z = -side * 0.32;
      g.add(k);
    });
    for (const side of [-1, 1]) {
      const leaf = mesh(tealLeafGeo(0.55 * s, 0.17 * s), kit);
      inked(leaf, inkOf(tealC), { width: INK.small });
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
    if (blockedAsBuilt(x, z, 0.15) || (z > 0.6 && Math.abs(x) < 1.6)) continue;
    placed += 1;
    const c = gemCluster(x, z, 0.22 + rand() * 0.12, list[placed % 3]!, [list[(placed + 1) % 3]!]);
    // (b10: where the bigger cottage's pad (the gem shrine's) or the moved blossom tree is now, this one is left out)
    if (blocked(x, z, 0.15)) group.remove(c);
  }
  // pastel distant islets with gems
  DISTANT.forEach(([x, y, z, s], i) => {
    const isl = skyIslet(rand, '#e3c9d8', '#bfe8d0');
    for (let k = 0; k < 3; k += 1) {
      const c = mesh(paintGem(facetPaint(gemGeometry(0.75 - Math.abs(k - 1) * 0.2, 0.2), gemC.get(list[(i + k) % 3]!)!, 505)), gemMat, false); // (b4 r3, world: paintGem)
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
  // (b4 r3, light) a little higher over the shrine: it never sits behind any form's crown from the Home camera, phone
  // or desktop, at rest or on a stroll (measured; the closest was 4% of the screen, desktop, form 3, before the lift)
  const dBase = new THREE.Vector3(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z) + 2.6, HOUSE.z - 0.1);
  diamond.position.copy(dBase);
  dyn.add(diamond);
  const orbiters: { m: THREE.Mesh; a: number; r: number; h: number; sp: number }[] = [];
  for (let i = 0; i < 6; i += 1) {
    const m = mesh(paintGem(gemGeometry(0.26, 0.08, 0.3, 0.3)), list[i % 3]!, false); // (b4 r3, world: paintGem)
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
