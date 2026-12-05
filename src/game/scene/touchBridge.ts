/**
 * Gestures on the 3D companion (touch scope). WorldCanvas hands this the companion's pointer down, move and up (on
 * `director.hitTarget`, with pointer capture, so only a finger that lands on the companion starts one and the rest of
 * the drag stays ours), calls `update` every frame and `rigEvent` for every rig event; the module does the rest:
 *
 * - **Recognize** (game/pet/gestures.ts) and **plan** (rules/touch.ts): a tap pats, wakes or breathes exactly as before;
 *   anything else plays a reaction clip (game/pet/touchClips.ts) — the seed only wobbles, asleep it stirs and mumbles,
 *   gentle versions with reduced motion or Calm's low stimulation, nothing during a cinematic, only taps in the Studio
 *   (its drags orbit the camera).
 * - **While held:** a long press leans into a hug toward the finger; a drag out past the body stretches toward it.
 *   Letting go plays the hug's hearts or the boing from exactly that pose.
 * - **Chains:** a reaction may cut in on another (PetRig eases the body over); some combine: a squish right after a
 *   spin is a wobbly pancake, a jump right after a squish is spring-loaded, a spin on a spin adds a turn.
 * - **Personality per form**, from the clip's events: the Sprout is bouncy (the clips' bounce), the Budling's leaves
 *   flutter, the Blossom sheds a few petals, the Starbloom leaves a sparkle trail, the Prism's crystals chime and catch
 *   the light. Stars and hearts reuse the VFX system's pool; the per-frame emitters (dizzy stars, the trail) never
 *   allocate. No particles with reduced motion or low stimulation.
 * - **Around it** (game/services/touch.ts): a gesture counts as the pat at most once per its cooldown, the trick book
 *   and its first-find toast, a line about one time in three, haptics and sounds.
 *
 * QA: `setState('gesture=spin-left|…|boing')` plays a reaction; diagnostics `touch` (the last gesture) and
 * `petScreen` (where the companion's body is on screen, for real pointer drags in e2e).
 */
import * as THREE from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import { haptic } from '@/design-system/haptics';
import { gameEvents } from '@/game/core/events';
import { GestureTracker, spinTurns, type Gesture, type GestureFrame } from '@/game/pet/gestures';
import { plainStyle, releaseHold, TOUCH_STYLE } from '@/game/pet/touchClips';
import { gentleClip, isTouchClip, isTouchReaction, planTouch, type TouchClip, type TouchLineKey, type TouchMoment, type TouchReaction, type TrickId } from '@/game/rules/touch';
import { gesturePat, lowStim, murmur, noteTrick, sayTouchLine, touchHaptic, touchSound } from '@/game/services/touch';
import { setReactionPlayer, type ReactionSource } from '@/game/services/touchPlayer';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { useStage } from './stageStore';
// b11 (Mallow's house): in its bed during a peek inside, a tap is the sleepy stir (it sleeps on)
import { peekOpen } from '@/features/house/peekStore';
import type { WorldDirector } from './WorldDirector';

type PointerLike = Pick<ThreeEvent<PointerEvent>, 'pointerId' | 'clientX' | 'clientY' | 'button' | 'timeStamp' | 'stopPropagation'> & { target: unknown };

export interface TouchInfo {
  /** The last gesture recognized (null before any): its kind, direction, speed, turns, and what it played. */
  last: { kind: string; dir: number; speed: number; turns: number; reaction: string | null; clip: string | null; source: string; at: number } | null;
  /** Gestures recognized this visit. */
  count: number;
  /** A finger is holding it now: 'hug', 'pull' or 'none'. */
  holding: 'hug' | 'pull' | 'none';
  /** The clip playing now (any clip). */
  clip: string | null;
  /** The rig's transforms are all numbers (a NaN would make the companion vanish). */
  sane: boolean;
}

export interface TouchBridge {
  down: (e: ThreeEvent<PointerEvent>) => void;
  move: (e: ThreeEvent<PointerEvent>) => void;
  up: (e: ThreeEvent<PointerEvent>) => void;
  /** Every frame, after the director's update (the held pose, the emitters). */
  update: (dt: number, reduced: boolean) => void;
  /** Every rig event (only `touch-…` ones are ours). */
  rigEvent: (name: string) => void;
  /** QA `gesture=<reaction>`; true when the key was ours. */
  qa: (key: string, value: string | undefined) => boolean;
  info: () => TouchInfo;
  /** Where the companion's body is on screen: centre (0..1, y down) and radius (CSS px). */
  petScreen: () => { x: number; y: number; r: number };
  /** Listen (the browser's cancel/lift/context menu) and take Try it; returns the undo. Run it in an effect. */
  install: () => () => void;
}

