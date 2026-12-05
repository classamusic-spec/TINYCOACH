/**
 * Splash — the first breath of the app (D-034, D-060; splash v3 look).
 *
 * - **Sky:** the same time-of-day sky the world wakes into (dawn, day, dusk or night by the local hour; index.html
 *   paints its first frame before any script loads, and this takes over pixel for pixel): a sun with soft light rays
 *   by day, a low sun at dawn and dusk, a moon, stars and fireflies at night; shaded clouds that drift at three depths;
 *   motes in the light; a vignette (splash/SplashArt.tsx, splash/looks.ts).
 * - **Hero:** the person's own companion in its current form (the Sprout for someone new) on a little floating
 *   island. Someone new sees it wake with a stretch; a returning companion bobs and blinks, or dozes if it's asleep in
 *   the world.
 * - **Progress:** a dewdrop fills with the same real signals the lift waits for (the app's code, the screen, the
 *   world). "Growing your garden…" appears only after 2.2 s.
 * - **Lift (unchanged rules, splash/lift.ts):** when the screen underneath really exists and, on 3D screens, the
 *   world has drawn or can't run (D-075); soft cap 4.5 s, hard cap 12 s; minimum 1400 ms on the first run, 350 ms for
 *   returning people; once per session; the app behind is inert while it shows; from the first frame of the lift it
 *   takes no taps.
 * - **Hand-off:** the clouds part, the sky opens and the companion flies to where the world's
 *   companion settles, then dissolves into it (820 ms; returning people 480 ms; reduced motion: a still composition
 *   and a 220 ms crossfade). Text and near clouds clear first, so nothing lingers over the app.
 *   Then everything unmounts: nothing runs after it lifts.
 * - **v4, a film's opening in the same time:** a slow camera push through the splash's life with per-layer parallax
 *   (near clouds fastest, far banks still); the sun or moon rises with a bloom and the rays swell with the title beat;
 *   once the letters land, one slow light streak crosses them. The hand-off is a fly-through: the clouds swell and part
 *   past the lens while the world's camera, waiting high in the clouds, starts its descent to the island on a first
 *   run (game/scene/introCamera.ts), so the two read as one shot; returning people get the same push in 480 ms and a
 *   settle into Home. Calm mode's low stimulation keeps v3's motion (no push, streak or fly-through: `tcs-lowstim`).
 * - All animation is CSS (transform and opacity, index.css "Splash v3"), so it stays smooth while the main thread
 *   loads the world.
 */
import { memo, useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useReducedMotion } from 'motion/react';
import { useLayer } from '@/design-system/layers';
import { companionAsleep } from '@/game/rules/care';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';
import { useWorldStatus } from './worldStatus';
import { EXIT_MS, liftDue, loadLevel, WAITING_HINT_MS } from './splash/lift';
import { SKIES, skyForHour, type SplashSky } from './splash/looks';
import { Dewdrop, Hero, Lockup, SkyLayers, type HeroMode } from './splash/SplashArt';

export { SKIES, skyForHour, type SplashSky } from './splash/looks';

type Phase = 'show' | 'leave' | 'gone';
type Mode = keyof typeof EXIT_MS;
type Vars = CSSProperties & Record<`--${string}`, string>;

function seenThisSession(): boolean {
  try {
    return !!sessionStorage.getItem('tc.splash.seen');
  } catch {
    return false;
  }
}

function markSplashSeen(): void {
  try {
    sessionStorage.setItem('tc.splash.seen', '1');
  } catch {
    /* private mode */
  }
}

/**
 * If the splash itself ever fails to render (its boundary in App.tsx calls this), nothing may stay half-up: the
 * boot sky goes, screens stop waiting for the lift (stageStore.splashUp), and it isn't tried again this session.
 * #root comes back to life on its own (the splash's layer unregisters as it unmounts).
 */
export function splashFailed(): void {
  document.getElementById('tc-boot')?.remove();
  useStage.getState().setSplashUp(false);
  markSplashSeen();
}

function returningPerson(): boolean {
  try {
    return !!(JSON.parse(localStorage.getItem('tc.profile.v1') ?? '{}') as { state?: { onboarded?: boolean } }).state?.onboarded;
  } catch {
    return false;
  }
}

/** The routed screen exists (its lazy code loaded) and isn't the loading spinner. */
function screenMounted(): boolean {
  if (typeof document === 'undefined') return true;
  if (document.querySelector('#root [aria-busy="true"]')) return false;
  return !!document.querySelector('#root main, #root .ls-root');
}

/**
 * Who stands on the island: someone new (or a child's session) meets the Sprout waking up; a returning person sees
 * their own companion's current form, asleep if it's asleep in the world right now.
 */
