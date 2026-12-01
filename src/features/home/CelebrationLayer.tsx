/**
 * App-wide celebration layer: evolution cinematic UI (charge caption +
 * reveal card), level-up banner, and trip moments (a packed bag, the postcard
 * riding along, the classic Sunbeam postcard). Driven purely by store state and
 * gameEvents — no business rules live here.
 *
 * The mood screen is never covered: a postcard or level-up that arrives there waits (the postcard until Home),
 * so a low check-in's response and helpline note stay readable (bond.ts makes the same promise).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles } from 'lucide-react';
import { useStage } from '@/game/scene/stageStore';
import { useProgress } from '@/stores/progressStore';
import { useProfile } from '@/stores/profileStore';
import { usePet } from '@/stores/petStore';
import { worldForStage } from '@/features/garden/catalog';
import { gameEvents } from '@/game/core/events';
import { stageDef } from '@/game/rules/evolution';
import { EVOLUTION_DEW, SUNBEAM_DEW } from '@/game/rules/economy';
import { postcardById, postcardNote, postcardSet, setProgress, type Postcard } from '@/game/rules/postcards';
import { useHabits } from '@/stores/habitStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useSettings } from '@/stores/settingsStore';
import { postcardRides, returnBand } from '@/game/services/expeditions';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { localHour } from '@/utils/time';
import { Button, DewdropIcon, focusQuietly, haptic, modalLayerOpen, toast, useLayer, useToasts } from '@/design-system';
import { useCinematicFallback } from '@/app/worldStatus';
import { LazyPostcardFront as PostcardFront, LazyStampArt as StampArt, preloadStickers } from '@/design-system/stickers/lazy';
import { LazyStoryArt as StoryArt, preloadStoryStickers, storyIcon } from '@/design-system/stickers/storyLazy';
import { habitToastIcon } from '@/design-system/stickers/HabitIcon';
import { sound } from '@/sound/soundEngine';
import { StagePortrait } from './StagePortrait';
import { PackingCard, reactIfAwake, RideAlongCard, useReduceMotion } from './ExpeditionCard';
import { TRIP_COPY as TRIP } from './lines/trips';

/** Where focus was when an evolution began (#root goes inert under it): it goes back there afterwards. */
let focusBeforeEvolution: HTMLElement | null = null;

/**
 * The evolution cinematic's UI: the "… is growing…" caption, the swap flash and the reveal card. It is one modal
 * layer for the whole cinematic (layers.ts): it renders in a portal and the app behind it (#root) is inert, so
 * nothing hidden under it (the Today sheet fades out, it isn't removed) can be reached with Tab or Enter. The
 * reveal takes focus on "Wonderful!", and Escape accepts it the same way. Leaving Home mid-cinematic (browser or
 * Android Back) ends it cleanly and keeps `pendingEvolution`, so it plays again when Home is back. A preview started
 * elsewhere (the Studio) ends the same way off its screen, and its "Wonderful!" never changes progress.
 */
