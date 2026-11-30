/**
 * Splash — the first breath of the app (D-034, reworked after the 2026-11-29 audit).
 *
 * - The sky matches the world it reveals: dawn, day, dusk or night from the same local hour the island uses
 *   (index.html paints the same sky before any script loads, so there's no plain cream first frame).
 * - It lifts only when the screen underneath is really there: the route's code has loaded and, on 3D screens,
 *   the world has drawn a frame. A slow world still lifts at SOFT_MAX_MS once the screen exists; HARD_MAX_MS is
 *   the last resort.
 * - First run: a short minimum so the logo can land. Returning launches (already onboarded) lift as soon as
 *   the world is ready.
 * - The lift is a 450 ms exit: the logo shrinks toward the companion while the sky fades and grows slightly.
 *   From the first frame of the exit it no longer takes taps, and while it's up the app behind is inert.
 * - Reduced motion: no clouds or drift, a quick fade.
 * - A world that can't run (no WebGL, its chunk failed: worldStatus.ts) counts as done; the static sky
 *   (WorldSky) is what the splash lifts onto, as it is on a slow network while the world is still loading.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { LogoMark, Wordmark } from '@/design-system/BrandLogo';
import { useLayer } from '@/design-system/layers';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { dayPartForHour, localHour } from '@/utils/time';
import { useWorldStatus } from './worldStatus';

const FIRST_RUN_MIN_MS = 1400;
const RETURNING_MIN_MS = 350;
const SOFT_MAX_MS = 4500;
const HARD_MAX_MS = 12000;
/** "Growing your garden…" only appears if we're still waiting this long. */
const WAITING_HINT_MS = 2200;

export type SplashSky = 'dawn' | 'day' | 'dusk' | 'night';

/** Sky gradient, glow and text tone per time of day (kept in step with index.html's boot sky). */
export const SKIES: Record<SplashSky, { sky: string; glow: string; text: 'light' | 'brand'; cloud: string; cloudAlpha: number }> = {
  dawn: {
    sky: 'linear-gradient(180deg,#f3c6b6 0%,#fde1cd 36%,#fff1da 68%,#e8f3cb 100%)',
    glow: 'radial-gradient(circle, rgba(255,214,170,0.8) 0%, rgba(255,214,170,0) 60%)',
    text: 'brand',
    cloud: '#ffffff',
    cloudAlpha: 0.75,
  },
  day: {
    sky: 'linear-gradient(180deg,#b9e2fb 0%,#dff2fb 34%,#fff1da 68%,#e4f4cc 100%)',
    glow: 'radial-gradient(circle, rgba(255,236,170,0.85) 0%, rgba(255,236,170,0) 60%)',
    text: 'brand',
    cloud: '#ffffff',
    cloudAlpha: 0.85,
  },
  dusk: {
    sky: 'linear-gradient(180deg,#8f9fe3 0%,#e5a9b9 40%,#ffd3a3 72%,#f2e3b9 100%)',
    glow: 'radial-gradient(circle, rgba(255,200,160,0.7) 0%, rgba(255,200,160,0) 60%)',
    text: 'brand',
    cloud: '#fff3ee',
    cloudAlpha: 0.6,
  },
  night: {
    sky: 'linear-gradient(180deg,#121735 0%,#2a2458 48%,#4a3768 78%,#3a2f5c 100%)',
    glow: 'radial-gradient(circle, rgba(196,180,255,0.35) 0%, rgba(196,180,255,0) 60%)',
    text: 'light',
    cloud: '#8f86c9',
    cloudAlpha: 0.18,
  },
};

export function skyForHour(hour: number): SplashSky {
  const part = dayPartForHour(hour);
  if (part === 'dawn') return 'dawn';
  if (part === 'evening') return 'dusk';
  if (part === 'night') return 'night';
  return 'day';
}

