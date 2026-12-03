/**
 * World, b4 round 2: no prop ever hides Mallow's face. Kit props between the camera and the companion's face dither
 * away through a twin material compiled with TC_KIT_FADE (the everyday programs keep no discard); a mesh wears its twin
 * only while one of its pieces reaches into the cone in front of the face. Mallow's own materials are never kit
 * materials. Also: the shadow pass's slices (a batch's non-casting meshes and small things far from the camera leave
 * the shadow map without a second draw).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { batchStatic } from '@/game/world/batch';
import { createKitMaterial, KIT, KIT_FADE_DEFINE, kitMaterial, kitShade, shadowPass, cameraWithin } from '@/game/world/kit';
import { FaceFade, fadeTwin } from '@/game/world/faceFade';
import { PET_GLOBALS } from '@/game/pet/materials';
import { PetRig } from '@/game/pet/PetRig';

// jsdom has no 2D canvas: the companion's glow sprites only need a gradient-shaped stub
const getContext = HTMLCanvasElement.prototype.getContext;
beforeAll(() => {
  HTMLCanvasElement.prototype.getContext = (() => ({
    createRadialGradient: () => ({ addColorStop: () => undefined }),
    fillRect: () => undefined,
  })) as unknown as typeof getContext;
});
afterAll(() => {
  HTMLCanvasElement.prototype.getContext = getContext;
});

/** A box with vertex colours (kit materials draw vertex colour; batching skips meshes without it). */
const colored = (geo: THREE.BufferGeometry) => {
  const g = geo.toNonIndexed();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.8), 3));
  return g;
};

const physical = () =>
  ({ uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader }) as unknown as THREE.WebGLProgramParametersWithUniforms;

/** A camera at (0, 1.2, 5) looking at the origin, its world matrix current. */
function camera(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera(40, 0.5, 0.1, 100);
  c.position.set(0, 1.2, 5);
  c.lookAt(0, 0.5, 0);
  c.updateMatrixWorld();
  return c;
}

const box = (x: number, y: number, z: number, s = 0.2, mat: THREE.Material = kitMaterial()) => {
  const m = new THREE.Mesh(colored(new THREE.BoxGeometry(s, s, s)), mat);
  m.position.set(x, y, z);
  return m;
};

