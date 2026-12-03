/**
 * moment (b4 r3, Materials): the lawn makes room for what a close-up shows. Two uniforms on the lawn's instanced
 * foliage (the grass blades and the meadow flowers, world/foliage.ts), read in their vertex shaders — no new draws, no
 * per-frame allocation, nothing rebuilt:
 *
 * - **Plots.** No blade or meadow flower grows on a habit plant's turned soil (`uTcPlots`: each plant's ground x, z and
 *   its plot's radius, set by world/rooted.ts whenever the plants are rebuilt). A blade near the plot's edge is
 *   shorter, so the lawn meets the soil softly.
 * - **Close-ups.** While the camera shows something up close (the tiny-step moment's look at a plant, "Show me where"),
 *   the blades and flowers between the camera and that thing are mown short toward the lens (`uTcFocus`: the thing's
 *   world position and how far the clearing applies, 0..1), so the plant stands framed by its plot and the lawn, not
 *   by giant blades in the foreground; those round it are cut a little shorter (a tidy patch), and every blade is a
 *   little slimmer (`LAWN_THIN_VERTEX`, the grass only), so the lawn behind reads as grass, not big flat triangles.
 *
 * Shrinking happens toward each blade's own root (its instance's origin), so nothing slides across the ground.
 */
import * as THREE from 'three';

/** How many plots the lawn knows about (the plant spots: rules/rooted PLANT_SPOTS). */
export const LAWN_PLOTS = 10;

/** The plots' soil radius on the ground (world units): blades inside it are gone, a little past it they are short. */
export const PLOT_CLEAR_R = 0.21;

/**
 * The close-up clearing: blades nearer the camera than the thing by more than FAR are gone, nearer by less than NEAR
 * are full height (world units), so the lawn rises gently toward the thing.
 */
export const FOCUS_CLEAR = { far: 0.85, near: 0.18 } as const;
/** Round the thing: blades within `r0` are cut to `1 − cut` of their height, back to full height by `r1`. */
export const FOCUS_PATCH = { r0: 0.24, r1: 0.8, cut: 0.65 } as const;
/** How much slimmer every blade is during a close-up (its width, the grass only). */
export const CLOSE_THIN = 0.45;

export const LAWN_CLEAR = {
  /** x, z, radius, 0 per plot (radius 0: unused). */
  uTcPlots: { value: Array.from({ length: LAWN_PLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) as THREE.Vector4[] },
  /** The thing a close-up shows (world x, y, z) and the clearing's strength (w: 0 off … 1). */
  uTcFocus: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** Declarations for a vertex shader that uses `LAWN_CLEAR_VERTEX`. */
export const LAWN_CLEAR_PARS = `uniform vec4 uTcPlots[${LAWN_PLOTS}];\nuniform vec4 uTcFocus;\n`;

/**
 * Shrinks `transformed` toward the instance's root (instanced foliage only): off a plot's soil, and out of the way of a
 * close-up. Runs after the wind sway (windify's `vertex` hook).
 */
export const LAWN_CLEAR_VERTEX = /* glsl */ `
  #ifdef USE_INSTANCING
  {
    vec3 tcRoot = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz;
    float tcKeep = 1.0;
    for (int i = 0; i < ${LAWN_PLOTS}; i++) {
      vec4 tcP = uTcPlots[i];
      if (tcP.z > 0.0) tcKeep = min(tcKeep, smoothstep(tcP.z * 0.82, tcP.z * 1.3, distance(tcRoot.xz, tcP.xy)));
    }
    if (uTcFocus.w > 0.0) {
      float tcDf = distance(uTcFocus.xyz, cameraPosition);
      float tcDb = distance(tcRoot, cameraPosition);
      tcKeep *= mix(1.0, smoothstep(tcDf - ${FOCUS_CLEAR.far.toFixed(2)}, tcDf - ${FOCUS_CLEAR.near.toFixed(2)}, tcDb), uTcFocus.w);
      tcKeep *= 1.0 - ${FOCUS_PATCH.cut.toFixed(2)} * uTcFocus.w * (1.0 - smoothstep(${FOCUS_PATCH.r0.toFixed(2)}, ${FOCUS_PATCH.r1.toFixed(2)}, distance(tcRoot.xz, uTcFocus.xz)));
    }
    transformed *= tcKeep;
  }
  #endif
`;

/** The grass only (a blade is a strip across its local x): slimmer blades during a close-up. */
export const LAWN_THIN_VERTEX = /* glsl */ `
  transformed.x *= 1.0 - ${CLOSE_THIN.toFixed(2)} * uTcFocus.w;
`;

/** world/rooted.ts: the plants standing now (ground x, z). Build time only (when the plants are rebuilt). */
export function setLawnPlots(plots: readonly { x: number; z: number }[], r = PLOT_CLEAR_R): void {
  const v = LAWN_CLEAR.uTcPlots.value;
  for (let i = 0; i < LAWN_PLOTS; i += 1) {
    const p = plots[i];
    if (p) v[i]!.set(p.x, p.z, r, 0);
    else v[i]!.set(0, 0, 0, 0);
  }
}

/** The close-up's thing and how strongly the lawn clears for it (0 off). Once a frame; no allocation. */
export function setLawnFocus(x: number, y: number, z: number, w: number): void {
  LAWN_CLEAR.uTcFocus.value.set(x, y, z, Math.max(0, Math.min(1, w)));
}

/**
 * Pure mirror of the shader, for tests and QA: how much of a blade rooted at (x, y, z) stays (0 gone … 1 full height)
 * with the camera at `cam`.
 */
export function lawnKeep(x: number, y: number, z: number, cam: { x: number; y: number; z: number }): number {
  const ss = (a: number, b: number, v: number) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  let keep = 1;
  for (const p of LAWN_CLEAR.uTcPlots.value) if (p.z > 0) keep = Math.min(keep, ss(p.z * 0.82, p.z * 1.3, Math.hypot(x - p.x, z - p.y)));
  const f = LAWN_CLEAR.uTcFocus.value;
  if (f.w > 0) {
    const df = Math.hypot(f.x - cam.x, f.y - cam.y, f.z - cam.z);
    const db = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
    keep *= 1 + (ss(df - FOCUS_CLEAR.far, df - FOCUS_CLEAR.near, db) - 1) * f.w;
    keep *= 1 - FOCUS_PATCH.cut * f.w * (1 - ss(FOCUS_PATCH.r0, FOCUS_PATCH.r1, Math.hypot(x - f.x, z - f.z)));
  }
  return keep;
}