function Star({ x, y, s, d }: { x: string; y: string; s: number; d: number }) {
  return (
    <svg width={s} height={s} viewBox="0 0 20 20" className="tc-twinkle absolute" style={{ left: x, top: y, animationDelay: `${d}s` }} aria-hidden>
      <path d="M10 0 Q11.2 8.8 20 10 Q11.2 11.2 10 20 Q8.8 11.2 0 10 Q8.8 8.8 10 0Z" fill="currentColor" />
    </svg>
  );
}

function Cloud({ top, scale, delay, duration, opacity, color }: { top: string; scale: number; delay: number; duration: number; opacity: number; color: string }) {
  return (
    <div className="absolute left-1/2" style={{ top, opacity, animation: `tc-drift ${duration}s ease-in-out ${delay}s infinite alternate` }} aria-hidden>
      <div className="relative" style={{ transform: `translateX(-50%) scale(${scale})`, color }}>
        <div className="absolute -top-6 left-6 size-16 rounded-full bg-current" />
        <div className="absolute -top-10 left-16 size-20 rounded-full bg-current" />
        <div className="absolute -top-5 left-32 size-14 rounded-full bg-current" />
        <div className="h-10 w-48 rounded-full bg-current" />
      </div>
    </div>
  );
}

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

function SplashBody({ sky, reduce, waiting }: { sky: SplashSky; reduce: boolean; waiting: boolean }) {
  // From the first frame of the exit the splash stops taking taps (audit: it swallowed taps while invisible).
  const present = useIsPresent();
  const look = SKIES[sky];
  const petScreen = useStage((s) => s.petScreen);
  const ref = useRef<HTMLDivElement>(null);
  // Where the logo drifts as it leaves: toward the companion when the world knows where it is.
  const target = petScreen.visible ? { x: (petScreen.x - 0.5) * 100, y: (petScreen.y - 0.42) * 100 } : { x: 0, y: 6 };
  return (
    <motion.div
      ref={ref}
      key="splash"
      role="status"
      aria-label="Loading Tiny Coach"
      className="fixed inset-0 z-[100] overflow-hidden"
      style={{ background: look.sky, pointerEvents: present ? 'auto' : 'none' }}
      initial={{ opacity: 1 }}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.2 } }
          : { opacity: 0, scale: 1.04, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }
      }
    >
      <div className="absolute top-[18%] left-1/2 size-[min(120vw,720px)] -translate-x-1/2 rounded-full" style={{ background: look.glow }} aria-hidden />
      {!reduce && (
        <>
          <Cloud top="12%" scale={1.1} delay={0} duration={9} opacity={look.cloudAlpha} color={look.cloud} />
          <Cloud top="23%" scale={0.62} delay={1.5} duration={11} opacity={look.cloudAlpha * 0.85} color={look.cloud} />
          <Cloud top="80%" scale={1.4} delay={0.8} duration={13} opacity={look.cloudAlpha} color={look.cloud} />
        </>
      )}
      <div className={look.text === 'light' ? 'text-[#f3eaff]' : 'text-white'}>
        <Star x="14%" y="22%" s={18} d={0} />
        <Star x="82%" y="18%" s={14} d={0.6} />
        <Star x="82%" y="70%" s={20} d={1.1} />
        <Star x="20%" y="66%" s={12} d={0.3} />
        <Star x="50%" y="10%" s={10} d={0.9} />
      </div>

      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6">
        <motion.div
          initial={reduce ? { opacity: 0 } : { scale: 0.35, y: 30, rotate: -10, opacity: 0 }}
          animate={reduce ? { opacity: 1 } : { scale: 1, y: 0, rotate: 0, opacity: 1 }}
          exit={
            reduce
              ? { opacity: 0, transition: { duration: 0.2 } }
              : { scale: 0.4, x: `${target.x}vw`, y: `${target.y}vh`, opacity: 0, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }
          }
          transition={{ type: 'spring', stiffness: 260, damping: 14, mass: 0.9 }}
        >
          <motion.div animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}>
            <span className="lg:hidden">
              <LogoMark size={152} animated={!reduce} />
            </span>
            <span className="hidden lg:block">
              <LogoMark size={184} animated={!reduce} />
            </span>
          </motion.div>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6, transition: { duration: 0.2 } }}
          transition={{ delay: reduce ? 0 : 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className="lg:hidden">
            <Wordmark size={48} tone={look.text} />
          </span>
          <span className="hidden lg:block">
            <Wordmark size={60} tone={look.text} />
          </span>
        </motion.div>
        <motion.p
          className="font-display text-lg font-medium"
          style={{ color: look.text === 'light' ? '#e3dcff' : '#4f6455' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
          transition={{ delay: reduce ? 0 : 0.7, duration: 0.6 }}
        >
          Small steps. Big growth.
        </motion.p>
      </div>

      <motion.div
        className="absolute inset-x-0 bottom-[max(36px,calc(var(--safe-bottom)+24px))] flex flex-col items-center gap-2"
        initial={{ opacity: 0 }}
        animate={{ opacity: waiting ? 1 : 0 }}
        exit={{ opacity: 0, transition: { duration: 0.12 } }}
        transition={{ duration: 0.4 }}
        aria-hidden
      >
        <div className="flex gap-1.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="size-2.5 rounded-full"
              style={{
                background: look.text === 'light' ? '#cbb8ff' : '#5f9e3c',
                animation: reduce ? undefined : `tc-bounce-dot 1.1s ease-in-out ${i * 0.15}s infinite`,
              }}
            />
          ))}
        </div>
        <span className="text-sm font-semibold" style={{ color: look.text === 'light' ? '#cfc4f2' : '#4f6455' }}>
          Growing your garden…
        </span>
      </motion.div>
    </motion.div>
  );
}

