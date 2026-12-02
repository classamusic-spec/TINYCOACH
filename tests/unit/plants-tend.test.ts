/**
 * Mallow tends a checked habit's plant (plants batch, scene/plantsBridge.ts), driven like the director drives it: a
 * real PlantLayer and wander brain on a real walk map, a small stand-in for the rest. On Home with strolls allowed it
 * walks over after the step's own hop, and the plant wiggles and sparkles; one tend at a time (other checks sparkle);
 * no walk under reduced motion, asleep, in the tour, focus or Watch mode (the plant only sparkles); nothing off Home;
 * a new stage waits on the island until Mallow gets there; an Undo before it sets off cancels the walk.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { VfxSystem } from '@/game/vfx/VfxSystem';
import type { WorldDirector } from '@/game/scene/WorldDirector';
import type { WanderWant } from '@/game/pet/wander';

async function setup(o: { want?: WanderWant; reduced?: boolean; days?: number[] } = {}) {
  vi.resetModules();
  const { gameEvents } = await import('@/game/core/events');
  const bridge = await import('@/game/scene/plantsBridge');
  const { useStage } = await import('@/game/scene/stageStore');
  const { useSettings } = await import('@/stores/settingsStore');
  const { useHabits } = await import('@/stores/habitStore');
  const { useIslands } = await import('@/stores/islandStore');
  const { setWatching } = await import('@/features/watch/watchStore');
  const { useTended } = await import('@/features/plants/tendState');
  const { PlantLayer, placeSpot } = await import('@/game/world/rooted');
  const { buildWalkMap } = await import('@/game/world/walkMap');
  const { WanderBrain } = await import('@/game/pet/wander');
  const { gaitFor } = await import('@/game/pet/gait');
  const { islandStage } = await import('@/game/rules/rooted');

  useSettings.setState({ motion: o.reduced ? 'reduced' : 'full', calm: { lowStim: false, fewerSurprises: false } });
  useStage.setState({ view: 'home' });
  const counts = { burst: 0, emit: 0 };
  const vfx = { burst: () => void (counts.burst += 1), emit: () => void (counts.emit += 1) } as unknown as VfxSystem;
  // two habits, their plants on the front lawn spots (0 and 1), `days` done each
  const habits = ['Morning walk', 'Drink water'].map((t, i) => useHabits.getState().addHabit({ title: t, emoji: i ? '💧' : '🚶', category: i ? 'hydration' : 'movement', size: 'small', timeOfDay: 'anytime', schedule: { kind: 'daily' } }));
  habits.forEach((h, i) => {
    for (let d = 0; d < (o.days?.[i] ?? 3); d += 1) {
      const day = `2026-11-${String(d + 1).padStart(2, '0')}`;
      useHabits.getState().setCompletion(`habit:${h.id}:${day}`, { key: `habit:${h.id}:${day}`, habitId: h.id, dateKey: day, at: '', xp: 5, lowEnergy: false });
    }
  });
  const layer = new PlantLayer(vfx);
  const place = () =>
    layer.set(
      useIslands.getState().young.map((y) => ({
        habitId: y.habitId,
        name: y.name,
        species: y.species,
        spot: y.spot,
        stage: bridge.heldStage(y.habitId) ?? islandStage(Object.values(useHabits.getState().completions).filter((c) => c.habitId === y.habitId).length),
      })),
      'env-meadow',
      [],
      !!o.reduced,
    );
  place();
  const g = gaitFor(2);
  const plants = [0, 1].map((k) => ({ ...placeSpot(k), r: 0.2, top: 0.3 }));
  const brain = new WanderBrain(buildWalkMap({ env: 'env-meadow', body: g.body, crown: g.crown, plants }), 2, 3);
  const pet = { busy: false, height: 1, root: { position: new THREE.Vector3() } };
  const want = { now: o.want ?? (o.reduced ? 'snap' : 'roam') };
  const director = { islands: { plants: layer }, wander: brain, pet, vfx, wanderInfo: () => ({ want: want.now }) } as unknown as WorldDirector;

  /** One frame the way the canvas runs it: the brain, the rig follows, then the poll. */
  const frame = (dt = 1 / 30) => {
    vi.advanceTimersByTime(dt * 1000);
    const f = brain.update(dt, { want: want.now, busy: pet.busy, faceHeading: 0, night: 0 });
    pet.root.position.set(f.x, 0, f.z);
    bridge.pollPlants(director);
    place();
    layer.update(dt, 0, !!o.reduced);
    return f;
  };
  const check = (i: number) => {
    const h = habits[i]!;
    const key = `habit:${h.id}:2026-12-03`;
    useHabits.getState().setCompletion(key, { key, habitId: h.id, dateKey: '2026-12-03', at: '', xp: 5, lowEnergy: false });
    gameEvents.emit('habit:completed', { habitId: h.id, title: h.title, xp: 10, dew: 2, key });
    return h;
  };
  const undo = (i: number) => {
    const h = habits[i]!;
    const key = `habit:${h.id}:2026-12-03`;
    useHabits.getState().setCompletion(key, null);
    gameEvents.emit('habit:undone', { habitId: h.id, key });
  };
  return { bridge, layer, brain, frame, check, undo, counts, useStage, setWatching, useTended, want, habits, pet };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['performance', 'Date', 'setTimeout', 'clearTimeout'] });
  vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe('Mallow tends a checked habit’s plant', () => {
  it('walks over after the step’s own hop, and the plant wiggles and sparkles; the tend is published for Home’s line', async () => {
    const s = await setup();
    s.check(0);
    let walked = false;
    let peak = 0;
    for (let i = 0; i < 30 * 25; i += 1) {
      const f = s.frame();
      if (f.spot === 'tend' && f.state === 'walk') walked = true;
      peak = Math.max(peak, ...s.layer.info().map((p) => p.wiggle));
      if (s.bridge.plantsDiagnostics().tends) break;
    }
    expect(walked).toBe(true);
    const d = s.bridge.plantsDiagnostics();
    expect(d.tends).toBe(1);
    expect(d.last).toEqual({ habitId: s.habits[0]!.id, walked: true, stageUp: false });
    s.frame();
    s.frame();
    expect(Math.max(peak, ...s.layer.info().map((p) => p.wiggle))).toBeGreaterThan(0);
    expect(s.counts.burst).toBeGreaterThan(0);
    expect(s.useTended.getState().last).toMatchObject({ habitId: s.habits[0]!.id, walked: true, species: 'birch' });
  });

  it('a reaction on the way that makes it decide afresh (closing the packing card waves) doesn’t lose the tend', async () => {
    const s = await setup();
    s.check(0);
    let rerouted = false;
    for (let i = 0; i < 30 * 30 && !s.bridge.plantsDiagnostics().tends; i += 1) {
      const f = s.frame();
      // as it gets there, something sends it home (an interrupt on arrival lingers, then picks anew)
      if (!rerouted && f.spot === 'tend' && (f.state === 'arrive' || (f.state === 'turn' && !f.moving && i > 60))) {
        s.brain.walkTo('home');
        rerouted = true;
      }
    }
    expect(rerouted).toBe(true);
    expect(s.bridge.plantsDiagnostics()).toMatchObject({ tends: 1, last: { walked: true } });
  });

  it('one tend at a time: a second check while it is on its way only sparkles its plant', async () => {
    const s = await setup();
    s.check(0);
    s.frame();
    s.check(1);
    s.frame();
    expect(s.bridge.plantsDiagnostics()).toMatchObject({ phase: 'wait', habitId: s.habits[0]!.id, cheers: 1, last: { habitId: s.habits[1]!.id, walked: false } });
  });

  it('never walks under reduced motion (still sparkles at the plant), asleep or in the tour (want home), or in Watch mode', async () => {
    const reduced = await setup({ reduced: true });
    reduced.check(0);
    reduced.frame();
    expect(reduced.bridge.plantsDiagnostics()).toMatchObject({ phase: null, cheers: 1, tends: 0 });
    expect(reduced.counts.emit).toBe(5);
    expect(reduced.brain.frame.spot).toBeNull();

    const asleep = await setup({ want: 'home' });
    asleep.check(0);
    asleep.frame();
    expect(asleep.bridge.plantsDiagnostics()).toMatchObject({ phase: null, cheers: 1 });

    const watching = await setup();
    watching.setWatching(true);
    watching.check(0);
    watching.frame();
    expect(watching.bridge.plantsDiagnostics()).toMatchObject({ phase: null, cheers: 1 });
    watching.setWatching(false);
  });

  it('does nothing for a check made off Home (the world isn’t drawn there)', async () => {
    const s = await setup();
    s.useStage.setState({ view: 'hidden' });
    s.check(0);
    s.useStage.setState({ view: 'home' });
    for (let i = 0; i < 30; i += 1) s.frame();
    expect(s.bridge.plantsDiagnostics()).toMatchObject({ phase: null, tends: 0, cheers: 0 });
  });

  it('a check that brings a new stage keeps the old one on the island until Mallow gets there, then it pops', async () => {
    const s = await setup({ days: [6, 3] });
    s.check(0); // the 7th day: leafy
    s.frame();
    expect(s.layer.info().find((p) => p.habitId === s.habits[0]!.id)!.stage).toBe('seedling');
    expect(s.bridge.plantsDiagnostics().held).toEqual([{ habitId: s.habits[0]!.id, stage: 'seedling' }]);
    for (let i = 0; i < 30 * 25 && !s.bridge.plantsDiagnostics().tends; i += 1) s.frame();
    s.frame();
    expect(s.layer.info().find((p) => p.habitId === s.habits[0]!.id)!.stage).toBe('leafy');
    expect(s.bridge.plantsDiagnostics().held).toEqual([]);
    expect(s.useTended.getState().last).toMatchObject({ stageUp: true, stage: 'leafy' });
  });

  it('an Undo before it sets off cancels the walk and takes the day back', async () => {
    const s = await setup({ days: [6, 3] });
    s.check(0);
    s.frame();
    s.undo(0);
    for (let i = 0; i < 90; i += 1) s.frame();
    expect(s.bridge.plantsDiagnostics()).toMatchObject({ phase: null, tends: 0, held: [] });
    expect(s.brain.frame.spot).toBeNull();
    expect(s.layer.info().find((p) => p.habitId === s.habits[0]!.id)!.stage).toBe('seedling');
  });

  it('waits for the step’s own clip and any dialog before it sets off', async () => {
    const s = await setup();
    s.pet.busy = true;
    s.check(0);
    for (let i = 0; i < 90; i += 1) s.frame();
    expect(s.bridge.plantsDiagnostics().phase).toBe('wait');
    const dialog = document.createElement('div');
    dialog.setAttribute('aria-modal', 'true');
    document.body.append(dialog);
    s.pet.busy = false;
    for (let i = 0; i < 30; i += 1) s.frame();
    expect(s.bridge.plantsDiagnostics().phase).toBe('wait');
    dialog.remove();
    for (let i = 0; i < 5; i += 1) s.frame();
    expect(s.bridge.plantsDiagnostics().phase).toBe('walk');
  });
});
