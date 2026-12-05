/**
 * b11 looks: every color a companion form is drawn with, read off a built rig (tests/unit/pet-looks.test.ts). Walks
 * the rig's scene graph in order (so the record is the same however the builders create their materials) and writes
 * each part's material colors and the few numbers a look may move (rim, gloss, pattern strength…), as floats to six
 * places: a color that drifts by one step of 255 fails. Also counts the triangles each form draws.
 */
import * as THREE from 'three';
import type { PetRig } from '@/game/pet/PetRig';

const f6 = (v: number) => Math.round(v * 1e6) / 1e6;
const rgb = (c: THREE.Color) => [f6(c.r), f6(c.g), f6(c.b)];

const TOON_COLORS = ['uTop', 'uBottom', 'uShade', 'uRimColor', 'uBandColor', 'uInnerRim', 'uVeinColor'] as const;
const TOON_NUMBERS = ['uRim', 'uSpec', 'uGloss', 'uPatternStrength', 'uInnerRimAmt', 'uBand', 'uOpacity'] as const;

export type PartColors = Record<string, unknown>;

/**
 * One record per drawn part, in scene order. `emissive` is the material's resting glow (before any pose glow).
 * `opacity: false` leaves out the stickers' opacity (the blush fades in and out once the rig has run a frame).
 */
export function rigColors(rig: PetRig, opts: { opacity?: boolean } = {}): PartColors[] {
  const out: PartColors[] = [];
  rig.root.traverse((o) => {
    const mat = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (!mat || Array.isArray(mat)) return;
    const rec: PartColors = { name: o.name || o.type, type: o.type };
    const u = (mat as THREE.ShaderMaterial).uniforms as Record<string, THREE.IUniform> | undefined;
    if (u?.uTop) {
      rec.kind = 'toon';
      for (const k of TOON_COLORS) rec[k] = rgb(u[k]!.value as THREE.Color);
      const base = (mat.userData.baseEmissive as THREE.Color | undefined) ?? (u.uEmissive!.value as THREE.Color);
      rec.emissive = rgb(base);
      for (const k of TOON_NUMBERS) rec[k] = f6(u[k]!.value as number);
    } else if (u?.uThickness) {
      rec.kind = 'ink';
      rec.color = rgb(u.uColor!.value as THREE.Color);
      rec.thickness = f6(u.uThickness.value as number);
    } else if (u?.uIntensity) {
      rec.kind = 'sparkles';
      rec.color = rgb(u.uColor!.value as THREE.Color);
    } else if ((mat as THREE.MeshBasicMaterial).color) {
      rec.kind = (mat as THREE.SpriteMaterial).isSpriteMaterial ? 'sprite' : 'sticker';
      rec.color = rgb((mat as THREE.MeshBasicMaterial).color);
      if (opts.opacity !== false) rec.opacity = f6(mat.opacity);
    }
    out.push(rec);
  });
  return out;
}

/** Triangles the form draws (every mesh, ink hulls included). */
export function rigTriangles(rig: PetRig): number {
  let n = 0;
  rig.root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g || !(o as THREE.Mesh).isMesh) return;
    n += (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  });
  return n;
}
