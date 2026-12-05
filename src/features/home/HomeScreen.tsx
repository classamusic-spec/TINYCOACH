/**
 * Home — the companion's living island on top, today's tiny steps below
 * (a side panel on wide screens). The 3D world shows through everywhere
 * the UI is transparent; taps on the companion reach the canvas.
 *
 * b4/home (retention 4, "give the island room on phones"): on phones the island is the hero. From the top: a slim
 * one-row HUD; one message lane under it (a toast or Mallow's speech, one at a time); the island, with the place's
 * landmark in view beside Mallow; one round care button just above the sheet at the right edge (its five actions fan
 * out around it); and the Today sheet's one-row peek (its handle, any note waiting, the next tiny step, still one tap
 * to complete) right above the nav. Pull it up, tap it or reach it with the keyboard to see everything. The numbers
 * live in homeLayout.ts; wide screens keep the side panel and the dock.
 *
 * b4 r3: the open sheet makes way for what plays on the island — a tap's check in it rests it at its peek while the
 * tiny step's moment plays, a Home card over it rests it under the card — and it comes back open where the list was
 * (sheetRest.ts). Its header stays in view while the list scrolls (index.css today-head).
 * b4 r4: every input makes way — the keyboard and screen readers lower it to "make way" (about half the screen) with
 * the focused row in view — and the moment waits until it has rested; its list never moves while it does.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useCompanionAsleep } from './useCompanionAsleep';
import { motion } from 'motion/react';
import clsx from 'clsx';
import { useStageView, useStage } from '@/game/scene/stageStore';
import { useSettings } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { stageDef } from '@/game/rules/evolution';
import { HomeHud } from './HomeHud';
import { CareDock } from './CareDock';
import { CareFan } from './CareFan';
import { ThoughtBubble } from './ThoughtBubble';
import { TodayPanel } from './TodayPanel';
import { SimplifiedToday } from './SimplifiedToday';
import { WelcomeBack } from './WelcomeBack';
import { ExpeditionCard, useReduceMotion } from './ExpeditionCard';
import { FindMoment } from './FindMoment';
import { IslandMoments } from './IslandMoments';
import { SeasonMomentSlot } from './SeasonMomentSlot';
import { useToday } from './useToday';
import { FAN, LANE_GAP, PEEK_MIN, PEEK_PAD, TODAY_OPEN_EVENT, laneHeight, peekRestTop, phoneBand, sheetMove } from './homeLayout';
import { useLaneTaken } from './cardRest';
import type { RestKind, SheetGeo, SheetRest } from './sheetRest';
import { useIsDesktop } from '@/accessibility/useMediaQuery';
import { useViewportHeight } from '@/accessibility/useViewportHeight';
import { lastInputModality, modalLayerOpen, useDialogPlace, useToastSlot, useToasts } from '@/design-system';
import { gameEvents } from '@/game/core/events';
import { STEP_BEAT_MS, celebrationNextIn } from './moments/sequence';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { QuietBoundary } from '@/app/ErrorBoundary';
import { MOMENTS_HOST } from './momentsHost';
import { CalmNotesSlot } from '@/features/calm/CalmNotesSlot';
import { TimerPillSlot, TodayToolsHost } from '@/features/focus/TodaySlots';
// b10 (Mallow's house): the "inside" cue in the HUD, and Mallow's answer to a knock (a few bytes; the rest is lazy)
import { HouseCueSlot, HouseLines } from '@/features/house/HouseSlot';
// b11 (Mallow's house): a peek inside hides the interface too, and makes it inert (its controls are their own layer)
import { usePeek } from '@/features/house/peekStore';
import { TODAY_REST_EVENT } from '@/features/focus/todayTools';
import { useWatch } from '@/features/watch/watchStore';
import { useTimelapse } from '@/features/marks/timelapseStore';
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

/**
 * b4/home: Week in bloom's Monday card (from the third day showed up, once a week) rides in its own chunk, fetched
 * when the week strip is shown; the card opens by itself a moment after Home settles, by which time it's here.
 */
const weekCard = lazyModule(() => import('./WeekCard'));

/** b4 r2: where Home's open cards rest (cardWatch.ts), in its own small chunk, fetched as Home opens. */
const cardWatch = lazyModule(() => import('./cardWatch'));
function Week() {
  const m = weekCard.use();
  return m ? <m.WeekCard /> : null;
}

