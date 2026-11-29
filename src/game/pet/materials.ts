/**
 * Companion material kit.
 *
 * `ToonGloss` — a stylized "vinyl toy" shader built to match the owner's
 * reference art: soft two-tone wrap lighting, vertical color gradient,
 * screen-space oval gloss highlight (the white oval in every reference),
 * jelly bottom band (stage 1), fresnel rim, plus surface patterns:
 *   1 = star field (Starbloom), 2 = iridescent prism + stars,
 *   3 = seed spots + hatch cracks (Seedling Pod), 4 = leaf vein (via aLeaf),
 *   5 = clear crystal glass (Prism Guardian, owner request): clear centre, cool dense edges,
 *       prismatic fringe, window streaks, a refracted rainbow arch; alpha rises at the rim.
 * Every body also gets a soft underside occlusion (weight, volume) and a face-clear zone that keeps
 * star / glitter patterns off the eyes and mouth.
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
uniform vec4 uLeafA;
uniform vec4 uLeafB;
uniform vec4 uRainbow;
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
uniform float uOcc;
uniform vec4 uFaceClear;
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
  // (a) Inset two-tone (ref 1): a darker leaf-in-a-leaf nudged toward one edge.
  float iv = clamp((vLeaf.y - 0.12) / 0.8, 0.0, 1.0);
  float iw = 0.56 * pow(sin(3.14159 * iv), 0.8);
  float inner = smoothstep(iw, iw - 0.07, abs(vLeaf.x - uLeafA.y)) * step(0.02, iw);
  base = mix(base, uBandColor, inner * uLeafA.x);
  // (b) Crease / midrib line (refs 2-3): runs from uLeafB.x to uLeafB.y along the leaf, bowed by uLeafB.w.
  float vk = clamp((vLeaf.y - uLeafB.x) / max(0.001, uLeafB.y - uLeafB.x), 0.0, 1.0);
  float veinX = vLeaf.x - uLeafB.z - uLeafB.w * sin(vk * 3.14159);
  float veinW = mix(0.075, 0.035, vk);
  float vein = smoothstep(veinW, veinW * 0.45, abs(veinX))
    * smoothstep(uLeafB.x, uLeafB.x + 0.05, vLeaf.y) * smoothstep(uLeafB.y, uLeafB.y - 0.08, vLeaf.y);
  base = mix(base, uVeinColor, vein * uLeafA.z);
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

  // Underside occlusion: under the head, the arms and the belly, in a deeper, more saturated tone.
  float under = smoothstep(0.05, -0.75, vWorldNormal.y) * uOcc;
  col = mix(col, col * mix(vec3(0.8), base * 0.95, 0.35), under);

  // Face-clear zone (object space ellipse on the front of the head): patterns stay off the face.
  float faceMask = 0.0;
  if (uFaceClear.w > 0.5) {
    vec2 fq = vec2(vObjPos.x / uFaceClear.y, (vObjPos.y - uFaceClear.x) / uFaceClear.z);
    faceMask = smoothstep(1.0, 0.72, length(fq)) * smoothstep(-0.05, 0.1, vObjPos.z);
  }

  // Facets (crystals, gems): each flat face a slightly different tone, with a crisp bright edge.
  if (uFlat > 0.5) {
    float facet = tcHash12(floor((N.xy + 1.0) * 7.0) + 0.37);
    col *= 0.88 + 0.24 * facet;
    col += uRimColor * smoothstep(0.55, 0.92, 1.0 - max(dot(N, V), 0.0)) * 0.22;
  }

  float alpha = uOpacity;
  if (uPattern > 4.5) {
    // Clear crystal glass: a bright, clear centre; cool, denser edges where light crosses more glass.
    float edge = 1.0 - max(dot(N, V), 0.0);
    vec3 clear = mix(base, vec3(1.0), 0.2) * mix(vec3(1.0), uLightColor, 0.5);
    col = mix(clear, uBandColor * mix(vec3(1.0), uAmbient, 0.35), smoothstep(0.12, 0.95, edge) * 0.85);
    col *= mix(0.86, 1.04, diff);
    // dispersion: a thin prismatic fringe just inside the silhouette
    vec3 disp = 0.55 + 0.45 * cos(6.2831 * (edge * 1.6 - vObjPos.y * 0.3 + uTime * 0.02 + vec3(0.0, 0.33, 0.67)));
    col = mix(col, disp, smoothstep(0.5, 0.88, edge) * (1.0 - smoothstep(0.9, 1.0, edge)) * 0.28 * uPatternStrength);
    // cut-crystal facets: broad planes of slightly different brightness that shift as the form turns
    // irregular polygon facets (Voronoi cells over the view normal), like a cut stone
    vec2 vg = (N.xy + 1.0) * 2.6;
    vec2 vi = floor(vg);
    vec2 vf = fract(vg);
    float best = 9.0;
    vec2 cell = vi;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 o = vec2(float(i), float(j));
        vec2 r = o + tcHash22(vi + o) * 0.9 - vf;
        float d = dot(r, r);
        if (d < best) { best = d; cell = vi + o; }
      }
    }
    float cut = tcHash12(cell + 1.7);
    col *= 0.9 + 0.18 * cut;
    col = mix(col, col * vec3(0.94, 0.97, 1.06), step(0.5, tcHash12(cell + 4.2)) * 0.6);
    // reflected window streaks (view space, so they glide over the form as it turns)
    float sd = dot(N.xy, vec2(-0.62, 0.78));
    float streak = smoothstep(0.06, 0.0, abs(sd - 0.4)) * 0.7 + smoothstep(0.03, 0.0, abs(sd - 0.55)) * 0.5;
    col += vec3(1.0) * streak * step(0.0, N.z) * (1.0 - faceMask) * (1.0 - smoothstep(0.75, 0.95, edge));
    // light gathering low inside the crystal
    col += uBandColor * 0.16 * smoothstep(0.55, 0.0, length(vObjPos.xy - vec2(0.0, uYMax * 0.28)));
    alpha = mix(uOpacity, 1.0, smoothstep(0.3, 0.9, edge));
  }

  // Jelly bottom band (world-space down-facing)
  float fres = pow(1.0 - max(dot(N, V), 0.0), 2.2);
  float band = smoothstep(-0.25, -0.8, vWorldNormal.y) * (1.0 - fres * 0.4) * uBand;
  col = mix(col, uBandColor * mix(vec3(1.0), uAmbient, 0.5), band);

  // Fresnel rim (back-lit glow)
  col += uRimColor * fres * uRim * mix(1.0, 1.4, uNight);

  // Crisp specular glint: small and sharp (a wide, soft one read as a smudge beside the gloss oval)
  vec3 Hh = normalize(L + V);
  float spec = smoothstep(0.9915, 0.9955, max(dot(N, Hh), 0.0)) * uSpec * 2.2;
  col += uLightColor * spec;

  // Stylized oval gloss (screen-space, like the white oval in the refs)
  vec2 q = N.xy - uGlossPos;
  float ca = cos(uGlossAngle), sa = sin(uGlossAngle);
  q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y) / uGlossSize;
  float gloss = smoothstep(1.0, 0.82, length(q)) * step(0.0, N.z) * uGloss;
  col = mix(col, vec3(1.0), gloss * 0.9);

  // Surface patterns
  if ((uPattern > 0.5 && uPattern < 2.5) || uPattern > 4.5) {
    // Starbloom: a dense star field (as drawn). Prism / glass: a few sparse glints, not glitter noise.
    vec2 suv = vec2(atan(vObjPos.x, vObjPos.z) * 0.75, vObjPos.y * 1.15);
    float st = uPattern < 1.5
      ? tcSparkles(suv, 7.0, uTime, 0.5) + tcSparkles(suv + 2.3, 13.0, uTime * 1.2, 0.3) * 0.5
      : tcSparkles(suv, 6.0, uTime * 0.8, 0.16) * 0.9;
    vec3 starCol = uPattern > 1.5 ? vec3(1.0, 0.99, 0.95) : vec3(0.86, 0.95, 1.0);
    col += starCol * st * uPatternStrength * (1.0 - faceMask);
  }
  if ((uPattern > 1.5 && uPattern < 2.5) || uPattern > 4.5) {
    // Iridescent prism sheen: view-dependent rainbow + a soft rainbow arc on the belly.
    vec3 rainbow = 0.5 + 0.5 * cos(6.2831 * (fres * 0.85 + vObjPos.y * 0.7 + uTime * 0.03 + vec3(0.0, 0.33, 0.67)));
    if (uPattern < 4.5) col = mix(col, col * 0.75 + rainbow * 0.45, clamp(fres * 0.55, 0.0, 0.6) * uPatternStrength);
    // Soft rainbow arch across the front (owner ref 4): concentric hue stripes, fading at the ends.
    float rd = length(vObjPos.xy - uRainbow.xy) - uRainbow.z;
    float above = smoothstep(uRainbow.y - 0.02, uRainbow.y + uRainbow.z * 0.35, vObjPos.y);
    float band = smoothstep(uRainbow.w, uRainbow.w * 0.45, abs(rd)) * smoothstep(0.0, 0.12, vObjPos.z) * above;
    vec3 stripes = 0.6 + 0.4 * cos(6.2831 * ((rd / uRainbow.w) * 0.42 + 0.05 + vec3(0.0, 0.33, 0.67)));
    col = mix(col, stripes * 1.08, band * (uPattern > 4.5 ? 0.5 : 0.42) * uPatternStrength);
  }

  #ifdef USE_LEAF
  // (c) Glitter on the guardian's leaves (ref 4).
  if (uLeafA.w > 0.001) col += vec3(1.0, 0.99, 0.94) * tcSparkles(vLeaf * vec2(1.1, 2.6), 3.2, uTime, 0.55) * uLeafA.w;
  #endif

  // Hatch cracks (seed)
  if (uCrack > 0.001) {
    vec2 cuv = vec2(atan(vObjPos.x, vObjPos.z) * 2.0, vObjPos.y * 5.0);
    float n = abs(tcNoise(cuv * 2.2) - 0.5);
    float crack = smoothstep(0.035 * uCrack + 0.005, 0.0, n) * smoothstep(0.1, 0.55, h) * step(0.0, vObjPos.z + 0.15);
    col += vec3(1.0, 0.85, 0.45) * crack * (1.5 + uCrack * 2.0);
  }

  col += uEmissive;
  col = mix(col, vec3(1.0, 0.97, 0.9) * 1.12, uFlash);
  gl_FragColor = vec4(col, alpha);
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
  /** Inset two-tone strength (0 = single colour). */
  leafInner?: number;
  /** Shift of the inset leaf across the width (u, -1..1). */
  leafShift?: number;
  /** Crease/midrib line: strength, start/end along the leaf (0..1), offset across (u) and bow. */
  vein?: number;
  veinRange?: [number, number];
  veinOffset?: number;
  veinBow?: number;
  /** Glitter sparkles on the leaf surface. */
  leafSparkle?: number;
  /** Rainbow arch for pattern 2: [centreX, centreY, radius, halfWidth] in object space. */
  rainbow?: [number, number, number, number];
  emissive?: THREE.ColorRepresentation;
  pattern?: 0 | 1 | 2 | 3 | 5;
  /** Underside occlusion strength (default 0.4; 0 for crystals, gems and glass). */
  occ?: number;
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
      uLeafA: { value: new THREE.Vector4(o.leafInner ?? 0, o.leafShift ?? -0.12, o.vein ?? 0.9, o.leafSparkle ?? 0) },
      uLeafB: { value: new THREE.Vector4(...(o.veinRange ?? [0.04, 0.88]), o.veinOffset ?? 0, o.veinBow ?? 0.06) },
      uRainbow: { value: new THREE.Vector4(...(o.rainbow ?? [0, 0.6, 0.5, 0.07])) },
      uEmissive: { value: col(o.emissive ?? '#000000') },
      uFlash: { value: 0 },
      uPattern: { value: o.pattern ?? 0 },
      uPatternStrength: { value: o.patternStrength ?? 1 },
      uCrack: { value: 0 },
      uFlat: { value: o.flat ? 1 : 0 },
      uOpacity: { value: o.opacity ?? 1 },
      uOcc: { value: o.occ ?? (o.flat || o.pattern === 5 ? 0 : o.leaf ? 0.15 : 0.4) },
      uFaceClear: { value: new THREE.Vector4(0, 1, 1, 0) },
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