describe('the face fade', () => {
  it('compiles only into a twin: the everyday kit program has no discard', () => {
    const s = physical();
    kitShade(s);
    const fs = s.fragmentShader;
    // the fade code sits behind the define, right at the start of main (a dithered fragment is never shaded)
    const at = fs.indexOf(`#ifdef ${KIT_FADE_DEFINE}`);
    expect(at).toBeGreaterThan(fs.indexOf('#include <clipping_planes_fragment>'));
    expect(at).toBeLessThan(fs.indexOf('#include <lights_physical_pars_fragment>') < 0 ? fs.length : fs.indexOf('#include <lights_fragment_begin>'));
    expect(fs.slice(at, fs.indexOf('#endif', at))).toContain('discard');
    expect(s.uniforms.uKitFace).toBe(KIT.uKitFace);
    // the lawn never fades: no fade code at all
    const g = physical();
    kitShade(g, { ink: false, paint: false, fade: false });
    expect(g.fragmentShader).not.toContain(KIT_FADE_DEFINE);
  });

  it('makes a twin with the define, the same shader edits and its own program key (cached)', () => {
    const base = createKitMaterial({ key: 'fade-test', batchKey: 'fade-test' });
    const twin = fadeTwin(base);
    expect(fadeTwin(base)).toBe(twin);
    expect(twin.defines?.[KIT_FADE_DEFINE]).toBe('');
    expect(base.defines?.[KIT_FADE_DEFINE]).toBeUndefined();
    expect(twin.onBeforeCompile).toBe(base.onBeforeCompile);
    expect(twin.customProgramCacheKey()).toBe(`${base.customProgramCacheKey()}|fade`);
    // a base's own defines survive (MeshStandardMaterial.copy resets them): a seasonal crown's ink tint
    const crown = createKitMaterial({ key: 'fade-test-crown', batchKey: 'fade-test-crown' });
    crown.defines = { ...crown.defines, TC_KIT_INK_TINT: '' };
    expect(fadeTwin(crown).defines?.TC_KIT_INK_TINT).toBe('');
    // the base keeps its kit userData (depth material, batch key); the twin knows its base
    expect(base.userData.depthMaterial).toBeInstanceOf(THREE.MeshDepthMaterial);
    expect(twin.userData.fadeOf).toBe(base);
  });

  it('puts a prop in front of the face on its twin, and only while it is there', () => {
    const scene = new THREE.Scene();
    const prop = box(0, 0.62, 2.4);
    scene.add(prop);
    scene.updateMatrixWorld(true);
    const cam = camera();
    const fade = new FaceFade();
    fade.register(scene);
    const face = new THREE.Vector3(0, 0.6, 0);
    fade.update(cam, face, 0.3);
    expect(prop.material).toBe(fadeTwin(kitMaterial()));
    expect(fade.info().fading).toBe(1);
    expect(KIT.uKitFace.value.toArray()).toEqual([0, 0.6, 0, 0.3]);
    // moved aside: its own material again
    prop.position.set(1.6, 0.62, 2.4);
    prop.updateMatrixWorld();
    // (the world's props never move: a still camera and face reuse the last answer, so a test that moves one refreshes)
    fade.refresh();
    fade.update(cam, face, 0.3);
    expect(prop.material).toBe(kitMaterial());
    // behind the face: never
    prop.position.set(0, 0.6, -0.8);
    prop.updateMatrixWorld();
    fade.refresh();
    fade.update(cam, face, 0.3);
    expect(prop.material).toBe(kitMaterial());
    // in front again, but the fade is off (QA fade=0)
    prop.position.set(0, 0.62, 2.4);
    prop.updateMatrixWorld();
    fade.refresh();
    fade.setEnabled(false);
    fade.update(cam, face, 0.3);
    expect(prop.material).toBe(kitMaterial());
    fade.setEnabled(true);
    fade.update(cam, face, 0.3);
    expect(prop.material).toBe(fadeTwin(kitMaterial()));
  });

  it('reuses its answer while the camera and the face hold still (no work on a still Home)', () => {
    const scene = new THREE.Scene();
    scene.add(box(0, 0.62, 2.4), box(0.6, 0.62, 2.4), box(-0.6, 0.62, 2.4));
    scene.updateMatrixWorld(true);
    const fade = new FaceFade();
    fade.register(scene);
    const cam = camera();
    const face = new THREE.Vector3(0, 0.6, 0);
    fade.update(cam, face, 0.3);
    expect(fade.info().pieces).toBeGreaterThan(0);
    fade.update(cam, face, 0.3);
    expect(fade.info().pieces).toBe(0);
    expect(fade.info().fading).toBe(1);
    // the face moves (a stroll): tested again
    face.x += 0.05;
    fade.update(cam, face, 0.3);
    expect(fade.info().pieces).toBeGreaterThan(0);
  });

  it('never fades what lies on the lawn (a path stone in front of the feet)', () => {
    PET_GLOBALS.uGroundY.value = 0;
    const scene = new THREE.Scene();
    const stone = box(0, 0.02, 1.2, 0.08);
    stone.scale.set(3, 0.3, 3);
    scene.add(stone);
    scene.updateMatrixWorld(true);
    const fade = new FaceFade();
    fade.register(scene);
    // a small companion: its face low over the lawn
    fade.update(camera(), new THREE.Vector3(0, 0.3, 0), 0.3);
    expect(stone.material).toBe(kitMaterial());
  });

  it("tests a static batch's own pieces, not the batch's whole sphere", () => {
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    // two props far apart on either side, merged into one draw: the batch's sphere spans the camera's line
    const a = box(-2.2, 0.6, 1.5);
    const b = box(2.2, 0.6, 1.5);
    a.castShadow = true;
    b.castShadow = true;
    group.add(a, b);
    scene.add(group);
    batchStatic(group);
    const batch = group.children.find((c) => c.name === 'static-batch') as THREE.Mesh;
    expect(batch).toBeTruthy();
    expect((batch.userData.pieces as Float32Array).length).toBe(12);
    scene.updateMatrixWorld(true);
    const fade = new FaceFade();
    fade.register(scene);
    fade.update(camera(), new THREE.Vector3(0, 0.6, 0), 0.3);
    expect(batch.material).toBe(kitMaterial());
    // a big piece crossing the line (a long plank): checked on its own vertices, so it does fade
    const plank = new THREE.Mesh(colored(new THREE.BoxGeometry(4, 0.1, 0.1, 40, 1, 1)), kitMaterial());
    plank.position.set(0, 0.62, 2.2);
    scene.add(plank);
    scene.updateMatrixWorld(true);
    fade.register(scene);
    fade.refresh();
    fade.update(camera(), new THREE.Vector3(0, 0.6, 0), 0.3);
    expect(plank.material).toBe(fadeTwin(kitMaterial()));
    // the same plank raised well above the face's cone: its sphere reaches the cone, its vertices don't
    plank.position.set(0, 1.6, 2.2);
    plank.updateMatrixWorld();
    fade.refresh();
    fade.update(camera(), new THREE.Vector3(0, 0.6, 0), 0.3);
    expect(plank.material).toBe(kitMaterial());
  });

  it("leaves the companion's own materials (and its ink) alone", () => {
    const rig = new PetRig(3);
    const scene = new THREE.Scene();
    scene.add(rig.root);
    scene.updateMatrixWorld(true);
    const fade = new FaceFade();
    fade.register(scene);
    expect(fade.info().items).toBe(0);
  });
});

