/**
 * "Week in bloom" — a small curved bed in front of the cottage with seven planting spots, Monday → Sunday
 * (left → right as you look at the cottage). Every day you showed up this week (any tiny step) grows that
 * day's flower; on Monday the bed starts over. Days without a step are just soil — no "missed" marks.
 *
 * Draw cost: the soil, mounds and wooden edging share the island's vertex-colour look, so static batching
 * folds them into the island's existing batch (0 extra draw calls). The seven flowers are one InstancedMesh
 * (1 draw call while anything blooms, no shadow pass) with a per-day petal colour.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { puffyFlowerGeometry } from '@/game/pet/geometry';
import { WEEK_COLORS } from '@/game/rules/week';
import { groundHeight } from './island';
import { HOUSE, WEEK_BED } from './layout';
import { WIND, WORLD_TIME } from './foliage';
import { kitShade } from './kit';
import { seededRandom } from './noise';

// ------------------------------------------------------------------ pure day mapping

// The pure week rules live in game/rules/week.ts (shared with the Today strip, which must not load three.js).
export { WEEK_COLORS, weekBloom, weekStartOf } from '@/game/rules/week';

// ------------------------------------------------------------------ layout (around the cottage pad: no grass, no meadow flowers)

// (b10, Mallow's house: the ring's numbers live in layout.ts WEEK_BED, which the walk map and the marks read too)
const R_IN = WEEK_BED.rIn;
const R_OUT = WEEK_BED.rOut;
const R_MID = (R_IN + R_OUT) / 2;
/** Planting rows: Mon, Wed, Fri, Sun in front; Tue, Thu, Sat just behind, peeking between them. */
const R_FRONT = WEEK_BED.front;
const R_BACK = WEEK_BED.back;
/**
 * Arc ends in degrees around the cottage (90° = straight toward the camera): Monday sits right of the snowman's corner
 * by the door, Sunday before the bush on the right, so the whole week reads left → right from Home and the Garden.
 */
const A_MON = WEEK_BED.mon;
const A_SUN = WEEK_BED.sun;
const deg = THREE.MathUtils.degToRad;

/** World position of a day's planting spot (0 = Monday). */
export function bedSpot(i: number, out = new THREE.Vector3()): THREE.Vector3 {
  const a = deg(A_MON + ((A_SUN - A_MON) * i) / 6);
  const r = i % 2 === 0 ? R_FRONT : R_BACK;
  const x = HOUSE.x + Math.cos(a) * r;
  const z = HOUSE.z + Math.sin(a) * r;
  return out.set(x, groundHeight(x, z) + SOIL_TOP, z);
}

/** Is (x, z) under the bed (with a small margin)? Lets the scene keep grass blades out of the soil. */
export function inBedFootprint(x: number, z: number, pad = 0.04): boolean {
  const r = Math.hypot(x - HOUSE.x, z - HOUSE.z);
  if (r < R_IN - 0.035 - pad || r > R_OUT + 0.035 + pad) return false;
  const a = THREE.MathUtils.radToDeg(Math.atan2(z - HOUSE.z, x - HOUSE.x));
  return a <= A_MON + 7 + pad * 60 && a >= A_SUN - 7 - pad * 60;
}

const SOIL_TOP = 0.05;
const EDGE_TOP = 0.075;

