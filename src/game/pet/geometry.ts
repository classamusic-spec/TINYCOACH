/**
 * Procedural geometry for the companion — authored forms, not primitive
 * stacks: smooth lathe bodies from spline profiles, puffy pillow leaves with
 * real thickness and curl, merged multi-petal flowers, faceted crystals.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

export interface BodyShape {
  geometry: THREE.BufferGeometry;
  height: number;
  /** Radius of the body at height y (local, origin at the bottom). */
  radiusAt: (y: number) => number;
}

/** Sphere body sitting on y = 0 (stage 1 "jelly" sprout). */
export function sphereBody(R: number, squashY = 0.96): BodyShape {
  const geo = new THREE.SphereGeometry(R, 72, 54);
  geo.scale(1, squashY, 1);
  geo.translate(0, R * squashY, 0);
  return {
    geometry: geo,
    height: 2 * R * squashY,
    radiusAt: (y) => {
      const cy = R * squashY;
      const t = (y - cy) / (R * squashY);
      return R * Math.sqrt(Math.max(0, 1 - t * t));
    },
  };
}

/** Smooth lathe body from a (radius, height) control profile. */
export function latheBody(control: [number, number][], segments = 72, samples = 72): BodyShape {
  const curve = new THREE.CatmullRomCurve3(
    control.map(([r, y]) => new THREE.Vector3(r, y, 0)),
    false,
    'centripetal',
  );
  const pts = curve.getPoints(samples).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  pts[0]!.x = 0;
  pts[pts.length - 1]!.x = 0;
  const geo = new THREE.LatheGeometry(pts, segments);
  const height = pts[pts.length - 1]!.y;
  const sorted = [...pts].sort((a, b) => a.y - b.y);
  return {
    geometry: geo,
    height,
    radiusAt: (y) => {
      if (y <= sorted[0]!.y || y >= sorted[sorted.length - 1]!.y) return 0;
      for (let i = 1; i < sorted.length; i += 1) {
        const a = sorted[i - 1]!;
        const b = sorted[i]!;
        if (y <= b.y) {
          const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
          return a.x + (b.x - a.x) * t;
        }
      }
      return 0;
    },
  };
}

/** Lathe body from an explicit, already-dense (radius, height) profile (keeps creases crisp). */
export function profileBody(points: [number, number][], segments = 80): BodyShape {
  const pts = points.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  pts[0]!.x = 0;
  pts[pts.length - 1]!.x = 0;
  const geo = new THREE.LatheGeometry(pts, segments);
  const sorted = [...pts].sort((a, b) => a.y - b.y);
  const height = sorted[sorted.length - 1]!.y;
  return {
    geometry: geo,
    height,
    radiusAt: (y) => {
      if (y <= sorted[0]!.y || y >= sorted[sorted.length - 1]!.y) return 0;
      for (let i = 1; i < sorted.length; i += 1) {
        const a = sorted[i - 1]!;
        const b = sorted[i]!;
        if (y <= b.y) {
          const t = (y - a.y) / Math.max(1e-6, b.y - a.y);
          return a.x + (b.x - a.x) * t;
        }
      }
      return 0;
    },
  };
}

export interface ChibiSpec {
  /** Head radius (horizontal) — the unit every other measure is relative to. */
  rx: number;
  /** Head height above / below its widest line, in head radii. */
  ryTop: number;
  ryBot: number;
  /** Neck (where head meets torso) height above the floor and its radius, in head radii. */
  neckY: number;
  neckR: number;
  /** Widest torso radius (at the hips) and its height, in head radii. */
  hipR: number;
  hipY: number;
  /** Height of the flat underside, in head radii (0: the body stands on the floor and `carveFeet` cuts the feet). */
  baseY: number;
  /** How much of the neck crease is rounded off (arc length each side, head radii). */
  creaseRound?: number;
}

/**
 * Owner refs 2–4 silhouette: a big, wide, slightly squashed head that meets a
 * small torso at a visible neck crease (where the nub arms sprout), and a flat
 * underside (the two stub feet are carved into it by `carveFeet`). Returns a dense lathe profile.
 */
