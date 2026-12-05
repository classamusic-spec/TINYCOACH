/**
 * After tucking the companion in: "One tiny line about today?" — a small, non-modal card above the nav.
 * The tuck has already happened (this never stands in its way), it's offered at most once a day, and Skip
 * (or Escape) simply lets it go. The line stays on this device, in the Memory Jar.
 * Watch mode hides the interface, so the card steps aside while the island is watched and comes back after (audit
 * 2026-12-02: it stayed on screen over Watch). On the first day it also carries Mallow's plan for tomorrow, if Mallow
 * hasn't said it yet (moments/tomorrow.ts).
 * b10 (Mallow's house): under "Mallow is snuggled in." a quiet "Sleeping outside · Change" (or "inside") says where it
 * sleeps; "Change" opens the place card (features/house/SleepingLine.tsx).
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Moon } from 'lucide-react';
import { haptic, toast, useLayer } from '@/design-system';
import { preloadStoryStickers, storyIcon } from '@/design-system/stickers/storyLazy';
import { todayKey } from '@/game/services/progression';
import { sound } from '@/sound/soundEngine';
import { useMemories } from '@/stores/memoryStore';
import { useProfile } from '@/stores/profileStore';
import { useWatch } from '@/features/watch/watchStore';
import { tomorrowDue, markTomorrowSaid } from '@/features/home/moments/tomorrow';
// b10 (Mallow's house): where it sleeps, and a way to change it
import { SleepingLine } from '@/features/house/SleepingLine';
import { NoteComposer } from './NoteComposer';

export function TuckNoteOffer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const petName = useProfile((s) => s.petName) || 'Mallow';
  const reduce = useReducedMotion();
  const watching = useWatch((s) => s.watching);
  const shown = open && !watching;
  // Day one: tucked in before Mallow mentioned tomorrow, so the card says it (decided once, as the card opens)
  const [tomorrow, setTomorrow] = useState(false);

  // Showing it is the day's one offer, whatever happens next. (Its thank-you toast draws the jar: warm that art now.)
  useEffect(() => {
    if (!open) return;
    useMemories.getState().markNoteOffered(todayKey());
    preloadStoryStickers();
    if (tomorrowDue(todayKey())) {
      markTomorrowSaid();
      setTomorrow(true);
    }
  }, [open]);

  // A small card, not a modal: the app stays usable, but Escape reaches it only when it's the topmost layer.
  useLayer(shown, { onEscape: onClose, modal: false });

  const keep = (text: string) => {
    const note = useMemories.getState().addNote(todayKey(), text);
    onClose();
    if (!note) return;
    sound.play('success_soft_chime');
    haptic('success');
    toast({
      icon: storyIcon('jar'),
      title: 'Kept in your Memory Jar',
      body: `Sweet dreams to you and ${petName}.`,
      actionLabel: 'See jar',
      onAction: () => navigate('/memories'),
    });
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {shown && (
        <motion.section
          key="tuck-note"
          aria-label="A tiny note about today"
          // (b4 r4, home) a Home card: on phones the camera frames Mallow in the band above it (D-138); wide screens dock
          // it in the right-hand column like Home's cards, clear of Mallow, the care dock and the nav (it sat over them)
          data-home-card=""
          className="fixed inset-x-3 bottom-[calc(var(--nav-h)+var(--safe-bottom)+12px)] z-[45] mx-auto max-w-sm lg:right-[4%] lg:bottom-8 lg:left-auto lg:mx-0 lg:w-96"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        >
          <div className="card-soft p-4 shadow-[0_18px_40px_-20px_rgba(20,40,30,0.6)]">
            <div className="mb-2 flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#ece9ff] text-[#5358c4] dark:bg-[#2a2948] dark:text-[#c9c4f5]" aria-hidden>
                <Moon size={18} strokeWidth={2.4} />
              </span>
              <p className="text-sm font-bold text-ink-soft">{petName} is snuggled in.</p>
            </div>
            <SleepingLine />
            {tomorrow && <p className="mb-2 text-sm text-ink-soft">Tomorrow, {petName} might pack its bag and explore.</p>}
            <NoteComposer label="One tiny line about today?" hint="Only if you like. It stays on this device, in your Memory Jar." onSave={keep} onSkip={onClose} />
          </div>
        </motion.section>
      )}
    </AnimatePresence>,
    document.body,
  );
}
