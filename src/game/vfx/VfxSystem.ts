/**
 * Event-driven VFX (technical-art "VFX language"): pooled sprite particles
 * from one procedural atlas — sparkles, hearts, petals, water drops, Zzz,
 * leaves, glow orbs, music notes. One Points draw call, CPU-simulated.
 *
 * Every burst is tied to a state change (care action, habit, evolution,
 * hatch, sleep) and is short-lived; reduced motion scales counts down, and so does low stimulation (Calm mode).
 */
import * as THREE from 'three';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';

export type VfxKind = 'sparkle' | 'heart' | 'petal' | 'drop' | 'z' | 'leaf' | 'orb' | 'note';
const CELL: Record<VfxKind, number> = { sparkle: 0, heart: 1, petal: 2, drop: 3, z: 4, leaf: 5, orb: 6, note: 7 };

function drawAtlas(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S * 4;
  c.height = S * 2;
  const ctx = c.getContext('2d')!;
  const cell = (i: number, fn: (x: CanvasRenderingContext2D) => void) => {
    ctx.save();
    ctx.translate((i % 4) * S + S / 2, Math.floor(i / 4) * S + S / 2);
    fn(ctx);
    ctx.restore();
  };
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#fff';
  // 0 sparkle (four-point star with soft core)
  cell(0, (x) => {
    const g = x.createRadialGradient(0, 0, 0, 0, 0, 40);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 40, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#fff';
    x.beginPath();
    x.moveTo(0, -60);
    x.quadraticCurveTo(6, -6, 60, 0);
    x.quadraticCurveTo(6, 6, 0, 60);
    x.quadraticCurveTo(-6, 6, -60, 0);
    x.quadraticCurveTo(-6, -6, 0, -60);
    x.fill();
  });
  // 1 heart
  cell(1, (x) => {
    x.beginPath();
    x.moveTo(0, 44);
    x.bezierCurveTo(-60, 4, -44, -46, 0, -20);
    x.bezierCurveTo(44, -46, 60, 4, 0, 44);
    x.fill();
    x.fillStyle = 'rgba(0,0,0,0.12)';
    x.beginPath();
    x.ellipse(-20, -12, 9, 13, -0.5, 0, Math.PI * 2);
    x.fill();
  });
  // 2 petal
  cell(2, (x) => {
    x.beginPath();
    x.moveTo(0, -50);
    x.bezierCurveTo(40, -30, 36, 30, 0, 50);
    x.bezierCurveTo(-36, 30, -40, -30, 0, -50);
    x.fill();
  });
  // 3 drop
  cell(3, (x) => {
    x.beginPath();
    x.moveTo(0, -52);
    x.bezierCurveTo(30, -10, 36, 20, 0, 46);
    x.bezierCurveTo(-36, 20, -30, -10, 0, -52);
    x.fill();
    x.fillStyle = 'rgba(0,0,0,0.18)';
    x.beginPath();
    x.ellipse(-10, 8, 7, 14, 0.3, 0, Math.PI * 2);
    x.fill();
  });
  // 4 z
  cell(4, (x) => {
    x.lineWidth = 16;
    x.lineJoin = 'round';
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-30, -32);
    x.lineTo(30, -32);
    x.lineTo(-30, 32);
    x.lineTo(30, 32);
    x.stroke();
  });
  // 5 leaf
  cell(5, (x) => {
    x.beginPath();
    x.moveTo(0, -54);
    x.bezierCurveTo(42, -20, 30, 36, 0, 54);
    x.bezierCurveTo(-30, 36, -42, -20, 0, -54);
    x.fill();
    x.strokeStyle = 'rgba(0,0,0,0.2)';
    x.lineWidth = 5;
    x.beginPath();
    x.moveTo(0, -44);
    x.lineTo(0, 46);
    x.stroke();
  });
  // 6 orb
  cell(6, (x) => {
    const g = x.createRadialGradient(-8, -8, 2, 0, 0, 56);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(0, 0, 56, 0, Math.PI * 2);
    x.fill();
  });
  // 7 note
  cell(7, (x) => {
    x.beginPath();
    x.ellipse(-12, 28, 20, 15, -0.4, 0, Math.PI * 2);
    x.fill();
    x.fillRect(4, -44, 9, 74);
    x.beginPath();
    x.moveTo(13, -44);
    x.quadraticCurveTo(44, -30, 36, -4);
    x.lineTo(13, -18);
    x.fill();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface Particle {
  alive: boolean;
  p: THREE.Vector3;
  v: THREE.Vector3;
  life: number;
  max: number;
  size: number;
  rot: number;
  spin: number;
  cell: number;
  color: THREE.Color;
  gravity: number;
  drag: number;
  float: number;
}

export interface BurstOptions {
  count?: number;
  color?: THREE.ColorRepresentation | THREE.ColorRepresentation[];
  speed?: number;
  spread?: number;
  up?: number;
  gravity?: number;
  size?: number;
  life?: number;
  drag?: number;
  radius?: number;
  float?: number;
}

const MAX = 480;
/** Low stimulation (Calm mode, features/calm): about a third of the particles, everywhere in the world. */
export const LOW_STIM_SHARE = 1 / 3;

export class VfxSystem {
  readonly points: THREE.Points;
  private parts: Particle[] = [];
  private geo: THREE.BufferGeometry;
  private aPos: Float32Array;
  private aSize: Float32Array;
  private aRot: Float32Array;
  private aCell: Float32Array;
  private aColor: Float32Array;
  private aAlpha: Float32Array;
  reduced = false;
  /** Low stimulation (Calm mode): a third of every burst and of the single emits; sparkles don't twinkle. */
  lowStim = false;
  private emitted = 0;

  constructor() {
    this.aPos = new Float32Array(MAX * 3);
    this.aSize = new Float32Array(MAX);
    this.aRot = new Float32Array(MAX);
    this.aCell = new Float32Array(MAX);
    this.aColor = new Float32Array(MAX * 3);
    this.aAlpha = new Float32Array(MAX);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.aPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aSize', new THREE.BufferAttribute(this.aSize, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aRot', new THREE.BufferAttribute(this.aRot, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCell', new THREE.BufferAttribute(this.aCell, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aColor', new THREE.BufferAttribute(this.aColor, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.aAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uAtlas: { value: drawAtlas() }, uPointScale: POINT_SCALE, uPointMax: POINT_MAX },
      vertexShader: /* glsl */ `
        attribute float aSize; attribute float aRot; attribute float aCell; attribute vec3 aColor; attribute float aAlpha;
        uniform float uPointScale; uniform float uPointMax;
        varying float vRot; varying float vCell; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vRot = aRot; vCell = aCell; vColor = aColor;
          // a burst flying past the lens fades out and never grows past uPointMax (no near-lens blowouts
          // during the close cinematic camera)
          vAlpha = aAlpha * smoothstep(0.6, 1.6, -mv.z);
          gl_PointSize = min(aSize * uPointScale / max(-mv.z, 0.05), uPointMax);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying float vRot; varying float vCell; varying vec3 vColor; varying float vAlpha;
        void main(){
          vec2 uv = gl_PointCoord - 0.5;
          float c = cos(vRot), s = sin(vRot);
          uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) + 0.5;
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;
          float col = mod(vCell, 4.0);
          float row = floor(vCell / 4.0);
          vec2 auv = vec2((col + uv.x) / 4.0, 1.0 - (row + uv.y) / 2.0);
          vec4 t = texture2D(uAtlas, auv);
          float a = t.a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * t.rgb * 1.25, a);
          #include <colorspace_fragment>
        }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    for (let i = 0; i < MAX; i += 1) {
      this.parts.push({
        alive: false,
        p: new THREE.Vector3(),
        v: new THREE.Vector3(),
        life: 0,
        max: 1,
        size: 0.1,
        rot: 0,
        spin: 0,
        cell: 0,
        color: new THREE.Color(),
        gravity: 0,
        drag: 1,
        float: 0,
      });
    }
  }

  burst(kind: VfxKind, at: THREE.Vector3, o: BurstOptions = {}): void {
    const count = Math.max(1, Math.round((o.count ?? 16) * (this.reduced ? 0.35 : 1) * (this.lowStim ? LOW_STIM_SHARE : 1)));
    const colors = Array.isArray(o.color) ? o.color : [o.color ?? '#ffffff'];
    let spawned = 0;
    for (const part of this.parts) {
      if (spawned >= count) break;
      if (part.alive) continue;
      spawned += 1;
      const dir = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6 + (o.up ?? 0.4), Math.random() - 0.5).normalize();
      const speed = (o.speed ?? 2) * (0.5 + Math.random() * 0.7);
      part.alive = true;
      part.p.copy(at).add(
        new THREE.Vector3((Math.random() - 0.5) * (o.radius ?? 0.1), (Math.random() - 0.5) * (o.radius ?? 0.1), (Math.random() - 0.5) * (o.radius ?? 0.1)),
      );
      part.v.copy(dir).multiplyScalar(speed);
      part.v.x *= o.spread ?? 1;
      part.v.z *= o.spread ?? 1;
      part.max = (o.life ?? 1.2) * (0.7 + Math.random() * 0.6);
      part.life = 0;
      part.size = (o.size ?? 0.12) * (0.7 + Math.random() * 0.6);
      part.rot = kind === 'z' || kind === 'note' ? (Math.random() - 0.5) * 0.4 : Math.random() * Math.PI * 2;
      // letters (the sleepy "z") and music notes keep their reading angle — a spinning z read as N
      part.spin = kind === 'sparkle' || kind === 'orb' || kind === 'z' || kind === 'note' ? 0 : (Math.random() - 0.5) * 4;
      part.cell = CELL[kind];
      part.color.set(colors[Math.floor(Math.random() * colors.length)]!);
      part.gravity = o.gravity ?? (kind === 'drop' ? -6 : kind === 'petal' || kind === 'leaf' ? -0.6 : -1.5);
      part.drag = o.drag ?? (kind === 'petal' || kind === 'leaf' ? 2.2 : 1.2);
      part.float = o.float ?? 0;
    }
  }

  /** Spawn one particle with an explicit velocity (e.g. stardust converging on the pet). */
  emit(kind: VfxKind, at: THREE.Vector3, velocity: THREE.Vector3, o: BurstOptions = {}): void {
    // low stimulation: one in three
    this.emitted += 1;
    if (this.lowStim && this.emitted % 3 !== 0) return;
    const part = this.parts.find((p) => !p.alive);
    if (!part) return;
    part.alive = true;
    part.p.copy(at);
    part.v.copy(velocity);
    part.max = o.life ?? 1;
    part.life = 0;
    part.size = o.size ?? 0.1;
    part.rot = 0;
    part.spin = 0;
    part.cell = CELL[kind];
    const colors = Array.isArray(o.color) ? o.color : [o.color ?? '#ffffff'];
    part.color.set(colors[Math.floor(Math.random() * colors.length)]!);
    part.gravity = o.gravity ?? 0;
    part.drag = o.drag ?? 0;
    part.float = o.float ?? 0;
  }

  /**
   * touch (gestures): one particle with no allocation at all, for emitters that run every frame (the stars circling a
   * dizzy companion, a sparkle trail). Returns false when the pool is full.
   */
  spark(kind: VfxKind, at: THREE.Vector3, velocity: THREE.Vector3, color: THREE.Color, size: number, life: number, gravity = 0, drag = 0): boolean {
    const parts = this.parts;
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i]!;
      if (part.alive) continue;
      part.alive = true;
      part.p.copy(at);
      part.v.copy(velocity);
      part.max = life;
      part.life = 0;
      part.size = size;
      part.rot = 0;
      part.spin = 0;
      part.cell = CELL[kind];
      part.color.copy(color);
      part.gravity = gravity;
      part.drag = drag;
      part.float = 0;
      return true;
    }
    return false;
  }

  update(dt: number): void {
    let n = 0;
    for (const part of this.parts) {
      if (!part.alive) continue;
      part.life += dt;
      if (part.life >= part.max) {
        part.alive = false;
        continue;
      }
      part.v.y += part.gravity * dt + part.float * dt;
      part.v.multiplyScalar(Math.exp(-part.drag * dt));
      part.p.addScaledVector(part.v, dt);
      part.rot += part.spin * dt;
      const k = part.life / part.max;
      const pop = k < 0.15 ? k / 0.15 : 1;
      this.aPos[n * 3] = part.p.x;
      this.aPos[n * 3 + 1] = part.p.y;
      this.aPos[n * 3 + 2] = part.p.z;
      // sparkles twinkle (still under reduced motion and low stimulation)
      this.aSize[n] = part.size * (0.4 + 0.6 * pop) * (part.cell === 0 && !this.reduced && !this.lowStim ? 0.8 + 0.4 * Math.sin(part.life * 20) : 1);
      this.aRot[n] = part.rot;
      this.aCell[n] = part.cell;
      this.aColor[n * 3] = part.color.r;
      this.aColor[n * 3 + 1] = part.color.g;
      this.aColor[n * 3 + 2] = part.color.b;
      this.aAlpha[n] = Math.min(1, (1 - k) * 1.6) * pop;
      n += 1;
    }
    this.geo.setDrawRange(0, n);
    for (const name of ['position', 'aSize', 'aRot', 'aCell', 'aColor', 'aAlpha']) {
      (this.geo.getAttribute(name) as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  get activeCount(): number {
    return this.parts.reduce((s, p) => s + (p.alive ? 1 : 0), 0);
  }
}
