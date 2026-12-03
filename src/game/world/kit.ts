/**
 * The world material kit (world batch 4, ART_BIBLE "World kit v2"): one material language for the island's props,
 * trees, rocks, islets and the places' pieces, so the world reads like Mallow's vinyl-toy, sticker-inked sheets.
 *
 * - **A toon ramp on the scene's own lights.** Every kit material keeps the standard PBR pipeline (the light rig,
 *   shadows, fog and grade are untouched: the light scope owns them) but its direct light passes through a soft
 *   two-tone ramp (`tcKitRamp`): a lit plateau, a soft terminator, the shadow side left to the sky/ground fill.
 *   `KIT.uKitToon` sets how far the ramp leans from plain Lambert (0) to the full two-tone (1).
 * - **Painted vertex colour.** Soft gradients, baked ambient occlusion (contact with the ground, parts that shade
 *   each other, the inside of a canopy) and a little per-face jitter are baked into the vertex colours by the
 *   helpers below; no lighting is baked.
 * - **Painterly noise.** A low, world-anchored value noise (±5 % value with a warm/cool lean) breaks flat colour
 *   without swimming as the camera moves.
 * - **Sticker ink in the same draw.** An ink shell (`inkShell`) is a welded copy of a part with flipped winding,
 *   smooth normals, the ink colour in its vertex colour and its width in `aKitInk`. The kit vertex shader pushes
 *   shell vertices out along the normal (wider with distance, so the line stays a few pixels) and the fragment
 *   paints them flat ink, dimmed like Mallow's ink (`PET_GLOBALS.uAmbient`). Shells share their part's material,
 *   so static batching folds them into the same draw call: outlines cost triangles, never draw calls. The shadow
 *   pass skips them (`kitDepthMaterial`).
 *
 * Nothing here runs per frame; materials are shared, so their uniforms update once for every mesh.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PET_GLOBALS } from '@/game/pet/materials';
import { noise3 } from './noise';

/** The props' ramp lean by default (QA `toon=` overrides it; `toon=auto` and `clear` restore it). */
export const KIT_TOON_DEFAULT = 0.62;
/** (b4 r2) The leaf clusters' ramp lean by default (QA `leafToon=`). */
export const KIT_LEAF_DEFAULTS = { toon: 0.9 } as const;

/** Shared kit uniforms (the same objects in every kit shader). */
export const KIT = {
  /** How far the props' direct light leans from Lambert (0) to the two-tone ramp (1). */
  uKitToon: { value: KIT_TOON_DEFAULT },
  /** The lawn's own lean (the ground is most of the screen: a gentler ramp keeps the light scope's balance). */
  uKitToonGround: { value: 0.28 },
  /** Painterly noise amount (0 = off). */
  uKitPaint: { value: 1 },
  /** Ink width multiplier (QA: `ink=0` hides every world outline). */
  uKitInkW: { value: 1 },
  /** Canopies a camera can stand inside (world centre xyz, radius w; w = 0 unused): `registerInkHiders`. */
  uKitHide: { value: Array.from({ length: 16 }, () => new THREE.Vector4(0, 0, 0, 0)) as THREE.Vector4[] },
  /** world (b4 r2): Mallow's face (world centre xyz, head radius w) — props between it and the camera dither away. */
  uKitFace: { value: new THREE.Vector4(0, -100, 0, 0) },
  /** How strongly they do (QA `fade=0` turns it off). */
  uKitFaceK: { value: 1 },
  /** (b4 r2) Leaf clusters' ramp lean: crowns and bushes read in two tones (a lit plateau, a shaded underside). */
  uKitToonLeaf: { value: KIT_LEAF_DEFAULTS.toon as number },
};

/** The define a kit material's face-fade twin compiles with (world/faceFade.ts swaps it in only while it is needed). */
export const KIT_FADE_DEFINE = 'TC_KIT_FADE';

/** How many canopies can hide their ink from a camera inside them. */
export const INK_HIDERS = 16;

/** Mesh names whose bounding sphere a close camera may enter (tree crowns, bushes, gem-tree crowns, pine tiers). */
const HIDER_NAMES = new Set(['crown', 'bush', 'gem-crown', 'pine-tier']);

/**
 * Register the canopies under `root` (in place, before batching merges them) as spheres a camera may stand inside:
 * while it does, that canopy's ink shell is dropped (from inside, a shell is a dark wall). Up to INK_HIDERS, crowns and
 * bushes first. Returns how many were registered. Build time only.
 */
export function registerInkHiders(root: THREE.Object3D): number {
  root.updateMatrixWorld(true);
  const found: { c: THREE.Vector3; r: number; rank: number }[] = [];
  const sphere = new THREE.Sphere();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !HIDER_NAMES.has(m.name)) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    sphere.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
    found.push({ c: sphere.center.clone(), r: sphere.radius, rank: m.name === 'crown' || m.name === 'bush' ? 0 : 1 });
  });
  found.sort((a, b) => a.rank - b.rank || b.r - a.r);
  const slots = KIT.uKitHide.value;
  for (const v of slots) v.set(0, 0, 0, 0);
  found.slice(0, INK_HIDERS).forEach((f, i) => slots[i]!.set(f.c.x, f.c.y, f.c.z, f.r));
  return Math.min(found.length, INK_HIDERS);
}

