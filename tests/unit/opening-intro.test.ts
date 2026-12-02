/**
 * Opening (splash v4's 3D half, game/scene/introCamera.ts): the first-run establishing shot starts high in the
 * clouds and ends exactly on today's onboarding framing, holds while the splash is up, hurries on a tap, plays once
 * per page load and only after a splash; returning people get a short settle; reduced motion and Calm mode's low
 * stimulation get neither.
 */
import * as THREE from 'three';
import {
  __resetOpening,
  bendOffset,
  cloudFade,
  decideOpening,
  easeInOut,
  easeOut,
  HURRY,
  HURRY_RAMP_S,
  IntroCamera,
  MAX_STEP_S,
  poolLight,
  SETTLE,
  SETTLE_S,
  SHOT,
  SHOT_PHONE_DIST,
  SHOT_S,
  SHOT_WIDE_S,
  stepClock,
  type IntroInput,
} from '@/game/scene/introCamera';
import { pitchDeg } from '@/game/scene/cameraFit';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';

/** Today's settled onboarding offset on a phone (VIEW_SHOTS.onboarding × fit × the intro dolly, tilted 6° down). */
const PHONE_SETTLED = new THREE.Vector3(0, 4.61, 14.04);
const DT = 1 / 60;

/** Phones start a little lower (SHOT_PHONE_DIST). */
const PHONE_SHOT = { ...SHOT, dist: SHOT_PHONE_DIST };
const input = (o: Partial<IntroInput> = {}): IntroInput => ({ view: 'onboarding', reduced: false, stage: 0, aspect: 390 / 844, onboardingProgress: 0, cinematic: null, ...o });

/** Run the camera's bend for `seconds` of frames; returns the last offset (a fresh copy of the settled one each frame). */
function run(cam: IntroCamera, seconds: number, inp: IntroInput, settled = PHONE_SETTLED) {
  const pet = new THREE.Vector3();
  const target = new THREE.Vector3(0, 0.3, 0);
  const offset = new THREE.Vector3();
  let k = -1;
  for (let t = 0; t < seconds - 1e-9; t += DT) {
    offset.copy(settled);
    k = cam.shape(DT, inp, pet, target, offset);
  }
  return { offset, k };
}

const info = (cam: IntroCamera) => cam.info(new THREE.PerspectiveCamera());
const setLowStim = (on: boolean) => useSettings.setState({ calm: { lowStim: on, fewerSurprises: false } } as never);

beforeEach(() => {
  __resetOpening();
  document.documentElement.classList.remove('tc-no-boot');
  useStage.setState({ splashUp: false });
  setLowStim(false);
});
afterEach(() => {
  setLowStim(false);
  document.documentElement.classList.remove('tc-no-boot');
});

