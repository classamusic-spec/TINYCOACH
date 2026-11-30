/**
 * Parental gate (UI protection only — see docs/game-design/LITTLE_SPROUTS.md).
 * Step 1: press and hold for two seconds.
 * Step 2: the parent PIN if one is set, otherwise a times-table question written in words, typed on a keypad.
 * A wrong answer sends you back to the hold step; three wrong answers (or PINs) lock the gate for a minute.
 * "Forgot PIN?" appears only after two wrong PINs, needs a harder question, removes the PIN and then still
 * asks the normal question — it never lets anyone straight through.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { HoldButton } from './HoldButton';
import {
  gateLockRemaining,
  makeGateChallenge,
  makeResetChallenge,
  markParentVerified,
  registerGateFailure,
  resetGateFailures,
  verifyPin,
} from '../engine/gate';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { sound } from '@/sound/soundEngine';
import { ctaGreen } from '@/design-system/cta';

type Step = 'hold' | 'pin' | 'challenge' | 'forgot' | 'locked';

function Keypad({ onDigit, onDelete, label }: { onDigit: (d: string) => void; onDelete: () => void; label: string }) {
  return (
    // compact keys on short (landscape) screens; still well over 44 px
    <div className="mx-auto grid max-w-[16rem] grid-cols-3 gap-2.5 [@media(max-height:500px)]:gap-2" role="group" aria-label={label}>
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
        <button
          key={d}
          type="button"
          onClick={() => onDigit(d)}
          className="min-h-14 rounded-2xl bg-surface-2 text-xl font-bold ring-1 ring-line active:scale-95 [@media(max-height:500px)]:min-h-12"
        >
          {d}
        </button>
      ))}
      <span />
      <button type="button" onClick={() => onDigit('0')} className="min-h-14 rounded-2xl bg-surface-2 text-xl font-bold ring-1 ring-line active:scale-95 [@media(max-height:500px)]:min-h-12">
        0
      </button>
      <button
        type="button"
        aria-label="Delete last digit"
        onClick={onDelete}
        className="grid min-h-14 place-items-center rounded-2xl text-ink-soft active:scale-95 [@media(max-height:500px)]:min-h-12"
      >
        <Delete size={22} />
      </button>
    </div>
  );
}

export function ParentGate({
  open,
  onPass,
  onCancel,
  variant = 'overlay',
  title = 'Grown-ups only',
  subtitle,
}: {
  open: boolean;
  onPass: () => void;
  onCancel?: () => void;
  variant?: 'overlay' | 'page';
  title?: string;
  subtitle?: string;
}) {
  const pinHash = useLittleSprouts((s) => s.parent.pinHash);
  const pinSalt = useLittleSprouts((s) => s.parent.pinSalt);
  const clearPin = useLittleSprouts((s) => s.clearPin);
  const [step, setStep] = useState<Step>('hold');
  const [seed, setSeed] = useState(0);
  const challenge = useMemo(() => (step === 'forgot' ? makeResetChallenge() : makeGateChallenge()), [seed, step === 'forgot']); // eslint-disable-line react-hooks/exhaustive-deps
  const [message, setMessage] = useState<string | null>(null);
  const [entry, setEntry] = useState('');
  const [pin, setPin] = useState('');
  const [wrongPins, setWrongPins] = useState(0);
  const [lockLeft, setLockLeft] = useState(0);
  const [shake, setShake] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const goLocked = useCallback((ms: number) => {
    setLockLeft(Math.ceil(ms / 1000));
    setStep('locked');
    setEntry('');
    setPin('');
    setMessage(null);
  }, []);

  useEffect(() => {
    if (open) {
      const left = gateLockRemaining();
      setMessage(null);
      setEntry('');
      setPin('');
      setWrongPins(0);
      setSeed((s) => s + 1);
      if (left > 0) goLocked(left);
      else setStep('hold');
    }
  }, [open, goLocked]);

  // Locked countdown: back to the hold step when the minute is up.
  useEffect(() => {
    if (step !== 'locked') return;
    const t = window.setInterval(() => {
      const left = gateLockRemaining();
      if (left <= 0) {
        setStep('hold');
        setLockLeft(0);
      } else setLockLeft(Math.ceil(left / 1000));
    }, 500);
    return () => window.clearInterval(t);
  }, [step]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('button')?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, step]);

  const pass = useCallback(() => {
    resetGateFailures();
    markParentVerified();
    sound.play('ui_tap_confirm');
    onPass();
  }, [onPass]);

  const fail = useCallback(
    (msg: string) => {
      const lockMs = registerGateFailure();
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      sound.play('ui_error_gentle');
      if (lockMs > 0) {
        goLocked(lockMs);
        return;
      }
      setEntry('');
      setPin('');
      setSeed((s) => s + 1);
      setStep('hold');
      setMessage(msg);
    },
    [goLocked],
  );

  const afterHold = useCallback(() => {
    sound.play('ui_toggle_on');
    setEntry('');
    setStep(pinHash ? 'pin' : 'challenge');
  }, [pinHash]);

  const tryPin = useCallback(
    async (value: string) => {
      if (!pinHash || !pinSalt) return;
      if (await verifyPin(value, pinSalt, pinHash)) {
        pass();
        return;
      }
      setWrongPins((n) => n + 1);
      const lockMs = registerGateFailure();
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      setPin('');
      if (lockMs > 0) goLocked(lockMs);
      else setMessage('That PIN didn’t match. Try again.');
    },
    [pinHash, pinSalt, pass, goLocked],
  );

  const pressPinDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setMessage(null);
    if (next.length === 4) void tryPin(next);
  };

  const pressAnswerDigit = (d: string) => {
    if (entry.length >= challenge.digits) return;
    const next = entry + d;
    setEntry(next);
    setMessage(null);
    if (next.length < challenge.digits) return;
    const correct = Number(next) === challenge.answer;
    if (step === 'forgot') {
      if (correct) {
        clearPin();
        resetGateFailures();
        setWrongPins(0);
        setEntry('');
        setSeed((s) => s + 1);
        setStep('challenge');
        setMessage('PIN removed. One more question, then you’re in. You can set a new PIN in the parent area.');
      } else fail('Not quite. Press and hold to try again.');
      return;
    }
    if (correct) pass();
    else fail('Not quite. Press and hold to try again.');
  };

  if (!open) return null;

  const asking = step === 'challenge' || step === 'forgot';

  const body = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={variant === 'overlay'}
      aria-labelledby="ls-gate-title"
      className={clsx('card-soft relative w-full max-w-md p-6 text-center text-ink sm:p-8', shake && 'ls-wiggle')}
      style={{ fontFamily: 'var(--font-sans)' }}
    >
      {onCancel && (
        <button
          type="button"
          aria-label="Close"
          onClick={onCancel}
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
        >
          <X size={22} />
        </button>
      )}
      <div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-mint text-forest">
        <ShieldCheck size={28} />
      </div>
      <h2 id="ls-gate-title" className="font-display text-2xl font-semibold">
        {title}
      </h2>
      {subtitle && step === 'hold' && <p className="mt-1 text-ink-soft">{subtitle}</p>}

      {step === 'hold' && (
        <div className="mt-6 flex flex-col items-center gap-3">
          <HoldButton onComplete={afterHold} label="Press and hold for two seconds" size={132}>
            <span className={clsx('grid size-24 place-items-center rounded-full shadow-[0_6px_0_var(--btn-lip)]', ctaGreen)}>
              <Lock size={34} />
            </span>
          </HoldButton>
          <p className="font-semibold text-ink-soft">Press and hold for two seconds</p>
        </div>
      )}

      {step === 'locked' && (
        <div className="mt-6 flex flex-col items-center gap-2" role="status" aria-live="polite">
          <span className="grid size-24 place-items-center rounded-full bg-surface-2 text-ink-faint">
            <Lock size={34} />
          </span>
          <p className="font-semibold text-ink">Too many tries</p>
          <p className="text-ink-soft">
            Try again in <span className="tabular font-bold">{lockLeft}</span> s
          </p>
        </div>
      )}

      {asking && (
        <div className="mt-5">
          {step === 'forgot' && (
            <p className="mb-2 text-sm text-ink-soft">Answer this to remove the parent PIN. You’ll answer one more question after.</p>
          )}
          <p className="text-lg font-bold" aria-live="polite">
            {challenge.question}
          </p>
          <div className="my-4 flex justify-center gap-2" aria-label={`${entry.length} of ${challenge.digits} digits typed`}>
            {Array.from({ length: challenge.digits }, (_, i) => (
              <span
                key={i}
                className={clsx(
                  'grid h-12 w-10 place-items-center rounded-xl text-xl font-bold ring-2',
                  i < entry.length ? 'bg-surface ring-forest/50' : 'bg-surface-2 ring-line',
                )}
              >
                {entry[i] ?? ''}
              </span>
            ))}
          </div>
          <Keypad label="Answer keypad" onDigit={pressAnswerDigit} onDelete={() => setEntry((e) => e.slice(0, -1))} />
        </div>
      )}

      {step === 'pin' && (
        <div className="mt-5">
          <p className="font-semibold text-ink-soft">Enter your parent PIN</p>
          <div className="my-4 flex justify-center gap-3" aria-label={`${pin.length} of 4 digits entered`}>
            {[0, 1, 2, 3].map((i) => (
              <span
                key={i}
                className={clsx('size-4 rounded-full ring-2 ring-forest/40', i < pin.length ? 'bg-forest' : 'bg-transparent')}
              />
            ))}
          </div>
          <Keypad label="PIN keypad" onDigit={pressPinDigit} onDelete={() => setPin((p) => p.slice(0, -1))} />
          {wrongPins >= 2 && (
            <button
              type="button"
              onClick={() => {
                setStep('forgot');
                setEntry('');
                setSeed((s) => s + 1);
                setMessage(null);
              }}
              className="mt-4 min-h-11 rounded-full px-4 text-sm font-bold text-primary-strong underline hover:bg-surface-2"
            >
              Forgot PIN?
            </button>
          )}
        </div>
      )}

      {message && (
        <p className="mt-4 text-sm font-semibold text-[#a34b3f] dark:text-coral" role="status">
          {message}
        </p>
      )}
    </div>
  );

  if (variant === 'page') return body;
  // The overlay scrolls when the card is taller than the screen (a landscape phone): every key stays reachable.
  return (
    <div className="fixed inset-0 z-[90] overflow-y-auto overscroll-contain bg-[rgba(20,32,26,0.55)] backdrop-blur-sm">
      <div className="flex min-h-full items-center justify-center p-5 [@media(max-height:500px)]:p-3">{body}</div>
    </div>
  );
}
