/**
 * b4 light — Sunshine you can see by day (world/careProps.ts `Sunshine`), and falling snow, petals, leaves, rain and
 * motes that never cross Mallow's face (world/atmosphere.ts): a disc around the camera→face line, only in front of
 * the face, and fewer particles close to the camera. The rain falls on the GPU (no per-frame CPU writes).
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Sunshine, SUNSHINE_TIME } from '@/game/world/careProps';
import { buildAtmosphere, FACE_CLEAR, FACE_CLEAR_GLSL } from '@/game/world/atmosphere';

describe('Sunshine', () => {
  it('is one mesh (one draw while it shows, none otherwise) that fades in, holds and fades out', () => {
    const sun = new Sunshine();
    expect(sun.mesh.isMesh).toBe(true);
    expect(Array.isArray(sun.mesh.material)).toBe(false);
    expect(sun.mesh.visible).toBe(false);
    const at = new THREE.Vector3(0.3, 0, -0.2);
    sun.update(0.016, at, 1, 0, false, 0, null);
    expect(sun.glow).toBe(0);
    sun.play();
    expect(sun.mesh.visible).toBe(true);
    let peak = 0;
    let t = 0;
    while (t < SUNSHINE_TIME + 0.5) {
      sun.update(0.05, at, 1, 0, false, t, null);
      peak = Math.max(peak, sun.glow);
      t += 0.05;
      if (t > 1 && t < 1.6) expect(sun.glow).toBeGreaterThan(0.9);
    }
    expect(peak).toBeGreaterThan(0.95);
    expect(sun.active).toBe(false);
    expect(sun.mesh.visible).toBe(false);
    expect(sun.glow).toBe(0);
    // it stood where the companion stood
    expect(sun.mesh.position.x).toBeCloseTo(0.3);
    sun.dispose();
  });

  it('never veils the face (its near wall is not drawn), warms a bright sky (premultiplied gold) and glows at night', () => {
    const sun = new Sunshine();
    const mat = sun.mesh.material as THREE.ShaderMaterial;
    expect(mat.fragmentShader).toContain('if (gl_FrontFacing) discard;');
    expect(mat.blending).toBe(THREE.CustomBlending);
    expect(mat.blendSrc).toBe(THREE.OneFactor);
    expect(mat.blendDst).toBe(THREE.OneMinusSrcAlphaFactor);
    expect(mat.depthWrite).toBe(false);
    // calm (reduced motion or low stimulation) holds the rays still and shines a little softer
    sun.play();
    sun.update(1, new THREE.Vector3(), 1, 0.9, true, 3, null);
    expect(mat.uniforms.uCalm!.value).toBe(1);
    expect(mat.uniforms.uDay!.value).toBeCloseTo(0.1);
    expect(mat.uniforms.uOpacity!.value).toBeLessThanOrEqual(0.8);
    sun.dispose();
  });
});

describe('falling and drifting particles', () => {
  const atmos = buildAtmosphere(null);
  const shaders: THREE.ShaderMaterial[] = [];
  atmos.group.traverse((o) => {
    const m = (o as THREE.Points).material as THREE.ShaderMaterial | undefined;
    if (m && (m as THREE.ShaderMaterial).isShaderMaterial && ((o as THREE.Points).isPoints || (o as THREE.LineSegments).isLineSegments)) shaders.push(m);
  });

  it('keep Mallow’s face clear: snow/petals/leaves, motes and rain all use the face disc', () => {
    // motes, the season's fall and the rain
    expect(shaders.length).toBe(3);
    for (const m of shaders) {
      expect(m.vertexShader).toContain('tcFaceClear');
      expect(m.vertexShader).toContain('tcKeep(gl_Position');
      expect(m.uniforms.uFace).toBe(FACE_CLEAR);
    }
    expect(FACE_CLEAR_GLSL).toContain('projectionMatrix * viewMatrix * vec4(uFace.xyz, 1.0)');
    atmos.setFace(0.4, 0.7, -0.3, 0.55);
    expect(FACE_CLEAR.value.toArray()).toEqual([0.4, 0.7, -0.3, 0.55]);
  });

  it('let the rain fall on the GPU: a frame moves one uniform, never the 1000 vertices', () => {
    atmos.setRain(true);
    const rain = shaders.find((m) => 'uRain' in m.uniforms)!;
    let lines: THREE.LineSegments | null = null;
    atmos.group.traverse((o) => {
      if ((o as THREE.LineSegments).isLineSegments) lines = o as THREE.LineSegments;
    });
    const pos = lines!.geometry.getAttribute('position') as THREE.BufferAttribute;
    const version = pos.version;
    const before = rain.uniforms.uRain!.value as number;
    atmos.update(1, 0.1);
    expect(pos.version).toBe(version);
    expect(rain.uniforms.uRain!.value).toBeCloseTo(before + 0.7);
    for (let i = 0; i < 40; i += 1) atmos.update(1, 0.1);
    expect(rain.uniforms.uRain!.value).toBeLessThan(9);
    // Calm's low stimulation still thins it with the draw range (no new draws)
    atmos.setDensity(0.33);
    expect(lines!.geometry.drawRange.count).toBe(Math.round(500 * 0.33) * 2);
    atmos.setDensity(1);
  });
});
