/**
 * The island's permanent marks, drawn (batch b7, marks track; rules: rules/marks.ts, spots: world/markSpots.ts).
 *
 * - **One draw for every mark.** An instanced quad per mark in use (two triangles each, at most `MARKS_MAX`), its
 *   look drawn in the fragment shader from soft shapes with a sticker-ink edge: pebbles, a fallen petal or a flat
 *   flower, clover, a firefly's glow bud (all lying on the lawn) and mushrooms (which stand up, turned to the camera
 *   about their stem, only out by the rim). Each kind has four looks, fuller as steps join a mark (rules `LEVELS`).
 *   The lawn's own material underneath (MeshStandardMaterial with the world kit's ground ramp and painterly noise),
 *   so the marks take the island's light, shadows, fog, hour and season like the grass they lie in. No shadow pass.
 * - **Fireflies as points, only at night.** One point a glow bud, drifting a little above it (still under reduced
 *   motion), drawn only while it is night enough to see them: one more draw after dark, none by day.
 * - **Days.** Every mark carries the days it reached each look (`aDays`), so the time-lapse lays the island as it was
 *   on any day by moving one uniform (`setDay`): a mark pops in on its first day, swells when a later step joins it,
 *   and changes look on the days it grew. Live, a new step's mark pops in (a fade under reduced motion; smaller in
 *   Calm mode's low stimulation) and a mark it joins swells once.
 * - Nothing allocates per frame; attributes are rewritten only when the marks change (a step, a place, a replay).
 */
import * as THREE from 'three';
import { groundHeight } from './island';
import { KIT, kitShade } from './kit';
import { NIGHT } from './palette';
import { POINT_MAX, POINT_SCALE } from '@/game/pet/sparkles';
import { dayNumber, LEVELS, MARK_KINDS, MARK_TRIANGLES, MARKS_MAX, type LaidMark, type MarkField, type MarkKind } from '@/game/rules/marks';

/** A quad's width on the lawn for each look at its first level (world units); fuller looks are a little bigger. */
export const MARK_SIZE: Readonly<Record<MarkKind, number>> = { pebble: 0.165, petal: 0.16, clover: 0.17, firefly: 0.155, mushroom: 0.175 };
/** Size by level (1…4): every look stays within markSpots' MARK_REACH (0.095) of its spot. */
export const LEVEL_SCALE: readonly number[] = [0.82, 0.92, 1.0, 1.08];
/** Lifted this far off the lawn (the island top is drawn at the ground's height). */
const LIFT = 0.006;
/**
 * Flat marks lean this far toward the camera (radians), as if resting on the grass: the phone's steep Home view no
 * longer squashes them to slivers.
 */
export const TILT = 0.32;
/** Where the fireflies hover over their buds (world units). */
const FLY_HEIGHT: readonly [number, number] = [0.16, 0.36];
/** "Not yet": a day number later than any real day. */
const NEVER = 1e7;

const KIND_ID: Readonly<Record<MarkKind, number>> = { pebble: 0, petal: 1, clover: 2, firefly: 3, mushroom: 4 };

/** The marks' shared uniforms (one material). */
export const MARK_UNIFORMS = {
  /** The day the island shows (a day number, fractional while the time-lapse runs); live: every laid mark. */
  uMarksDay: { value: NEVER },
  /** The layer's clock (seconds), for live pops and swells. */
  uMarksTime: { value: 0 },
  /** 1 under reduced motion (pops fade instead of growing), 0.5 in Calm mode's low stimulation. */
  uMarksCalm: { value: 0 },
  uMarksReduced: { value: 0 },
  uMarksNight: NIGHT,
  /** The companion's feet (x, z) and its body's reach: a mushroom it walks over ducks into the grass. */
  uMarksPet: { value: new THREE.Vector3(0, 0, 0) },
};

const VERT_PARS = /* glsl */ `
attribute vec4 aMark;   // kind, tone, yaw, width
attribute vec4 aDays;   // the day numbers it reached each level (1…4)
attribute vec4 aLive;   // two join days to swell on in a replayed month, the live pop and swell times (s)
uniform float uMarksDay;
uniform float uMarksTime;
uniform float uMarksCalm;
uniform float uMarksReduced;
uniform vec3 uMarksPet;
varying vec2 vMarkP;
varying vec3 vMarkK;    // kind, level, tone
varying float vMarkFade;
float tcmBack(float x) { float c1 = 1.70158; float c3 = c1 + 1.0; float t = x - 1.0; return 1.0 + c3 * t * t * t + c1 * t * t; }
`;

