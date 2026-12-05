/**
 * App-wide celebration layer: evolution cinematic UI (charge caption +
 * reveal card), level-up banner, and trip moments (a packed bag, the postcard
 * riding along, the classic Sunbeam postcard). Driven purely by store state and
 * gameEvents — no business rules live here.
 *
 * Moment batch: one celebration at a time. Each of these takes its turn in the one order (moments/sequence.ts): the
 * evolution first (after the step's own beat), then, once the new place has breathed for 7 s, "Welcome to …", a
 * level-up, and the day's bag or postcard, each after a calm gap.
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
import { postcardNote, postcardSet, setProgress, type Postcard } from '@/game/rules/postcards';
import { whenPostcard } from '@/game/services/seasonalPostcards'; // arc
import { useHabits } from '@/stores/habitStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useSettings } from '@/stores/settingsStore';
import { postcardRides, returnBand } from '@/game/services/expeditions';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { localHour } from '@/utils/time';
import { Button, DewdropIcon, LevelBadge, focusQuietly, haptic, modalLayerOpen, toast, useLayer, useToasts } from '@/design-system';
import { isUnlocked } from '@/features/disclosure/unlocks';
import { useWatch } from '@/features/watch/watchStore';
import { useCinematicFallback } from '@/app/worldStatus';
import { preloadStickers } from '@/design-system/stickers/lazy';
import { LazyStoryArt as StoryArt, preloadStoryStickers, storyIcon } from '@/design-system/stickers/storyLazy';
import { sound } from '@/sound/soundEngine';
import { StagePortrait } from './StagePortrait';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { CalendarReminder } from '@/features/settings/CalendarReminder';
import { LOOK_BG, lookStyle, placeOf, reactIfAwake, useReduceMotion } from './ExpeditionCard';
import { EXPEDITION_COPY, normalizeWorld } from '@/game/rules/expeditionStories';
import { TRIP_COPY as TRIP } from './lines/trips';
// calm: with fewer surprises an evolution waits for "Watch now" on the Today note (features/calm)
import { useEvolutionHeld } from '@/features/calm/gateStore';
// moment batch: one celebration at a time
import { celebrationTurn, celebrationWaiting, claimCelebration, whenCelebrationTurn } from './moments/sequence';
// b4 r2 (home): where Home's cards rest (no card ever covers Mallow's face)
import { HOME_CARD_FRAME, HOME_CARD_SCRIM } from './cardRest';
// b11 (the Supporter pack): the form is free; its world comes with the pack (a calm note without it, once per form)
import { selectHasSupporter, useHasSupporter, useSupporter } from '@/stores/supporterStore';
import { evolutionWorld, noteRealmLater, RealmNoteHost } from '@/features/supporter/evolutionWorld';

/** The trip moment cards (TripCards.tsx), in their own small chunk: fetched once the app has settled or a card is due. */
const tripCards = lazyModule(() => import('./TripCards'));

