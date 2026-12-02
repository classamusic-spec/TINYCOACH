/**
 * Gestures on the 2D companion (touch scope): when the 3D world can't run, the companion on the static sky
 * (SkyCompanion, D-082) answers the same gestures as the 3D one, with the same recognizer (game/pet/gestures.ts), the
 * same plan (rules/touch.ts) and the same care, trick book, lines, haptics and sounds (game/services/touch.ts). Its
 * reactions are CSS transform motion on the portrait (the Web Animations API, no stylesheet), with small drawn hearts,
 * stars and notes; a long press leans it toward the finger and a pull stretches it, live.
 *
 * A plain tap stays SkyCompanion's own click (pat, wake, the hatch breath), so keyboards and screen readers work as
 * before; a double tap's second tap is taken over (a boop instead of a second pat), and so is the click a mouse sends
 * after a drag. Reduced motion and Calm's low stimulation: a soft fade instead of motion, no particles. Loaded only
 * when the 2D companion shows (SkyCompanion's `useSkyTouch`), never in the first load.
 */
import { GestureTracker, spinTurns, type Gesture, type GestureFrame } from '@/game/pet/gestures';
import { gentleClip, planTouch, type TouchClip, type TouchMoment, type TouchReaction } from '@/game/rules/touch';
import { gesturePat, lowStim, murmur, noteTrick, sayTouchLine, touchHaptic, touchSound } from '@/game/services/touch';
import { setReactionPlayer } from '@/game/services/touchPlayer';
import { useStage } from '@/game/scene/stageStore';
import { useProgress } from '@/stores/progressStore';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';

type Frames = Keyframe[];

const SPIN_EASE = 'cubic-bezier(0.2, 0.7, 0.3, 1)';

