/**
 * The face fade (world, b4 round 2): no prop ever hides Mallow's face.
 *
 * Kit props between the camera and the companion's face dither away: inside the cone from the camera to its head and
 * in front of its face, a 4×4 screen door removes up to 86 % of the prop's pixels (kit.ts `TC_KIT_FADE`), so the face
 * shows through a faint ghost of the mailbox, the lantern or a crown. On every view: Home, Watch, the Island screen,
 * close-ups. Mallow's own materials (and its ink) are not kit materials and are never touched.
 *
 * The dither lives in each kit material's twin, compiled with the define. A mesh wears its twin only while one of its
 * pieces touches the cone (a static batch's source meshes, kept by batch.ts as bounding spheres; any other mesh, its
 * bounding sphere), so every other frame draws the ordinary programs, with no discard (their early depth test and a
 * phone GPU's hidden-surface removal stay on). The twins compile ahead of time (`warm`), not when a prop first slides in
 * front of the face. Nothing allocates per frame.
 */
import * as THREE from 'three';
import { KIT, KIT_FADE_DEFINE } from './kit';
import { PET_GLOBALS } from '@/game/pet/materials';

interface Item {
  mesh: THREE.Mesh;
  base: THREE.MeshStandardMaterial;
  twin: THREE.MeshStandardMaterial;
  /** A static batch's pieces (batch.ts: sphere x, y, z, r and vertex start, count each); null: the whole geometry. */
  pieces: Float32Array | null;
  on: boolean;
  /** Its material stopped being a kit material (dropped at the next rescan). */
  dead: boolean;
}

const TWINS = new WeakMap<THREE.Material, THREE.MeshStandardMaterial>();

/** A kit material's face-fade twin: the same shader edits and shared uniforms, compiled with TC_KIT_FADE (cached). */
export function fadeTwin(base: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const known = TWINS.get(base);
  if (known) return known;
  // (Material.copy round-trips userData through JSON: a kit material keeps a depth material there)
  const ud = base.userData;
  base.userData = {};
  const twin = base.clone();
  base.userData = ud;
  twin.userData = { ...ud, fadeOf: base };
  // (MeshStandardMaterial.copy resets defines to STANDARD: keep the base's own, e.g. a crown's seasonal ink tint)
  twin.defines = { ...(base.defines ?? {}), [KIT_FADE_DEFINE]: '' };
  twin.onBeforeCompile = base.onBeforeCompile;
  const key = base.customProgramCacheKey();
  twin.customProgramCacheKey = () => `${key}|fade`;
  TWINS.set(base, twin);
  return twin;
}

/** What a material may change at runtime (seasons recolour crowns, nights light the blossom): the twin follows. */
function sync(base: THREE.MeshStandardMaterial, twin: THREE.MeshStandardMaterial): void {
  twin.color.copy(base.color);
  twin.emissive.copy(base.emissive);
  twin.emissiveIntensity = base.emissiveIntensity;
  twin.roughness = base.roughness;
  twin.metalness = base.metalness;
  twin.opacity = base.opacity;
  twin.visible = base.visible;
}

const isFadeBase = (m: THREE.Material | THREE.Material[] | undefined): m is THREE.MeshStandardMaterial =>
  !!m && !Array.isArray(m) && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial === true && m.userData.kitFade === true && !m.userData.fadeOf;

/** Is this object drawn at all (it and every parent visible)? */
function shown(o: THREE.Object3D): boolean {
  for (let n: THREE.Object3D | null = o; n; n = n.parent) if (!n.visible) return false;
  return true;
}

const RESCAN_FRAMES = 30;
/** Camera and face both moved less than this (world units, summed over axes) since the last test: nothing to redo. */
const STILL = 0.004;
/** A piece whose sphere reaches the cone is checked on at most this many of its vertices, each with this margin (ink, sway, bob). */
const MAX_SAMPLES = 300;
const SAMPLE_MARGIN = 0.06;
/** Frames after the first before the twins of what is on screen compile (the world's own first compile goes first). */
const WARM_AFTER = 60;

