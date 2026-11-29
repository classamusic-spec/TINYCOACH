/**
 * Atmosphere: puffy cloud sea + sky clouds, distant islets, and ambient
 * life — pollen motes by day, fireflies by night, butterflies, chimney smoke,
 * and rain for the greenhouse environment. Mostly GPU-animated.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { seededRandom } from './noise';
import { islet } from './island';
import { WORLD_TIME } from './foliage';
import { NIGHT } from './props';
import { POINT_SCALE } from '@/game/pet/sparkles';

export const CLOUD_UNIFORMS = {
  uCloud: { value: new THREE.Color('#ffffff') },
  uCloudShade: { value: new THREE.Color('#c8d6ee') },
};

function cloudGeometry(seed: number): THREE.BufferGeometry {
  const rand = seededRandom(seed);
  const parts: THREE.BufferGeometry[] = [];
  const lumps = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < lumps; i += 1) {
    const r = 0.5 + rand() * 0.6;
    const g = new THREE.IcosahedronGeometry(r, 2);
    const x = (i / (lumps - 1) - 0.5) * 3.2 + (rand() - 0.5) * 0.5;
    g.translate(x, (1 - Math.abs(x) / 2) * 0.45 + rand() * 0.2, (rand() - 0.5) * 0.7);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    parts.push(g);
  }
  const merged = mergeVertices(mergeGeometries(parts)!, 1e-4);
  merged.computeVertexNormals();
  return merged;
}

const cloudMaterial = () => {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...CLOUD_UNIFORMS, uTime: WORLD_TIME },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying float vY; varying vec3 vView;
      void main(){
        vN = normalize(normalMatrix * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vY = position.y;
        vec4 mv = viewMatrix * w;
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCloud; uniform vec3 uCloudShade;
      varying vec3 vN; varying float vY; varying vec3 vView;
      void main(){
        float up = clamp(vN.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 c = mix(uCloudShade, uCloud, smoothstep(0.15, 0.85, up));
        float rim = pow(1.0 - max(dot(normalize(vN), normalize(vView)), 0.0), 3.0);
        c += uCloud * rim * 0.25;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: false,
  });
  return mat;
};

export interface Atmosphere {
  group: THREE.Group;
  update: (t: number, dt: number) => void;
  setNight: (n: number) => void;
  setRain: (on: boolean) => void;
  setFireflyBoost: (v: number) => void;
  setSmoke: (on: boolean) => void;
  /** The default distant islets (realms bring their own). */
  setIslets: (on: boolean) => void;
}

