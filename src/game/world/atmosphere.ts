/**
 * Atmosphere: puffy cloud sea + sky clouds, distant islets, and ambient
 * life — pollen motes by day, fireflies by night (summer: from dusk), butterflies, chimney smoke,
 * rain for the greenhouse environment, and the seasons' fall: winter's snow, spring's petals, autumn's leaves.
 * Mostly GPU-animated.
 */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise3, seededRandom } from './noise';
import { groundHeight, islet } from './island';
import { WORLD_TIME } from './foliage';
import { CLOUD_UNIFORMS, NIGHT, REALM_FX, SEASON_UNIFORMS } from './palette';
import { FULL_MOON_DIR } from './sky';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import { shadowPass } from './kit'; // (b4 r3, world: the snow caps cast no shadow)

// (b4 r2) the cloud colours live in palette.ts now (the sky's far banks read them too); re-exported for old imports
export { CLOUD_UNIFORMS } from './palette';

/**
 * (b4 light) The companion's face, so falling snow, petals, leaves, rain and motes never cross it: its centre (world
 * xyz) and radius (w; 0 = nothing to keep clear). The director writes it every frame (`setFace`).
 */
export const FACE_CLEAR = { value: new THREE.Vector4(0, 0.7, 0, 0) };
/** In front of the camera, closer than this share of the face's distance, only this share of the particles show. */
const NEAR_FROM = 0.4;
const NEAR_TO = 0.8;
const NEAR_SHARE = 0.35;

/**
 * GLSL (vertex): `tcFaceClear(clip)` → x: 0 where a particle would sit over the companion's face as the camera sees it
 * (a disc around the camera→face line, only for particles in front of the face: those behind are hidden by it
 * anyway), 1 elsewhere; y: 0 at the lens … 1 from NEAR_TO of the face's distance on (callers keep only NEAR_SHARE of
 * the particles in front of the camera). Works with the director's off-axis lens shift (it cancels out).
 */
export const FACE_CLEAR_GLSL = /* glsl */ `
uniform vec4 uFace;
vec2 tcFaceClear(vec4 clip) {
  if (uFace.w <= 0.0) return vec2(1.0);
  vec4 fc = projectionMatrix * viewMatrix * vec4(uFace.xyz, 1.0);
  if (fc.w <= 0.0 || clip.w <= 0.0) return vec2(1.0);
  vec2 d = (clip.xy / clip.w - fc.xy / fc.w) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  float r = uFace.w / fc.w;
  float inside = 1.0 - smoothstep(r * 0.9, r * 1.4, length(d));
  float front = 1.0 - smoothstep(fc.w - uFace.w * 0.5, fc.w + uFace.w, clip.w);
  return vec2(1.0 - inside * front, smoothstep(fc.w * ${NEAR_FROM.toFixed(2)}, fc.w * ${NEAR_TO.toFixed(2)}, clip.w));
}
// keep a particle (1) or not (0): clear of the face, and only some of them close to the camera
float tcKeep(vec4 clip, float seed) {
  vec2 f = tcFaceClear(clip);
  return f.x * mix(step(seed, ${NEAR_SHARE.toFixed(2)}), 1.0, f.y);
}
`;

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
  /** Winter snowfall: k fades it in (0 = off); reduced motion slows the flakes right down. */
  setSnow: (k: number, reduced: boolean) => void;
  /**
   * The season's fall (one Points draw, shared): winter's snow, spring's petals or autumn's leaves. `k` fades it in
   * (fade one kind out before asking for another). Reduced motion slows it right down.
   */
  setFall: (kind: FallKind, k: number, reduced: boolean) => void;
  /**
   * Low stimulation (Calm mode): the share of motes, fireflies, falling petals, leaves and snow, and rain that show
   * (1 = all; LOW_STIM_SHARE ≈ a third). The rest simply aren't drawn (a uniform and a draw range: no new draws).
   */
  setDensity: (share: number) => void;
  /** The share set by `setDensity` (diagnostics). */
  readonly density: number;
  /** (b4 light) Where the companion's face is (world centre, radius), kept clear of every falling or drifting particle. */
  setFace: (x: number, y: number, z: number, r: number) => void;
  /** (b7 morning) The share of the season's fall that shows (a clear winter day keeps a flurry; a snow day all). */
  setFallShare: (share: number) => void;
  /**
   * (b7 morning) A clear sky (0..1): the clouds above the horizon thin out (shrink away) for a rainbow, a night of
   * shooting stars or an aurora; the cloud sea below stays.
   */
  setSkyClear: (k: number) => void;
}