function heroFor(returning: boolean, reduce: boolean, timeZone: string): { stage: number; mode: HeroMode } {
  const child = typeof location !== 'undefined' && /^\/(little-sprouts|parent)/.test(location.pathname);
  const { hatched, stage } = useProgress.getState();
  if (!returning || child || !hatched) return { stage: 1, mode: reduce || returning ? 'awake' : 'wake' };
  const asleep = companionAsleep(usePet.getState(), useSettings.getState(), localHour(new Date(), timeZone), Date.now());
  return { stage: Math.min(5, Math.max(1, stage)), mode: asleep ? 'asleep' : 'awake' };
}

/**
 * On the intro card a first run's world camera waits high above the island (game/scene/introCamera.ts, same
 * conditions), so the seed is small and far below: the dive goes deeper and the companion dissolves on the way. Never
 * over the 2D seed of a world that can't run.
 */
function farBelow(first: boolean): boolean {
  const { view, onboardingProgress } = useStage.getState();
  return first && view === 'onboarding' && !(onboardingProgress! > 0) && !useWorldStatus.getState().failed;
}

/**
 * Where the hand-off lands. On screens that frame the companion in their free band (Home, Focus) the world's camera is
 * still settling when the splash lifts, so the hero aims at the framing the camera settles on: the middle of the band,
 * 56% down it, at the size SkyCompanion gives the 2D form (measured within ~10% of the 3D one). Elsewhere it dives
 * into the companion's head where the world shows it (the seed on the first run), shrinking as it goes in.
 */
function exitTarget(root: HTMLElement | null, deep: boolean): Vars {
  const { petScreen: pet, band, view } = useStage.getState();
  const w = window.innerWidth;
  const h = window.innerHeight;
  const box = root?.querySelector('.tcs-hero')?.getBoundingClientRect();
  const body = root?.querySelector('.tcs-body')?.getBoundingClientRect();
  if (!box || !body) return {};
  const framed = !!band && (view === 'home' || view === 'focus') && body.height > 0;
  const room = band ? band.bottom - band.top : 0;
  const s = framed ? Math.min(1.8, Math.max(0.6, Math.min(300, room * h * 0.62) / body.height)) : deep ? 0.3 : 0.55;
  // the point of the hero that should land: its middle when framed, its head otherwise
  const px = body.left + body.width / 2;
  const py = body.top + body.height * (framed ? 0.5 : 0.4);
  const tx = framed ? ((band.left + band.right) / 2) * w : pet.visible ? pet.x * w : w / 2;
  const ty = framed ? (band.top + room * 0.56) * h : pet.visible ? pet.y * h : h * 0.42;
  // the dive scales about the hero's centre (sizes here are on screen, so the scale stands), and moves inside the
  // stage that v4's push has scaled by k (paused at the lift), so the move is divided by it
  const cx = box.left + box.width / 2;
  const cy = box.top + box.height / 2;
  const stage = root?.querySelector<HTMLElement>('.tcs-stage');
  const sw = stage?.getBoundingClientRect().width ?? 0;
  const k = sw > 0 && stage!.offsetWidth > 0 ? sw / stage!.offsetWidth : 1;
  return { '--dx': `${Math.round((tx - cx - (px - cx) * s) / k)}px`, '--dy': `${Math.round((ty - cy - (py - cy) * s) / k)}px`, '--ds': s.toFixed(2) };
}

interface BodyProps {
  sky: SplashSky;
  mode: Mode;
  /** Calm mode's low stimulation: v3's motion, without v4's push, streak and fly-through. */
  low: boolean;
  /** The companion dives to a seed far below the waiting camera (farBelow). */
  deep: boolean;
  hero: { stage: number; mode: HeroMode };
  level: 0 | 1 | 2 | 3;
  waiting: boolean;
  leaving: boolean;
  target: Vars;
  rootRef: RefObject<HTMLDivElement | null>;
}

// The art re-renders only when its own inputs change (the lift check ticks every 100 ms).
const Sky = memo(SkyLayers);
const Stage = memo(function Stage({ sky, stage, heroMode }: { sky: SplashSky; stage: number; heroMode: HeroMode }) {
  return (
    <div className="tcs-stage">
      <Hero stage={stage} mode={heroMode} />
      <Lockup sky={sky} />
    </div>
  );
});

const SplashBody = memo(function SplashBody({ sky, mode, low, deep, hero, level, waiting, leaving, target, rootRef }: BodyProps) {
  return (
    <div
      ref={rootRef}
      role="status"
      aria-label="Loading Mallow Days"
      data-sky={sky}
      className={`tcs tcs-${mode}${low ? ' tcs-lowstim' : ''}${leaving ? ' tcs-leave' : ''}${deep ? ' tcs-deep' : ''}`}
      // From the first frame of the hand-off it takes no taps (audit: it swallowed taps while invisible).
      style={{ ...target, pointerEvents: leaving ? 'none' : 'auto' }}
    >
      {/* The boot sky's own layers (index.html sets these variables for this sky), so nothing shifts at the hand-over. */}
      <div className="tcs-l0 tcs-backdrop" style={{ background: `var(--tc-boot-bg,${SKIES[sky].sky})` }} />
      <Sky sky={sky} />
      <Stage sky={sky} stage={hero.stage} heroMode={hero.mode} />
      <div className="tcs-l0 tcs-vignette" />
      <Dewdrop level={level} waiting={waiting} sky={sky} />
    </div>
  );
});

