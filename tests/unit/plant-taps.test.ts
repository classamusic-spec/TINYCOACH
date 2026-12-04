/**
 * b8 stories: a tap on a plant on the island opens its story (game/scene/plantTaps.ts). One invisible target per plant,
 * about its reach and height, kept up to date with the plants and absent when taps aren't allowed (only Home and the
 * Island screen; never during a cinematic, the opening, the tiny-step moment, onboarding, Watch mode, the time-lapse
 * or a modal). Only a real tap opens a story (a drag, a long press or a pinch never does); the companion keeps its own
 * taps; the click a browser sends after the tap doesn't reach the opening sheet's backdrop.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { isTap, plantTapsAllowed, plantTapsFor, TAP_MS, TAP_SLOP } from '@/game/scene/plantTaps';
import { usePlantStory } from '@/features/plants/story/storyStore';
import { useStage } from '@/game/scene/stageStore';
import { useProfile } from '@/stores/profileStore';
import { setWatching } from '@/features/watch/watchStore';
import { endTimelapse, startTimelapse } from '@/features/marks/timelapseStore';
import { __resetLayers } from '@/design-system';
import type { WorldDirector } from '@/game/scene/WorldDirector';

describe('the island’s taps (plantTaps.ts)', () => {
  const director = { intro: { playing: false }, step: { active: false } };
  beforeEach(() => {
    __resetLayers();
    document.body.innerHTML = '';
    useStage.setState({ view: 'home', cinematic: null, splashUp: false });
    useProfile.setState({ onboarded: true });
    setWatching(false);
    endTimelapse();
    usePlantStory.setState({ habitId: null, n: 0 });
  });
  afterEach(() => vi.useRealTimers());

  it('a tap is short and hardly moves', () => {
    expect(isTap(0, 0, 120)).toBe(true);
    expect(isTap(TAP_SLOP - 1, 0, TAP_MS)).toBe(true);
    expect(isTap(TAP_SLOP + 1, 0, 120)).toBe(false);
    expect(isTap(0, 0, TAP_MS + 1)).toBe(false);
  });

  it('only on Home and the Island screen, and never during a cinematic, the opening, the tiny-step moment, onboarding, Watch mode, the time-lapse or a modal', () => {
    expect(plantTapsAllowed(director)).toBe(true);
    useStage.setState({ view: 'garden' });
    expect(plantTapsAllowed(director)).toBe(true);
    for (const view of ['focus', 'onboarding', 'studio', 'hidden'] as const) {
      useStage.setState({ view });
      expect(plantTapsAllowed(director), view).toBe(false);
    }
    useStage.setState({ view: 'home', cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } });
    expect(plantTapsAllowed(director)).toBe(false);
    useStage.setState({ cinematic: null });
    expect(plantTapsAllowed({ intro: { playing: true }, step: { active: false } })).toBe(false);
    expect(plantTapsAllowed({ intro: { playing: false }, step: { active: true } })).toBe(false);
    useProfile.setState({ onboarded: false });
    expect(plantTapsAllowed(director)).toBe(false);
    useProfile.setState({ onboarded: true });
    setWatching(true);
    expect(plantTapsAllowed(director)).toBe(false);
    setWatching(false);
    startTimelapse('2026-11', 'journal');
    expect(plantTapsAllowed(director)).toBe(false);
    endTimelapse();
    const modal = document.createElement('div');
    modal.setAttribute('aria-modal', 'true');
    document.body.appendChild(modal);
    expect(plantTapsAllowed(director)).toBe(false);
    modal.remove();
    expect(plantTapsAllowed(director)).toBe(true);
  });

  /** A director with two plants, its companion's target and the taps' targets around them. */
  function world() {
    let version = 1;
    const plants = [
      { habitId: 'h-walk', spot: 0, species: 'birch', stage: 'leafy', bloom: false, x: 2, z: 1, top: 0.3, shown: 1, wiggle: 0 },
      { habitId: 'h-water', spot: 1, species: 'reeds', stage: 'rooted', bloom: false, x: -2, z: 1, top: 0.34, shown: 1, wiggle: 0 },
    ];
    const hitTarget = new THREE.Mesh(new THREE.SphereGeometry(0.5), new THREE.MeshBasicMaterial());
    const d = {
      intro: { playing: false },
      step: { active: false },
      hitTarget,
      islands: { plants: { get version() { return version; }, info: () => plants } },
    } as unknown as WorldDirector;
    return { d, plants, bump: () => (version += 1) };
  }
  /** A ray straight down onto a ground point: what it meets. */
  const hits = (taps: ReturnType<typeof plantTapsFor>, x: number, z: number) => {
    const r = new THREE.Raycaster(new THREE.Vector3(x, 5, z), new THREE.Vector3(0, -1, 0));
    // (one target per plant, however many of its faces the ray meets)
    return [...new Set(r.intersectObject(taps.group, true).map((h) => h.object.userData.habitId as string))];
  };
  const pointer = (type: string, o: { id?: number; x: number; y: number }) => {
    const e = new MouseEvent(type, { clientX: o.x, clientY: o.y, bubbles: true });
    Object.defineProperty(e, 'pointerId', { value: o.id ?? 1 });
    return e;
  };
  const down = (taps: ReturnType<typeof plantTapsFor>, o: { habitId: string; id?: number; x: number; y: number; t: number; companion?: THREE.Object3D; primary?: boolean }) => {
    const stopPropagation = vi.fn();
    const object = taps.group.children.find((c) => c.userData.habitId === o.habitId)!;
    taps.down({ object, eventObject: taps.group, intersections: o.companion ? [{ eventObject: taps.group }, { eventObject: o.companion }] : [{ eventObject: taps.group }], button: 0, isPrimary: o.primary ?? true, pointerId: o.id ?? 1, clientX: o.x, clientY: o.y, timeStamp: o.t, stopPropagation } as unknown as ThreeEvent<PointerEvent>);
    return stopPropagation;
  };

  it('one invisible target per plant, about its reach and height, kept up to date; none when taps aren’t allowed', () => {
    const { d, plants, bump } = world();
    const taps = plantTapsFor(d);
    expect(plantTapsFor(d)).toBe(taps);
    expect(hits(taps, 2, 1)).toEqual(['h-walk']);
    expect(hits(taps, 2.25, 1)).toEqual(['h-walk']);
    expect(hits(taps, 2.5, 1)).toEqual([]);
    expect(hits(taps, -2, 1)).toEqual(['h-water']);
    expect(taps.info().map((t) => [t.habitId, t.r])).toEqual([['h-walk', 0.3], ['h-water', 0.3]]);
    expect((taps.group.children[0] as THREE.Mesh).material).toMatchObject({ visible: false });
    // the plants were rebuilt (one moved): the targets follow
    plants[0]!.x = 0;
    bump();
    expect(hits(taps, 2, 1)).toEqual([]);
    expect(hits(taps, 0, 1)).toEqual(['h-walk']);
    useStage.setState({ view: 'focus' });
    expect(hits(taps, 0, 1)).toEqual([]);
  });

  it('a real tap opens the plant’s story (and stops there); a drag, a long press or a pinch never does; the companion keeps its taps', () => {
    const { d } = world();
    const taps = plantTapsFor(d);
    hits(taps, 0, 0); // (brings the targets up)
    const up = pointer('pointerup', { x: 102, y: 101 });
    const t = up.timeStamp;
    // a tap: short, hardly moved
    expect(down(taps, { habitId: 'h-walk', x: 100, y: 100, t: t - 100 })).toHaveBeenCalled();
    window.dispatchEvent(up);
    expect(usePlantStory.getState().habitId).toBe('h-walk');
    usePlantStory.getState().close();
    // a drag
    down(taps, { habitId: 'h-walk', x: 100, y: 100, t: t - 100 });
    window.dispatchEvent(pointer('pointermove', { x: 100 + TAP_SLOP + 5, y: 100 }));
    window.dispatchEvent(pointer('pointerup', { x: 100, y: 100 }));
    expect(usePlantStory.getState().habitId).toBeNull();
    // a long press
    const late = pointer('pointerup', { x: 100, y: 100 });
    down(taps, { habitId: 'h-walk', x: 100, y: 100, t: late.timeStamp - TAP_MS - 50 });
    window.dispatchEvent(late);
    expect(usePlantStory.getState().habitId).toBeNull();
    // a second finger: a pinch
    const end = pointer('pointerup', { x: 100, y: 100 });
    down(taps, { habitId: 'h-walk', x: 100, y: 100, t: end.timeStamp - 50 });
    window.dispatchEvent(pointer('pointerdown', { id: 2, x: 200, y: 100 }));
    window.dispatchEvent(end);
    expect(usePlantStory.getState().habitId).toBeNull();
    // the companion under the finger too: it has the tap (nothing stopped, no story)
    const c = pointer('pointerup', { x: 100, y: 100 });
    expect(down(taps, { habitId: 'h-water', x: 100, y: 100, t: c.timeStamp - 50, companion: d.hitTarget })).not.toHaveBeenCalled();
    window.dispatchEvent(c);
    expect(usePlantStory.getState().habitId).toBeNull();
    // a modal opened while the finger was down: let go
    const m = pointer('pointerup', { x: 100, y: 100 });
    down(taps, { habitId: 'h-water', x: 100, y: 100, t: m.timeStamp - 50 });
    useStage.setState({ cinematic: { kind: 'evolve', from: 1, to: 2, startedAt: 0, phase: 'charging' } });
    window.dispatchEvent(m);
    expect(usePlantStory.getState().habitId).toBeNull();
  });

  it('the click a browser sends after the tap is let go, so the opening sheet’s backdrop doesn’t take it', () => {
    const { d } = world();
    const taps = plantTapsFor(d);
    hits(taps, 0, 0);
    const up = pointer('pointerup', { x: 100, y: 100 });
    down(taps, { habitId: 'h-walk', x: 100, y: 100, t: up.timeStamp - 80 });
    window.dispatchEvent(up);
    const backdrop = document.createElement('div');
    document.body.appendChild(backdrop);
    const clicked = vi.fn();
    backdrop.addEventListener('click', clicked);
    backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(clicked).not.toHaveBeenCalled();
    // only that one
    backdrop.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(clicked).toHaveBeenCalledTimes(1);
  });
});