const VERT_MAIN = /* glsl */ `
  float tcmLevel = step(aDays.x, uMarksDay) + step(aDays.y, uMarksDay) + step(aDays.z, uMarksDay) + step(aDays.w, uMarksDay);
  float tcmS = tcmLevel > 0.5 ? ${LEVEL_SCALE[0]!.toFixed(3)} + (tcmLevel - 1.0) * ${((LEVEL_SCALE[3]! - LEVEL_SCALE[0]!) / 3).toFixed(4)} : 0.0;
  vMarkFade = 1.0;
  // the time-lapse: a mark pops in on its first day (a fade under reduced motion), swells when a step joins it
  float tcmSince = uMarksDay - aDays.x;
  if (tcmSince >= 0.0 && tcmSince < 0.55) {
    float k = tcmSince / 0.55;
    if (uMarksReduced > 0.5) vMarkFade = k; else tcmS *= mix(tcmBack(k), k * (2.0 - k), uMarksCalm);
  }
  float tcmJ1 = uMarksDay - aLive.x;
  float tcmJ2 = uMarksDay - aLive.y;
  float tcmSwell = (tcmJ1 >= 0.0 && tcmJ1 < 0.6 ? sin(tcmJ1 / 0.6 * 3.14159) : 0.0) + (tcmJ2 >= 0.0 && tcmJ2 < 0.6 ? sin(tcmJ2 / 0.6 * 3.14159) : 0.0);
  // live: a new step's mark pops in, a mark it joins swells once (seconds)
  float tcmPop = uMarksTime - aLive.z;
  if (tcmPop >= 0.0 && tcmPop < 0.7) {
    float k = tcmPop / 0.7;
    if (uMarksReduced > 0.5) vMarkFade = min(vMarkFade, k); else tcmS *= mix(tcmBack(k), k * (2.0 - k), uMarksCalm);
  }
  float tcmSw = uMarksTime - aLive.w;
  if (tcmSw >= 0.0 && tcmSw < 0.6) tcmSwell += sin(tcmSw / 0.6 * 3.14159);
  if (uMarksReduced < 0.5) tcmS *= 1.0 + 0.22 * min(tcmSwell, 1.0) * (1.0 - 0.5 * uMarksCalm);
  float tcmW = aMark.w * tcmS;
  vec2 tcmQ = position.xy;
  vMarkP = tcmQ * 2.0;
  vMarkK = vec3(aMark.x, tcmLevel, aMark.y);
  if (aMark.x > 3.5) {
    // a mushroom stands up from its spot, turned to the camera about its stem
    vec3 tcmO = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec2 tcmD = cameraPosition.xz - tcmO.xz;
    tcmD = length(tcmD) > 1e-4 ? normalize(tcmD) : vec2(0.0, 1.0);
    // (it ducks into the grass while the companion walks over it, and stands up again behind it)
    tcmW *= smoothstep(uMarksPet.z * 0.55, uMarksPet.z + 0.06, distance(tcmO.xz, uMarksPet.xy));
    transformed = vec3(tcmD.y, 0.0, -tcmD.x) * tcmQ.x * tcmW + vec3(0.0, (tcmQ.y + 0.5) * tcmW, 0.0);
  } else {
    // everything else lies on the lawn, turned by its seed, leaning a little toward the camera (resting on the grass)
    vec3 tcmO = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec2 tcmD = cameraPosition.xz - tcmO.xz;
    tcmD = length(tcmD) > 1e-4 ? normalize(tcmD) : vec2(0.0, 1.0);
    float c = cos(aMark.z);
    float s = sin(aMark.z);
    vec2 r = vec2(c * tcmQ.x - s * tcmQ.y, s * tcmQ.x + c * tcmQ.y) * tcmW;
    vec3 tcmFwd = vec3(-tcmD.x * ${Math.cos(TILT).toFixed(4)}, ${Math.sin(TILT).toFixed(4)}, -tcmD.y * ${Math.cos(TILT).toFixed(4)});
    transformed = vec3(tcmD.y, 0.0, -tcmD.x) * r.x + tcmFwd * r.y + vec3(0.0, ${(Math.sin(TILT) * 0.5).toFixed(4)} * tcmW, 0.0);
  }
`;

