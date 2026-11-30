/**
 * Hatching: three slow breaths with your seed.
 * - Press and hold the ring to breathe in (4 s): the ring fills, the seed swells (stageStore.hatchBreath) and a
 *   soft rising tone plays. Let go to breathe out: that counts one breath (stageStore.tapHatch) with a haptic.
 * - Letting go early just says "Take your time" and costs nothing.
 * - "Tap instead" counts a breath per tap (screen readers, switch access, anyone who can't hold). Tapping the
 *   seed itself also counts (the 3D side handles that tap).
 * Then the charge card ("Here it comes…") and, once the new Sprout faces the camera, the reveal card.
 * A companion that already hatched (a replay, an older save) gets HomeAgainPane instead: nothing hatches twice.
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import clsx from 'clsx';
import { Sparkles } from 'lucide-react';
import { Button } from '@/design-system';
import { haptic } from '@/design-system/haptics';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { StepTitle } from './parts';

export const BREATHS = 3;
const INHALE_MS = 4000;
const EXHALE_MS = 1500;
const LET_GO_MS = 700;

export type BreathPhase = 'rest' | 'in' | 'full' | 'out' | 'early';

/** Smooth in-and-out for the seed (the ring itself fills at a steady pace). */
const swell = (v: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, v)));
const easeOut = (k: number) => 1 - (1 - k) * (1 - k);

export interface Breathing {
  fill: MotionValue<number>;
  phase: BreathPhase;
  press: () => void;
  release: () => void;
  tap: () => void;
  reset: () => void;
}

/**
 * The breath state machine. It lives with the whole flow (not the ring), so the last exhale can finish smoothly
 * on the seed after the ring has made way for the charge card.
 */
export function useBreathing({ onBreath, announce }: { onBreath: () => void; announce: (msg: string) => void }): Breathing {
  const setHatchBreath = useStage((s) => s.setHatchBreath);
  const fill = useMotionValue(0);
  const [phase, setPhase] = useState<BreathPhase>('rest');
  const raf = useRef(0);
  const holding = useRef(false);
  const cb = useRef({ onBreath, announce });
  cb.current = { onBreath, announce };

  const run = useCallback(
    (to: number, ms: number, ease: (k: number) => number, done?: () => void) => {
      cancelAnimationFrame(raf.current);
      const from = fill.get();
      const t0 = performance.now();
      const tick = (now: number) => {
        const k = ms <= 0 ? 1 : Math.min(1, (now - t0) / ms);
        const v = from + (to - from) * ease(k);
        fill.set(v);
        setHatchBreath(swell(v));
        if (k < 1) raf.current = requestAnimationFrame(tick);
        else done?.();
      };
      raf.current = requestAnimationFrame(tick);
    },
    [fill, setHatchBreath],
  );

  const press = useCallback(() => {
    if (holding.current) return;
    holding.current = true;
    setPhase('in');
    // A soft rising shimmer: the seed gathering itself (the same family as the hatch charge, gentler).
    sound.play('evolution_charge', { force: true, volume: 0.5, pitch: 0.8 });
    run(1, INHALE_MS * (1 - fill.get()), (k) => k, () => {
      setPhase('full');
      haptic('light');
      cb.current.announce('Now let go, and breathe out.');
    });
  }, [fill, run]);

  const release = useCallback(() => {
    if (!holding.current) return;
    holding.current = false;
    if (fill.get() >= 0.999) {
      setPhase('out');
      sound.play('pet_leaf_rustle');
      cb.current.onBreath();
      run(0, EXHALE_MS, easeOut, () => setPhase('rest'));
    } else {
      sound.stop('evolution_charge');
      setPhase('early');
      cb.current.announce('Take your time.');
      run(0, LET_GO_MS * Math.max(0.3, fill.get()), easeOut);
    }
  }, [fill, run]);

  /** One breath per tap: counts at once, with a quick puff on the ring and the seed. */
  const tap = useCallback(() => {
    if (holding.current) return;
    setPhase('out');
    cb.current.onBreath();
    run(0.85, 260, easeOut, () => run(0, 900, easeOut, () => setPhase('rest')));
  }, [run]);

  const reset = useCallback(() => {
    cancelAnimationFrame(raf.current);
    holding.current = false;
    fill.set(0);
    setHatchBreath(0);
    setPhase('rest');
  }, [fill, setHatchBreath]);

  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      useStage.getState().setHatchBreath(0);
    },
    [],
  );

  return { fill, phase, press, release, tap, reset };
}