/** The camera distance at which an ink width is measured (Home's camera stands about this far from the island). */
export const INK_REF_DEPTH = 6;
/** Ink shells nearer the camera than this are dropped (a camera inside a bush would otherwise see a dark wall). */
export const INK_NEAR = 0.95;
/** Ink widths (world units at INK_REF_DEPTH): props, big shapes (trees, the cottage), small things. */
export const INK = { prop: 0.0135, big: 0.017, small: 0.0105 } as const;

/* ------------------------------------------------------------------ GLSL */

const RAMP_GLSL = /* glsl */ `
uniform float uKitToon;
// soft two-tone: a lit plateau from about 20° past the terminator, a soft edge, the shadow side left to the fill
float tcKitRamp(float x) {
  float lambert = clamp(x, 0.0, 1.0);
  float toon = smoothstep(-0.02, 0.36, x) * 0.92 + 0.08 * lambert;
  return mix(lambert, toon, uKitToon);
}
`;

/** three r187's physical light chunk with the direct term's N·L through the ramp (checked by tests/unit/world-kit.test.ts). */
const DIRECT_FROM = 'vec3 irradiance = dotNL * directLight.color;';
const DIRECT_TO = 'vec3 irradiance = tcKitRamp( dot( geometryNormal, directLight.direction ) ) * directLight.color;';
export const KIT_LIGHT_CHUNK = THREE.ShaderChunk.lights_physical_pars_fragment.replace(DIRECT_FROM, DIRECT_TO);
/** Whether this three.js build exposes the term the ramp replaces (if not, kit materials simply stay Lambert). */
export const KIT_RAMP_OK = KIT_LIGHT_CHUNK !== THREE.ShaderChunk.lights_physical_pars_fragment;

const PAINT_GLSL = /* glsl */ `
uniform float uKitPaint;
varying vec3 vKitW;
float tcKitHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float tcKitNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(tcKitHash(i), tcKitHash(i + vec2(1.0, 0.0)), u.x), mix(tcKitHash(i + vec2(0.0, 1.0)), tcKitHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

/**
 * (b4 r3, world: rocks up close) A stone's grain: two octaves of a world-anchored 3D value noise and darker flecks over
 * the painted colour, ±10 % value. It fades out where a grain cell would be under about a pixel (Home's distance), so
 * it never shimmers; up close ("Show me where" at the pond, the step's close glance) the stone reads as stone.
 */
const STONE_GLSL = /* glsl */ `
varying float vKitLocalY;
float tcKitHash3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float tcKitNoise3(vec3 p) {
  vec3 i = floor(p); vec3 f = fract(p); vec3 u = f * f * (3.0 - 2.0 * f);
  float a = mix(tcKitHash3(i), tcKitHash3(i + vec3(1.0, 0.0, 0.0)), u.x);
  float b = mix(tcKitHash3(i + vec3(0.0, 1.0, 0.0)), tcKitHash3(i + vec3(1.0, 1.0, 0.0)), u.x);
  float c = mix(tcKitHash3(i + vec3(0.0, 0.0, 1.0)), tcKitHash3(i + vec3(1.0, 0.0, 1.0)), u.x);
  float d = mix(tcKitHash3(i + vec3(0.0, 1.0, 1.0)), tcKitHash3(i + vec3(1.0, 1.0, 1.0)), u.x);
  return mix(mix(a, b, u.y), mix(c, d, u.y), u.z);
}
`;
const STONE_FRAG = (below: number) => /* glsl */ `
      {
        // (b4 r3) stone grain: up close only, never on ink, and (a floating rock) only on the rock under its cap
        vec3 tcSq = vKitW * 58.0;
        float tcSfw = length(fwidth(tcSq));
        float tcSk = (1.0 - smoothstep(0.55, 1.4, tcSfw)) * step(vKitLocalY, ${below.toFixed(3)});
        if (tcSk > 0.0) {
          float tcSg = tcKitNoise3(tcSq) * 0.62 + tcKitNoise3(tcSq * 2.4 + 11.0) * 0.38;
          float tcSf = smoothstep(0.76, 0.86, tcKitNoise3(tcSq * 1.7 + 5.0));
          vec3 tcSc = diffuseColor.rgb * (0.9 + 0.2 * tcSg) * (1.0 - tcSf * 0.13);
          diffuseColor.rgb = mix(diffuseColor.rgb, tcSc, tcSk);
        }
      }`;

const INK_FRAG_GLSL = /* glsl */ `
varying float vKitInk;
uniform vec3 uAmbient;
`;

/**
 * world (b4 r2): the face fade. Only a material's face-fade twin compiles it (`TC_KIT_FADE`), so the everyday
 * programs keep no discard (and their early depth test / hidden-surface removal). Inside the cone from the camera to
 * Mallow's head, and in front of its face, a prop dithers away (a 4×4 screen door, at most 86 %: a faint ghost of the
 * prop stays). The edge of the cone is soft, so a prop sliding in fades in pixel by pixel; nothing animates.
 */
const FADE_FRAG_HEAD = /* glsl */ `
uniform vec4 uKitFace;
uniform float uKitFaceK;
uniform float uGroundY;
float tcKitBayer(vec2 p) {
  ivec2 q = ivec2(mod(floor(p), 4.0));
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[q.x + q.y * 4] + 0.5) / 16.0;
}
`;
const FADE_FRAG_MAIN = /* glsl */ `
#ifdef TC_KIT_FADE
  {
    vec3 tcFv = uKitFace.xyz - cameraPosition;
    float tcFl = max(length(tcFv), 1e-3);
    vec3 tcFd = tcFv / tcFl;
    vec3 tcPv = vKitW - cameraPosition;
    float tcFt = dot(tcPv, tcFd);
    // the face's cone at this depth, and how far off the camera-to-face line this fragment is
    float tcFr = uKitFace.w * max(tcFt, 0.0) / tcFl;
    float tcFp = length(tcPv - tcFd * tcFt);
    // (what lies on the lawn — path stones, lily pads, the bed's soil — never fades: it can't cover a face)
    float tcFk = (1.0 - smoothstep(tcFr * 0.75, tcFr * 1.15 + 0.002, tcFp))
      * (1.0 - smoothstep(tcFl - uKitFace.w * 1.4, tcFl - uKitFace.w * 0.9, tcFt))
      * step(uGroundY + 0.08, vKitW.y)
      * uKitFaceK;
    if (tcFk > 0.004 && tcFk * 0.86 > tcKitBayer(gl_FragCoord.xy)) discard;
  }
