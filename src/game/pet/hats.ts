/**
 * Procedural cosmetic accessories (Garden shop). Each returns a Group whose
 * origin sits on the companion's head anchor. Scaled per evolution stage.
 * Ink comes from an `Inker`: the companion rig passes its own (the same hull path as every body part, weighted to
 * match the form's ink); without one, hats ink themselves at a fixed weight (tests, previews).
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createOutline, createToonGloss } from './materials';
import { flowerGeometry, hullGeometry, puffyFlowerGeometry } from './geometry';

export const HAT_IDS = [
  'hat-beanie',
  'hat-flower-crown',
  'hat-straw',
  'hat-bow',
  'hat-crown',
  'hat-party',
  'hat-mushroom',
  'hat-wizard',
  // winter shelf (catalog `season: 'winter'`)
  'hat-bobble',
  'hat-earmuffs',
  // spring, summer and autumn shelves (catalog `season`)
  'hat-blossom',
  'hat-visor',
  'hat-acorn',
  // (b11) Supporter pack hats (catalog `supporter`)
  'hat-strawberry',
  'hat-moth',
  'hat-snail',
  'hat-cloud',
  'hat-sprout',
  'hat-captain',
] as const;
/** (b11) The Supporter pack's hats, in shelf order. */
export const PACK_HAT_IDS = ['hat-strawberry', 'hat-moth', 'hat-snail', 'hat-cloud', 'hat-sprout', 'hat-captain'] as const satisfies readonly HatId[];
export type HatId = (typeof HAT_IDS)[number];

/**
 * Head size per form, measured from PetRig's builders: half-width at the widest line (`rx`), how far that
 * line sits below the hat anchor (`drop`), and the anchor's forward offset (`z`). Earmuffs sit on the sides.
 */
const HEAD: Record<number, { rx: number; drop: number; z: number }> = {
  1: { rx: 0.5, drop: 0.437, z: 0.02 },
  2: { rx: 0.5, drop: 0.38, z: 0.06 },
  3: { rx: 0.52, drop: 0.437, z: 0.1 },
  4: { rx: 0.54, drop: 0.405, z: 0.2 },
  5: { rx: 0.56, drop: 0.419, z: 0.22 },
};

/** Mirror of PetRig's HAT_JAUNTY (crowned forms wear hats tilted in front of the crown) — keep in sync. */
const JAUNTY: Record<number, { x: number; y: number; z: number; rx: number; rz: number; s: number }> = {
  3: { x: 0.27, y: -0.15, z: 0.17, rx: 0.2, rz: -0.55, s: 1.15 },
  4: { x: 0.17, y: -0.08, z: 0.06, rx: 0.22, rz: -0.42, s: 1.3 },
  5: { x: 0.18, y: -0.08, z: 0.04, rx: 0.22, rz: -0.42, s: 1.3 },
};

/**
 * A child frame in plain head space (origin on the hat anchor, no stage scale, no jaunty tilt): undoes the
 * transform PetRig gives every hat, for accessories that must sit level on the head (earmuffs).
 */
function headFrame(stage: number): THREE.Group {
  const j = JAUNTY[stage];
  const s = (STAGE_SCALE[stage] ?? 1) * (j?.s ?? 1);
  const outer = new THREE.Matrix4().compose(
    new THREE.Vector3(j?.x ?? 0, j?.y ?? 0, j?.z ?? 0),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(j?.rx ?? 0, 0, j?.rz ?? 0)),
    new THREE.Vector3(s, s, s),
  );
  const frame = new THREE.Group();
  frame.matrixAutoUpdate = false;
  frame.matrix.copy(outer.invert());
  return frame;
}

