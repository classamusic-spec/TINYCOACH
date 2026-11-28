/**
 * Companion material kit.
 *
 * `ToonGloss` — a stylized "vinyl toy" shader built to match the owner's
 * reference art: soft two-tone wrap lighting, vertical color gradient,
 * screen-space oval gloss highlight (the white oval in every reference),
 * jelly bottom band (stage 1), fresnel rim, plus surface patterns:
 *   1 = star field (Starbloom), 2 = iridescent prism + stars (Prism),
 *   3 = seed spots + hatch cracks (Seedling Pod), 4 = leaf vein (via aLeaf).
 *
 * `Outline` — inverted-hull ink line (BackSide, normal-extruded) giving the
 * thick sticker outlines from the references.
 *
 * All materials share `PET_GLOBALS` (time, key light, ambient) so lighting
 * matches the world's time of day with one uniform write per frame.
 */
import * as THREE from 'three';

export const PET_GLOBALS = {
  uTime: { value: 0 },
  uLightDirV: { value: new THREE.Vector3(0.4, 0.7, 0.6).normalize() },
  uLightColor: { value: new THREE.Color(1, 0.98, 0.94) },
  uAmbient: { value: new THREE.Color(0.86, 0.9, 0.96) },
  uNight: { value: 0 },
};

const NOISE_GLSL = /* glsl */ `
float tcHash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 tcHash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float tcNoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
  return mix(mix(tcHash12(i), tcHash12(i+vec2(1,0)), u.x), mix(tcHash12(i+vec2(0,1)), tcHash12(i+vec2(1,1)), u.x), u.y); }
// Four-point sparkle field on a 2D domain.
float tcSparkles(vec2 uv, float scale, float t, float density){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  vec2 r = tcHash22(id);
  vec2 d = f - (r - 0.5) * 0.55;
  float present = step(1.0 - density, tcHash12(id + 3.1));
  float size = mix(0.05, 0.16, tcHash12(id + 7.7));
  float core = smoothstep(size * 0.55, 0.0, length(d));
  float rx = max(0.0, 1.0 - abs(d.x) / (size * 0.18)) * max(0.0, 1.0 - abs(d.y) / (size * 2.2));
  float ry = max(0.0, 1.0 - abs(d.y) / (size * 0.18)) * max(0.0, 1.0 - abs(d.x) / (size * 2.2));
  float tw = 0.55 + 0.45 * sin(t * (1.5 + r.x * 2.0) + r.y * 6.283);
  return present * (core + (rx + ry) * 0.9) * tw;
}
`;

const VERT = /* glsl */ `
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vObjPos;
varying vec3 vWorldNormal;
#ifdef USE_LEAF
attribute vec2 aLeaf;
varying vec2 vLeaf;
#endif
#ifdef USE_VCOLOR
attribute vec3 color;
varying vec3 vColor;
#endif
void main() {
  vObjPos = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormalV = normalize(normalMatrix * normal);
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  #ifdef USE_LEAF
  vLeaf = aLeaf;
  #endif
  #ifdef USE_VCOLOR
  vColor = color;
  #endif
  gl_Position = projectionMatrix * mv;
}
`;

const FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uBottom;
uniform float uYMin;
uniform float uYMax;
uniform vec3 uShade;
uniform vec3 uRimColor;
uniform float uRim;
uniform float uSpec;
uniform float uGloss;
uniform vec2 uGlossPos;
uniform vec2 uGlossSize;
uniform float uGlossAngle;
uniform vec3 uBandColor;
uniform float uBand;
uniform vec3 uVeinColor;
uniform vec3 uEmissive;
uniform float uFlash;
uniform float uPattern;
uniform float uPatternStrength;
uniform float uCrack;
uniform float uFlat;
uniform float uOpacity;
uniform float uTime;
uniform vec3 uLightDirV;
uniform vec3 uLightColor;
uniform vec3 uAmbient;
uniform float uNight;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vObjPos;
varying vec3 vWorldNormal;
#ifdef USE_LEAF
varying vec2 vLeaf;
#endif
#ifdef USE_VCOLOR
varying vec3 vColor;
#endif
${NOISE_GLSL}