#endif
`;

const INK_VERT_GLSL = /* glsl */ `
attribute float aKitInk;
uniform float uKitInkW;
uniform vec4 uKitHide[${INK_HIDERS}];
varying float vKitInk;
varying vec3 vKitW;
`;

export interface KitShadeOptions {
  /** The ramp's lean uniform (KIT.uKitToon for props, KIT.uKitToonGround for the lawn). */
  toon?: THREE.IUniform<number>;
  /** Painterly noise (default on). */
  paint?: boolean;
  /** Ink shells may be present (default on). */
  ink?: boolean;
  /** The face fade (compiled only into a material's `TC_KIT_FADE` twin; default on — the lawn turns it off). */
  fade?: boolean;
  /** (b4 r3) A stone's grain up close (`STONE_GLSL`), only below this local height (a floating rock's cap is grass). */
  stone?: { below?: number };
}

/**
 * Inject the kit into a MeshStandardMaterial's shader (call it from `onBeforeCompile`, before or after a material's
 * own edits: it only touches the light chunk, `color_fragment`, `opaque_fragment` and the vertex's `project_vertex`).
 */
export function kitShade(shader: THREE.WebGLProgramParametersWithUniforms, o: KitShadeOptions = {}): void {
  const paint = o.paint ?? true;
  const ink = o.ink ?? true;
  const fade = o.fade ?? true;
  shader.uniforms.uKitToon = o.toon ?? KIT.uKitToon;
  if (fade) {
    shader.uniforms.uKitFace = KIT.uKitFace;
    shader.uniforms.uKitFaceK = KIT.uKitFaceK;
    // (the lawn under the companion: PetRig keeps it for the outline's ground lift)
    shader.uniforms.uGroundY = PET_GLOBALS.uGroundY;
  }
  shader.uniforms.uKitPaint = KIT.uKitPaint;
  shader.uniforms.uKitInkW = KIT.uKitInkW;
  shader.uniforms.uKitHide = KIT.uKitHide;
  shader.uniforms.uAmbient = PET_GLOBALS.uAmbient;
  // vertex: the world position for the noise; ink shells pushed out along their (smooth) normal, wider with distance.
  // A shell right by the camera (a close "Show me where" view can stand inside a bush) is dropped: seen from inside, a
  // shell is a dark wall. (Its vertices leave the clip volume — no discard, so early depth testing stays on.)
  // (b4 r3) a stone's grain gates on its local height
  if (o.stone) shader.vertexShader = 'varying float vKitLocalY;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n    vKitLocalY = position.y;');
  shader.vertexShader = (ink ? INK_VERT_GLSL : 'varying vec3 vKitW;\n') + shader.vertexShader.replace(
    '#include <project_vertex>',
    `float tcKitHide = 0.0;
    {
      #ifdef USE_INSTANCING
        vec4 tcKw = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        float tcKs = max(length(instanceMatrix[0].xyz), 1e-3);
      #else
        vec4 tcKw = modelMatrix * vec4(transformed, 1.0);
        float tcKs = 1.0;
      #endif
      vKitW = tcKw.xyz;
      ${ink ? `// (widths are a few hundredths: anything else is not an ink shell, e.g. a stray generic attribute value)
      vKitInk = aKitInk > 0.0 && aKitInk < 0.2 ? 1.0 : 0.0;
      if (vKitInk > 0.5) {
        float tcDepth = -(viewMatrix * tcKw).z;
        float tcGrow = clamp(tcDepth / ${INK_REF_DEPTH.toFixed(1)}, 0.72, 2.1);
        transformed += normalize(objectNormal) * aKitInk * uKitInkW * tcGrow / tcKs;
        tcKitHide = step(tcDepth, ${INK_NEAR.toFixed(2)});
        // a camera inside a canopy (a close "Show me where" view under a crown) would see that canopy's shell from
        // inside as a dark wall: while it is inside one, that canopy's ink is dropped
        for (int i = 0; i < ${INK_HIDERS}; i++) {
          vec4 tcH = uKitHide[i];
          if (tcH.w > 0.0 && distance(cameraPosition, tcH.xyz) < tcH.w && distance(tcKw.xyz, tcH.xyz) < tcH.w * 1.35) tcKitHide = 1.0;
        }
      }` : ''}
    }
    #include <project_vertex>
    if (tcKitHide > 0.5) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);`,
  );
  let fs = shader.fragmentShader;
  // (the fade runs first: a fragment that dithers away is never shaded)
  if (fade) fs = fs.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${FADE_FRAG_MAIN}`);
  if (KIT_RAMP_OK) fs = fs.replace('#include <lights_physical_pars_fragment>', RAMP_GLSL + KIT_LIGHT_CHUNK);
  if (paint) {
    fs = fs.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        // painterly: a low world-anchored noise, ±5% value with a warm/cool lean (never on ink)
        vec2 tcKq = vec2(vKitW.x + vKitW.z * 0.55, vKitW.y * 1.15 + vKitW.z * 0.8);
        float tcKn = tcKitNoise(tcKq * 4.3) * 0.62 + tcKitNoise(tcKq * 11.0 + 7.1) * 0.38;
        vec3 tcKt = mix(vec3(0.95, 0.965, 1.025), vec3(1.045, 1.025, 0.965), tcKn);
        diffuseColor.rgb *= mix(vec3(1.0), tcKt, uKitPaint${ink ? ' * (1.0 - step(0.5, vKitInk))' : ''});
      }${o.stone ? STONE_FRAG(o.stone.below ?? 1e4) : ''}`,
    );
  }
  if (ink) {
    fs = fs.replace(
      '#include <opaque_fragment>',
      `#include <opaque_fragment>
      // ink shells: flat sticker ink, dimmed with the scene like Mallow's own ink
      if (vKitInk > 0.5) {
        vec3 tcInk = vColor.rgb;
        #ifdef TC_KIT_INK_TINT
          // (b4 r2: a material that recolours itself — a crown through the seasons — tints its own ink to match)
          tcInk *= tcKitInkTint();
        #endif
        gl_FragColor.rgb = tcInk * mix(vec3(1.0), uAmbient, 0.35);
      }`,
    );
  }
  shader.fragmentShader = 'varying vec3 vKitW;\n' + (paint ? PAINT_GLSL.replace('varying vec3 vKitW;\n', '') : '') + (paint && o.stone ? STONE_GLSL : '') + (ink ? INK_FRAG_GLSL : '') + (fade ? FADE_FRAG_HEAD : '') + (KIT_RAMP_OK ? '' : 'uniform float uKitToon;\n') + fs;
}

/* ------------------------------------------------------------------ materials */

export interface KitMaterialOptions {
  /** Ramp lean (default: the props' shared uniform). */
  toon?: THREE.IUniform<number>;
  roughness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  /** A material's own shader edits, run before the kit's (sway, glow, frost…). */
  extra?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
  /** Program cache key suffix for `extra` (required when `extra` is given). */
  key?: string;
  /** Batching identity (materials with the same key merge into one draw: see batch.ts). */
  batchKey?: string;
  /** (b4 r3) A stone's grain up close (see `KitShadeOptions.stone`). */
  stone?: { below?: number };
}

/** Attributes every kit geometry carries (batching keeps them; missing ones are filled with 0). */
export const KIT_ATTRIBUTES = ['aKitInk'] as const;

/**
 * A kit material: vertex colours, matte vinyl (roughness ≈ 0.86), the ramp, painterly noise and ink. Static batching
 * merges every mesh that shares a kit material's batch key into one draw.
 */
export function createKitMaterial(o: KitMaterialOptions = {}): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: o.roughness ?? 0.86,
    metalness: 0,
    ...(o.emissive !== undefined ? { emissive: o.emissive, emissiveIntensity: o.emissiveIntensity ?? 1 } : {}),
  });
  const extra = o.extra;
  mat.onBeforeCompile = (shader) => {
    extra?.(shader);
    kitShade(shader, { toon: o.toon, ...(o.stone ? { stone: o.stone } : {}) });
  };
  const key = `world-kit-v1${o.key ? `|${o.key}` : ''}${o.toon && o.toon !== KIT.uKitToon ? '|t' : ''}${o.stone ? `|stone${o.stone.below ?? ''}` : ''}`;
  mat.customProgramCacheKey = () => key;
  mat.userData.keepAttributes = [...KIT_ATTRIBUTES];
  mat.userData.batchKey = o.batchKey ?? key;
  mat.userData.depthMaterial = kitDepthMaterial();
  // (b4 r2) the face fade may swap in this material's twin (world/faceFade.ts)
  mat.userData.kitFade = true;
  return mat;
}

let SHARED: THREE.MeshStandardMaterial | null = null;
/** The one shared kit material for still props (the cottage, bench, mailbox, lantern, fence, stones, trunks…). */
export function kitMaterial(): THREE.MeshStandardMaterial {
  SHARED ??= createKitMaterial({ batchKey: 'world-kit-shared' });
  return SHARED;
}

let STONE: THREE.MeshStandardMaterial | null = null;
/**
 * (b4 r3, world) The kit for loose stones drawn on their own (the pond's rim stones, the stepping stones): the shared
 * look plus a stone's grain up close. Their instanced draws were their own already, so this adds no draw call.
 */
export function stoneMaterial(): THREE.MeshStandardMaterial {
  STONE ??= createKitMaterial({ key: 'stone', batchKey: 'world-kit-stone', stone: {} });
  return STONE;
}

let LEAF: THREE.MeshStandardMaterial | null = null;
/** (b4 r2) The shared kit material for leaf clusters that keep their colour all year (bushes): two tones. */
export function leafMaterial(): THREE.MeshStandardMaterial {
  LEAF ??= createKitMaterial({ toon: KIT.uKitToonLeaf, key: 'leaf', batchKey: 'world-kit-leaf' });
  return LEAF;
}

let INK_MAT: THREE.MeshStandardMaterial | null = null;
/**
 * The kit's second shared instance (the same shader and program) for what casts no shadow: ink shells and still parts
 * that never shade anything (the cliff, the hanging roots). Its own batch keeps them out of the shadow pass entirely
 * (one draw per batched group, where shells inside a casting batch were drawn again into the shadow map).
 */
export function kitInkMaterial(): THREE.MeshStandardMaterial {
  INK_MAT ??= createKitMaterial({ batchKey: 'world-kit-ink' });
  return INK_MAT;
}

let DEPTH: THREE.MeshDepthMaterial | null = null;
/** The shadow pass for kit meshes: ink shells cast no shadow (their vertices leave the clip volume). */
export function kitDepthMaterial(): THREE.MeshDepthMaterial {
  if (DEPTH) return DEPTH;
  // (three's own shadow depth material uses the default packing: PCF shadows sample the depth texture)
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute float aKitInk;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      if (aKitInk > 0.0 && aKitInk < 0.2) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`,
    );
  };
  m.customProgramCacheKey = () => 'world-kit-depth-v1';
  DEPTH = m;
  return m;
}