/** Fluffy lump: an icosphere with soft bumps (pom-poms, cloud muffs). */
function fluff(radius: number, seed: number, bumps = 0.1): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(radius, 3);
  ico.deleteAttribute('normal');
  ico.deleteAttribute('uv');
  const g = mergeVertices(ico, 1e-5);
  const p = g.getAttribute('position');
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i).normalize();
    const k = 1 + bumps * (Math.sin(v.x * 9 + seed) * Math.sin(v.y * 8 + seed * 1.7) * Math.sin(v.z * 10 - seed));
    p.setXYZ(i, v.x * radius * k, v.y * radius * k, v.z * radius * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Adds the ink hull to a hat piece. `weight` is relative (1 = a hat's standard line; gems and trims are lighter). */
export type Inker = (mesh: THREE.Mesh, color: string, weight: number) => void;

/** Standalone ink (no rig): a fixed hull thickness in hat units. */
const BASE_INK = 0.014;
const defaultInker: Inker = (mesh, color, weight) => {
  mesh.add(new THREE.Mesh(hullGeometry(mesh.geometry), createOutline(color, BASE_INK * weight)));
};
let inker: Inker = defaultInker;

function inked(geo: THREE.BufferGeometry, top: string, bottom: string, ink: string, opts: { yMax?: number; vertexColors?: boolean; thickness?: number } = {}) {
  const mesh = new THREE.Mesh(
    geo,
    createToonGloss({ top, bottom, yMax: opts.yMax ?? 0.3, shade: '#b9a9b8', rim: 0.25, spec: 0.35, vertexColors: opts.vertexColors ?? false }),
  );
  inker(mesh, ink, (opts.thickness ?? BASE_INK) / BASE_INK);
  return mesh;
}

/** Paint a geometry with vertex colours from a function of its position (hats with patterns: stripes, scales). */
function shade(geo: THREE.BufferGeometry, fn: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const p = geo.getAttribute('position');
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    const k = fn(p.getX(i), p.getY(i), p.getZ(i));
    c.set([k.r, k.g, k.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return geo;
}

/**
 * The head's radius at `y` (head units, below the hat anchor), as an ellipsoid through its widest line (HEAD): the
 * visor's band hugs it there. The top sits a little above the anchor.
 */
function headRadiusAt(stage: number, y: number): number {
  const head = HEAD[stage] ?? HEAD[2]!;
  const ry = head.drop + 0.07;
  const dy = (y + head.drop) / ry;
  return head.rx * Math.sqrt(Math.max(0, 1 - dy * dy));
}

/** Bake a part into place (Object3D-style position, rotation, scale) so several parts merge into one mesh. */
function at(geo: THREE.BufferGeometry, p: [number, number, number], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1): THREE.BufferGeometry {
  const sc = typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), sc));
}

/** Merge parts (indexed or not) into one geometry. */
function merged(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const flat = parts.map((x) => {
    if (x.getAttribute('uv')) x.deleteAttribute('uv');
    return x.index ? x.toNonIndexed() : x;
  });
  const out = mergeGeometries(flat)!;
  for (const x of [...parts, ...flat]) if (x !== out) x.dispose();
  return out;
}

/** A small part laid flat on a surface at `p`, its thin axis (z) along the surface normal `n`. */
function onSurface(geo: THREE.BufferGeometry, p: THREE.Vector3, n: THREE.Vector3, spin = 0): THREE.BufferGeometry {
  const o = new THREE.Object3D();
  o.position.copy(p);
  o.lookAt(p.clone().add(n));
  o.rotateZ(spin);
  o.updateMatrix();
  return geo.applyMatrix4(o.matrix);
}

/** Hat scale per form (the Sprout's hats were too small on its big round head: ×1.3). */
export const STAGE_SCALE = [0.7, 1.1, 0.88, 0.95, 0.82, 0.82];

export function buildHat(id: string, stage: number, ink?: Inker): THREE.Group | null {
  inker = ink ?? defaultInker;
  try {
    return buildHatInner(id, stage);
  } finally {
    inker = defaultInker;
  }
}

function buildHatInner(id: string, stage: number): THREE.Group | null {
  const g = new THREE.Group();
  g.name = id;
  switch (id as HatId) {
    case 'hat-beanie': {
      const dome = new THREE.SphereGeometry(0.26, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      const d = inked(dome, '#ff9f8e', '#f07f74', '#9c3f3a');
      const band = inked(new THREE.TorusGeometry(0.255, 0.05, 12, 40).rotateX(Math.PI / 2), '#fff1dc', '#f2dcc0', '#9c7a5a');
      const pom = inked(new THREE.SphereGeometry(0.075, 18, 12), '#fff7ea', '#efe0cc', '#9c7a5a');
      pom.position.y = 0.27;
      g.add(d, band, pom);
      g.position.y = -0.04;
      break;
    }
    case 'hat-flower-crown': {
      const ring = inked(new THREE.TorusGeometry(0.25, 0.022, 8, 40).rotateX(Math.PI / 2), '#7cc15a', '#4f9a3c', '#2f5e2a');
      g.add(ring);
      const colors: [string, string][] = [
        ['#ffb3c7', '#ffd84a'],
        ['#fff6dc', '#ffd23a'],
        ['#b8a1ee', '#ffd84a'],
        ['#ffd06a', '#f59a2a'],
        ['#9fe0f5', '#ffd84a'],
        ['#ffb3c7', '#ffd84a'],
      ];
      colors.forEach(([petal, center], i) => {
        const a = (i / colors.length) * Math.PI * 2;
        const f = inked(flowerGeometry(0.075, petal, center), '#ffffff', '#ffffff', '#b06a7e', { vertexColors: true, thickness: 0.01 });
        f.position.set(Math.sin(a) * 0.25, 0.02, Math.cos(a) * 0.25);
        f.lookAt(Math.sin(a) * 2, 0.6, Math.cos(a) * 2);
        g.add(f);
      });
      break;
    }
    case 'hat-straw': {
      const brim = inked(new THREE.CylinderGeometry(0.46, 0.48, 0.03, 48), '#f6d98e', '#e2b862', '#8a6326');
      const crown = inked(new THREE.CylinderGeometry(0.22, 0.26, 0.2, 40), '#f8de98', '#e8c06e', '#8a6326');
      crown.position.y = 0.11;
      const ribbon = inked(new THREE.CylinderGeometry(0.262, 0.262, 0.06, 40, 1, true), '#f37c8e', '#e2596e', '#8f2d3d');
      ribbon.position.y = 0.05;
      g.add(brim, crown, ribbon);
      g.rotation.z = -0.12;
      break;
    }
    case 'hat-bow': {
      const loop = new THREE.SphereGeometry(0.13, 24, 16);
      loop.scale(1, 0.62, 0.5);
      const l = inked(loop, '#ff8fb0', '#f06a92', '#a03a5c');
      l.position.set(-0.12, 0, 0);
      l.rotation.z = 0.35;
      const r = inked(loop.clone(), '#ff8fb0', '#f06a92', '#a03a5c');
      r.position.set(0.12, 0, 0);
      r.rotation.z = -0.35;
      const knot = inked(new THREE.SphereGeometry(0.06, 16, 12), '#ff9fbb', '#f06a92', '#a03a5c');
      g.add(l, r, knot);
      // on the front-left of the head, where it reads (it used to sink into the crown)
      g.position.set(-0.2, -0.1, 0.2);
      g.rotation.set(0.25, 0.35, 0.35);
      break;
    }
    case 'hat-crown': {
      // One gold band with its six points (one mesh, one outline) and the six gems as one vertex-coloured mesh
      // with one outline: 4 draws instead of 26 (art audit 2026-11-30: the crown cost +22 calls on a phone).
      const gold: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.2, 0.22, 0.12, 6, 1, true)];
      const gems: THREE.BufferGeometry[] = [];
      const c = new THREE.Color();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        gold.push(new THREE.ConeGeometry(0.05, 0.12, 4).translate(Math.sin(a) * 0.19, 0.11, Math.cos(a) * 0.19));
        // each gem keeps its own two-tone gradient (top → bottom) in its vertex colours
        const gem = new THREE.OctahedronGeometry(0.03);
        const top = new THREE.Color(i % 2 ? '#7fd6f2' : '#f48aa0');
        const bottom = new THREE.Color(i % 2 ? '#3a9fe0' : '#d0566e');
        const pos = gem.getAttribute('position');
        const col = new Float32Array(pos.count * 3);
        for (let k = 0; k < pos.count; k += 1) {
          c.copy(bottom).lerp(top, (pos.getY(k) + 0.03) / 0.06);
          col.set([c.r, c.g, c.b], k * 3);
        }
        gem.setAttribute('color', new THREE.BufferAttribute(col, 3));
        gems.push(gem.translate(Math.sin(a) * 0.215, 0.01, Math.cos(a) * 0.215));
      }
      const band = mergeGeometries(gold.map((x) => (x.index ? x.toNonIndexed() : x)))!;
      const jewels = mergeGeometries(gems.map((x) => (x.index ? x.toNonIndexed() : x)))!;
      for (const x of [...gold, ...gems]) x.dispose();
      g.add(inked(band, '#ffe27a', '#f0b52a', '#8a5a12'));
      g.add(inked(jewels, '#ffffff', '#ffffff', '#5a3a2a', { thickness: 0.006, vertexColors: true }));
      break;
    }
    case 'hat-party': {
      const cone = new THREE.ConeGeometry(0.17, 0.42, 32);
      cone.translate(0, 0.21, 0);
      const c = inked(cone, '#9fe0f5', '#7fb8f2', '#2e6fa8', { yMax: 0.42 });
      const pom = inked(new THREE.SphereGeometry(0.06, 16, 12), '#ffe27a', '#f5b829', '#8a5a12');
      pom.position.y = 0.44;
      g.add(c, pom);
      g.rotation.z = 0.18;
      break;
    }
    case 'hat-mushroom': {
      const cap = new THREE.SphereGeometry(0.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2);
      cap.scale(1, 0.75, 1);
      const c = inked(cap, '#f2615a', '#d8443f', '#7a2420');
      g.add(c);
      const dot = new THREE.SphereGeometry(0.045, 12, 8);
      dot.scale(1, 0.4, 1);
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        const phi = i === 0 ? 0 : 0.75;
        const d = new THREE.Mesh(dot, createToonGloss({ top: '#fff8ee', shade: '#e8dccc', rim: 0.1 }));
        const n = new THREE.Vector3(Math.sin(phi) * Math.sin(a), Math.cos(phi), Math.sin(phi) * Math.cos(a));
        d.position.set(n.x * 0.3, n.y * 0.225, n.z * 0.3);
        d.lookAt(d.position.clone().multiplyScalar(2));
        d.rotateX(Math.PI / 2);
        g.add(d);
      }
      g.position.y = -0.03;
      break;
    }
    case 'hat-wizard': {
      const brim = inked(new THREE.CylinderGeometry(0.36, 0.36, 0.025, 40), '#6c5bd4', '#4a3aa8', '#231a5c');
      const cone = new THREE.ConeGeometry(0.2, 0.5, 32, 6);
      cone.translate(0, 0.25, 0);
      const pos = cone.getAttribute('position');
      for (let i = 0; i < pos.count; i += 1) {
        const y = pos.getY(i);
        pos.setX(i, pos.getX(i) + Math.pow(y / 0.5, 2.2) * 0.12);
      }
      cone.computeVertexNormals();
      const c = inked(cone, '#7d6be4', '#4a3aa8', '#231a5c', { yMax: 0.5 });
      const star = inked(new THREE.OctahedronGeometry(0.045), '#ffe27a', '#f5b829', '#8a5a12', { thickness: 0.008 });
      star.position.set(0.06, 0.24, 0.17);
      g.add(brim, c, star);
      break;
    }
    case 'hat-bobble': {
      // Winter: icy-blue knit with two cream stripes, a ribbed fold-up cuff and a big snowball pom-pom.
      const H = 0.265 * 1.3;
      const body = new THREE.SphereGeometry(0.262, 40, 32, 0, Math.PI * 2, 0, Math.PI / 2);
      body.deleteAttribute('uv');
      const bp = body.getAttribute('position');
      const colors = new Float32Array(bp.count * 3);
      const knit = new THREE.Color('#a4cdf4');
      const tip = new THREE.Color('#86b6ea');
      const cream = new THREE.Color('#fff6e6');
      const c = new THREE.Color();
      for (let i = 0; i < bp.count; i += 1) {
        const y = bp.getY(i) * 1.3;
        const t = y / H;
        // a soft slouch: the crown leans back a little
        bp.setXYZ(i, bp.getX(i), y, bp.getZ(i) - t * t * t * 0.06);
        const stripe = (t > 0.3 && t < 0.4) || (t > 0.52 && t < 0.6);
        c.copy(stripe ? cream : knit).lerp(tip, stripe ? 0 : THREE.MathUtils.smoothstep(t, 0.6, 1) * 0.8);
        colors.set([c.r, c.g, c.b], i * 3);
      }
      body.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      body.computeVertexNormals();
      const dome = inked(body, '#ffffff', '#f2f6fc', '#355f94', { yMax: H, vertexColors: true });
      // ribbed cuff
      const cuffGeo = new THREE.TorusGeometry(0.262, 0.052, 12, 64);
      cuffGeo.rotateX(Math.PI / 2);
      cuffGeo.scale(1, 1.25, 1);
      const cp = cuffGeo.getAttribute('position');
      for (let i = 0; i < cp.count; i += 1) {
        const x = cp.getX(i);
        const z = cp.getZ(i);
        const a = Math.atan2(z, x);
        const r = Math.hypot(x, z);
        const k = (r + 0.006 * Math.cos(a * 30)) / r;
        cp.setX(i, x * k);
        cp.setZ(i, z * k);
      }
      cuffGeo.computeVertexNormals();
      const cuff = inked(cuffGeo, '#8fbdee', '#74a6e0', '#355f94', { yMax: 0.07 });
      cuff.position.y = 0.035;
      // tiny cream snowflake knitted on the front
      const arms: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 3; i += 1) arms.push(new THREE.BoxGeometry(0.075, 0.013, 0.008).rotateZ((i * Math.PI) / 3));
      const flake = new THREE.Mesh(mergeGeometries(arms)!, createToonGloss({ top: '#fffaf0', bottom: '#f4ecdc', rim: 0.1, spec: 0.1 }));
      flake.position.set(0, 0.165, 0.247);
      flake.rotation.x = -0.32;
      const pom = inked(fluff(0.092, 3, 0.09), '#ffffff', '#e6edf8', '#5a7aa6', { yMax: 0.2 });
      pom.position.set(0, H - 0.01, -0.07);
      g.add(dome, cuff, flake, pom);
      g.position.y = -0.045;
      break;
    }
    case 'hat-earmuffs': {
      // Winter: two cloud muffs on the sides of the head, the band wrapped behind it (never through a crown).
      const head = HEAD[stage] ?? HEAD[2]!;
      const frame = headFrame(stage);
      const k = head.rx / 0.5;
      const y = -head.drop + 0.06 * k;
      const side = head.rx * 0.97 + 0.045 * k;
      for (const sgn of [-1, 1]) {
        const muff = new THREE.Group();
        const cloud: THREE.BufferGeometry[] = [];
        for (const [dx, dy, dz, r] of [
          [0, 0, 0, 0.13],
          [0.02, 0.085, 0.05, 0.075],
          [0.02, 0.07, -0.07, 0.07],
          [0.02, -0.08, 0.06, 0.07],
          [0.02, -0.075, -0.06, 0.068],
        ] as [number, number, number, number][]) {
          const f = fluff(r * k, 7 + dy * 50 + dz * 30, 0.07);
          f.scale(0.62, 1, 1);
          f.translate(dx * k, dy * k, dz * k);
          cloud.push(f);
        }
        const puff = inked(mergeGeometries(cloud)!, '#ffffff', '#e4ebf7', '#4a6290', { yMax: 0.2 * k });
        // a soft lilac cup between the head and the cloud
        const cup = inked(new THREE.CylinderGeometry(0.095 * k, 0.105 * k, 0.05 * k, 24).rotateZ(Math.PI / 2), '#c9b8f2', '#b3a0ea', '#4a4a8a', { yMax: 0.1 });
        cup.position.x = -sgn * 0.03 * k;
        muff.add(cup, puff);
        muff.position.set(sgn * side, y, -head.z);
        frame.add(muff);
      }
      // the band: a half ring around the back of the head, dipping a little so it hugs the nape
      const band = new THREE.TorusGeometry(side - 0.02 * k, 0.024 * k, 10, 40, Math.PI);
      band.rotateX(-Math.PI / 2 - 0.42);
      const bandMesh = inked(band, '#c9b8f2', '#b3a0ea', '#4a4a8a', { yMax: 0.1, thickness: 0.01 });
      bandMesh.position.set(0, y + 0.01, -head.z);
      frame.add(bandMesh);
      g.add(frame);
      break;
    }
    case 'hat-blossom': {
      // Spring: a twig ring of cherry blossoms (five notched pale-pink petals round a rosy eye), fresh leaves and buds.
      const ringGeo = new THREE.TorusGeometry(0.25, 0.021, 8, 48).rotateX(Math.PI / 2);
      const twig = new THREE.Color('#9a6a43');
      const twigDark = new THREE.Color('#7a4e2c');
      shade(ringGeo, (x, _y, z) => twig.clone().lerp(twigDark, 0.5 + 0.5 * Math.sin(Math.atan2(z, x) * 9)));
      g.add(inked(ringGeo, '#ffffff', '#ffffff', '#4a2e1a', { vertexColors: true, thickness: 0.012 }));
      const blossom = (r: number) => {
        const geo = puffyFlowerGeometry(r, r * 0.3, 5, 0.6, 6, 3);
        const eye = new THREE.Color('#f27aa2');
        const petal = new THREE.Color('#ffdbe6');
        const tip = new THREE.Color('#f7a9c4');
        return shade(geo, (x, y) => {
          const d = Math.hypot(x, y) / r;
          return d < 0.3 ? eye.clone().lerp(petal, THREE.MathUtils.smoothstep(d, 0.18, 0.3)) : petal.clone().lerp(tip, THREE.MathUtils.smoothstep(d, 0.72, 1) * 0.6);
        });
      };
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2 + 0.2;
        const r = i % 2 ? 0.064 : 0.078;
        const f = inked(blossom(r), '#ffffff', '#ffffff', '#b0587a', { vertexColors: true, thickness: 0.009 });
        f.position.set(Math.sin(a) * 0.25, 0.03, Math.cos(a) * 0.25);
        f.lookAt(Math.sin(a) * 2, 0.7, Math.cos(a) * 2);
        f.rotateZ(i * 0.9);
        g.add(f);
      }
      // leaves and buds between the blossoms (one mesh each, vertex-coloured)
      const leaves: THREE.BufferGeometry[] = [];
      const buds: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 7; i += 1) {
        const a = ((i + 0.5) / 7) * Math.PI * 2 + 0.2;
        const leaf = new THREE.SphereGeometry(1, 10, 6).scale(0.026, 0.052, 0.01).translate(0, 0.045, 0).rotateZ(0.9 * (i % 2 ? 1 : -1)).rotateY(a);
        leaf.translate(Math.sin(a) * 0.26, 0.0, Math.cos(a) * 0.26);
        leaves.push(leaf);
        if (i % 3 === 0) buds.push(new THREE.SphereGeometry(0.022, 10, 8).scale(1, 1.2, 1).translate(Math.sin(a + 0.25) * 0.27, 0.04, Math.cos(a + 0.25) * 0.27));
      }
      g.add(inked(mergeGeometries(leaves)!, '#a8dc78', '#6fae4a', '#2f5e2a', { thickness: 0.008 }));
      g.add(inked(mergeGeometries(buds)!, '#ffb3cb', '#f27aa2', '#a03a5c', { thickness: 0.008 }));
      break;
    }
    case 'hat-visor': {
      // Summer: a minty striped band round the head, a sunny brim over the eyes and a lemon slice on the front. It sits
      // level round the head on every form (in plain head space, like the earmuffs), below any crown.
      const head = HEAD[stage] ?? HEAD[2]!;
      const frame = headFrame(stage);
      const y = -head.drop * 0.3;
      const R = headRadiusAt(stage, y) + 0.03 * (head.rx / 0.5);
      const band = new THREE.TorusGeometry(R, 0.03, 10, 64).rotateX(Math.PI / 2).scale(1, 1.55, 1);
      const mint = new THREE.Color('#9fe6c8');
      const cream = new THREE.Color('#fff8ec');
      shade(band, (x, _y, z) => (Math.cos(Math.atan2(z, x) * 14) > 0.35 ? cream : mint).clone());
      const bandMesh = inked(band, '#ffffff', '#f2f6f2', '#2e7a5c', { vertexColors: true, yMax: 0.1, thickness: 0.011 });
      bandMesh.position.set(0, y, -head.z);
      frame.add(bandMesh);
      // the brim: a crescent over the front, tilted down a little
      const shape = new THREE.Shape();
      const a0 = -1.05;
      const a1 = 1.05;
      const outer = R + 0.15 * (head.rx / 0.5);
      shape.absarc(0, 0, outer, a0, a1, false);
      shape.absarc(0, 0, R - 0.01, a1, a0, true);
      const brimGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 2, curveSegments: 24 });
      brimGeo.deleteAttribute('uv');
      // lay it flat facing forward (+z), front edge dipping
      brimGeo.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
      const bp = brimGeo.getAttribute('position');
      for (let i = 0; i < bp.count; i += 1) {
        const fz = bp.getZ(i);
        bp.setY(i, bp.getY(i) - Math.max(0, fz - R) * 0.22);
      }
      brimGeo.computeVertexNormals();
      const brim = inked(brimGeo, '#ffe27a', '#f5c23a', '#9a6a12', { yMax: 0.05, thickness: 0.012 });
      brim.position.set(0, y - 0.028, -head.z);
      frame.add(brim);
      // a lemon slice on the band's front
      const slice = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 28).rotateX(Math.PI / 2);
      const rind = new THREE.Color('#ffd23f');
      const flesh = new THREE.Color('#fff3a8');
      const pith = new THREE.Color('#fffbe6');
      shade(slice, (x, sy) => {
        const d = Math.hypot(x, sy) / 0.07;
        if (d > 0.82) return rind.clone();
        if (d > 0.72) return pith.clone();
        const a = Math.atan2(sy, x);
        return Math.abs(Math.sin(a * 3)) < 0.12 || d < 0.12 ? pith.clone() : flesh.clone();
      });
      const lemon = inked(slice, '#ffffff', '#ffffff', '#9a7a12', { vertexColors: true, thickness: 0.008 });
      lemon.position.set(0, y + 0.03, -head.z + R + 0.028);
      lemon.rotation.x = -0.18;
      frame.add(lemon);
      g.add(frame);
      break;
    }
    case 'hat-acorn': {
      // Autumn: a snug acorn cup — a low dome of overlapping scales, a rolled rim, a curly stem and an oak leaf.
      const dome = new THREE.SphereGeometry(0.27, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
      dome.scale(1, 0.66, 1);
      dome.deleteAttribute('uv');
      const light = new THREE.Color('#c9925c');
      const dark = new THREE.Color('#8a5a32');
      shade(dome, (x, y, z) => {
        const a = Math.atan2(z, x);
        const v = y / (0.27 * 0.66);
        // diamond scales: two sets of slanted rows; a little darker toward the top
        const s1 = Math.abs(Math.sin(a * 9 + v * 9));
        const s2 = Math.abs(Math.sin(a * 9 - v * 9));
        const line = Math.min(s1, s2);
        return light.clone().lerp(dark, THREE.MathUtils.clamp(0.75 - line * 1.4, 0, 1) * 0.7 + v * 0.2);
      });
      g.add(inked(dome, '#ffffff', '#ffffff', '#5a3418', { vertexColors: true, yMax: 0.18 }));
      const rim = new THREE.TorusGeometry(0.268, 0.034, 10, 56).rotateX(Math.PI / 2).scale(1, 0.8, 1);
      const rimMesh = inked(rim, '#ddb07c', '#b07a4a', '#5a3418', { yMax: 0.04, thickness: 0.012 });
      rimMesh.position.y = 0.004;
      g.add(rimMesh);
      const stem = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(0.005, 0.22, 0.005), new THREE.Vector3(0.04, 0.255, 0.01), new THREE.Vector3(0.075, 0.245, 0.01)]),
        10,
        0.017,
        8,
      );
      g.add(inked(stem, '#8a5a32', '#6e4426', '#3e2412', { thickness: 0.01 }));
      const leafGeo = new THREE.SphereGeometry(1, 14, 8).scale(0.055, 0.012, 0.03);
      leafGeo.translate(0.055, 0, 0);
      const lp = leafGeo.getAttribute('position');
      for (let i = 0; i < lp.count; i += 1) {
        // gentle oak lobes along its edges
        const x = lp.getX(i);
        const z = lp.getZ(i);
        lp.setZ(i, z * (1 + 0.22 * Math.sin(x * 120)));
      }
      leafGeo.computeVertexNormals();
      const leaf = inked(leafGeo, '#f6a55a', '#e07a35', '#7a3a12', { thickness: 0.008 });
      leaf.position.set(0.02, 0.175, 0.02);
      leaf.rotation.set(0.25, -0.5, 0.35);
      g.add(leaf);
      g.position.y = -0.03;
      break;
    }
    // ---------------------------------------------------------------- (b11) the Supporter pack's hats
    // Each sits on the head like the beanie or the acorn cap (a low dome or a small piece on top, nothing below the
    // brow), a few meshes with one ink each, so every form wears it by STAGE_SCALE and its crowned forms' tilted seat.
    case 'hat-strawberry': {
      // A berry-red knit dome a touch taller than the beanie, yellow seed dots, a ribbed leaf-green cuff, and a leafy
      // calyx with a stalk on top.
      const R = 0.262;
      const SY = 1.1;
      const domeGeo = new THREE.SphereGeometry(R, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, SY, 1);
      domeGeo.deleteAttribute('uv');
      g.add(inked(domeGeo, '#ff7a72', '#e2474a', '#8a2430', { yMax: R * SY }));
      // seeds: three rings between the cuff and the calyx, each a little flattened lens on the dome
      const seeds: THREE.BufferGeometry[] = [];
      [
        [0.5, 6, 0],
        [0.78, 9, 0.3],
        [1.04, 12, 0.1],
      ].forEach(([phi, n, off]) => {
        for (let i = 0; i < n!; i += 1) {
          const a = ((i + off!) / n!) * Math.PI * 2;
          const p = new THREE.Vector3(Math.sin(phi!) * Math.sin(a) * R, Math.cos(phi!) * R * SY, Math.sin(phi!) * Math.cos(a) * R);
          const nrm = new THREE.Vector3(Math.sin(phi!) * Math.sin(a), Math.cos(phi!) / SY, Math.sin(phi!) * Math.cos(a)).normalize();
          seeds.push(onSurface(new THREE.SphereGeometry(0.016, 6, 4).scale(0.75, 1.15, 0.4), p.addScaledVector(nrm, 0.004), nrm, a));
        }
      });
      g.add(new THREE.Mesh(merged(seeds), createToonGloss({ top: '#fff2a0', bottom: '#f5c84a', rim: 0.1, spec: 0.2 })));
      // ribbed cuff
      const cuffGeo = new THREE.TorusGeometry(R, 0.05, 12, 60).rotateX(Math.PI / 2).scale(1, 1.2, 1);
      const cp = cuffGeo.getAttribute('position');
      for (let i = 0; i < cp.count; i += 1) {
        const x = cp.getX(i);
        const z = cp.getZ(i);
        const r = Math.hypot(x, z);
        const k = (r + 0.006 * Math.cos(Math.atan2(z, x) * 28)) / r;
        cp.setX(i, x * k);
        cp.setZ(i, z * k);
      }
      cuffGeo.computeVertexNormals();
      const cuff = inked(cuffGeo, '#8fd36a', '#5fa046', '#2f5e2a', { yMax: 0.07 });
      cuff.position.y = 0.035;
      g.add(cuff);
      // calyx: five drooping leaves round a short curly stalk
      const top = R * SY;
      const calyx: THREE.BufferGeometry[] = [];
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        calyx.push(new THREE.SphereGeometry(1, 10, 6).scale(0.032, 0.011, 0.07).translate(0, 0, 0.055).rotateX(0.32).rotateY(a).translate(0, top - 0.008, 0));
      }
      calyx.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, top - 0.01, 0), new THREE.Vector3(0.005, top + 0.04, 0), new THREE.Vector3(0.03, top + 0.07, 0.005)]), 8, 0.014, 8));
      g.add(inked(merged(calyx), '#9ee072', '#5fa046', '#2f5e2a', { yMax: top + 0.07, thickness: 0.011 }));
      g.position.y = -0.04;
      break;
    }
    case 'hat-moth': {
      // A fuzzy cream moth perched on top, facing forward, its butter wings open in a shallow V (amber eye-spots), a
      // warm gold tail like a tiny lantern and two feathery antennae. (Built small, then grown by K to read on a phone.)
      const K = 1.35;
      const wingGeo = (len: number, wid: number, rear: boolean) => {
        const w = new THREE.SphereGeometry(1, 16, 8).scale(len, 0.012, wid);
        w.deleteAttribute('uv');
        const butter = new THREE.Color('#ffe9a8');
        const edge = new THREE.Color('#fff8e2');
        const spot = new THREE.Color('#ffa65a');
        const eye = new THREE.Color('#fff4d6');
        shade(w, (x, _y, z) => {
          const u = x / len;
          const v = z / wid;
          const d = Math.hypot(u - 0.52, v * 0.9);
          if (d < 0.13) return eye.clone();
          if (d < 0.27) return spot.clone();
          return butter.clone().lerp(edge, THREE.MathUtils.smoothstep(Math.hypot(u, v), 0.75, 1) * (rear ? 0.4 : 0.8));
        });
        // the wing grows out from the body (its root at x 0)
        return w.translate(len * 0.92, 0, 0);
      };
      const wings: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) {
        const fore = wingGeo(0.088, 0.06, false).rotateY(s > 0 ? -0.38 : Math.PI + 0.38).rotateZ(s * 0.32);
        const hind = wingGeo(0.066, 0.05, true).rotateY(s > 0 ? 0.42 : Math.PI - 0.42).rotateZ(s * 0.22);
        wings.push(fore.translate(0, 0.06, 0.02), hind.translate(0, 0.05, -0.02));
      }
      g.add(inked(merged(wings).scale(K, K, K), '#ffffff', '#ffffff', '#9a6a2a', { vertexColors: true, thickness: 0.011 }));
      // the body: thorax, a round head in front, and the abdomen behind with its gold lantern tail
      const body = [fluff(0.05, 2, 0.12).scale(1, 0.9, 1.05).translate(0, 0.07, 0.01), fluff(0.045, 5, 0.12).scale(0.85, 0.8, 1.55).translate(0, 0.06, -0.075), new THREE.SphereGeometry(0.034, 14, 10).translate(0, 0.085, 0.065)];
      const bodyGeo = merged(body);
      const cream = new THREE.Color('#fff4de');
      const gold = new THREE.Color('#ffc24a');
      shade(bodyGeo, (_x, _y, z) => cream.clone().lerp(gold, THREE.MathUtils.smoothstep(-z, 0.08, 0.135)));
      g.add(inked(bodyGeo.scale(K, K, K), '#ffffff', '#f2e6d0', '#8a6a3a', { vertexColors: true, yMax: 0.12 * K, thickness: 0.011 }));
      // two dark eyes
      const eyes = merged([new THREE.SphereGeometry(0.009, 8, 6).translate(-0.018, 0.093, 0.093), new THREE.SphereGeometry(0.009, 8, 6).translate(0.018, 0.093, 0.093)]);
      g.add(new THREE.Mesh(eyes.scale(K, K, K), createToonGloss({ top: '#3a2a2a', rim: 0.05, spec: 0.6 })));
      // feathery antennae: curled stalks with soft tufts
      const ant: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) {
        ant.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.012, 0.11, 0.075), new THREE.Vector3(s * 0.03, 0.16, 0.09), new THREE.Vector3(s * 0.065, 0.19, 0.075)]), 8, 0.006, 6));
        ant.push(new THREE.SphereGeometry(0.016, 8, 6).scale(1.3, 0.7, 0.8).translate(s * 0.07, 0.19, 0.072));
      }
      g.add(inked(merged(ant).scale(K, K, K), '#b07a4a', '#8a5a36', '#4a2e1a', { yMax: 0.2 * K, thickness: 0.008 }));
      g.position.y = -0.03;
      break;
    }
    case 'hat-snail': {
      // A low caramel shell cap with a cream spiral ridge winding to a curled tip, a cream lip round its rim, and two
      // little eye-stalks peeking out at the front.
      const R = 0.265;
      const H = R * 0.7;
      const domeGeo = new THREE.SphereGeometry(R, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1);
      domeGeo.deleteAttribute('uv');
      const caramel = new THREE.Color('#e3a566');
      const deep = new THREE.Color('#c27f45');
      const pale = new THREE.Color('#f2c48a');
      shade(domeGeo, (x, y, z) => {
        // spiral bands seen from above: the angle and the distance from the axis wind together
        const t = Math.atan2(x, z) / (Math.PI * 2) + Math.hypot(x, z) / (R * 0.4);
        const band = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
        return caramel.clone().lerp(deep, band * 0.55).lerp(pale, THREE.MathUtils.smoothstep(y / H, 0.75, 1) * 0.5);
      });
      g.add(inked(domeGeo, '#ffffff', '#ffffff', '#6e3e1a', { vertexColors: true, yMax: H }));
      // the ridge: a spiral on the dome from the rim to the tip (two and a half turns)
      const pts: THREE.Vector3[] = [];
      const turns = 2.4;
      for (let i = 0; i <= 60; i += 1) {
        const t = i / 60;
        const rho = R * 0.9 * (1 - t) + 0.012;
        const a = t * turns * Math.PI * 2 + 0.6;
        const y = H * Math.sqrt(Math.max(0, 1 - (rho / R) ** 2)) + 0.008;
        pts.push(new THREE.Vector3(Math.sin(a) * rho, y, Math.cos(a) * rho));
      }
      const ridge = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.017, 8);
      g.add(inked(merged([ridge, new THREE.SphereGeometry(0.03, 12, 8).translate(0, H + 0.012, 0)]), '#fff6e2', '#f0dcb8', '#6e3e1a', { yMax: H, thickness: 0.011 }));
      // the lip
      const lip = inked(new THREE.TorusGeometry(R, 0.03, 10, 56).rotateX(Math.PI / 2).scale(1, 0.85, 1), '#fff3dc', '#ead6b4', '#6e3e1a', { yMax: 0.04, thickness: 0.011 });
      lip.position.y = 0.012;
      g.add(lip);
      // eye-stalks at the front, leaning out and up
      const stalks: THREE.BufferGeometry[] = [];
      for (const s of [-1, 1]) {
        const base = new THREE.Vector3(s * 0.07, 0.03, R * 0.93);
        const tip = new THREE.Vector3(s * 0.11, 0.14, R * 1.02);
        stalks.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([base, base.clone().lerp(tip, 0.5).add(new THREE.Vector3(0, 0.01, 0.02)), tip]), 8, 0.012, 8));
        stalks.push(new THREE.SphereGeometry(0.024, 12, 8).translate(tip.x, tip.y + 0.012, tip.z));
      }
      g.add(inked(merged(stalks), '#d6e2b0', '#b2c488', '#4f5e2a', { yMax: 0.16, thickness: 0.01 }));
      g.position.y = -0.03;
      break;
    }
    case 'hat-cloud': {
      // A plump cloud worn like a beret, tilted to one side, three little puffs on top and a sunny pin on its side.
      const base = fluff(0.27, 11, 0.08).scale(1, 0.34, 1);
      const puffs = [fluff(0.11, 4, 0.1).translate(-0.06, 0.085, 0.02), fluff(0.09, 8, 0.1).translate(0.07, 0.075, -0.03), fluff(0.07, 13, 0.1).translate(0.0, 0.12, -0.05)];
      g.add(inked(merged([base, ...puffs]), '#ffffff', '#e2e9f6', '#4a6290', { yMax: 0.16 }));
      // the sun pin: a disc and eight short rays, on the right of the front
      const sun: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.042, 0.042, 0.018, 20).rotateX(Math.PI / 2)];
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        sun.push(new THREE.ConeGeometry(0.014, 0.03, 6).translate(0, 0.058, 0).rotateZ(a));
      }
      const pin = inked(merged(sun), '#ffe680', '#f5b829', '#9a6a12', { yMax: 0.07, thickness: 0.009 });
      pin.position.set(0.16, 0.035, 0.2);
      pin.rotation.set(-0.15, 0.6, 0);
      g.add(pin);
      g.rotation.set(-0.06, 0, -0.2);
      g.position.set(-0.02, -0.005, 0);
      break;
    }
    case 'hat-sprout': {
      // A little terracotta pot with a rolled rim, dark soil and a two-leaf seedling growing out of it.
      const potGeo = new THREE.LatheGeometry(
        [
          [0.0, 0.0],
          [0.16, 0.0],
          [0.172, 0.012],
          [0.2, 0.15],
          [0.232, 0.152],
          [0.242, 0.17],
          [0.24, 0.215],
          [0.225, 0.226],
          [0.205, 0.22],
          [0.2, 0.2],
        ].map(([r, y]) => new THREE.Vector2(r!, y!)),
        40,
      );
      potGeo.deleteAttribute('uv');
      potGeo.computeVertexNormals();
      const clay = new THREE.Color('#ee9466');
      const clayDeep = new THREE.Color('#c96a44');
      const rim = new THREE.Color('#f6a776');
      shade(potGeo, (_x, y) => (y > 0.148 ? rim.clone() : clayDeep.clone().lerp(clay, THREE.MathUtils.smoothstep(y, 0.0, 0.14))));
      g.add(inked(potGeo, '#ffffff', '#ffffff', '#7a3a22', { vertexColors: true, yMax: 0.23 }));
      const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.012, 32).translate(0, 0.205, 0), createToonGloss({ top: '#8a5c3c', bottom: '#6a4228', rim: 0.08, spec: 0.1 }));
      g.add(soil);
      // the seedling: a gently bent stem and two round leaves opening upward
      const sprout: THREE.BufferGeometry[] = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0.01, 0.27, 0.005), new THREE.Vector3(-0.005, 0.33, 0)]), 10, 0.014, 8)];
      for (const s of [-1, 1]) {
        const leafGeo = new THREE.SphereGeometry(1, 14, 8).scale(0.075, 0.014, 0.05).translate(0.07, 0, 0);
        leafGeo.rotateZ(0.55).rotateY(s > 0 ? -0.15 : Math.PI + 0.15);
        sprout.push(leafGeo.translate(0, 0.33, 0));
      }
      g.add(inked(merged(sprout), '#a8e878', '#5fb04a', '#2f5e2a', { yMax: 0.38, thickness: 0.011 }));
      g.position.y = -0.03;
      break;
    }
    case 'hat-captain': {
      // A navy peaked cap: a soft crown, a deep-navy band with a little gold star map (five stars and the lines
      // between them), a glossy peak over the brow and a gold cord, and a gold star on the front.
      const crownGeo = new THREE.LatheGeometry(
        [
          [0.24, 0.0],
          [0.244, 0.06],
          [0.262, 0.11],
          [0.282, 0.15],
          [0.272, 0.172],
          [0.22, 0.19],
          [0.13, 0.198],
          [0.0, 0.2],
        ].map(([r, y]) => new THREE.Vector2(r!, y!)),
        44,
      );
      crownGeo.deleteAttribute('uv');
      crownGeo.computeVertexNormals();
      g.add(inked(crownGeo, '#5266b0', '#34457f', '#141c3a', { yMax: 0.2 }));
      const bandGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.062, 44, 1, true);
      bandGeo.deleteAttribute('uv');
      const band = inked(bandGeo, '#26346a', '#1c2850', '#0c1430', { yMax: 0.07, thickness: 0.011 });
      band.position.y = 0.035;
      g.add(band);
      // the peak: a crescent over the front, tilted down a little
      const shape = new THREE.Shape();
      shape.absarc(0, 0, 0.36, -0.95, 0.95, false);
      shape.absarc(0, 0, 0.235, 0.95, -0.95, true);
      const peakGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.008, bevelSegments: 2, curveSegments: 20 });
      peakGeo.deleteAttribute('uv');
      peakGeo.rotateX(-Math.PI / 2).rotateY(-Math.PI / 2);
      const pp = peakGeo.getAttribute('position');
      for (let i = 0; i < pp.count; i += 1) pp.setY(i, pp.getY(i) - Math.max(0, pp.getZ(i) - 0.24) * 0.3);
      peakGeo.computeVertexNormals();
      const peak = inked(peakGeo, '#2a3866', '#1a2448', '#0c1430', { yMax: 0.03, thickness: 0.011 });
      peak.position.y = 0.004;
      g.add(peak);
      // gold: the star map on the band's front, the cord above the peak, the star on the crown
      const gold: THREE.BufferGeometry[] = [];
      const R = 0.258;
      const stars: [number, number][] = [
        [-0.62, 0.05],
        [-0.33, 0.036],
        [-0.05, 0.054],
        [0.24, 0.034],
        [0.52, 0.05],
      ];
      const onBand = ([a, y]: [number, number]) => new THREE.Vector3(Math.sin(a) * R, y, Math.cos(a) * R);
      stars.forEach((s, i) => {
        const p = onBand(s);
        gold.push(onSurface(new THREE.OctahedronGeometry(0.014, 0).scale(1, 1, 0.5), p, p.clone().setY(0).normalize(), 0.785));
        if (i > 0) gold.push(new THREE.TubeGeometry(new THREE.LineCurve3(onBand(stars[i - 1]!).multiplyScalar(0.995), p.clone().multiplyScalar(0.995)), 2, 0.0035, 4));
      });
      gold.push(new THREE.TorusGeometry(0.255, 0.008, 6, 40, Math.PI * 0.9).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.05).translate(0, 0.014, 0));
      const emblem = new THREE.Shape();
      for (let i = 0; i < 10; i += 1) {
        const a = Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 === 0 ? 0.045 : 0.02;
        if (i === 0) emblem.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else emblem.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      const starGeo = new THREE.ExtrudeGeometry(emblem, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
      starGeo.deleteAttribute('uv');
      gold.push(at(starGeo, [0, 0.12, 0.276], [0.15, 0, 0]));
      g.add(inked(merged(gold), '#ffe27a', '#f0b52a', '#7a4e0a', { yMax: 0.15, thickness: 0.007 }));
      g.position.y = -0.035;
      break;
    }
    default:
      return null;
  }
  g.scale.setScalar(STAGE_SCALE[stage] ?? 1);
  return g;
}
