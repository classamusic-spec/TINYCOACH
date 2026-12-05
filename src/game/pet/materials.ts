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
 * star / glitter patterns off the eyes and mouth. Bodies show ONE highlight (the gloss oval; the small
 * half-vector glint is kept for gems, crystals and leaves), the Sprout's jelly band is a crisp view-space
 * crescent with a pale rim inside the ink, night adds a cool moonlight rim, the seed draws one crack per
 * hatch breath, and `uDissolve` crossfades two forms pixel by pixel (reduced-motion hatch / evolution).
 * (b11 looks: pet/looks.ts) Three small touches a look may add, all off (black) in classic: winter's frosted edge
 * (`uFrostC`), spring's blossom flecks (`uFleckC`) and the night look's soft glow in the accents (`uGlowC` × the rig's
 * `uLookGlow`: calm halves it, reduced motion stills its breath).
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
  /** The sky the glass form reflects (zenith / horizon), from the world palette. */
  uSkyTop: { value: new THREE.Color('#5aaef0') },
  uSkyHorizon: { value: new THREE.Color('#d6ecf6') },
  /** World height of the lawn under the companion (PetRig.update): the ink under its feet is lifted onto it. */
  uGroundY: { value: 0 },
  /**
   * (b4 light) Mallow's hero rim: a soft rim of the hour's light on its silhouette (the grade's colour × strength,
   * written by the director), so a neutral-lit companion still belongs to a golden or dusky scene.
   */
  uHeroRim: { value: new THREE.Color(0, 0, 0) },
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
// A bold four-point star (concave diamond, like the ones drawn on Starbloom's sheet), anti-aliased.
float tcStar4(vec2 d, float r){
  vec2 a = abs(d) / r;
  float v = pow(a.x, 0.6) + pow(a.y, 0.6);
  float aa = fwidth(v) + 1e-3;
  return 1.0 - smoothstep(1.0 - aa, 1.0 + aa, v);
}
// Sparse bold stars: at most one per cell, sizes varied, a slow gentle twinkle.
float tcBoldStars(vec2 uv, float scale, float t, float density){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  vec2 r = tcHash22(id + 0.7);
  vec2 d = f - (r - 0.5) * 0.42;
  float present = step(1.0 - density, tcHash12(id + 5.3));
  float size = mix(0.13, 0.3, tcHash12(id + 2.9));
  float tw = 0.8 + 0.2 * sin(t * (0.9 + r.x * 1.4) + r.y * 6.283);
  return present * tcStar4(d, size) * tw;
}
// One zigzag hatch crack on a body around Y: centre angle c (rad, 0 = front), from y0 to y1, width w (object units).
float tcTri(float t){ return abs(fract(t) - 0.5) * 2.0 - 0.5; }
// Returns (glowing core, dark edge) coverage so a crack reads on the pale shell: a thin dark split with light inside.
vec2 tcCrack(vec3 p, float c, float y0, float y1, float seed, float w){
  // (no early return: derivatives must stay in uniform control flow)
  float t = clamp((p.y - y0) / (y1 - y0), 0.0, 1.0);
  float x = c + 0.15 * tcTri(t * 3.0 + seed);
  float da = abs(atan(p.x, p.z) - x);
  float d = da * length(p.xz);
  float aa = fwidth(d) + 1e-4;
  // (da < 1: never near the atan seam at the back, where the derivative jumps)
  float ww = w * smoothstep(0.0, 0.2, t) * smoothstep(1.0, 0.8, t) * step(y0, p.y) * step(p.y, y1) * step(da, 1.0);
  return vec2(1.0 - smoothstep(ww * 0.55 - aa, ww * 0.55 + aa, d), 1.0 - smoothstep(ww - aa, ww + aa, d)) * step(1e-5, ww);
}
// Screen-space dissolve for crossfades between two forms (x = shown fraction, y = 1 for the outgoing form).
bool tcDissolved(vec2 dissolve){
  if (dissolve.x > 0.999) return false;
  float hd = tcHash12(floor(gl_FragCoord.xy) + 0.5);
  return dissolve.y > 0.5 ? hd < 1.0 - dissolve.x : hd >= dissolve.x;
}
// (degenerate normals must never become NaN: one NaN pixel spreads through the bloom and blanks the frame)
vec3 tcSafeNormalize(vec3 v, vec3 fallback){ float l = dot(v, v); return l > 1e-12 ? v * inversesqrt(l) : fallback; }
// (b11 looks) Spring's blossom flecks: a few tiny five-petal flowers, one per cell at most (x = petals, y = the heart).
vec2 tcBlossoms(vec2 uv, float density){
  vec2 id = floor(uv); vec2 f = fract(uv) - 0.5;
  vec2 d = f - (tcHash22(id + 2.3) - 0.5) * 0.46;
  float present = step(1.0 - density, tcHash12(id + 6.1));
  float a = atan(d.y, d.x) + tcHash12(id + 0.7) * 6.2831;
  float l = length(d);
  float aa = fwidth(l) + 1e-3;
  float rad = 0.27 * (0.7 + 0.3 * cos(5.0 * a));
  return present * vec2(1.0 - smoothstep(rad - aa, rad + aa, l), 1.0 - smoothstep(0.065 - aa, 0.065 + aa, l));
}
// Small round dots between the stars.
float tcDots(vec2 uv, float scale, float density){
  vec2 g = uv * scale; vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  vec2 d = f - (tcHash22(id + 9.1) - 0.5) * 0.6;
  float present = step(1.0 - density, tcHash12(id + 1.9));
  float rad = mix(0.06, 0.1, tcHash12(id + 4.4));
  float l = length(d);
  float aa = fwidth(l) + 1e-3;
  return present * (1.0 - smoothstep(rad - aa, rad + aa, l));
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
// (degenerate normals — a pillow leaf's collapsed tip, a lathe pole — must never become NaN: a single NaN pixel
// spreads through the bloom mip chain and blanks the whole frame)
vec3 tcSafeNormalize(vec3 v, vec3 fallback){ float l = dot(v, v); return l > 1e-12 ? v * inversesqrt(l) : fallback; }
void main() {
  vObjPos = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormalV = tcSafeNormalize(normalMatrix * normal, vec3(0.0, 0.0, 1.0));
  vWorldNormal = tcSafeNormalize(mat3(modelMatrix) * normal, vec3(0.0, 1.0, 0.0));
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
uniform vec2 uBandShape;
uniform vec3 uInnerRim;
uniform float uInnerRimAmt;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uVeinColor;
uniform vec4 uLeafA;
uniform vec4 uLeafB;
uniform vec4 uRainbow;
uniform vec3 uEmissive;
uniform float uFlash;
uniform float uPattern;
uniform float uPatternStrength;
uniform float uCrack;
uniform float uCrackSteps;
uniform float uCrackGlow;
uniform vec2 uDissolve;
uniform float uFlat;
uniform float uOpacity;
uniform float uTime;
uniform vec3 uLightDirV;
uniform vec3 uLightColor;
uniform vec3 uAmbient;
uniform float uNight;
uniform vec3 uHeroRim;
uniform float uOcc;
uniform vec4 uFaceClear;
uniform vec3 uGlowC;
uniform vec3 uFrostC;
uniform vec3 uFleckC;
uniform float uLookGlow;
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
  if (tcDissolved(uDissolve)) discard;
  vec3 N = tcSafeNormalize(vNormalV, vec3(0.0, 0.0, 1.0));
  if (uFlat > 0.5) N = tcSafeNormalize(cross(dFdx(vViewPos), dFdy(vViewPos)), N);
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

  // Soft two-tone wrap lighting. At night a pale form takes the moonlight's brightness but less of its blue tint
  // (it washed the Sprout and Budling grey); dark forms (Starbloom) keep the full moonlit tint.
  float ndl = dot(N, L);
  float diff = smoothstep(-0.3, 0.6, ndl);
  float paleBody = dot(uTop, vec3(0.2126, 0.7152, 0.0722));
  vec3 lightC = mix(uLightColor, vec3(dot(uLightColor, vec3(0.2126, 0.7152, 0.0722))), uNight * 0.9 * paleBody);
  vec3 lit = base * lightC;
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
    // (gentle: strong facet contrast and a cool tint step read as a crumpled clear plastic bag)
    col *= 0.95 + 0.08 * cut;
    col = mix(col, col * vec3(0.94, 0.97, 1.06), step(0.5, tcHash12(cell + 4.2)) * 0.25);
    // the sky reflected in the glass (horizon low, zenith high), so it belongs to the hour and reads as solid
    vec3 Rv = reflect(-V, N);
    vec3 skyRefl = mix(uSkyHorizon, uSkyTop, smoothstep(-0.15, 0.85, Rv.y));
    col = mix(col, skyRefl, 0.3);
    // reflected window streaks (view space, so they glide over the form as it turns)
    float sd = dot(N.xy, vec2(-0.62, 0.78));
    float streak = smoothstep(0.06, 0.0, abs(sd - 0.4)) * 0.7 + smoothstep(0.03, 0.0, abs(sd - 0.55)) * 0.5;
    col += vec3(1.0) * streak * step(0.0, N.z) * (1.0 - faceMask) * (1.0 - smoothstep(0.75, 0.95, edge));
    // light gathering low inside the crystal
    col += uBandColor * 0.16 * smoothstep(0.55, 0.0, length(vObjPos.xy - vec2(0.0, uYMax * 0.28)));
    alpha = mix(uOpacity, 1.0, smoothstep(0.3, 0.9, edge));
  }

  // Jelly bottom band
  float facing = max(dot(N, V), 0.0);
  float fres = pow(1.0 - facing, 2.2);
  float band;
  if (uBandShape.x > 0.5) {
    // Sprout (ref 1): a crisp crescent hugging the lower silhouette, from the view-space normal. Inside a disc
    // of radius 1 and outside the same disc raised by d: d² - 2d·N.y - facing² > 0 (d = thickness / radius).
    float d = uBandShape.y;
    float q = d * d - 2.0 * d * N.y - facing * facing;
    float aa = fwidth(q) * 0.8 + 1e-4;
    band = smoothstep(-aa, aa, q) * uBand;
  } else {
    band = smoothstep(-0.25, -0.8, vWorldNormal.y) * (1.0 - fres * 0.4) * uBand;
  }
  col = mix(col, uBandColor * mix(vec3(1.0), uAmbient, 0.5), band);
  // pale inner rim just inside the ink (ref 1's jelly edge)
  if (uInnerRimAmt > 0.001) {
    float aa = fwidth(facing) * 0.8 + 1e-4;
    col = mix(col, uInnerRim * mix(vec3(1.0), uLightColor, 0.5), (1.0 - smoothstep(0.3 - aa, 0.3 + aa, facing)) * uInnerRimAmt);
  }

  // Fresnel rim (back-lit glow), plus a cool moonlight rim at night so the form stays readable on dark grass —
  // weaker on pale forms (their own light colour already reads; a strong cool rim washed them grey)
  col += uRimColor * fres * uRim * mix(1.0, 1.4, uNight);
  col += vec3(0.62, 0.72, 1.0) * fres * 0.35 * uNight * (1.0 - 0.6 * paleBody);
  // (b4 light) the hour's rim, softer across the face
  col += uHeroRim * fres * (1.0 - 0.5 * faceMask);

  // (b11 looks) a look's touches, all off (black) in classic. Lit like the surface they sit on, kept off the face.
  float lookEdge = 1.0 - facing;
  #ifdef USE_LEAF
  float leafRim = smoothstep(0.7, 1.0, abs(vLeaf.x));
  #endif
  if (uFrostC.r + uFrostC.g + uFrostC.b > 0.001) {
    // winter: a soft frosted edge on leaf tips and edges, petal edges and crystal tips, with a little grain
    #ifdef USE_LEAF
    float frost = max(leafRim * 0.8, smoothstep(0.74, 1.0, vLeaf.y));
    #else
    float frost = max(smoothstep(0.5, 0.95, lookEdge), uFlat > 0.5 ? smoothstep(0.7, 1.0, h) : 0.0);
    #endif
    frost *= 0.72 + 0.28 * tcNoise(vObjPos.xy * 46.0 + vObjPos.z * 13.0);
    col = mix(col, uFrostC * mix(uAmbient * 0.8, lightC, diff), clamp(frost, 0.0, 1.0) * 0.82 * (1.0 - faceMask));
  }
  if (uFleckC.r + uFleckC.g + uFleckC.b > 0.001) {
    // spring: a few tiny blossoms on leaves (clear of the ink at the rim) and petals
    #ifdef USE_LEAF
    vec2 fl = tcBlossoms(vObjPos.xy * 11.0, 0.34) * (1.0 - smoothstep(0.62, 0.86, abs(vLeaf.x)));
    #else
    vec2 fl = tcBlossoms(vObjPos.xy * 18.0, 0.24);
    #endif
    vec3 fleckLit = mix(uAmbient * 0.85, lightC, diff);
    col = mix(col, uFleckC * fleckLit, fl.x * (1.0 - faceMask));
    col = mix(col, vec3(1.0, 0.86, 0.45) * fleckLit, fl.y * (1.0 - faceMask));
  }
  if (uGlowC.r + uGlowC.g + uGlowC.b > 0.001) {
    // night: a soft glow in the accents (leaf veins and edges, petal edges, crystals within), bright enough for the bloom
    #ifdef USE_LEAF
    float glow = max(vein * uLeafA.z, leafRim * 0.55);
    #else
    float glow = uFlat > 0.5 ? 0.35 + 0.65 * smoothstep(0.3, 0.95, lookEdge) : smoothstep(0.45, 0.97, lookEdge);
    #endif
    col += uGlowC * glow * uLookGlow * 1.8 * (1.0 - faceMask);
  }

  // Crisp specular glint: small and sharp, on gems, crystals and leaves only. Bodies carry the oval gloss,
  // and the half-vector glint landed beside it as a second disc.
  vec3 Hh = normalize(L + V);
  float spec = smoothstep(0.9915, 0.9955, max(dot(N, Hh), 0.0)) * uSpec * 2.2;
  spec *= 1.0 - step(0.001, uGloss);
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
    // Starbloom: stars laid out on the front plane (object xy), so they keep their drawn ✦ shape facing the camera
    // instead of stretching around the sides
    float st = uPattern < 1.5
      ? (uFlat > 0.5 ? 0.0 : tcBoldStars(vObjPos.xy, 4.3, uTime, 0.5)) + tcDots(vObjPos.xy + 3.7, 6.0, 0.34) * 0.85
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

  // Hatch cracks (seed): one golden zigzag per hatch breath (clear of the face), then a spreading web of light
  // while it hatches; an inhale (uCrackGlow) makes them glow brighter and wider.
  if (uCrackSteps > 0.5 || uCrack > 0.001) {
    float w = 0.011 + 0.005 * uCrackGlow;
    vec2 cr = vec2(0.0);
    if (uCrackSteps > 0.5) cr = max(cr, tcCrack(vObjPos, -0.8, 0.43, 0.74, 0.15, w));
    if (uCrackSteps > 1.5) cr = max(cr, tcCrack(vObjPos, 0.84, 0.4, 0.7, 0.65, w));
    if (uCrackSteps > 2.5) cr = max(cr, tcCrack(vObjPos, 0.1, 0.58, 0.8, 0.35, w * 0.9));
    col = mix(col, uBandColor * 0.45, cr.y * 0.85);
    float lines = cr.x;
    float web = 0.0;
    if (uCrack > 0.001) {
      vec2 cuv = vec2(atan(vObjPos.x, vObjPos.z) * 2.0, vObjPos.y * 5.0);
      float n = abs(tcNoise(cuv * 2.2) - 0.5);
      web = smoothstep(0.035 * uCrack + 0.005, 0.0, n) * smoothstep(0.1, 0.55, h) * step(0.0, vObjPos.z + 0.15);
    }
    float strength = max(uCrack, 0.3 + uCrackSteps * 0.15);
    col += vec3(1.0, 0.85, 0.45) * max(lines, web) * (1.5 + strength * 2.0) * (1.0 + 0.8 * uCrackGlow);
  }

  col += uEmissive;
  col = mix(col, vec3(1.0, 0.97, 0.9) * 1.12, uFlash);
  // never hand the bloom a NaN / Inf / runaway value (it would spread to every pixel of the frame)
  if (any(isnan(col)) || any(isinf(col))) col = vec3(0.0);
  col = clamp(col, 0.0, 32.0);
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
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
  /** Jelly band shape: 'soft' (world-space underside, default) or a crisp view-space crescent of this thickness. */
  bandCrescent?: number;
  /** Pale rim just inside the ink (colour, amount). */
  innerRim?: [THREE.ColorRepresentation, number];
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
  /** (b11 looks) The night look's accent glow, winter's frost and spring's flecks (pet/looks.ts Swatch); off when absent. */
  glow?: THREE.ColorRepresentation;
  frost?: THREE.ColorRepresentation;
  fleck?: THREE.ColorRepresentation;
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
    uCrackSteps: THREE.IUniform<number>;
    uCrackGlow: THREE.IUniform<number>;
    uDissolve: THREE.IUniform<THREE.Vector2>;
    uOpacity: THREE.IUniform<number>;
    uGlowC: THREE.IUniform<THREE.Color>;
    uFrostC: THREE.IUniform<THREE.Color>;
    uFleckC: THREE.IUniform<THREE.Color>;
    uLookGlow: THREE.IUniform<number>;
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
      uBandShape: { value: new THREE.Vector2(o.bandCrescent ? 1 : 0, o.bandCrescent ?? 0) },
      uInnerRim: { value: col(o.innerRim?.[0] ?? '#ffffff') },
      uInnerRimAmt: { value: o.innerRim?.[1] ?? 0 },
      uVeinColor: { value: col(o.veinColor ?? '#2f5e2a') },
      uLeafA: { value: new THREE.Vector4(o.leafInner ?? 0, o.leafShift ?? -0.12, o.vein ?? 0.9, o.leafSparkle ?? 0) },
      uLeafB: { value: new THREE.Vector4(...(o.veinRange ?? [0.04, 0.88]), o.veinOffset ?? 0, o.veinBow ?? 0.06) },
      uRainbow: { value: new THREE.Vector4(...(o.rainbow ?? [0, 0.6, 0.5, 0.07])) },
      uEmissive: { value: col(o.emissive ?? '#000000') },
      uFlash: { value: 0 },
      uPattern: { value: o.pattern ?? 0 },
      uPatternStrength: { value: o.patternStrength ?? 1 },
      uCrack: { value: 0 },
      uCrackSteps: { value: 0 },
      uCrackGlow: { value: 0 },
      uDissolve: { value: new THREE.Vector2(1, 0) },
      uFlat: { value: o.flat ? 1 : 0 },
      uOpacity: { value: o.opacity ?? 1 },
      uOcc: { value: o.occ ?? (o.flat || o.pattern === 5 ? 0 : o.leaf ? 0.15 : 0.4) },
      uFaceClear: { value: new THREE.Vector4(0, 1, 1, 0) },
      // (b11 looks) a look's touches (black: off); the rig shares one `uLookGlow` across its parts
      uGlowC: { value: col(o.glow ?? '#000000') },
      uFrostC: { value: col(o.frost ?? '#000000') },
      uFleckC: { value: col(o.fleck ?? '#000000') },
      uLookGlow: { value: 1 },
      uTime: PET_GLOBALS.uTime,
      uLightDirV: PET_GLOBALS.uLightDirV,
      uLightColor: PET_GLOBALS.uLightColor,
      uAmbient: PET_GLOBALS.uAmbient,
      uNight: PET_GLOBALS.uNight,
      uSkyTop: PET_GLOBALS.uSkyTop,
      uSkyHorizon: PET_GLOBALS.uSkyHorizon,
      uHeroRim: PET_GLOBALS.uHeroRim,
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
uniform float uDepthPush;
uniform float uGroundY;
void main() {
  vec3 p = position + normal * uThickness;
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vec4 mv = viewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  // optional: sink the line behind nearby surfaces (same place on screen, only its depth moves back), so an outer
  // sticker line shows on the silhouette but never as a ring where the part overlaps the body
  if (uDepthPush > 0.0) {
    vec4 back = projectionMatrix * vec4(mv.xy, mv.z - uDepthPush, 1.0);
    gl_Position.z = back.z / back.w * gl_Position.w;
  }
  // ground contact (world batch 4: Prism's outline gaps): the line under the feet lies below the lawn, which hid it
  // (the ink stopped in points at the lower sides and never wrapped the feet). A vertex below the lawn moves toward
  // the camera along its own view ray just far enough to reach the lawn's surface: same place on screen, now in
  // front of the grass, so the ink wraps under the feet like the owner's sheets.
  float tcUnder = uGroundY - wp.y + 0.006;
  if (tcUnder > 0.0) {
    vec3 tcRay = normalize(wp.xyz - cameraPosition);
    float tcS = tcUnder / max(-tcRay.y, 0.12) + 0.012;
    float tcK = max(0.05, 1.0 - tcS / length(mv.xyz));
    vec4 front = projectionMatrix * vec4(mv.xyz * tcK, 1.0);
    gl_Position.z = front.z / front.w * gl_Position.w;
  }
}
`;
const OUTLINE_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform vec3 uAmbient;
uniform float uFlash;
uniform vec2 uDissolve;
${NOISE_GLSL}
void main() {
  if (tcDissolved(uDissolve)) discard;
  vec3 c = uColor * mix(vec3(1.0), uAmbient, 0.35);
  c = mix(c, vec3(1.0, 0.95, 0.85), uFlash * 0.35);
  gl_FragColor = vec4(c, uOpacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export type OutlineMaterial = THREE.ShaderMaterial & {
  uniforms: {
    uThickness: THREE.IUniform<number>;
    uDepthPush: THREE.IUniform<number>;
    uColor: THREE.IUniform<THREE.Color>;
    uOpacity: THREE.IUniform<number>;
    uFlash: THREE.IUniform<number>;
    uDissolve: THREE.IUniform<THREE.Vector2>;
  };
};

export function createOutline(color: THREE.ColorRepresentation, thickness: number, opacity = 1): OutlineMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uThickness: { value: thickness },
      uDepthPush: { value: 0 },
      uGroundY: PET_GLOBALS.uGroundY,
      uColor: { value: col(color) },
      uOpacity: { value: opacity },
      uAmbient: PET_GLOBALS.uAmbient,
      uFlash: { value: 0 },
      uDissolve: { value: new THREE.Vector2(1, 0) },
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