/** One share for every drifting particle in the sky (Calm mode's low stimulation), read by the shaders below. */
const DENSITY = { value: 1 };
/** The share of sky particles drawn now (QA diagnostics). */
export const particleDensity = (): number => DENSITY.value;

/** What drifts down: snow (winter), blossom petals (spring), leaves (autumn). */
export type FallKind = 'snow' | 'petal' | 'leaf';

/** The rising full moon's bearing around the island, in the clouds' angle (x = cos, z = sin). */
const MOON_ANGLE = Math.atan2(FULL_MOON_DIR.z, FULL_MOON_DIR.x);

export function buildAtmosphere(chimneyTop: THREE.Vector3 | null): Atmosphere {
  const group = new THREE.Group();
  group.name = 'atmosphere';
  const rand = seededRandom(1234);

  // Cloud sea below + sky clouds
  const cloudMat = cloudMaterial();
  const variants = [cloudGeometry(1), cloudGeometry(2), cloudGeometry(3)];
  const clouds: { mesh: THREE.Mesh; speed: number; radius: number; angle: number; y: number; base: THREE.Vector3 }[] = [];
  const addCloud = (radius: number, angle: number, y: number, scale: number, speed: number) => {
    const mesh = new THREE.Mesh(variants[Math.floor(rand() * variants.length)]!, cloudMat);
    mesh.scale.setScalar(scale);
    mesh.scale.y *= 0.7;
    group.add(mesh);
    clouds.push({ mesh, speed, radius, angle, y, base: mesh.scale.clone() });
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
    // (b4 r3, light) uFlyBoost: the Starlight grove's summer (palette.ts REALM_FX) — more fireflies, and bigger
    uniforms: { uTime: WORLD_TIME, uNight: NIGHT, uPointScale: POINT_SCALE, uPointMax: POINT_MAX, uBoost: { value: 0 }, uSummer: SEASON_UNIFORMS.uSummer, uDensity: DENSITY, uFace: FACE_CLEAR, uFlyBoost: REALM_FX.uFlyBoost },
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uNight; uniform float uPointScale; uniform float uPointMax; uniform float uBoost;
      uniform float uSummer; uniform float uDensity; uniform float uFlyBoost;
      varying float vA; varying float vNightish;
      ${FACE_CLEAR_GLSL}
      void main(){
        // summer: the fireflies come out at dusk (and there are more of them)
        float uNightF = max(uNight, uSummer * smoothstep(0.06, 0.22, uNight));
        float boost = max(uBoost, uSummer * 0.3) + uFlyBoost * 0.5;
        vec3 p = position;
        float t = uTime * (0.15 + aSeed * 0.2);
        p.x += sin(t * 2.0 + aSeed * 30.0) * 0.35;
        p.z += cos(t * 1.7 + aSeed * 20.0) * 0.35;
        p.y += mod(t * 0.25 + aSeed * 3.0, 2.2) * (1.0 - uNightF) + sin(t * 3.0 + aSeed * 9.0) * 0.15 * uNightF;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float blink = pow(0.5 + 0.5 * sin(uTime * (1.5 + aSeed * 2.0) + aSeed * 50.0), 3.0);
        // (low stimulation shows a third of them: uDensity)
        vA = mix(0.35, blink, uNightF) * (aSeed < (0.45 + uNightF * 0.55 + boost) * uDensity ? 1.0 : 0.0);
        // fade motes that drift close to the camera (they'd read as blurry smudges over the companion)
        vA *= smoothstep(1.4, 3.0, -mv.z) * smoothstep(0.6, 1.6, -mv.z);
        vNightish = uNightF;
        // never larger than POINT_MAX (a tenth of the screen) however close one drifts
        gl_PointSize = min(mix(0.05, 0.09, uNightF) * (1.0 + 0.7 * uFlyBoost) * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
        // (b4 light) never across the companion's face, and fewer close to the camera
        vA *= tcKeep(gl_Position, fract(aSeed * 13.7));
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

  // Rain (greenhouse). (b4 light) It falls on the GPU now (it was 500 CPU writes a frame) and, like the snow, never
  // across the companion's face, with fewer drops close to the camera.
  const rainCount = 500;
  const rainGeo = new THREE.BufferGeometry();
  const rp = new Float32Array(rainCount * 6);
  const rEnd = new Float32Array(rainCount * 2);
  const rSeed = new Float32Array(rainCount * 2);
  for (let i = 0; i < rainCount; i += 1) {
    const x = (rand() - 0.5) * 12;
    const z = (rand() - 0.5) * 10 + 1;
    const y = rand() * 8;
    rp.set([x, y, z, x, y, z], i * 6);
    rEnd.set([0, 1], i * 2);
    const sd = rand();
    rSeed.set([sd, sd], i * 2);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rainGeo.setAttribute('aEnd', new THREE.BufferAttribute(rEnd, 1));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rSeed, 1));
  const rainUniforms = { uRain: { value: 0 }, uFace: FACE_CLEAR, uColor: { value: new THREE.Color('#dbe8f5') }, uOpacity: { value: 0.45 } };
  const rainMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: rainUniforms,
    vertexShader: /* glsl */ `
      attribute float aEnd; attribute float aSeed; uniform float uRain;
      varying float vA;
      ${FACE_CLEAR_GLSL}
      void main(){
        vec3 p = position;
        // 7 units a second, from y 8 down to −1, then round again (a drop is 0.22 long, leaning 0.02)
        p.y = -1.0 + mod(p.y + 1.0 - uRain, 9.0) - 0.22 * aEnd;
        p.x -= 0.02 * aEnd;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        vA = tcKeep(gl_Position, aSeed);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity; varying float vA;
      void main(){
        float a = uOpacity * vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(uColor, a);
        #include <colorspace_fragment>
      }`,
  });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.visible = false;
  rain.frustumCulled = false;
  group.add(rain);

  // The season's fall (winter snow, spring petals, autumn leaves) — one Points draw, animated entirely on the GPU.
  const fall = buildFall(seededRandom(4321));
  // (b7 morning) how clear the sky above the horizon is (the weather's rainbow and night skies)
  let skyClear = 0;
  group.add(fall.points);

  return {
    group,
    setSnow: (k, reduced) => fall.set('snow', k, reduced),
    setFall: fall.set,
    setNight: (n) => {
      NIGHT.value = n;
    },
    setRain: (on) => {
      rain.visible = on;
    },
    setFallShare: fall.share,
    setSkyClear: (k) => {
      skyClear = Math.max(0, Math.min(1, k));
    },
    setFireflyBoost: (v) => {
      motesMat.uniforms.uBoost!.value = v;
    },
    setDensity: (share) => {
      const d = Math.max(0, Math.min(1, share));
      if (d === DENSITY.value) return;
      DENSITY.value = d;
      rainGeo.setDrawRange(0, Math.round(rainCount * d) * 2);
    },
    get density() {
      return DENSITY.value;
    },
    setFace: (x, y, z, r) => {
      FACE_CLEAR.value.set(x, y, z, r);
    },
    setSmoke: (on) => {
      for (const p of smoke) p.s.visible = on;
    },
    setIslets: (on) => {
      for (const i of islets) i.g.visible = on;
    },
    update: (t, dt) => {
      // a full-moon night: the clouds in front of the rising moon drift aside (shrink away) for it
      const parting = SEASON_UNIFORMS.uMoon.value * THREE.MathUtils.smoothstep(NIGHT.value, 0.35, 0.8);
      for (const c of clouds) {
        c.angle += c.speed * dt;
        c.mesh.position.set(Math.cos(c.angle) * c.radius, c.y + Math.sin(t * 0.2 + c.radius) * 0.15, Math.sin(c.angle) * c.radius);
        c.mesh.lookAt(0, c.y, 0);
        let d = Math.abs(c.angle - MOON_ANGLE) % (Math.PI * 2);
        if (d > Math.PI) d = Math.PI * 2 - d;
        const part = c.y > 0 ? parting * (1 - THREE.MathUtils.smoothstep(d, 0.12, 0.3)) : 0;
        // (b7 morning: a clear sky for the weather's sky shows thins the clouds above the horizon)
        c.mesh.scale.copy(c.base).multiplyScalar((1 - 0.9 * part) * (c.y > 0 ? 1 - 0.85 * skyClear : 1));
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
      if (rain.visible) rainUniforms.uRain.value = (rainUniforms.uRain.value + dt * 7) % 9;
    },
  };
}

// ------------------------------------------------------------------ the seasons' fall

const SNOW_COUNT = 460;
const SNOW_TOP = 5.2;
const SNOW_SPAN = 6.4;

/**
 * Per kind (snow, petal, leaf): how many of the points show, fall speed, sway, size, tumble, and three colours
 * (a point takes one by its seed). Petals drift slowly and sway wide; leaves tumble and fall a little faster.
 */
const FALL: Record<FallKind, { kind: number; share: number; speed: number; sway: number; size: number; spin: number; colors: [string, string, string] }> = {
  snow: { kind: 0, share: 1, speed: 1, sway: 1, size: 1, spin: 0, colors: ['#ffffff', '#ffffff', '#ffffff'] },
  petal: { kind: 1, share: 0.32, speed: 0.42, sway: 1.7, size: 1.45, spin: 1, colors: ['#ffd6e4', '#ffb3cb', '#fff4f2'] },
  leaf: { kind: 2, share: 0.3, speed: 0.6, sway: 1.5, size: 1.75, spin: 1.6, colors: ['#f6a24a', '#e0662e', '#f7cf55'] },
};

/**
 * Snowfall over and around the island (soft round flakes drifting down, faded near the lens) — and the same points
 * as spring petals or autumn leaves: one Points draw for every season.
 */
function buildFall(rand: () => number): { points: THREE.Points; set: (kind: FallKind, k: number, reduced: boolean) => void; share: (s: number) => void } {
  const pos = new Float32Array(SNOW_COUNT * 3);
  const seed = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i += 1) {
    let x = 0;
    let z = 0;
    // keep a little column around the companion clear so flakes don't sit on its face
    do {
      x = (rand() - 0.5) * 11;
      z = (rand() - 0.5) * 9 + 0.4;
    } while (Math.hypot(x, z) < 0.85);
    pos.set([x, rand() * SNOW_SPAN, z], i * 3);
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: WORLD_TIME,
    uNight: NIGHT,
    uPointScale: POINT_SCALE,
    uPointMax: POINT_MAX,
    uOpacity: { value: 0 },
    uFall: { value: 0 },
    uKind: { value: 0 },
    uShare: { value: 1 },
    uSway: { value: 1 },
    uSize: { value: 1 },
    uSpin: { value: 0 },
    uColors: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
    uDensity: DENSITY,
    uFace: FACE_CLEAR,
    /** (b4 r3, light) 1 in the Starlight grove: petals and leaves glow there instead of dimming with the night. */
    uFallGlow: REALM_FX.uFallGlow,
    /** (b7 morning) The weather's share of the fall (weatherWorld.ts: a clear winter day keeps a flurry). */
    uWxShare: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      attribute float aSeed; uniform float uTime; uniform float uFall; uniform float uPointScale; uniform float uPointMax; uniform float uOpacity; uniform float uNight;
      uniform float uShare; uniform float uSway; uniform float uSize; uniform float uSpin; uniform float uDensity; uniform float uFallGlow; uniform float uWxShare;
      varying float vA; varying float vSeed; varying float vRot;
      ${FACE_CLEAR_GLSL}
      void main(){
        vec3 p = position;
        float speed = 0.55 + aSeed * 0.5;
        float h = mod(p.y - uFall * speed, ${SNOW_SPAN.toFixed(1)});
        p.y = ${SNOW_TOP.toFixed(1)} - h;
        float t = uTime * (0.35 + aSeed * 0.3);
        p.x += sin(t + aSeed * 40.0) * 0.28 * uSway;
        p.z += cos(t * 0.8 + aSeed * 23.0) * 0.2 * uSway;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        // fade in at the top, out near the lens (no blurry blobs over the companion) and under the island
        vA = uOpacity * smoothstep(0.0, 0.8, h) * smoothstep(1.6, 3.4, -mv.z) * smoothstep(0.6, 1.6, -mv.z) * smoothstep(-1.2, -0.4, p.y);
        // (b4 r3, light) more of them in the Starlight grove (glowing petals and leaves), and bigger below
        vA *= step(aSeed, min(1.0, uShare * (1.0 + 0.9 * uFallGlow)) * uDensity * uWxShare);
        vSeed = aSeed;
        vRot = aSeed * 6.2831 + uTime * (0.5 + aSeed) * uSpin;
        gl_PointSize = min((0.04 + aSeed * 0.032) * uSize * mix(1.0 - uNight * 0.25, 1.45, uFallGlow) * uPointScale / max(-mv.z, 0.05), uPointMax);
        gl_Position = projectionMatrix * mv;
        // (b4 light) never across the companion's face, and fewer close to the camera
        vA *= tcKeep(gl_Position, fract(aSeed * 7.13 + 0.37));
      }`,
    fragmentShader: /* glsl */ `
      uniform float uNight; uniform float uKind; uniform vec3 uColors[3]; uniform float uFallGlow;
      varying float vA; varying float vSeed; varying float vRot;
      void main(){
        vec2 q = gl_PointCoord - 0.5;
        float a;
        vec3 c;
        if (uKind < 0.5) {
          // snow: a soft round flake; moonlit flakes are softer and dimmer so they never glare against the night sky
          a = smoothstep(0.5, 0.18, length(q)) * 0.9 * (1.0 - uNight * 0.45);
          c = mix(vec3(1.0, 1.0, 1.0), vec3(0.66, 0.72, 0.9), uNight * 0.85);
        } else {
          float cs = cos(vRot), sn = sin(vRot);
          vec2 r = vec2(cs * q.x - sn * q.y, sn * q.x + cs * q.y);
          float sel = fract(vSeed * 7.31);
          c = sel < 0.34 ? uColors[0] : (sel < 0.67 ? uColors[1] : uColors[2]);
          if (uKind < 1.5) {
            // a petal: a soft oval with a notch at its tip, lighter toward its base
            float petal = length(vec2(r.x * 2.3, r.y * 1.25 + 0.05 * sign(r.y)));
            a = smoothstep(0.5, 0.42, petal) * (1.0 - smoothstep(0.03, 0.0, abs(r.x)) * step(0.36, r.y));
            c = mix(c, vec3(1.0), smoothstep(0.1, -0.4, r.y) * 0.35);
          } else {
            // a leaf: a pointed almond with a darker midrib and a short stalk
            float w = 0.3 * (1.0 - pow(abs(r.y) * 2.0, 1.6));
            a = smoothstep(0.03, 0.0, abs(r.x) - w) * step(abs(r.y), 0.48);
            a = max(a, smoothstep(0.02, 0.0, abs(r.x)) * step(0.4, -r.y) * step(-r.y, 0.5));
            c *= 1.0 - smoothstep(0.03, 0.0, abs(r.x)) * 0.28;
          }
          a *= 0.95;
          // unlit sprites: dimmer and cooler as night falls
          // (b4 r3, light) …but luminous in the Starlight grove (glowing petals and amber leaves against the indigo)
          c *= mix(mix(1.0, 0.42, uNight), 1.22, uFallGlow);
          // (the grove's petals a clearer pink, so spring never reads as snow)
          c *= mix(vec3(1.0), vec3(1.0, 0.6, 0.86), uFallGlow * step(0.5, uKind) * step(uKind, 1.5));
          c = mix(c, c * vec3(0.7, 0.78, 1.15), uNight * 0.6 * (1.0 - uFallGlow));
        }
        a *= vA;
        if (a < 0.01) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;
  points.renderOrder = 3;
  // The fall offset integrates speed over time, so slowing down (reduced motion) never makes flakes jump.
  let speed = 1;
  let last = -1;
  points.onBeforeRender = () => {
    const t = WORLD_TIME.value;
    if (last >= 0) uniforms.uFall.value += Math.max(0, Math.min(0.1, t - last)) * speed;
    last = t;
  };
  let kind: FallKind = 'snow';
  const apply = (next: FallKind) => {
    kind = next;
    const f = FALL[next];
    uniforms.uKind.value = f.kind;
    uniforms.uShare.value = f.share;
    uniforms.uSway.value = f.sway;
    uniforms.uSize.value = f.size;
    uniforms.uSpin.value = f.spin;
    f.colors.forEach((hex, i) => uniforms.uColors.value[i]!.set(hex));
  };
  apply('snow');
  return {
    points,
    set: (next, k, reduced) => {
      // (callers fade one kind out before the next fades in: seasonDressing.ts `fallFor`)
      if (next !== kind) apply(next);
      uniforms.uOpacity.value = k;
      points.visible = k > 0.01;
      speed = (reduced ? 0.18 : 1) * FALL[kind].speed;
    },
    // (b7 morning) the weather's share of the flakes (a uniform: no new draw)
    share: (v) => {
      uniforms.uWxShare.value = Math.max(0, Math.min(1, v));
    },
  };
}

export interface WinterSources {
  /** Puffy tree crowns to dust with snow (the real canopy meshes, so caps always fit). */
  crowns: THREE.Mesh[];
  /** Pine tiers (cone meshes) — woodland only. */
  pineTiers: THREE.Mesh[];
  /** The cottage roof (cone mesh). */
  roof: THREE.Mesh | null;
  /** Where the snowman stands, and which way it faces. */
  snowman: { x: number; z: number; yaw: number };
}

export interface WinterDressing {
  /** One mesh: snow caps + snowman (1 draw + 1 shadow draw while shown). */
  mesh: THREE.Mesh;
  /** Draw only the pieces whose hosts are on the island right now (contiguous draw range). */
  setScene: (o: { pines: boolean; trees: boolean; roof: boolean }) => void;
}

const SNOW = new THREE.Color('#fbfdff');
const SNOW_SHADE = new THREE.Color('#d3dfee');

/** Non-indexed, uv-free, with a colour attribute (constant, or from a function of position + normal). */
function snowPaint(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const arr = new Float32Array(pos.count * 3);
  const fixed = typeof color === 'function' ? null : new THREE.Color(color);
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    const c = fixed ?? (color as (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)(p.fromBufferAttribute(pos, i), n.fromBufferAttribute(nor, i));
    arr.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

const snowTone = (_p: THREE.Vector3, n: THREE.Vector3) => new THREE.Color().copy(SNOW_SHADE).lerp(SNOW, THREE.MathUtils.smoothstep(n.y, 0.2, 0.9));

/**
 * A snow shell over the up-facing part of a canopy or a pine tier (world space), lifted `lift` off the
 * surface, with a soft patchy edge around `minUp` (the up-component a face needs to hold snow).
 */
function crownCap(mesh: THREE.Mesh, lift = 0.028, minUp = 0.36): THREE.BufferGeometry {
  mesh.updateWorldMatrix(true, false);
  const g = mesh.geometry.clone();
  for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  g.applyMatrix4(mesh.matrixWorld);
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const index = g.index;
  const tri = index ? index.count / 3 : pos.count / 3;
  const out: number[] = [];
  const nrm: number[] = [];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const idx = (k: number) => (index ? index.getX(k) : k);
  for (let t = 0; t < tri; t += 1) {
    const a = idx(t * 3);
    const b = idx(t * 3 + 1);
    const c = idx(t * 3 + 2);
    const ny = Math.min(nor.getY(a), nor.getY(b), nor.getY(c));
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    const cy = (pos.getY(a) + pos.getY(b) + pos.getY(c)) / 3;
    const cz = (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3;
    if (ny < minUp + (noise3(cx * 5, cy * 5, cz * 5, 21) - 0.5) * 0.5) continue;
    for (const k of [a, b, c]) {
      n.fromBufferAttribute(nor, k);
      v.fromBufferAttribute(pos, k).addScaledVector(n, lift);
      out.push(v.x, v.y, v.z);
      nrm.push(n.x, n.y, n.z);
    }
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  cap.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return snowPaint(cap, snowTone);
}

/** A snowy tip over a cone (pine tier or roof), its lower edge scalloped like settled snow. */
function coneCap(mesh: THREE.Mesh, cover: number, drip: number, lobes: number): THREE.BufferGeometry {
  const params = (mesh.geometry as THREE.ConeGeometry).parameters;
  const R = params.radius;
  const H = params.height;
  const h = H * cover + 0.018;
  const r = (R * cover) * 1.06 + 0.012;
  const g = new THREE.ConeGeometry(r, h, params.radialSegments, 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i += 1) {
    if (p.getY(i) > -h / 2 + 1e-4) continue;
    const a = Math.atan2(p.getZ(i), p.getX(i));
    p.setY(i, p.getY(i) - drip * Math.pow(Math.max(0, Math.cos(a * lobes)), 2));
  }
  g.computeVertexNormals();
  g.translate(0, H / 2 - h / 2 + 0.016, 0);
  mesh.updateWorldMatrix(true, false);
  g.applyMatrix4(mesh.matrixWorld);
  return snowPaint(g, snowTone);
}

/** A small snowman in a knit hat and scarf (vertex-coloured, origin on the ground, facing +z). */
function snowman(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: THREE.ColorRepresentation | ((p: THREE.Vector3, n: THREE.Vector3) => THREE.Color)) => parts.push(snowPaint(g, c));
  const body = (p: THREE.Vector3, n: THREE.Vector3) => new THREE.Color().copy(SNOW_SHADE).lerp(SNOW, THREE.MathUtils.smoothstep(n.y + p.y * 0.4, -0.4, 0.6));
  const sphere = (r: number, y: number, sy = 1) => new THREE.SphereGeometry(r, 20, 14).scale(1, sy, 1).translate(0, y, 0);
  add(sphere(0.13, 0.112, 0.9), body);
  add(sphere(0.097, 0.288), body);
  add(sphere(0.072, 0.43), body);
  const coal = '#2c2b33';
  const onHead = (ax: number, ay: number, r: number) => {
    const d = new THREE.Vector3(Math.sin(ax) * Math.cos(ay), Math.sin(ay), Math.cos(ax) * Math.cos(ay)).multiplyScalar(0.07);
    return new THREE.SphereGeometry(r, 8, 6).translate(d.x, 0.43 + d.y, d.z);
  };
  for (const s of [-1, 1]) add(onHead(s * 0.36, 0.22, 0.0115), coal);
  for (let i = 0; i < 5; i += 1) add(onHead((i - 2) * 0.2, -0.3 - Math.cos((i - 2) * 0.55) * 0.06, 0.0068), coal);
  for (const [y, z] of [
    [0.33, 0.088],
    [0.29, 0.097],
    [0.25, 0.093],
  ] as [number, number][]) add(new THREE.SphereGeometry(0.0115, 8, 6).translate(0, y, z), coal);
  add(new THREE.ConeGeometry(0.015, 0.075, 8).rotateX(Math.PI / 2).translate(0, 0.425, 0.104), '#f39a3d');
  // a berry-pink scarf with a tail, and a little icy-blue bobble hat
  add(new THREE.TorusGeometry(0.073, 0.019, 8, 22).rotateX(Math.PI / 2).translate(0, 0.362, 0), '#ef7189');
  add(new THREE.BoxGeometry(0.036, 0.1, 0.018).rotateZ(0.18).translate(0.048, 0.315, 0.072), '#ef7189');
  add(new THREE.SphereGeometry(0.069, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.12, 1).translate(0, 0.468, 0), '#94c1f0');
  add(new THREE.TorusGeometry(0.069, 0.015, 6, 20).rotateX(Math.PI / 2).translate(0, 0.472, 0), '#76a8e2');
  add(new THREE.IcosahedronGeometry(0.026, 1).translate(0, 0.553, 0), '#fff8ee');
  // twig arms
  for (const s of [-1, 1]) {
    const arm = new THREE.CylinderGeometry(0.006, 0.009, 0.17, 5).translate(0, 0.085, 0).rotateZ(-s * 1.0).translate(s * 0.085, 0.3, 0);
    add(arm, '#8a5a36');
    const twig = new THREE.CylinderGeometry(0.004, 0.005, 0.05, 4).translate(0, 0.025, 0).rotateZ(-s * 0.35).translate(s * 0.19, 0.36, 0);
    add(twig, '#8a5a36');
  }
  return mergeGeometries(parts)!;
}

/** Soft drifts of settled snow on the lawn (kept off the path, the pond, the week bed and visitors' spots): x, z, r. */
export const DRIFTS: readonly (readonly [number, number, number])[] = [
  [-0.62, 0.72, 0.2],
  [0.42, -0.98, 0.17],
  [-1.6, 0.08, 0.24],
  [1.3, 0.9, 0.22],
  [0.98, 2.06, 0.19],
  [-1.18, 1.86, 0.18],
  [-2.35, -0.6, 0.26],
  // (b10: from (2.45, 0.6): a plant grows there now, by the week bed in front of the bigger cottage; the drift lies at
  // the bush's foot)
  [2.45, 0.95, 0.22],
  [-0.3, -2.3, 0.25],
];

/** Drift mesh resolution: rings out from the crest, steps around. */
const DRIFT_RINGS = 6;
const DRIFT_AROUND = 20;
const DRIFT_RIM = new THREE.Color('#dce8f4');

/**
 * One drift: a low mound that follows the lawn and feathers into it. Its height falls to nothing at a wobbly
 * outline with a flat tangent there, and the rim sits just under the ground, so there is no hard white edge (the
 * old drifts were flattened half-spheres: flat white discs with a rim). A main mound and two smaller humps make it
 * lumpy, the crest leans downwind, the shaded slopes and the thin rim take a cool blue tint. Within the old drift's
 * outline (≤ 1.1 r × 0.9 r).
 */
export function snowDrift(x: number, z: number, r: number, i: number): THREE.BufferGeometry {
  const rand = seededRandom(700 + i);
  const yaw = i * 1.3;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const H = r * 0.4;
  // two smaller humps off to either side
  const hx = (rand() - 0.5) * 0.9;
  const hz = (rand() - 0.5) * 0.6;
  const kx = -hx * 0.8 + (rand() - 0.5) * 0.3;
  const kz = -hz * 0.8 + (rand() - 0.5) * 0.3;
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  for (let k = 0; k <= DRIFT_RINGS; k += 1) {
    const rho = k / DRIFT_RINGS;
    const steps = k === 0 ? 1 : DRIFT_AROUND;
    for (let j = 0; j < steps; j += 1) {
      const a = (j / DRIFT_AROUND) * Math.PI * 2;
      const edge = 1 + 0.1 * (noise3(Math.cos(a) * 1.3 + i * 3.1, 0, Math.sin(a) * 1.3, 61) - 0.5) * 2;
      const u = Math.cos(a) * rho * edge; // in drift radii
      const v = Math.sin(a) * rho * edge * 0.82;
      const main = Math.pow(Math.max(0, 1 - rho * rho), 1.6);
      const d2 = ((u - hx) ** 2 + (v - hz) ** 2) / 0.3;
      const e2 = ((u - kx) ** 2 + (v - kz) ** 2) / 0.22;
      const hump = (0.5 * Math.pow(Math.max(0, 1 - d2), 2) + 0.32 * Math.pow(Math.max(0, 1 - e2), 2)) * main;
      const lump = 1 + (noise3(u * 2.4 + i, 0, v * 2.4 - i, 33) - 0.5) * 0.45;
      const lean = 1 + 0.22 * u; // the crest leans downwind
      const h = H * (main * lump * lean + hump);
      const wx = x + (u * cy - v * sy) * r;
      const wz = z + (u * sy + v * cy) * r;
      pos.push(wx, groundHeight(wx, wz) + h - 0.012, wz);
      c.copy(SNOW).lerp(DRIFT_RIM, THREE.MathUtils.smoothstep(rho, 0.55, 1) * 0.75);
      col.push(c.r, c.g, c.b);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < DRIFT_AROUND; j += 1) idx.push(0, 1 + ((j + 1) % DRIFT_AROUND), 1 + j);
  for (let k = 1; k < DRIFT_RINGS; k += 1) {
    const a0 = 1 + (k - 1) * DRIFT_AROUND;
    const b0 = 1 + k * DRIFT_AROUND;
    for (let j = 0; j < DRIFT_AROUND; j += 1) {
      const j1 = (j + 1) % DRIFT_AROUND;
      idx.push(a0 + j, a0 + j1, b0 + j1, a0 + j, b0 + j1, b0 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the shaded slopes darken a touch (like the caps), the thin rim stays cool
  const n = g.getAttribute('normal');
  const cc = g.getAttribute('color');
  for (let k = 0; k < cc.count; k += 1) {
    c.fromBufferAttribute(cc as THREE.BufferAttribute, k).lerp(SNOW_SHADE, (1 - THREE.MathUtils.smoothstep(n.getY(k), 0.6, 0.97)) * 0.65);
    cc.setXYZ(k, c.r, c.g, c.b);
  }
  return g.toNonIndexed();
}

function drifts(): THREE.BufferGeometry {
  return mergeGeometries(DRIFTS.map(([x, z, r], i) => snowDrift(x, z, r, i)))!;
}

/**
 * Winter dressing: snow caps on the tree crowns, the woodland pines and the cottage roof, a snowman by the
 * cottage door and a few drifts on the lawn — merged into ONE vertex-coloured mesh ordered
 * [pines | crowns | snowman + drifts | roof] so any place can draw just its own contiguous slice.
 */
export function buildWinterDressing(src: WinterSources): WinterDressing {
  // Pine tiers overlap (each skirt hides the shoulders of the tier below), so their snow lies on the tiers'
  // own up-facing surfaces — the lobed skirts you can see — instead of a cone over each tip.
  const pines = src.pineTiers.length ? mergeGeometries(src.pineTiers.map((m) => crownCap(m, 0.014, 0.6)))! : null;
  const crowns = src.crowns.length ? mergeGeometries(src.crowns.map((m) => crownCap(m)))! : null;
  const man = snowman();
  man.applyMatrix4(
    new THREE.Matrix4().compose(
      new THREE.Vector3(src.snowman.x, groundHeight(src.snowman.x, src.snowman.z) - 0.01, src.snowman.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), src.snowman.yaw),
      new THREE.Vector3(1.1, 1.1, 1.1),
    ),
  );
  const ground = mergeGeometries([man, drifts()])!;
  // (b4 r3, world) how much of `ground` is the snowman: the only piece that casts (below)
  const manCount = man.getAttribute('position').count;
  man.dispose();
  const roof = src.roof ? coneCap(src.roof, 0.6, 0.045, 8) : null;
  const pieces = [pines, crowns, ground, roof];
  const counts = pieces.map((g) => (g ? g.getAttribute('position').count : 0));
  const start = { pines: 0, crowns: counts[0]!, man: counts[0]! + counts[1]!, roof: counts[0]! + counts[1]! + counts[2]! };
  const total = start.roof + counts[3]!;
  const geo = mergeGeometries(pieces.filter((g): g is THREE.BufferGeometry => !!g))!;
  for (const g of pieces) g?.dispose();
  geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: '#1a2230' });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'winter-dressing';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.dynamic = true;
  mesh.visible = false;
  // (b4 r3, world) only the snowman draws into the shadow map: the caps lie on crowns, pine tiers and the roof that cast
  // already, and the drifts are flat (4.6k of a phone's shadow-map triangles in woodland winter, no shadow lost)
  shadowPass(mesh, { start: start.man, count: manCount });
  return {
    mesh,
    setScene: ({ pines: p, trees, roof: r }) => {
      const from = p && trees ? start.pines : trees ? start.crowns : start.man;
      const to = r ? total : start.roof;
      geo.setDrawRange(from, Math.max(0, to - from));
    },
  };
}
