/**
 * Ambient sparkle field — four-point star sprites orbiting the companion
 * (gold for Blossom, starlight for Starbloom, rainbow motes for Prism).
 * One Points draw call; motion happens in the vertex shader.
 */
import * as THREE from 'three';
import { PET_GLOBALS } from './materials';

export interface SparkleField {
  points: THREE.Points;
  update: (t: number, intensity: number) => void;
  dispose: () => void;
}

export const POINT_SCALE = { value: 600 };
/** Largest point sprite in drawing-buffer pixels (set with POINT_SCALE): no sprite ever floods the lens. */
export const POINT_MAX = { value: 256 };

const VERT = /* glsl */ `
attribute float aSeed;
attribute float aSize;
uniform float uTime;
uniform float uPointScale;
uniform float uPointMax;
uniform float uIntensity;
varying float vSeed;
varying float vTw;
void main() {
  vSeed = aSeed;
  float ang = uTime * (0.12 + aSeed * 0.25) + aSeed * 31.0;
  float c = cos(ang), s = sin(ang);
  vec3 p = vec3(c * position.x - s * position.z, position.y + 0.06 * sin(uTime * (0.8 + aSeed) + aSeed * 12.0), s * position.x + c * position.z);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vTw = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * (1.6 + aSeed * 2.4) + aSeed * 40.0), 2.0);
  // keep the face clean: no motes drifting in front of it (the whole front of the head), none right at the lens
  float front = smoothstep(0.0, 0.2, p.z) * (1.0 - smoothstep(0.55, 0.85, abs(p.x)));
  vTw *= (1.0 - front) * smoothstep(1.2, 2.4, -mv.z);
  gl_PointSize = min(aSize * uPointScale / -mv.z * (0.5 + 0.5 * vTw) * uIntensity, uPointMax);
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uRainbow;
uniform float uTime;
varying float vSeed;
varying float vTw;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float core = smoothstep(0.16, 0.0, length(d));
  float rx = max(0.0, 1.0 - abs(d.x) / 0.035) * max(0.0, 1.0 - abs(d.y) / 0.5);
  float ry = max(0.0, 1.0 - abs(d.y) / 0.035) * max(0.0, 1.0 - abs(d.x) / 0.5);
  float a = clamp(core + (rx + ry) * 0.85, 0.0, 1.0) * vTw;
  if (a < 0.01) discard;
  vec3 col = uColor;
  if (uRainbow > 0.5) col = mix(col, 0.55 + 0.45 * cos(6.2831 * (vSeed + uTime * 0.05 + vec3(0.0, 0.33, 0.67))), 0.6);
  gl_FragColor = vec4(col * (1.2 + core * 1.5), a);
  #include <colorspace_fragment>
}
`;

export function createSparkleField(o: {
  count: number;
  color: THREE.ColorRepresentation;
  radius: number;
  height: [number, number];
  size: number;
  rainbow?: boolean;
}): SparkleField {
  const pos = new Float32Array(o.count * 3);
  const seed = new Float32Array(o.count);
  const size = new Float32Array(o.count);
  for (let i = 0; i < o.count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const r = o.radius * (0.65 + Math.random() * 0.35);
    pos[i * 3] = Math.sin(a) * r;
    pos[i * 3 + 1] = o.height[0] + Math.random() * (o.height[1] - o.height[0]);
    pos[i * 3 + 2] = Math.cos(a) * r;
    seed[i] = Math.random();
    size[i] = o.size * (0.6 + Math.random() * 0.8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: PET_GLOBALS.uTime,
      uPointScale: POINT_SCALE,
      uPointMax: POINT_MAX,
      uIntensity: { value: 1 },
      uColor: { value: new THREE.Color(o.color) },
      uRainbow: { value: o.rainbow ? 1 : 0 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return {
    points,
    update: (_t, intensity) => {
      mat.uniforms.uIntensity!.value = intensity;
    },
    dispose: () => {
      geo.dispose();
      mat.dispose();
    },
  };
}
