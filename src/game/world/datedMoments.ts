/**
 * Dated moments on the island (rules: game/rules/calendarMoments.ts):
 *  - the longest night: paper lanterns float up around the island as dusk falls and hover there all night — one
 *    instanced draw for the lanterns and one Points draw for their glow (no shadows), animated on the GPU;
 *  - the year grove: this year's sapling by the cottage, a step taller each calendar month, and the years before it
 *    as small trees with a ribbon each (one mesh: 1 draw + 1 shadow draw, rebuilt only when a tree grows, a year
 *    turns or the season changes its leaves);
 *  - the full moon itself is the sky's (sky.ts) and the pond's (props.ts), lit by palette.ts `applyFullMoon`.
 * Nothing here counts down or goes away: the lanterns come back next year, the trees stay.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import type { GroveTree } from '@/game/rules/calendarMoments';
import { trunkGeometry, WORLD_TIME } from './foliage';
import { groundHeight } from './island';
import { GROVE } from './layout';
import { noise3, seededRandom } from './noise';
import type { Season } from './seasons';

// ------------------------------------------------------------------ lanterns

/**
 * Lanterns: x, z, hover height. Behind and around the island, never between the camera and the companion: a few float
 * in the gap between the trees above it (phones see those, under the HUD), the rest behind and beside the crowns
 * (wide screens and the Garden see them all). Checked against the Home and Garden framings, phone and desktop.
 */
export const LANTERNS: readonly (readonly [number, number, number])[] = [
  [0.15, -4.4, 1.5],
  [-0.3, -3.8, 1.95],
  [0.75, -4.6, 2.05],
  [1.55, -3.9, 1.45],
  [2.15, -4.4, 2.1],
  [2.7, -3.0, 1.75],
  [3.3, -1.6, 2.2],
  [-1.4, -4.6, 2.3],
  [-2.4, -3.2, 1.9],
  [-3.3, -1.4, 2.2],
  [-3.4, 0.9, 1.7],
  [3.2, 1.0, 1.6],
  [1.2, -3.2, 2.55],
  [-0.9, -3.0, 2.6],
];

const LANTERN_TINTS = ['#ffd49a', '#ffbf86', '#ffc2c8', '#ffe2a0', '#ffb38a'];

/** A round paper lantern (barrel), ~0.2 tall, with dark rims; uv.y runs bottom → top, the angle rides in uv.x. */
function lanternGeometry(): THREE.BufferGeometry {
  const profile: [number, number][] = [
    [0, -0.104],
    [0.04, -0.104],
    [0.046, -0.094],
    [0.07, -0.074],
    [0.084, -0.04],
    [0.088, 0],
    [0.084, 0.04],
    [0.07, 0.074],
    [0.046, 0.094],
    [0.04, 0.104],
    [0, 0.104],
  ];
  const g = new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    16,
  );
  return g;
}

export interface Lanterns {
  mesh: THREE.InstancedMesh;
  glow: THREE.Points;
  /** 0..1: how lit (dusk → night), and whether they rise into place (not under reduced motion). */
  set: (lit: number, reduced: boolean) => void;
}

/**
 * The motion both the lanterns and their glow share (GLSL): a slow bob and sway (`calm` 1 = still, for reduced motion);
 * `rise` lifts them into place from below the island.
 */
const LANTERN_MOTION = /* glsl */ `
  vec3 tcLanternOffset(float phase, float t, float rise, float calm) {
    vec3 drift = vec3(sin(t * 0.21 + phase * 6.2831) * 0.18, sin(t * 0.47 + phase * 9.0) * 0.12, cos(t * 0.17 + phase * 4.0) * 0.14);
    return drift * (1.0 - calm) - vec3(0.0, rise * (2.6 + phase * 1.4), 0.0);
  }
`;