export function chibiProfile(c: ChibiSpec): [number, number][] {
  const { rx } = c;
  const headY = c.neckY + c.ryBot * Math.sqrt(1 - Math.min(0.999, c.neckR * c.neckR)); // widest line
  const out: [number, number][] = [];
  // underside: flat, from the centre to the hip
  const baseR = c.hipR * 0.82;
  for (let i = 0; i <= 8; i += 1) {
    out.push([baseR * (i / 8), c.baseY]);
  }
  // round the bottom corner up to the hip
  for (let i = 1; i <= 10; i += 1) {
    const a = (i / 10) * (Math.PI / 2);
    out.push([baseR + (c.hipR - baseR) * Math.sin(a), c.baseY + (c.hipY - c.baseY) * (1 - Math.cos(a))]);
  }
  // torso wall: hip → just under the neck, gently narrowing
  for (let i = 1; i <= 10; i += 1) {
    const t = i / 10;
    const e = t * t * (3 - 2 * t);
    out.push([c.hipR + (c.neckR * 0.985 - c.hipR) * e, c.hipY + (c.neckY - 0.03 - c.hipY) * t]);
  }
  // the crease itself (rounded below so shading and ink stay clean)
  out.push([c.neckR, c.neckY]);
  const creaseIndex = out.length - 1;
  // head: ellipse from the neck crease up and over the top
  const a0 = Math.asin(Math.min(1, c.neckR)); // angle on the lower ellipse where r = neckR
  const steps = 26;
  for (let i = 1; i <= steps; i += 1) {
    const a = a0 + (Math.PI / 2 - a0) * (i / steps);
    out.push([Math.sin(a), headY - c.ryBot * Math.cos(a)]);
  }
  for (let i = 1; i <= 34; i += 1) {
    const a = (i / 34) * (Math.PI / 2);
    out.push([Math.cos(a), headY + c.ryTop * Math.sin(a)]);
  }
  return roundCorner(out, creaseIndex, c.creaseRound ?? 0.2).map(([r, y]) => [r * rx, y * rx]);
}

/**
 * Replace a sharp profile corner with a quadratic Bézier spanning `d` (profile units) of arc
 * on each side. Keeps the concave neck notch in silhouette while giving smooth normals, so
 * the toon shading has no seam and the inverted-hull ink can't fold over the corner.
 */
function roundCorner(pts: [number, number][], idx: number, d: number): [number, number][] {
  const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let i0 = idx;
  let acc = 0;
  while (i0 > 0 && acc < d) {
    acc += dist(pts[i0]!, pts[i0 - 1]!);
    i0 -= 1;
  }
  let i1 = idx;
  acc = 0;
  while (i1 < pts.length - 1 && acc < d) {
    acc += dist(pts[i1]!, pts[i1 + 1]!);
    i1 += 1;
  }
  const [p0, p1, p2] = [pts[i0]!, pts[idx]!, pts[i1]!];
  const curve: [number, number][] = [];
  const n = 14;
  for (let k = 1; k < n; k += 1) {
    const t = k / n;
    const a = (1 - t) * (1 - t);
    const b = 2 * (1 - t) * t;
    const e = t * t;
    curve.push([a * p0[0] + b * p1[0] + e * p2[0], a * p0[1] + b * p1[1] + e * p2[1]]);
  }
  return [...pts.slice(0, i0 + 1), ...curve, ...pts.slice(i1)];
}

/** Height of the chibi head's widest line (world units). */
export function chibiHeadY(c: ChibiSpec): number {
  return (c.neckY + c.ryBot * Math.sqrt(1 - Math.min(0.999, c.neckR * c.neckR))) * c.rx;
}

/** Top of the chibi head (world units). */
export function chibiTopY(c: ChibiSpec): number {
  return chibiHeadY(c) + c.ryTop * c.rx;
}

/**
 * The arch between the stub feet, in head radii: `amp` = height of the arch at the centre, `height` = how far up the
 * body the carve reaches (2·amp ≤ height keeps the surface from folding), `width` = half-width at the floor, `sharp`
 * = how square the arch is (2 = a pointed bell, 4 = the sheets' flat-topped arch with near-vertical foot walls).
 */
export interface FeetCarve {
  amp: number;
  height: number;
  width: number;
  sharp?: number;
}

