/**
 * b10 (Mallow's house): care while Mallow is inside on a short visit. Any care button (Water, Sunshine, Feed, Play,
 * Tuck in) would act on an empty island, so instead this small note says so, plainly: "Mallow is inside. Knock to call
 * it out." with the Knock button (the same button as the "inside" cue's). Asleep inside, care works as it does asleep
 * outside, so this never shows then (features/house/rules.ts `careWaitsForKnock`).
 *
 * A Home card, like the bedtime note: on phones it rests above the nav (the camera frames the island above it), on
 * wide screens in the right-hand column. Not modal: Escape or its close button put it away, focus goes back to the
 * care buttons; it also goes once Mallow is out (or asleep), and after a knock. It never closes by itself on a timer.
 * Its Knock button takes focus as it opens (quietly: no ring for a tap), described by the note's words. Reduced motion:
 * it fades.
 */
import { useEffect, useId, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';
import { focusQuietly, useLayer } from '@/design-system';
import { HouseSticker } from '@/design-system/stickers/house';
import { sound } from '@/sound/soundEngine';
import { KnockButton } from './KnockButton';
import { insideCareText } from './rules';

export function InsideCareNote({ open, name, onClose, returnFocus }: { open: boolean; name: string; onClose: () => void; returnFocus?: RefObject<HTMLElement | null> }) {
  // reduced motion as SettingsSync resolves it on <html> (the app's setting, or the OS on "System"), like CareFan
  const reduce = typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';
  const textId = useId();
  const knockRef = useRef<HTMLDivElement>(null);

  const close = (refocus: boolean) => {
    onClose();
    if (refocus) focusQuietly(returnFocus?.current ?? null);
  };
  useLayer(open, { onEscape: () => close(true), modal: false });
  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => focusQuietly(knockRef.current?.querySelector('button') ?? null), 30);
    return () => window.clearTimeout(t);
  }, [open]);

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.section
          key="inside-care"
          aria-label={insideCareText(name)}
          data-home-card=""
          data-testid="inside-care-note"
          className="fixed inset-x-3 bottom-[calc(var(--nav-h)+var(--safe-bottom)+12px)] z-[45] mx-auto max-w-sm lg:right-[4%] lg:bottom-8 lg:left-auto lg:mx-0 lg:w-96"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 14 }}
          transition={reduce ? { duration: 0.18 } : { type: 'spring', stiffness: 320, damping: 28 }}
        >
          <div className="card-soft flex items-start gap-3 p-4 shadow-[0_18px_40px_-20px_rgba(20,40,30,0.6)] hc:ring-2 hc:ring-ink">
            <span className="shrink-0" aria-hidden>
              <HouseSticker asleep={false} size={52} />
            </span>
            <div className="min-w-0 flex-1">
              <p id={textId} className="font-display text-[1.02rem] leading-snug font-semibold text-ink">
                {insideCareText(name)}
              </p>
              <div ref={knockRef} className="mt-2.5">
                <KnockButton name={name} describedBy={textId} onKnock={() => close(true)} />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.play('ui_tap_soft');
                close(true);
              }}
              className="-mt-1 -mr-1 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft transition hover:bg-surface-2 active:scale-95"
              aria-label="Close"
            >
              <X size={20} strokeWidth={2.4} />
            </button>
          </div>
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  );
}