export function SplashScreen() {
  const reduce = !!useReducedMotion();
  const ready = useStage((s) => s.ready);
  const worldFailed = useWorldStatus((s) => s.failed);
  const view = useStage((s) => s.view);
  const timeZone = useSettings((s) => s.timeZone);
  const [show, setShow] = useState(() => !seenThisSession());
  const [returning] = useState(returningPerson);
  // index.html already chose the sky (same hour rule) before React loaded; keep it so nothing swaps.
  const [sky] = useState<SplashSky>(() => {
    const painted = typeof document !== 'undefined' ? document.documentElement.dataset.daypart : undefined;
    if (painted === 'dawn' || painted === 'day' || painted === 'dusk' || painted === 'night') return painted;
    return skyForHour(localHour(new Date(), timeZone));
  });
  const [waiting, setWaiting] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [mounted, setMounted] = useState(false);
  const startedAt = useRef(typeof performance !== 'undefined' ? performance.now() : 0);

  // While the splash is up the app behind it is inert (no Tab into hidden onboarding buttons), and screens can
  // stage their entrance for the moment it lifts (stageStore.splashUp).
  useLayer(show, { modal: true });
  useEffect(() => {
    useStage.getState().setSplashUp(show);
  }, [show]);

  // The static boot sky in index.html hands over to this component.
  useEffect(() => {
    document.getElementById('tc-boot')?.remove();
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

  useEffect(() => {
    if (!show) return;
    const min = returning ? (reduce ? 200 : RETURNING_MIN_MS) : reduce ? 700 : FIRST_RUN_MIN_MS;
    // A world that can't run (no WebGL, its code failed) won't draw: the static sky stands in, so don't wait for it.
    const worldDone = view === 'hidden' ? true : ready || worldFailed;
    const lift = (elapsed >= min && mounted && worldDone) || (elapsed >= SOFT_MAX_MS && mounted) || elapsed >= HARD_MAX_MS;
    if (!lift) return;
    setShow(false);
    markSplashSeen();
  }, [show, elapsed, mounted, ready, worldFailed, view, returning, reduce]);

  if (typeof document === 'undefined') return null;
  // Portaled outside #root: #root is inert while it shows (layers.ts).
  return createPortal(<AnimatePresence>{show && <SplashBody key="splash" sky={sky} reduce={reduce} waiting={waiting} />}</AnimatePresence>, document.body);
}
