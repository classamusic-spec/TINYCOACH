/**
 * Procedural cosmetic accessories (Garden shop). Each returns a Group whose
 * origin sits on the companion's head anchor. Scaled per evolution stage.
 */
import * as THREE from 'three';
import { createOutline, createToonGloss } from './materials';
import { flowerGeometry, hullGeometry } from './geometry';

export const HAT_IDS = [
  'hat-beanie',
  'hat-flower-crown',
  'hat-straw',
  'hat-bow',
  'hat-crown',
  'hat-party',
  'hat-mushroom',
  'hat-wizard',
] as const;
export type HatId = (typeof HAT_IDS)[number];

function inked(geo: THREE.BufferGeometry, top: string, bottom: string, ink: string, opts: { yMax?: number; vertexColors?: boolean; thickness?: number } = {}) {
  const mesh = new THREE.Mesh(
    geo,
    createToonGloss({ top, bottom, yMax: opts.yMax ?? 0.3, shade: '#b9a9b8', rim: 0.25, spec: 0.35, vertexColors: opts.vertexColors ?? false }),
  );
  const hull = new THREE.Mesh(hullGeometry(geo), createOutline(ink, opts.thickness ?? 0.014));
  mesh.add(hull);
  return mesh;
}

const STAGE_SCALE = [0.7, 0.85, 0.88, 0.95, 0.82, 0.82];

export function buildHat(id: string, stage: number): THREE.Group | null {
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
      g.position.set(-0.22, -0.08, 0.12);
      g.rotation.set(0.2, 0.3, 0.35);
      break;
    }
    case 'hat-crown': {
      const base = inked(new THREE.CylinderGeometry(0.2, 0.22, 0.12, 6, 1, true), '#ffe27a', '#f0b52a', '#8a5a12');
      g.add(base);
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        const spike = inked(new THREE.ConeGeometry(0.05, 0.12, 4), '#ffe27a', '#f0b52a', '#8a5a12');
        spike.position.set(Math.sin(a) * 0.19, 0.11, Math.cos(a) * 0.19);
        g.add(spike);
        const gem = inked(new THREE.OctahedronGeometry(0.03), i % 2 ? '#7fd6f2' : '#f48aa0', i % 2 ? '#3a9fe0' : '#d0566e', '#5a3a2a', { thickness: 0.006 });
        gem.position.set(Math.sin(a) * 0.215, 0.01, Math.cos(a) * 0.215);
        g.add(gem);
      }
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
    default:
      return null;
  }
  g.scale.setScalar(STAGE_SCALE[stage] ?? 1);
  return g;
}
