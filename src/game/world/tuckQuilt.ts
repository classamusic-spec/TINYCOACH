/**
 * The tuck-in quilt (b6 care; the review: "tuck-in has no prop"). While Mallow sleeps on the island (tucked in, its
 * bedtime, a Watch-mode nap) a little patchwork quilt is pulled up to its chin, and taken away when it wakes.
 *
 * - **Kit look:** one merged, vertex-coloured mesh with its ink baked in as an inside-out hull (careProps.ts's kit and
 *   material): puffy lavender and rose patches, a scalloped cream cuff (a row of petals) under the chin and a small
 *   yellow moon on the front. One draw while shown (no shadow pass: Mallow's own shadow covers it), none otherwise;
 *   about 2,400 triangles with the hull (measured: the heaviest phone state tucked in, in Watch, 295.3k of 300k).
 * - **It fits each form:** the quilt is made from the form itself (`fitQuilt`): its top sits under the face's lowest
 *   point (the mouth's dip or the blush), and every row stands clear of the body, the arms at rest and anything else
 *   below that height, by the form's ink plus a gap; the cloth hangs straight down from the widest part above (no
 *   cloth clings to a waist) and flares a little on the grass. It is a child of the body, so it breathes and leans
 *   with the sleeping pose. Made ahead for each form (1.5 s into a calm moment after the form appears; a few ms, its
 *   ink drawn straight from the grids) and drawn once with no colour or depth so its buffers are on the GPU, or made at
 *   the first tuck-in if that comes sooner; kept until the form changes. (Made at the tuck-in itself, and uploaded at
 *   its first draw, it cost a 40–60 ms frame at 4× CPU; made ahead, none was measured.)
 * - **In and out:** it is pulled up from the grass (0.75 s, a soft overshoot); on waking it slumps back down and is
 *   gone in 0.45 s (a few petals puff up), before the wake clip's stretch lifts the arms. Reduced motion: it fades in
 *   (0.4 s) and out (0.3 s) where it rests, without moving. On load (Mallow already asleep) it is simply there.
 * Diagnostics: `info()` (WorldCanvas `__THREE_GAME_DIAGNOSTICS__.quilt`). No per-frame allocation.
 */
import * as THREE from 'three';
import type { PetRig } from '@/game/pet/PetRig';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INK, inkHull, propMaterial } from './careProps';

/** Seconds it takes to pull the quilt up, and to take it away (reduced motion: the fades). */
export const QUILT_IN = 0.75;
export const QUILT_OUT = 0.45;
export const QUILT_FADE_IN = 0.4;
export const QUILT_FADE_OUT = 0.3;
/** Seconds of calm after a form appears before its quilt is made ahead of the first tuck-in. */
export const QUILT_AHEAD = 1.5;
/** Space left under the face's lowest point (local units, before the stage scale). */
export const QUILT_FACE_GAP = 0.035;
/** The gap between the quilt's inside and anything of the form, beyond the form's own ink. */
export const QUILT_GAP = 0.03;
/** The quilt's own ink (local units, at a form of size 1): about Mallow's line seen beside it. */
export const QUILT_INK = 0.02;
/** Patches round the quilt and up it. */
const PATCHES_AROUND = 8;
const PATCHES_UP = 3;
/** Grid: segments round, rows up (per patch), segments round the cuff. */
const SEG = PATCHES_AROUND * 4;
/** Where the grid starts round (a seam, at the back): the front (+z) is the middle of a patch, where the moon sits. */
const A0 = Math.PI - Math.PI / PATCHES_AROUND;
const ROWS_PER_PATCH = 3;
const CUFF_SEG = 40;
const CUFF_TUBE = 5;
const PATCH_A = new THREE.Color('#ab9df2');
const PATCH_B = new THREE.Color('#f5b4cb');
const CUFF = new THREE.Color('#fff4e2');
const CUFF_SHADE = new THREE.Color('#f3d2dc');
const MOON = new THREE.Color('#ffd76a');

export type QuiltState = 'off' | 'in' | 'on' | 'out';

/** How a form wears the quilt (local units of its body group, origin at the feet). */
export interface QuiltFit {
  /** The shell's top (the cuff's middle) and the cuff tube's radius. */
  top: number;
  cuff: number;
  /** The shell's radius at each row, bottom (on the grass) to top. */
  rows: { y: number; r: number }[];
  /** The least radius each row needs (anything of the form there, plus its ink and the gap). */
  need: number[];
  /** The form's widest ink (uThickness) and the gap used. */
  ink: number;
  /** How big the form is (its widest body radius / 0.5): sizes the puff, the cuff and the ink. */
  size: number;
}

