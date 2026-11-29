/**
 * Splash — the first breath of the app. Dawn (or night) sky, drifting clouds,
 * twinkling stars, the Sprout logomark springing in with swaying leaves and a
 * blink, then the wordmark and tagline. Covers the 3D world while it warms up
 * (min 1.6s, max 3.4s) and then lifts away. Reduced motion: a calm fade.
 */
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { LogoMark, Wordmark } from '@/design-system/BrandLogo';
import { useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';

const MIN_MS = 1600;
const MAX_MS = 3400;

function Star({ x, y, s, d }: { x: string; y: string; s: number; d: number }) {
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 20 20"
      className="tc-twinkle absolute"
      style={{ left: x, top: y, animationDelay: `${d}s` }}
      aria-hidden
    >
      <path d="M10 0 Q11.2 8.8 20 10 Q11.2 11.2 10 20 Q8.8 11.2 0 10 Q8.8 8.8 10 0Z" fill="currentColor" />
    </svg>
  );
}

function Cloud({ top, scale, delay, duration, opacity }: { top: string; scale: number; delay: number; duration: number; opacity: number }) {
  return (
    <div
      className="absolute left-1/2"
      style={{ top, opacity, animation: `tc-drift ${duration}s ease-in-out ${delay}s infinite alternate` }}
      aria-hidden
    >
      <div className="relative" style={{ transform: `translateX(-50%) scale(${scale})` }}>
        <div className="absolute -top-6 left-6 size-16 rounded-full bg-white" />
        <div className="absolute -top-10 left-16 size-20 rounded-full bg-white" />
        <div className="absolute -top-5 left-32 size-14 rounded-full bg-white" />
        <div className="h-10 w-48 rounded-full bg-white" />
      </div>
    </div>
  );
}

export function SplashScreen() {
  const reduce = useReducedMotion();
  const ready = useStage((s) => s.ready);
  const view = useStage((s) => s.view);
  const [minDone, setMinDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [show, setShow] = useState(() => {
    try {
      return !sessionStorage.getItem('tc.splash.seen');
    } catch {
      return true;
    }
  });
  const theme = useSettings((s) => s.theme);
  const dark =
    theme === 'dark' ||
    (theme === 'system' && typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    if (!show) return;
    const a = window.setTimeout(() => setMinDone(true), reduce ? 700 : MIN_MS);
    const b = window.setTimeout(() => setTimedOut(true), MAX_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, [show, reduce]);

  // Lift once the minimum time passed and the 3D world (if this screen uses it) has drawn a frame.
  useEffect(() => {
    if (!show) return;
    const worldDone = ready || view === 'hidden';
    if ((minDone && worldDone) || timedOut) {
      setShow(false);
      try {
        sessionStorage.setItem('tc.splash.seen', '1');
      } catch {
        /* private mode */
      }
    }
  }, [show, minDone, ready, view, timedOut]);

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="splash"
          role="status"
          aria-label="Loading Tiny Coach"
          className="fixed inset-0 z-[100] overflow-hidden"
          style={{
            background: dark
              ? 'linear-gradient(180deg,#121735 0%,#2a2458 48%,#4a3768 78%,#2c3e44 100%)'
              : 'linear-gradient(180deg,#b9e2fb 0%,#dff2fb 34%,#fff1da 68%,#e4f4cc 100%)',
          }}
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: reduce ? 0.2 : 0.7, ease: [0.22, 1, 0.36, 1] } }}
        >
          {/* sun / moon glow */}
          <div
            className="absolute top-[18%] left-1/2 size-[min(120vw,720px)] -translate-x-1/2 rounded-full"
            style={{
              background: dark
                ? 'radial-gradient(circle, rgba(196,180,255,0.35) 0%, rgba(196,180,255,0) 60%)'
                : 'radial-gradient(circle, rgba(255,236,170,0.85) 0%, rgba(255,236,170,0) 60%)',
            }}
            aria-hidden
          />
          {!reduce && (
            <>
              <Cloud top="14%" scale={1.1} delay={0} duration={9} opacity={dark ? 0.12 : 0.85} />
              <Cloud top="30%" scale={0.7} delay={1.5} duration={11} opacity={dark ? 0.1 : 0.7} />
              <Cloud top="78%" scale={1.4} delay={0.8} duration={13} opacity={dark ? 0.08 : 0.9} />
            </>
          )}
          <div className={dark ? 'text-[#f3eaff]' : 'text-white'}>
            <Star x="14%" y="22%" s={18} d={0} />
            <Star x="82%" y="18%" s={14} d={0.6} />
            <Star x="74%" y="62%" s={20} d={1.1} />
            <Star x="20%" y="66%" s={12} d={0.3} />
            <Star x="50%" y="12%" s={10} d={0.9} />
          </div>

          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6">
            <motion.div
              initial={reduce ? { opacity: 0 } : { scale: 0.35, y: 30, rotate: -10, opacity: 0 }}
              animate={reduce ? { opacity: 1 } : { scale: 1, y: 0, rotate: 0, opacity: 1 }}
              exit={reduce ? { opacity: 0 } : { scale: 1.25, y: -20, opacity: 0, transition: { duration: 0.5 } }}
              transition={{ type: 'spring', stiffness: 260, damping: 14, mass: 0.9 }}
            >
              <motion.div
                animate={reduce ? undefined : { y: [0, -8, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut', delay: 0.9 }}
              >
                <LogoMark size={152} animated={!reduce} />
              </motion.div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reduce ? 0 : 0.35, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <Wordmark size={48} tone={dark ? 'light' : 'brand'} />
            </motion.div>
            <motion.p
              className="font-display text-lg font-medium"
              style={{ color: dark ? '#e3dcff' : '#4f6455' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reduce ? 0 : 0.7, duration: 0.6 }}
            >
              Small steps. Big growth.
            </motion.p>
          </div>

          <motion.div
            className="absolute inset-x-0 bottom-[max(36px,calc(var(--safe-bottom)+24px))] flex flex-col items-center gap-2"
            initial={{ opacity: 0 }}
            animate={{ opacity: minDone ? 1 : 0 }}
            transition={{ duration: 0.4 }}
            aria-hidden
          >
            <div className="flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="size-2.5 rounded-full"
                  style={{
                    background: dark ? '#cbb8ff' : '#7bc043',
                    animation: reduce ? undefined : `tc-bounce-dot 1.1s ease-in-out ${i * 0.15}s infinite`,
                  }}
                />
              ))}
            </div>
            <span className="text-sm font-semibold" style={{ color: dark ? '#cfc4f2' : '#5b6e60' }}>
              Growing your garden…
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