void main() {
  vec3 N = normalize(vNormalV);
  if (uFlat > 0.5) N = normalize(cross(dFdx(vViewPos), dFdy(vViewPos)));
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(-vViewPos);
  vec3 L = normalize(uLightDirV);

  float h = clamp((vObjPos.y - uYMin) / max(0.0001, uYMax - uYMin), 0.0, 1.0);
  vec3 base = mix(uBottom, uTop, smoothstep(0.0, 1.0, h));
  #ifdef USE_VCOLOR
  base *= vColor;
  #endif

  #ifdef USE_LEAF
  // Two-tone leaf like the references: darker inner half + crisp vein.
  float inner = smoothstep(0.15, -0.55, vLeaf.x) * smoothstep(0.02, 0.2, vLeaf.y) * smoothstep(1.0, 0.75, vLeaf.y);
  base = mix(base, uBandColor, inner * 0.75);
  float veinX = vLeaf.x - 0.06 * sin(vLeaf.y * 3.14159);
  float vein = smoothstep(0.075, 0.02, abs(veinX)) * smoothstep(0.03, 0.12, vLeaf.y) * smoothstep(0.92, 0.7, vLeaf.y);
  base = mix(base, uVeinColor, vein * 0.9);
  #endif

  // Seed spots (stage 0)
  if (uPattern > 2.5 && uPattern < 3.5) {
    // Soft round speckles, like a robin's egg.
    vec2 suv = vec2(atan(vObjPos.x, vObjPos.z) * 1.15, vObjPos.y * 3.4);
    vec2 g = suv * vec2(2.6, 1.9);
    vec2 id = floor(g);
    vec2 f = fract(g) - 0.5;
    vec2 o = (tcHash22(id) - 0.5) * 0.45;
    float r = mix(0.1, 0.2, tcHash12(id + 1.3));
    float spots = smoothstep(r, r - 0.05, length(f - o)) * step(0.4, tcHash12(id + 9.1)) * smoothstep(0.08, 0.25, h);
    base = mix(base, uBandColor, spots * 0.6);
  }

  // Soft two-tone wrap lighting
  float ndl = dot(N, L);
  float diff = smoothstep(-0.3, 0.6, ndl);
  vec3 lit = base * uLightColor;
  vec3 shade = base * uShade * uAmbient;
  vec3 col = mix(shade, lit, diff);

  // Jelly bottom band (world-space down-facing)
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  float band = smoothstep(-0.25, -0.8, vWorldNormal.y) * (1.0 - fres * 0.4) * uBand;
  col = mix(col, uBandColor * mix(vec3(1.0), uAmbient, 0.5), band);

  // Fresnel rim (back-lit glow)
  col += uRimColor * fres * uRim * mix(1.0, 1.4, uNight);

  // Crisp specular
  vec3 Hh = normalize(L + V);
  float spec = smoothstep(0.965, 0.985, max(dot(N, Hh), 0.0)) * uSpec;
  col += uLightColor * spec;

  // Stylized oval gloss (screen-space, like the white oval in the refs)
  vec2 q = N.xy - uGlossPos;
  float ca = cos(uGlossAngle), sa = sin(uGlossAngle);
  q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y) / uGlossSize;
  float gloss = smoothstep(1.0, 0.82, length(q)) * step(0.0, N.z) * uGloss;
  col = mix(col, vec3(1.0), gloss * 0.9);

  // Surface patterns
  if (uPattern > 0.5 && uPattern < 2.5) {
    vec2 suv = vec2(atan(vObjPos.x, vObjPos.z) * 0.75, vObjPos.y * 1.15);
    float st = tcSparkles(suv, 7.0, uTime, 0.5) + tcSparkles(suv + 2.3, 13.0, uTime * 1.2, 0.45) * 0.55;
    vec3 starCol = uPattern > 1.5 ? vec3(1.0, 0.98, 0.9) : vec3(0.86, 0.95, 1.0);
    col += starCol * st * uPatternStrength;
  }
  if (uPattern > 1.5 && uPattern < 2.5) {
    // Iridescent prism sheen: view-dependent rainbow + a soft rainbow arc on the belly.
    vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (fres * 0.85 + vObjPos.y * 0.7 + uTime * 0.03 + vec3(0.0, 0.33, 0.67)));
    col = mix(col, col * 0.75 + rainbow * 0.45, clamp(fres * 0.55, 0.0, 0.6) * uPatternStrength);
    // Rainbow smile across the belly (owner ref 4): concentric hue stripes.
    float rd = length(vObjPos.xy - vec2(0.0, 0.02)) - 0.3;
    float band = smoothstep(0.075, 0.045, abs(rd)) * step(0.0, vObjPos.z) * step(vObjPos.y, 0.34);
    vec3 stripes = 0.55 + 0.45 * cos(6.2831 * ((rd + 0.07) / 0.14 * 0.85 + vec3(0.0, 0.33, 0.67)));
    col = mix(col, stripes * 1.05, band * 0.55 * uPatternStrength);
  }

  // Hatch cracks (seed)
  if (uCrack > 0.001) {
    vec2 cuv = vec2(atan(vObjPos.x, vObjPos.z) * 2.0, vObjPos.y * 5.0);
    float n = abs(tcNoise(cuv * 2.2) - 0.5);
    float crack = smoothstep(0.035 * uCrack + 0.005, 0.0, n) * smoothstep(0.1, 0.55, h) * step(0.0, vObjPos.z + 0.15);
    col += vec3(1.0, 0.85, 0.45) * crack * (1.5 + uCrack * 2.0);
  }

  col += uEmissive;
  col = mix(col, vec3(1.0, 0.97, 0.9) * 1.12, uFlash);
  gl_FragColor = vec4(col, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface ToonGlossOptions {
  top: THREE.ColorRepresentation;
  bottom?: THREE.ColorRepresentation;
  yMin?: number;
  yMax?: number;
  shade?: THREE.ColorRepresentation;
  rim?: number;
  rimColor?: THREE.ColorRepresentation;
  spec?: number;
  gloss?: number;
  glossPos?: [number, number];
  glossSize?: [number, number];
  glossAngle?: number;
  band?: number;
  bandColor?: THREE.ColorRepresentation;
  veinColor?: THREE.ColorRepresentation;
  emissive?: THREE.ColorRepresentation;
  pattern?: 0 | 1 | 2 | 3;
  patternStrength?: number;
  flat?: boolean;
  leaf?: boolean;
  vertexColors?: boolean;
  opacity?: number;
  transparent?: boolean;
  side?: THREE.Side;
  depthWrite?: boolean;
}

export type ToonGlossMaterial = THREE.ShaderMaterial & {
  uniforms: Record<string, THREE.IUniform> & {
    uFlash: THREE.IUniform<number>;
    uEmissive: THREE.IUniform<THREE.Color>;
    uCrack: THREE.IUniform<number>;
    uOpacity: THREE.IUniform<number>;
  };
};

const col = (c: THREE.ColorRepresentation) => new THREE.Color(c);

export function createToonGloss(o: ToonGlossOptions): ToonGlossMaterial {
  const defines: Record<string, string> = {};
  if (o.leaf) defines.USE_LEAF = '';
  if (o.vertexColors) defines.USE_VCOLOR = '';
  const m = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      uTop: { value: col(o.top) },
      uBottom: { value: col(o.bottom ?? o.top) },
      uYMin: { value: o.yMin ?? 0 },
      uYMax: { value: o.yMax ?? 1 },
      uShade: { value: col(o.shade ?? '#c8b8d8') },
      uRimColor: { value: col(o.rimColor ?? '#ffffff') },
      uRim: { value: o.rim ?? 0.25 },
      uSpec: { value: o.spec ?? 0.35 },
      uGloss: { value: o.gloss ?? 0 },
      uGlossPos: { value: new THREE.Vector2(...(o.glossPos ?? [-0.42, 0.5])) },
      uGlossSize: { value: new THREE.Vector2(...(o.glossSize ?? [0.2, 0.11])) },
      uGlossAngle: { value: o.glossAngle ?? 0.6 },
      uBandColor: { value: col(o.bandColor ?? o.bottom ?? o.top) },
      uBand: { value: o.band ?? 0 },
      uVeinColor: { value: col(o.veinColor ?? '#2f5e2a') },
      uEmissive: { value: col(o.emissive ?? '#000000') },
      uFlash: { value: 0 },
      uPattern: { value: o.pattern ?? 0 },
      uPatternStrength: { value: o.patternStrength ?? 1 },
      uCrack: { value: 0 },
      uFlat: { value: o.flat ? 1 : 0 },
      uOpacity: { value: o.opacity ?? 1 },
      uTime: PET_GLOBALS.uTime,
      uLightDirV: PET_GLOBALS.uLightDirV,
      uLightColor: PET_GLOBALS.uLightColor,
      uAmbient: PET_GLOBALS.uAmbient,
      uNight: PET_GLOBALS.uNight,
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: o.transparent ?? (o.opacity !== undefined && o.opacity < 1),
    side: o.side ?? THREE.FrontSide,
    depthWrite: o.depthWrite ?? true,
  });
  return m as ToonGlossMaterial;
}