const tmpV = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpInv = new THREE.Matrix4();
const tmpE = new THREE.Euler();
const tmpQ = new THREE.Quaternion();

/** Every vertex (x, y, z in the body group's frame) of the form's parts below `maxY`, the arms at rest. */
function formPoints(pet: PetRig, maxY: number, visit: (x: number, y: number, z: number) => void): void {
  const bg = pet.bodyGroup;
  bg.updateWorldMatrix(true, true);
  tmpInv.copy(bg.matrixWorld).invert();
  const rest = pet.armRestAngle;
  bg.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.geometry || /-ink$/.test(m.name) || m.name === 'care-quilt') return;
    // the face's stickers sit on the skin above the quilt's top; the arms are taken at rest (the pose asleep)
    let face = false;
    for (let p: THREE.Object3D | null = m; p && p !== bg; p = p.parent) if (p === pet.faceGroup) face = true;
    if (face) return;
    const arm = m.name === 'armL' || m.name === 'armR';
    if (arm && m.parent) {
      // the arm pivot at rest: no forward swing, out by the rest angle (left −, right +; PetRig's apply transforms)
      const side = m.name === 'armL' ? -1 : 1;
      tmpE.set(0, 0, side * rest);
      tmpQ.setFromEuler(tmpE);
      tmpM.compose(m.parent.position, tmpQ, m.parent.scale).multiply(m.matrix);
    } else {
      tmpM.multiplyMatrices(tmpInv, m.matrixWorld);
    }
    const pos = m.geometry.getAttribute('position');
    if (!pos) return;
    for (let i = 0; i < pos.count; i += 1) {
      tmpV.fromBufferAttribute(pos, i).applyMatrix4(tmpM);
      if (tmpV.y <= maxY) visit(tmpV.x, tmpV.y, tmpV.z);
    }
  });
}

/** The widest ink the form's body or arms wear (the outline material's push, local units). */
function formInk(pet: PetRig): number {
  let ink = pet.inkWeight;
  pet.bodyGroup.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !/^(body|armL|armR)-ink$/.test(m.name)) return;
    const u = (m.material as THREE.ShaderMaterial).uniforms?.uThickness?.value;
    if (typeof u === 'number' && Number.isFinite(u)) ink = Math.max(ink, u);
  });
  return ink;
}

/**
 * How this form wears the quilt: its top under the face, each row clear of everything of the form at that height
 * (and a little above or below it), hanging straight down from the widest part above, a little flare on the grass.
 */
export function fitQuilt(pet: PetRig, rowsPerPatch = ROWS_PER_PATCH): QuiltFit {
  let maxR = 0;
  for (let y = 0; y <= pet.body.height; y += pet.body.height / 60) maxR = Math.max(maxR, pet.body.radiusAt(y));
  const size = Math.max(0.6, maxR / 0.5);
  const cuff = 0.042 * size;
  const ink = formInk(pet);
  const gap = ink + QUILT_GAP;
  // the cuff's top stays under the face's lowest point
  const top = pet.faceBottom - QUILT_FACE_GAP - cuff * 0.75;
  const n = PATCHES_UP * rowsPerPatch;
  const y0 = 0.012;
  const ys = Array.from({ length: n + 1 }, (_, j) => y0 + ((top - y0) * j) / n);
  const band = ((top - y0) / n) * 0.75;
  const need = ys.map(() => 0);
  // the top row answers for the cuff too (it reaches a tube's width above and below the shell's top)
  const reach = top + cuff * 1.1;
  formPoints(pet, reach, (x, y, z) => {
    const r = Math.hypot(x, z);
    for (let j = 0; j <= n; j += 1) {
      const lo = ys[j]! - band - (j === n ? cuff * 1.1 : 0);
      const hi = ys[j]! + band + (j === n ? cuff * 1.1 : 0);
      if (y >= lo && y <= hi && r > need[j]!) need[j] = r;
    }
  });
  for (let j = 0; j <= n; j += 1) need[j] = need[j]! + gap;
  // the cloth hangs from the widest part above it, falling a little wider toward the grass (a bell, not a drum)
  const rows = ys.map((y, j) => {
    let r = need[j]!;
    for (let k = j; k <= n; k += 1) r = Math.max(r, need[k]!);
    return { y, r: r * (1 + 0.08 * Math.pow(1 - j / n, 1.3)) };
  });
  rows[0]!.r *= 1.12;
  if (rows[1]) rows[1].r *= 1.04;
  return { top, cuff, rows, need, ink, size };
}