/** Give a kit mesh its shadow-pass material (shells skipped) — call on anything that casts shadows. */
export function kitShadow<T extends THREE.Mesh>(mesh: T): T {
  mesh.customDepthMaterial = kitDepthMaterial();
  return mesh;
}

export interface ShadowPassOptions {
  /**
   * Only the first `count` vertices (indices, for an indexed geometry) go into the shadow map: a merged geometry ordered
   * [parts that cast | the rest] (ink shells, or parts that should cast nothing).
   */
  count?: number | (() => number);
  /**
   * (b4 r3, world) The slice starts here instead (vertices, or indices for an indexed geometry), kept inside the main
   * pass's own range: a merged mesh whose casting part sits in its middle (the winter dressing's snowman, between the
   * snow caps on the crowns and the roof's).
   */
  start?: number;
  /** Small things: they cast only while this says the camera is close enough for their shadow to show. */
  near?: (camera: THREE.Camera) => boolean;
}

/**
 * world (b4 r2): what a mesh draws into the shadow map, without a second mesh or draw call. The geometry's draw range
 * is narrowed for the shadow pass only (three's `onBeforeShadow` / `onAfterShadow`) and restored right after, so the
 * main pass is untouched. Nothing allocates per frame. (Phones count every shadow-map triangle against the 300k.)
 */