describe('the curve', () => {
  it('eases in and out, and the settle eases out', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOut(0.05)).toBeLessThan(0.05); // leaves the hold gently
    expect(easeInOut(0.95)).toBeGreaterThan(0.95); // lands softly
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeInOut(Number.NaN)).toBe(0);
    let prev = -1;
    for (let i = 0; i <= 100; i += 1) {
      const v = easeInOut(i / 100);
      expect(v).toBeGreaterThanOrEqual(prev);
      prev = v;
    }
  });

  it('starts high in the clouds: steeper, further out and a third of the way round', () => {
    const start = bendOffset(PHONE_SETTLED.clone(), 0, SHOT);
    expect(pitchDeg(start)).toBeCloseTo(SHOT.minPitch, 5);
    expect(start.length()).toBeCloseTo(PHONE_SETTLED.length() * SHOT.dist, 5);
    expect(start.y).toBeGreaterThan(18); // well above the island (the settled camera is ~4.6 up)
    expect((Math.atan2(start.x, start.z) * 180) / Math.PI).toBeCloseTo(SHOT.orbit, 5);
  });

  it('ends exactly on today’s framing (untouched), on phones and wide screens', () => {
    const wide = new THREE.Vector3(0.12, 2.0, 9.24);
    for (const settled of [PHONE_SETTLED, wide]) {
      const end = bendOffset(settled.clone(), 1, SHOT);
      expect(end.toArray()).toEqual(settled.toArray());
    }
  });

  it('descends steadily: height and distance only ever fall on the way down, and the arc is continuous', () => {
    let prevY = Infinity;
    let prevR = Infinity;
    let prev = bendOffset(PHONE_SETTLED.clone(), 0, SHOT);
    for (let i = 0; i <= 200; i += 1) {
      const o = bendOffset(PHONE_SETTLED.clone(), easeInOut(i / 200), SHOT);
      expect(o.y).toBeLessThanOrEqual(prevY + 1e-9);
      expect(o.length()).toBeLessThanOrEqual(prevR + 1e-9);
      expect(o.distanceTo(prev)).toBeLessThan(0.6); // no jumps between frames ~16 ms apart
      prevY = o.y;
      prevR = o.length();
      prev = o;
    }
  });

  it('the returning settle is small: 7% further out and 2.5° higher at the start', () => {
    const start = bendOffset(PHONE_SETTLED.clone(), 0, SETTLE);
    expect(start.length() / PHONE_SETTLED.length()).toBeCloseTo(SETTLE.dist, 5);
    expect(pitchDeg(start) - pitchDeg(PHONE_SETTLED)).toBeCloseTo(SETTLE.addPitch, 5);
    expect(bendOffset(PHONE_SETTLED.clone(), 1, SETTLE).toArray()).toEqual(PHONE_SETTLED.toArray());
  });

  it('the clouds thin as the camera drops (and clear within 0.3 s of a hurry), and the light gathers at the end then fades', () => {
    expect(cloudFade(0)).toBe(1);
    expect(cloudFade(0.7)).toBe(0);
    expect(cloudFade(0.1, 0)).toBe(1);
    expect(cloudFade(0.1, 0.3)).toBe(0);
    expect(poolLight(0.2, 0)).toBe(0);
    expect(poolLight(1, 0)).toBe(1);
    expect(poolLight(1, 2.2)).toBe(0);
  });

  it('a hurry speeds the clock up to 5× within a quarter second, never jumps', () => {
    expect(stepClock(1, 0.02, null)).toBeCloseTo(1.02);
    expect(stepClock(1, 0.02, 0)).toBeCloseTo(1.02);
    expect(stepClock(1, 0.02, HURRY_RAMP_S)).toBeCloseTo(1 + 0.02 * HURRY);
    expect(stepClock(1, -1, null)).toBe(1);
  });

  it('after a stall (a long frame) the shot carries on instead of jumping ahead', () => {
    expect(stepClock(1, 0.5, null)).toBeCloseTo(1 + MAX_STEP_S);
    expect(stepClock(1, 0.5, HURRY_RAMP_S)).toBeCloseTo(1 + MAX_STEP_S * HURRY);
  });
});

describe('who gets which opening', () => {
  it('a new person’s first reveal right after the splash gets the establishing shot', () => {
    expect(decideOpening(input(), true, true, false)).toBe('shot');
    // a slow world can still play it once the splash has lifted, as long as the splash played in this load
    expect(decideOpening(input(), false, true, false)).toBe('shot');
  });

  it('only once, only after a splash, only on the intro card, only for the seed', () => {
    expect(decideOpening(input(), false, false, false)).toBe('none'); // splash already seen this session (a reload)
    expect(decideOpening(input({ onboardingProgress: 3 / 7 }), true, true, false)).toBe('none');
    expect(decideOpening(input({ stage: 2 }), true, true, false)).toBe('none'); // a replay of the welcome
    expect(decideOpening(input({ view: 'garden' }), true, true, false)).toBe('none');
  });

  it('returning people get the settle only while the splash is up', () => {
    expect(decideOpening(input({ view: 'home', stage: 2 }), true, true, false)).toBe('settle');
    expect(decideOpening(input({ view: 'home', stage: 2 }), false, true, false)).toBe('none');
  });

  it('reduced motion and low stimulation get no flight at all', () => {
    expect(decideOpening(input({ reduced: true }), true, true, false)).toBe('none');
    expect(decideOpening(input(), true, true, true)).toBe('none');
    expect(decideOpening(input({ view: 'home', stage: 3, reduced: true }), true, true, false)).toBe('none');
    expect(decideOpening(input({ view: 'home', stage: 3 }), true, true, true)).toBe('none');
  });
});