export function buildLanterns(): Lanterns {
  const n = LANTERNS.length;
  const geo = lanternGeometry();
  const phase = new Float32Array(n);
  const tint = new Float32Array(n * 3);
  const rand = seededRandom(1221);
  const c = new THREE.Color();
  for (let i = 0; i < n; i += 1) {
    phase[i] = rand();
    c.set(LANTERN_TINTS[i % LANTERN_TINTS.length]!);
    tint.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  geo.setAttribute('aTint', new THREE.InstancedBufferAttribute(tint, 3));
  const uniforms = { uTime: WORLD_TIME, uLit: { value: 0 }, uRise: { value: 1 }, uCalm: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      attribute float aPhase; attribute vec3 aTint;
      uniform float uTime; uniform float uRise; uniform float uCalm;
      varying vec3 vTint; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
      ${LANTERN_MOTION}
      void main(){
        vec3 off = tcLanternOffset(aPhase, uTime, uRise, uCalm);
        // a gentle sway about its own top
        float tilt = sin(uTime * 0.6 + aPhase * 7.0) * 0.08 * (1.0 - uCalm);
        vec3 p = position;
        p.x += p.y * tilt;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
        w.xyz += off;
        vec4 mv = viewMatrix * w;
        vV = normalize(-mv.xyz);
        vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vTint = aTint; vUv = uv; vY = position.y;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uLit;
      varying vec3 vTint; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){
        // paper glows brightest where you look straight through it, ribbed by its bamboo hoops
        float through = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 0.8);
        float rib = smoothstep(0.82, 1.0, abs(cos(vUv.x * 3.14159 * 8.0)));
        float band = smoothstep(0.075, 0.09, abs(vY));
        vec3 paper = vTint * (0.55 + 0.95 * through) * (1.0 - rib * 0.22);
        vec3 rim = vec3(0.36, 0.2, 0.12);
        vec3 col = mix(paper, rim, band);
        gl_FragColor = vec4(col * (0.35 + 0.95 * uLit), uLit);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  LANTERNS.forEach(([x, z, h], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6.28);
    s.setScalar(1.15 + rand() * 0.45);
    m4.compose(new THREE.Vector3(x, h, z), q, s);
    mesh.setMatrixAt(i, m4);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.name = 'solstice-lanterns';
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.userData.dynamic = true;

  // their glow: one soft warm sprite each, additive (the bloom picks it up)
  const gpos = new Float32Array(n * 3);
  LANTERNS.forEach(([x, z, h], i) => gpos.set([x, h, z], i * 3));
  const ggeo = new THREE.BufferGeometry();
  ggeo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
  ggeo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  ggeo.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  const gmat = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uPointScale: POINT_SCALE, uPointMax: POINT_MAX },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aPhase; attribute vec3 aTint;
      uniform float uTime; uniform float uRise; uniform float uCalm; uniform float uPointScale; uniform float uPointMax; uniform float uLit;
      varying vec3 vTint; varying float vA;
      ${LANTERN_MOTION}
      void main(){
        vec3 p = position + tcLanternOffset(aPhase, uTime, uRise, uCalm);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vTint = aTint;
        vA = uLit * (0.8 + 0.2 * sin(uTime * 2.3 + aPhase * 30.0) * (1.0 - uCalm)) * smoothstep(1.5, 3.5, -mv.z);
        gl_PointSize = min(0.95 * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vTint; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a * vA * 0.55;
        if (a < 0.004) discard;
        gl_FragColor = vec4(vTint * 1.2, a);
        #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.Points(ggeo, gmat);
  glow.name = 'solstice-lantern-glow';
  glow.frustumCulled = false;
  glow.visible = false;
  glow.renderOrder = 4;
  glow.userData.dynamic = true;

  return {
    mesh,
    glow,
    set: (lit, reduced) => {
      uniforms.uLit.value = lit;
      // they float up from below the island as dusk falls (reduced motion: they're simply there, still, fading in)
      uniforms.uRise.value = reduced ? 0 : 1 - THREE.MathUtils.smoothstep(lit, 0, 0.85);
      uniforms.uCalm.value = reduced ? 1 : 0;
      mesh.visible = glow.visible = lit > 0.01;
    },
  };
}

// ------------------------------------------------------------------ the year grove

/** Ribbon colours, one per year in turn (pink, sky, gold, lilac). */
const RIBBONS = ['#ff8fb0', '#7fd6f2', '#ffd23f', '#b9a3ee'];

/** Leaf colours by season: [light top, dark underside], and a dusting (spring blossom, winter snow). */
const GROVE_LEAVES: Record<Season | 'none', { light: string; dark: string; dust?: string }> = {
  none: { light: '#a6dc72', dark: '#4f9a45' },
  spring: { light: '#b4e878', dark: '#5aa84a', dust: '#ffd6e4' },
  summer: { light: '#86cc5c', dark: '#2f7c38' },
  autumn: { light: '#f7c548', dark: '#c4502a' },
  winter: { light: '#7fb27a', dark: '#3a6a4a', dust: '#f6faff' },
};

type Painter = (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color;

function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | Painter): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const arr = new Float32Array(pos.count * 3);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (color as Painter)(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    arr.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** How tall a year tree stands at growth step 1..12 (a sprout of 0.2, clear of the lawn's blades → a small tree of 0.8). */
export function treeHeight(step: number): number {
  const g = (THREE.MathUtils.clamp(step, 1, 12) - 1) / 11;
  return 0.2 + 0.6 * Math.pow(g, 0.9);
}

/** Lawn blades within this distance of a grove spot are left out (the director's grass), so a sprout shows. */
export const GROVE_CLEAR = 0.13;

/** Is (x, z) on a grove spot's little patch of soil? */
export function onGroveSpot(x: number, z: number): boolean {
  return GROVE.some((g) => Math.hypot(x - g.x, z - g.z) < GROVE_CLEAR);
}

/**
 * A year tree's crown: a few overlapping soft lumps (icospheres, detail 2, welded and smooth-shaded) — the meadow's
 * canopy look at a fraction of its triangles (≈150 a lump).
 */
function miniCrown(seed: number, R: number, lumps: number): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < lumps; i += 1) {
    const r = R * (i === 0 ? 0.78 : 0.5 + rand() * 0.22);
    const a = rand() * Math.PI * 2;
    const d = i === 0 ? 0 : R * (0.38 + rand() * 0.22);
    const g = new THREE.IcosahedronGeometry(r, 2);
    g.translate(Math.cos(a) * d, i === 0 ? R * 0.1 : (rand() - 0.4) * R * 0.5, Math.sin(a) * d * 0.85);
    parts.push(g);
  }
  const merged = mergeVertices(mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); p.deleteAttribute('normal'); return p; }))!, 1e-4);
  merged.computeVertexNormals();
  for (const p of parts) p.dispose();
  return merged;
}