/** Width of the Today panel on wide screens (the world area is everything left of it). */
const WORLD_PANEL_W = 470;
/** The docked nav's height before it is measured (its CSS height, 76 px, without a safe area). */
const NAV_H = 76;
/** How far a pull on the sheet must travel before it opens or closes. */
const PULL = 24;
/** b4 r3: the sheet as the person left it (no rest under way); (b4 r4) `kind`: where Home rests it. */
const REST0: { on: boolean; kind: RestKind; auto: boolean } = { on: false, kind: 'peek', auto: false };

/** The docked nav's top edge (px), or null while it is away (a cinematic or Watch mode slides it off the screen). */
function navTopNow(vh: number): number | null {
  const r = document.querySelector('nav[aria-label="Main"] > div')?.getBoundingClientRect();
  return r && r.height > 0 && r.top < vh - 20 ? Math.round(r.top) : null;
}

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
  // (b4 r2: the app's motion setting as well as the OS's: the sheet moves at once under reduced motion)
  const reduce = useReduceMotion();
  const calm = useSettings((s) => s.calm?.lowStim);
  // `open`: the person's own choice. b4 r3 (home): on phones the open sheet rests at its peek for a while — the tiny
  // step's moment, a Home card over it — and comes back as it was (sheetRest.ts, in the card watch's chunk); `rest.auto`:
  // Home moved it (an ease, gentler in Calm mode; in one step under reduced motion: homeLayout.ts sheetMove)
  const [open, setOpen] = useState(false);
  const [rest, setRest] = useState(REST0);
  // b4 r4: where "make way" rests the sheet (px), while one is planned or under way (the camera frames Mallow above it)
  const [way, setWay] = useState<number | null>(null);
  // `full`: open all the way. (b4 r4: while Home rests it, the list keeps its open layout, so nothing in it moves)
  const full = open && !rest.on;
  const fullRef = useRef(full);
  fullRef.current = full;
  const openRef = useRef(open);
  openRef.current = open;
  const restRef = useRef(rest);
  restRef.current = rest;
  const restCtl = useRef<SheetRest | null>(null);
  // Closing the sheet returns its list to the top, so what peeks out is the next step (and any note). (b4 r4: Home's
  // own rests never jump the list: it keeps its place, or follows the sheet frame by frame, sheetRest.ts)
  useLayoutEffect(() => {
    if (!open) document.getElementById('tc-today-scroll')?.scrollTo({ top: 0 });
  }, [open]);
  /** b4 r4: the layout "make way" is worked out from (sheetRest.ts), as laid out now. */
  const geo = useRef<SheetGeo>({ vh: 0, navTop: 0, laneBottom: 0, openTop: 0, restTop: 0 });
  /** The person opens or closes the sheet: whatever Home had planned for it ends. */
  const show = (v: boolean) => {
    restCtl.current?.cancel(v);
    setOpen(v);
    setRest(REST0);
    setWay(null);
  };
  // focus batch: a quick timer's sheet asks the Today sheet to rest, so the companion is seen working alongside;
  // b4/home: the tour and "Show me" ask it to open, to light something inside it
  useEffect(() => {
    const rest = () => show(false);
    const open = () => show(true);
    window.addEventListener(TODAY_REST_EVENT, rest);
    window.addEventListener(TODAY_OPEN_EVENT, open);
    return () => {
      window.removeEventListener(TODAY_REST_EVENT, rest);
      window.removeEventListener(TODAY_OPEN_EVENT, open);
    };
    // (show only reads refs and setters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [hudBottom, setHudBottom] = useState(72);
  const drag = useRef<{ y: number; moved: boolean } | null>(null);
  const lastScroll = useRef(0);
  const hudRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const setBand = useStage((s) => s.setBand);
  const hatched = useProgress((s) => s.hatched);
  const endCinematic = useStage((s) => s.endCinematic);
  // A hatch cinematic never belongs on Home; clear any stale one defensively.
  useEffect(() => {
    if (cinematic?.kind === 'hatch' && hatched) endCinematic();
  }, [cinematic, hatched, endCinematic]);
  // flavor pass (watch): Watch mode hides the interface the same way an evolution does
  const watching = useWatch((s) => s.watching);
  // (b7 marks) and so does the monthly time-lapse (features/marks)
  const timelapse = useTimelapse((s) => s.open);
  const peeking = usePeek((s) => s.open);
  const hide = (!!cinematic && cinematic.kind === 'evolve') || watching || timelapse || peeking;
  const week = useShown('week');
  const desktop = useIsDesktop();
  const vh = useViewportHeight();
  const textScale = useSettings((s) => s.textScale);
  // (short phones say Mallow's lines as a chip; taller ones as a bubble: both in the lane, which is as tall as they are)
  const short = typeof window !== 'undefined' && ((window.innerWidth < 640 && vh < 720) || vh < 500);

  // ---- the one-row peek: the sheet rests so that its handle, any note and the next step sit right above the nav
  const [navTop, setNavTop] = useState(() => vh - NAV_H);
  const [peek, setPeek] = useState(PEEK_MIN + 20);
  const restTop = desktop ? 16 : peekRestTop({ vh, navTop, peek });
  // (b4 r2: a note waiting above the next step, such as the reminder or a calm note, is part of the peek, and the camera
  // frames Mallow above it too: round 1 framed Mallow as if notes weren't there, and a tall note reached its face)
  const frameTop = restTop;
  useLayoutEffect(() => {
    if (desktop) return;
    const measure = () => {
      const nav = navTopNow(window.innerHeight);
      if (nav !== null) setNavTop((p) => (Math.abs(p - nav) < 1 ? p : nav));
      // (the open sheet shows its header too: the resting peek is measured while the person has it closed)
      if (openRef.current) return;
      const sheet = sheetRef.current;
      const end = sheet?.querySelector('[data-peek-region]');
      const scroll = document.getElementById('tc-today-scroll');
      if (!sheet || !end || !scroll) return;
      const h = Math.round(end.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top + scroll.scrollTop + PEEK_PAD);
      setPeek((p) => (Math.abs(p - h) < 1 ? p : h));
    };
    // (the peek grows or shrinks when a note arrives or leaves or the next step changes: sizes are watched on the peek,
    // and what's in the sheet is watched for pieces coming and going)
    let observed: Element | null = null;
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    const watch = () => {
      const region = sheetRef.current?.querySelector('[data-peek-region]') ?? null;
      if (region !== observed) {
        if (observed) ro?.unobserve(observed);
        if (region) ro?.observe(region);
        observed = region;
      }
      measure();
    };
    let frame = 0;
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(watch);
    });
    const content = document.getElementById('tc-today-scroll');
    if (content) mo?.observe(content, { childList: true, subtree: true });
    watch();
    const t = window.setTimeout(watch, 350);
    window.addEventListener('resize', measure);
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [desktop, open, experience, vh, textScale, hide]);

  // ---- b4 r2: every card or dialog that opens on Home rests low (phones) or on the right (wide screens), and on phones
  // the camera frames Mallow in the band above it (cardRest.ts), so no card ever covers its face. The watch is a small
  // chunk fetched as Home opens; not while the sheet is up (it covers the island then) or during Watch mode.
  useEffect(() => {
    useDialogPlace.getState().setPlace(desktop ? 'wide' : 'phone');
    return () => useDialogPlace.getState().setPlace(null);
  }, [desktop]);
  const [cardTop, setCardTop] = useState<number | null>(null);
  const cards = cardWatch.use();
  // (b4 r3: watched while the sheet is open too: a card over it rests the sheet at its peek, sheetRest.ts)
  const watchCards = !!cards && !desktop && !watching;
  useEffect(() => {
    if (!watchCards) return;
    const stop = cards.watchHomeCards(setCardTop);
    return () => {
      stop();
      setCardTop(null);
    };
  }, [watchCards, cards]);
  // ---- b4 r3 (home): the open sheet makes way for the tiny step's moment and for a card over it, then comes back
  // (sheetRest.ts): phones only. (b4 r4: for every input, and the moment waits until it has rested)
  const live = useRef({ open, hide, card: false });
  live.current = { open, hide, card: cardTop !== null };
  useEffect(() => {
    const sheet = sheetRef.current;
    if (!cards || desktop || !sheet) return;
    const ctl = cards.watchSheetRest(
      {
        sheet,
        open: () => live.current.open && !live.current.hide,
        card: () => live.current.card,
        set: (kind) => setRest({ on: !!kind, kind: kind ?? restRef.current.kind, auto: true }),
        way: setWay,
        geo: () => geo.current,
      },
      // (first-load helpers, handed over so the lazy chunk imports none: sheetRest.ts says why)
      {
        now: Date.now,
        input: lastInputModality,
        modal: modalLayerOpen,
        next: celebrationNextIn,
        stepMs: STEP_BEAT_MS,
        events: gameEvents,
        stepping: () => useStage.getState().stepping,
        hold: (on) => useStage.setState({ stepHold: on ? Date.now() : 0 }),
        toast: () => useToasts.getState().toasts.length > 0,
      },
    );
    restCtl.current = ctl;
    return () => {
      ctl.stop();
      restCtl.current = null;
      setRest(REST0);
      setWay(null);
    };
  }, [cards, desktop]);
  useEffect(() => restCtl.current?.card(cardTop !== null), [cardTop]);

  // ---- the free band the camera frames Mallow in: under the lane, above the resting sheet (wide screens: left of it)
  // (b4 r4: from the moment "make way" is planned, above where it will rest: Mallow alone, like a card resting there,
  // and the camera reframes quickly behind the still open sheet, so the moment's glance reads this band as it starts)
  const making = !desktop && open && way !== null && (!rest.on || rest.kind === 'way') ? way : null;
  useEffect(() => {
    const measure = () => {
      const hb = Math.round(hudRef.current?.getBoundingClientRect().bottom ?? 72);
      setHudBottom(hb);
      const vw = window.innerWidth;
      const laneBottom = hb + LANE_GAP + laneHeight(short, textScale);
      const card = !cards ? null : cardTop !== null && cardTop < frameTop ? cards.cardBand({ vh, hudBottom: hb, laneBottom, cardTop }) : making !== null ? cards.cardBand({ vh, hudBottom: hb, laneBottom, cardTop: making }) : null;
      setBand(
        desktop
          ? // (b7 fix-layout: with the HUD's bottom, taller with a pill under its card: the tiny-step moment's glance keeps
            // Mallow out from under it)
            { top: 0.1, bottom: 0.94, left: 0.02, right: Math.max(0.4, (vw - WORLD_PANEL_W) / vw), hud: hb / vh }
          : (card ?? phoneBand({ vh, laneBottom, restTop: frameTop })),
      );
      // (a tall card on a short phone gives the lane's room to Mallow: lines wait until it goes)
      const taken = !!card && card.top * vh < laneBottom - 1;
      if (useLaneTaken.getState().taken !== taken) useLaneTaken.setState({ taken });
    };
    measure();
    const t = window.setTimeout(measure, 300);
    window.addEventListener('resize', measure);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', measure);
    };
  }, [desktop, vh, frameTop, short, textScale, setBand, cardTop, cards, making]);
  useEffect(
    () => () => {
      setBand(null);
      useLaneTaken.setState({ taken: false });
    },
    [setBand],
  );

  // ---- the message lane (toasts): on phones under the HUD, full width, one at a time; while the sheet is up its
  // header is there, so toasts sit above the nav instead (D-117). Wide screens keep them in the world area above the
  // nav, clear of the Today panel (D-067). (b4 r3: also while the open sheet rests for the tiny step's moment, so the
  // step's toast and its Undo stay where they appeared, over the peek; a card over the sheet keeps the lane's rules)
  const low = open && cardTop === null;
  const setToastSlot = useToastSlot((s) => s.setSlot);
  useEffect(() => {
    const publish = () => {
      const navEdge = navTopNow(vh) ?? vh - 94;
      if (desktop) {
        setToastSlot({ edge: 'bottom', offset: Math.round(vh - navEdge + 12), left: 16, right: WORLD_PANEL_W + 16, single: true });
        return;
      }
      if (low) {
        setToastSlot({ edge: 'bottom', offset: Math.round(vh - navEdge + 12), left: 16, right: 16, single: true });
        return;
      }
      setToastSlot({ edge: 'top', offset: hudBottom + LANE_GAP, left: 16, right: 16, single: true });
    };
    publish();
    const t = window.setTimeout(publish, 400);
    window.addEventListener('resize', publish);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('resize', publish);
    };
  }, [desktop, low, hudBottom, vh, textScale, setToastSlot]);
  useEffect(() => () => setToastSlot(null), [setToastSlot]);

  // Pulling the sheet (its handle, or anywhere on the resting peek that isn't a button) opens or closes it.
  // (b4 r4: "make way" keeps its list for scrolling: there only the handle pulls)
  const scrolls = desktop || full || (open && rest.on && rest.kind === 'way');
  const pull = {
    onPointerDown: (e: React.PointerEvent) => {
      if (desktop || (scrolls && !(e.target as HTMLElement).closest('[data-sheet-handle]'))) return;
      if (!(e.target as HTMLElement).closest('[data-sheet-handle]') && (e.target as HTMLElement).closest('button, a, input, textarea, select, [role="radio"]')) return;
      drag.current = { y: e.clientY, moved: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag.current) return;
      const dy = e.clientY - drag.current.y;
      if (Math.abs(dy) > PULL) {
        drag.current.moved = true;
        show(dy < 0);
      }
    },
    onPointerUp: () => {
      window.setTimeout(() => (drag.current = null), 0);
    },
  };

  const fanTop = restTop - FAN.gap - FAN.trigger;
  // (b4 r4: what "make way" is worked out from, as laid out now)
  const openTop = Math.min(restTop, hudBottom + 10);
  geo.current = { vh, navTop, laneBottom: hudBottom + LANE_GAP + laneHeight(short, textScale), openTop, restTop };

  return (
    <main className="pointer-events-none fixed inset-0 z-10" aria-label="Home" inert={peeking}>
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
        <HomeHud hour={hour} showGreeting={desktop} slim={!desktop} />
        {/* focus batch: a running timer's pill (part of the HUD, so the lane and the band stay below it; it asks
            for the HUD to be measured again as it comes and goes) */}
        <TimerPillSlot />
        {/* b10 (Mallow's house): while Mallow is inside its cottage, where it is and a Knock button (part of the HUD
            too, so the band, the lane and the care button stay below it) */}
        <HouseCueSlot where="home" />
      </motion.div>

      {desktop ? (
        <motion.div id="tc-care-dock" className="absolute lg:top-[30%] lg:right-[486px]" animate={{ opacity: hide ? 0 : 1, x: hide ? 40 : 0 }}>
          <CareDock />
        </motion.div>
      ) : (
        // phones: one care button just above the resting sheet, at the right edge (it moves with the peek's height)
        <motion.div
          className="absolute right-[calc(var(--safe-right,0px)+16px)] transition-[top] duration-300 ease-out"
          style={{ top: fanTop }}
          animate={{ opacity: hide ? 0 : 1, x: hide ? 40 : 0 }}
        >
          {/* (b4 r3: `open`: it stays away while the open sheet rests for a while, rather than flick in and out) */}
          <CareFan hidden={open || hide} />
        </motion.div>
      )}

      <ThoughtBubble hour={hour} asleep={asleep} hidden={open} />

      <motion.section
        ref={sheetRef}
        aria-label="Today's tiny steps"
        // (b4 r3: the person's own choice, while it may rest for a moment: e2e helpers and QA read it; b4 r4: where Home
        // rests it meanwhile, `peek` or `way`)
        data-open={open || undefined}
        data-rest={open && rest.on ? rest.kind : undefined}
        className={clsx(
          'pointer-events-auto absolute inset-x-0 bottom-0 flex flex-col rounded-t-[2rem] bg-surface/95 shadow-[0_-18px_50px_-24px_rgba(20,40,30,0.45)] ring-1 ring-line backdrop-blur-xl',
          'lg:inset-auto lg:top-4 lg:right-4 lg:bottom-4 lg:w-[440px] lg:rounded-[2rem]',
        )}
        initial={false}
        animate={{
          top: hide ? vh + 40 : desktop ? 16 : full ? openTop : open && rest.on && rest.kind === 'way' && way !== null ? way : restTop,
          opacity: hide ? 0 : 1,
        }}
        style={{ top: desktop ? 16 : restTop }}
        // (b4 r4: the list follows each frame of a move Home makes; once it has rested, the tiny step's moment may start)
        onUpdate={(v) => typeof v.top === 'number' && restCtl.current?.frame(v.top)}
        onAnimationComplete={() => restCtl.current?.rested()}
        // b4 r4: resting at its peek for Home, a tap on it (not on one of its buttons) opens it at once
        onClick={(e) => {
          if (!open || !rest.on || rest.kind !== 'peek' || drag.current?.moved) return;
          if (!(e.target as HTMLElement).closest('button, a, input, textarea, select, [role="radio"]')) show(true);
        }}
        // (b4 r3: a move Home makes eases in and out — a slow start, so a tap landing just as it begins still finds what
        // it aimed at — gentler and longer in Calm mode; the person's own moves keep the spring; b6: under reduced motion
        // every move happens in one step, no fade: homeLayout.ts sheetMove)
        transition={sheetMove({ reduce, auto: rest.auto, calm: !!calm })}
        {...pull}
        // b4/home: reaching something past the peek with the keyboard opens the sheet, so it is never hidden. (b4 r4:
        // while Home rests the open sheet, keyboard focus inside it makes way instead — from its peek to "make way",
        // and in "make way" the focused row is kept in view; focus itself is never moved)
        onFocus={(e) => {
          if (desktop || lastInputModality() !== 'keyboard') return;
          if (openRef.current) return restCtl.current?.focus();
          const t = e.target as HTMLElement;
          if (!t.closest('[data-peek-region], [data-sheet-handle]')) show(true);
        }}
      >
        <button
          type="button"
          data-sheet-handle=""
          className="mx-auto -my-2 flex h-11 w-28 shrink-0 cursor-grab touch-none items-center justify-center lg:hidden"
          aria-label={full ? 'Collapse today' : 'Expand today'}
          aria-expanded={full}
          aria-controls="tc-today-scroll"
          onClick={() => {
            if (!drag.current?.moved) show(!fullRef.current);
          }}
          onPointerDown={(e) => (e.target as HTMLElement).setPointerCapture?.(e.pointerId)}
        >
          <span className="h-1.5 w-11 rounded-full bg-ink-faint/45" />
        </button>
        <motion.div
          id="tc-today-scroll"
          layoutScroll
          // b4/home: the resting peek doesn't scroll by hand; if something scrolls it to show what's further down (the
          // keyboard, a screen reader, a script), the sheet opens instead of showing it through the peek's window.
          // (b4 r4: only the person's closed peek: while it's open, Home resting it or not, the list keeps its place)
          onScroll={(e) => {
            const el = e.currentTarget;
            const last = lastScroll.current;
            lastScroll.current = el.scrollTop;
            if (desktop || openRef.current || el.scrollTop <= last || el.scrollTop <= 4) return;
            show(true);
          }}
          className={clsx(
            'no-scrollbar min-h-0 flex-1 overscroll-contain [overflow-anchor:none] [scroll-padding-bottom:calc(var(--nav-h)+var(--safe-bottom)+16px)] px-4 pt-1 pb-[calc(var(--nav-h)+var(--safe-bottom)+20px)] lg:px-5 lg:pt-5 lg:pb-6 lg:[scroll-padding-bottom:16px]',
            // the resting peek doesn't scroll (a pull opens the sheet instead); the open sheet, "make way" and the panel do
            scrolls ? 'overflow-y-auto' : 'touch-none overflow-hidden',
          )}
        >
          {/* (b4 r4: the open layout stays while Home rests the sheet, so nothing in the list moves) */}
          {experience === 'simplified' ? <SimplifiedToday peek={!desktop && !open} /> : <TodayPanel peek={!desktop && !open} />}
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
      {week && <Week />}
      <QuietBoundary name="moments">
        <Moments />
      </QuietBoundary>
      <IslandMoments />
      <SeasonMomentSlot />
      {/* calm: Calm mode's Today notes — what's waiting ("Show me"), an evolution to watch, resets added to today */}
      <CalmNotesSlot />
      {/* focus batch: Today's helpers (steps, timers, the brain dump) and the quick timer's watcher */}
      <TodayToolsHost where="home" />
      {/* b10 (Mallow's house): Mallow answers a knock; a visit may bring a quiet line */}
      <HouseLines />
    </main>
  );
}
