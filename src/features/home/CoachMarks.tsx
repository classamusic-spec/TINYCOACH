/**
 * First-run Home tour: three gentle spotlights (next step, care, Sunbeam).
 * Skippable at any point, shown once (profile.tutorialDone), paused during
 * cinematics, instant under reduced motion. Adult Home only — the Little
 * Sprouts app never mounts it.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Button } from '@/design-system';
import { useProfile } from '@/stores/profileStore';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';

interface Mark {
  target: string;
  title: string;
  body: (pet: string) => string;
}

const MARKS: Mark[] = [
  {
    target: 'tc-next-step',
    title: 'One tiny step at a time',
    body: (pet) => `${pet} suggests a next step. Tap the big circle when it’s done — that’s the whole trick.`,
  },
  {
    target: 'tc-care-dock',
    title: 'Care, whenever you like',
    body: (pet) => `Water, sunshine, play and naps make ${pet} glow. It’s always optional — ${pet} never gets sad if you’re busy.`,
  },
  {
    target: 'tc-sunbeam',
    title: 'Fill today’s Sunbeam',
    body: (pet) => `Every tiny step adds a sunbeam. Finish today’s tiny steps and ${pet} sends you a postcard from the garden.`,
  },
];

const PAD = 8;

export function CoachMarks() {
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const onboarded = useProfile((s) => s.onboarded);
  const setProfile = useProfile((s) => s.set);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const cinematic = useStage((s) => s.cinematic);
  const reduce = useReducedMotion();
  const [marks, setMarks] = useState<Mark[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [vw, setVw] = useState(() => window.innerWidth);
  const [vh, setVh] = useState(() => window.innerHeight);
  const nextRef = useRef<HTMLButtonElement>(null);
  const active = onboarded && !tutorialDone && !cinematic;

  // Wait for Home to settle, then keep only the spotlights whose targets exist.
  useEffect(() => {
    if (!active || marks) return;
    const t = window.setTimeout(() => {
      const found = MARKS.filter((m) => document.getElementById(m.target));
      if (found.length) setMarks(found);
    }, reduce ? 300 : 1100);
    return () => window.clearTimeout(t);
  }, [active, marks, reduce]);

  const mark = marks?.[i] ?? null;
  const open = active && !!mark;

  // Bring the target into view (the Sunbeam lives further down the sheet on phones).
  useEffect(() => {
    if (!open || !mark) return;
    const el = document.getElementById(mark.target);
    el?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    nextRef.current?.focus({ preventScroll: true });
  }, [open, mark, reduce]);

  // Track the target every frame (sheet springs, scrolling, resizes).
  useLayoutEffect(() => {
    if (!open || !mark) return;
    let raf = 0;
    const tick = () => {
      const el = document.getElementById(mark.target);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect((p) =>
          p && Math.abs(p.x - r.left) < 0.5 && Math.abs(p.y - r.top) < 0.5 && Math.abs(p.w - r.width) < 0.5 && Math.abs(p.h - r.height) < 0.5
            ? p
            : { x: r.left, y: r.top, w: r.width, h: r.height },
        );
      }
      setVw(window.innerWidth);
      setVh(window.innerHeight);
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [open, mark]);

  const close = () => {
    setProfile({ tutorialDone: true });
    document.getElementById('tc-today-scroll')?.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };
  const advance = () => {
    sound.play('ui_tap_soft');
    if (!marks || i >= marks.length - 1) close();
    else setI(i + 1);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!open || !mark || !marks) return null;

  const r = rect ?? { x: vw / 2 - 40, y: vh / 2 - 40, w: 80, h: 80 };
  const hole = { left: r.x - PAD, top: r.y - PAD, width: r.w + PAD * 2, height: r.h + PAD * 2 };
  const tipW = Math.min(330, vw - 24);
  const below = hole.top + hole.height / 2 < vh * 0.5;
  const tipLeft = Math.min(Math.max(12, hole.left + hole.width / 2 - tipW / 2), vw - tipW - 12);
  const last = i === marks.length - 1;

  // Portal to <body>: Home's <main> is its own stacking context, and the tour must sit above the tab bar too.
  return createPortal(
    <div className="pointer-events-auto fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-labelledby="tc-coach-title" aria-describedby="tc-coach-body">
      {/* Scrim with a soft spotlight cut-out (box-shadow trick); swallows taps around it. */}
      <motion.div
        className="pointer-events-auto absolute rounded-[1.8rem] ring-2 ring-white/85"
        style={{ boxShadow: '0 0 0 200vmax rgba(8, 18, 12, 0.62)' }}
        initial={false}
        animate={hole}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 260, damping: 30 }}
        aria-hidden
      />
      <AnimatePresence mode="wait">
        <motion.div
          key={mark.target}
          className="absolute rounded-[1.5rem] bg-surface p-4 shadow-[0_24px_50px_-20px_rgba(0,0,0,0.55)] ring-1 ring-line"
          style={{
            width: tipW,
            left: tipLeft,
            ...(below ? { top: Math.min(hole.top + hole.height + 12, vh - 190) } : { bottom: Math.max(12, vh - hole.top + 12) }),
          }}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: below ? -8 : 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={reduce ? { duration: 0.1 } : { type: 'spring', stiffness: 380, damping: 30 }}
        >
          <p className="text-[0.7rem] font-extrabold tracking-[0.12em] text-[#4b7a3a] uppercase dark:text-lime">
            Quick tour · {i + 1} of {marks.length}
          </p>
          <h2 id="tc-coach-title" className="mt-1 font-display text-[1.2rem] leading-tight font-semibold text-ink">
            {mark.title}
          </h2>
          <p id="tc-coach-body" className="mt-1 text-[0.92rem] text-ink-soft">
            {mark.body(petName)}
          </p>
          <div className="mt-3 flex items-center justify-between gap-2">
            <button type="button" onClick={close} className="min-h-11 rounded-full px-3 text-sm font-bold text-ink-faint hover:bg-surface-2 hover:text-ink-soft">
              Skip tour
            </button>
            <Button ref={nextRef} size="md" onClick={advance}>
              {last ? 'Got it' : 'Next'}
            </Button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}