/** Measured on sheets 2–5: the arch is ≈0.16–0.2 rx tall and ≈0.55–0.7 rx wide at the floor. */
export const FEET_CARVE: FeetCarve = { amp: 0.18, height: 0.36, width: 0.3, sharp: 4 };

/** Lift of a body point at (x, y) that carves the notch between the feet (world units; 0 above `height`). */
export function feetLift(x: number, y: number, rx: number, c: FeetCarve = FEET_CARVE): number {
  const h = c.height * rx;
  if (y >= h) return 0;
  const f = 1 - y / h;
  return c.amp * rx * f * f * Math.exp(-Math.pow(Math.abs(x) / (c.width * rx), c.sharp ?? 2));
}

/**
 * Carve the two stub feet into a chibi lathe body standing on the floor: points below `height` near the centre
 * plane (x = 0) are lifted, opening a rounded arch from front to back. The result is ONE welded surface with
 * smooth normals (the lathe seam sits at the front, so it must be welded before the normals are rebuilt), so a
 * single ink hull traces torso and feet together — no torso line across the feet, no slivers at their bases.
 */
export function carveFeet(source: THREE.BufferGeometry, rx: number, c: FeetCarve = FEET_CARVE): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', source.getAttribute('position').clone());
  if (source.index) g.setIndex(source.index.clone());
  const welded = mergeVertices(g, 1e-5);
  g.dispose();
  const pos = welded.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const lift = feetLift(pos.getX(i), pos.getY(i), rx, c);
    if (lift > 0) pos.setY(i, pos.getY(i) + lift);
  }
  welded.computeVertexNormals();
  welded.computeBoundingSphere();
  return welded;
}

const _n = new THREE.Vector3();
const _z = new THREE.Vector3(0, 0, 1);

/** Place a face feature on the body surface at (x, y), oriented along the surface normal. */
export function placeOnSurface(obj: THREE.Object3D, body: BodyShape, x: number, y: number, push = 0.004): void {
  const zAt = (xx: number, yy: number) => {
    const r = body.radiusAt(yy);
    return Math.sqrt(Math.max(1e-5, r * r - xx * xx));
  };
  const z = zAt(x, y);
  const e = 0.004;
  const zx = (zAt(x + e, y) - zAt(x - e, y)) / (2 * e);
  const zy = (zAt(x, y + e) - zAt(x, y - e)) / (2 * e);
  _n.set(-zx, -zy, 1).normalize();
  obj.position.set(x, y, z).addScaledVector(_n, push);
  obj.quaternion.setFromUnitVectors(_z, _n);
}

/** Surface point (for attachments) on the body at angle around Y and height y. */
export function surfacePoint(body: BodyShape, angle: number, y: number, out = new THREE.Vector3()): THREE.Vector3 {
  const r = body.radiusAt(y);
  return out.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
}

export interface LeafOptions {
  length: number;
  width: number;
  thickness?: number;
  /** Cup across the width (positive = edges curl forward). */
  cup?: number;
  /** Curl along the length (positive = tip bends forward/+z). */
  curl?: number;
  /** Fatter base (0) vs. pointed teardrop (1). */
  taper?: number;
  nu?: number;
  nv?: number;
  /** Mirror the across-leaf coordinate (u) so painted details mirror on the opposite leaf. */
  flipU?: boolean;
}

/**
 * Puffy "pillow" leaf: front and back surfaces welded at the rim, so it has
 * real thickness, bends smoothly, and supports a seamless ink outline.
 * Exposes `aLeaf` (u across -1..1, v along 0..1) for the vein shader.
 */