/** The place note's time on screen (the toast's own default), held as its turn (moment batch). */
const PLACE_TOAST_MS = 3600;
/** The level-up banner's time on screen (wide screens; phones show the toast's own 3.6 s). */
const LEVEL_BANNER_MS = 2700;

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
  // (b4 r4, home) where the Design studio frames Mallow: its band starts just under the studio's header
  const band = useStage((s) => s.band);
  const reduce = useReduceMotion();
  const lowStim = useSettings((s) => s.calm?.lowStim ?? false); // calm: low stimulation never flashes
  const supporter = useHasSupporter(); // b11: without the pack the card doesn't promise the new world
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
    // b11 (the Supporter pack): the new form's world is a pack item. With the pack (everyone, while its lock is off) it
    // is the person's and the companion moves there, as before; without it the companion stays where it is, and the
    // place's turn brings a calm note about the world instead (once per form: features/supporter/evolutionWorld.tsx).
    const move = evolutionWorld({ grown: grown !== null, world: !!world, supporter: selectHasSupporter(useSupporter.getState()) });
    if (move === 'move' && world) {
      // the companion moves into the place made for its new form (switch back any time in Garden → Places)
      usePet.getState().grant(world.id);
      usePet.getState().setEnvironment(world.id);
      // moment batch: the new place breathes first (nothing on top for 7 s); then this note, on its own turn
      whenCelebrationTurn('place', () => toast({ icon: storyIcon(world.sticker), title: `Welcome to ${world.name}`, body: 'Switch places any time on the Island tab → Places' }), { claimMs: PLACE_TOAST_MS });
    } else if (move === 'note') {
      noteRealmLater(to.index);
    } else {
      whenCelebrationTurn('place', () => toast({ icon: storyIcon('sparkles'), title: `${to.name} unlocked`, body: 'See every form in the Island journal → Forms' }), { claimMs: PLACE_TOAST_MS });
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
  // (b4 r3, lead) A preview (the Studio's "Evolve preview", started off Home) gives nothing, so its card promises
  // nothing: no gift, no new place. Leaving the screen a real evolution began on ends it, so off Home means a preview.
  const preview = pathname !== '/';
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[75]">
      <AnimatePresence>
        {!reveal && (
          <motion.div
            key="charging"
            // (b4 r2: reduced motion fades it in place: index.css)
            data-fade-only=""
            initial={{ opacity: 0, y: preview ? 0 : -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="absolute inset-x-0 top-[calc(var(--safe-top)+28px)] flex justify-center"
            // (b4 r4, home) a preview in the Design studio: under its header (the top of the band it frames Mallow in),
            // centred over that band, fading in where it rests: never on the studio's title
            style={preview && band ? { top: Math.round(band.top * innerHeight), left: `${band.left * 100}%`, right: `${(1 - band.right) * 100}%` } : undefined}
          >
            <p role="status" className="flex items-center gap-2 rounded-full bg-black/25 px-5 py-2 font-display text-lg font-semibold text-white backdrop-blur-md">
              <Sparkles size={18} aria-hidden /> {petName} is growing…
            </p>
          </motion.div>
        )}
        {evolve.phase === 'swap' && !lowStim && (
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
            // b4 r2 (home): a Home card: on phones the camera frames the new form in the band above it (cardRest.ts)
            data-home-card=""
            // (reduced motion: a fade where it rests, index.css)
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
            {/* (b4 r3, lead) phones up to 900 px tall hide the grid (was 760): the new form keeps room above the card */}
            <div className="relative mt-3 grid grid-cols-2 gap-2 text-left max-sm:[@media(max-height:900px)]:hidden">
              <div className="rounded-2xl bg-surface-2 p-3">
                <p className="text-[0.7rem] font-extrabold tracking-wider text-ink-faint uppercase">Personality</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{to.personality}</p>
              </div>
              <div className="rounded-2xl bg-surface-2 p-3">
                <p className="text-[0.7rem] font-extrabold tracking-wider text-ink-faint uppercase">New magic</p>
                <p className="mt-0.5 text-sm font-bold text-ink">{to.signature}</p>
              </div>
            </div>
            {/* (Dewdrops appear with the wardrobe: flavor pass, calm by design) */}
            {isUnlocked('wardrobe') && !preview && (
              <p className="relative mt-4 flex items-center justify-center gap-1.5 font-display font-semibold text-ink">
                Evolution gift: <DewdropIcon size={20} /> +{EVOLUTION_DEW}
              </p>
            )}
            {world && !preview && supporter && (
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
  const watching = useWatch((s) => s.watching); // (watch: a level-up waits until Watch mode ends, like a cinematic)
  useEffect(() => gameEvents.on('level:up', ({ level: l }) => setQueue((q) => [...q, l])), []);
  // Show queued level-ups one at a time, never on top of an evolution or right before one starts, and never over
  // the mood screen (they wait until you leave it). Moment batch: on its turn (moments/sequence.ts), so it never
  // replaces the step's own toast (its Undo) and never lands in a new place's breath.
  useEffect(() => {
    if (level !== null || queue.length === 0 || cinematic || pending !== null || onMood || watching) return;
    const startAt = Date.now() + 900;
    const t = window.setInterval(() => {
      if (Date.now() < startAt || document.visibilityState !== 'visible' || !celebrationTurn('level')) return;
      window.clearInterval(t);
      const l = queue[queue.length - 1]!;
      setQueue([]);
      sound.play('level_up_soft');
      haptic('success');
      if (window.innerWidth < 1024) {
        // Phones: a toast near the nav, never on top of the companion. (home, b4 r3: it wears the level's star badge)
        toast({ level: l, title: `Level ${l}!`, body: isUnlocked('wardrobe') ? '+10 Dewdrops for growing together' : undefined });
        claimCelebration('level', PLACE_TOAST_MS);
        return;
      }
      setLevel(l);
      claimCelebration('level', LEVEL_BANNER_MS);
      window.setTimeout(() => setLevel(null), LEVEL_BANNER_MS);
    }, 200);
    return () => window.clearInterval(t);
  }, [level, queue, cinematic, pending, onMood, watching]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-[calc(var(--safe-top)+118px)] z-[72] flex justify-center lg:top-[calc(var(--safe-top)+12px)]">
      <AnimatePresence>
        {level !== null && (
          // (home, b4 r3: the level-up is a sticker like the toasts — paper, the ink line, its star badge — with a
          // calm entrance: a small rise and settle, no flash)
          <motion.div
            data-fade-only="" // (b4 r2: reduced motion fades it in place: index.css)
            initial={{ opacity: 0, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            className="tc-toast flex items-center gap-3 py-2 pr-5 pl-2.5"
            role="status"
          >
            <LevelBadge level={level} />
            <div>
              <p className="font-display text-lg leading-tight font-semibold">Level {level}!</p>
              {isUnlocked('wardrobe') && <p className="tc-toast-soft text-sm">+10 Dewdrops for growing together</p>}
            </div>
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

/** A postcard's set badge ("Garden friends · 3/9"). */
function setBadge(card: Postcard, collected: readonly { id: string }[]) {
  const set = postcardSet(card.set);
  const progress = setProgress(collected.map((p) => p.id)).find((p) => p.id === card.set);
  return set && progress ? { label: set.label, stamp: set.stamp, owned: progress.owned, total: progress.total } : null;
}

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
  // The cards' chunk: fetched once the first screen has settled, or as soon as a card is due. If it can't load, the
  // moments pass quietly (the bag is packed and the postcard is in the album either way).
  const [cards, setCards] = useState(tripCards.get);
  const [cardsFailed, setCardsFailed] = useState(false);
  const due = queue.length > 0;
  useEffect(() => {
    if (cards) return;
    let live = true;
    const fetchCards = () =>
      void tripCards.load().then((m) => {
        if (!live) return;
        if (m) setCards(m);
        else setCardsFailed(true);
      });
    if (due) fetchCards();
    const t = window.setTimeout(fetchCards, 5000);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [cards, due]);
  useEffect(() => {
    if (cardsFailed && due) setQueue([]);
  }, [cardsFailed, due]);
  const placeOk = !childMode && !onMood && (!arrival?.forHome || atHome);
  const eligible = !!arrival && !stale && !cinematic && placeOk && !!cards;
  // One card at a time: an eligible arrival waits for any open dialog (the week card, a story, welcome back…).
  const [turn, setTurn] = useState(false);
  // (b4 r4, home) where focus was as the card took its turn (a row in the open Today sheet, say): it goes back there
  // when the card closes, as the story and the island's cards do, so a keyboard person keeps their place
  const focusBefore = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!eligible) {
      setTurn(false);
      return;
    }
    if (turn) return;
    const check = () => {
      // moment batch: one celebration at a time — after the step's own beat and toast, and its turn in the order
      if (modalLayerOpen() || !celebrationTurn('trip')) return false;
      const el = document.activeElement;
      focusBefore.current = el instanceof HTMLElement && el !== document.body ? el : null; // (b4 r4, home)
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
    // (b4 r4, home) back where it was, once the app behind is live again
    const back = focusBefore.current;
    focusBefore.current = null;
    if (back) window.setTimeout(() => back.isConnected && focusQuietly(back, { preventScroll: true }), 0);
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
        // arc: a seasonal card's words load in their own chunk (services/seasonalPostcards.ts): wait for them, never skip
        void whenPostcard(postcardId).then((c) => {
          if (!c) return;
          const d = useExpeditions.getState();
          if (postcardRides(d, dateKey, postcardId)) {
            const id = d.current!.id;
            setQueue((q) => (q.some((a) => a.mode !== 'postcard' && a.tripId === id) ? q : [...q, { mode: 'ride', day: dateKey, tripId: id }]));
            return;
          }
          setQueue((q) => [...q, { mode: 'postcard', day: dateKey, card: c }]);
        });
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
  const kit = { StoryArt, copy: EXPEDITION_COPY, place: { ...placeOf(world), lookClass: LOOK_BG, look: lookStyle(normalizeWorld(world)) } };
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
          {/* b4 r2 (home): low on phones (the camera frames Mallow above the card; centred, it covered Mallow), on the
              right on wide screens, behind a scrim that darkens only behind the card (cardRest.ts) */}
          <div className={HOME_CARD_FRAME}>
            <motion.div className={HOME_CARD_SCRIM} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={close} />
            {cards && shown.mode === 'packing' ? (
              <cards.PackingCard
                kit={kit}
                name={rawName || 'Mallow'}
                dew={SUNBEAM_DEW}
                reduce={reduce}
                postcard={rides}
                back={back}
                calendar={trip?.tripNumber === 1 && (offerFor === shown.tripId || offerLive) ? <CalendarReminder /> : null}
                onClose={() => {
                  close();
                  reactIfAwake('wave');
                }}
              />
            ) : cards && shown.mode === 'ride' ? (
              <cards.RideAlongCard
                kit={kit}
                name={rawName || 'Mallow'}
                dew={SUNBEAM_DEW}
                reduce={reduce}
                back={back}
                onClose={() => {
                  close();
                  reactIfAwake('happy');
                }}
              />
            ) : (
              cards &&
              shown.mode === 'postcard' && (
                <cards.PostcardCard
                  card={shown.card}
                  set={setBadge(shown.card, collected)}
                  note={postcardNote(steps, shown.card.set)}
                  petName={petName}
                  dew={SUNBEAM_DEW}
                  reduce={reduce}
                  onClose={close}
                />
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
  const held = useEvolutionHeld(); // calm
  const watching = useWatch((s) => s.watching); // (watch: a due evolution starts 1.7 s after Watch mode ends)

  // Evolutions play on Home, a moment after the XP orbs land, and never over an open dialog (welcome back,
  // the week card, a sheet…): they wait for it to close. (calm: with fewer surprises, for "Watch now" too.)
  useEffect(() => {
    if (pending === null || !hatched || cinematic || view !== 'home' || held || watching) return;
    const startAt = Date.now() + 1700;
    const id = window.setInterval(() => {
      // moment batch: due and about to play, so every other celebration waits for it; it starts after the step's own
      // beat, first in the one order of celebrations (moments/sequence.ts)
      celebrationWaiting('evolution');
      if (Date.now() < startAt || modalLayerOpen() || !celebrationTurn('evolution')) return;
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
  }, [pending, hatched, cinematic, view, stage, startCinematic, held, watching]);

  return (
    <>
      <EvolutionOverlay />
      <LevelBanner />
      <PostcardModal />
      <RealmNoteHost />
    </>
  );
}