const FRAG_PARS = /* glsl */ `
uniform float uMarksNight;
varying vec2 vMarkP;
varying vec3 vMarkK;
varying float vMarkFade;
vec3 tcmLin(vec3 c) { return pow(c, vec3(2.2)); }
vec2 tcmRot(vec2 p, float a) { float c = cos(a); float s = sin(a); return vec2(c * p.x + s * p.y, -s * p.x + c * p.y); }
float tcmEl(vec2 p, vec2 c, vec2 ab, float a) {
  vec2 q = tcmRot(p - c, a);
  float k0 = length(q / ab);
  float k1 = length(q / (ab * ab));
  return k0 < 1e-4 ? -min(ab.x, ab.y) : k0 * (k0 - 1.0) / k1;
}
float tcmCi(vec2 p, vec2 c, float r) { return length(p - c) - r; }
// a river stone: an ellipse with a soft, seeded wobble round its edge
float tcmRock(vec2 p, vec2 c, vec2 ab, float a, float seed) {
  vec2 q = tcmRot(p - c, a);
  float ang = atan(q.y, q.x);
  return tcmEl(q, vec2(0.0), ab, 0.0) + min(ab.x, ab.y) * 0.07 * sin(ang * 3.0 + seed * 6.2832) + min(ab.x, ab.y) * 0.04 * sin(ang * 5.0 + seed * 11.0);
}
float tcmBox(vec2 p, vec2 c, vec2 b, float r) { vec2 q = abs(p - c) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
// a teardrop petal: an ellipse narrowing toward its base (local -y), pointing along angle a
float tcmPetal(vec2 p, vec2 c, vec2 ab, float a) {
  vec2 q = tcmRot(p - c, a);
  q.x *= 1.0 + 0.6 * clamp(-q.y / ab.y, 0.0, 1.0);
  return tcmEl(q, vec2(0.0), ab, 0.0);
}
// lay one shape over what is there: its fill as a soft dome, a sticker-ink band just inside its edge
void tcmLay(inout vec3 col, inout float uni, float d, vec3 fill, float r, float w) {
  float inside = 1.0 - smoothstep(-0.6 * w, 0.6 * w, d);
  float dome = sqrt(clamp(-d / max(r, 1e-3), 0.0, 1.0));
  vec3 c = fill * (0.84 + 0.2 * dome);
  // sticker ink like the kit's (the same hue, about a third as light: linear ×0.1), a thin line (a share of the shape
  // plus under a pixel, so a small mark never turns all ink)
  float ink = smoothstep(-(0.75 * w + 0.055), -(0.2 * w + 0.02), d);
  c = mix(c, fill * vec3(0.09, 0.1, 0.085) + vec3(0.004, 0.012, 0.008), ink);
  col = mix(col, c, inside);
  uni = min(uni, d);
}
vec3 tcmStone(float t) {
  // river stones: cream, pale grey, warm sand, blue-grey
  vec3 a = t < 0.25 ? vec3(0.95, 0.92, 0.85) : t < 0.5 ? vec3(0.86, 0.85, 0.82) : t < 0.75 ? vec3(0.93, 0.85, 0.72) : vec3(0.79, 0.84, 0.86);
  return tcmLin(a);
}
vec3 tcmPetalCol(float t) {
  vec3 a = t < 0.3 ? vec3(1.0, 0.64, 0.75) : t < 0.55 ? vec3(1.0, 0.97, 0.91) : t < 0.8 ? vec3(0.79, 0.67, 0.96) : vec3(1.0, 0.75, 0.6);
  return tcmLin(a);
}
vec3 tcmCap(float t) {
  // red, rust, tan and cream caps
  vec3 a = t < 0.3 ? vec3(0.87, 0.3, 0.24) : t < 0.55 ? vec3(0.91, 0.52, 0.24) : t < 0.8 ? vec3(0.86, 0.65, 0.38) : vec3(0.96, 0.9, 0.79);
  return tcmLin(a);
}
void tcmShroom(inout vec3 col, inout float uni, vec2 p, vec2 base, float s, float t, float w) {
  vec2 q = (p - base) / s;
  float stem = tcmBox(q, vec2(0.0, 0.46), vec2(0.26, 0.46), 0.14) * s;
  tcmLay(col, uni, stem, tcmLin(vec3(0.95, 0.91, 0.82)), 0.2 * s, w);
  float cap = max(tcmEl(q, vec2(0.0, 0.92), vec2(0.74, 0.7), 0.0), 0.9 - q.y) * s;
  tcmLay(col, uni, cap, tcmCap(t), 0.45 * s, w);
  // pale dots on the cap
  float dots = min(tcmCi(q, vec2(-0.3, 1.2), 0.11), min(tcmCi(q, vec2(0.24, 1.36), 0.09), tcmCi(q, vec2(0.42, 1.08), 0.07))) * s;
  float dIn = max(dots, cap + 0.06 * s);
  col = mix(col, tcmLin(vec3(1.0, 0.97, 0.9)), 1.0 - smoothstep(-0.6 * w, 0.6 * w, dIn));
}
void tcmClover(inout vec3 col, inout float uni, vec2 p, vec2 c, float s, float a, vec3 leaf, float w) {
  for (int k = 0; k < 3; k++) {
    float ang = a + float(k) * 2.0944;
    vec2 dir = vec2(cos(ang), sin(ang));
    float d = max(tcmCi(p, c + dir * 0.33 * s, 0.31 * s), -tcmCi(p, c + dir * 0.68 * s, 0.1 * s));
    tcmLay(col, uni, d, leaf, 0.31 * s, w);
    // the pale chevron on each leaf
    float ch = abs(tcmCi(p, c + dir * 0.14 * s, 0.19 * s)) - 0.03 * s;
    ch = max(ch, d + 0.1 * s);
    col = mix(col, leaf * 1.6 + 0.12, (1.0 - smoothstep(-0.5 * w, 0.5 * w, ch)) * 0.7);
  }
}
void tcmBud(inout vec3 col, inout float uni, vec2 p, vec2 c, float s, float a, float w) {
  vec3 leaf = tcmLin(vec3(0.4, 0.72, 0.36));
  tcmLay(col, uni, tcmEl(p, c + tcmRot(vec2(-0.34, -0.22), -a) * s, vec2(0.26, 0.12) * s, a + 0.7), leaf, 0.12 * s, w);
  tcmLay(col, uni, tcmEl(p, c + tcmRot(vec2(0.34, -0.2), -a) * s, vec2(0.24, 0.11) * s, a - 0.6), leaf, 0.11 * s, w);
  for (int k = 0; k < 5; k++) {
    float ang = a + float(k) * 1.2566;
    tcmLay(col, uni, tcmCi(p, c + vec2(cos(ang), sin(ang)) * 0.15 * s, 0.2 * s), tcmLin(vec3(1.0, 0.95, 0.74)), 0.2 * s, w);
  }
  tcmLay(col, uni, tcmCi(p, c, 0.13 * s), tcmLin(vec3(1.0, 0.84, 0.34)), 0.13 * s, w);
}
// the look: rgb, coverage, glow (the buds at night)
vec4 tcmShape(vec2 p, float kind, float level, float t, float w, out float glow) {
  vec3 col = vec3(0.0);
  float uni = 1e3;
  glow = 0.0;
  float a = t * 6.2832;
  if (kind < 0.5) {
    // river stones: one, then two side by side, three in a little heap, four with one resting on top
    if (level < 1.5) {
      tcmLay(col, uni, tcmRock(p, vec2(0.0), vec2(0.78, 0.56), 0.2, t), tcmStone(t), 0.56, w);
    } else {
      if (level > 2.5) tcmLay(col, uni, tcmRock(p, vec2(0.08, 0.5), vec2(0.44, 0.32), -0.3, t + 0.5), tcmStone(fract(t + 0.41)), 0.32, w);
      tcmLay(col, uni, tcmRock(p, vec2(-0.3, -0.02), vec2(0.56, 0.42), 0.25, t), tcmStone(t), 0.42, w);
      tcmLay(col, uni, tcmRock(p, vec2(0.42, -0.18), vec2(0.44, 0.34), -0.5, t + 0.3), tcmStone(fract(t + 0.27)), 0.34, w);
      if (level > 3.5) tcmLay(col, uni, tcmRock(p, vec2(-0.1, 0.16), vec2(0.34, 0.25), 0.6, t + 0.8), tcmStone(fract(t + 0.62)), 0.25, w);
    }
  } else if (kind < 1.5) {
    vec3 pc = tcmPetalCol(t);
    if (level < 1.5) {
      tcmLay(col, uni, tcmPetal(p, vec2(0.0), vec2(0.42, 0.8), a), pc, 0.42, w);
    } else if (level < 2.5) {
      tcmLay(col, uni, tcmPetal(p, vec2(-0.38, 0.22), vec2(0.25, 0.48), a + 0.9), pc, 0.25, w);
      tcmLay(col, uni, tcmPetal(p, vec2(0.36, 0.3), vec2(0.25, 0.48), a - 1.3), tcmPetalCol(fract(t + 0.3)), 0.25, w);
      tcmLay(col, uni, tcmPetal(p, vec2(0.02, -0.4), vec2(0.27, 0.5), a + 2.6), pc, 0.27, w);
    } else {
      // a flat flower in the grass, with loose petals round it once it is fullest
      vec2 fc = level > 3.5 ? vec2(-0.12, 0.1) : vec2(0.0);
      float fs = level > 3.5 ? 0.86 : 0.95;
      if (level > 3.5) {
        tcmLay(col, uni, tcmPetal(p, vec2(0.62, -0.5), vec2(0.18, 0.32), a + 2.2), tcmPetalCol(fract(t + 0.3)), 0.18, w);
        tcmLay(col, uni, tcmPetal(p, vec2(0.6, 0.6), vec2(0.17, 0.3), a - 0.8), pc, 0.17, w);
      }
      for (int k = 0; k < 5; k++) {
        float ang = a + float(k) * 1.2566;
        vec2 dir = vec2(cos(ang), sin(ang));
        tcmLay(col, uni, tcmPetal(p, fc + dir * 0.4 * fs, vec2(0.25, 0.4) * fs, ang - 1.5708), pc, 0.25 * fs, w);
      }
      tcmLay(col, uni, tcmCi(p, fc, 0.2 * fs), tcmLin(vec3(1.0, 0.8, 0.24)), 0.2 * fs, w);
    }
  } else if (kind < 2.5) {
    vec3 leaf = t < 0.5 ? tcmLin(vec3(0.33, 0.69, 0.45)) : tcmLin(vec3(0.4, 0.75, 0.47));
    if (level > 2.5) tcmClover(col, uni, p, vec2(-0.56, -0.46), 0.5, a + 1.3, leaf * 1.08, w);
    if (level > 1.5) tcmClover(col, uni, p, vec2(0.56, -0.48), 0.54, a + 0.4, leaf * 0.94, w);
    tcmClover(col, uni, p, level > 1.5 ? vec2(-0.04, 0.12) : vec2(0.0), level > 1.5 ? 0.82 : 1.12, a, leaf, w);
    if (level > 3.5) {
      // a white clover flower
      tcmLay(col, uni, tcmCi(p, vec2(0.5, 0.56), 0.27), tcmLin(vec3(0.99, 0.93, 0.95)), 0.27, w);
      float tips = max(tcmCi(p, vec2(0.5, 0.64), 0.13), tcmCi(p, vec2(0.5, 0.56), 0.24));
      col = mix(col, tcmLin(vec3(0.95, 0.62, 0.75)), (1.0 - smoothstep(-0.6 * w, 0.6 * w, tips)) * 0.8);
    }
  } else if (kind < 3.5) {
    // the fireflies' glow buds: one, a bigger one, two, three
    if (level > 3.5) tcmBud(col, uni, p, vec2(0.52, 0.48), 0.5, a + 2.0, w);
    if (level > 2.5) tcmBud(col, uni, p, vec2(-0.5, -0.36), 0.56, a + 1.1, w);
    tcmBud(col, uni, p, level > 2.5 ? vec2(0.12, 0.02) : vec2(0.0), level > 1.5 ? 1.15 : 1.4, a, w);
    glow = 1.0 - smoothstep(-0.02, 0.06, uni);
  } else {
    // mushrooms stand on the quad's bottom edge: one, then a smaller one beside it, a third, a little one in front
    if (level > 2.5) tcmShroom(col, uni, p, vec2(-0.56, -1.0), 0.56, fract(t + 0.3), w);
    tcmShroom(col, uni, p, vec2(level > 1.5 ? -0.08 : 0.0, -1.0), level > 1.5 ? 0.96 : 1.04, t, w);
    if (level > 1.5) tcmShroom(col, uni, p, vec2(0.6, -1.0), 0.6, fract(t + 0.15), w);
    if (level > 3.5) tcmShroom(col, uni, p, vec2(0.22, -1.0), 0.36, fract(t + 0.6), w);
  }
  return vec4(col, 1.0 - smoothstep(-0.6 * w, 0.6 * w, uni));
}
`;