const TAU = Math.PI * 2;
const STAR_COLORS = [new THREE.Color('#ffe27a'), new THREE.Color('#fff6c8'), new THREE.Color('#ffd23f')];
const TRAIL_COLORS = [new THREE.Color('#cfefff'), new THREE.Color('#f0a0f6'), new THREE.Color('#88bcff'), new THREE.Color('#ffffff')];
const ZERO = new THREE.Vector3();
/** Reactions that start a flourish (the form's personality) and the moments that echo it. */
const START_EVENTS = new Set(['touch-spin', 'touch-jump', 'touch-squish', 'touch-dizzy', 'touch-giggle', 'touch-hearts', 'touch-boop', 'touch-content', 'touch-boing']);
const ECHO_EVENTS = new Set(['touch-land', 'touch-pop', 'touch-shake', 'touch-giggle-2']);

export function createTouchBridge(director: WorldDirector, camera: THREE.Camera): TouchBridge {
  const tracker = new GestureTracker();
  const frame: GestureFrame = { width: 390, height: 664, body: { x: 0, y: 0, r: 1 }, head: { x: 0, y: 0, r: 1 } };
  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const right = new THREE.Vector3();
  const vel = new THREE.Vector3();
  let holdMode: 'hug' | 'pull' | 'none' = 'none';
  let count = 0;
  let last: TouchInfo['last'] = null;
  /** The last touch clip's turns (a spin on a spin adds one). */
  let lastTurns = 0;
  /** Whether the finger down now may hug or pull it (decided when it lands: no per-frame checks). */
  let holdOk = false;
  /** When the finger landed, on the frame clock (the long press is timed while it is held). */
  let downAt = 0;
  // emitters (seconds left) and their clock
  let clock = 0;
  let starsLeft = 0;
  let trailLeft = 0;
  let trailAcc = 0;
  let reducedNow = false;

  const now = () => performance.now();
  /** An input event's own time (when the finger moved), or now. */
  const stamp = (e: { timeStamp?: number }) => (typeof e.timeStamp === 'number' && e.timeStamp > 0 ? e.timeStamp : now());
  const rig = () => director.pet;

  /** The companion's body and head on screen (CSS px), and the viewport. */
  function measure(): void {
    const W = window.innerWidth;
    const H = window.innerHeight;
    frame.width = W;
    frame.height = H;
    const ht = director.hitTarget;
    v.copy(ht.position).project(camera);
    frame.body.x = ((v.x + 1) / 2) * W;
    frame.body.y = ((1 - v.y) / 2) * H;
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    const R = 0.75 * ht.scale.x;
    v2.copy(ht.position).addScaledVector(right, R).project(camera);
    frame.body.r = Math.max(12, Math.hypot(((v2.x - v.x) / 2) * W, ((v2.y - v.y) / 2) * H));
    const pet = rig();
    pet.root.localToWorld(v.set(0, pet.faceY, 0)).project(camera);
    frame.head.x = ((v.x + 1) / 2) * W;
    frame.head.y = ((1 - v.y) / 2) * H;
    frame.head.r = Math.max(10, frame.body.r * 0.62);
  }

  function moment(): TouchMoment {
    const st = useStage.getState();
    const settings = useSettings.getState();
    const pet = rig();
    return {
      stage: pet.stage,
      hatched: useProgress.getState().hatched && st.override?.stage !== 0,
      asleep: usePet.getState().asleep || pet.getBase() === 'sleep',
      view: st.view,
      preview: !!st.override,
      gentle: prefersReducedMotion(settings.motion) || lowStim(),
    };
  }

  /** It can lean into a hug or stretch toward a finger: awake, hatched, up and about, nothing cinematic. */
  function canHold(): boolean {
    const st = useStage.getState();
    if (st.cinematic || st.view === 'studio' || st.view === 'hidden') return false;
    const m = moment();
    return m.hatched && m.stage > 0 && !m.asleep;
  }

  /** The tap, exactly as it always was: a breath on the hatch step, a wiggle for the seed, a wake, or a pat. */
  function tap(): void {
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return;
    const progress = useProgress.getState();
    if (!progress.hatched || st.override?.stage === 0) {
      // On the hatch step a tap is a breath toward hatching; on any other step the seed just wiggles back.
      if (st.view === 'onboarding' && st.hatchArmed) st.tapHatch();
      else director.play('tap');
      haptic('medium');
      return;
    }
    const pet = usePet.getState();
    if (pet.asleep || rig().getBase() === 'sleep') {
      // b11: someone looking in on Mallow asleep in its bed: a gentle stir and a mumble, never a wake
      if (peekOpen() && director.house.peekPlace === 'bed') {
        react('sleepy', { g: null, reaction: null, trick: null, care: false, line: 'sleepy', source: 'gesture', from: 'none' });
        haptic('light');
        return;
      }
      pet.setAsleep(false);
      director.play('wake');
    } else {
      director.play('tap');
      pet.care('pat');
      gameEvents.emit('care:done', { action: 'pat', rewarded: true });
    }
    haptic('light');
  }

  /** Let go of the held pose: at once when the next clip continues it, else easing back. */
  function endHold(snap: boolean): void {
    const r = rig().touch;
    if (snap) releaseHold(r);
    else r.tx = r.ty = r.ts = r.th = 0;
    holdMode = 'none';
  }

  interface PlayOptions {
    g: Gesture | null;
    reaction: TouchReaction | null;
    trick: TrickId | null;
    care: boolean;
    line: TouchLineKey | null;
    source: 'gesture' | ReactionSource;
    /** The finger let go from a hug or a pull (the clip continues that pose). */
    from: 'hug' | 'pull' | 'none';
  }

  function react(clip: TouchClip, o: PlayOptions): void {
    const pet = rig();
    const prev = pet.busy && isTouchClip(pet.clip) ? (pet.clip as TouchClip) : null;
    TOUCH_STYLE.after = prev ?? '';
    TOUCH_STYLE.bounce = pet.stage === 1 ? 1.3 : 1;
    TOUCH_STYLE.size = pet.height;
    const g = o.g;
    const dir: -1 | 1 = clip === 'spin-left' ? -1 : clip === 'spin-right' ? 1 : (g?.dir ?? 1);
    TOUCH_STYLE.dir = dir;
    let turns = clip === 'wobble' ? (g?.kind === 'flick' ? 2 : 1) : g?.kind === 'flick' ? spinTurns(g.speed) : 2;
    // a spin on a spin (the same way) keeps it going: one more turn, up to four
    if (prev && prev === clip && (clip === 'spin-left' || clip === 'spin-right')) turns = Math.min(4, Math.max(turns, lastTurns + 1));
    TOUCH_STYLE.turns = turns;
    const t = pet.touch;
    const gentleAmp = t.amp * (reducedNow ? 0.3 : 1);
    if (o.from === 'pull' && clip === 'boing') {
      TOUCH_STYLE.stretch = Math.max(0.05, t.s);
      TOUCH_STYLE.pullX = t.x;
      TOUCH_STYLE.pullY = t.y;
      TOUCH_STYLE.hold = 0;
      TOUCH_STYLE.amp = gentleAmp;
      endHold(true);
    } else if (o.from === 'hug' && clip === 'hug') {
      TOUCH_STYLE.hold = Math.max(0.05, t.h);
      TOUCH_STYLE.pullX = t.x;
      TOUCH_STYLE.pullY = t.y;
      TOUCH_STYLE.stretch = 0;
      TOUCH_STYLE.amp = gentleAmp;
      endHold(true);
    } else {
      const after = TOUCH_STYLE.after;
      plainStyle();
      TOUCH_STYLE.after = after;
      endHold(false);
    }
    // the sleepy stir plays while it sleeps (director.play would wake it)
    if (clip === 'sleepy') pet.play('sleepy');
    else director.play(clip);
    lastTurns = turns;
    last = { kind: g?.kind ?? o.source, dir: g?.dir ?? dir, speed: g ? +g.speed.toFixed(2) : 0, turns, reaction: o.reaction, clip, source: o.source, at: Date.now() };
    if (o.care) gesturePat();
    if (o.trick) noteTrick(o.trick, { announce: o.source === 'gesture' });
    if (o.line === 'sleepy') murmur();
    else if (o.line && o.source === 'gesture') sayTouchLine(o.line === 'spin' && turns >= 3 ? 'dizzy' : o.line);
  }

  function handle(g: Gesture | null, from: 'hug' | 'pull' | 'none'): void {
    const st = useStage.getState();
    if (!g || st.view === 'hidden' || st.cinematic) {
      endHold(false);
      return;
    }
    count += 1;
    const plan = planTouch(g.kind, g.dir, moment());
    if (!plan) {
      last = { kind: g.kind, dir: g.dir, speed: +g.speed.toFixed(2), turns: 0, reaction: null, clip: null, source: 'gesture', at: Date.now() };
      endHold(false);
      return;
    }
    if (plan.kind === 'tap') {
      last = { kind: g.kind, dir: g.dir, speed: 0, turns: 0, reaction: null, clip: 'tap', source: 'gesture', at: Date.now() };
      endHold(false);
      tap();
      return;
    }
    react(plan.clip, { g, reaction: plan.reaction, trick: plan.trick, care: plan.care, line: plan.line, source: 'gesture', from });
  }

  function finish(pointerId: number, x: number, y: number, t: number): void {
    if (!tracker.active || pointerId !== tracker.pointerId) return;
    const from = holdMode;
    const g = tracker.up(pointerId, x, y, t);
    handle(g, from);
  }

  function cancel(): void {
    if (!tracker.active) return;
    tracker.cancel();
    endHold(false);
  }

  // ---- R3F handlers on the hit target
  const down = (e: PointerLike) => {
    e.stopPropagation();
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return;
    if (tracker.active || (e.button !== undefined && e.button > 0)) return;
    measure();
    tracker.down(e.pointerId, e.clientX, e.clientY, stamp(e), frame);
    downAt = now();
    // (the Studio's drags orbit its camera; everywhere else the rest of the drag is ours)
    if (st.view !== 'studio') (e.target as { setPointerCapture?: (id: number) => void } | null)?.setPointerCapture?.(e.pointerId);
    holdOk = canHold();
    if (holdOk) director.wander.interrupt();
  };
  const move = (e: PointerLike) => {
    if (tracker.active) tracker.move(e.pointerId, e.clientX, e.clientY, stamp(e));
  };
  const up = (e: PointerLike) => {
    if (!tracker.active || e.pointerId !== tracker.pointerId) return;
    e.stopPropagation();
    finish(e.pointerId, e.clientX, e.clientY, stamp(e));
  };

  // ---- the browser's own: a pinch or a system gesture takes the pointer; a lift R3F didn't see still ends it
  const onCancel = (e: PointerEvent) => {
    if (tracker.active && e.pointerId === tracker.pointerId) cancel();
  };
  const onWindowUp = (e: PointerEvent) => finish(e.pointerId, e.clientX, e.clientY, stamp(e));
  const onHide = () => cancel();
  // a long press on a phone is a hug, not the browser's context menu
  const onContext = (e: Event) => {
    if (tracker.active) e.preventDefault();
  };

  // ---- Try it (the trick book) and QA: a reaction on whoever is showing
  const playFor = (r: TouchReaction, source: ReactionSource): boolean => {
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return false;
    const m = moment();
    const seed = !m.hatched || m.stage === 0;
    const clip: TouchClip = seed ? 'wobble' : m.asleep ? 'sleepy' : m.gentle ? gentleClip(r) : r;
    react(clip, { g: null, reaction: r, trick: null, care: false, line: m.asleep && !seed ? 'sleepy' : null, source, from: 'none' });
    return true;
  };

  // ---- per frame
  function update(dt: number, reduced: boolean): void {
    clock += dt;
    reducedNow = reduced;
    const pet = rig();
    const r = pet.touch;
    if (tracker.active) {
      const t = now();
      const holdable = holdOk && !useStage.getState().cinematic;
      if (holdable && tracker.holding(t - downAt)) {
        if (holdMode !== 'hug') {
          holdMode = 'hug';
          touchHaptic('touch-hold');
          director.wander.interrupt();
        }
      } else if (holdMode === 'hug') {
        holdMode = 'none';
      }
      const b = tracker.frame.body;
      const fx = Math.max(-1, Math.min(1, (tracker.x - b.x) / (b.r * 2)));
      const fy = Math.max(-1, Math.min(1, -(tracker.y - b.y) / (b.r * 2)));
      const out = Math.hypot(tracker.x - b.x, tracker.y - b.y) - b.r;
      r.amp = lowStim() && !reduced ? 0.3 : 1;
      if (holdMode === 'hug') {
        r.tx = fx;
        r.ty = fy;
        r.ts = 0;
        r.th = 1;
      } else if (holdable && tracker.moved && t - downAt > 140 && out > 0) {
        // dragged out past the body: it stretches toward the finger
        holdMode = 'pull';
        r.tx = fx;
        r.ty = fy;
        r.ts = Math.min(1, out / (b.r * 1.6));
        r.th = 0;
      } else if (holdMode === 'pull') {
        r.tx = fx;
        r.ty = fy;
        r.ts = 0;
      }
    }
    // dizzy stars circling its head, the Starbloom's sparkle trail (allocation-free; none when calm or still)
    const vfx = director.vfx;
    const quiet = reduced || lowStim();
    if (starsLeft > 0) {
      starsLeft -= dt;
      if (!quiet) {
        pet.bodyGroup.localToWorld(v.copy(pet.headTop));
        v.y += 0.14 * pet.root.scale.y;
        const R = (0.4 + 0.12 * Math.min(1, pet.stage / 3)) * pet.root.scale.x;
        for (let i = 0; i < 4; i += 1) {
          const a = clock * TAU * 1.15 + (i * TAU) / 4;
          v2.set(v.x + Math.cos(a) * R, v.y + Math.sin(a * 2) * 0.04, v.z + Math.sin(a) * R * 0.8);
          vfx.spark('sparkle', v2, ZERO, STAR_COLORS[i % STAR_COLORS.length]!, i % 2 ? 0.13 : 0.17, 0.24);
        }
      }
    }
    if (trailLeft > 0) {
      trailLeft -= dt;
      trailAcc += dt;
      if (!quiet && trailAcc >= 1 / 40) {
        trailAcc = 0;
        const P = pet.root.position;
        const h = pet.height * pet.root.scale.y;
        v2.set(P.x + (Math.random() - 0.5) * 0.7 * pet.root.scale.x, P.y + 0.15 + Math.random() * h * 0.7, P.z + (Math.random() - 0.5) * 0.4);
        vel.set(0, 0.25 + Math.random() * 0.2, 0);
        vfx.spark('sparkle', v2, vel, TRAIL_COLORS[(Math.random() * TRAIL_COLORS.length) | 0]!, 0.07 + Math.random() * 0.04, 0.55);
      }
    }
  }

  // ---- rig events: sounds, haptics, particles, the form's personality
  function head(out: THREE.Vector3, up = 0.85): THREE.Vector3 {
    const pet = rig();
    return pet.root.localToWorld(out.set(0, pet.height * up, 0));
  }

  function flourish(name: string): void {
    const pet = rig();
    const quiet = reducedNow || lowStim();
    const echo = ECHO_EVENTS.has(name);
    switch (pet.stage) {
      case 2:
        // the Budling's leaves flutter
        pet.kickAppendages(echo ? 2.2 : 3.4);
        if (!quiet && !echo) director.vfx.burst('leaf', head(v, 0.95), { count: 3, color: ['#4aa63e', '#6cbf4a', '#9ad66c'], speed: 1.1, up: 0.8, size: 0.08, life: 1.3, spread: 1.2 });
        break;
      case 3:
        // the Blossom sheds a few petals
        if (!quiet) director.vfx.burst('petal', head(v, 0.9), { count: echo ? 3 : 5, color: ['#fff6dc', '#f38d9a', '#a47bca', '#82d9f4', '#ffd63c'], speed: 1.3, up: 0.6, size: 0.1, life: 2.0, spread: 1.2 });
        break;
      case 4:
        // the Starbloom leaves a sparkle trail
        if (!echo) trailLeft = Math.max(trailLeft, 1.1);
        if (!quiet && echo) director.vfx.burst('sparkle', head(v, 0.6), { count: 6, color: ['#cfefff', '#f0a0f6', '#88bcff'], speed: 1.4, size: 0.09, life: 0.9 });
        break;
      case 5:
        // the Prism's crystals chime and catch the light
        if (!echo) touchSound('touch-chime');
        if (!quiet) director.vfx.burst('sparkle', head(v, 0.82), { count: echo ? 3 : 5, color: ['#ffdc84', '#f8b4a8', '#c6def6', '#ffffff', '#cfa8f4'], speed: 0.7, up: 0.5, size: 0.1, life: 0.8, spread: 0.8 });
        break;
      default:
        break;
    }
  }

  function rigEvent(name: string): void {
    if (!name.startsWith('touch-')) return;
    const pet = rig();
    const asleep = pet.getBase() === 'sleep';
    const quiet = reducedNow || lowStim();
    const vfx = director.vfx;
    if (name === 'touch-spin-end') {
      if (TOUCH_STYLE.turns >= 3) {
        starsLeft = 0.95;
        touchSound('touch-dizzy');
        touchHaptic('touch-dizzy');
      } else {
        touchSound('touch-spin-end');
      }
      return;
    }
    touchSound(name, asleep);
    touchHaptic(name);
    switch (name) {
      case 'touch-dizzy':
        starsLeft = 1.25;
        break;
      case 'touch-hearts':
        if (!quiet) vfx.burst('heart', head(v), { count: 7, color: ['#ff8fb0', '#ffb3c7', '#ff6f9a'], speed: 1.0, up: 1.3, gravity: 0.6, size: 0.16, life: 2.0, spread: 0.7 });
        break;
      case 'touch-content':
        if (!quiet) vfx.burst('note', head(v).add(v2.set(0.25, 0.1, 0)), { count: 3, color: ['#7a5ab8', '#4f8fd8', '#2f7a45'], speed: 0.45, up: 2, gravity: 0.2, size: 0.13, life: 2.2, spread: 0.5, drag: 0.6 });
        break;
      case 'touch-sleepy':
        if (!quiet) vfx.burst('z', head(v).add(v2.set(0.25, 0.1, 0)), { count: 1, color: '#e8eeff', speed: 0.35, up: 2, gravity: 0.25, size: 0.15, life: 2.4, spread: 0.4, drag: 0.5 });
        return;
      case 'touch-boop':
        if (!quiet) vfx.burst('sparkle', pet.root.localToWorld(v.set(0, pet.faceY + 0.18, 0.35)), { count: 4, color: ['#fff6c8', '#ffffff'], speed: 0.8, size: 0.08, life: 0.6 });
        break;
      case 'touch-giggle':
      case 'touch-giggle-2':
        pet.kickAppendages(2.6);
        break;
      case 'touch-wobble':
      case 'touch-gentle':
        return;
      default:
        break;
    }
    if (START_EVENTS.has(name) || ECHO_EVENTS.has(name)) flourish(name);
  }

  function qa(key: string, value: string | undefined): boolean {
    if (key !== 'gesture') return false;
    if (isTouchReaction(value)) playFor(value, 'qa');
    return true;
  }

  return {
    down: down as (e: ThreeEvent<PointerEvent>) => void,
    move: move as (e: ThreeEvent<PointerEvent>) => void,
    up: up as (e: ThreeEvent<PointerEvent>) => void,
    update,
    rigEvent,
    qa,
    info: () => {
      const pet = rig();
      const sane = [pet.yawGroup.rotation.y, pet.bodyGroup.rotation.x, pet.bodyGroup.rotation.z, pet.squashGroup.scale.y, pet.hopGroup.position.y].every(Number.isFinite);
      return { last: last && { ...last }, count, holding: holdMode, clip: pet.clip, sane };
    },
    petScreen: () => {
      measure();
      return { x: frame.body.x / frame.width, y: frame.body.y / frame.height, r: Math.round(frame.body.r) };
    },
    install: () => {
      window.addEventListener('contextmenu', onContext, true);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('pointerup', onWindowUp);
      window.addEventListener('blur', onHide);
      document.addEventListener('visibilitychange', onHide);
      const offPlayer = setReactionPlayer(playFor);
      return () => {
        offPlayer();
        cancel();
        window.removeEventListener('contextmenu', onContext, true);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('pointerup', onWindowUp);
        window.removeEventListener('blur', onHide);
        document.removeEventListener('visibilitychange', onHide);
      };
    },
  };
}