/** A soft pillow leaf (origin at its stalk, growing up +y). */
function sproutLeaf(len: number, w: number): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 8, 6);
  g.scale(w, len / 2, w * 0.35);
  g.translate(0, len / 2, 0);
  return g;
}

/**
 * One year tree, local (origin on the ground): a sprout (steps 1–3: a stem and leaves), a sapling (4–7: a thin trunk
 * and a small crown) or a small tree (8–12). Leaves wear the season; `ribbons` bows are tied round the trunk.
 */
export function yearTreeGeometry(step: number, ribbons: number, year: number, season: Season | null, seed = 1): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const H = treeHeight(step);
  const g = (THREE.MathUtils.clamp(step, 1, 12) - 1) / 11;
  const look = GROVE_LEAVES[season ?? 'none'];
  const light = new THREE.Color(look.light);
  const dark = new THREE.Color(look.dark);
  const dust = look.dust ? new THREE.Color(look.dust) : null;
  const leafTone = (p: THREE.Vector3, n: THREE.Vector3, y0: number, y1: number) => {
    const c = dark.clone().lerp(light, THREE.MathUtils.smoothstep(p.y, y0, y1));
    if (dust && n.y > 0.45 && noise3(p.x * 30, p.y * 30, p.z * 30, seed) > 0.5) c.lerp(dust, 0.85);
    return c;
  };
  const bark = '#8a5a36';
  // a little mound of soil it was planted in, and (while it's young) a stake with a twine tie
  const mound = new THREE.SphereGeometry(1, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.12, 0.035, 0.12);
  parts.push(paint(mound, (p) => new THREE.Color('#6e4a30').lerp(new THREE.Color('#9a6c45'), THREE.MathUtils.smoothstep(p.y, 0, 0.035))));
  if (step <= 6) {
    const sh = 0.24 + step * 0.015;
    parts.push(paint(new THREE.CylinderGeometry(0.006, 0.008, sh, 5).translate(0, sh / 2, 0).rotateZ(0.08).translate(0.045, 0, -0.02), '#b08458'));
    parts.push(paint(new THREE.TorusGeometry(0.03, 0.004, 4, 10).rotateX(Math.PI / 2).scale(1.2, 1, 0.8).translate(0.022, sh * 0.62, -0.01), '#e8d6a8'));
  }
  if (step <= 3) {
    // a sprout: a little green stem with two to four leaves
    const stem = new THREE.CylinderGeometry(0.009, 0.013, H, 6).translate(0, H / 2, 0);
    parts.push(paint(stem, '#5f9e3c'));
    const leaves = step + 1;
    for (let i = 0; i < leaves; i += 1) {
      const a = (i / leaves) * Math.PI * 2 + 0.4;
      const leaf = sproutLeaf(0.075 + step * 0.012, 0.03 + step * 0.004);
      leaf.rotateZ(0.95).rotateY(a).translate(0, H * (0.78 + (i % 2) * 0.12), 0);
      parts.push(paint(leaf, (p, n) => leafTone(p, n, H * 0.7, H + 0.08)));
    }
  } else {
    const r0 = 0.014 + 0.034 * g;
    const trunk = trunkGeometry(H * 0.62, r0, r0 * 0.62, 0.02, r0 * 1.25, 4, seed);
    parts.push(paint(trunk, bark));
    const R = 0.075 + 0.17 * g;
    const crown = miniCrown(seed + 3, R, step >= 8 ? 5 : 3);
    crown.translate(0, H - R * 0.85, 0);
    parts.push(paint(crown, (p, n) => leafTone(p, n, H - R * 1.8, H)));
  }
  // ribbons round the trunk (or the stem): a band, a little bow and two tails, one colour per year in turn
  for (let k = 0; k < ribbons; k += 1) {
    const color = RIBBONS[(year + k) % RIBBONS.length]!;
    const y = H * (step <= 3 ? 0.35 : 0.32) + k * 0.045;
    const rr = (step <= 3 ? 0.012 : 0.014 + 0.034 * g * 0.85) + 0.006;
    parts.push(paint(new THREE.TorusGeometry(rr, 0.0065, 6, 16).rotateX(Math.PI / 2).translate(0, y, 0), color));
    for (const side of [-1, 1]) {
      parts.push(paint(new THREE.SphereGeometry(1, 8, 6).scale(0.018, 0.011, 0.007).translate(side * 0.016, 0, 0).rotateZ(side * 0.3).translate(0, y, rr + 0.004), color));
      parts.push(paint(new THREE.BoxGeometry(0.008, 0.04, 0.003).translate(0, -0.02, 0).rotateZ(side * 0.35).translate(side * 0.005, y - 0.004, rr + 0.004), color));
    }
  }
  const merged = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return merged;
}