describe('the shadow pass slices (phone triangles)', () => {
  it("draws only a mesh's first part into the shadow map, and restores the main pass", () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed(), kitMaterial());
    shadowPass(m, { count: 6 });
    const g = m.geometry;
    m.onBeforeShadow(null as never, null as never, camera(), null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(6);
    m.onAfterShadow(null as never, null as never, camera(), null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(Infinity);
  });

  it('casts a small thing only while the camera is near', () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry().toNonIndexed(), kitMaterial());
    shadowPass(m, { near: cameraWithin(0, 0, 0, 3) });
    const g = m.geometry;
    const far = camera();
    m.onBeforeShadow(null as never, null as never, far, null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(0);
    m.onAfterShadow(null as never, null as never, far, null as never, g, null as never, null as never);
    const near = new THREE.PerspectiveCamera();
    near.position.set(0, 1, 2);
    near.updateMatrixWorld();
    m.onBeforeShadow(null as never, null as never, near, null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(Infinity);
  });

  it("orders a batch [meshes that cast | the rest] and casts only the first part", () => {
    const group = new THREE.Group();
    const caster = box(-1, 0.3, 0);
    caster.castShadow = true;
    const quiet = box(1, 0.3, 0);
    quiet.castShadow = false;
    group.add(quiet, caster);
    batchStatic(group);
    const batch = group.children.find((c) => c.name === 'static-batch') as THREE.Mesh;
    expect(batch.castShadow).toBe(true);
    const g = batch.geometry;
    batch.onBeforeShadow(null as never, null as never, camera(), null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(36);
    // the caster's vertices come first
    const pos = g.getAttribute('position');
    expect(pos.getX(0)).toBeLessThan(0);
    batch.onAfterShadow(null as never, null as never, camera(), null as never, g, null as never, null as never);
    expect(g.drawRange.count).toBe(Infinity);
  });
});