const FRAG_MAIN = /* glsl */ `
  float tcmGlow = 0.0;
  // (a pixel's size in the quad's own units, for the ink's width and the edge's softening)
  float tcmW = max(fwidth(vMarkP.x) + fwidth(vMarkP.y), 0.02);
  vec4 tcmC = tcmShape(vMarkP, vMarkK.x, vMarkK.y, vMarkK.z, tcmW, tcmGlow);
  float tcmA = tcmC.a * vMarkFade;
  if (tcmA < 0.02) discard;
  diffuseColor.rgb = tcmC.rgb;
  diffuseColor.a = tcmA;
`;

const FRAG_GLOW = /* glsl */ `
  totalEmissiveRadiance += vec3(1.0, 0.86, 0.42) * tcmGlow * smoothstep(0.25, 0.8, uMarksNight) * 0.9;
`;

/** Firefly points: a soft glow over each bud at night, drifting a little (still under reduced motion). */
const FLY_VERT = /* glsl */ `
attribute float aSeed;
attribute float aDay;
uniform float uTime;
uniform float uMarksDay;
uniform float uMarksReduced;
uniform float uPointScale;
uniform float uPointMax;
uniform float uSize;
varying float vTw;
void main() {
  float moving = 1.0 - uMarksReduced;
  vec3 p = position + moving * vec3(0.05 * sin(uTime * (0.5 + aSeed * 0.4) + aSeed * 21.0), 0.04 * sin(uTime * (0.7 + aSeed * 0.5) + aSeed * 9.0), 0.05 * cos(uTime * (0.45 + aSeed * 0.3) + aSeed * 15.0));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vTw = mix(0.8, 0.45 + 0.55 * pow(0.5 + 0.5 * sin(uTime * (0.9 + aSeed * 0.8) + aSeed * 30.0), 2.0), moving) * step(aDay, uMarksDay);
  gl_PointSize = min(uSize * (0.75 + 0.5 * aSeed) * uPointScale / -mv.z, uPointMax);
  gl_Position = projectionMatrix * mv;
}
`;
const FLY_FRAG = /* glsl */ `
uniform float uNightK;
varying float vTw;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r = length(d);
  float a = (smoothstep(0.5, 0.0, r) * 0.55 + smoothstep(0.14, 0.0, r) * 0.9) * vTw * uNightK;
  if (a < 0.01) discard;
  gl_FragColor = vec4(vec3(1.0, 0.95, 0.55) * (1.1 + smoothstep(0.14, 0.0, r)), a);
  #include <colorspace_fragment>
}
`;