export function leafGeometry(o: LeafOptions): THREE.BufferGeometry {
  const nu = o.nu ?? 14;
  const nv = o.nv ?? 26;
  const T = o.thickness ?? o.width * 0.12;
  const cup = o.cup ?? 0.35;
  const curl = o.curl ?? 0.15;
  const taper = o.taper ?? 0.5;
  const positions: number[] = [];
  const leaf: number[] = [];
  const indices: number[] = [];
  const widthAt = (v: number) => o.width * Math.pow(Math.sin(Math.PI * Math.pow(v, 0.85)), 0.75) * (1 - taper * 0.35 * v);
  for (const side of [1, -1]) {
    const start = positions.length / 3;
    for (let j = 0; j <= nv; j += 1) {
      const v = j / nv;
      const w = widthAt(v);
      for (let i = 0; i <= nu; i += 1) {
        const u = -1 + (2 * i) / nu;
        const x = u * w;
        const y = v * o.length;
        const bend = cup * u * u * w + curl * v * v * o.length;
        const t = T * Math.sqrt(Math.max(0, 1 - u * u)) * Math.pow(Math.sin(Math.PI * v), 0.6);
        positions.push(x, y, bend + side * t);
        leaf.push(o.flipU ? -u : u, v);
      }
    }
    for (let j = 0; j < nv; j += 1) {
      for (let i = 0; i < nu; i += 1) {
        const a = start + j * (nu + 1) + i;
        const b = a + 1;
        const c = a + (nu + 1);
        const d = c + 1;
        if (side === 1) indices.push(a, b, d, a, d, c);
        else indices.push(a, d, b, a, c, d);
      }
    }
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('aLeaf', new THREE.Float32BufferAttribute(leaf, 2));
  geo.setIndex(indices);
  geo = mergeVertices(geo, 1e-5);
  geo.computeVertexNormals();
  return geo;
}

/** Weld vertices (ignoring UV/normal seams) and smooth normals — for ink hulls. */
export function hullGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', source.getAttribute('position').clone());
  if (source.index) g.setIndex(source.index.clone());
  const merged = mergeVertices(g, 1e-4);
  merged.computeVertexNormals();
  return merged;
}

function colorize(geo: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const count = geo.getAttribute('position').count;
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/** Five puffy petals + domed center, merged with vertex colors (1 draw call). */
export function flowerGeometry(radius: number, petal: THREE.ColorRepresentation, center: THREE.ColorRepresentation, petals = 5): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pc = new THREE.Color(petal);
  const cc = new THREE.Color(center);
  for (let i = 0; i < petals; i += 1) {
    const a = (i / petals) * Math.PI * 2 + Math.PI / 2;
    const p = new THREE.SphereGeometry(1, 18, 12);
    p.scale(radius * 0.5, radius * 0.5, radius * 0.12);
    p.translate(0, radius * 0.56, 0);
    p.rotateZ(a - Math.PI / 2);
    p.deleteAttribute('uv');
    parts.push(colorize(p, pc));
  }
  const ctr = new THREE.SphereGeometry(radius * 0.3, 18, 12);
  ctr.scale(1, 1, 0.6);
  ctr.translate(0, 0, radius * 0.1);
  ctr.deleteAttribute('uv');
  parts.push(colorize(ctr, cc));
  const merged = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  return merged;
}

/** Outer radius of a five-petal "union of circles" flower at polar angle θ (unit flower radius). */
function flowerRadius(theta: number, petals: number, d: number, pr: number): number {
  let best = 0;
  for (let i = 0; i < petals; i += 1) {
    const a = theta - ((i / petals) * Math.PI * 2 + Math.PI / 2);
    const s = Math.sin(a);
    const r = d * Math.cos(a) + Math.sqrt(Math.max(0, pr * pr - d * d * s * s));
    if (r > best) best = r;
  }
  return best;
}

/**
 * Puffy cookie flower (refs: round, chunky petals with ONE outline around the
 * whole silhouette). A welded front/back pillow on the polar union-of-circles
 * outline, so the ink hull traces the silhouette, not each petal.
 */