export function shadowPass(mesh: THREE.Object3D, o: ShadowPassOptions): void {
  let start = 0;
  let count = Infinity;
  mesh.onBeforeShadow = (_r, _s, camera, _sc, geometry) => {
    start = geometry.drawRange.start;
    count = geometry.drawRange.count;
    if (o.near && !o.near(camera)) {
      geometry.drawRange.count = 0;
      return;
    }
    // (b4 r3, world) a slice from `start`: [start, start + count) ∩ the main pass's range
    const s0 = o.start !== undefined ? Math.max(start, o.start) : start;
    if (o.count !== undefined || o.start !== undefined) {
      const n = o.count === undefined ? Infinity : typeof o.count === 'function' ? o.count() : o.count;
      geometry.drawRange.start = s0;
      geometry.drawRange.count = Math.max(0, Math.min(start + count, (o.start ?? 0) + n) - s0);
    }
  };
  mesh.onAfterShadow = (_r, _s, _c, _sc, geometry) => {
    geometry.drawRange.start = start;
    geometry.drawRange.count = count;
  };
}

/** A `near` test for `shadowPass`: the camera within `dist` of a world point (no allocation). */
export function cameraWithin(x: number, y: number, z: number, dist: number): (camera: THREE.Camera) => boolean {
  const d2 = dist * dist;
  return (camera) => {
    const p = camera.matrixWorld.elements;
    const dx = p[12]! - x;
    const dy = p[13]! - y;
    const dz = p[14]! - z;
    return dx * dx + dy * dy + dz * dz < d2;
  };
}

