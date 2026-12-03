/**
 * (b4 r3, light) Realm looks that change with the sky and the seasons:
 * - Honey bloom's far billows: big honey-lit cloud tops rising out of the cloud sea behind the island, where a phone's
 *   Home camera looks (its sky was one flat haze there), in the dome's own haze;
 * - the Starlight grove's season dressing, adapted to its night palette (the realms kept their own look, so its four
 *   seasons looked alike): luminous blossoms in spring, glowing bells in summer, amber-glowing leaves in autumn, snow on
 *   the crystals' tips in winter.
 * realms.ts builds the realms and hooks these in (small commented blocks); the colours live in palette.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { groundHeight } from './island';
import { blocked, inPond, ISLAND_R, pathDistance, PET_SPOT } from './layout';
import { seededRandom } from './noise';
import { CLOUD_UNIFORMS, NIGHT, REALM_FX, SKY_COLORS, SKY_SHAPE } from './palette';

// ------------------------------------------------------------------ Honey bloom's far billows

/**
 * Where Honey bloom's far billows stand, [x, z, top y, width]: big cloud tops rising out of the cloud sea far behind
 * the island, in two tiers (the far one higher on screen, the nearer one lower, filling down to the cloud sea). A
 * phone's Home camera looks down between about −14° and −23° there and saw one flat haze (21–24% of the frame by
 * day); the billows fill the lower half of that band, and stay behind the island's back rim from the desktop camera
 * (lower and nearer), whose view of the horizon keeps the dome's painted rows.
 */
export const HONEY_BILLOWS: readonly (readonly [number, number, number, number])[] = [
  // far tier
  [-6.8, -23.0, -4.6, 2.7],
  [-3.5, -25.0, -3.9, 3.1],
  [-0.3, -23.6, -4.3, 2.8],
  [3.0, -25.4, -3.8, 3.2],
  [6.3, -23.2, -4.5, 2.7],
  // near tier
  [-5.0, -17.8, -3.9, 2.4],
  [-1.6, -18.6, -3.6, 2.6],
  [1.9, -17.6, -3.8, 2.5],
  [5.2, -18.4, -3.7, 2.4],
];

/**
 * The billows' light: lit tops in the palette's cloud colour, shaded bodies, a little more light on the sun's side,
 * and the dome's own haze (palette.ts SKY_COLORS, at the elevation each fragment is seen at) over their far parts,
 * their soft edges and their feet, so they sit in the sky's air instead of pasted on it. Unlit by the scene's lights,
 * like the atmosphere's clouds; no fog (the haze is their aerial perspective).
 */
function billowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: {
      uCloud: CLOUD_UNIFORMS.uCloud,
      uCloudShade: CLOUD_UNIFORMS.uCloudShade,
      uHorizon: SKY_COLORS.uHorizon,
      uBelow: SKY_COLORS.uBelow,
      uSunDir: SKY_COLORS.uSunDir,
      uBelowReach: SKY_SHAPE.uBelowReach,
      uBelowCurve: SKY_SHAPE.uBelowCurve,
      // at night they recede into the night's haze (soft plum shapes, not lit lavender)
      uNight: NIGHT,
    },
    vertexShader: /* glsl */ `
      attribute float aHaze;
      varying vec3 vN; varying vec3 vW; varying float vHaze;
      void main(){
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vHaze = aHaze;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCloud, uCloudShade, uHorizon, uBelow, uSunDir;
      uniform float uBelowReach, uBelowCurve, uNight;
      varying vec3 vN; varying vec3 vW; varying float vHaze;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float up = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 c = mix(uCloudShade, uCloud, smoothstep(0.3, 0.92, up));
        c += uCloud * clamp(dot(n, normalize(uSunDir)), 0.0, 1.0) * 0.1;
        float y = -v.y;
        vec3 haze = y > 0.0 ? uHorizon : mix(uHorizon, uBelow, pow(clamp(-y * uBelowReach, 0.0, 1.0), uBelowCurve));
        float edge = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.4);
        c = mix(c, haze, clamp(vHaze + edge * 0.4 + 0.5 * uNight, 0.0, 0.9));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/**
 * One mesh (one draw, no shadow) of HONEY_BILLOWS: each billow a broad dome (12 around × 4 up, 84 triangles) with a
 * smaller one on a shoulder (9 × 3, 45), flattened; their feet sink into the cloud sea, so only the tops are built
 * (1,161 triangles in all). Per vertex,
 * `aHaze`: more of the dome's haze toward each lump's foot and on the farther tier.
 */
export function honeyBillows(): THREE.Mesh {
  const rand = seededRandom(313);
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, z, top, w] of HONEY_BILLOWS) {
    const side = rand() > 0.5 ? 1 : -1;
    const lumps: [number, number, number][] = [
      // [dx, top drop, radius]
      [0, 0, w * 0.6],
      [side * w * 0.6, 0.3 + rand() * 0.25, w * (0.38 + rand() * 0.1)],
    ];
    for (const [dx, drop, r] of lumps) {
      const big = dx === 0;
      const g = new THREE.SphereGeometry(1, big ? 12 : 9, big ? 4 : 3, rand() * Math.PI, Math.PI * 2, 0, Math.PI * 0.56);
      g.deleteAttribute('uv');
      g.scale(r, r * 0.66, r * 0.8);
      const lumpTop = top - drop;
      g.translate(x + dx, lumpTop - r * 0.66, z + (rand() - 0.5) * 0.8);
      const pos = g.getAttribute('position');
      const haze = new Float32Array(pos.count);
      const far = THREE.MathUtils.smoothstep(-z, 21, 25) * 0.12;
      const foot = lumpTop - r * 0.66;
      for (let i = 0; i < pos.count; i += 1) haze[i] = 0.05 + far + 0.5 * (1 - THREE.MathUtils.smoothstep(pos.getY(i), foot - r * 0.12, foot + r * 0.3));
      g.setAttribute('aHaze', new THREE.BufferAttribute(haze, 1));
      parts.push(g);
    }
  }
  const geo = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  const m = new THREE.Mesh(geo, billowMaterial());
  m.name = 'honey-billows';
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

// ------------------------------------------------------------------ the Starlight grove's seasons

export type GroveSeason = 'spring' | 'summer' | 'autumn' | 'winter';

/**
 * A crystal cluster as built: where it stands (realm space), its scale, its crystal meshes while building, and then
 * each crystal's tip as it stands (its transform in realm space, height and radius) for winter's caps — snapshotted
 * at build time, because the director batches the realm's static meshes afterwards.
 */
export interface GroveCluster {
  x: number;
  z: number;
  s: number;
  crystals: THREE.Mesh[];
  tips: { m: THREE.Matrix4; h: number; r: number }[];
}

/**
 * Accumulates the grove's season pieces: non-indexed triangles with a colour and a glow per vertex (how much of its
 * own colour it gives off: luminous petals, glowing bells and leaves; snow only a little).
 */
class GrovePieces {
  pos: number[] = [];
  col: number[] = [];
  glow: number[] = [];
  private v = new THREE.Vector3();
  tri(m: THREE.Matrix4, a: readonly number[], b: readonly number[], c: readonly number[], ca: THREE.Color, cb: THREE.Color, cc: THREE.Color, glow: number): void {
    for (const [p, cl] of [[a, ca], [b, cb], [c, cc]] as const) {
      this.v.set(p[0]!, p[1]!, p[2]!).applyMatrix4(m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.col.push(cl.r, cl.g, cl.b);
      this.glow.push(glow);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aGlow', new THREE.Float32BufferAttribute(this.glow, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}

const place = (m: THREE.Matrix4, x: number, y: number, z: number, yaw: number, tilt: number, s: number) =>
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, 0, 'YXZ')), new THREE.Vector3(s, s, s));

/** A five-petal blossom, cupped (15 triangles): a warm heart, petals lightening to their tips. */
function blossom(p: GrovePieces, m: THREE.Matrix4, tip: THREE.Color, mid: THREE.Color, heart: THREE.Color, glow: number) {
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2;
    const at = (r: number, da: number, y: number) => [Math.cos(a + da) * r, y, Math.sin(a + da) * r];
    p.tri(m, [0, 0.02, 0], at(0.5, -0.42, 0.06), at(1, 0, 0.2), heart, mid, tip, glow);
    p.tri(m, [0, 0.02, 0], at(1, 0, 0.2), at(0.5, 0.42, 0.06), heart, tip, mid, glow);
    const b = ((k + 1) / 5) * Math.PI * 2;
    p.tri(m, [0, 0.05, 0], [Math.cos(a) * 0.22, 0.04, Math.sin(a) * 0.22], [Math.cos(b) * 0.22, 0.04, Math.sin(b) * 0.22], heart, heart, heart, glow * 1.2);
  }
}

/** A leaf lying flat, folded along its midrib (4 triangles). */
function leaf(p: GrovePieces, m: THREE.Matrix4, c: THREE.Color, edge: THREE.Color, glow: number) {
  const tip = [0, 0.04, 1], base = [0, 0.02, -0.15], l = [-0.42, 0, 0.35], r = [0.42, 0, 0.35], mid = [0, 0.07, 0.4];
  p.tri(m, base, l, mid, c, edge, c, glow);
  p.tri(m, mid, l, tip, c, edge, edge, glow);
  p.tri(m, base, mid, r, c, c, edge, glow);
  p.tri(m, mid, tip, r, c, edge, edge, glow);
}

/** A glowing bell flower on a short stalk (12 triangles): a five-sided bell hanging from a bent stem. */
function bell(p: GrovePieces, m: THREE.Matrix4, c: THREE.Color, inner: THREE.Color, stem: THREE.Color, glow: number) {
  const top = [0.05, 1, 0];
  p.tri(m, [-0.03, 0, 0], [0.03, 0, 0], top, stem, stem, stem, 0.1);
  p.tri(m, [0, 0, -0.03], [0, 0, 0.03], top, stem, stem, stem, 0.1);
  for (let k = 0; k < 5; k += 1) {
    const a = (k / 5) * Math.PI * 2, b = ((k + 1) / 5) * Math.PI * 2;
    const rim = (q: number) => [0.18 + Math.cos(q) * 0.26, 0.52, Math.sin(q) * 0.26];
    p.tri(m, [0.16, 0.98, 0], rim(a), rim(b), c, inner, inner, glow);
    p.tri(m, rim(b), rim(a), [0.18, 0.6, 0], inner, inner, inner, glow * 1.3);
  }
}

/**
 * Winter: snow on a crystal's tip — its pointed top (from 0.8 of its height) as a slightly larger cap, lifted along
 * the crystal's axis, with a soft drip ring (18 triangles a crystal), in realm space.
 */
function crystalCap(p: GrovePieces, tip: { m: THREE.Matrix4; h: number; r: number }, snow: THREE.Color, shade: THREE.Color) {
  const { m, h, r } = tip;
  const y0 = h * 0.79;
  const rr = r * 0.78 * 1.14;
  const sides = 6;
  for (let k = 0; k < sides; k += 1) {
    const a = (k / sides) * Math.PI * 2 + Math.PI / sides, b = ((k + 1) / sides) * Math.PI * 2 + Math.PI / sides;
    const ring = (q: number, rad: number, y: number) => [Math.cos(q) * rad, y, Math.sin(q) * rad];
    p.tri(m, [0, h * 1.02, 0], ring(b, rr, y0), ring(a, rr, y0), snow, snow, snow, 0.14);
    // the drip: a short skirt under the cap's rim, wavy
    const dA = h * (0.05 + 0.04 * Math.sin(k * 2.3)), dB = h * (0.05 + 0.04 * Math.sin((k + 1) * 2.3));
    p.tri(m, ring(a, rr, y0), ring(b, rr, y0), ring(b, rr * 0.98, y0 - dB), snow, snow, shade, 0.1);
    p.tri(m, ring(a, rr, y0), ring(b, rr * 0.98, y0 - dB), ring(a, rr * 0.98, y0 - dA), snow, shade, shade, 0.1);
  }
}

/** Points on a ring around a cluster's foot (realm space), clear of the path, the pond and the companion's spot. */
function ringSpots(c: GroveCluster, n: number, rand: () => number, r0: number, r1: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n * 6 && out.length < n; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = (r0 + rand() * (r1 - r0)) * c.s;
    const x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    if (Math.hypot(x - PET_SPOT.x, z - PET_SPOT.z) < PET_SPOT.r + 0.1 || pathDistance(x, z) < 0.34 || inPond(x, z, 0.12)) continue;
    if (Math.hypot(x, z) > ISLAND_R - 0.25) continue;
    out.push([x, z]);
  }
  return out;
}

const G = (hex: string) => new THREE.Color(hex);

/** One season's dressing for the grove (null: nothing for that season). */
function groveSeasonGeometry(season: GroveSeason, clusters: readonly GroveCluster[]): THREE.BufferGeometry | null {
  const p = new GrovePieces();
  const rand = seededRandom({ spring: 71, summer: 72, autumn: 73, winter: 74 }[season]);
  const m = new THREE.Matrix4();
  const ground = (x: number, z: number) => groundHeight(x, z);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(rand() * a.length)]!;
  /** Every piece stays well inside the island's rim (its lip and rocks). */
  const inside = (x: number, z: number) => Math.hypot(x, z) < ISLAND_R - 0.32;
  /** Patches on the open lawn (clear of the path, the pond, the companion's spot and the strip in front of it). */
  const patches = (n: number, items: number, spread: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let i = 0; i < n * 20 && out.length < n * items; i += 1) {
      const a = rand() * Math.PI * 2, r = 1.2 + Math.sqrt(rand()) * (ISLAND_R - 1.55);
      const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
      if (blocked(cx, cz, 0.18) || (cz > 0.4 && Math.abs(cx) < 1.1)) continue;
      for (let k = 0; k < items; k += 1) {
        const b = rand() * Math.PI * 2, d = Math.sqrt(rand()) * spread;
        const x = cx + Math.cos(b) * d, z = cz + Math.sin(b) * d;
        if (!blocked(x, z, 0.06) && !(z > 0.4 && Math.abs(x) < 1.0)) out.push([x, z]);
      }
    }
    return out;
  };
  if (season === 'spring') {
    // luminous blossoms (pink, lilac, white) at every cluster's foot, on its slate base and in drifts on the lawn
    const tips = [G('#ff7fc0'), G('#ff9fd4'), G('#d993ff'), G('#ffc4e6')];
    const one = (x: number, z: number, lift: number, size: number) => {
      if (!inside(x, z)) return;
      const tip = pick(tips);
      place(m, x, ground(x, z) + lift, z, rand() * 6.28, (rand() - 0.5) * 0.4, size);
      blossom(p, m, tip, tip.clone().lerp(G('#ffffff'), 0.18), G('#ffe98a'), 0.72);
    };
    for (const c of clusters) {
      for (const [x, z] of ringSpots(c, Math.round(4 + c.s * 4), rand, 0.3, 0.66)) one(x, z, 0.03, 0.1 + rand() * 0.05);
      for (let k = 0; k < Math.round(1 + c.s * 2); k += 1) {
        const a = rand() * 6.28, r = (0.15 + rand() * 0.14) * c.s;
        one(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 0.1 * c.s, 0.09 + rand() * 0.03);
      }
    }
    for (const [x, z] of patches(7, 5, 0.3)) one(x, z, 0.025, 0.09 + rand() * 0.05);
  } else if (season === 'summer') {
    // glowing bells (mint, lime, warm gold, sky) in tufts at the clusters' feet and on the lawn; the fireflies are the
    // atmosphere's (more and bigger here in summer: palette.ts REALM_FX.uFlyBoost)
    const bells = [G('#7dffd2'), G('#ccff7a'), G('#fff070'), G('#8fe4ff')];
    const stem = G('#2f7a5c');
    const one = (x: number, z: number, size: number) => {
      if (!inside(x, z)) return;
      const b = pick(bells);
      place(m, x, ground(x, z), z, rand() * 6.28, (rand() - 0.5) * 0.25, size);
      bell(p, m, b, b.clone().lerp(G('#ffffff'), 0.5), stem, 0.8);
    };
    for (const c of clusters) for (const [x, z] of ringSpots(c, Math.round(4 + c.s * 3), rand, 0.28, 0.55)) one(x, z, 0.28 + rand() * 0.12);
    for (const [x, z] of patches(6, 4, 0.22)) one(x, z, 0.26 + rand() * 0.12);
  } else if (season === 'autumn') {
    // amber-glowing leaves drifted round the clusters' feet, lying on their bases and in drifts on the lawn
    const leaves = [G('#ffb347'), G('#ff8a3d'), G('#ffd166'), G('#ff6f3c')];
    const one = (x: number, z: number, lift: number, size: number, tilt: number) => {
      if (!inside(x, z)) return;
      const l = pick(leaves);
      place(m, x, ground(x, z) + lift, z, rand() * 6.28, (rand() - 0.5) * tilt, size);
      leaf(p, m, l, l.clone().multiplyScalar(0.7), 0.55);
    };
    for (const c of clusters) {
      for (const [x, z] of ringSpots(c, Math.round(6 + c.s * 6), rand, 0.24, 0.72)) one(x, z, 0.012, 0.16 + rand() * 0.08, 0.3);
      for (let k = 0; k < Math.round(2 + c.s * 2); k += 1) {
        const a = rand() * 6.28, r = (0.12 + rand() * 0.18) * c.s;
        one(c.x + Math.cos(a) * r, c.z + Math.sin(a) * r, 0.12 * c.s, 0.15, 0.6);
      }
    }
    for (const [x, z] of patches(10, 8, 0.34)) one(x, z, 0.01, 0.14 + rand() * 0.08, 0.25);
  } else {
    // snow on every crystal's tip (the snowman, the drifts and the frost come with winter itself)
    const snow = G('#f4f8ff'), shade = G('#c4d2f4');
    for (const c of clusters) for (const tip of c.tips) crystalCap(p, tip, snow, shade);
  }
  return p.pos.length ? p.geometry() : null;
}

/** The grove's season pieces' material: lit by the scene, giving off `aGlow` of their own colour (luminous at night). */
function groveSeasonMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aGlow;\nvarying float vTcGlow;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTcGlow = aGlow;');
    shader.fragmentShader = 'varying float vTcGlow;\n' + shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * vTcGlow;');
  };
  mat.customProgramCacheKey = () => 'grove-season';
  return mat;
}

/**
 * The grove's season dressing as one mesh (one draw, no shadow): each season's pieces built the first time it shows,
 * following palette.ts REALM_FX.season (the season showing now). Snapshots every crystal's tip as built (the
 * director batches the realm's static meshes afterwards).
 */
export class GroveSeasons {
  readonly mesh: THREE.Mesh;
  private geos: Partial<Record<GroveSeason, THREE.BufferGeometry | null>> = {};
  private shown: GroveSeason | null = null;
  private readonly empty: THREE.BufferGeometry;

  constructor(
    realm: THREE.Object3D,
    private readonly clusters: GroveCluster[],
  ) {
    realm.updateMatrixWorld(true);
    for (const c of clusters) {
      for (const crystal of c.crystals) {
        const g = crystal.geometry;
        if (!g.boundingBox) g.computeBoundingBox();
        c.tips.push({ m: crystal.matrixWorld.clone(), h: g.boundingBox!.max.y, r: Math.max(g.boundingBox!.max.x, g.boundingBox!.max.z) });
      }
      c.crystals.length = 0;
    }
    // (an empty geometry until a season shows: it has a position attribute, like every mesh in the world)
    this.empty = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));
    this.mesh = new THREE.Mesh(this.empty, groveSeasonMaterial());
    this.mesh.name = 'grove-season';
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }

  /** Show the season showing now (its pieces built the first time). */
  update(): void {
    const season = REALM_FX.season;
    if (season === this.shown) return;
    this.shown = season;
    if (season && !(season in this.geos)) this.geos[season] = groveSeasonGeometry(season, this.clusters);
    const geo = season ? (this.geos[season] ?? null) : null;
    this.mesh.visible = !!geo;
    this.mesh.geometry = geo ?? this.empty;
  }
}