export interface Grove {
  /**
   * These trees in this season's leaves: their geometry (rebuilt only when a tree grows, a year turns or the leaves
   * change; null for none), whether it changed, and where a newly planted tree stands (for a sparkle), or null.
   */
  set: (trees: readonly GroveTree[], season: Season | null) => { geo: THREE.BufferGeometry | null; changed: boolean; born: THREE.Vector3 | null };
}

/** Where the grove's trees are drawn: the island's one season-dressing mesh (seasonDressing.ts `SeasonalWorld`). */
export interface GroveTarget {
  setGrove: (geo: THREE.BufferGeometry | null, visible: boolean) => void;
}

export function buildGrove(): Grove {
  let lastTrees: readonly GroveTree[] | null = null;
  let lastSeason: Season | null | undefined;
  let key = '';
  let geo: THREE.BufferGeometry | null = null;
  /** Years already on the island (a tree that appears later was just planted). null until the first look. */
  let known: Set<number> | null = null;
  // (reused: this runs every frame and must not allocate when nothing changed)
  const result: { geo: THREE.BufferGeometry | null; changed: boolean; born: THREE.Vector3 | null } = { geo: null, changed: false, born: null };
  return {
    set: (trees, season) => {
      result.changed = false;
      result.born = null;
      // the list is memoised upstream (WorldCanvas), so the same array means the same trees
      if (trees === lastTrees && season === lastSeason) {
        result.geo = geo;
        return result;
      }
      lastTrees = trees;
      lastSeason = season;
      const k = `${season}|${trees.map((t) => `${t.spot}:${t.step}:${t.ribbons}:${t.year}`).join(',')}`;
      if (k !== key) {
        key = k;
        result.changed = true;
        const parts = trees
          .filter((t) => t.spot < GROVE.length)
          .map((t) => {
            const spot = GROVE[t.spot]!;
            const g = yearTreeGeometry(t.step, t.ribbons, t.year, season, 7 + t.spot * 13);
            return g.applyMatrix4(
              new THREE.Matrix4().compose(
                new THREE.Vector3(spot.x, groundHeight(spot.x, spot.z) - 0.01, spot.z),
                new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.6 + t.spot * 2.1),
                new THREE.Vector3(1, 1, 1),
              ),
            );
          });
        geo = parts.length ? mergeGeometries(parts)! : null;
        for (const p of parts) p.dispose();
        if (geo) {
          // the dressing's wind sway: trees stand still
          geo.setAttribute('aSway', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1));
          geo.computeBoundingSphere();
        }
      }
      const born = known ? trees.find((t) => !known!.has(t.year)) : undefined;
      known = new Set(trees.map((t) => t.year));
      const spot = born ? GROVE[born.spot] : undefined;
      result.geo = geo;
      result.born = spot ? new THREE.Vector3(spot.x, groundHeight(spot.x, spot.z) + 0.12, spot.z) : null;
      return result;
    },
  };
}