/* ------------------------------------------------------------------ colour helpers */

const hsl = { h: 0, s: 0, l: 0 };

/** A sticker-ink colour for a base colour: the same hue, deeper and darker (like Mallow's ink on its body). */
export function inkOf(base: THREE.ColorRepresentation, depth = 1): THREE.Color {
  const c = new THREE.Color(base);
  c.getHSL(hsl, THREE.SRGBColorSpace);
  const s = THREE.MathUtils.clamp(hsl.s * 0.9 + 0.12, 0, 0.85);
  const l = THREE.MathUtils.clamp(hsl.l * 0.3 * depth, 0.06, 0.24);
  return new THREE.Color().setHSL(hsl.h, s, l, THREE.SRGBColorSpace);
}

/** An occluding sphere for vertex AO (centre and radius in the geometry's space). */
export interface Occluder {
  x: number;
  y: number;
  z: number;
  r: number;
}

export interface AOOptions {
  /** Ground height in the geometry's space (contact darkening below `groundFade` above it). */
  ground?: number;
  groundFade?: number;
  /** Spheres standing in for parts that shade this one. */
  occluders?: readonly Occluder[];
  /** Darkest the AO may make a vertex (0..1, multiplier). */
  floor?: number;
  /** The colour occlusion leans to (vinyl shade: a little cool and saturated, never grey). */
  tint?: THREE.ColorRepresentation;
  /** Strength of the sphere occlusion. */
  strength?: number;
}

const AO_TINT = new THREE.Color('#c9c3dc');

/**
 * Bake ambient occlusion into a geometry's vertex colours (multiplies the existing `color`): contact with the ground
 * (faces near it and facing down darken) and analytic sphere occlusion from nearby parts. Pure, build-time only.
 */
export function bakeAO(geo: THREE.BufferGeometry, o: AOOptions): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  if (!geo.getAttribute('normal')) geo.computeVertexNormals();
  const nor = geo.getAttribute('normal');
  const floor = o.floor ?? 0.5;
  const tint = new THREE.Color(o.tint ?? AO_TINT);
  const occ = o.occluders ?? [];
  const k = o.strength ?? 0.7;
  const fade = o.groundFade ?? 0.18;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const ny = nor.getY(i);
    const nz = nor.getZ(i);
    let a = 0;
    if (o.ground !== undefined) {
      const h = Math.max(0, y - o.ground);
      a += (1 - THREE.MathUtils.smoothstep(h, 0, fade)) * (0.55 + 0.45 * Math.max(0, -ny)) * 0.7;
    }
    for (const s of occ) {
      const dx = s.x - x;
      const dy = s.y - y;
      const dz = s.z - z;
      const d = Math.hypot(dx, dy, dz);
      if (d < 1e-5) continue;
      const facing = (nx * dx + ny * dy + nz * dz) / d;
      if (facing <= 0) continue;
      a += Math.min(1, (s.r * s.r) / (d * d)) * facing * k;
    }
    const ao = Math.max(floor, 1 - Math.min(1, a));
    // lean the shade to the tint as it darkens (coloured shadows, like the companion's underside occlusion)
    const t = 1 - ao;
    col.setXYZ(
      i,
      col.getX(i) * ao * (1 - t * (1 - tint.r) * 0.6),
      col.getY(i) * ao * (1 - t * (1 - tint.g) * 0.6),
      col.getZ(i) * ao * (1 - t * (1 - tint.b) * 0.6),
    );
  }
  col.needsUpdate = true;
  return geo;
}

/**
 * Per-face lightness jitter (a hand-painted vinyl variation; faceted parts read as painted facets). Non-indexed
 * geometry gets one value per triangle.
 */
export function jitterColors(geo: THREE.BufferGeometry, amount: number, seed = 7, freq = 9): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!col) return geo;
  const step = geo.index ? 1 : 3;
  for (let i = 0; i < pos.count; i += step) {
    const j = 1 + (noise3(pos.getX(i) * freq, pos.getY(i) * freq, pos.getZ(i) * freq, seed) - 0.5) * 2 * amount;
    for (let k = 0; k < step && i + k < pos.count; k += 1) col.setXYZ(i + k, col.getX(i + k) * j, col.getY(i + k) * j, col.getZ(i + k) * j);
  }
  col.needsUpdate = true;
  return geo;
}

/* ------------------------------------------------------------------ ink shells */

export interface InkOptions {
  /** Width in world units at INK_REF_DEPTH (before any parent scale). */
  width?: number;
  /** Weld tolerance (positions closer than this share one smooth normal). */
  weld?: number;
  /** Extra float attributes to carry over from the source (e.g. sway channels), first occurrence wins. */
  keep?: readonly string[];
  /** `inked` only: the shell's material (default: the shared non-casting ink batch, `kitInkMaterial`). */
  material?: THREE.Material;
}