/** The shell's radius at height y (between the fitted rows). */
function radiusOn(fit: QuiltFit, y: number): number {
  const rows = fit.rows;
  if (y <= rows[0]!.y) return rows[0]!.r;
  for (let j = 1; j < rows.length; j += 1) {
    const a = rows[j - 1]!;
    const b = rows[j]!;
    if (y <= b.y) return a.r + ((b.r - a.r) * (y - a.y)) / (b.y - a.y);
  }
  return rows[rows.length - 1]!.r;
}

/**
 * The quilt's geometry for a fit: the shell (puffy patches in a checker, a touch darker toward the grass, front = +z),
 * the scalloped cuff and the moon, merged with their ink. The body first; `bodyCount` vertices draw it alone.
 */
export function buildQuilt(fit: QuiltFit): { geometry: THREE.BufferGeometry; bodyCount: number } {
  const n = fit.rows.length - 1;
  const y0 = fit.rows[0]!.y;
  const top = fit.top;
  const puff = 0.03 * fit.size;
  const fold = 0.045 * fit.size;
  // ---- the shell: a grid round and up; each patch puffs out between its seams
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= n; j += 1) {
    const y = y0 + ((top - y0) * j) / n;
    const v = (j / n) * PATCHES_UP;
    const fv = v - Math.floor(Math.min(v, PATCHES_UP - 1e-6));
    for (let i = 0; i <= SEG; i += 1) {
      const a = A0 + (i / SEG) * Math.PI * 2;
      const u = (i / SEG) * PATCHES_AROUND;
      const fu = u - Math.floor(u);
      // seams stay at the fitted radius, the middle of each patch puffs out; the bottom row lies on the grass; the
      // cloth falls in a few soft folds toward the grass (outward only: never closer to the body than the fit)
      const p = puff * Math.sin(Math.PI * fu) * Math.sin(Math.PI * Math.min(1, fv)) * (j === 0 ? 0 : 1);
      const f = fold * (0.5 + 0.5 * Math.sin(a * 5 + 0.9)) * Math.pow(1 - j / n, 1.6);
      const r = radiusOn(fit, y) + p + f;
      pos.push(Math.sin(a) * r, y, Math.cos(a) * r);
    }
  }
  const W = SEG + 1;
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < SEG; i += 1) {
      const a = j * W + i;
      idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W);
    }
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  shell.setIndex(idx);
  shell.computeVertexNormals();
  // the seam at a = 0/2π: average its two columns' normals so the front stays smooth
  const nor = shell.getAttribute('normal');
  for (let j = 0; j <= n; j += 1) {
    const a = j * W;
    const b = a + SEG;
    tmpV.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize();
    nor.setXYZ(a, tmpV.x, tmpV.y, tmpV.z);
    nor.setXYZ(b, tmpV.x, tmpV.y, tmpV.z);
  }
  // its ink straight from the grid (welding a merged copy, as the small props do, took most of the build's time)
  const ink = QUILT_INK * fit.size;
  const shellInk = gridHull(shell, ink);
  // per-patch colour: each triangle takes its patch's colour (crisp patches), darker toward the grass
  const flat = shell.toNonIndexed();
  shell.dispose();
  const fp = flat.getAttribute('position');
  const colors = new Float32Array(fp.count * 3);
  const c = new THREE.Color();
  for (let t = 0; t < fp.count; t += 3) {
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let k = 0; k < 3; k += 1) {
      cx += fp.getX(t + k) / 3;
      cy += fp.getY(t + k) / 3;
      cz += fp.getZ(t + k) / 3;
    }
    const ang = (((Math.atan2(cx, cz) - A0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const pu = Math.floor((ang / (Math.PI * 2)) * PATCHES_AROUND);
    const pv = Math.min(PATCHES_UP - 1, Math.floor(((cy - y0) / Math.max(1e-6, top - y0)) * PATCHES_UP));
    c.copy((pu + pv) % 2 === 0 ? PATCH_A : PATCH_B).multiplyScalar(0.84 + 0.16 * THREE.MathUtils.smoothstep(cy, y0, top));
    for (let k = 0; k < 3; k += 1) colors.set([c.r, c.g, c.b], (t + k) * 3);
  }
  flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // ---- the cuff: a rolled cream band round the top, scalloped like a ring of petals
  const rTop = radiusOn(fit, top) + puff * 0.35;
  const cuffPos: number[] = [];
  const cuffCol: number[] = [];
  const cuffIdx: number[] = [];
  const cuffNor: number[] = [];
  for (let i = 0; i <= CUFF_SEG; i += 1) {
    const a = (i / CUFF_SEG) * Math.PI * 2;
    // eight petals round (the patches' rhythm, doubled)
    const petal = Math.pow(Math.abs(Math.cos(a * PATCHES_AROUND)), 1.5);
    const tube = fit.cuff * (0.82 + 0.3 * petal);
    for (let k = 0; k <= CUFF_TUBE; k += 1) {
      const b = (k / CUFF_TUBE) * Math.PI * 2;
      const rr = rTop + Math.cos(b) * tube;
      cuffPos.push(Math.sin(a) * rr, top + Math.sin(b) * tube * 0.9, Math.cos(a) * rr);
      // the tube's own normal (the same on both sides of its seams, so its ink never cracks there)
      tmpV.set(Math.sin(a) * Math.cos(b), Math.sin(b) / 0.9, Math.cos(a) * Math.cos(b)).normalize();
      cuffNor.push(tmpV.x, tmpV.y, tmpV.z);
      c.copy(CUFF).lerp(CUFF_SHADE, THREE.MathUtils.smoothstep(-Math.sin(b), 0.2, 1) * 0.7);
      cuffCol.push(c.r, c.g, c.b);
    }
  }
  const CW = CUFF_TUBE + 1;
  for (let i = 0; i < CUFF_SEG; i += 1) {
    for (let k = 0; k < CUFF_TUBE; k += 1) {
      const a = i * CW + k;
      cuffIdx.push(a, a + CW, a + 1, a + 1, a + CW, a + CW + 1);
    }
  }
  const cuffGeo = new THREE.BufferGeometry();
  cuffGeo.setAttribute('position', new THREE.Float32BufferAttribute(cuffPos, 3));
  cuffGeo.setAttribute('normal', new THREE.Float32BufferAttribute(cuffNor, 3));
  cuffGeo.setAttribute('color', new THREE.Float32BufferAttribute(cuffCol, 3));
  cuffGeo.setIndex(cuffIdx);
  const cuffFlat = cuffGeo.toNonIndexed();
  const cuffInk = gridHull(cuffGeo, ink);
  cuffGeo.dispose();
  // ---- the moon: a small crescent on the front patch, lying on the puff
  const mr = 0.09 * fit.size;
  const moon = new THREE.Shape();
  moon.absarc(0, 0, mr, Math.PI * 0.18, Math.PI * 1.82, false);
  moon.absarc(mr * 0.42, mr * 0.1, mr * 0.78, Math.PI * 1.6, Math.PI * 0.4, true);
  const moonGeo = new THREE.ExtrudeGeometry(moon, { depth: 0.008 * fit.size, bevelEnabled: true, bevelThickness: 0.004 * fit.size, bevelSize: 0.004 * fit.size, bevelSegments: 1, curveSegments: 6 });
  const my = y0 + (top - y0) * (1.5 / PATCHES_UP) - 0.01 * fit.size;
  // the front patch (centred on a = 0): its puff is full in the middle
  const frontR = radiusOn(fit, my) + puff * 0.96 + fold * (0.5 + 0.5 * Math.sin(0.9)) * Math.pow(1 - 1.5 / PATCHES_UP, 1.6);
  moonGeo.rotateZ(-0.35).translate(-0.01 * fit.size, my, frontR - 0.002);
  const moonFlat = moonGeo.index ? moonGeo.toNonIndexed() : moonGeo;
  if (moonFlat !== moonGeo) moonGeo.dispose();
  const mc = new Float32Array(moonFlat.getAttribute('position').count * 3);
  for (let i = 0; i < mc.length; i += 3) mc.set([MOON.r, MOON.g, MOON.b], i);
  moonFlat.setAttribute('color', new THREE.BufferAttribute(mc, 3));
  for (const g of [flat, cuffFlat, moonFlat]) for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal' && name !== 'color') g.deleteAttribute(name);
  const moonInk = inkHull(moonFlat, ink * 0.6);
  // the body first (shell, cuff, moon), then the inks: `bodyCount` vertices draw the body alone
  const parts = [flat, cuffFlat, moonFlat, shellInk, cuffInk, moonInk];
  const geometry = mergeGeometries(parts, false)!;
  const bodyCount = flat.getAttribute('position').count + cuffFlat.getAttribute('position').count + moonFlat.getAttribute('position').count;
  for (const g of parts) g.dispose();
  geometry.computeBoundingSphere();
  return { geometry, bodyCount };
}

/** An indexed surface's ink: pushed out along its normals by `width`, wound inside out, in ink (no welding: the grid's
 * vertices are shared already). Non-indexed, position + normal + colour. */
function gridHull(g: THREE.BufferGeometry, width: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const nm = g.getAttribute('normal');
  const index = g.getIndex()!;
  const count = index.count;
  const pos = new Float32Array(count * 3);
  const nor = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  for (let t = 0; t < count; t += 1) {
    // each triangle wound the other way (a, c, b), so its far side shows round the silhouette
    const r = t % 3;
    const v = index.getX(r === 0 ? t : r === 1 ? t + 1 : t - 1);
    const nx = nm.getX(v);
    const ny = nm.getY(v);
    const nz = nm.getZ(v);
    const o = t * 3;
    pos[o] = p.getX(v) + nx * width;
    pos[o + 1] = p.getY(v) + ny * width;
    pos[o + 2] = p.getZ(v) + nz * width;
    nor[o] = -nx;
    nor[o + 1] = -ny;
    nor[o + 2] = -nz;
    col[o] = INK.r;
    col[o + 1] = INK.g;
    col[o + 2] = INK.b;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** The quilt on the companion: pulled up while it sleeps, taken away when it wakes. */
export class TuckQuilt {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.MeshStandardMaterial;
  private bodyCount = 0;
  private forBody: PetRig['body'] | null = null;
  private forStage = -1;
  private fit: QuiltFit | null = null;
  state: QuiltState = 'off';
  /** 0..1 how far in it is (1 = resting on the companion). */
  private k = 0;
  /** Whether this showing fades (reduced motion) rather than moving. */
  private fades = false;
  /** Seconds the scene has been calm with the quilt not yet fitted to this form (it is made ahead, then). */
  private calmFor = 0;
  /** One frame drawn with no colour and no depth once it is made ahead, so its buffers reach the GPU before the
   * first tuck-in (pending, and shown this frame). */
  private warmDraw = false;
  private warmShown = false;
  private readonly puffAt = new THREE.Vector3();

  constructor() {
    this.mat = propMaterial({ roughness: 0.72, transparent: true, depthWrite: true });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat);
    this.mesh.name = 'care-quilt';
    this.mesh.visible = false;
    this.mesh.castShadow = false;
  }

  /** Whether the quilt is fitted to the companion's current form. */
  fitted(pet: PetRig): boolean {
    return this.forBody === pet.body && this.forStage === pet.stage && !!this.fit;
  }

  /** (Re)build for the companion's current form when it changed since the last build. */
  private ensure(pet: PetRig): void {
    if (this.fitted(pet)) return;
    this.fit = fitQuilt(pet);
    const built = buildQuilt(this.fit);
    this.mesh.geometry.dispose();
    this.mesh.geometry = built.geometry;
    this.bodyCount = built.bodyCount;
    this.forBody = pet.body;
    this.forStage = pet.stage;
  }

  /**
   * Per frame. `want`: the companion is asleep on the island; `reduced`: fades instead of moving; `calm` (reduced
   * motion or low stimulation): no petals; `snap`: show or hide at once (the scene has just loaded); `idle`: nothing
   * else is going on (no cinematic), so a quilt for a new form can be made ahead (after 1.5 s of it), not in the
   * middle of the tuck-in itself.
   */
  update(dt: number, pet: PetRig, o: { want: boolean; reduced: boolean; calm?: boolean; snap?: boolean; idle?: boolean; vfx?: VfxSystem | null }): void {
    const { want, reduced } = o;
    if (this.warmShown) {
      this.warmShown = false;
      this.mat.colorWrite = true;
      this.mat.depthWrite = true;
    }
    if (want && !pet.body) return;
    if (!want && this.state === 'off' && pet.body && !this.fitted(pet)) {
      this.calmFor = o.idle ? this.calmFor + dt : 0;
      if (this.calmFor >= QUILT_AHEAD) {
        this.calmFor = 0;
        this.ensure(pet);
        this.warmDraw = true;
      }
    }
    if (want) {
      // fitted to the form it is on (a form changed while asleep, as in the Studio, refits it at once)
      this.ensure(pet);
      if (this.state === 'off' || this.state === 'out') {
        if (this.state === 'off') this.fades = reduced;
        this.state = 'in';
      }
      if (o.snap) this.k = 1;
      this.k = Math.min(1, this.k + dt / (this.fades ? QUILT_FADE_IN : QUILT_IN));
      if (this.k >= 1) this.state = 'on';
    } else if (this.state !== 'off') {
      if (this.state !== 'out') {
        this.state = 'out';
        this.fades = reduced;
        // a few petals puff up off the quilt as it goes (not when calm, nor when it fades)
        if (!this.fades && !o.calm && o.vfx && !o.snap && this.fit) {
          pet.bodyGroup.localToWorld(this.puffAt.set(0, this.fit.top * 0.6, (this.fit.rows[0]?.r ?? 0.5) * 0.9));
          o.vfx.burst('petal', this.puffAt, { count: 7, color: ['#ab9df2', '#f5b4cb', '#fff4e2'], speed: 0.9, up: 0.9, gravity: -0.8, size: 0.09, life: 1.1, spread: 0.9, radius: 0.25 });
        }
      }
      if (o.snap) this.k = 0;
      this.k = Math.max(0, this.k - dt / (this.fades ? QUILT_FADE_OUT : QUILT_OUT));
      if (this.k <= 0) this.state = 'off';
    }
    const m = this.mesh;
    if (this.state === 'off') {
      if (this.warmDraw && this.fitted(pet)) {
        // made ahead: drawn once with no colour and no depth (nothing shows), so the first tuck-in uploads nothing
        this.warmDraw = false;
        this.warmShown = true;
        this.mat.colorWrite = false;
        this.mat.depthWrite = false;
        if (m.parent !== pet.bodyGroup) pet.bodyGroup.add(m);
        m.scale.set(1, 1, 1);
        m.visible = true;
        return;
      }
      m.visible = false;
      if (m.parent) m.parent.remove(m);
      return;
    }
    // a child of the body: it breathes and leans with the sleeping pose (re-added after a form is rebuilt)
    if (m.parent !== pet.bodyGroup) pet.bodyGroup.add(m);
    m.visible = true;
    const k = this.k;
    let opacity = 1;
    if (this.fades) {
      m.scale.set(1, 1, 1);
      opacity = k;
    } else if (this.state === 'in' || this.state === 'on') {
      // pulled up from the grass: it rises (a soft overshoot) and draws in round the body
      const e = k >= 1 ? 1 : 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);
      m.scale.set(1 + 0.1 * (1 - k), Math.max(0.04, e), 1 + 0.1 * (1 - k));
      opacity = Math.min(1, k / 0.12);
    } else {
      // taken away: it slumps to the grass, spreading, and is gone
      const e = k * k * (3 - 2 * k);
      m.scale.set(1 + 0.16 * (1 - k), Math.max(0.04, e), 1 + 0.16 * (1 - k));
      opacity = THREE.MathUtils.smoothstep(k, 0, 0.35);
    }
    this.mat.opacity = opacity;
    // no ink while it is half clear (the hull would show through)
    m.geometry.setDrawRange(0, opacity > 0.98 ? Infinity : this.bodyCount);
  }

  /** QA / diagnostics. */
  info() {
    const g = this.mesh.geometry;
    const tris = Math.floor((g.getAttribute('position')?.count ?? 0) / 3);
    return {
      state: this.state,
      k: +this.k.toFixed(3),
      visible: this.mesh.visible,
      fades: this.fades,
      opacity: +this.mat.opacity.toFixed(2),
      scaleY: +this.mesh.scale.y.toFixed(3),
      stage: this.forStage,
      top: this.fit ? +this.fit.top.toFixed(3) : null,
      tris,
    };
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}