/** The marks' material: the lawn's look (the kit's ground ramp and paint) with the shapes drawn in. */
export function markMaterial(): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, emissive: '#000000' });
  // (soft edges: blended over the lawn already drawn; still writing depth, so grass in front keeps covering them)
  mat.transparent = true;
  mat.depthWrite = true;
  mat.polygonOffset = true;
  mat.polygonOffsetFactor = -2;
  mat.polygonOffsetUnits = -2;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, MARK_UNIFORMS);
    shader.vertexShader = VERT_PARS + shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(1.0, 0.0, 0.0);\n#endif')
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(position);\n${VERT_MAIN}`);
    // the kit first (its ground ramp; the paint runs after the shapes below), then the shapes
    kitShade(shader, { toon: KIT.uKitToonGround, ink: false, fade: false });
    shader.fragmentShader = FRAG_PARS + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_MAIN}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${FRAG_GLOW}`);
  };
  mat.customProgramCacheKey = () => 'tc-marks-v1';
  return mat;
}

export interface MarkInfo {
  i: number;
  kind: MarkKind;
  x: number;
  y: number;
  z: number;
  level: number;
  weight: number;
}

/**
 * The marks on the island: one instanced quad mesh and the fireflies' points. `set` takes the laid field (rebuilt only
 * when it changes), `setDay` lays the island as it was on a day (the time-lapse), `update` runs once a frame.
 */