/** A reaction as transform keyframes on the portrait (feet as the origin), its length, its sound/haptic moments. */
function motion(clip: TouchClip, o: { turns: number; dir: number; held: string | null }): { frames: Frames; ms: number; easing?: string; events: [number, string][] } {
  const d = o.dir;
  const from = o.held ?? 'none';
  switch (clip) {
    case 'spin-left':
    case 'spin-right': {
      const deg = 360 * o.turns * (clip === 'spin-left' ? -1 : 1);
      const dizzy = o.turns >= 3;
      const frames: Frames = [
        { transform: 'perspective(600px) rotateY(0deg) scale(1, 1)', offset: 0 },
        { transform: 'perspective(600px) rotateY(0deg) scale(1.06, 0.9)', offset: 0.08 },
        { transform: `perspective(600px) rotateY(${deg * 0.55}deg) translateY(-4%) scale(1, 1.04)`, offset: 0.3, easing: SPIN_EASE },
        { transform: `perspective(600px) rotateY(${deg}deg) scale(1, 1)`, offset: 0.62 },
      ];
      if (dizzy) {
        frames.push(
          { transform: `perspective(600px) rotateY(${deg}deg) rotate(9deg)`, offset: 0.72 },
          { transform: `perspective(600px) rotateY(${deg}deg) rotate(-7deg)`, offset: 0.82 },
          { transform: `perspective(600px) rotateY(${deg}deg) rotate(4deg)`, offset: 0.91 },
        );
      } else {
        frames.push({ transform: `perspective(600px) rotateY(${deg}deg) translateY(-5%) scale(0.97, 1.04)`, offset: 0.8 });
      }
      frames.push({ transform: `perspective(600px) rotateY(${deg}deg) scale(1, 1)`, offset: 1 });
      return { frames, ms: dizzy ? 1600 : 1100, events: [[0, 'touch-spin'], [0.62, 'touch-spin-end']] };
    }
    case 'jump':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: 'scale(1.12, 0.84)', offset: 0.14 },
          { transform: 'translateY(-34%) scale(0.93, 1.12)', offset: 0.38 },
          { transform: 'translateY(-38%) scale(1, 1)', offset: 0.46 },
          { transform: 'translateY(0) scale(1.16, 0.82)', offset: 0.66 },
          { transform: 'translateY(-6%) scale(0.98, 1.03)', offset: 0.82 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1300,
        events: [[0.02, 'touch-jump'], [0.66, 'touch-land']],
      };
    case 'squish':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: 'scale(1.42, 0.54)', offset: 0.08 },
          { transform: 'scale(1.38, 0.57)', offset: 0.3 },
          { transform: 'scale(1.42, 0.54)', offset: 0.5 },
          { transform: 'translateY(-7%) scale(0.86, 1.26)', offset: 0.62 },
          { transform: 'scale(1.08, 0.92)', offset: 0.74 },
          { transform: 'scale(0.97, 1.03)', offset: 0.86 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1500,
        events: [[0, 'touch-squish'], [0.5, 'touch-pop']],
      };
    case 'dizzy':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: `rotate(${9 * d}deg) translateX(${3 * d}%)`, offset: 0.16 },
          { transform: `rotate(${-9 * d}deg) translate(${-3 * d}%, 2%)`, offset: 0.34 },
          { transform: `rotate(${8 * d}deg) translateX(${3 * d}%)`, offset: 0.52 },
          { transform: `rotate(${-7 * d}deg) translate(${-2 * d}%, 1%)`, offset: 0.68 },
          { transform: 'rotate(3deg)', offset: 0.8 },
          { transform: 'rotate(-4deg)', offset: 0.86 },
          { transform: 'rotate(2deg)', offset: 0.92 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1600,
        events: [[0.02, 'touch-dizzy'], [0.8, 'touch-shake']],
      };
    case 'giggle': {
      const frames: Frames = [{ transform: 'none', offset: 0 }];
      for (let i = 1; i < 10; i += 1) frames.push({ transform: `rotate(${(i % 2 ? 7 : -7) * (1 - i / 12)}deg) scale(${i % 2 ? 1.03 : 0.98}, ${i % 2 ? 0.97 : 1.02})`, offset: i / 10 });
      frames.push({ transform: 'none', offset: 1 });
      return { frames, ms: 1400, events: [[0, 'touch-giggle'], [0.42, 'touch-giggle-2']] };
    }
    case 'hug':
      return {
        frames: [
          { transform: from, offset: 0 },
          { transform: 'scale(1.05, 0.94)', offset: 0.22 },
          { transform: 'scale(1, 1)', offset: 0.48 },
          { transform: 'translateY(-6%) scale(0.97, 1.04)', offset: 0.7 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1400,
        events: [[0.08, 'touch-hearts']],
      };
    case 'boop':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: 'translateY(2%) rotate(-4deg) scale(1.05, 0.95)', offset: 0.12 },
          { transform: 'rotate(3deg) scale(0.98, 1.03)', offset: 0.3 },
          { transform: 'rotate(-2deg)', offset: 0.46 },
          { transform: 'rotate(1deg)', offset: 0.62 },
          { transform: 'none', offset: 1 },
        ],
        ms: 900,
        events: [[0, 'touch-boop']],
      };
    case 'content':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: `rotate(${-4 * d}deg)`, offset: 0.25 },
          { transform: `rotate(${3 * d}deg) scale(1.01, 0.99)`, offset: 0.55 },
          { transform: `rotate(${-2 * d}deg)`, offset: 0.8 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1600,
        easing: 'ease-in-out',
        events: [[0.1, 'touch-content']],
      };
    case 'boing':
      return {
        frames: [
          { transform: o.held ?? 'scale(0.94, 1.22)', offset: 0 },
          { transform: 'scale(1.16, 0.82)', offset: 0.16 },
          { transform: 'scale(0.93, 1.1)', offset: 0.32 },
          { transform: 'scale(1.05, 0.95)', offset: 0.48 },
          { transform: 'scale(0.98, 1.02)', offset: 0.66 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1300,
        events: [[0, 'touch-boing']],
      };
    case 'sleepy':
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: 'rotate(-3deg) scale(1.01, 0.99)', offset: 0.4 },
          { transform: 'none', offset: 1 },
        ],
        ms: 1400,
        easing: 'ease-in-out',
        events: [[0.22, 'touch-sleepy']],
      };
    case 'wobble': {
      const a = o.turns >= 2 ? 16 : 10;
      return {
        frames: [
          { transform: 'none', offset: 0 },
          { transform: `rotate(${a * d}deg)`, offset: 0.2 },
          { transform: `rotate(${-a * 0.6 * d}deg)`, offset: 0.45 },
          { transform: `rotate(${a * 0.3 * d}deg)`, offset: 0.7 },
          { transform: 'none', offset: 1 },
        ],
        ms: 950,
        events: [[0, 'touch-wobble']],
      };
    }
    default:
      // the gentle ones (reduced motion, low stimulation): a soft fade, no motion
      return {
        frames: [
          { opacity: 1, offset: 0 },
          { opacity: 0.8, offset: 0.45 },
          { opacity: 1, offset: 1 },
        ],
        ms: 900,
        easing: 'ease-in-out',
        events: [[0.05, 'touch-gentle']],
      };
  }
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const HEART = 'M12 21C8 17.6 3 14 3 8.9 3 6.1 5.2 4 7.8 4c1.7 0 3.2.9 4.2 2.3C13 4.9 14.5 4 16.2 4 18.8 4 21 6.1 21 8.9 21 14 16 17.6 12 21Z';
const STAR = 'M12 2.6l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.6l-5.7 3.2 1.4-6.3-4.8-4.3 6.4-.7Z';
const NOTE = 'M9 18.5a3 3 0 1 1-2-2.8V5l10-2v11.5a3 3 0 1 1-2-2.8V6.6l-6 1.2v10.7Z';

