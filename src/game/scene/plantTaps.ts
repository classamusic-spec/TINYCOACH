/**
 * b8 stories: a tap on a plant on the island opens its story (features/plants/story). One invisible tap target per
 * plant standing on the island: a cylinder about the plant's reach (its name tag included) and its height, from the
 * plant layer's `info()`, rebuilt when the plants are (`version`), the way world/mailboxFlag.ts makes the mailbox's. The
 * targets are never drawn (no draw call) and nothing runs per frame: they catch up when a pointer looks for them
 * (three.js asks the group before its children, so the group's own `raycast` brings them up to date).
 *
 * Only a real tap opens a story: a short press (under TAP_MS) that hardly moves (under TAP_SLOP CSS px). A drag, a
 * long press or a second finger (a pinch) never does. On Home and the Island screen only; never while a cinematic
 * plays, during the first-run opening, the tiny-step moment, onboarding, Watch mode or the monthly time-lapse, or while
 * a modal layer is up: then the targets aren't there at all, and the tap reaches whatever is behind them. Where the
 * companion is under the finger too, the companion has it (its touch gestures come first); a tap the plant takes stops
 * there, so the companion's gestures never fire with it. A real tap gives a light haptic, like the mailbox, and the
 * click the browser sends after it is let go (the opening sheet's backdrop would otherwise take it and close it).
 *
 * The canvas is aria-hidden: the journal's Plants page is the accessible way to every story.
 */
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { haptic } from '@/design-system/haptics';
import { modalLayerOpen } from '@/design-system/layers';
import { timelapseOpen } from '@/features/marks/timelapseStore';
import { openPlantStory } from '@/features/plants/story/storyStore';
import { isWatching } from '@/features/watch/watchStore';
import { groundHeight } from '@/game/world/island';
import { useProfile } from '@/stores/profileStore';
import { useStage } from './stageStore';
import type { WorldDirector } from './WorldDirector';

/** A tap moves at most this far (CSS px) between press and release… */
export const TAP_SLOP = 12;
/** …and is let go within this long (ms). */
export const TAP_MS = 500;
/** The target's radius around the stem (the plant's reach on the ground is 0.2; its name tag stands about 0.2 out). */
const RADIUS = 0.3;
/** Above the plant's top, and the least height (a seedling is about 0.19 tall). */
const AIR = 0.12;
const MIN_HEIGHT = 0.42;
/** How long after a tap the browser's own click is let go. */
const CLICK_GRACE_MS = 600;

/** One unit cylinder standing on y = 0 and one material that is never drawn, shared by every target. */
const GEOMETRY = new THREE.CylinderGeometry(1, 1, 1, 12, 1).translate(0, 0.5, 0);
const MATERIAL = new THREE.MeshBasicMaterial({ visible: false });

export interface PlantTapTarget {
  habitId: string;
  x: number;
  z: number;
  r: number;
  h: number;
}

export interface PlantTaps {
  /** The targets (WorldCanvas mounts it as a `<primitive>` with `onPointerDown={down}`). */
  readonly group: THREE.Group;
  readonly down: (e: ThreeEvent<PointerEvent>) => void;
  /** QA: the targets now. */
  info: () => PlantTapTarget[];
}

/** Whether a plant may take a tap now (see the header). */
export function plantTapsAllowed(director: { intro: { playing: boolean | null }; step: { active: boolean } }): boolean {
  const st = useStage.getState();
  if (st.view !== 'home' && st.view !== 'garden') return false;
  if (st.cinematic || st.splashUp) return false;
  if (director.intro.playing || director.step.active) return false;
  if (!useProfile.getState().onboarded) return false;
  if (isWatching() || timelapseOpen()) return false;
  return !modalLayerOpen();
}

/** Is it a tap: short, and hardly moved? */
export function isTap(dx: number, dy: number, ms: number): boolean {
  return Math.hypot(dx, dy) <= TAP_SLOP && ms >= 0 && ms <= TAP_MS;
}