export function puffyFlowerGeometry(radius: number, depth: number, petals = 5, notch = 0.56, perPetal = 18, rings = 8): THREE.BufferGeometry {
  const segs = petals * perPetal;
  const d = notch;
  const pr = 1 - notch;
  const positions: number[] = [0, 0, depth, 0, 0, -depth];
  const indices: number[] = [];
  const idx = (side: number, ring: number, seg: number) => 2 + side * rings * segs + (ring - 1) * segs + (seg % segs);
  for (const side of [0, 1]) {
    for (let r = 1; r <= rings; r += 1) {
      const s = r / rings;
      for (let k = 0; k < segs; k += 1) {
        const th = (k / segs) * Math.PI * 2;
        const R = flowerRadius(th, petals, d, pr) * radius * s;
        const z = depth * Math.sqrt(Math.max(0, 1 - s * s * s)) * (side === 0 ? 1 : -1);
        positions.push(Math.cos(th) * R, Math.sin(th) * R, r === rings ? 0 : z);
      }
    }
  }
  // the rim ring is shared: weld via mergeVertices below
  for (const side of [0, 1]) {
    const c = side;
    for (let k = 0; k < segs; k += 1) {
      const a = idx(side, 1, k);
      const b = idx(side, 1, k + 1);
      if (side === 0) indices.push(c, a, b);
      else indices.push(c, b, a);
    }
    for (let r = 1; r < rings; r += 1) {
      for (let k = 0; k < segs; k += 1) {
        const a = idx(side, r, k);
        const b = idx(side, r, k + 1);
        const e = idx(side, r + 1, k);
        const f = idx(side, r + 1, k + 1);
        if (side === 0) indices.push(a, e, f, a, f, b);
        else indices.push(a, f, e, a, b, f);
      }
    }
  }
  let geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo = mergeVertices(geo, 1e-6);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Faceted gem: hexagonal prism with a pointed crown and pointed base (ref 4's
 * elongated-hexagon gems). `shoulder` = fraction of the height in each point.
 */
export function gemGeometry(height: number, radius: number, shoulderTop = 0.27, shoulderBottom = 0.27, sides = 6): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius, height * shoulderBottom),
    new THREE.Vector2(radius, height * (1 - shoulderTop)),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, sides, Math.PI / sides);
  geo.computeVertexNormals();
  return geo;
}

/** Shallow smile: a round tube along a quadratic curve (width × depth) with round caps, lying in XY. */
export function smileGeometry(width: number, depth: number, tube: number, bend = 0): THREE.BufferGeometry {
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-width / 2, 0, 0),
    new THREE.Vector3(0, -depth * 2, 0),
    new THREE.Vector3(width / 2, 0, 0),
  );
  const parts: THREE.BufferGeometry[] = [new THREE.TubeGeometry(curve, 24, tube, 8, false)];
  for (const x of [-width / 2, width / 2]) {
    const cap = new THREE.SphereGeometry(tube, 10, 8);
    cap.translate(x, 0, 0);
    parts.push(cap);
  }
  const clean = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    return n;
  });
  const merged = mergeGeometries(clean)!;
  merged.scale(1, 1, 0.5);
  if (bend > 0) {
    // Hug a curved face: sink points away from the centre like a sphere of radius `bend`.
    const pos = merged.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      pos.setZ(i, pos.getZ(i) - (x * x + y * y) / (2 * bend));
    }
    merged.computeVertexNormals();
  }
  return merged;
}

/** Hexagonal crystal with a pointed tip (flat-shaded in the shader). */
export function crystalGeometry(height: number, radius: number, sides = 6): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(radius * 0.7, height * 0.05),
    new THREE.Vector2(radius, height * 0.18),
    new THREE.Vector2(radius, height * 0.72),
    new THREE.Vector2(0, height),
  ];
  const geo = new THREE.LatheGeometry(pts, sides, Math.PI / sides);
  geo.computeVertexNormals();
  return geo;
}

/** Large floating diamond halo (Prism Guardian). */
export function haloGeometry(size: number): THREE.BufferGeometry {
  const g = new THREE.OctahedronGeometry(size, 0);
  g.scale(0.85, 1.15, 0.16);
  return g;
}

/** Curved arc (torus segment) for smiles and closed eyes. */
export function arcGeometry(radius: number, tube: number, arc = Math.PI): THREE.BufferGeometry {
  const g = new THREE.TorusGeometry(radius, tube, 10, 28, arc);
  g.scale(1, 1, 0.5);
  return g;
}

/** Half-ellipse "D" mouth (open, laughing). */
export function openMouthGeometry(w: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w, 0);
  s.quadraticCurveTo(0, h * 0.15, w, 0);
  s.absellipse(0, 0, w, h, 0, Math.PI, true);
  return new THREE.ShapeGeometry(s, 24);
}

/** Soft radial blob texture for contact shadows and glows. */
export function radialTexture(inner = 'rgba(0,0,0,0.55)', outer = 'rgba(0,0,0,0)', size = 128, hold = 0): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  // `hold`: keep the inner colour solid out to this fraction of the radius (a feathered disc)
  if (hold > 0) g.addColorStop(hold, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