export function SplashScreen() {
  // The app's motion setting, else the OS (the same rule as useReduceMotion in ExpeditionCard; importing that module
  // here would reshuffle the first-load chunks).
  const motionPref = useSettings((s) => s.motion);
  const osReduce = useReducedMotion();
  const reduce = motionPref === 'reduced' || (motionPref === 'system' && !!osReduce);
  // Calm mode's low stimulation (calm scope, `settings.calm.lowStim`; read loosely until that merges). It never changes
  // when the splash lifts (D-060): it only keeps the look to v3's motion.
  const low = useSettings((s) => !!(s as { calm?: { lowStim?: boolean } }).calm?.lowStim);
  const ready = useStage((s) => s.ready);
  const worldFailed = useWorldStatus((s) => s.failed);
  const view = useStage((s) => s.view);
  const timeZone = useSettings((s) => s.timeZone);
  const [phase, setPhase] = useState<Phase>(() => (seenThisSession() ? 'gone' : 'show'));
  const show = phase === 'show';
  const [returning] = useState(returningPerson);
  // index.html already chose the sky (same hour rule) before React loaded; keep it so nothing swaps.
  const [sky] = useState<SplashSky>(() => {
    const painted = typeof document !== 'undefined' ? document.documentElement.dataset.daypart : undefined;
    if (painted === 'dawn' || painted === 'day' || painted === 'dusk' || painted === 'night') return painted;
    // (b4 light) a first run opens on the day sky, like index.html: onboarding's world is a clear first morning
    return returning ? skyForHour(localHour(new Date(), timeZone)) : 'day';
  });
  const [hero] = useState(() => heroFor(returning, reduce, timeZone));
  const [booted, setBooted] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [target, setTarget] = useState<Vars>({});
  const [deep, setDeep] = useState(false);
  const startedAt = useRef(typeof performance !== 'undefined' ? performance.now() : 0);
  const rootRef = useRef<HTMLDivElement>(null);
  const mode: Mode = reduce ? 'calm' : returning ? 'quick' : 'full';

  // While the splash is up the app behind it is inert (no Tab into hidden onboarding buttons), and screens can
  // stage their entrance for the moment it lifts (stageStore.splashUp).
  useLayer(show, { modal: true });
  useEffect(() => {
    useStage.getState().setSplashUp(show);
  }, [show]);

  // The static boot sky in index.html hands over to this component (same pixels), and the dewdrop starts filling.
  useEffect(() => {
    document.getElementById('tc-boot')?.remove();
    setBooted(true);
  }, []);

  // Tick while showing: how long we've waited, and whether the routed screen exists yet (two checks in a row,
  // so a 3D screen has had time to announce its view before we decide it isn't one).
  useEffect(() => {
    if (!show) return;
    let streak = 0;
    const id = window.setInterval(() => {
      const t = performance.now() - startedAt.current;
      setElapsed(t);
      streak = screenMounted() ? streak + 1 : 0;
      setMounted(streak >= 2);
      if (t >= WAITING_HINT_MS) setWaiting(true);
    }, 100);
    return () => window.clearInterval(id);
  }, [show]);

  // A world that can't run (no WebGL, its code failed) won't draw: the static sky stands in, so don't wait for it.
  const worldDone = view === 'hidden' ? true : ready || worldFailed;

  useEffect(() => {
    if (!show || !liftDue({ elapsed, mounted, worldDone, returning, reduce })) return;
    const far = farBelow(!returning && !reduce && !low);
    setTarget(exitTarget(rootRef.current, far));
    setDeep(far);
    setPhase('leave');
    markSplashSeen();
  }, [show, elapsed, mounted, worldDone, returning, reduce, low]);

  // The hand-off plays out, then everything unmounts.
  useEffect(() => {
    if (phase !== 'leave') return;
    const id = window.setTimeout(() => setPhase('gone'), EXIT_MS[mode] + 40);
    return () => window.clearTimeout(id);
  }, [phase, mode]);

  if (typeof document === 'undefined' || phase === 'gone') return null;
  // Portaled outside #root: #root is inert while it shows (layers.ts).
  return createPortal(
    <SplashBody
      sky={sky}
      mode={mode}
      low={low && !reduce}
      deep={deep}
      hero={hero}
      level={loadLevel(booted, mounted, worldDone)}
      waiting={waiting}
      leaving={phase === 'leave'}
      target={target}
      rootRef={rootRef}
    />,
    document.body,
  );
}