const R = 54;
const C = 2 * Math.PI * R;

function statusFor(phase: BreathPhase, breaths: number): string {
  if (phase === 'in') return 'Breathe in…';
  if (phase === 'full') return '…and let go';
  if (phase === 'out') return 'Breathe out…';
  if (phase === 'early') return 'Take your time';
  if (breaths === 1) return 'Lovely. Two more.';
  if (breaths === 2) return 'One more slow breath.';
  return 'Hold the circle to breathe in';
}

function BreathDots({ breaths, className }: { breaths: number; className?: string }) {
  return (
    <span className={clsx('flex justify-center gap-1.5', className)} aria-hidden>
      {Array.from({ length: BREATHS }, (_, i) => (
        <motion.span
          key={i}
          animate={{ scale: i < breaths ? 1.12 : 1 }}
          className={clsx('size-3 rounded-full transition-colors', i < breaths ? 'bg-leaf' : 'bg-ink-faint/30')}
        />
      ))}
    </span>
  );
}

/** The hold ring (120 px), its status line and the "Tap instead" link. */
export function BreathPane({ breathing, breaths, calm }: { breathing: Breathing; breaths: number; calm: boolean }) {
  const { fill, phase, press, release, tap } = breathing;
  const statusId = useId();
  const offset = useTransform(fill, (v) => C * (1 - v));
  const scale = useTransform(fill, (v) => (calm ? 1 : 1 + 0.08 * v));
  const isHoldKey = (k: string) => k === ' ' || k === 'Enter';

  return (
    <div className="text-center">
      <StepTitle>Help your seed sprout</StepTitle>
      {/* The how lives in the status line under the ring: hold → "Breathe in…" → "…and let go" → "Breathe out…". */}
      <p className="mt-1 text-ink-soft">Three slow breaths together.</p>
      <div className="mt-3.5 flex justify-center">
        <button
          type="button"
          aria-label="Hold to breathe in"
          aria-describedby={statusId}
          className="relative grid size-[120px] touch-none place-items-center rounded-full select-none [-webkit-touch-callout:none] focus-visible:outline-offset-4"
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            press();
          }}
          onPointerUp={release}
          onPointerCancel={release}
          onLostPointerCapture={release}
          onContextMenu={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (!isHoldKey(e.key)) return;
            e.preventDefault();
            if (!e.repeat) press();
          }}
          onKeyUp={(e) => {
            if (!isHoldKey(e.key)) return;
            e.preventDefault();
            release();
          }}
          onBlur={release}
          onClick={(e) => {
            // Mouse and touch clicks (detail ≥ 1) are the hold above. A click with no pointer behind it
            // (detail 0) comes from assistive tech (TalkBack, switch access…): count it as one breath, like
            // "Tap instead". Keyboard holds never click (Space/Enter are handled above).
            if (e.detail === 0) tap();
          }}
        >
          <svg width={120} height={120} viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden>
            <circle cx={60} cy={60} r={R} fill="none" strokeWidth={8} className="stroke-ink-faint/20" />
            <motion.circle
              cx={60}
              cy={60}
              r={R}
              fill="none"
              stroke="#6fb046"
              strokeWidth={8}
              strokeLinecap="round"
              strokeDasharray={C}
              style={{ strokeDashoffset: offset }}
            />
          </svg>
          <motion.span
            style={{ scale }}
            className={clsx(
              'grid size-[92px] place-items-center rounded-full bg-[radial-gradient(circle_at_40%_32%,#fbfff0,#dcefc0_70%,#c8e6a6)] shadow-[0_10px_24px_-14px_rgba(40,80,40,0.6),0_1px_0_rgba(255,255,255,0.8)_inset] dark:bg-[radial-gradient(circle_at_40%_32%,#3b5a3f,#25402c_75%)]',
              phase === 'full' && 'ring-4 ring-[#ffe27a]/70',
            )}
          >
            <span className="flex flex-col items-center gap-1.5">
              <span className="font-display text-[1.05rem] leading-none font-semibold text-[#2f5e2a] dark:text-lime">
                {phase === 'in' ? 'In' : phase === 'full' ? 'Let go' : phase === 'out' ? 'Out' : 'Hold'}
              </span>
              <BreathDots breaths={breaths} />
            </span>
          </motion.span>
        </button>
      </div>
      <p id={statusId} className={clsx('mt-3 min-h-7 font-display text-lg font-medium', phase === 'early' ? 'text-[#a0661a] dark:text-[#ffd27a]' : 'text-ink')}>
        {statusFor(phase, breaths)}
      </p>
      <button
        type="button"
        onClick={() => {
          sound.play('ui_tap_soft');
          tap();
        }}
        className="mt-0.5 min-h-11 rounded-full px-3 text-sm font-bold text-primary-strong underline underline-offset-4"
      >
        Tap instead
      </button>
    </div>
  );
}