function EvolutionOverlay() {
  const cinematic = useStage((s) => s.cinematic);
  const endCinematic = useStage((s) => s.endCinematic);
  const petName = useProfile((s) => s.petName) || 'Your companion';
  const completeEvolution = useProgress((s) => s.completeEvolution);
  // The swap flash blooms from the companion itself (a full-screen white wash flattened the whole frame).
  const petScreen = useStage((s) => s.petScreen);
  const reduce = useReduceMotion();
  const { pathname } = useLocation();
  const wonderful = useRef<HTMLButtonElement>(null);
  const evolve = cinematic?.kind === 'evolve' ? cinematic : null;
  const evolving = !!evolve;
  const reveal = evolve?.phase === 'reveal';
  // The place badge on the reveal is drawn art in its own chunk: fetch it while the companion is still growing.
  useEffect(() => {
    if (evolving) preloadStoryStickers();
  }, [evolving]);

  // Without a 3D world (no WebGL, its code failed to load) nothing steps the phases: the reveal comes on a timer.
  useCinematicFallback('evolve');

  // The screen the cinematic began on (Home for a real evolution; the Studio's "Evolve preview" too). Off it the
  // world is paused, so a cinematic left running would never finish (and the tab bar hides while one is set):
  // leaving it (browser or Android Back) ends the cinematic. pendingEvolution stays, so CelebrationLayer starts a
  // real evolution again once Home is visible.
  const startedOn = useRef<string | null>(null);
  const here = useRef(pathname);
  here.current = pathname;
  const startedAt = evolve?.startedAt ?? null;
  useEffect(() => {
    startedOn.current = startedAt === null ? null : here.current;
  }, [startedAt]);
  useEffect(() => {
    if (!evolving || startedOn.current === null || pathname === startedOn.current) return;
    sound.stop('evolution_charge');
    endCinematic();
  }, [evolving, pathname, endCinematic]);

  const accept = () => {
    const c = useStage.getState().cinematic;
    if (c?.kind !== 'evolve' || c.phase !== 'reveal') return; // a second press (or Escape) after the first
    if (startedOn.current !== '/') {
      // A preview (Studio, QA hooks): show the moment, never touch the garden's progress.
      endCinematic();
      return;
    }
    const to = stageDef(c.to);
    const world = worldForStage(to.index);
    const grown = completeEvolution();
    endCinematic();
    gameEvents.emit('evolution:complete', { stage: to.index });
    haptic('success');
    if (grown !== null && world) {
      // the companion moves into the place made for its new form (switch back any time in Garden → Places)
      usePet.getState().grant(world.id);
      usePet.getState().setEnvironment(world.id);
      toast({ icon: storyIcon(world.sticker), title: `Welcome to ${world.name}`, body: 'Switch places any time in Garden → Places' });
    } else {
      toast({ icon: storyIcon('sparkles'), title: `${to.name} unlocked`, body: 'See every form in Garden → Forms' });
    }
  };

  // Declared before the focus effect below, so #root is live again by the time focus goes back into it.
  useLayer(evolving, {
    modal: true,
    // Escape on the reveal is "Wonderful!"; during the charge it does nothing (and never reaches a layer below).
    onEscape: () => {
      if (useStage.getState().cinematic?.phase === 'reveal') {
        sound.play('ui_tap_confirm');
        accept();
      }
    },
  });
  useEffect(() => {
    if (!evolving) return;
    return () => {
      const el = focusBeforeEvolution;
      focusBeforeEvolution = null;
      if (el?.isConnected && !el.closest('[inert]')) focusQuietly(el);
    };
  }, [evolving]);
  // The reveal takes focus as it slides in (a ring only for keyboard people).
  useEffect(() => {
    if (!reveal) return;
    const t = window.setTimeout(() => focusQuietly(wonderful.current), 300);
    return () => window.clearTimeout(t);
  }, [reveal]);

  if (!evolve || typeof document === 'undefined') return null;
  const from = stageDef(evolve.from);
  const to = stageDef(evolve.to);
  const world = worldForStage(to.index);
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[75]">
      <AnimatePresence>
        {!reveal && (
          <motion.div
            key="charging"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[calc(var(--safe-top)+28px)] flex justify-center"
          >
            <p role="status" className="flex items-center gap-2 rounded-full bg-black/25 px-5 py-2 font-display text-lg font-semibold text-white backdrop-blur-md">
              <Sparkles size={18} aria-hidden /> {petName} is growing…
            </p>
          </motion.div>
        )}
        {evolve.phase === 'swap' && (
          <motion.div
            key="flash"
            className="absolute inset-0"
            style={{
              background: `radial-gradient(circle 38vmax at ${(petScreen.x * 100).toFixed(1)}% ${(petScreen.y * 100).toFixed(1)}%, rgba(255,253,240,1) 0%, rgba(255,248,225,0.55) 45%, rgba(255,248,225,0) 100%)`,
            }}
            initial={{ opacity: reduce ? 0.2 : 0.7 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
          />
        )}
        {reveal && (
          <motion.section
            key="reveal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="evo-title"
            initial={{ opacity: 0, y: 60, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 220, damping: 24, delay: 0.3 }}
            className="pointer-events-auto absolute inset-x-3 bottom-[max(16px,var(--safe-bottom))] mx-auto max-w-md overflow-hidden rounded-[2rem] bg-surface/95 p-5 text-center sm:p-6 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line backdrop-blur-xl lg:inset-x-auto lg:top-[12%] lg:right-[6%] lg:bottom-auto lg:mx-0 lg:w-[420px]"
          >
            <div
              className="absolute inset-x-0 top-0 h-28 opacity-70"
              style={{ background: `radial-gradient(120% 100% at 50% 0%, ${to.accent}55, transparent 70%)` }}
              aria-hidden
            />
            <div className="relative mx-auto -mt-1 mb-2 flex w-fit items-center gap-2 rounded-full bg-surface-2 px-3 py-1 text-xs font-extrabold tracking-wider text-ink-soft uppercase">
              <StagePortrait stage={from.index} size={22} /> {from.name} <span aria-hidden>→</span> {to.name}
            </div>
            <h2 id="evo-title" className="relative text-[1.6rem] leading-tight font-semibold text-ink sm:text-[2rem]">
              {petName} evolved into{' '}
              <span className="bg-clip-text text-transparent" style={{ backgroundImage: `linear-gradient(90deg, ${to.accent}, #ff9ab8, #8fb8ff)` }}>
                {to.name}!
              </span>
            </h2>
            <p className="relative mt-2 text-ink-soft">{to.tagline}</p>
            <div className="relative mt-3 grid grid-cols-2 gap-2 text-left max-sm:[@media(max-height:760px)]:hidden">
              <div className="rounded-2xl bg-surface-2 p-3">
                <p className="text-[0.7rem] font-extrabold tracking-wider text-ink-faint uppercase">Personality</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{to.personality}</p>
              </div>
              <div className="rounded-2xl bg-surface-2 p-3">
                <p className="text-[0.7rem] font-extrabold tracking-wider text-ink-faint uppercase">New magic</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{to.signature}</p>
              </div>
            </div>
            <p className="relative mt-4 flex items-center justify-center gap-1.5 font-display font-semibold text-ink">
              Evolution gift: <DewdropIcon size={20} /> +{EVOLUTION_DEW}
            </p>
            {world && (
              <p className="relative mt-1.5 flex items-center justify-center gap-1.5 text-sm font-bold text-ink-soft">
                <StoryArt sticker={world.sticker} size={26} className="-my-1 shrink-0" /> A new place opens: {world.name}
              </p>
            )}
            <Button ref={wonderful} size="lg" variant="sun" block className="relative mt-5" sfx="ui_tap_confirm" onClick={accept}>
              Wonderful!
            </Button>
          </motion.section>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
}

function LevelBanner() {
  const [level, setLevel] = useState<number | null>(null);
  const [queue, setQueue] = useState<number[]>([]);
  const cinematic = useStage((s) => s.cinematic);
  const pending = useProgress((s) => s.pendingEvolution);
  const onMood = useLocation().pathname.startsWith('/mood');
  useEffect(() => gameEvents.on('level:up', ({ level: l }) => setQueue((q) => [...q, l])), []);
  // Show queued level-ups one at a time, never on top of an evolution or right before one starts, and never over
  // the mood screen (they wait until you leave it).
  useEffect(() => {
    if (level !== null || queue.length === 0 || cinematic || pending !== null || onMood) return;
    const t = window.setTimeout(() => {
      const l = queue[queue.length - 1]!;
      setQueue([]);
      sound.play('level_up_soft');
      haptic('success');
      if (window.innerWidth < 1024) {
        // Phones: a toast near the nav, never on top of the companion.
        toast({ icon: habitToastIcon('⭐'), title: `Level ${l}!`, body: '+10 Dewdrops for growing together' });
        return;
      }
      setLevel(l);
      window.setTimeout(() => setLevel(null), 2700);
    }, 900);
    return () => window.clearTimeout(t);
  }, [level, queue, cinematic, pending, onMood]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+118px)] z-[72] flex justify-center lg:top-[calc(var(--safe-top)+12px)]">
      <AnimatePresence>
        {level !== null && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ type: 'spring', stiffness: 380, damping: 22 }}
            className="flex items-center gap-2 rounded-full bg-[linear-gradient(180deg,#fff3b0,#ffd86a)] px-5 py-2.5 font-display text-lg font-semibold text-[#5a3b05] shadow-[0_14px_30px_-12px_rgba(200,140,20,0.7)] ring-2 ring-white"
            role="status"
          >
            <Sparkles size={20} /> Level {level}! <span className="text-base opacity-80">+10</span>
            <DewdropIcon size={18} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/**
 * Trip moments (Little Expeditions, as amended by the trips batch). One card at a time:
 * - 'packing' — the day's first step packed a little bag; it says when the companion is back (from RETURN_AFTER_MS
 *   and the local hour). When that same step filled the Sunbeam, its postcard rides in the bag. The first packing
 *   card ever offers a calendar hello for tomorrow (until a reminder was added or the Today nudge was dismissed).
 * - 'ride' — a later step filled the Sunbeam while today's bag is packed or away: its postcard rides along.
 * - 'postcard' — the classic postcard card, when today's bag is already home or none could pack (a dream or an
 *   earlier trip is out), so a card is never held back.
 *
 * Except on the mood screen: a card that arrives there (a check-in can be the step) waits for Home, so it never
 * covers the check-in's response or its helpline note. A packing card whose bag came home or un-packed meanwhile
 * (Undo) is dropped quietly.
 */
type Arrival =
  | { mode: 'packing'; day: string; tripId: string; forHome?: boolean }
  | { mode: 'ride'; day: string; tripId: string; forHome?: boolean }
  | { mode: 'postcard'; day: string; card: Postcard; forHome?: boolean };

/** Let the step's orbs land and the Sunbeam fill before a card comes up. */
const ARRIVAL_DELAY_MS = 2400;

function PostcardModal() {
  const [queue, setQueue] = useState<Arrival[]>([]);
  const arrival = queue[0] ?? null;
  // Packing cards already shown this session: a bag re-packed after an Undo is packed again quietly.
  const packingShown = useRef(new Set<string>());
  // A card that arrives mid-evolution waits for the cinematic to finish, and never shows in child mode.
  const cinematic = useStage((s) => s.cinematic);
  const { pathname } = useLocation();
  const childMode = pathname.startsWith('/little-sprouts');
  const onMood = pathname.startsWith('/mood');
  // Seen on the mood screen: from now on these cards wait for Home.
  useEffect(() => {
    if (onMood && queue.some((a) => !a.forHome)) setQueue((q) => q.map((a) => (a.forHome ? a : { ...a, forHome: true })));
  }, [queue, onMood]);
  const atHome = pathname === '/';
  // The trip a packing or ride-along card is about, live (an evolution can move it to a new world meanwhile).
  const tripId = arrival && arrival.mode !== 'postcard' ? arrival.tripId : null;
  const trip = useExpeditions((s) => (tripId && s.current?.id === tripId ? s.current : null));
  // Its bag came home (the postcard is with the story now) or un-packed (Undo): nothing to show.
  const stale = tripId !== null && trip === null;
  useEffect(() => {
    if (stale) setQueue((q) => q.slice(1));
  }, [stale]);
  const placeOk = !childMode && !onMood && (!arrival?.forHome || atHome);
  const eligible = !!arrival && !stale && !cinematic && placeOk;
  // One card at a time: an eligible arrival waits for any open dialog (the week card, a story, welcome back…).
  const [turn, setTurn] = useState(false);
  useEffect(() => {
    if (!eligible) {
      setTurn(false);
      return;
    }
    if (turn) return;
    const check = () => {
      if (modalLayerOpen()) return false;
      setTurn(true);
      return true;
    };
    if (check()) return;
    const id = window.setInterval(() => check() && window.clearInterval(id), 200);
    return () => window.clearInterval(id);
  }, [eligible, turn]);
  const shown = eligible && turn ? arrival : null;
  const close = () => {
    setTurn(false);
    setQueue((q) => q.slice(1));
  };
  useLayer(!!shown, { onEscape: close });
  const day = arrival?.day ?? '';
  const rawName = useProfile((s) => s.petName);
  const petName = rawName || 'your sprout';
  const reduce = useReduceMotion();
  const timeZone = useSettings((s) => s.timeZone);
  // A full Sunbeam's postcard riding in this bag (the packing card says so when the same step filled it).
  const rides = !!trip?.postcardId;
  // The first packing card ever offers a hello tomorrow, unless a reminder exists or the Today nudge was dismissed
  // (decided as the card opens, so adding the reminder from it keeps its "Sent to your calendar" line in view).
  const offerLive = useSettings((s) => !s.notifications.calendarReminderAt && !s.notifications.calendarNudgeDismissed);
  const [offerFor, setOfferFor] = useState<string | null>(null);
  // That day's completed steps, read straight from the habit ledger (low-energy versions count too).
  const steps = useHabits((s) => {
    if (!day) return 0;
    let n = 0;
    for (const c of Object.values(s.completions)) if (c.dateKey === day) n += 1;
    return n;
  });
  const collected = useProgress((s) => s.postcards);
  const card = shown?.mode === 'postcard' ? shown.card : null;
  const set = card ? postcardSet(card.set) : undefined;
  const progress = card ? setProgress(collected.map((p) => p.id)).find((p) => p.id === card.set) : undefined;
  useEffect(() => {
    const later = (fn: () => void) =>
      window.setTimeout(() => {
        if (!littleSproutsActive(window.location.pathname)) fn();
      }, ARRIVAL_DELAY_MS);
    // A step: if it packed the day's bag (expeditions.ts heard it first), the packing card comes up.
    const offStep = gameEvents.on('sunbeam:progress', ({ dateKey }) =>
      later(() => {
        const c = useExpeditions.getState().current;
        if (c?.kind !== 'trip' || c.dateKey !== dateKey || c.departedAt !== null || packingShown.current.has(c.id)) return;
        setQueue((q) => (q.some((a) => a.mode === 'packing' && a.tripId === c.id) ? q : [...q, { mode: 'packing', day: dateKey, tripId: c.id }]));
      }),
    );
    // A full Sunbeam: its postcard rides along in today's bag (the packing card for it, queued or open, already says
    // so), or shows on its own classic card.
    const offFull = gameEvents.on('sunbeam:full', ({ postcardId, dateKey }) =>
      later(() => {
        const c = postcardById(postcardId);
        if (!c) return;
        const d = useExpeditions.getState();
        if (postcardRides(d, dateKey, postcardId)) {
          const id = d.current!.id;
          setQueue((q) => (q.some((a) => a.mode !== 'postcard' && a.tripId === id) ? q : [...q, { mode: 'ride', day: dateKey, tripId: id }]));
          return;
        }
        setQueue((q) => [...q, { mode: 'postcard', day: dateKey, card: c }]);
      }),
    );
    return () => {
      offStep();
      offFull();
    };
  }, []);
  const shownKey = shown ? (shown.mode === 'postcard' ? `pc:${shown.card.id}` : `${shown.mode}:${shown.tripId}`) : null;
  const celebrate = !!shown && (shown.mode !== 'packing' || rides);
  useEffect(() => {
    if (!shownKey || !shown) return;
    if (shown.mode === 'packing') {
      packingShown.current.add(shown.tripId);
      setOfferFor(offerLive ? shown.tripId : null);
    }
    // Chime when the card is actually on screen (not while it waits behind an evolution): the Sunbeam's own chime
    // when its postcard is part of the moment, a happy one for a bag packed on a step.
    sound.play(celebrate ? 'sunbeam_full' : 'pet_happy_chime');
    haptic(celebrate ? 'celebrate' : 'success');
  }, [shownKey]); // (once per card)
  if (typeof document === 'undefined') return null;
  // When the bag is back, in words: from when it set off (or now, if it's still packed).
  const back = trip ? TRIP.packReturn(returnBand(localHour(new Date(trip.departedAt ?? Date.now()), timeZone))) : '';
  const world = trip?.world ?? usePet.getState().environment;
  // Portaled: while it's open the app behind it is inert (layers.ts), so the card itself must live outside #root.
  return createPortal(
    <AnimatePresence>
      {shown && (
        // Above the step's toasts (z-80) so nothing covers its button; below the parental gate (z-90).
        // Scrolls instead of clipping when large text makes the card taller than a short screen.
        <div
          key={shownKey}
          className="fixed inset-0 z-[85] overflow-y-auto overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pc-title"
          aria-describedby={shown.mode === 'postcard' ? 'pc-text pc-note' : 'pc-text'}
        >
          <div className="relative grid min-h-full place-items-center p-6">
            <motion.div className="absolute inset-0 bg-[rgba(30,24,10,0.45)]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
            {shown.mode === 'packing' ? (
              <PackingCard
                name={rawName || 'Mallow'}
                world={world}
                dew={SUNBEAM_DEW}
                reduce={reduce}
                postcard={rides}
                back={back}
                offer={trip?.tripNumber === 1 && (offerFor === shown.tripId || offerLive)}
                onClose={() => {
                  close();
                  reactIfAwake('wave');
                }}
              />
            ) : shown.mode === 'ride' ? (
              <RideAlongCard
                name={rawName || 'Mallow'}
                world={world}
                dew={SUNBEAM_DEW}
                reduce={reduce}
                back={back}
                onClose={() => {
                  close();
                  reactIfAwake('happy');
                }}
              />
            ) : (
              card && (
            <motion.div
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotate: -8, y: 80, scale: 0.9 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, rotate: -2, y: 0, scale: 1 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, rotate: 6, y: 40 }}
              transition={reduce ? { duration: 0.18 } : { type: 'spring', stiffness: 200, damping: 20 }}
              className="relative w-full max-w-sm rounded-[1.4rem] p-3 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.55)]"
              style={{ background: '#fffaf0' }}
            >
              <PostcardFront
                set={card.set}
                stamp={card.stamp}
                tint={card.tint}
                stampSize={96}
                className="h-48 rounded-[1rem] [@media(max-height:700px)]:h-36"
                stampClassName="[@media(max-height:700px)]:scale-75"
              >
                <span className="absolute top-3 right-3 rotate-6 rounded-md border-2 border-dashed border-[#d9a426] bg-white/80 px-2 py-1 text-[0.65rem] font-extrabold tracking-widest text-[#b8860b] uppercase">
                  Sunbeam post
                </span>
                {set && progress && (
                  <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[0.75rem] font-extrabold text-[#5d5040] shadow-[0_2px_8px_-3px_rgba(60,40,10,0.35)]">
                    <StampArt stamp={set.stamp} size={20} className="-my-1 shrink-0" />
                    <span aria-hidden>
                      {set.label} · {progress.owned}/{progress.total}
                    </span>
                    <span className="sr-only">
                      {set.label}: {progress.owned} of {progress.total} found
                    </span>
                  </span>
                )}
              </PostcardFront>
              <div className="px-2 pt-3 pb-1 text-[#3b3226]">
                <p className="text-xs font-extrabold tracking-widest text-[#b0946a] uppercase">Today’s Sunbeam is full!</p>
                <h2 id="pc-title" className="mt-1 font-display text-2xl font-semibold">
                  {card.title}
                </h2>
                <p id="pc-text" className="mt-1 font-semibold text-[#5d5040]">
                  {card.text}
                </p>
                <p id="pc-note" className="mt-2 text-[0.92rem] font-bold text-[#5f7035]">
                  <span className="font-extrabold">P.S.</span> {postcardNote(steps, card.set)}
                </p>
                <p className="mt-1.5 text-right font-display text-[#8a7a60]">— {petName}</p>
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-1 font-display font-semibold">
                    +{SUNBEAM_DEW} <DewdropIcon size={18} />
                  </span>
                  <Button size="md" onClick={close} sfx="ui_tap_confirm" autoFocus>
                    Keep it
                  </Button>
                </div>
              </div>
            </motion.div>
              )
            )}
          </div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function CelebrationLayer() {
  // Postcard art lives in its own chunk; fetch it quietly once the first screen has settled.
  useEffect(() => {
    const t = window.setTimeout(preloadStickers, 4000);
    return () => window.clearTimeout(t);
  }, []);
  const pending = useProgress((s) => s.pendingEvolution);
  const hatched = useProgress((s) => s.hatched);
  const stage = useProgress((s) => s.stage);
  const view = useStage((s) => s.view);
  const cinematic = useStage((s) => s.cinematic);
  const startCinematic = useStage((s) => s.startCinematic);

  // Evolutions play on Home, a moment after the XP orbs land, and never over an open dialog (welcome back,
  // the week card, a sheet…): they wait for it to close.
  useEffect(() => {
    if (pending === null || !hatched || cinematic || view !== 'home') return;
    const startAt = Date.now() + 1700;
    const id = window.setInterval(() => {
      if (Date.now() < startAt || modalLayerOpen()) return;
      window.clearInterval(id);
      sound.play('evolution_charge', { force: true });
      haptic('medium');
      // The step that triggered this is now part of the story: no Undo offers mid-evolution.
      useToasts.getState().clear();
      // The app behind goes inert for the cinematic; focus comes back here afterwards (EvolutionOverlay).
      const active = document.activeElement;
      focusBeforeEvolution = active instanceof HTMLElement && active !== document.body ? active : null;
      startCinematic('evolve', stage, pending);
    }, 150);
    return () => window.clearInterval(id);
  }, [pending, hatched, cinematic, view, stage, startCinematic]);

  return (
    <>
      <EvolutionOverlay />
      <LevelBanner />
      <PostcardModal />
    </>
  );
}