/**
 * Weld vertices by position (a numeric-hash grid at `tol`, much faster than string keys): for each source vertex, the
 * id of its welded vertex. `count` is the number of welded vertices; `first` maps each back to a source vertex.
 */
export function weldIds(pos: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, tol = 1e-4): { ids: Int32Array; count: number; first: Int32Array } {
  const n = pos.count;
  const inv = 1 / tol;
  const ids = new Int32Array(n);
  const first = new Int32Array(n);
  const qx = new Int32Array(n);
  const qy = new Int32Array(n);
  const qz = new Int32Array(n);
  const next = new Int32Array(n);
  const heads = new Map<number, number>();
  let count = 0;
  for (let i = 0; i < n; i += 1) {
    const x = Math.round(pos.getX(i) * inv);
    const y = Math.round(pos.getY(i) * inv);
    const z = Math.round(pos.getZ(i) * inv);
    const key = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) | 0;
    let id = heads.get(key) ?? -1;
    while (id >= 0 && !(qx[id] === x && qy[id] === y && qz[id] === z)) id = next[id]!;
    if (id < 0) {
      id = count;
      count += 1;
      qx[id] = x;
      qy[id] = y;
      qz[id] = z;
      first[id] = i;
      next[id] = heads.get(key) ?? -1;
      heads.set(key, id);
    }
    ids[i] = id;
  }
  return { ids, count, first };
}

/** An indexed copy of a geometry welded by position (positions only; normals recomputed smooth). */
export function weldGeometry(geo: THREE.BufferGeometry, tol = 1e-4): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const { ids, count, first } = weldIds(pos, tol);
  const p = new Float32Array(count * 3);
  for (let k = 0; k < count; k += 1) {
    const i = first[k]!;
    p[k * 3] = pos.getX(i);
    p[k * 3 + 1] = pos.getY(i);
    p[k * 3 + 2] = pos.getZ(i);
  }
  const src = geo.index;
  const tris = src ? src.count : pos.count;
  const index = new Uint32Array(tris);
  for (let t = 0; t < tris; t += 1) index[t] = ids[src ? src.getX(t) : t]!;
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p, 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeVertexNormals();
  return out;
}

/**
 * A sticker-ink shell for a part: positions welded (seams and flat-shaded corners share one smooth normal, so the
 * shell never cracks), winding flipped (the kit's front-face pass then draws the shell's far side: an inverted hull),
 * the ink colour in `color` and the width in `aKitInk`. Non-indexed, so it merges with baked kit parts.
 */
export function inkShell(src: THREE.BufferGeometry, ink: THREE.ColorRepresentation, o: InkOptions = {}): THREE.BufferGeometry {
  const width = o.width ?? INK.prop;
  const keep = (o.keep ?? []).filter((n) => !!src.getAttribute(n));
  const pos = src.getAttribute('position');
  const { ids, count, first } = weldIds(pos, o.weld ?? 1e-4);
  // smooth normals per welded vertex (area-weighted face normals)
  const index = src.index;
  const tris = (index ? index.count : pos.count) / 3;
  const vi = (k: number) => (index ? index.getX(k) : k);
  const nrm = new Float32Array(count * 3);
  for (let t = 0; t < tris; t += 1) {
    const a = vi(t * 3);
    const b = vi(t * 3 + 1);
    const c = vi(t * 3 + 2);
    const ax = pos.getX(a), ay = pos.getY(a), az = pos.getZ(a);
    const e1x = pos.getX(b) - ax, e1y = pos.getY(b) - ay, e1z = pos.getZ(b) - az;
    const e2x = pos.getX(c) - ax, e2y = pos.getY(c) - ay, e2z = pos.getZ(c) - az;
    const nx = e1y * e2z - e1z * e2y;
    const ny = e1z * e2x - e1x * e2z;
    const nz = e1x * e2y - e1y * e2x;
    for (const v of [ids[a]!, ids[b]!, ids[c]!]) {
      nrm[v * 3] += nx;
      nrm[v * 3 + 1] += ny;
      nrm[v * 3 + 2] += nz;
    }
  }
  for (let k = 0; k < count; k += 1) {
    const l = Math.hypot(nrm[k * 3]!, nrm[k * 3 + 1]!, nrm[k * 3 + 2]!) || 1;
    nrm[k * 3] /= l;
    nrm[k * 3 + 1] /= l;
    nrm[k * 3 + 2] /= l;
  }
  // flat output, each triangle's winding flipped (a, c, b)
  const n = tris * 3;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const C = new Float32Array(n * 3);
  const W = new Float32Array(n).fill(width);
  const extras = keep.map((name) => ({ name, a: src.getAttribute(name), out: new Float32Array(n * src.getAttribute(name).itemSize) }));
  const col = new THREE.Color(ink);
  for (let t = 0; t < tris; t += 1) {
    const corners = [vi(t * 3), vi(t * 3 + 2), vi(t * 3 + 1)];
    for (let k = 0; k < 3; k += 1) {
      const v = corners[k]!;
      const w = ids[v]!;
      const o3 = (t * 3 + k) * 3;
      const r = first[w]!;
      P[o3] = pos.getX(r);
      P[o3 + 1] = pos.getY(r);
      P[o3 + 2] = pos.getZ(r);
      N[o3] = nrm[w * 3]!;
      N[o3 + 1] = nrm[w * 3 + 1]!;
      N[o3 + 2] = nrm[w * 3 + 2]!;
      C[o3] = col.r;
      C[o3 + 1] = col.g;
      C[o3 + 2] = col.b;
      for (const e of extras) for (let c = 0; c < e.a.itemSize; c += 1) e.out[(t * 3 + k) * e.a.itemSize + c] = e.a.getComponent(r, c);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setAttribute('aKitInk', new THREE.BufferAttribute(W, 1));
  for (const e of extras) out.setAttribute(e.name, new THREE.BufferAttribute(e.out, e.a.itemSize));
  return out;
}

/** Mark a baked kit part as surface (aKitInk = 0), so it merges with shells. */
export function surface(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!geo.getAttribute('aKitInk')) geo.setAttribute('aKitInk', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count), 1));
  return geo;
}

