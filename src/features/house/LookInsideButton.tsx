/**
 * b11 (Mallow's house, a peek inside): the "Look inside" button — on the "inside" cue beside Knock while Mallow is in
 * its house, and on the Island journal's "Mallow's house" card. One tap opens the peek (features/house/peekStore.ts):
 * the camera eases above the cottage and the roof lifts off like a toy's. It remembers itself, so focus comes back to
 * it when the peek closes. Looking inside is free. Its name says whose house: "Look inside Mallow’s house".
 */
import { useRef } from 'react';
import clsx from 'clsx';
import { haptic } from '@/design-system';
import { sound } from '@/sound/soundEngine';
import { openPeek, type PeekFrom } from './peekStore';
import { lookInsideLabel } from './words';

/** A little house with its roof lifted off (drawn: no icon font). */
export function RoofOffIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 10.5v6.2h11v-6.2" />
      <path d="M8.6 16.7v-3.2a1.4 1.4 0 0 1 2.8 0v3.2" />
      <path d="M3.2 6.9 10 2.6l6.8 4.3" />
      <path d="M5 9.3h10" strokeDasharray="1.6 1.9" />
    </svg>
  );
}

export function LookInsideButton({ name, from, className, describedBy }: { name: string; from: PeekFrom; className?: string; describedBy?: string }) {
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <button
      ref={ref}
      type="button"
      aria-label={lookInsideLabel(name)}
      aria-describedby={describedBy}
      aria-haspopup="dialog"
      data-look-inside={from}
      onClick={() => {
        sound.play('ui_tap_soft');
        haptic('light');
        openPeek(from, ref.current);
      }}
      className={clsx(
        'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 font-display text-[0.95rem] font-semibold whitespace-nowrap transition active:scale-95 reduced:active:scale-100',
        'bg-surface text-ink ring-2 ring-[#8a5a36]/55 hover:bg-surface-2 dark:bg-surface-2 dark:ring-[#c98a5a]/70 hc:ring-ink',
        className,
      )}
    >
      <RoofOffIcon />
      Look inside
    </button>
  );
}
