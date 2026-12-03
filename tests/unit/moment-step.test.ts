/**
 * Moment batch (retention 3): the tiny-step moment. Mallow faces you within a third of a second (a quick turn, off the
 * ground) for a short glad beat — never the same twice in a row, never a spin — then waves to the habit's plant, which
 * grows in a pop with a soft puff; a camera glance when the plant is off to the side and there's room; Calm and
 * reduced-motion versions; never blocking the next check.
 */
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GLAD_CLIPS, STEP_ACTIONS, STEP_STYLE, type StepClip } from '@/game/pet/stepClips';
import type { Pose } from '@/game/pet/PetRig';
import { FAST_TURN_S, WanderBrain, wrapAngle } from '@/game/pet/wander';
import { buildWalkMap } from '@/game/world/walkMap';
import { gaitFor } from '@/game/pet/gait';
import { CUT, cutState, GLANCE, glanceWeight, inBand, nextGladClip, StepMoment, stepMode, STEP_TIMES } from '@/game/scene/stepMoment';
import { PlantLayer, popScale, POP_S } from '@/game/world/rooted';
import { gameEvents } from '@/game/core/events';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import type { WorldDirector } from '@/game/scene/WorldDirector';
import { useStage } from '@/game/scene/stageStore';
import { AFTER_STEP, AFTER_STEP_BY_CATEGORY } from '@/features/home/petLines';

const restPose = (): Pose => ({
  hop: 0,
  sx: 1,
  sy: 1,
  tiltX: 0,
  tiltZ: 0,
  yaw: 0,
  offsetX: 0,
  armL: 0,
  armR: 0,
  armFwd: 0,
  perk: 0,
  eyes: 'open',
  mouth: 'smile',
  mouthScale: 1,
  blush: 0,
  lookX: 0,
  lookY: 0,
  glow: 0,
  float: 0,
  swell: 1,
  cheeks: 0,
});

function poseAt(clip: StepClip, k: number): Pose {
  const def = STEP_ACTIONS[clip];
  const p = restPose();
  def.apply(k, k * def.duration, p, def.duration);
  return p;
}

const motion = (p: Pose) => Math.abs(p.hop) + Math.abs(p.sy - 1) + Math.abs(p.tiltX) + Math.abs(p.tiltZ) + Math.abs(p.offsetX) + Math.abs(p.armL) + Math.abs(p.armR) + Math.abs(p.armFwd) + Math.abs(p.perk);

afterEach(() => {
  STEP_STYLE.amp = 1;
});

