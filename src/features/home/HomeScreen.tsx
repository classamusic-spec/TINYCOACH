/**
 * Home — the companion's living island on top, today's tiny steps below
 * (a side panel on wide screens). The 3D world shows through everywhere
 * the UI is transparent; taps on the companion reach the canvas.
 */
import { useEffect, useRef, useState } from 'react';
import { useCompanionAsleep } from './useCompanionAsleep';
import { motion, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { useStageView, useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { stageDef } from '@/game/rules/evolution';
import { HomeHud } from './HomeHud';
import { CareDock } from './CareDock';
import { ThoughtBubble } from './ThoughtBubble';
import { TodayPanel } from './TodayPanel';
import { SimplifiedToday } from './SimplifiedToday';
import { WelcomeBack } from './WelcomeBack';
import { ExpeditionCard } from './ExpeditionCard';
import { FindMoment } from './FindMoment';
import { WeekCard } from './WeekCard';
import { IslandMoments } from './IslandMoments';
import { SeasonMomentSlot } from './SeasonMomentSlot';
import { useToday } from './useToday';
import { useIsDesktop, useMediaQuery } from '@/accessibility/useMediaQuery';
import { useViewportHeight } from '@/accessibility/useViewportHeight';
import { useToastSlot } from '@/design-system';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { QuietBoundary } from '@/app/ErrorBoundary';
import { MOMENTS_HOST } from './momentsHost';
import { CalmNotesSlot } from '@/features/calm/CalmNotesSlot';
import { TimerPillSlot, TodayToolsHost } from '@/features/focus/TodaySlots';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';
import { useWatch } from '@/features/watch/watchStore';
// flavor pass (shell): what's shown yet (its quiet notes ride with the moments chunk: features/disclosure/IntroNotes),
// and the checks that let new parts appear when the app opens or a new day begins. Imported here for its effects:
// Home loads with the app on every route and no lazy screen imports it, so the stores it reads stay where they are.
import { useShown } from '@/features/disclosure/unlocks';
import '@/features/disclosure/check';

/** The quiet milestones (morning wake, visitors' first arrivals, collections, anniversaries) ride in a lazy chunk. */
const homeMoments = lazyModule(() => import('./moments/HomeMoments'));
function Moments() {
  const m = homeMoments.use();
  return m ? <m.HomeMoments host={MOMENTS_HOST} /> : null;
}

/** Width of the Today panel on wide screens (the world area is everything left of it). */
const WORLD_PANEL_W = 470;

export function HomeScreen() {
  useStageView('home');
  const experience = useSettings((s) => s.experience);
  const asleep = useCompanionAsleep();
  const cinematic = useStage((s) => s.cinematic);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const stage = useProgress((s) => s.stage);
  const today = useToday();
  const worldHour = useStage((s) => s.renderedHour);
  const hour = worldHour ?? today.hour;
  const reduce = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  // Collapsing the sheet returns its list to the top, so the greeting, "+" and suggestion are what peeks out.
  useEffect(() => {
    if (!expanded) document.getElementById('tc-today-scroll')?.scrollTo({ top: 0 });
  }, [expanded]);
  // focus batch: a quick timer's sheet asks the Today sheet to rest, so the companion is seen working alongside.
  useEffect(() => {
    const rest = () => setExpanded(false);
    window.addEventListener(TODAY_REST_EVENT, rest);
    return () => window.removeEventListener(TODAY_REST_EVENT, rest);
  }, []);
  const [hudBottom, setHudBottom] = useState(96);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const setBand = useStage((s) => s.setBand);
  const hatched = useProgress((s) => s.hatched);
  const endCinematic = useStage((s) => s.endCinematic);
  // A hatch cinematic never belongs on Home; clear any stale one defensively.
  useEffect(() => {
    if (cinematic?.kind === 'hatch' && hatched) endCinematic();
  }, [cinematic, hatched, endCinematic]);
  // flavor pass (watch): Watch mode hides the interface the same way an evolution does
  const watching = useWatch((s) => s.watching);
  const hide = (!!cinematic && cinematic.kind === 'evolve') || watching;
  const week = useShown('week');
  const desktop = useIsDesktop();
  const vh = useViewportHeight();
  const textScale = useSettings((s) => s.textScale);
  // Landscape phones have no height for a column of care buttons: they sit in one row under the HUD instead.
  const landscape = useMediaQuery('(orientation: landscape) and (max-height: 520px)') && !desktop;
  // Rest the sheet so the next tiny step is visible above the nav, even on short phones (the sheet's content grows
  // with larger text, so does the room it gets)…
  const baseTop = Math.round(
    experience === 'simplified' ? Math.max(vh * 0.42, vh - 430 * textScale) : Math.max(vh * 0.44, vh - 372 * textScale),
  );
  // …but never over a care button: with larger text or in landscape the dock used to end up under the sheet.
  const [dockBottom, setDockBottom] = useState(0);
  const restTop = desktop ? baseTop : Math.max(baseTop, dockBottom ? dockBottom + 8 : 0);
  // Larger text makes the care dock taller; if it would run under the sheet, fold it into a 2×2 grid.
  const [dockCompact, setDockCompact] = useState(false);
  useEffect(() => setDockCompact(false), [vh, textScale, experience]);
  useEffect(() => {
    if (desktop || dockCompact || landscape) return;
    const t = window.setTimeout(() => {
      const bottom = document.getElementById('tc-care-dock')?.getBoundingClientRect().bottom ?? 0;
      if (bottom > baseTop - 6) setDockCompact(true);
    }, 150);
    return () => window.clearTimeout(t);
  }, [desktop, dockCompact, landscape, baseTop, vh, textScale]);
  useEffect(() => {
    if (desktop) return;
    const t = window.setTimeout(() => {
      setDockBottom(Math.round(document.getElementById('tc-care-dock')?.getBoundingClientRect().bottom ?? 0));
    }, 220);
    return () => window.clearTimeout(t);
  }, [desktop, dockCompact, landscape, hudBottom, vh, textScale, experience]);
  useEffect(() => {
    const measure = () => {
      const hudBottom = hudRef.current?.getBoundingClientRect().bottom ?? 120;
      setHudBottom(Math.round(hudBottom));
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
  // Toasts (a step's "+XP · Undo") stay off the HUD, the care dock, the companion's face and the next-step card:
  // phones stack them just under the HUD, left of the dock (full width while the sheet is up and the dock hidden);
  // wide screens keep them in the world area above the nav, clear of the Today panel (D-067). A landscape phone's
  // world strip is all companion, so there they keep the usual place above the nav.
  const setToastSlot = useToastSlot((s) => s.setSlot);
  useEffect(() => {
    const publish = () => {
      const vw = window.innerWidth;
      if (landscape) {
        setToastSlot(null);
        return;
      }
      if (desktop) {
        const navTop = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect().top ?? vh - 94;
        setToastSlot({ edge: 'bottom', offset: Math.round(vh - navTop + 12), left: 16, right: WORLD_PANEL_W + 16, single: true });
        return;
      }
      if (expanded) {
        // the sheet is up: its header (+, the brain dump) sits where the top stack would, so toasts take the usual
        // place above the nav (audit 2026-12-02: a toast covered the expanded sheet's buttons)
        const navTop = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect().top ?? vh - 94;
        setToastSlot({ edge: 'bottom', offset: Math.round(vh - navTop + 12), left: 16, right: 16, single: true });
        return;
      }
      const dockLeft = document.getElementById('tc-care-dock')?.getBoundingClientRect().left ?? vw - 76;
      setToastSlot({ edge: 'top', offset: hudBottom + 8, left: 16, right: Math.max(16, Math.round(vw - dockLeft + 8)), single: true });
    };
    publish();
    // again once the dock has settled (it may fold into a 2×2 grid, and larger text widens it)
    const t = window.setTimeout(publish, 400);
    window.addEventListener('resize', publish);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', publish);
    };
  }, [desktop, landscape, expanded, hudBottom, vh, dockCompact, textScale, setToastSlot]);
  useEffect(() => () => setToastSlot(null), [setToastSlot]);

  return (
    <main className="pointer-events-none fixed inset-0 z-10" aria-label="Home">
      <h1 className="sr-only">
        {petName} the {stageDef(stage).name} {asleep ? 'is napping' : 'is hanging out'} on its floating island garden.
      </h1>

      <motion.div
        ref={hudRef}
        id="tc-hud"
        className="absolute inset-x-0 top-0 px-4 pt-[calc(var(--safe-top)+12px)] lg:right-[470px]"
        animate={{ opacity: hide ? 0 : 1, y: hide ? -30 : 0 }}
        transition={{ duration: 0.5 }}
      >
        <HomeHud hour={hour} showGreeting={desktop} />
        {/* focus batch: a running timer's pill (part of the HUD, so the dock, toasts and lines stay below it; it asks
            for the HUD to be measured again as it comes and goes) */}
        <TimerPillSlot />
      </motion.div>

      <motion.div
        id="tc-care-dock"
        className={clsx(
          'absolute top-[calc(var(--safe-top)+104px)] right-3 lg:top-[30%] lg:right-[486px]',
          expanded && 'max-lg:opacity-0',
        )}
        // phones: start just under the HUD card, which grows with larger text
        style={desktop ? undefined : { top: Math.max(hudBottom + 8, 104) }}
        animate={{ opacity: hide ? 0 : 1, x: hide ? 40 : 0 }}
      >
        <CareDock compact={dockCompact} orientation={landscape ? 'horizontal' : 'vertical'} />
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
          top: hide ? vh + 40 : desktop ? 16 : expanded ? Math.min(restTop, hudBottom + 10) : restTop,
          opacity: hide ? 0 : 1,
        }}
        style={{ top: desktop ? 16 : restTop }}
        transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 240, damping: 30 }}
      >
        <button
          type="button"
          className="mx-auto -my-2 flex h-11 w-28 shrink-0 cursor-grab touch-none items-center justify-center lg:hidden"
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
        <motion.div
          id="tc-today-scroll"
          layoutScroll
          className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] [scroll-padding-bottom:calc(var(--nav-h)+var(--safe-bottom)+16px)] px-4 pt-1 pb-[calc(var(--nav-h)+var(--safe-bottom)+20px)] lg:px-5 lg:pt-5 lg:pb-6 lg:[scroll-padding-bottom:16px]"
        >
          {experience === 'simplified' ? <SimplifiedToday /> : <TodayPanel />}
        </motion.div>
        {/* Short soft edge where the list tucks under the docked nav (the nav itself is opaque). */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[calc(var(--nav-h)+var(--safe-bottom)+14px)] rounded-b-[inherit] bg-[linear-gradient(to_bottom,transparent_0,var(--tc-surface)_14px)] lg:h-8 lg:bg-[linear-gradient(to_bottom,transparent,var(--tc-surface))]"
        />
      </motion.section>
      {/* (the first-run tour and "Show me" ride in the moments chunk below: CoachMarks.tsx) */}
      {/* One-time moments stay mounted through an evolution (each hides itself during a cinematic), so a
          welcome back or a week card that was waiting is still there when the reveal ends. */}
      <WelcomeBack />
      <ExpeditionCard />
      <FindMoment />
      {/* flavor pass (shell): the week card from the third day showed up */}
      {week && <WeekCard />}
      <QuietBoundary name="moments">
        <Moments />
      </QuietBoundary>
      <IslandMoments />
      <SeasonMomentSlot />
      {/* calm: Calm mode's Today notes — what's waiting ("Show me"), an evolution to watch, resets added to today */}
      <CalmNotesSlot />
      {/* focus batch: Today's helpers (steps, timers, the brain dump) and the quick timer's watcher */}
      <TodayToolsHost where="home" />
    </main>
  );
}