export interface FaceFadeInfo {
  /** Meshes that can fade. */
  items: number;
  /** Meshes wearing their twin right now. */
  fading: number;
  /** Pieces tested last frame. */
  pieces: number;
  /** Twins compiled ahead of time. */
  warmed: number;
  /** What is fading now (mesh name / its parent's). */
  names: string[];
  /** The face this frame (world x, y, z, radius) and the camera (x, y, z). */
  face: number[];
  camera: number[];
}

export class FaceFade {
  /** (an array, so the per-frame loop allocates no iterator) */
  private list: Item[] = [];
  private known = new Set<THREE.Mesh>();
  private root: THREE.Object3D | null = null;
  private frames = 0;
  private warmed = new WeakSet<THREE.Material>();
  private warmedCount = 0;
  private pendingWarm = false;
  private tested = 0;
  private enabled = true;
  // this frame's cone: camera (c), unit direction to the face (d), distance (len), head radius (r)
  private cx = 0;
  private cy = 0;
  private cz = 0;
  private dx = 0;
  private dy = 0;
  private dz = 0;
  private len = 0;
  private r = 0;
  /** Just above the lawn under the companion: nothing lower can cover its face (and nothing lower fades). */
  private ground = 0;
  // the face last tested, and whether the fade was on then
  private fx = 0;
  private fy = -100;
  private fz = 0;
  private testedEnabled = true;
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Vector3();
  private readonly im = new THREE.Matrix4();
  private readonly visit = (o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || this.known.has(m)) return;
    const mat = m.material as THREE.MeshStandardMaterial | undefined;
    if (!isFadeBase(mat)) return;
    this.known.add(m);
    this.list.push({ mesh: m, base: mat, twin: fadeTwin(mat), pieces: (m.userData.pieces as Float32Array | undefined) ?? null, on: false, dead: false });
  };

  /** Every kit mesh under `root` (now and, rescanned twice a second, whatever is added later) can fade. */
  register(root: THREE.Object3D): void {
    this.root = root;
    root.traverse(this.visit);
  }

  /** Test again on the next update even if the camera and the face held still (props are static: tests move them). */
  refresh(): void {
    this.cx = Number.NaN;
  }

  /** QA `fade=0|1`: off turns every twin back and stops testing. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    KIT.uKitFaceK.value = on ? 1 : 0;
  }

  /** QA `faceAt=x,y,z,r` (null: the companion's own face): test the fade against a face placed anywhere. */
  private override: THREE.Vector4 | null = null;
  setOverride(v: readonly number[] | null): void {
    this.override = v && v.length >= 4 && v.every(Number.isFinite) ? new THREE.Vector4(v[0], v[1], v[2], v[3]) : null;
  }

  /**
   * Once a frame, after the camera moved: the face (world centre of the head, its radius in world units). Meshes with a
   * piece in the cone wear their twin; the rest their own material.
   */
  update(camera: THREE.Camera, face: THREE.Vector3, radius: number): void {
    const o = this.override;
    const fx0 = o ? o.x : face.x;
    const fy0 = o ? o.y : face.y;
    const fz0 = o ? o.z : face.z;
    if (o) radius = o.w;
    KIT.uKitFace.value.set(fx0, fy0, fz0, radius);
    this.frames += 1;
    const rescan = !!this.root && this.frames % RESCAN_FRAMES === 0;
    if (rescan) this.rescan();
    const e = camera.matrixWorld.elements;
    // a still camera and a still face (Home, a held Watch frame): last frame's answer holds until the next rescan
    const still =
      !rescan &&
      this.enabled === this.testedEnabled &&
      Math.abs(e[12]! - this.cx) + Math.abs(e[13]! - this.cy) + Math.abs(e[14]! - this.cz) < STILL &&
      Math.abs(fx0 - this.fx) + Math.abs(fy0 - this.fy) + Math.abs(fz0 - this.fz) + Math.abs(radius - this.r) < STILL;
    if (still) {
      this.tested = 0;
      for (let i = 0; i < this.list.length; i += 1) {
        const it = this.list[i]!;
        if (it.on && !it.dead && it.mesh.material === it.twin) sync(it.base, it.twin);
      }
      return;
    }
    this.testedEnabled = this.enabled;
    this.fx = fx0;
    this.fy = fy0;
    this.fz = fz0;
    this.cx = e[12]!;
    this.cy = e[13]!;
    this.cz = e[14]!;
    const fx = fx0 - this.cx;
    const fy = fy0 - this.cy;
    const fz = fz0 - this.cz;
    this.len = Math.hypot(fx, fy, fz);
    const k = this.len > 1e-4 ? 1 / this.len : 0;
    this.dx = fx * k;
    this.dy = fy * k;
    this.dz = fz * k;
    this.r = radius;
    this.ground = PET_GLOBALS.uGroundY.value + 0.08;
    this.tested = 0;
    const live = this.enabled && radius > 0 && this.len > 1e-4;
    for (let i = 0; i < this.list.length; i += 1) {
      const it = this.list[i]!;
      if (it.dead) continue;
      // (another layer swapped this mesh's material: follow it)
      if (it.mesh.material !== it.base && it.mesh.material !== it.twin) {
        const mat = it.mesh.material as THREE.MeshStandardMaterial;
        if (!isFadeBase(mat)) {
          it.dead = true;
          continue;
        }
        it.base = mat;
        it.twin = fadeTwin(mat);
        it.on = false;
      }
      const on = live && shown(it.mesh) && this.touches(it);
      if (on !== it.on) {
        it.on = on;
        it.mesh.material = on ? it.twin : it.base;
      }
      if (on) sync(it.base, it.twin);
    }
  }

  /**
   * Does any piece of this mesh reach into the cone in front of the face? A piece's bounding sphere rejects most of
   * them; one that passes is checked on (up to ~300 of) its own vertices — a sphere is a poor fit for a flat path
   * stone, the cliff, a crown or the decor's pieces spread over the island.
   */
  private touches(it: Item): boolean {
    const m = it.mesh;
    const mw = m.matrixWorld;
    const scale = mw.getMaxScaleOnAxis();
    const pos = m.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
    if (!pos) return false;
    const pc = it.pieces;
    if (pc) {
      for (let i = 0; i < pc.length; i += 6) {
        if (this.piece(mw, scale, pc[i]!, pc[i + 1]!, pc[i + 2]!, pc[i + 3]!, pos, pc[i + 4]!, pc[i + 5]!, null)) return true;
      }
      return false;
    }
    const g = m.geometry;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const bs = g.boundingSphere!;
    const inst = m as THREE.InstancedMesh;
    if (inst.isInstancedMesh) {
      for (let k = 0; k < inst.count; k += 1) {
        inst.getMatrixAt(k, this.im);
        this.q.copy(bs.center).applyMatrix4(this.im);
        const s = this.im.getMaxScaleOnAxis();
        if (this.piece(mw, scale, this.q.x, this.q.y, this.q.z, bs.radius * s, pos, 0, pos.count, this.im)) return true;
      }
      return false;
    }
    return this.piece(mw, scale, bs.center.x, bs.center.y, bs.center.z, bs.radius, pos, 0, pos.count, null);
  }

  /** One piece (bounding sphere and vertex range, in the mesh's space; `inst`: an instance's matrix). */
  private piece(mw: THREE.Matrix4, scale: number, x: number, y: number, z: number, rad: number, pos: THREE.BufferAttribute, start: number, count: number, inst: THREE.Matrix4 | null): boolean {
    this.tested += 1;
    this.p.set(x, y, z).applyMatrix4(mw);
    const rr = rad * scale;
    if (!this.inCone(this.p.x, this.p.y, this.p.z, rr)) return false;
    const step = Math.max(1, Math.floor(count / MAX_SAMPLES));
    for (let i = start; i < start + count; i += step) {
      this.p.fromBufferAttribute(pos, i);
      if (inst) this.p.applyMatrix4(inst);
      this.p.applyMatrix4(mw);
      if (this.inCone(this.p.x, this.p.y, this.p.z, SAMPLE_MARGIN)) return true;
    }
    return false;
  }

  /** A point (with a margin) inside this frame's cone, between the camera and the face's front? */
  private inCone(x: number, y: number, z: number, margin: number): boolean {
    const px = x - this.cx;
    const py = y - this.cy;
    const pz = z - this.cz;
    const t = px * this.dx + py * this.dy + pz * this.dz;
    if (t + margin < 0 || t - margin > this.len - this.r * 0.9 || y + margin < this.ground) return false;
    const perp = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t));
    return perp < (this.r * 1.2 * Math.max(t, 0)) / this.len + 0.01 + margin;
  }

  private rescan(): void {
    const before = this.list.length;
    this.root!.traverse(this.visit);
    // (meshes gone from the scene, or no longer kit: drop them)
    const gone = (it: Item) => {
      if (it.dead) return true;
      let n: THREE.Object3D | null = it.mesh;
      while (n && n !== this.root) n = n.parent;
      return !n;
    };
    if (this.list.some(gone)) {
      for (const it of this.list) if (gone(it)) this.known.delete(it.mesh);
      this.list = this.list.filter((it) => this.known.has(it.mesh));
    }
    if (this.list.length !== before) this.pendingWarm = true;
    if (!this.pendingWarm) for (const it of this.list) if (!this.warmed.has(it.twin) && shown(it.mesh)) this.pendingWarm = true;
  }

  /**
   * Compile the twins of what is on screen ahead of time (about a second after the world first draws, and again when a
   * place, form or season brings new pieces), so the first fade never waits on a shader. Stand-ins (the same geometry,
   * the twin material, the same shadow settings) are compiled against the real scene's lights and fog; nothing is drawn
   * with them, and the GPU driver compiles in the background where it can.
   */
  warm(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.frames < WARM_AFTER) return;
    if (this.frames === WARM_AFTER) this.pendingWarm = true;
    if (!this.pendingWarm) return;
    this.pendingWarm = false;
    const stand = new THREE.Group();
    const twins = new Set<THREE.Material>();
    for (const it of this.list) {
      if (it.dead || this.warmed.has(it.twin) || twins.has(it.twin) || !shown(it.mesh)) continue;
      twins.add(it.twin);
      const inst = it.mesh as THREE.InstancedMesh;
      const s = inst.isInstancedMesh ? new THREE.InstancedMesh(it.mesh.geometry, it.twin, 1) : new THREE.Mesh(it.mesh.geometry, it.twin);
      s.receiveShadow = it.mesh.receiveShadow;
      s.castShadow = it.mesh.castShadow;
      stand.add(s);
    }
    if (!stand.children.length) return;
    for (const t of twins) {
      this.warmed.add(t);
      this.warmedCount += 1;
    }
    try {
      void renderer.compileAsync(stand, camera, scene).catch(() => undefined);
    } catch {
      // (no compile ahead: a twin compiles on first use instead)
    }
  }

  info(): FaceFadeInfo {
    const names: string[] = [];
    for (const it of this.list) if (it.on && !it.dead) names.push(`${it.mesh.parent?.name ?? ''}/${it.mesh.name}`);
    const f = KIT.uKitFace.value;
    const r3 = (v: number) => +v.toFixed(3);
    return { items: this.list.length, fading: names.length, pieces: this.tested, warmed: this.warmedCount, names, face: [f.x, f.y, f.z, f.w].map(r3), camera: [this.cx, this.cy, this.cz].map(r3) };
  }
}
