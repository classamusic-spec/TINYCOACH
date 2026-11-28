/**
 * Home — the companion's living island on top, today's tiny steps below
 * (a side panel on wide screens). The 3D world shows through everywhere
 * the UI is transparent; taps on the companion reach the canvas.
 */
import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { useStageView, useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { stageDef } from '@/game/rules/evolution';
import { HomeHud } from './HomeHud';
import { CareDock } from './CareDock';
import { ThoughtBubble } from './ThoughtBubble';
import { TodayPanel } from './TodayPanel';
import { SimplifiedToday } from './SimplifiedToday';
import { useToday } from './useToday';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { useViewportHeight } from '@/accessibility/useViewportHeight';

export function HomeScreen() {
  useStageView('home');
  const experience = useSettings((s) => s.experience);
  const asleep = usePet((s) => s.asleep);
  const cinematic = useStage((s) => s.cinematic);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const stage = useProgress((s) => s.stage);
  const today = useToday();
  const worldHour = useStage((s) => s.renderedHour);
  const hour = worldHour ?? today.hour;
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const setBand = useStage((s) => s.setBand);
  const hatched = useProgress((s) => s.hatched);
  const endCinematic = useStage((s) => s.endCinematic);
  // A hatch cinematic never belongs on Home; clear any stale one defensively.
  useEffect(() => {
    if (cinematic?.kind === 'hatch' && hatched) endCinematic();
  }, [cinematic, hatched, endCinematic]);
  const hide = !!cinematic && cinematic.kind === 'evolve';
  const desktop = useIsDesktop();
  const vh = useViewportHeight();
  // Rest the sheet so the next tiny step is always visible above the nav, even on short phones.
  const restTop = Math.round(experience === 'simplified' ? Math.max(vh * 0.42, vh - 430) : Math.max(vh * 0.44, vh - 372));
  useEffect(() => {
    const measure = () => {
      const hudBottom = hudRef.current?.getBoundingClientRect().bottom ?? 120;
      const vw = window.innerWidth;
      setBand(
        desktop
          ? { top: 0.1, bottom: 0.94, left: 0.02, right: Math.max(0.4, (vw - 470) / vw) }
          : { top: Math.min(0.4, (hudBottom + 6) / vh), bottom: restTop / vh, left: 0, right: 1 },
      );
    };
    measure();
    const t = window.setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
      setBand(null);
    };
  }, [desktop, vh, restTop, setBand]);

  return (
    <main className="pointer-events-none fixed inset-0 z-10" aria-label="Home">
      <h1 className="sr-only">
        {petName} the {stageDef(stage).name} {asleep ? 'is napping' : 'is hanging out'} on its floating island garden.
      </h1>

      <motion.div
        ref={hudRef}
        className="absolute inset-x-0 top-0 px-4 pt-[calc(var(--safe-top)+12px)] lg:right-[470px]"
        animate={{ opacity: hide ? 0 : 1, y: hide ? -30 : 0 }}
        transition={{ duration: 0.5 }}
      >
        <HomeHud hour={hour} showGreeting={desktop} />
      </motion.div>

      <motion.div
        className={clsx(
          'absolute top-[calc(var(--safe-top)+104px)] right-3 lg:top-[30%] lg:right-[486px]',
          expanded && 'max-lg:opacity-0',
        )}
        animate={{ opacity: hide ? 0 : 1, x: hide ? 40 : 0 }}
      >
        <CareDock />
      </motion.div>

      <ThoughtBubble hour={hour} asleep={asleep} hidden={expanded} />

      <motion.section
        aria-label="Today's tiny steps"
        className={clsx(
          'pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-[2rem] bg-surface/95 shadow-[0_-18px_50px_-24px_rgba(20,40,30,0.45)] ring-1 ring-line backdrop-blur-xl',
          'lg:inset-auto lg:top-4 lg:right-4 lg:bottom-4 lg:w-[440px] lg:rounded-[2rem]',
        )}
        initial={false}
        animate={{
          top: hide ? vh + 40 : desktop ? 16 : expanded ? 84 : restTop,
          opacity: hide ? 0 : 1,
        }}
        style={{ top: desktop ? 16 : restTop }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 240, damping: 30 }}
      >
        <button
          type="button"
          className="mx-auto flex h-7 w-24 shrink-0 cursor-grab touch-none items-center justify-center lg:hidden"
          aria-label={expanded ? 'Collapse today' : 'Expand today'}
          aria-expanded={expanded}
          onClick={() => {
            if (!drag.current?.moved) setExpanded((v) => !v);
          }}
          onPointerDown={(e) => {
            drag.current = { y: e.clientY, moved: false };
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const dy = e.clientY - drag.current.y;
            if (Math.abs(dy) > 24) {
              drag.current.moved = true;
              setExpanded(dy < 0);
            }
          }}
          onPointerUp={() => {
            window.setTimeout(() => (drag.current = null), 0);
          }}
        >
          <span className="h-1.5 w-11 rounded-full bg-ink-faint/45" />
        </button>
        <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] px-4 pt-1 pb-[calc(var(--nav-h)+var(--safe-bottom)+24px)] lg:px-5 lg:pt-5 lg:pb-6">
          {experience === 'simplified' ? <SimplifiedToday /> : <TodayPanel />}
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[calc(var(--nav-h)+var(--safe-bottom)+30px)] rounded-b-[inherit] bg-[linear-gradient(to_bottom,transparent,var(--tc-surface)_62%)] lg:h-10"
        />
      </motion.section>
    </main>
  );
}