export function buildAtmosphere(chimneyTop: THREE.Vector3 | null): Atmosphere {
  const group = new THREE.Group();
  group.name = 'atmosphere';
  const rand = seededRandom(1234);

  // Cloud sea below + sky clouds
  const cloudMat = cloudMaterial();
  const variants = [cloudGeometry(1), cloudGeometry(2), cloudGeometry(3)];
  const clouds: { mesh: THREE.Mesh; speed: number; radius: number; angle: number; y: number }[] = [];
  const addCloud = (radius: number, angle: number, y: number, scale: number, speed: number) => {
    const mesh = new THREE.Mesh(variants[Math.floor(rand() * variants.length)]!, cloudMat);
    mesh.scale.setScalar(scale);
    mesh.scale.y *= 0.7;
    group.add(mesh);
    clouds.push({ mesh, speed, radius, angle, y });
  };
  for (let i = 0; i < 18; i += 1) addCloud(7 + rand() * 13, rand() * Math.PI * 2, -5 - rand() * 3, 1.6 + rand() * 1.8, 0.004 + rand() * 0.006);
  for (let i = 0; i < 9; i += 1) addCloud(16 + rand() * 14, rand() * Math.PI * 2, 2 + rand() * 7, 1.2 + rand() * 1.6, 0.003 + rand() * 0.004);
  // A soft ring of clouds just above the horizon behind the island (reads in the home framing).
  for (let i = 0; i < 7; i += 1) {
    const a = -Math.PI / 2 + (i - 3) * 0.32 + (rand() - 0.5) * 0.12;
    addCloud(13 + rand() * 5, a, 1.6 + rand() * 1.6, 1.3 + rand() * 0.9, 0.0015);
  }

  // Distant islets
  const islets: { g: THREE.Group; y: number; phase: number }[] = [];
  const isletSpots: [number, number, number, number, string][] = [
    [-13, 1.5, -16, 1.3, '#7cc35a'],
    [15, -0.5, -18, 1.6, '#f2a6bf'],
    [-21, -2.5, -6, 1.1, '#6fbf7a'],
    [22, 3.5, -4, 0.9, '#9ad66c'],
    [4, 5.5, -28, 1.8, '#7cc35a'],
  ];
  isletSpots.forEach(([x, y, z, s, c], i) => {
    const g = islet(100 + i, c);
    g.position.set(x, y, z);
    g.scale.setScalar(s);
    group.add(g);
    islets.push({ g, y, phase: i * 1.7 });
  });

  // Pollen motes (day) + fireflies (night) — one Points with a night mix
  const count = 90;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = 1.15 + rand() * 2.65; // clear of the companion's spot
    pos.set([Math.cos(a) * r, 0.1 + rand() * 1.8, Math.sin(a) * r], i * 3);
    seed[i] = rand();
  }
  const motesGeo = new THREE.BufferGeometry();
  motesGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  motesGeo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const motesMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: WORLD_TIME, uNight: NIGHT, uPointScale: POINT_SCALE, uBoost: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uNight; uniform float uPointScale; uniform float uBoost;
      varying float vA; varying float vNightish;
      void main(){
        vec3 p = position;
        float t = uTime * (0.15 + aSeed * 0.2);
        p.x += sin(t * 2.0 + aSeed * 30.0) * 0.35;
        p.z += cos(t * 1.7 + aSeed * 20.0) * 0.35;
        p.y += mod(t * 0.25 + aSeed * 3.0, 2.2) * (1.0 - uNight) + sin(t * 3.0 + aSeed * 9.0) * 0.15 * uNight;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float blink = pow(0.5 + 0.5 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 50.0), 3.0);
        vA = mix(0.35, blink, uNight) * (aSeed < (0.45 + uNight * 0.55 + uBoost) ? 1.0 : 0.0);
        // fade motes that drift close to the camera (they'd read as blurry smudges over the companion)
        vA *= smoothstep(1.4, 3.0, -mv.z);
        vNightish = uNight;
        gl_PointSize = mix(0.05, 0.09, uNight) * uPointScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vNightish;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        if (a < 0.01) discard;
        vec3 day = vec3(1.0, 0.97, 0.82);
        vec3 night = vec3(0.85, 1.0, 0.45);
        gl_FragColor = vec4(mix(day, night, vNightish) * 1.6, a);
        #include <colorspace_fragment>
      }`,
  });
  const motes = new THREE.Points(motesGeo, motesMat);
  motes.frustumCulled = false;
  group.add(motes);

  // Butterflies (procedural wings)
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.06, 0.07, 0.12, 0.06, 0.1, 0.0);
  wingShape.bezierCurveTo(0.12, -0.05, 0.05, -0.06, 0, 0);
  const wingGeo = new THREE.ShapeGeometry(wingShape, 10);
  const butterflies: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; phase: number; radius: number; h: number }[] = [];
  ['#ffb3c7', '#9fd8f5', '#ffe27a'].forEach((c, i) => {
    const mat = new THREE.MeshStandardMaterial({ color: c, side: THREE.DoubleSide, roughness: 0.6, emissive: c, emissiveIntensity: 0.15 });
    const g = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, mat);
    const r = new THREE.Mesh(wingGeo, mat);
    r.scale.x = -1;
    g.add(l, r);
    g.scale.setScalar(1.1);
    group.add(g);
    // Orbits stay clear of the companion's face (radius ≥ 2.1, above head height).
    butterflies.push({ g, l, r, phase: i * 2.1, radius: 2.1 + i * 0.5, h: 1.25 + i * 0.3 });
  });

  // Chimney smoke
  const smoke: { s: THREE.Sprite; t: number }[] = [];
  if (chimneyTop) {
    const tex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const ctx = c.getContext('2d')!;
      const gr = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    })();
    for (let i = 0; i < 6; i += 1) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.5 }));
      s.position.copy(chimneyTop);
      group.add(s);
      smoke.push({ s, t: i / 6 });
    }
  }

  // Rain (greenhouse)
  const rainCount = 500;
  const rainGeo = new THREE.BufferGeometry();
  const rp = new Float32Array(rainCount * 6);
  for (let i = 0; i < rainCount; i += 1) {
    const x = (rand() - 0.5) * 12;
    const z = (rand() - 0.5) * 10 + 1;
    const y = rand() * 8;
    rp.set([x, y, z, x - 0.02, y - 0.22, z], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#dbe8f5', transparent: true, opacity: 0.45 });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.visible = false;
  rain.frustumCulled = false;
  group.add(rain);

  return {
    group,
    setNight: (n) => {
      NIGHT.value = n;
    },
    setRain: (on) => {
      rain.visible = on;
    },
    setFireflyBoost: (v) => {
      motesMat.uniforms.uBoost!.value = v;
    },
    setSmoke: (on) => {
      for (const p of smoke) p.s.visible = on;
    },
    setIslets: (on) => {
      for (const i of islets) i.g.visible = on;
    },
    update: (t, dt) => {
      for (const c of clouds) {
        c.angle += c.speed * dt;
        c.mesh.position.set(Math.cos(c.angle) * c.radius, c.y + Math.sin(t * 0.2 + c.radius) * 0.15, Math.sin(c.angle) * c.radius);
        c.mesh.lookAt(0, c.y, 0);
      }
      for (const i of islets) i.g.position.y = i.y + Math.sin(t * 0.35 + i.phase) * 0.25;
      for (const b of butterflies) {
        const a = t * 0.35 + b.phase;
        // Loop behind and beside the companion — never across its face.
        b.g.position.set(Math.cos(a) * b.radius, b.h + Math.sin(t * 1.3 + b.phase) * 0.25, Math.sin(a * 1.3) * b.radius * 0.55 - 1.3);
        b.g.rotation.y = -a + Math.PI;
        const flap = Math.sin(t * 18 + b.phase) * 1.0;
        b.l.rotation.y = flap;
        b.r.rotation.y = -flap;
        b.g.visible = NIGHT.value < 0.5;
      }
      if (chimneyTop) {
        for (const p of smoke) {
          p.t = (p.t + dt * 0.12) % 1;
          p.s.position.set(chimneyTop.x + Math.sin(p.t * 6) * 0.08 - p.t * 0.25, chimneyTop.y + p.t * 1.4, chimneyTop.z);
          p.s.scale.setScalar(0.12 + p.t * 0.45);
          (p.s.material as THREE.SpriteMaterial).opacity = 0.45 * Math.sin(p.t * Math.PI);
        }
      }
      if (rain.visible) {
        const arr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i += 1) {
          let y = arr.getY(i * 2) - dt * 7;
          if (y < -1) y += 9;
          arr.setY(i * 2, y);
          arr.setY(i * 2 + 1, y - 0.22);
        }
        arr.needsUpdate = true;
      }
    },
  };
}
