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
        leaf.push(u, v);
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
export function radialTexture(inner = 'rgba(0,0,0,0.55)', outer = 'rgba(0,0,0,0)', size = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