/** A small drawn particle (heart, star, note) on the portrait, floating its way and fading; removed when done. */
function particle(host: HTMLElement, d: string, fill: string, x: number, y: number, frames: Frames, ms: number, delay = 0): void {
  if (typeof host.animate !== 'function') return;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = `position:absolute;left:${x}%;top:${y}%;width:16%;height:16%;pointer-events:none;overflow:visible;opacity:0`;
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', d);
  p.setAttribute('fill', fill);
  p.setAttribute('stroke', '#244b3a');
  p.setAttribute('stroke-width', '1.6');
  p.setAttribute('stroke-linejoin', 'round');
  svg.appendChild(p);
  host.appendChild(svg);
  const a = svg.animate(frames, { duration: ms, delay, easing: 'ease-out', fill: 'both' });
  a.onfinish = () => svg.remove();
  a.oncancel = () => svg.remove();
}

/** Attach to the 2D companion's button. Returns the detach. */
export function attachSkyTouch(el: HTMLElement): () => void {
  const tracker = new GestureTracker();
  const frame: GestureFrame = { width: 390, height: 664, body: { x: 0, y: 0, r: 1 }, head: { x: 0, y: 0, r: 1 } };
  let swallowClick = false;
  let swallowTimer = 0;
  let holdMode: 'hug' | 'pull' | 'none' = 'none';
  let holdTimer = 0;
  let current: Animation | null = null;
  let lastTurns = 0;
  let lastClip: TouchClip | null = null;
  let lastAt = 0;
  el.style.touchAction = 'none';
  el.style.setProperty('-webkit-touch-callout', 'none');
  el.style.userSelect = 'none';

  const quiet = () => {
    const s = useSettings.getState();
    return prefersReducedMotion(s.motion) || lowStim();
  };
  const moment = (): TouchMoment => {
    const st = useStage.getState();
    const stage = Number(el.dataset.stage ?? '1');
    return {
      stage,
      hatched: useProgress.getState().hatched && st.override?.stage !== 0,
      asleep: el.dataset.asleep === 'true',
      view: st.view,
      preview: !!st.override,
      gentle: quiet(),
    };
  };
  const measure = () => {
    const r = el.getBoundingClientRect();
    frame.width = window.innerWidth;
    frame.height = window.innerHeight;
    frame.body.x = r.left + r.width / 2;
    frame.body.y = r.top + r.height / 2;
    frame.body.r = Math.max(24, r.width * 0.42);
    frame.head.x = frame.body.x;
    frame.head.y = r.top + r.height * 0.4;
    frame.head.r = Math.max(16, r.width * 0.3);
  };

  /** The held pose, live: a hug leans toward the finger; a pull stretches toward it. */
  const holdTransform = (): string | null => {
    if (holdMode === 'none' || quiet()) return null;
    const b = frame.body;
    const fx = Math.max(-1, Math.min(1, (tracker.x - b.x) / (b.r * 2)));
    if (holdMode === 'hug') return `rotate(${(fx * 6).toFixed(2)}deg) scale(1.03, 0.96)`;
    const out = Math.max(0, Math.hypot(tracker.x - b.x, tracker.y - b.y) - b.r);
    const s = Math.min(1, out / (b.r * 1.6));
    return `rotate(${(fx * 10 * s).toFixed(2)}deg) scale(${(1 - 0.08 * s).toFixed(3)}, ${(1 + 0.26 * s).toFixed(3)})`;
  };
  const applyHold = () => {
    const t = holdTransform();
    el.style.transform = t ?? '';
  };

  /** Hearts, stars and notes start beside the head, not above it (on a short phone the speech chip sits over the crown). */
  function sparkle(clip: TouchClip): void {
    if (quiet()) return;
    if (clip === 'hug') {
      for (let i = 0; i < 5; i += 1) {
        const x = 10 + i * 17;
        particle(el, HEART, i % 2 ? '#ffb3c7' : '#ff8fb0', x, 34 + (i % 2) * 8, [{ opacity: 0, transform: 'translateY(0) scale(0.6)' }, { opacity: 1, transform: 'translateY(-40%) scale(1)', offset: 0.25 }, { opacity: 0, transform: `translate(${(i - 2) * 40}%, -170%) scale(0.9)` }], 1500, 120 + i * 90);
      }
    } else if (clip === 'dizzy' || clip === 'spin-left' || clip === 'spin-right') {
      for (let i = 0; i < 4; i += 1) {
        const frames: Frames = [];
        for (let k = 0; k <= 8; k += 1) {
          const a = ((k / 8) * 2 + i / 4) * Math.PI * 2;
          frames.push({ opacity: k === 0 || k === 8 ? 0 : 1, transform: `translate(${(Math.cos(a) * 190).toFixed(0)}%, ${(Math.sin(a) * 50).toFixed(0)}%)` });
        }
        particle(el, STAR, i % 2 ? '#fff6c8' : '#ffe27a', 42, 28, frames, 1300, clip === 'dizzy' ? 40 : 1000);
      }
    } else if (clip === 'content') {
      for (let i = 0; i < 3; i += 1) {
        particle(el, NOTE, ['#7a5ab8', '#4f8fd8', '#2f7a45'][i]!, 66 + i * 6, 36, [{ opacity: 0, transform: 'translate(0, 0)' }, { opacity: 1, transform: 'translate(20%, -60%)', offset: 0.3 }, { opacity: 0, transform: 'translate(60%, -220%)' }], 1800, 200 + i * 350);
      }
    }
  }

  function play(clip: TouchClip, o: { g: Gesture | null; reaction: TouchReaction | null; dir: number; turns: number; from: 'hug' | 'pull' | 'none' }): void {
    const held = o.from !== 'none' ? (el.style.transform || null) : null;
    el.style.transform = '';
    current?.cancel();
    const m = motion(clip, { turns: o.turns, dir: o.dir, held });
    el.style.transformOrigin = '50% 88%';
    // (no Web Animations here: the sounds, haptics and everything around the reaction still happen)
    current = typeof el.animate === 'function' ? el.animate(m.frames, { duration: m.ms, easing: m.easing ?? 'ease-out' }) : null;
    for (const [at, name] of m.events) {
      window.setTimeout(() => {
        if (name === 'touch-spin-end') touchSound(o.turns >= 3 ? 'touch-dizzy' : 'touch-spin-end');
        else touchSound(name, clip === 'sleepy');
        touchHaptic(name);
      }, at * m.ms);
    }
    sparkle(clip);
    el.dataset.reaction = clip;
    lastClip = clip;
    lastAt = performance.now();
    lastTurns = o.turns;
  }

  /** Play what the gesture asks for; true when a reaction played (false: it was a plain tap after all, or nothing). */
  function react(g: Gesture, from: 'hug' | 'pull' | 'none'): boolean {
    el.dataset.gesture = g.kind;
    const plan = planTouch(g.kind, g.dir, moment());
    if (!plan) return false;
    if (plan.kind === 'tap') return false; // SkyCompanion's own click pats, wakes or breathes, as before
    let turns = g.kind === 'flick' ? spinTurns(g.speed) : clip2turns(plan.clip, g);
    const spinning = lastClip === plan.clip && performance.now() - lastAt < 1100;
    if (spinning && (plan.clip === 'spin-left' || plan.clip === 'spin-right')) turns = Math.min(4, Math.max(turns, lastTurns + 1));
    play(plan.clip, { g, reaction: plan.reaction, dir: g.dir, turns, from });
    if (plan.care) gesturePat();
    if (plan.trick) noteTrick(plan.trick);
    if (plan.line === 'sleepy') murmur();
    else if (plan.line) sayTouchLine(plan.line === 'spin' && turns >= 3 ? 'dizzy' : plan.line);
    return true;
  }

  const clip2turns = (clip: TouchClip, g: Gesture) => (clip === 'wobble' && g.kind === 'flick' ? 2 : 1);

  // ---- pointer handling on the portrait (only a finger that lands on it starts a gesture)
  const onDown = (e: PointerEvent) => {
    if (tracker.active || e.button > 0) return;
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return;
    window.clearTimeout(swallowTimer);
    swallowClick = false;
    measure();
    tracker.down(e.pointerId, e.clientX, e.clientY, e.timeStamp || performance.now(), frame);
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      /* not capturable */
    }
    const m = moment();
    const holdable = m.hatched && m.stage > 0 && !m.asleep;
    const downAt = performance.now();
    window.clearInterval(holdTimer);
    holdTimer = window.setInterval(() => {
      if (!tracker.active) return window.clearInterval(holdTimer);
      if (holdable && tracker.holding(performance.now() - downAt)) {
        if (holdMode !== 'hug') touchHaptic('touch-hold');
        holdMode = 'hug';
      } else if (holdable && tracker.moved && performance.now() - downAt > 140 && Math.hypot(tracker.x - frame.body.x, tracker.y - frame.body.y) > frame.body.r) {
        holdMode = 'pull';
      } else if (holdMode === 'hug') {
        holdMode = 'none';
      }
      applyHold();
    }, 50);
  };
  const onMove = (e: PointerEvent) => {
    if (tracker.active) tracker.move(e.pointerId, e.clientX, e.clientY, e.timeStamp || performance.now());
  };
  const onUp = (e: PointerEvent) => {
    if (!tracker.active || e.pointerId !== tracker.pointerId) return;
    window.clearInterval(holdTimer);
    const from = holdMode;
    holdMode = 'none';
    const moved = tracker.moved;
    const g = tracker.up(e.pointerId, e.clientX, e.clientY, e.timeStamp || performance.now());
    if (g?.kind === 'tap') el.dataset.gesture = 'tap';
    const played = !!g && g.kind !== 'tap' && react(g, from);
    // the click a mouse sends after a drag, or after a double tap's boop, belongs to the gesture, not to a pat (a
    // double tap on the seed or a sleeping companion is two taps: its click still breathes or wakes, as before)
    if (moved || played) {
      swallowClick = true;
      swallowTimer = window.setTimeout(() => (swallowClick = false), 450);
    }
    el.style.transform = '';
  };
  const onCancel = (e: PointerEvent) => {
    if (tracker.active && e.pointerId === tracker.pointerId) {
      tracker.cancel();
      window.clearInterval(holdTimer);
      holdMode = 'none';
      el.style.transform = '';
    }
  };
  const onClick = (e: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  };
  const onContext = (e: Event) => e.preventDefault();

  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  el.addEventListener('click', onClick, true);
  el.addEventListener('contextmenu', onContext);

  // Try it (the trick book): the same reactions on the 2D companion
  const offPlayer = setReactionPlayer((r) => {
    const st = useStage.getState();
    if (st.view === 'hidden' || st.cinematic) return false;
    const m = moment();
    const seed = !m.hatched || m.stage === 0;
    const clip: TouchClip = seed ? 'wobble' : m.asleep ? 'sleepy' : m.gentle ? gentleClip(r) : r;
    play(clip, { g: null, reaction: r, dir: 1, turns: 2, from: 'none' });
    if (clip === 'sleepy') murmur();
    return true;
  });

  return () => {
    offPlayer();
    window.clearInterval(holdTimer);
    window.clearTimeout(swallowTimer);
    current?.cancel();
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('click', onClick, true);
    el.removeEventListener('contextmenu', onContext);
  };
}
