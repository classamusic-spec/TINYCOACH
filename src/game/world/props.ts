/**
 * Island prop kit: lily pond with an animated water shader, stepping
 * stones, lanterns that glow at night, a picket fence, a round cottage with
 * a chimney, a mailbox, a bench, and the care-action watering can.
 */
import * as THREE from 'three';
import { seededRandom } from './noise';
import { groundHeight } from './island';
import { HOUSE, POND, pathX } from './layout';
import { WORLD_TIME } from './foliage';
import { radialTexture } from '@/game/pet/geometry';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const std = (color: string, roughness = 0.85, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

export const NIGHT = { value: 0 };

export function buildPond() {
  const g = new THREE.Group();
  g.name = 'pond';
  const geo = new THREE.CircleGeometry(1, 64);
  geo.rotateX(-Math.PI / 2);
  geo.scale(POND.rx, 1, POND.rz);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uTime: WORLD_TIME, uNight: NIGHT, uDeep: { value: new THREE.Color('#2f8fb0') }, uShallow: { value: new THREE.Color('#8fe0e8') } },
    vertexShader: /* glsl */ `
      varying vec2 vP; varying vec3 vW;
      void main(){ vP = position.xz; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uNight; uniform vec3 uDeep; uniform vec3 uShallow;
      varying vec2 vP; varying vec3 vW;
      void main(){
        vec2 q = vP / vec2(${POND.rx.toFixed(3)}, ${POND.rz.toFixed(3)});
        float r = length(q);
        vec3 col = mix(uDeep, uShallow, smoothstep(0.15, 1.0, r));
        float ripple = sin(r * 26.0 - uTime * 2.2) * 0.5 + 0.5;
        ripple *= smoothstep(1.0, 0.2, r) * 0.18;
        float sparkle = pow(max(0.0, sin(vW.x * 23.0 + uTime * 1.7) * sin(vW.z * 19.0 - uTime * 1.3)), 24.0);
        col += ripple * vec3(0.8, 0.95, 1.0) + sparkle * 0.9;
        col = mix(col, col * vec3(0.45, 0.55, 0.95), uNight * 0.6);
        float edge = smoothstep(1.0, 0.9, r);
        gl_FragColor = vec4(col, 0.88 * edge + 0.1);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const water = new THREE.Mesh(geo, mat);
  water.position.set(POND.x, -0.035, POND.z);
  water.renderOrder = 2;
  g.add(water);
  const rand = seededRandom(31);
  const stoneMat = std('#c9bfae', 0.95, { flatShading: true });
  const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stoneMat, 16);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + rand() * 0.2;
    const sc = 0.08 + rand() * 0.07;
    const x = POND.x + Math.cos(a) * (POND.rx + 0.03);
    const z = POND.z + Math.sin(a) * (POND.rz + 0.03);
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 6, 0)),
      new THREE.Vector3(sc * 1.3, sc * 0.55, sc),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.castShadow = true;
  g.add(stones);
  const padMat = std('#5fb04a', 0.7);
  for (let i = 0; i < 4; i += 1) {
    const pad = new THREE.Mesh(new THREE.CircleGeometry(0.11 + rand() * 0.05, 20, 0.3, Math.PI * 2 - 0.6), padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.rotation.z = rand() * 6;
    pad.position.set(POND.x + (rand() - 0.5) * 0.9, -0.025, POND.z + (rand() - 0.5) * 0.55);
    g.add(pad);
    if (i === 1) {
      const lotus = new THREE.Group();
      const petalMat = std('#ffb3cc', 0.5, { emissive: '#3a1020' });
      for (let k = 0; k < 6; k += 1) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), petalMat);
        p.scale.set(0.6, 1.2, 0.4);
        const a = (k / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * 0.03, 0.03, Math.sin(a) * 0.03);
        p.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        lotus.add(p);
      }
      lotus.position.copy(pad.position).add(new THREE.Vector3(0, 0.01, 0));
      g.add(lotus);
    }
  }
  const reedMat = std('#4f8f3c', 0.9);
  const tipMat = std('#7a4e2c', 0.9);
  for (let i = 0; i < 4; i += 1) {
    const reed = new THREE.Group();
    const h = 0.35 + rand() * 0.2;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, h, 5), reedMat);
    stalk.position.y = h / 2;
    const tip = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, 0.08, 4, 8), tipMat);
    tip.position.y = h - 0.02;
    reed.add(stalk, tip);
    const a = Math.PI * 0.9 + i * 0.22;
    reed.position.set(POND.x + Math.cos(a) * POND.rx * 0.95, -0.04, POND.z + Math.sin(a) * POND.rz * 0.95);
    reed.rotation.z = (rand() - 0.5) * 0.25;
    g.add(reed);
  }
  return g;
}

export function buildPathStones() {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const pos = geo.getAttribute('position');
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const k = 1 + Math.sin(x * 5.1 + z * 3.7) * 0.06 + Math.cos(z * 4.3 - x * 2.1) * 0.05;
    pos.setXYZ(i, x * k, Math.max(-0.2, y) * 0.32 * k, z * k);
  }
  geo.computeVertexNormals();
  const mat = std('#efe2c8', 0.92);
  const stones = new THREE.InstancedMesh(geo, mat, 6);
  const rand = seededRandom(8);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 6; i += 1) {
    const z = 1.05 + i * 0.4;
    const x = pathX(z) + (rand() - 0.5) * 0.06;
    const r = 0.15 + rand() * 0.04;
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) + 0.012, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rand() * 3, 0)),
      new THREE.Vector3(r * 1.15, r * 0.55, r * 0.9),
    );
    stones.setMatrixAt(i, m4);
  }
  stones.instanceMatrix.needsUpdate = true;
  stones.receiveShadow = true;
  g.add(stones);
  return g;
}

let glowTex: THREE.CanvasTexture | null = null;

export interface Lantern {
  group: THREE.Group;
  glow: THREE.Sprite;
  pane: THREE.MeshStandardMaterial;
}

/** Hexagonal glass lantern on a curled iron arm. */
export function buildLantern(x: number, z: number): Lantern {
  if (!glowTex) glowTex = radialTexture('rgba(255,214,140,0.95)', 'rgba(255,190,110,0)');
  const g = new THREE.Group();
  const wood = std('#8a5a36', 0.9);
  const iron = std('#2f4a3e', 0.55, { metalness: 0.3 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.042, 0.78, 10), wood);
  post.position.y = 0.39;
  post.castShadow = true;
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.05, 10), wood);
  foot.position.y = 0.025;
  const curl = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.74, 0),
    new THREE.Vector3(0.06, 0.8, 0),
    new THREE.Vector3(0.15, 0.79, 0),
    new THREE.Vector3(0.18, 0.75, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curl, 16, 0.012, 6), iron);
  const hx = 0.18;
  const pane = std('#ffe9b8', 0.35, { emissive: '#ffbe5c', emissiveIntensity: 0.4 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.12, 6), pane);
  glass.position.set(hx, 0.6, 0);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.02, 6), iron);
  base.position.set(hx, 0.535, 0);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.075, 6), iron);
  roof.position.set(hx, 0.7, 0);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), iron);
  finial.position.set(hx, 0.745, 0);
  const bars: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    bars.push(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 4).translate(hx + Math.cos(a) * 0.057, 0.6, Math.sin(a) * 0.057));
  }
  const frame = new THREE.Mesh(mergeGeometries(bars)!, iron);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  glow.position.copy(glass.position);
  glow.scale.setScalar(0.42);
  g.add(post, foot, arm, glass, base, roof, finial, frame, glow);
  g.position.set(x, groundHeight(x, z), z);
  return { group: g, glow, pane };
}

export function buildFence() {
  const g = new THREE.Group();
  const mat = std('#fff6e6', 0.8);
  const shape = new THREE.Shape();
  shape.moveTo(-0.035, 0);
  shape.lineTo(0.035, 0);
  shape.lineTo(0.035, 0.3);
  shape.lineTo(0, 0.35);
  shape.lineTo(-0.035, 0.3);
  shape.closePath();
  const picket = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 1 });
  const n = 9;
  const arcStart = -0.15;
  const pickets = new THREE.InstancedMesh(picket, mat, n);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i += 1) {
    const a = arcStart + i * 0.105;
    const r = 3.05;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    m4.compose(
      new THREE.Vector3(x, groundHeight(x, z) - 0.02, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -a + Math.PI / 2, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    pickets.setMatrixAt(i, m4);
  }
  pickets.instanceMatrix.needsUpdate = true;
  pickets.castShadow = true;
  g.add(pickets);
  for (const y of [0.12, 0.24]) {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i += 1) {
      const a = arcStart + i * 0.105;
      const x = Math.cos(a) * 3.02;
      const z = Math.sin(a) * 3.02;
      pts.push(new THREE.Vector3(x, groundHeight(x, z) + y, z));
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.015, 5), mat));
  }
  return g;
}

export interface Cottage {
  group: THREE.Group;
  window: THREE.MeshStandardMaterial;
  chimneyTop: THREE.Vector3;
}

export function buildCottage(): Cottage {
  const g = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 0.75, 32), std('#fff3dc', 0.9));
  wall.position.y = 0.375;
  wall.castShadow = true;
  wall.receiveShadow = true;
  const roofGeo = new THREE.ConeGeometry(0.8, 0.75, 32, 3);
  const rp = roofGeo.getAttribute('position');
  for (let i = 0; i < rp.count; i += 1) {
    const y = rp.getY(i);
    const a = Math.atan2(rp.getZ(i), rp.getX(i));
    const scallop = 0.035 * Math.max(0, Math.cos(a * 16)) * (y < -0.3 ? 1 : 0);
    rp.setY(i, y - scallop);
  }
  roofGeo.computeVertexNormals();
  const roof = new THREE.Mesh(roofGeo, std('#6f9be0', 0.6));
  roof.position.y = 1.05;
  roof.castShadow = true;
  const door = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.16, 6, 14), std('#8a5a36', 0.8));
  door.scale.z = 0.35;
  door.position.set(0, 0.24, 0.58);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), std('#ffd23f', 0.3, { metalness: 0.5 }));
  knob.position.set(0.06, 0.24, 0.62);
  const windowMat = std('#ffe9b0', 0.4, { emissive: '#ffb84a', emissiveIntensity: 0.15 });
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), windowMat);
  win.position.set(0.33, 0.48, 0.47);
  win.rotation.y = 0.62;
  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 8, 24), std('#8a5a36', 0.8));
  frame.position.copy(win.position);
  frame.rotation.y = 0.62;
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.35, 10), std('#c97b5a', 0.9));
  chimney.position.set(-0.28, 1.25, -0.05);
  const step = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.05, 16), std('#efe2c8', 0.9));
  step.position.set(0, 0.025, 0.62);
  g.add(wall, roof, door, knob, win, frame, chimney, step);
  // flower boxes
  const fb = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.06), std('#8a5a36'));
  fb.position.set(0.33, 0.36, 0.5);
  fb.rotation.y = 0.62;
  g.add(fb);
  const rand = seededRandom(3);
  for (let i = 0; i < 4; i += 1) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), std(['#ff8fb0', '#ffe27a', '#ffffff', '#c9b3f2'][i]!, 0.6));
    f.position.set(0.25 + i * 0.05, 0.4 + rand() * 0.02, 0.52 - i * 0.03);
    g.add(f);
  }
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  g.rotation.y = -0.55;
  g.scale.setScalar(0.95);
  g.updateMatrixWorld(true);
  const chimneyTop = new THREE.Vector3(-0.28, 1.45, -0.05).applyMatrix4(g.matrixWorld);
  return { group: g, window: windowMat, chimneyTop };
}

export function buildMailbox(x: number, z: number) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 8), std('#8a5a36'));
  post.position.y = 0.225;
  const box = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.12, 6, 14), std('#ef7f6f', 0.5));
  box.rotation.z = Math.PI / 2;
  box.position.y = 0.5;
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.1, 0.05), std('#ffd23f', 0.5));
  flag.position.set(0.04, 0.6, 0.08);
  g.add(post, box, flag);
  g.position.set(x, groundHeight(x, z), z);
  g.rotation.y = -0.4;
  g.traverse((o) => (o.castShadow = true));
  return g;
}

export function buildBench(x: number, z: number, rotY: number) {
  const g = new THREE.Group();
  const wood = std('#b07a4a', 0.85);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.2), wood);
  seat.position.y = 0.2;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.15, 0.03), wood);
  back.position.set(0, 0.32, -0.09);
  back.rotation.x = -0.15;
  g.add(seat, back);
  for (const sx of [-0.25, 0.25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.16), std('#7a5235'));
    leg.position.set(sx, 0.1, 0);
    g.add(leg);
  }
  g.position.set(x, groundHeight(x, z), z);
  g.rotation.y = rotY;
  g.traverse((o) => (o.castShadow = true));
  return g;
}

/** Watering can used by the "water" care action (animated by the scene). */
export function buildWateringCan() {
  const g = new THREE.Group();
  const metal = std('#7fd0c4', 0.35, { metalness: 0.2 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.26, 24), metal);
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.36, 10), metal);
  spout.position.set(0.24, 0.06, 0);
  spout.rotation.z = -1.0;
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.03, 0.04, 12), std('#5fb0a4', 0.4));
  rose.position.set(0.39, 0.16, 0);
  rose.rotation.z = -1.0;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 20, Math.PI), metal);
  handle.position.set(-0.02, 0.15, 0);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.012, 6, 30), std('#ffd23f', 0.4));
  band.rotation.x = Math.PI / 2;
  band.position.y = -0.06;
  g.add(body, spout, rose, handle, band);
  g.visible = false;
  return { group: g, nozzle: new THREE.Vector3(0.42, 0.18, 0) };
}

/** Glass greenhouse (Rainy Greenhouse place) — swaps in for the cottage. */
export function buildGreenhouse(): THREE.Group {
  const g = new THREE.Group();
  const frame = std('#ffffff', 0.5);
  const glass = new THREE.MeshStandardMaterial({ color: '#cfefff', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide });
  const stone = std('#cfc6b6', 0.95, { flatShading: true });
  const W = 1.15;
  const D = 0.85;
  const H = 0.62;
  const base = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, 0.14, D + 0.08), stone);
  base.position.y = 0.07;
  base.castShadow = true;
  g.add(base);
  const walls = new THREE.Mesh(new THREE.BoxGeometry(W, H, D), glass);
  walls.position.y = 0.14 + H / 2;
  g.add(walls);
  // gabled glass roof
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-W / 2, 0);
  roofShape.lineTo(0, 0.38);
  roofShape.lineTo(W / 2, 0);
  roofShape.closePath();
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: D, bevelEnabled: false }), glass);
  roof.position.set(0, 0.14 + H, -D / 2);
  g.add(roof);
  // white frame bars
  const bars: THREE.BufferGeometry[] = [];
  const bar = (x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    bars.push(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z));
  for (const x of [-W / 2, -W / 6, W / 6, W / 2]) {
    for (const z of [-D / 2, D / 2]) bar(x, 0.14 + H / 2, z, 0.035, H, 0.035);
  }
  for (const z of [-D / 2, D / 2]) bar(0, 0.14 + H, z, W, 0.035, 0.035);
  bar(0, 0.14 + H + 0.38, 0, 0.04, 0.04, D);
  for (const side of [-1, 1]) {
    const rafter = new THREE.BoxGeometry(Math.hypot(W / 2, 0.38), 0.03, 0.03);
    rafter.rotateZ(side * -Math.atan2(0.38, W / 2));
    for (const z of [-D / 2, 0, D / 2]) bars.push(rafter.clone().translate((side * W) / 4, 0.14 + H + 0.19, z));
  }
  g.add(new THREE.Mesh(mergeGeometries(bars)!, frame));
  // potted plants inside
  const pot = std('#d9825b', 0.85);
  const leafy = std('#5fae4e', 0.8);
  for (const [x, z, s] of [
    [-0.3, -0.1, 1],
    [0.05, 0.15, 0.8],
    [0.32, -0.15, 1.15],
  ] as [number, number, number][]) {
    const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.07 * s, 0.055 * s, 0.11 * s, 12), pot);
    pp.position.set(x, 0.2 + 0.055 * s, z);
    const plant = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 * s, 1), leafy);
    plant.position.set(x, 0.32 + 0.08 * s, z);
    g.add(pp, plant);
  }
  g.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z), HOUSE.z);
  g.rotation.y = -0.55;
  return g;
}

export function buildPuddles(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#9cc2e4', roughness: 0.08, metalness: 0.35, transparent: true, opacity: 0.75 });
  for (const [x, z, rx, rz] of [
    [0.55, 1.25, 0.22, 0.14],
    [-0.5, 2.1, 0.28, 0.16],
    [1.4, 0.4, 0.2, 0.13],
  ] as [number, number, number, number][]) {
    const pd = new THREE.Mesh(new THREE.CircleGeometry(1, 28), mat);
    pd.rotation.x = -Math.PI / 2;
    pd.scale.set(rx, rz, 1);
    pd.position.set(x, groundHeight(x, z) + 0.012, z);
    pd.renderOrder = 1;
    g.add(pd);
  }
  return g;
}