function paint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, jitter = 0, seed = 1): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.getAttribute('uv')) g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  const base = new THREE.Color(color);
  const c = new THREE.Color();
  const rand = seededRandom(seed);
  for (let i = 0; i < n; i += 3) {
    c.copy(base).offsetHSL(0, 0, (rand() - 0.5) * jitter);
    for (let k = 0; k < 3; k += 1) arr.set([c.r, c.g, c.b], (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/** A curved band around the cottage between radii r0..r1, following the ground, closed on all sides. */
function arcBand(r0: number, r1: number, a0: number, a1: number, top: number, segs: number, dome = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const ring = (r: number, a: number, h: number) => {
    const x = HOUSE.x + Math.cos(a) * r;
    const z = HOUSE.z + Math.sin(a) * r;
    const g = groundHeight(x, z);
    return [x, g + h, z, x, g - 0.03, z];
  };
  // 4 corner rows per step: inner-top, outer-top, inner-bottom, outer-bottom
  for (let s = 0; s <= segs; s += 1) {
    const a = a0 + ((a1 - a0) * s) / segs;
    const [ix, iy, iz, , iby] = ring(r0, a, top);
    const [ox, oy, oz, , oby] = ring(r1, a, top);
    pos.push(ix!, iy!, iz!, ox!, oy!, oz!, ix!, iby!, iz!, ox!, oby!, oz!);
    // a soft dome across the band (soil heaped in the middle)
    if (dome) {
      const mx = (ix! + ox!) / 2;
      const mz = (iz! + oz!) / 2;
      pos.push(mx, (iy! + oy!) / 2 + dome, mz);
    }
  }
  const stride = dome ? 5 : 4;
  for (let s = 0; s < segs; s += 1) {
    const a = s * stride;
    const b = (s + 1) * stride;
    if (dome) {
      idx.push(a, a + 4, b, b, a + 4, b + 4, a + 4, a + 1, b + 4, b + 4, a + 1, b + 1);
    } else {
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    idx.push(a + 1, a + 3, b + 1, b + 1, a + 3, b + 3); // outer wall
    idx.push(a, b, a + 2, a + 2, b, b + 2); // inner wall
  }
  // end caps
  const e = segs * stride;
  idx.push(0, 2, 1, 1, 2, 3, e, e + 1, e + 2, e + 1, e + 3, e + 2);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Soil, seven planting mounds and a low wooden edging — static (merged into the island batch). */
function bedStatic(): THREE.Mesh {
  const a0 = deg(A_MON + 6);
  const a1 = deg(A_SUN - 6);
  const parts: THREE.BufferGeometry[] = [];
  parts.push(paint(arcBand(R_IN, R_OUT, a0, a1, SOIL_TOP, 28, 0.012), '#7c5539', 0.06, 3));
  // wooden edging: inner and outer kerbs, notched every few segments like short planks
  for (const [r0, r1] of [
    [R_IN - 0.035, R_IN],
    [R_OUT, R_OUT + 0.035],
  ] as [number, number][]) {
    const planks = 7;
    for (let p = 0; p < planks; p += 1) {
      const pa0 = a0 + ((a1 - a0) * p) / planks + (p ? 0.006 : 0);
      const pa1 = a0 + ((a1 - a0) * (p + 1)) / planks - (p < planks - 1 ? 0.006 : 0);
      parts.push(paint(arcBand(r0, r1, pa0, pa1, EDGE_TOP - (p % 2) * 0.008, 4), p % 2 ? '#b98a5c' : '#c49464', 0.05, 10 + p));
    }
  }
  // end posts
  for (const a of [a0 - 0.02, a1 + 0.02]) {
    const x = HOUSE.x + Math.cos(a) * R_MID;
    const z = HOUSE.z + Math.sin(a) * R_MID;
    const post = new THREE.CylinderGeometry(0.035, 0.04, 0.12, 7);
    post.translate(x, groundHeight(x, z) + 0.045, z);
    parts.push(paint(post, '#a8794e', 0.05, 40));
  }
  // planting mounds (darker, freshly turned soil)
  const v = new THREE.Vector3();
  for (let i = 0; i < 7; i += 1) {
    bedSpot(i, v);
    const m = new THREE.SphereGeometry(0.06, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    m.scale(1, 0.38, 1);
    m.translate(v.x, v.y - 0.004, v.z);
    parts.push(paint(m, '#5f3f29', 0.08, 60 + i));
  }
  const geo = mergeGeometries(parts)!;
  // Same look as the island top so batching merges it there (castShadow stays off: the island batch never casts).
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  mesh.name = 'week-bed';
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

// ------------------------------------------------------------------ flowers

/** Stem + two leaves + a puffy bloom; petals are white and take the day's colour (aTint = 1). */
function flowerGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tint = (g: THREE.BufferGeometry, t: number) => {
    const n = g.getAttribute('position').count;
    g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n).fill(t), 1));
    return g;
  };
  const stem = new THREE.CylinderGeometry(0.011, 0.015, 0.2, 6);
  stem.translate(0, 0.1, 0);
  parts.push(tint(paint(stem, '#5aa043', 0.04, 1), 0));
  for (const side of [-1, 1]) {
    const leaf = new THREE.SphereGeometry(0.03, 6, 4); // (b4 r2: a leaf is a few pixels)
    leaf.scale(0.55, 0.18, 1.35);
    leaf.translate(0, 0, 0.032);
    leaf.rotateX(-0.5);
    leaf.rotateY(side * 1.25);
    leaf.translate(0, 0.055 + (side > 0 ? 0.025 : 0), 0);
    parts.push(tint(paint(leaf, side > 0 ? '#6fbf54' : '#5fae4c', 0.05, 2), 0));
  }
  const head = puffyFlowerGeometry(0.068, 0.016, 5, 0.56, 6, 3);
  head.rotateX(-0.42);
  head.translate(0, 0.205, 0.012);
  parts.push(tint(paint(head, '#ffffff', 0, 3), 1));
  const eye = new THREE.SphereGeometry(0.024, 8, 5); // (b4 r2)
  eye.scale(1, 1, 0.55);
  eye.rotateX(-0.42);
  eye.translate(0, 0.209, 0.024);
  parts.push(tint(paint(eye, '#ffc93a', 0, 4), 0));
  // every part keeps its own smooth normals (the bloom stays a soft cookie, not faceted)
  return mergeGeometries(parts)!;
}

export interface WeeklyBed {
  /** Static soil + edging: add to the scene before static batching. */
  base: THREE.Mesh;
  /** The flowers (dynamic, never batched). */
  flowers: THREE.InstancedMesh;
  /**
   * Show this week's blooms (Monday first). New ones grow in gently unless `instant` (first sight, reduced
   * motion); ones that went away (undo, a new week) shrink back to soil. Returns the spots that just started
   * growing, with their day's colour.
   */
  set: (week: readonly boolean[], instant: boolean) => { position: THREE.Vector3; color: string }[];
  update: (dt: number) => void;
}

export function buildWeeklyBed(): WeeklyBed {
  const base = bedStatic();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, emissive: '#1a1010' });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WORLD_TIME;
    shader.uniforms.uWind = WIND;
    shader.vertexShader = 'attribute float aTint;\nuniform float uTime;\nuniform float uWind;\n' + shader.vertexShader
      // only the petals take the day's colour; stems, leaves and the honey centre keep theirs
      .replace('#include <color_vertex>', `#include <color_vertex>
        #ifdef USE_INSTANCING_COLOR
          vColor.xyz = color.xyz * mix(vec3(1.0), instanceColor.xyz, aTint);
        #endif`)
      // a gentle breeze, like the meadow
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float phase = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 1.3;
        float hgt = max(position.y, 0.0);
        transformed.x += sin(uTime * 1.5 + phase) * 0.05 * hgt * uWind;
        transformed.z += cos(uTime * 1.2 + phase) * 0.03 * hgt * uWind;`);
    // world kit (batch 4): the kit's toon ramp and painterly noise (no ink shells)
    kitShade(shader, { ink: false });
  };
  mat.customProgramCacheKey = () => 'week-bed-flower|kit';
  mat.userData.kitFade = true; // world (b4 r2): the bed's flowers fade between the camera and the companion's face
  const flowers = new THREE.InstancedMesh(flowerGeometry(), mat, 7);
  flowers.name = 'week-bed-flowers';
  flowers.castShadow = false;
  flowers.receiveShadow = true;
  flowers.userData.dynamic = true;
  flowers.frustumCulled = false;
  const rand = seededRandom(77);
  const spots = Array.from({ length: 7 }, (_, i) => ({
    p: bedSpot(i),
    q: new THREE.Quaternion().setFromEuler(new THREE.Euler((rand() - 0.5) * 0.12, (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.12)),
    // back-row blooms stand a little taller so they peek between the front ones
    k: (i % 2 ? 1.12 : 0.96) + rand() * 0.06,
    /** current grow factor 0..1 and where it's heading */
    f: 0,
    to: 0,
  }));
  const color = new THREE.Color();
  WEEK_COLORS.forEach((c, i) => flowers.setColorAt(i, color.set(c)));
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  const m = new THREE.Matrix4();
  const s = new THREE.Vector3();
  const write = () => {
    let any = false;
    spots.forEach((sp, i) => {
      // ease-out-back grow (a gentle overshoot), straight shrink
      const x = sp.f;
      const c1 = 1.4;
      const g = sp.to > 0 ? 1 + (c1 + 1) * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2) : x;
      const k = Math.max(0.0001, g) * sp.k;
      m.compose(sp.p, sp.q, s.set(k, k, k));
      flowers.setMatrixAt(i, m);
      any ||= sp.f > 0.001;
    });
    flowers.instanceMatrix.needsUpdate = true;
    flowers.visible = any;
  };
  write();
  let lastWeek: readonly boolean[] | null = null;
  const NONE: { position: THREE.Vector3; color: string }[] = [];
  return {
    base,
    flowers,
    set: (week, instant) => {
      if (week === lastWeek) return NONE;
      lastWeek = week;
      const born: { position: THREE.Vector3; color: string }[] = [];
      let changed = false;
      spots.forEach((sp, i) => {
        const on = week[i] ? 1 : 0;
        if (sp.to === on) return;
        changed = true;
        sp.to = on;
        if (instant) sp.f = on;
        else if (on) born.push({ position: sp.p.clone(), color: WEEK_COLORS[i]! });
      });
      if (changed) write();
      return born;
    },
    update: (dt) => {
      let moving = false;
      for (const sp of spots) {
        if (sp.f === sp.to) continue;
        moving = true;
        sp.f = sp.to > sp.f ? Math.min(sp.to, sp.f + dt / 0.9) : Math.max(sp.to, sp.f - dt / 0.6);
      }
      if (moving) write();
    },
  };
}
