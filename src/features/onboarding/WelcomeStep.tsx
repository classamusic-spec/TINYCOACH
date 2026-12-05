/**
 * The welcome card: agree to the Terms, then begin (or peek at the demo garden). Consent stays here (moving it
 * needs owner/legal sign-off). The documents open in a sheet so the tick survives reading them, and tapping
 * Begin before ticking gives a gentle nudge instead of a dead grey button.
 *
 * The demo replaces everything on the device, so it's only offered (`onDemo`) when there's no garden to lose:
 * not during a replay, and not to someone whose companion or habits already live here.
 */
import { useId, useState } from 'react';
import { useAnimate } from 'motion/react';
import clsx from 'clsx';
import { Button } from '@/design-system';
import { haptic } from '@/design-system/haptics';
import { sound } from '@/sound/soundEngine';
import { LegalSheet } from './LegalSheet';
import { useCalmMotion } from './motion';
import { Kicker, StepTitle } from './parts';

export function WelcomeStep({
  accepted,
  onAccept,
  onBegin,
  onDemo,
}: {
  accepted: boolean;
  onAccept: (v: boolean) => void;
  onBegin: () => void;
  /** Omitted when a garden already lives here (the demo would replace it). */
  onDemo?: () => void;
}) {
  const calm = useCalmMotion();
  const [doc, setDoc] = useState<string | null>(null);
  const [nudged, setNudged] = useState(false);
  const [row, animate] = useAnimate<HTMLDivElement>();
  const boxId = useId();
  const hintId = useId();
  const showHint = nudged && !accepted;

  const nudge = () => {
    sound.play('ui_error_gentle');
    haptic('light');
    setNudged(true);
    if (!calm && row.current) void animate(row.current, { x: [0, -7, 7, -5, 5, -2, 0] }, { duration: 0.42, ease: 'easeOut' });
    document.getElementById(boxId)?.focus({ preventScroll: true });
  };

  const docButton = (slug: string, label: string) => (
    <button
      type="button"
      className="inline rounded font-bold text-primary-strong underline underline-offset-2"
      onClick={(e) => {
        // Inside the label: read the document without toggling the box.
        e.preventDefault();
        sound.play('ui_tap_soft');
        setDoc(slug);
      }}
    >
      {label}
    </button>
  );

  return (
    <>
      <Kicker>Before we begin</Kicker>
      <StepTitle>Welcome to Mallow Days</StepTitle>
      <p className="mt-1.5 text-[0.98rem] text-ink-soft">No sign-up needed. It takes about a minute.</p>
      <div
        ref={row}
        className={clsx(
          'mt-4 rounded-2xl bg-surface-2 p-3 ring-2 transition-[box-shadow] dark:bg-surface-3/60',
          showHint ? 'ring-[#e3a73a]' : 'ring-transparent',
        )}
      >
        <label htmlFor={boxId} className="flex items-start gap-3 text-left text-[0.95rem] text-ink-soft">
          <input
            id={boxId}
            type="checkbox"
            checked={accepted}
            onChange={(e) => onAccept(e.target.checked)}
            aria-describedby={showHint ? hintId : undefined}
            className="mt-0.5 size-5 shrink-0 accent-[#4c9a5e]"
          />
          <span>
            I agree to the {docButton('terms', 'Terms')} and <span className="whitespace-nowrap">{docButton('privacy', 'Privacy Policy')}.</span>
          </span>
        </label>
      </div>
      <p id={hintId} aria-live="polite" className={clsx('px-1 text-sm font-bold text-[#a0661a] dark:text-[#ffd27a]', showHint && 'mt-2')}>
        {showHint ? 'Tick the box first, then tap Begin.' : ''}
      </p>
      <Button
        size="lg"
        block
        className="mt-4 aria-disabled:opacity-55 aria-disabled:saturate-[0.6]"
        aria-disabled={!accepted}
        sfx={accepted ? 'ui_tap_soft' : false}
        onClick={() => (accepted ? onBegin() : nudge())}
      >
        Begin
      </Button>
      {onDemo && (
        <p className="mt-2 flex items-center justify-center gap-1 text-sm text-ink-soft">
          Just looking?
          <button
            type="button"
            onClick={() => {
              if (!accepted) return nudge();
              sound.play('ui_tap_soft');
              onDemo();
            }}
            className="min-h-11 rounded-full px-1.5 font-bold text-primary-strong underline-offset-4 hover:underline"
          >
            Explore the demo
          </button>
        </p>
      )}
      <LegalSheet doc={doc} onDoc={setDoc} onClose={() => setDoc(null)} />
    </>
  );
}
