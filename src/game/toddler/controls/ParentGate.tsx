/**
 * Parental gate (UI protection only — see docs/game-design/LITTLE_SPROUTS.md).
 * Step 1: press and hold for two seconds.
 * Step 2: the parent PIN if one is set, otherwise an arithmetic question
 * written in words. "Forgot PIN?" falls back to arithmetic and removes the PIN.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import { Delete, Lock, ShieldCheck, X } from 'lucide-react';
import { HoldButton } from './HoldButton';
import { makeGateChallenge, markParentVerified, verifyPin } from '../engine/gate';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { sound } from '@/sound/soundEngine';

type Step = 'hold' | 'pin' | 'challenge' | 'forgot';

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
  const challenge = useMemo(() => makeGateChallenge(), [seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const [message, setMessage] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [wrongPins, setWrongPins] = useState(0);
  const [shake, setShake] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setStep('hold');
      setMessage(null);
      setPin('');
      setWrongPins(0);
      setSeed((s) => s + 1);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => panelRef.current?.querySelector<HTMLElement>('button')?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, step]);

  const pass = useCallback(() => {
    markParentVerified();
    sound.play('ui_tap_confirm');
    onPass();
  }, [onPass]);

  const afterHold = useCallback(() => {
    sound.play('ui_toggle_on');
    setStep(pinHash ? 'pin' : 'challenge');
  }, [pinHash]);

  const tryPin = useCallback(
    async (value: string) => {
      if (!pinHash || !pinSalt) return;
      const ok = await verifyPin(value, pinSalt, pinHash);
      if (ok) {
        pass();
        return;
      }
      setWrongPins((n) => n + 1);
      setShake(true);
      window.setTimeout(() => setShake(false), 450);
      setPin('');
      setMessage('That PIN didn’t match. Try again, or use “Forgot PIN?”.');
    },
    [pinHash, pinSalt, pass],
  );

  const pressDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setMessage(null);
    if (next.length === 4) void tryPin(next);
  };

  const answer = (n: number) => {
    if (n === challenge.answer) {
      if (step === 'forgot') {
        clearPin();
        setMessage(null);
      }
      pass();
    } else {
      setMessage('Not quite — here’s another one.');
      setSeed((s) => s + 1);
    }
  };

  if (!open) return null;

  const body = (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal={variant === 'overlay'}
      aria-labelledby="ls-gate-title"
      className={clsx(
        'card-soft relative w-full max-w-md p-6 text-center text-ink sm:p-8',
        shake && 'ls-wiggle',
      )}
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
            <span className="grid size-24 place-items-center rounded-full bg-[linear-gradient(180deg,#6fc06a,#3f9a55)] text-white shadow-[0_6px_0_#2b6e3d]">
              <Lock size={34} />
            </span>
          </HoldButton>
          <p className="font-semibold text-ink-soft">Press and hold for two seconds</p>
        </div>
      )}

      {(step === 'challenge' || step === 'forgot') && (
        <div className="mt-5">
          {step === 'forgot' && (
            <p className="mb-2 text-sm text-ink-soft">Answer this to remove the parent PIN. You can set a new one in the parent area.</p>
          )}
          <p className="text-lg font-bold" aria-live="polite">
            {challenge.question}
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {challenge.options.map((o) => (
              <button
                key={`${seed}-${o}`}
                type="button"
                onClick={() => answer(o)}
                className="min-h-14 rounded-2xl bg-surface-2 text-xl font-bold text-ink ring-1 ring-line transition hover:bg-surface-3 active:scale-95"
              >
                {o}
              </button>
            ))}
          </div>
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
          <div className="mx-auto grid max-w-[16rem] grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pressDigit(d)}
                className="min-h-14 rounded-2xl bg-surface-2 text-xl font-bold ring-1 ring-line active:scale-95"
              >
                {d}
              </button>
            ))}
            <span />
            <button type="button" onClick={() => pressDigit('0')} className="min-h-14 rounded-2xl bg-surface-2 text-xl font-bold ring-1 ring-line active:scale-95">
              0
            </button>
            <button
              type="button"
              aria-label="Delete last digit"
              onClick={() => setPin((p) => p.slice(0, -1))}
              className="grid min-h-14 place-items-center rounded-2xl text-ink-soft active:scale-95"
            >
              <Delete size={22} />
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep('forgot');
              setSeed((s) => s + 1);
              setMessage(null);
            }}
            className={clsx('mt-4 min-h-11 rounded-full px-4 text-sm font-bold text-primary-strong hover:bg-surface-2', wrongPins >= 2 && 'underline')}
          >
            Forgot PIN?
          </button>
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
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-[rgba(20,32,26,0.55)] p-5 backdrop-blur-sm">
      {body}
    </div>
  );
}
