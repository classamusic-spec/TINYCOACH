/**
 * Quiet introductions (flavor pass, shell): when parts of the app appear (features/disclosure/rules.ts), one small
 * note in the Today sheet (`#tc-today-notice`, the Calm notes pattern) says what appeared — "New: the Island tab,
 * exploring and Watch." — with two buttons: **Show me** (a spotlight on each new thing, drawn by the Home tour) and
 * **OK**. A garden from before this version gets one "what moved" note instead, with **OK**.
 *
 * - One note at a time; parts that appeared together share one; the next waits until this one is answered.
 * - It waits for a calm Home (`calmNow()`: never over the tour, a story, a dialog, a cinematic or Watch mode) and,
 *   with fewer surprises, for its turn behind the Calm note (`canSurprise`). Once it has appeared it stays in the
 *   sheet's flow (never over the next step) until it is answered: nothing pops up by itself, nothing is lost.
 * - It only fades in (reduced motion included). Loaded lazily by IntroNotesSlot.tsx.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { Button, haptic, useToasts } from '@/design-system';
import { UiArt, type UiSticker } from '@/design-system/stickers/ui';
import { sound } from '@/sound/soundEngine';
import { useProfile } from '@/stores/profileStore';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
// calm: moments wait their turn (calmNow), and with fewer surprises behind the Today note (canSurprise)
import { calmNow } from '@/features/home/moments/calm';
import { canSurprise } from '@/features/calm/momentGate';
import { INTRO_COPY, introMarks } from './copy';
import { dueNote } from './rules';
import { showSpotlight } from './spotlight';
import { markIntroduced, markMovedSeen, useDisclosure } from './unlocks';

/** Home settles first (the hello, the welcome back, a story). */
const SETTLE_MS = 1500;
const TICK_MS = 250;
/** The fewer-surprises gate's name for these notes. */
export const GATE_ID = 'introductions';

/**
 * A calm Home (`calmNow()`, which reads what Home lends the moments chunk: until that has loaded, it isn't calm yet),
 * and nothing else just said or shown (a line, a toast), so the note never arrives in the middle of another moment.
 */
function calm(): boolean {
  try {
    if (!calmNow()) return false;
  } catch {
    return false;
  }
  const line = usePetLineStore.getState();
  return !(line.text && !line.ambient) && useToasts.getState().toasts.length === 0;
}

/** A due note's name ('moved', or its parts joined by '+'), or null. */
const noteId = (n: ReturnType<typeof dueNote>): string | null => (n ? (n.kind === 'moved' ? 'moved' : n.keys.join('+')) : null);

/** The Today sheet's slot (TodayPanel and SimplifiedToday both render it; switching views replaces it). */
function useTodayNoticeSlot(): HTMLElement | null {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = document.getElementById('tc-today-notice');
    if (el !== slot) setSlot(el);
  });
  return slot;
}

export function IntroNotes() {
  const slot = useTodayNoticeSlot();
  // (a string from the store, so the selector's answer is stable; the note itself is read from it)
  const id = useDisclosure((s) => noteId(dueNote(s)));
  const note = id === null ? null : dueNote(useDisclosure.getState());
  const petName = useProfile((s) => s.petName) || 'Mallow';
  // The note on screen this visit: once it has appeared it stays until it is answered.
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (id === null || shown === id) return;
    let calmSince = 0;
    const t = window.setInterval(() => {
      const asked = canSurprise(GATE_ID); // asked every tick, so it's listed while due (fewer surprises)
      if (!asked || !calm()) {
        calmSince = 0;
        return;
      }
      calmSince ||= Date.now();
      if (Date.now() - calmSince < SETTLE_MS) return;
      window.clearInterval(t);
      setShown(id);
    }, TICK_MS);
    return () => window.clearInterval(t);
  }, [id, shown]);

  if (!slot || !note || shown !== id) return null;

  const answer = () => {
    sound.play('ui_tap_soft');
    haptic('light');
  };

  if (note.kind === 'moved') {
    return createPortal(
      <Note art="house" testId="moved-note" text={INTRO_COPY.moved}>
        <Button
          size="sm"
          className="max-[420px]:px-3"
          onClick={() => {
            answer();
            markMovedSeen();
          }}
        >
          {INTRO_COPY.ok}
        </Button>
      </Note>,
      slot,
    );
  }

  const keys = note.keys;
  return createPortal(
    <Note art="sprout" testId="intro-note" text={INTRO_COPY.newThings(keys)}>
      <Button
        size="sm"
        variant="ghost"
        className="max-[420px]:px-3"
        onClick={() => {
          answer();
          markIntroduced(keys);
        }}
      >
        {INTRO_COPY.ok}
      </Button>
      <Button
        size="sm"
        className="max-[420px]:px-3"
        onClick={() => {
          answer();
          showSpotlight({ marks: introMarks(keys, petName), done: () => markIntroduced(keys) });
        }}
      >
        {INTRO_COPY.showMe}
      </Button>
    </Note>,
    slot,
  );
}

/** One note: like the sheet's other notes (the mailbox, the gift, Calm mode's), in its flow. */
function Note({ art, text, testId, children }: { art: UiSticker; text: string; testId: string; children: React.ReactNode }) {
  return (
    <motion.div
      className="card-soft pointer-events-auto flex flex-wrap items-center gap-x-2.5 gap-y-1.5 p-2.5 pl-3 not-first:mt-2 not-last:mb-2"
      role="status"
      data-testid={testId}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#eef6e4] dark:bg-[#263a2c]" aria-hidden>
        <UiArt name={art} size={30} />
      </span>
      <p className="min-w-[8rem] flex-1 text-[0.84rem] leading-snug font-semibold text-ink">{text}</p>
      <div className="ml-auto flex shrink-0 gap-1.5">{children}</div>
    </motion.div>
  );
}