/** A part and its ink shell in one geometry (for parts merged into one mesh: kit pieces, islets, rocks). */
export function withInk(geo: THREE.BufferGeometry, ink: THREE.ColorRepresentation, o: InkOptions = {}): THREE.BufferGeometry[] {
  const g = geo.index ? geo.toNonIndexed() : geo;
  return [surface(g), inkShell(g, ink, o)];
}

/**
 * Merge kit parts and shells into one geometry: each is made non-indexed and keeps only position, normal, colour,
 * aKitInk and the named extras (missing kit/extra channels are filled with zeros), so a stray uv never breaks a merge.
 */
export function mergeKit(list: readonly THREE.BufferGeometry[], extras: readonly string[] = []): THREE.BufferGeometry {
  const keep = new Set(['position', 'normal', 'color', ...KIT_ATTRIBUTES, ...extras]);
  const flat = list.map((g) => {
    const f = g.index ? g.toNonIndexed() : g;
    for (const name of Object.keys(f.attributes)) if (!keep.has(name)) f.deleteAttribute(name);
    if (!f.getAttribute('normal')) f.computeVertexNormals();
    return withKitAttributes(f, [...KIT_ATTRIBUTES, ...extras]);
  });
  const merged = mergeGeometries(flat, false);
  if (!merged) throw new Error('world kit: parts could not be merged (attribute mismatch)');
  return merged;
}

/** Split a non-indexed kit geometry into its surface triangles and its ink-shell triangles (by `aKitInk`). */
export function splitInk(geo: THREE.BufferGeometry): { surface: THREE.BufferGeometry; ink: THREE.BufferGeometry } {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const w = g.getAttribute('aKitInk');
  const n = g.getAttribute('position').count;
  const keepS: number[] = [];
  const keepI: number[] = [];
  for (let i = 0; i < n; i += 3) (w && w.getX(i) > 0 && w.getX(i) < 0.2 ? keepI : keepS).push(i);
  const pick = (starts: number[]) => {
    const out = new THREE.BufferGeometry();
    for (const name of Object.keys(g.attributes)) {
      const a = g.getAttribute(name) as THREE.BufferAttribute;
      const arr = new Float32Array(starts.length * 3 * a.itemSize);
      starts.forEach((s0, k) => {
        for (let v = 0; v < 3; v += 1) for (let c = 0; c < a.itemSize; c += 1) arr[(k * 3 + v) * a.itemSize + c] = a.array[(s0 + v) * a.itemSize + c]!;
      });
      out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
    }
    return out;
  };
  return { surface: pick(keepS), ink: pick(keepI) };
}

/** Fill every kit attribute a geometry lacks with zeros (batching merges only geometries with the same attributes). */
export function withKitAttributes(geo: THREE.BufferGeometry, names: readonly string[] = KIT_ATTRIBUTES): THREE.BufferGeometry {
  const n = geo.getAttribute('position').count;
  for (const name of names) if (!geo.getAttribute(name)) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(n), 1));
  return geo;
}

/**
 * Add an ink shell to a mesh as a child mesh in the shared non-casting ink material (static batching folds every shell
 * of a group into one draw, kept out of the shadow pass). The shell is named `<name>-ink` and marked
 * `userData.kitInk` (searches for crowns, roofs and pieces skip it).
 */
export function inked<T extends THREE.Mesh>(mesh: T, ink: THREE.ColorRepresentation, o: InkOptions = {}): T {
  surface(mesh.geometry);
  const shell = new THREE.Mesh(inkShell(mesh.geometry, ink, o), o.material ?? kitInkMaterial());
  shell.name = `${mesh.name || 'part'}-ink`;
  shell.userData.kitInk = true;
  shell.castShadow = false;
  shell.receiveShadow = false;
  shell.raycast = () => undefined;
  mesh.add(shell);
  return mesh;
}