export function ChargePane() {
  return (
    <div className="text-center">
      <StepTitle className="text-[1.7rem]">Here it comes…</StepTitle>
      <p className="mt-1 text-ink-soft">Hold on to your leaves!</p>
      <BreathDots breaths={BREATHS} className="mt-4" />
    </div>
  );
}

/** "Meet Mochi!" — the companion's very first words, as a speech bubble pointing up at it. */
export function RevealPane({ petName, person, onGrow }: { petName: string; person: string; onGrow: () => void }) {
  const long = petName.length > 12;
  return (
    <div className="text-center">
      <p className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-widest text-ink-faint uppercase">
        <Sparkles size={14} aria-hidden /> It hatched!
      </p>
      <StepTitle className={clsx('break-words', long ? 'text-[1.8rem]' : 'text-[2.2rem]')}>Meet {petName}!</StepTitle>
      <p className="relative mx-auto mt-5 w-fit max-w-full rounded-[1.3rem] bg-[#e6f5d4] px-4 py-2.5 font-display text-[1.12rem] leading-snug font-semibold text-balance text-[#2b4a2f] ring-1 ring-[#c4e3a6] dark:bg-[#22382a] dark:text-cream dark:ring-lime/25">
        {/* The tail points up at the companion; its top-left edges continue the outline. */}
        <span
          aria-hidden
          className="absolute -top-[9px] left-1/2 size-[18px] -translate-x-1/2 rotate-45 rounded-tl-[5px] border-t border-l border-[#c4e3a6] bg-[#e6f5d4] dark:border-lime/25 dark:bg-[#22382a]"
        />
        <span className="sr-only">{petName} says: </span>
        <span className="relative">
          Hi{person ? ` ${person}` : ''}! I’m {petName}.
        </span>
      </p>
      <p className="mt-3 text-ink-soft">A jelly-soft Sprout with two brave leaves. Every tiny step helps {petName} grow.</p>
      <Button block size="lg" variant="sun" className="mt-5" onClick={onGrow} sfx="ui_tap_confirm">
        Let’s grow together
      </Button>
    </div>
  );
}

/**
 * The hatch step for someone whose companion hatched long ago (Settings → Replay welcome, or an older save that
 * came back to onboarding): no breaths and no second hatch, just the way back to the garden as it was.
 */
export function HomeAgainPane({ petName, onDone }: { petName: string; onDone: () => void }) {
  return (
    <div className="text-center">
      <p className="flex items-center justify-center gap-2 text-xs font-extrabold tracking-widest text-ink-faint uppercase">
        <Sparkles size={14} aria-hidden /> Already hatched
      </p>
      <StepTitle className="break-words">{petName} is waiting for you</StepTitle>
      <p className="mt-2 text-ink-soft">
        {petName} hatched a while ago, so there’s no seed to hatch this time. Your habits and progress are just as you left them.
      </p>
      <Button block size="lg" className="mt-5" onClick={onDone} sfx="ui_tap_confirm">
        Back to my garden
      </Button>
    </div>
  );
}