describe('the glad beat', () => {
  it('takes a different clip each time, in a fixed order; reduced motion keeps the pleased squint', () => {
    let last: StepClip | null = null;
    const seen: StepClip[] = [];
    for (let i = 0; i < 6; i += 1) {
      const c: StepClip = nextGladClip(last, 'full');
      expect(c).not.toBe(last);
      seen.push(c);
      last = c;
    }
    expect(seen.slice(0, 3)).toEqual([...GLAD_CLIPS]);
    expect(nextGladClip('glad-hop', 'still')).toBe('squint');
    expect(nextGladClip('squint', 'calm')).toBe('leaf-wiggle');
  });

  it('modes: asleep first, then reduced motion (still), then low stimulation (calm)', () => {
    expect(stepMode({ reduced: true, lowStim: true, asleep: true })).toBe('asleep');
    expect(stepMode({ reduced: true, lowStim: true, asleep: false })).toBe('still');
    expect(stepMode({ reduced: false, lowStim: true, asleep: false })).toBe('calm');
    expect(stepMode({ reduced: false, lowStim: false, asleep: false })).toBe('full');
  });

  it('every clip is short, starts and ends at rest, and never spins (no hype)', () => {
    for (const clip of Object.keys(STEP_ACTIONS) as StepClip[]) {
      const def = STEP_ACTIONS[clip];
      expect(def.duration).toBeLessThanOrEqual(1);
      const start = poseAt(clip, 0);
      const end = poseAt(clip, 1);
      expect(Math.abs(start.hop) + Math.abs(end.hop)).toBeLessThan(1e-6);
      expect(Math.abs(end.sy - 1)).toBeLessThan(1e-6);
      for (let k = 0; k <= 1; k += 0.05) expect(poseAt(clip, k).yaw).toBe(0);
    }
  });

  it('the glad clips are glad: happy eyes and a blush; the hop leaves the ground, the others only lift a little', () => {
    for (const clip of GLAD_CLIPS) {
      const mid = poseAt(clip, 0.4);
      expect(mid.eyes).toBe('happy');
      expect(mid.blush).toBe(1);
    }
    const peak = (clip: StepClip) => Math.max(...Array.from({ length: 41 }, (_, i) => poseAt(clip, i / 40).hop));
    expect(peak('glad-hop')).toBeGreaterThan(0.08);
    expect(peak('glad-hop')).toBeLessThan(0.15);
    expect(peak('squint')).toBeLessThan(0.06);
  });

  it('half the motion with low stimulation; none under reduced motion (the face alone)', () => {
    const full = Math.max(...Array.from({ length: 21 }, (_, i) => motion(poseAt('leaf-wiggle', i / 20))));
    STEP_STYLE.amp = 0.5;
    const calm = Math.max(...Array.from({ length: 21 }, (_, i) => motion(poseAt('leaf-wiggle', i / 20))));
    expect(calm).toBeLessThan(full * 0.65);
    STEP_STYLE.amp = 0;
    for (let k = 0; k <= 1; k += 0.05) expect(motion(poseAt('squint', k))).toBeLessThan(1e-6);
    expect(poseAt('squint', 0.5).eyes).toBe('happy');
  });

  it('what Mallow says after a step never names the beat it did (the beat varies; the face alone with reduced motion)', () => {
    const lines = [...AFTER_STEP, ...Object.values(AFTER_STEP_BY_CATEGORY).flat()];
    expect(lines.length).toBeGreaterThan(40);
    for (const line of lines) expect(line, line).not.toMatch(/\bI (did|do) an? (small |little |tiny )?(hop|jump|spin|twirl|wiggle|squint)\b|\b(hop|hopped|jumped|spun)\b.*\b(at the same time|for it)\b/i);
  });
});

describe('the quick turn (wander brain)', () => {
  it('faces you within FAST_TURN_S from facing away, in every form, without stepping or sliding', () => {
    expect(FAST_TURN_S).toBeLessThanOrEqual(0.25);
    for (const stage of [1, 2, 3, 4, 5]) {
      const g = gaitFor(stage);
      const brain = new WanderBrain(buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown }), stage, 5);
      // resting at home facing away from the viewer (heading π; the viewer is at 0)
      brain.update(1 / 60, { want: 'roam', busy: true, faceHeading: 0, night: 0 });
      brain.heading = Math.PI;
      const x0 = brain.x;
      const z0 = brain.z;
      brain.interrupt(true);
      let t = 0;
      let facing = -1;
      for (let i = 0; i < 40; i += 1) {
        const f = brain.update(1 / 60, { want: 'roam', busy: true, faceHeading: 0, night: 0 });
        t += 1 / 60;
        if (f.state === 'turn') expect(f.stepping).toBe(false);
        if (facing < 0 && Math.abs(wrapAngle(f.heading)) < 0.35) facing = t;
        expect(f.x).toBe(x0);
        expect(f.z).toBe(z0);
      }
      expect(facing).toBeGreaterThan(0);
      expect(facing).toBeLessThanOrEqual(0.3);
      expect(Math.abs(wrapAngle(brain.heading))).toBeLessThan(0.01);
    }
  });

  it('turns toward a heading where it stands, and back to the viewer', () => {
    const g = gaitFor(2);
    const brain = new WanderBrain(buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown }), 2, 5);
    for (let i = 0; i < 5; i += 1) brain.update(1 / 60, { want: 'roam', busy: false, faceHeading: 0, night: 0 });
    brain.interrupt(true);
    brain.faceToward(0.8);
    for (let i = 0; i < 20; i += 1) brain.update(1 / 60, { want: 'roam', busy: true, faceHeading: 0, night: 0 });
    expect(brain.heading).toBeCloseTo(0.8, 2);
    brain.faceViewerQuick();
    for (let i = 0; i < 20; i += 1) brain.update(1 / 60, { want: 'roam', busy: true, faceHeading: 0, night: 0 });
    expect(Math.abs(brain.heading)).toBeLessThan(0.01);
  });
});