const OUTLINE_VERT = /* glsl */ `
uniform float uThickness;
void main() {
  vec3 p = position + normal * uThickness;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;
const OUTLINE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform vec3 uAmbient;
uniform float uFlash;
void main() {
  vec3 c = uColor * mix(vec3(1.0), uAmbient, 0.35);
  c = mix(c, vec3(1.0, 0.95, 0.85), uFlash * 0.35);
  gl_FragColor = vec4(c, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export type OutlineMaterial = THREE.ShaderMaterial & {
  uniforms: { uThickness: THREE.IUniform<number>; uColor: THREE.IUniform<THREE.Color>; uOpacity: THREE.IUniform<number>; uFlash: THREE.IUniform<number> };
};

export function createOutline(color: THREE.ColorRepresentation, thickness: number, opacity = 1): OutlineMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uColor: { value: col(color) },
      uOpacity: { value: opacity },
      uAmbient: PET_GLOBALS.uAmbient,
      uFlash: { value: 0 },
    },
    vertexShader: OUTLINE_VERT,
    fragmentShader: OUTLINE_FRAG,
    side: THREE.BackSide,
    transparent: opacity < 1,
    depthWrite: opacity >= 1,
  }) as OutlineMaterial;
}

/** Flat "sticker" material for blush, eye highlights, mouth interiors. */
export function createSticker(color: THREE.ColorRepresentation, opacity = 1): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: opacity < 1,
    opacity,
    depthWrite: opacity >= 1,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