describe('IntroCamera', () => {
  it('first run: waits at the start pose while the splash is up, then descends to today’s framing in ~3 s', () => {
    useStage.setState({ splashUp: true });
    const cam = new IntroCamera();
    const start = bendOffset(PHONE_SETTLED.clone(), 0, PHONE_SHOT);
    expect(start.y).toBeGreaterThan(16); // high above the island (the settled camera is ~4.6 up)
    const first = run(cam, DT, input());
    expect(first.k).toBe(1); // the first frame snaps to the start pose
    const held = run(cam, 1.2, input());
    expect(held.offset.distanceTo(start)).toBeLessThan(1e-9);
    // (not drawn while the splash covers it: its shader compiles at the lift, off the world's first frames)
    expect(info(cam)).toMatchObject({ kind: 'shot', phase: 'hold', progress: 0, drawn: false, clouds: 1 });

    useStage.setState({ splashUp: false });
    const mid = run(cam, SHOT_S / 2, input());
    expect(info(cam)).toMatchObject({ phase: 'run', drawn: true });
    expect(mid.offset.y).toBeLessThan(start.y);
    expect(mid.offset.y).toBeGreaterThan(PHONE_SETTLED.y);
    expect(mid.k).toBeGreaterThan(0);
    expect(mid.k).toBeLessThan(1); // follows the curve closely but smoothly

    const end = run(cam, SHOT_S / 2 + 0.05, input());
    expect(info(cam)).toMatchObject({ kind: 'shot', phase: 'done', progress: 1, hurried: false });
    expect(end.offset.toArray()).toEqual(PHONE_SETTLED.toArray());
    expect(end.k).toBe(-1); // the director's own glide takes over
    // the pool of light stays a moment, then the mesh hides (no draw call left behind)
    expect(cam.mesh.visible).toBe(true);
    run(cam, 2.3, input());
    expect(cam.mesh.visible).toBe(false);
    cam.dispose();
  });

  it('wide screens take a little longer', () => {
    const cam = new IntroCamera();
    run(cam, SHOT_S + 0.1, input({ aspect: 1.6 }));
    expect(info(cam).phase).toBe('run');
    run(cam, SHOT_WIDE_S - SHOT_S, input({ aspect: 1.6 }));
    expect(info(cam).phase).toBe('done');
    cam.dispose();
  });

  it('a tap on the card hurries the rest, easing out; moving on does too', () => {
    const cam = new IntroCamera();
    run(cam, 0.5, input());
    window.dispatchEvent(new Event('pointerdown'));
    run(cam, 0.75, input());
    expect(info(cam)).toMatchObject({ phase: 'done', hurried: true });
    cam.dispose();

    __resetOpening();
    const next = new IntroCamera();
    run(next, 0.5, input());
    run(next, 0.75, input({ onboardingProgress: 1 / 7 })); // Next / Skip
    expect(info(next)).toMatchObject({ phase: 'done', hurried: true });
    next.dispose();
  });

  it('a tap while the splash is still up does not hurry the descent (it has not started)', () => {
    useStage.setState({ splashUp: true });
    const cam = new IntroCamera();
    run(cam, 0.3, input());
    window.dispatchEvent(new Event('pointerdown'));
    useStage.setState({ splashUp: false });
    run(cam, 0.5, input());
    expect(info(cam)).toMatchObject({ phase: 'run', hurried: false });
    cam.dispose();
  });

  it('reduced motion: no flight, today’s framing untouched', () => {
    const cam = new IntroCamera();
    const r = run(cam, 1, input({ reduced: true }));
    expect(r.k).toBe(-1);
    expect(r.offset.toArray()).toEqual(PHONE_SETTLED.toArray());
    expect(info(cam)).toMatchObject({ kind: 'none', phase: 'done', drawn: false });
    cam.dispose();
  });

  it('Calm mode’s low stimulation: no flight either, and turning it on mid-flight ends it', () => {
    setLowStim(true);
    const cam = new IntroCamera();
    expect(run(cam, 1, input()).offset.toArray()).toEqual(PHONE_SETTLED.toArray());
    expect(info(cam).kind).toBe('none');
    cam.dispose();

    setLowStim(false);
    __resetOpening();
    const flying = new IntroCamera();
    run(flying, 0.8, input());
    setLowStim(true);
    const r = run(flying, DT, input());
    expect(r.k).toBe(-1);
    expect(info(flying)).toMatchObject({ phase: 'done', drawn: false });
    flying.dispose();
  });

  it('leaving the onboarding view ends it at once', () => {
    const cam = new IntroCamera();
    run(cam, 0.6, input());
    run(cam, DT, input({ view: 'home', stage: 1 }));
    expect(info(cam)).toMatchObject({ phase: 'done', drawn: false });
    cam.dispose();
  });

  it('plays once per page load: a remounted world never replays it, nor does a load without a splash', () => {
    const a = new IntroCamera();
    run(a, 0.2, input());
    expect(info(a).kind).toBe('shot');
    const b = new IntroCamera();
    run(b, 0.2, input());
    expect(info(b).kind).toBe('none');
    a.dispose();
    b.dispose();

    __resetOpening();
    document.documentElement.classList.add('tc-no-boot'); // index.html: the splash was already seen this session
    const c = new IntroCamera();
    run(c, 0.2, input());
    expect(info(c).kind).toBe('none');
    c.dispose();
  });

  it('waits for a visible view before deciding', () => {
    const cam = new IntroCamera();
    run(cam, 0.5, input({ view: 'hidden' }));
    expect(info(cam).kind).toBe('pending');
    run(cam, DT, input());
    expect(info(cam).kind).toBe('shot');
    cam.dispose();
  });

  it('returning: a 0.7 s settle into Home as the splash lifts, no clouds, and a cinematic takes over at once', () => {
    useStage.setState({ splashUp: true });
    const cam = new IntroCamera();
    const home = input({ view: 'home', stage: 2 });
    const held = run(cam, 0.4, home);
    expect(held.offset.length() / PHONE_SETTLED.length()).toBeCloseTo(SETTLE.dist, 5);
    expect(cam.mesh.visible).toBe(false);
    useStage.setState({ splashUp: false });
    run(cam, SETTLE_S + 0.05, home);
    expect(info(cam)).toMatchObject({ kind: 'settle', phase: 'done' });
    cam.dispose();

    __resetOpening();
    useStage.setState({ splashUp: true });
    const evolving = new IntroCamera();
    run(evolving, 0.2, home);
    run(evolving, DT, { ...home, cinematic: { kind: 'evolve' } });
    expect(info(evolving).phase).toBe('done');
    evolving.dispose();
  });

  it('QA: a frozen still and a replay on the onboarding view', () => {
    const cam = new IntroCamera();
    run(cam, SHOT_S + 0.1, input());
    cam.qa('0.5');
    const r = run(cam, 1, input());
    expect(info(cam)).toMatchObject({ phase: 'hold', progress: 0.5 });
    expect(r.offset.toArray()).toEqual(bendOffset(PHONE_SETTLED.clone(), 0.5, PHONE_SHOT).toArray());
    cam.qa('replay');
    run(cam, 0.5, input());
    expect(info(cam).phase).toBe('run');
    cam.qa('off');
    expect(info(cam).phase).toBe('done');
    cam.dispose();
  });

  it('the clouds part around the seed: the gap follows it on screen, round in pixels', () => {
    const cam = new IntroCamera();
    const camera = new THREE.PerspectiveCamera(30, 390 / 844, 0.1, 200);
    camera.position.set(0, 20, 12);
    camera.lookAt(0, 0.3, 0);
    camera.updateMatrixWorld();
    const pet = new THREE.Vector3();
    const offset = PHONE_SETTLED.clone();
    cam.shape(DT, input(), pet, new THREE.Vector3(0, 0.3, 0), offset, camera);
    const clear = (cam.mesh.material as THREE.ShaderMaterial).uniforms.uClear!.value as THREE.Vector4;
    const seed = new THREE.Vector3(0, 0.4, 0).project(camera);
    expect(clear.x).toBeCloseTo(seed.x, 5);
    expect(clear.y).toBeCloseTo(seed.y, 5);
    expect(clear.w).toBeCloseTo(844 / 390, 5);
    cam.dispose();
  });

  it('a hurry clears the clouds within 0.3 s, whatever the camera’s progress', () => {
    const cam = new IntroCamera();
    run(cam, 0.3, input());
    expect(info(cam).clouds).toBeGreaterThan(0.9);
    window.dispatchEvent(new Event('keydown'));
    run(cam, 0.32, input());
    expect(info(cam).clouds).toBe(0);
    cam.dispose();
  });

  it('one mesh: the clouds and the light draw in a single call, and it is never culled away', () => {
    const cam = new IntroCamera();
    expect(cam.mesh.geometry.getIndex()!.count).toBe(6 * 18); // 16 puffs + the pool + the shaft
    expect(cam.mesh.frustumCulled).toBe(false);
    expect((cam.mesh.material as THREE.ShaderMaterial).depthWrite).toBe(false);
    cam.dispose();
  });
});
