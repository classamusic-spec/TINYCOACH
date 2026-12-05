/**
 * b10 (Mallow's house): the Knock button, the accessible way to knock on Mallow's door (the 3D canvas is aria-hidden).
 * It emits the same `house:knock` a tap on the cottage does (game/core/events.ts), with whether Mallow is inside right
 * now; the world answers (Mallow comes out, or the ajar door lets out a few sleepy "z"s) and Mallow says a line (lines/house.ts). Its
 * word is "Knock"; for a moment after a tap it says "Knocked" with a check, so the tap has a visible answer even before
 * the world's (never animation alone). Its name says whose door: "Knock on Mallow’s door".
 */
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';
import { Check, DoorClosed } from 'lucide-react';
import { haptic } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { knockLabel } from './words';

/** How long the button says "Knocked" after a tap (ms). */
export const KNOCKED_MS = 2200;

/** A knock from the interface: the same event as a tap on the cottage. */
export function knock(): void {
  gameEvents.emit('house:knock', { inside: useStage.getState().inside });
}

export function KnockButton({ name, className, describedBy, onKnock }: { name: string; className?: string; describedBy?: string; onKnock?: () => void }) {
  const [knocked, setKnocked] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      aria-label={knockLabel(name)}
      aria-describedby={describedBy}
      data-knocked={knocked || undefined}
      onClick={() => {
        sound.play('ui_tap_soft');
        haptic('light');
        knock();
        setKnocked(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setKnocked(false), KNOCKED_MS);
        onKnock?.();
      }}
      className={clsx(
        'inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 font-display text-[0.95rem] font-semibold whitespace-nowrap transition active:scale-95',
        'bg-[#8a5a36] text-white shadow-[0_1px_0_rgba(255,255,255,0.35)_inset,0_-2px_0_rgba(0,0,0,0.18)_inset] hover:bg-[#7a4c2b] dark:bg-[#c98a5a] dark:text-[#2b1a0c] dark:hover:bg-[#d69a6c] hc:bg-ink hc:text-surface',
        className,
      )}
    >
      {knocked ? <Check size={18} strokeWidth={2.6} aria-hidden /> : <DoorClosed size={18} strokeWidth={2.4} aria-hidden />}
      {knocked ? 'Knocked' : 'Knock'}
    </button>
  );
}