const byDirector = new WeakMap<WorldDirector, PlantTaps>();

/** The tap targets for a director's plants (one set per director: WorldCanvas asks for them on every render). */
export function plantTapsFor(director: WorldDirector): PlantTaps {
  let taps = byDirector.get(director);
  if (!taps) byDirector.set(director, (taps = createPlantTaps(director)));
  return taps;
}

function createPlantTaps(director: WorldDirector): PlantTaps {
  const group = new THREE.Group();
  group.name = 'plant-taps';
  let version = -1;

  /** The targets follow the plants: one per plant, about its reach and height. */
  const sync = () => {
    const layer = director.islands.plants;
    if (layer.version === version) return;
    version = layer.version;
    const plants = layer.info();
    while (group.children.length > plants.length) group.remove(group.children[group.children.length - 1]!);
    while (group.children.length < plants.length) {
      const m = new THREE.Mesh(GEOMETRY, MATERIAL);
      m.name = 'plant-tap';
      group.add(m);
    }
    plants.forEach((p, i) => {
      const m = group.children[i] as THREE.Mesh;
      m.position.set(p.x, groundHeight(p.x, p.z) - 0.02, p.z);
      m.scale.set(RADIUS, Math.max(MIN_HEIGHT, p.top + AIR), RADIUS);
      m.userData.habitId = p.habitId;
      m.updateMatrixWorld(true);
    });
  };
  // three.js asks the group first, then its children: bring them up to date, or (taps not allowed) skip them all
  group.raycast = () => {
    if (!plantTapsAllowed(director)) return false;
    sync();
  };

  /** The press being watched: its finger, where and when it went down, and the plant. */
  let press: { id: number; x: number; y: number; t: number; habitId: string } | null = null;
  const stamp = (e: { timeStamp?: number }) => (typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now());

  const stop = () => {
    press = null;
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
    window.removeEventListener('pointerdown', onOther, true);
  };
  const onMove = (e: PointerEvent) => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > TAP_SLOP) stop();
  };
  const onCancel = (e: PointerEvent) => {
    if (press && e.pointerId === press.id) stop();
  };
  // a second finger: a pinch, never a tap
  const onOther = (e: PointerEvent) => {
    if (press && e.pointerId !== press.id) stop();
  };
  const onUp = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const { x, y, t, habitId } = press;
    stop();
    if (!isTap(e.clientX - x, e.clientY - y, stamp(e) - t) || !plantTapsAllowed(director)) return;
    haptic('light');
    swallowClick();
    openPlantStory(habitId);
  };

  const down = (e: ThreeEvent<PointerEvent>) => {
    // the companion under the finger too: its gestures come first
    if (e.intersections.some((i) => i.eventObject === director.hitTarget)) return;
    const habitId = (e.object.userData as { habitId?: unknown }).habitId;
    // (a second finger is a pinch: the window listener has let the first one go already)
    if (typeof habitId !== 'string' || (e.button !== undefined && e.button > 0) || e.isPrimary === false) return;
    e.stopPropagation();
    stop();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: stamp(e), habitId };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('pointerdown', onOther, true);
  };

  const info = (): PlantTapTarget[] => {
    sync();
    return group.children.map((c) => ({ habitId: String(c.userData.habitId), x: +c.position.x.toFixed(3), z: +c.position.z.toFixed(3), r: +c.scale.x.toFixed(3), h: +c.scale.y.toFixed(3) }));
  };

  return { group, down, info };
}

/** The click a browser sends after a tap would land on the opening sheet's backdrop: let the next one go. */
function swallowClick(): void {
  const eat = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    done();
  };
  const done = () => {
    window.clearTimeout(timer);
    window.removeEventListener('click', eat, true);
  };
  window.addEventListener('click', eat, true);
  const timer = window.setTimeout(done, CLICK_GRACE_MS);
}