// ------------------------------------------------------------------ together

export interface DatedInput {
  /** The longest night (from dusk): lanterns. */
  solstice: boolean;
  /** Within a day of a full moon: the big moon (sky.ts) and its light (palette.ts). */
  fullMoon: boolean;
  /** The year trees to show (calendarMoments.ts `groveFor`). */
  grove: readonly GroveTree[];
}

export const NO_MOMENTS: DatedInput = { solstice: false, fullMoon: false, grove: [] };

/**
 * The dated moments, per frame: lanterns lit with the night on the longest night, the full moon eased in and out
 * (its weight goes to the palette), and the year grove (drawn in the island's season-dressing mesh, `target`).
 * Returns where a new year tree was just planted (for a sparkle), or null.
 */
export class DatedMoments {
  readonly group = new THREE.Group();
  private lanterns = buildLanterns();
  private grove = buildGrove();
  private groveGeo: THREE.BufferGeometry | null = null;
  private groveShown: boolean | null = null;
  private lanternK = 0;
  /** 0..1 full moon (eased). */
  moon = 0;
  private first = true;

  constructor(private target: GroveTarget) {
    this.group.name = 'dated-moments';
    this.group.userData.dynamic = true;
    this.group.add(this.lanterns.mesh, this.lanterns.glow);
  }

  /** Step `v` toward `to` by `step` (snaps on the first frame). */
  private ease(v: number, to: number, step: number): number {
    if (this.first) return to;
    return to > v ? Math.min(to, v + step) : Math.max(to, v - step);
  }

  /** `grove`: whether this place shows the cottage pad's trees (not Starlight grove or Prism isle). */
  update(dt: number, input: DatedInput, o: { night: number; reduced: boolean; season: Season | null; grove: boolean }): THREE.Vector3 | null {
    this.lanternK = this.ease(this.lanternK, input.solstice ? 1 : 0, dt / 2);
    this.moon = this.ease(this.moon, input.fullMoon ? 1 : 0, dt / 2);
    this.first = false;
    // lit from dusk (night ≈ 0.15) to full night
    this.lanterns.set(this.lanternK * THREE.MathUtils.smoothstep(o.night, 0.12, 0.55), o.reduced);
    const g = this.grove.set(input.grove, o.season);
    if (g.changed || o.grove !== this.groveShown) {
      const old = this.groveGeo;
      this.groveGeo = g.geo;
      this.groveShown = o.grove;
      this.target.setGrove(g.geo, o.grove);
      if (old && old !== g.geo) old.dispose();
    }
    return o.grove ? g.born : null;
  }
}
