/**
 * b10 (Mallow's house): the 3D canvas's side of the house (scene/houseWorld.ts does the moving).
 *
 * - Publishes whether Mallow is inside right now (`useStage.inside`: sleeping inside or a short visit), only when it
 *   changes; the app shows its "inside" cue and lets care wait while it is true.
 * - A knock is the `house:knock` event, whoever sends it: a real tap on the cottage (an invisible target about it, the
 *   way scene/plantTaps.ts makes the plants'), or the app's Knock button. The world answers every one the same way
 *   (WorldDirector.knock): on a visit Mallow comes out and waves; asleep inside, the ajar door swings wider and "z"s drift out; outside, a rattle.
 * - QA: "house=in|out" (a visit now, or out again), "knock" (as if the cottage were tapped); diagnostics `house`.
 *
 * Only a real tap knocks: a short press that hardly moves (plantTaps.ts `isTap`), never a drag, a long press or a pinch;
 * only where taps on the island are allowed (plantTaps.ts `plantTapsAllowed`: Home or the Island screen, no cinematic,
 * the tiny-step moment, onboarding, Watch mode, the time-lapse or a modal) and where the cottage stands. Mallow under
 * the finger has it first (its gestures), and a plant in front of the cottage takes its own tap. The canvas is
 * aria-hidden: the app's Knock button is the accessible way to knock.
 */
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { haptic } from '@/design-system/haptics';
import { gameEvents } from '@/game/core/events';
import { groundHeight } from '@/game/world/island';
import { COTTAGE_SCALE, HOUSE } from '@/game/world/layout';
import { isTap, plantTapsAllowed } from './plantTaps';
import { useStage } from './stageStore';
import type { WorldDirector } from './WorldDirector';

/** The cottage's tap target: a cylinder about its wall and roof (world units). */
const TAP_R = 0.95 * (COTTAGE_SCALE / 1.425);
const TAP_H = 2.15 * (COTTAGE_SCALE / 1.425);

export interface CottageTaps {
  /** The target (WorldCanvas mounts it as a `<primitive>` with `onPointerDown={down}`). */
  readonly group: THREE.Group;
  readonly down: (e: ThreeEvent<PointerEvent>) => void;
}

const byDirector = new WeakMap<WorldDirector, CottageTaps>();

/** The cottage's tap target for a director (one per director: WorldCanvas asks for it on every render). */
export function cottageTapsFor(director: WorldDirector): CottageTaps {
  let taps = byDirector.get(director);
  if (!taps) byDirector.set(director, (taps = createCottageTaps(director)));
  return taps;
}

/** Knock now (as a tap would): the event every knock goes through. */
export function knockNow(): void {
  gameEvents.emit('house:knock', { inside: useStage.getState().inside });
}

function createCottageTaps(director: WorldDirector): CottageTaps {
  const group = new THREE.Group();
  group.name = 'cottage-tap';
  const target = new THREE.Mesh(new THREE.CylinderGeometry(TAP_R, TAP_R, TAP_H, 16, 1).translate(0, TAP_H / 2, 0), new THREE.MeshBasicMaterial({ visible: false }));
  target.position.set(HOUSE.x, groundHeight(HOUSE.x, HOUSE.z) - 0.02, HOUSE.z);
  target.name = 'cottage-tap-target';
  group.add(target);
  group.updateMatrixWorld(true);
  // three.js asks the group before its children: no target at all where taps aren't allowed, or the cottage isn't here
  group.raycast = () => {
    if (!plantTapsAllowed(director) || !director.house.cottageHere) return false;
  };

  let press: { id: number; x: number; y: number; t: number } | null = null;
  const stamp = (e: { timeStamp?: number }) => (typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : performance.now());
  const stop = () => {
    press = null;
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onCancel, true);
    window.removeEventListener('pointerdown', onOther, true);
  };
  const onMove = (e: PointerEvent) => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) stop();
  };
  const onCancel = (e: PointerEvent) => {
    if (press && e.pointerId === press.id) stop();
  };
  const onOther = (e: PointerEvent) => {
    if (press && e.pointerId !== press.id) stop();
  };
  const onUp = (e: PointerEvent) => {
    if (!press || e.pointerId !== press.id) return;
    const { x, y, t } = press;
    stop();
    if (!isTap(e.clientX - x, e.clientY - y, stamp(e) - t) || !plantTapsAllowed(director)) return;
    haptic('light');
    knockNow();
  };
  const down = (e: ThreeEvent<PointerEvent>) => {
    // Mallow under the finger too: its gestures come first
    if (e.intersections.some((i) => i.eventObject === director.hitTarget)) return;
    if ((e.button !== undefined && e.button > 0) || e.isPrimary === false) return;
    e.stopPropagation();
    stop();
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: stamp(e) };
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onCancel, true);
    window.addEventListener('pointerdown', onOther, true);
  };
  return { group, down };
}

/** Answer every `house:knock` (a tap, the Knock button, QA) in the world. Returns the unsubscribe. */
export function bindHouse(director: WorldDirector): () => void {
  return gameEvents.on('house:knock', () => {
    director.knock();
  });
}

/**
 * Per frame (after the director's update): publish `useStage.inside` when it changes, and (lead, at the merge) why:
 * `insideFor` — asleep inside, or a visit in the rain or snow (the island's weather as it went in) or any other. The
 * weather is read only when Mallow has just gone in or its reason changed, so an ordinary frame allocates nothing.
 */
export function houseFrame(director: WorldDirector): void {
  const f = director.house.frame;
  const st = useStage.getState();
  if (!f.inside) {
    if (st.inside || st.insideFor !== null) useStage.setState({ inside: false, insideFor: null });
    return;
  }
  const sleeping = f.reason === 'sleep';
  if (st.inside && (sleeping ? st.insideFor === 'sleep' : st.insideFor !== null && st.insideFor !== 'sleep')) return;
  const kind = sleeping ? null : director.weatherInfo().kind;
  useStage.setState({ inside: true, insideFor: sleeping ? 'sleep' : kind === 'rain' ? 'rain' : kind === 'snow' ? 'snow' : 'visit' });
}

/** QA keys: "house=in|out", "knock". True when the key was the house's. */
export function houseQa(director: WorldDirector, k: string, v: string | undefined): boolean {
  if (k === 'house') {
    director.house.force(v === 'in' ? 'in' : v === 'out' ? 'out' : null);
    return true;
  }
  if (k === 'knock') {
    knockNow();
    return true;
  }
  return false;
}

/** Diagnostics: the `house` block (inside, the phase, the door's angle, the windows' glow…). */
export function houseDiagnostics(director: WorldDirector) {
  return { ...director.house.info(), published: useStage.getState().inside };
}