export class MarkLayer {
  readonly group = new THREE.Group();
  readonly mesh: THREE.InstancedMesh;
  readonly flies: THREE.Points;
  private readonly aMark = new THREE.InstancedBufferAttribute(new Float32Array(MARKS_MAX * 4), 4);
  private readonly aDays = new THREE.InstancedBufferAttribute(new Float32Array(MARKS_MAX * 4), 4);
  private readonly aLive = new THREE.InstancedBufferAttribute(new Float32Array(MARKS_MAX * 4).fill(-1e7), 4);
  private readonly flyPos = new THREE.BufferAttribute(new Float32Array(MARKS_MAX * 3), 3);
  private readonly flySeed = new THREE.BufferAttribute(new Float32Array(MARKS_MAX), 1);
  private readonly flyDay = new THREE.BufferAttribute(new Float32Array(MARKS_MAX), 1);
  private readonly flyUniforms = { uTime: { value: 0 }, uMarksDay: MARK_UNIFORMS.uMarksDay, uMarksReduced: MARK_UNIFORMS.uMarksReduced, uPointScale: POINT_SCALE, uPointMax: POINT_MAX, uSize: { value: 0.07 }, uNightK: { value: 0 } };
  private field: MarkField | null = null;
  private marks: LaidMark[] = [];
  private flyCount = 0;
  private time = 0;
  /** The time-lapse's day while it plays (the object is reused: nothing is allocated per frame). */
  private replay: { month: string | null; day: number } | null = null;
  private readonly replaySlot: { month: string | null; day: number } = { month: null, day: 0 };
  /** Bumped whenever the drawn marks are rebuilt (tests, diagnostics). */
  version = 0;

