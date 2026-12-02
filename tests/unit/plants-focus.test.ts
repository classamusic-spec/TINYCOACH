/**
 * "Show me on the island" — the camera side (plants batch, scene/focusCamera.ts): the shot frames a plant inside the
 * free band the UI leaves (Home on a phone and a wide screen, the Island screen), from its own side of the island and
 * looking down; a request holds about 6 s then lets go and clears itself; never in a cinematic, the tour or Watch
 * mode; a request nobody could show soon is dropped; leaving the screen lets go; asking again is new.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { FOCUS_HOLD, focusShot, IslandFocusCamera, STALE_MS, type FocusBand } from '@/game/scene/focusCamera';
import { registerFocusResolver, setIslandFocus, useIslandFocus, type FocusTarget } from '@/game/scene/islandFocus';
import { setWatching } from '@/features/watch/watchStore';
import { PLANT_SPOTS, placeSpot } from '@/game/world/rooted';
import { groundHeight } from '@/game/world/island';

/** Where the director would put the camera for this shot, with its lens shift (WorldDirector.applyLensShift). */
function cameraFor(aim: THREE.Vector3, offset: THREE.Vector3, screen: { x: number; y: number }, fov: number, aspect: number) {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 200);
  cam.position.copy(aim).add(offset);
  cam.lookAt(aim);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const e = cam.projectionMatrix.elements;
  e[8] = 1 - 2 * screen.x;
  e[9] = -(1 - 2 * screen.y);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  return cam;
}
const onScreen = (cam: THREE.Camera, x: number, y: number, z: number) => {
  const v = new THREE.Vector3(x, y, z).project(cam);
  return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 };
};

const PHONE_BAND: FocusBand = { top: 0.16, bottom: 0.56, left: 0, right: 1 };
const WIDE_BAND: FocusBand = { top: 0.1, bottom: 0.94, left: 0.02, right: 0.63 };

describe('the "Show me" shot', () => {
  const cases = [
    { name: 'Home, phone', view: 'home', portrait: true, band: PHONE_BAND, aspect: 390 / 664, fov: 30, box: PHONE_BAND },
    { name: 'Home, wide', view: 'home', portrait: false, band: WIDE_BAND, aspect: 1280 / 800, fov: 30, box: WIDE_BAND },
    { name: 'Island screen, phone', view: 'garden', portrait: true, band: null, aspect: 390 / 844, fov: 32, box: { top: 0.02, bottom: 0.4, left: 0, right: 1 } },
    { name: 'Island screen, wide', view: 'garden', portrait: false, band: null, aspect: 1280 / 800, fov: 32, box: { top: 0.05, bottom: 0.95, left: 0, right: 0.63 } },
  ] as const;

  it('frames every plant spot inside the free band, from its own side, looking down (pitch ≥ 9°)', () => {
    for (const c of cases) {
      for (let k = 0; k < PLANT_SPOTS.length; k += 1) {
        const { x, z } = placeSpot(k);
        const t: FocusTarget = { x, z, r: 0.32 + 0.85 * 0.5 };
        const aim = new THREE.Vector3();
        const offset = new THREE.Vector3();
        const screen = { x: 0, y: 0 };
        focusShot(t, { view: c.view, portrait: c.portrait, band: c.band, fov: c.fov }, aim, offset, screen);
        const label = `${c.name} spot ${k}`;
        // looking down at it, from outside the island on the plant's side
        expect(THREE.MathUtils.radToDeg(Math.asin(offset.y / offset.length())), label).toBeGreaterThan(9);
        expect(offset.x * x + offset.z * z, label).toBeGreaterThan(0);
        expect(offset.length(), label).toBeGreaterThanOrEqual(3.2);
        // the plant (its foot and the top of the tallest one, a birch in bloom) lands inside the band
        const cam = cameraFor(aim, offset, screen, c.fov, c.aspect);
        const gy = groundHeight(x, z);
        for (const y of [gy, gy + 0.85]) {
          const p = onScreen(cam, x, y, z);
          expect(p.y, `${label} y`).toBeGreaterThan(c.box.top);
          expect(p.y, `${label} y`).toBeLessThan(c.box.bottom);
          expect(p.x, `${label} x`).toBeGreaterThan(c.box.left);
          expect(p.x, `${label} x`).toBeLessThan(c.box.right);
        }
      }
    }
  });
});

describe('the "Show me" camera', () => {
  const target = new THREE.Vector3();
  const offset = new THREE.Vector3();
  const base = { view: 'home', portrait: true, band: PHONE_BAND, fov: 30, cinematic: false, tour: false };
  let cam: IslandFocusCamera;
  const step = (o: Partial<typeof base> = {}, dt = 1 / 30) => {
    target.set(0, 0.6, 0);
    offset.set(0, 1.7, 6);
    return cam.frame(dt, { ...base, ...o }, target, offset, 0.5, 0.4);
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    registerFocusResolver('plant', (id) => (id === 'h-walk' ? { x: 1.74, z: 2.27, r: 0.5 } : null));
    setIslandFocus(null);
    setWatching(false);
    cam = new IslandFocusCamera();
    step();
  });
  afterEach(() => {
    setWatching(false);
    vi.useRealTimers();
  });

  it('frames the plant (the band’s middle), holds about 6 s, then lets go and clears the request', () => {
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    const s = step();
    expect(cam.active).toBe(true);
    expect(target.x).toBeCloseTo(1.74, 5);
    expect(s.y).toBeCloseTo(PHONE_BAND.top + (PHONE_BAND.bottom - PHONE_BAND.top) * 0.55, 5);
    for (let t = 0; t < FOCUS_HOLD - 0.5; t += 0.5) step({}, 0.5);
    expect(cam.active).toBe(true);
    step({}, 1);
    expect(cam.active).toBe(false);
    expect(useIslandFocus.getState().focus).toBeNull();
    // the view's own framing comes back
    expect(step()).toEqual({ x: 0.5, y: 0.4 });
    expect(target.x).toBe(0);
    // asking for the same plant again is a new request
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    step();
    expect(cam.active).toBe(true);
  });

  it('lets go when the page clears it, when a cinematic starts, or when the screen changes', () => {
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    step();
    setIslandFocus(null);
    step();
    expect(cam.active).toBe(false);
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    step();
    step({ cinematic: true });
    expect(cam.active).toBe(false);
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    step({ view: 'garden' });
    expect(cam.active).toBe(true);
    step({ view: 'home' });
    expect(cam.active).toBe(false);
  });

  it('never starts during the first-run tour or Watch mode, and drops a request it couldn’t show soon', () => {
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    step({ tour: true });
    expect(cam.active).toBe(false);
    setWatching(true);
    step();
    expect(cam.active).toBe(false);
    setWatching(false);
    // still within a few seconds: shown once it can be
    step();
    expect(cam.active).toBe(true);
    // a request made on another screen long ago is never acted on later
    setIslandFocus(null);
    step();
    setIslandFocus({ kind: 'plant', id: 'h-walk' });
    vi.setSystemTime(Date.now() + STALE_MS + 1000);
    step();
    expect(cam.active).toBe(false);
    expect(useIslandFocus.getState().focus).toBeNull();
  });

  it('ignores what it can’t find (a plant waiting for a spot), then drops the request', () => {
    setIslandFocus({ kind: 'plant', id: 'waiting-one' });
    step();
    expect(cam.active).toBe(false);
    vi.setSystemTime(Date.now() + STALE_MS + 1000);
    step();
    expect(useIslandFocus.getState().focus).toBeNull();
  });
});