describe('the plant grows (world/rooted.ts)', () => {
  it('the pop: a dip, a stretch to 1.4× (b4 r2), a settle; half as strong with low stimulation', () => {
    expect(popScale(0)).toBe(1);
    expect(popScale(1)).toBe(1);
    expect(popScale(0.13)).toBeCloseTo(0.92, 5);
    expect(popScale(0.42)).toBeCloseTo(1.4, 5);
    expect(popScale(0.42, 0.5)).toBeCloseTo(1.2, 5);
    expect(POP_S).toBeLessThanOrEqual(1);
  });

  function layerWith(vfxCalls: { burst: number; emit: number; kinds?: string[] }) {
    const vfx = {
      burst: (kind: string) => {
        vfxCalls.burst += 1;
        vfxCalls.kinds?.push(kind);
      },
      emit: () => void (vfxCalls.emit += 1),
    } as unknown as VfxSystem;
    const layer = new PlantLayer(vfx);
    layer.set([{ habitId: 'h1', name: 'Morning walk', species: 'birch', spot: 0, stage: 'seedling' }], 'env-meadow', [], false);
    return layer;
  }
  const sizes = (layer: PlantLayer, frames: number) =>
    Array.from({ length: frames }, () => {
      layer.update(1 / 60, 0, false);
      return layer.info()[0]!.size ?? 1;
    });

  it('grows: a burst of leaves and sparkles as it springs up out of its dip, then back to its own size', () => {
    const calls = { burst: 0, emit: 0, kinds: [] as string[] };
    const layer = layerWith(calls);
    expect(layer.grow('h1', { reduced: false })).toBe(true);
    // (the burst leaves as it springs up, a tenth of a second in: not at the check)
    expect(calls.burst).toBe(0);
    const s = sizes(layer, 60);
    expect(calls.kinds).toEqual(['leaf', 'sparkle']);
    expect(Math.max(...s)).toBeGreaterThan(1.36);
    expect(Math.min(...s)).toBeLessThan(0.93);
    expect(s.at(-1)).toBe(1);
    expect(layer.grow('nobody', { reduced: false })).toBe(false);
  });

  it('the pop springs up the plant, not its mound or name tag (their own uniform, on the parts the breeze moves)', () => {
    const layer = layerWith({ burst: 0, emit: 0 });
    const u = (layer as unknown as { uniforms: { uPop: { value: number[] }; uGrow: { value: number[] } } }).uniforms;
    layer.grow('h1', { reduced: false });
    let peak = 1;
    for (let i = 0; i < 40; i += 1) {
      layer.update(1 / 60, 0, false);
      peak = Math.max(peak, u.uPop.value[0]!);
      expect(u.uGrow.value[0]).toBe(1);
    }
    expect(peak).toBeGreaterThan(1.36);
    const material = layer.mesh.material as THREE.MeshStandardMaterial;
    const shader = { vertexShader: '#include <begin_vertex>', fragmentShader: '#include <clipping_planes_fragment>\n#include <color_fragment>\n#include <emissivemap_fragment>', uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    material.onBeforeCompile(shader, undefined as unknown as THREE.WebGLRenderer);
    expect(shader.vertexShader).toMatch(/uPop\[tcP\], step\(0\.001, aSway\)/);
  });

  // (b4 r3: reduced motion's growth is a soft glow and a few still sparkles — the dithered fade read as the plant
  // breaking up in the new still close view)
  it('low stimulation: a gentler pop and a smaller burst of leaves (no sparkles); reduced motion: a soft glow, no motion', () => {
    const calls = { burst: 0, emit: 0, kinds: [] as string[] };
    const layer = layerWith(calls);
    layer.grow('h1', { reduced: false, lowStim: true });
    const s = sizes(layer, 80);
    expect(Math.max(...s)).toBeLessThan(1.22);
    expect(Math.max(...s)).toBeGreaterThan(1.14);
    expect(calls.kinds).toEqual(['leaf']);
    calls.burst = 0;
    calls.emit = 0;
    layer.grow('h1', { reduced: true });
    const lift: number[] = [];
    const uniforms = (layer as unknown as { uniforms: { uShow: { value: number[] }; uGrow: { value: number[] }; uPop: { value: number[] }; uLift: { value: number[] } } }).uniforms;
    for (let i = 0; i < 90; i += 1) {
      layer.update(1 / 60, 0, true);
      lift.push(uniforms.uLift.value[0]!);
      expect(uniforms.uGrow.value[0]).toBe(1);
      expect(uniforms.uPop.value[0]).toBe(1); // no motion
      expect(uniforms.uShow.value[0]).toBe(1); // no dither
    }
    expect(Math.max(...lift)).toBeGreaterThan(0.9);
    expect(lift.at(-1)).toBe(0);
    // a few sparkles appear where they are and fade (emitted still, never a moving burst)
    expect(calls.burst).toBe(0);
    expect(calls.emit).toBe(5);
  });
});

describe('the moment’s timeline (scene/stepMoment.ts)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['performance', 'Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    useStage.setState({ view: 'home' });
  });
  afterEach(() => vi.useRealTimers());

  // (b4 r3: the close-up holds 1.4 s — the plant at its biggest for ≥ 1.2 s, the reviewer's bar — and the moment is
  // about 3 s; it was a 0.63 s hold in a 1.5 s glance)
  it('the glance: held 1.4 s through the pop and its settle, back before the moment ends at about 3 s', () => {
    const len = GLANCE.in + GLANCE.hold + GLANCE.out;
    expect(GLANCE.hold).toBeGreaterThanOrEqual(1.2);
    expect(glanceWeight(0)).toBe(0);
    expect(glanceWeight(len)).toBe(0);
    expect(glanceWeight(GLANCE.in + 0.1)).toBe(1);
    // the pop and its settle land while the glance holds
    const popInGlance = STEP_TIMES.pop - GLANCE.start;
    expect(glanceWeight(popInGlance)).toBe(1);
    expect(glanceWeight(popInGlance + POP_S)).toBe(1);
    expect(GLANCE.start + len).toBeLessThanOrEqual(STEP_TIMES.end);
    expect(STEP_TIMES.end).toBeGreaterThanOrEqual(2.8);
    expect(STEP_TIMES.end).toBeLessThanOrEqual(3.2);
    // Calm and reduced motion's cut: two dips around a still close view, over by the moment's end
    expect(CUT.start + 2 * CUT.dip + CUT.view).toBeLessThanOrEqual(STEP_TIMES.end);
    expect(cutState(CUT.dip / 2).shown).toBe(false);
    expect(cutState(CUT.dip + 0.01).shown).toBe(true);
    expect(cutState(CUT.dip + 0.01).dip).toBeGreaterThan(0.9); // the cut is made while the dip is full
    expect(cutState(CUT.dip + CUT.view / 2)).toEqual({ dip: 0, shown: true, done: false });
    expect(cutState(CUT.dip + CUT.view + 0.01).shown).toBe(false);
    expect(cutState(2 * CUT.dip + CUT.view + 0.01).done).toBe(true);
  });

  it('what counts as on screen: inside the free band, left of a phone’s care column, in front of the camera', () => {
    const band = { top: 0.15, bottom: 0.6, left: 0, right: 1 };
    expect(inBand({ x: 0.5, y: 0.4, z: 0.9 }, band, true)).toBe(true);
    expect(inBand({ x: 0.85, y: 0.4, z: 0.9 }, band, true)).toBe(false); // behind the care buttons
    expect(inBand({ x: 0.85, y: 0.4, z: 0.9 }, band, false)).toBe(true);
    expect(inBand({ x: 0.5, y: 0.7, z: 0.9 }, band, true)).toBe(false); // under the Today sheet
    expect(inBand({ x: 0.5, y: 0.4, z: 1.2 }, band, true)).toBe(false); // behind the camera
  });

  /** A stand-in director: a real brain and plant layer, a rig that records what it plays. */
  function rig(base: 'idle' | 'sleep' = 'idle', aspect = 390 / 844) {
    const played: string[] = [];
    const g = gaitFor(2);
    const brain = new WanderBrain(buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown }), 2, 5);
    const calls = { burst: 0, emit: 0 };
    const vfx = { burst: () => void (calls.burst += 1), emit: () => void (calls.emit += 1) } as unknown as VfxSystem;
    const layer = new PlantLayer(vfx);
    layer.set(
      [
        { habitId: 'h1', name: 'Morning walk', species: 'birch', spot: 0, stage: 'seedling' },
        { habitId: 'h2', name: 'Drink water', species: 'reeds', spot: 1, stage: 'seedling' },
      ],
      'env-meadow',
      [],
      false,
    );
    const pet = { root: { position: new THREE.Vector3() }, height: 1, getBase: () => base, play: (a: string) => void played.push(a) };
    const d = { pet, wander: brain, islands: { plants: layer }, vfx } as unknown as WorldDirector;
    const camera = new THREE.PerspectiveCamera(30, aspect, 0.1, 200);
    camera.position.set(0, 2.6, 9);
    camera.lookAt(0, 0.6, 0);
    camera.updateMatrixWorld();
    const grew: string[] = [];
    const released: string[] = [];
    const m = new StepMoment(camera, { release: (id) => released.push(id), grew: (id) => grew.push(id) });
    // (b4 r3: the director's camera side too — the glance and the cut keep their own clocks there)
    const cam = { band: { top: 0.12, bottom: 0.56, left: 0, right: 1 }, portrait: aspect < 0.95, fov: 30, aspect, follow: new THREE.Vector3(), pet: pet.root.position, petHeight: 1, petRadius: 0.4, obstacles: [] };
    const target = new THREE.Vector3();
    const offset = new THREE.Vector3();
    const run = (s: number, o = { view: 'home', reduced: false, lowStim: false }) => {
      for (let t = 0; t < s; t += 1 / 30) {
        vi.advanceTimersByTime(1000 / 30);
        brain.update(1 / 30, { want: o.reduced ? 'snap' : 'roam', busy: false, faceHeading: 0, night: 0 });
        m.update(1 / 30, d, o);
        target.set(0, 0.6, 0);
        offset.set(0, 2, 8.4);
        m.shapeCamera(1 / 30, cam, target, offset, 0.5, 0.36);
        layer.update(1 / 30, 0, o.reduced);
      }
    };
    return { m, d, played, grew, released, run, calls, layer };
  }
  const home = { band: { top: 0.12, bottom: 0.56, left: 0, right: 1 }, portrait: true, tour: false, reduced: false, lowStim: false };
  const beatOpts = { reduced: false, lowStim: false, view: 'home', watching: false, cinematic: false };

  it('a check: a glad beat at once, a wave toward the plant, the plant grows at about 1.55 s, then back to you', () => {
    const r = rig();
    r.m.beat(r.d, beatOpts);
    expect(GLAD_CLIPS).toContain(r.played[0]);
    r.m.plant(r.d, 'h1', false, home);
    r.run(1.2);
    expect(r.played).toContain('send');
    expect(r.grew).toEqual([]);
    r.run(0.45);
    expect(r.grew).toEqual(['h1']);
    r.run(0.85);
    expect(r.played).toContain('step-turn');
    r.run(1.5);
    expect(r.m.info().t).toBe(-1); // over
  });

  it('a new stage: the plant keeps its old one until the pop, then it lets go (and pops up)', () => {
    const r = rig();
    r.m.beat(r.d, beatOpts);
    r.m.plant(r.d, 'h1', true, home);
    r.run(1.3);
    expect(r.released).toEqual([]);
    r.run(0.3);
    expect(r.released).toEqual(['h1']);
  });

  it('checking two steps quickly never queues long moments: the first plant still grows on time', () => {
    const r = rig();
    r.m.beat(r.d, beatOpts);
    r.m.plant(r.d, 'h1', false, home);
    r.run(0.5);
    r.m.beat(r.d, beatOpts);
    r.m.plant(r.d, 'h2', false, home);
    expect(r.played[1]).not.toBe(r.played[0]); // the next glad beat, not the same one
    r.run(1.1);
    expect(r.grew).toEqual(['h1']); // at 1.55 s after its own check
    r.run(0.5);
    expect(r.grew).toEqual(['h1', 'h2']);
    expect(r.m.info().glances).toBeLessThanOrEqual(1); // a quick series glances once at most
  });

  it('an Undo before the pop: it doesn’t grow after all', () => {
    const r = rig();
    r.m.beat(r.d, beatOpts);
    r.m.plant(r.d, 'h1', false, home);
    r.run(0.5);
    gameEvents.emit('habit:undone', { habitId: 'h1', key: 'habit:h1:2026-12-03' });
    r.run(2);
    expect(r.grew).toEqual([]);
    r.m.dispose();
  });

  // (b4 r3: Calm and reduced motion now show the plant — a dip cuts to a still close view and back, no camera motion)
  it('Calm (low stimulation): the same beat at half the motion, no wave, no trail, no glance — a cut to the plant', () => {
    const r = rig();
    r.m.beat(r.d, { ...beatOpts, lowStim: true });
    expect(STEP_STYLE.amp).toBe(0.5);
    r.m.plant(r.d, 'h1', false, { ...home, lowStim: true });
    expect(r.m.cutting).toBe(true);
    expect(r.m.snap).toBe(true); // the director snaps: no camera motion
    r.run(3.2, { view: 'home', reduced: false, lowStim: true });
    expect(r.played).not.toContain('send');
    expect(r.calls.emit).toBe(0);
    expect(r.m.info().glances).toBe(0);
    expect(r.m.info().cuts).toBe(1);
    expect(r.grew).toEqual(['h1']);
    expect(r.m.cutting).toBe(false);
    expect(r.m.dip).toBe(0);
  });

  it('reduced motion: the face alone (a pleased squint), no camera move; asleep: it keeps sleeping', () => {
    const r = rig();
    r.m.beat(r.d, { ...beatOpts, reduced: true });
    expect(r.played).toEqual(['squint']);
    expect(STEP_STYLE.amp).toBe(0);
    r.m.plant(r.d, 'h1', false, { ...home, reduced: true });
    r.run(3.2, { view: 'home', reduced: true, lowStim: false });
    expect(r.m.info().glances).toBe(0);
    expect(r.m.info().cuts).toBe(1); // (b4 r3) the still close view, through two dips
    expect(r.grew).toEqual(['h1']);

    const s = rig('sleep');
    s.m.beat(s.d, beatOpts);
    expect(s.played).toEqual(['sleepy']);
    s.m.plant(s.d, 'h1', false, home);
    s.run(2.6);
    expect(s.grew).toEqual(['h1']);
    expect(s.played).toEqual(['sleepy']);
  });

  it('no beat off Home (also when the world’s last frame was Home), in Watch mode or in a cinematic', () => {
    const r = rig();
    r.m.beat(r.d, { ...beatOpts, view: 'focus' });
    r.m.beat(r.d, { ...beatOpts, watching: true });
    r.m.beat(r.d, { ...beatOpts, cinematic: true });
    useStage.setState({ view: 'hidden' }); // a check on the Habits screen: the world paused on its last Home frame
    r.m.beat(r.d, beatOpts);
    expect(r.played).toEqual([]);
  });

  it('a plant small on screen or off to the side gets the close glance (phones always); one already plain to see doesn’t', () => {
    const side = rig();
    side.m.beat(side.d, beatOpts);
    side.m.plant(side.d, 'h1', false, { ...home, band: { top: 0.15, bottom: 0.44, left: 0, right: 1 } });
    expect(side.m.info().glances).toBe(1);
    // a wide screen sees the front lawn, but the seedling is a few pixels tall there: the glance comes closer
    const wide = rig('idle', 1280 / 800);
    wide.m.beat(wide.d, beatOpts);
    wide.m.plant(wide.d, 'h1', false, { ...home, portrait: false, band: { top: 0, bottom: 1, left: 0, right: 1 } });
    expect(wide.m.info().glances).toBe(1);
    // a camera right by the plant already shows it plainly: no glance
    const near = rig('idle', 1280 / 800);
    const cam = (near.m as unknown as { camera: THREE.PerspectiveCamera }).camera;
    cam.position.set(1.74, 1.2, 3.6);
    cam.lookAt(1.74, 0.1, 2.27);
    cam.updateMatrixWorld();
    near.m.beat(near.d, beatOpts);
    near.m.plant(near.d, 'h1', false, { ...home, portrait: false, band: { top: 0, bottom: 1, left: 0, right: 1 } });
    expect(near.m.info().glances).toBe(0);
  });
});