  constructor() {
    this.group.name = 'marks';
    const quad = new THREE.PlaneGeometry(1, 1);
    quad.deleteAttribute('uv');
    quad.deleteAttribute('normal');
    quad.setAttribute('aMark', this.aMark);
    quad.setAttribute('aDays', this.aDays);
    quad.setAttribute('aLive', this.aLive);
    this.mesh = new THREE.InstancedMesh(quad, markMaterial(), MARKS_MAX);
    this.mesh.name = 'marks';
    this.mesh.count = 0;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = true;
    // (the instances span the island; the island is always in view when it is)
    this.mesh.frustumCulled = false;
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', this.flyPos);
    fg.setAttribute('aSeed', this.flySeed);
    fg.setAttribute('aDay', this.flyDay);
    fg.setDrawRange(0, 0);
    const fm = new THREE.ShaderMaterial({ uniforms: this.flyUniforms, vertexShader: FLY_VERT, fragmentShader: FLY_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.flies = new THREE.Points(fg, fm);
    this.flies.name = 'mark-fireflies';
    this.flies.frustumCulled = false;
    this.flies.visible = false;
    this.group.add(this.mesh, this.flies);
  }

  /** How many marks are drawn. */
  get count(): number {
    return this.mesh.count;
  }

  /**
   * Show this field (the same object again does nothing). A mark that wasn't there before pops in and a mark a new
   * step joined swells once (`animate`: off for the first field, a new place, or a whole new history).
   */
  set(field: MarkField, animate = true): void {
    if (field === this.field) return;
    const prev = new Map<number, number>();
    const samePlace = this.field?.env === field.env;
    if (samePlace) for (const m of this.marks) prev.set(m.spot.i, m.days.length);
    // (only a step or two more than before is "new": a restore or a QA history lands still)
    const pop = animate && samePlace && field.steps > (this.field?.steps ?? 0) && field.steps - (this.field?.steps ?? 0) <= 3;
    this.field = field;
    this.marks = field.marks.slice(0, MARKS_MAX);
    const m4 = new THREE.Matrix4();
    let flies = 0;
    this.marks.forEach((m, i) => {
      const s = m.spot;
      const y = groundHeight(s.x, s.z) + LIFT;
      m4.makeTranslation(s.x, y, s.z);
      this.mesh.setMatrixAt(i, m4);
      this.aMark.setXYZW(i, KIND_ID[m.kind], s.tone, s.yaw, MARK_SIZE[m.kind]);
      const d = (k: number) => (m.days[LEVELS[k]! - 1] ? dayNumber(m.days[LEVELS[k]! - 1]!) : NEVER);
      this.aDays.setXYZW(i, d(0), d(1), d(2), d(3));
      const before = prev.get(s.i);
      const popAt = pop && before === undefined ? this.time : -1e7;
      const swellAt = pop && before !== undefined && m.days.length > before ? this.time : -1e7;
      this.aLive.setXYZW(i, -1e7, -1e7, popAt, swellAt);
      if (m.kind === 'firefly') {
        const h = FLY_HEIGHT[0] + (FLY_HEIGHT[1] - FLY_HEIGHT[0]) * ((s.tone * 7.31) % 1);
        this.flyPos.setXYZ(flies, s.x, y + h, s.z);
        this.flySeed.setX(flies, (s.tone * 3.7 + s.yaw * 0.13) % 1);
        this.flyDay.setX(flies, d(0));
        flies += 1;
      }
    });
    this.mesh.count = this.marks.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.aMark.needsUpdate = true;
    this.aDays.needsUpdate = true;
    this.aLive.needsUpdate = true;
    this.flyCount = flies;
    this.flyPos.needsUpdate = true;
    this.flySeed.needsUpdate = true;
    this.flyDay.needsUpdate = true;
    this.flies.geometry.setDrawRange(0, flies);
    if (this.replay) this.setDay(this.replay.day, this.replay.month);
    this.version += 1;
  }

  /**
   * Lay the island as it was on a day (a day number; fractional while a time-lapse plays), or every mark (null). With
   * a month, the marks that a step of that month joined swell on those days as the replay passes them.
   */
  setDay(day: number | null, month: string | null = null): void {
    if (day === null) {
      if (this.replay) {
        this.replay = null;
        for (let i = 0; i < this.marks.length; i += 1) this.aLive.setXY(i, -1e7, -1e7);
        this.aLive.needsUpdate = true;
      }
      MARK_UNIFORMS.uMarksDay.value = NEVER;
      return;
    }
    if (!this.replay || this.replay.month !== month) {
      this.marks.forEach((m, i) => {
        // a step that joined a mark this month (not its first, which pops in): the last two swell
        const joins = month ? m.days.slice(1).filter((d) => d.startsWith(month)) : [];
        const a = joins[joins.length - 2];
        const b = joins[joins.length - 1];
        this.aLive.setXY(i, a ? dayNumber(a) : -1e7, b ? dayNumber(b) : -1e7);
      });
      this.aLive.needsUpdate = true;
    }
    this.replaySlot.month = month;
    this.replaySlot.day = day;
    this.replay = this.replaySlot;
    MARK_UNIFORMS.uMarksDay.value = day;
  }

  /** Once a frame: the clock, the night's fireflies, Calm mode and reduced motion, and where the companion stands. */
  update(dt: number, reduced: boolean, lowStim: boolean, pet?: { x: number; z: number; r: number }): void {
    if (pet) MARK_UNIFORMS.uMarksPet.value.set(pet.x, pet.z, pet.r);
    this.time += dt;
    MARK_UNIFORMS.uMarksTime.value = this.time;
    MARK_UNIFORMS.uMarksReduced.value = reduced ? 1 : 0;
    MARK_UNIFORMS.uMarksCalm.value = lowStim ? 1 : 0;
    this.flyUniforms.uTime.value = this.time;
    const k = THREE.MathUtils.smoothstep(NIGHT.value, 0.25, 0.7);
    this.flyUniforms.uNightK.value = k * (lowStim ? 0.6 : 1);
    this.flies.visible = this.flyCount > 0 && k > 0.01 && this.group.visible;
  }

  /** Diagnostics: each mark drawn (spot, look, level on the day shown), and the cost. */
  info(): { count: number; triangles: number; flies: number; fliesShown: boolean; day: number | null; kinds: Record<MarkKind, number>; marks: MarkInfo[] } {
    const kinds = Object.fromEntries(MARK_KINDS.map((k) => [k, 0])) as Record<MarkKind, number>;
    const day = MARK_UNIFORMS.uMarksDay.value;
    const marks = this.marks.map((m, i) => {
      kinds[m.kind] += 1;
      const x = this.aDays.getX(i);
      const level = [x, this.aDays.getY(i), this.aDays.getZ(i), this.aDays.getW(i)].filter((d) => d <= day).length;
      return { i: m.spot.i, kind: m.kind, x: m.spot.x, y: groundHeight(m.spot.x, m.spot.z), z: m.spot.z, level, weight: m.days.length };
    });
    return { count: this.mesh.count, triangles: this.mesh.count * MARK_TRIANGLES, flies: this.flyCount, fliesShown: this.flies.visible, day: this.replay ? this.replay.day : null, kinds, marks };
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.flies.geometry.dispose();
    (this.flies.material as THREE.Material).dispose();
    this.mesh.removeFromParent();
    this.group.removeFromParent();
  }
}
