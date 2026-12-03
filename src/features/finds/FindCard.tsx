/**
 * "Mallow found something": the daily find card. After a trip's story is told, the find it brought (rules/finds.ts)
 * shows here once; several waiting finds share one card (a list, never a chain). When the last find arrives, the
 * card also carries the small "every shelf is full" moment, once.
 *
 * Explore (flavor pass): every find has its own spot on the island. The card says plainly where it went ("It’s by the
 * pond now."), names the place the trip explored, and offers **Show me where**, which closes the card (the find
 * appears on the island as it does) and asks the island camera to frame its spot (features/finds/showMe.ts).
 * A save whose finds were in the cabinet before they stood on the island gets Mallow's one quiet line about it, once,
 * when Home is calm (after any find card).
 *
 * - Waits its turn: only on Home, after a calm moment with nothing modal open (a story, the week card, a dialog),
 *   never during a cinematic, an evolution about to play, the first-run tour or Watch mode. The story
 *   card opens sooner after calm (900 ms vs 1.6 s), so a waiting story always comes first.
 * - One modal layer (layers.ts): portaled, the app behind is inert, Escape closes it, focus starts on its button
 *   without a ring and goes back where it was. Reduced motion: a fade only.
 * - Loaded lazily (FindMoment.tsx), with the award listener (services/finds.ts), which it installs.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import clsx from 'clsx';
import { Button, focusQuietly, haptic, modalLayerOpen, useLayer } from '@/design-system';
import { FindArt } from '@/design-system/stickers/finds';
import { StoryArt } from '@/design-system/stickers/story';
import { reactIfAwake, tripPlace, useReduceMotion } from '@/features/home/ExpeditionCard';
import { FIND_COPY as COPY, findById, findWhere, markShown, pendingMoment, type FindId } from '@/game/rules/finds';
import { placeWorld } from '@/game/rules/tripPlaces';
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { isWatching } from '@/features/watch/watchStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { showFindOnIsland } from './showMe';
import { useStage } from '@/game/scene/stageStore';
import { installFinds } from '@/game/services/finds';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { todayKey } from '@/game/services/progression';
import { useFinds } from '@/stores/findsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { sound } from '@/sound/soundEngine';
// calm: with fewer surprises the card waits on the Today note until it's asked for (features/calm)
import { canSurprise, showingWaiting } from '@/features/calm/momentGate';
// moment batch: one celebration at a time
import { celebrationTurn } from '@/features/home/moments/sequence';
// b4 r2 (home): where Home's cards rest (no card ever covers Mallow's face)
import { HOME_CARD_FRAME, HOME_CARD_SCRIM } from '@/features/home/cardRest';

/** Calm time on Home before the card opens (longer than the story card's 900 ms, so a waiting story goes first). */
export const FIND_AFTER_MS = 1600;

interface Moment {
  finds: FindId[];
  complete: boolean;
}

/** Home is in view and nothing else is on screen or on its way (the card's own checks). */
function busy(): boolean {
  return (
    littleSproutsActive(window.location.pathname) ||
    window.location.pathname !== '/' ||
    document.visibilityState === 'hidden' ||
    modalLayerOpen() ||
    // flavor pass (watch): nothing pops up while the island is being watched
    isWatching() ||
    !!useStage.getState().cinematic ||
    useProgress.getState().pendingEvolution !== null
  );
}

/** Calm time on Home before Mallow's one line about the finds now standing on the island. */
export const NOTE_AFTER_MS = 2400;

export function FindCard() {
  useEffect(() => {
    installFinds();
  }, []);
  const unseen = useFinds((s) => s.unseen);
  const completeShownOn = useFinds((s) => s.completeShownOn);
  const found = useFinds((s) => s.found);
  const islandNote = useFinds((s) => s.islandNote);
  const onboarded = useProfile((s) => s.onboarded);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const cinematic = useStage((s) => s.cinematic);
  const [moment, setMoment] = useState<Moment | null>(null);

  const pending = pendingMoment({ found, unseen, completeShownOn, since: null, baseTrips: 0, islandNote: null });
  const waiting = pending.finds.length > 0 || pending.complete;
  const ready = waiting && onboarded && tutorialDone && !cinematic && moment === null;
  useEffect(() => {
    if (!ready) return;
    let calmSince = 0;
    const id = window.setInterval(() => {
      const asked = canSurprise('find'); // calm: asked every tick, so it's listed while due
      if (!asked || busy()) {
        calmSince = 0;
        return;
      }
      const now = Date.now();
      calmSince ||= now;
      if (now - calmSince < FIND_AFTER_MS) return;
      // moment batch: one celebration at a time — its turn in the order (features/home/moments/sequence.ts)
      if (!celebrationTurn('find', { asked: showingWaiting() })) return;
      window.clearInterval(id);
      const s = useFinds.getState();
      const m = pendingMoment(s);
      if (m.finds.length || m.complete) setMoment(m);
    }, 200);
    return () => window.clearInterval(id);
  }, [ready]);

  // explore: a save whose finds were in the cabinet before they stood on the island — Mallow says so, once, quietly,
  // when Home is calm and no find card is waiting (lines get cut off: it waits for any other line to end)
  const noteReady = islandNote === 'due' && !waiting && moment === null && onboarded && tutorialDone && !cinematic;
  useEffect(() => {
    if (!noteReady) return;
    let calmSince = 0;
    const id = window.setInterval(() => {
      const asked = canSurprise('finds-island'); // calm: one-time moments wait behind the Today note
      // (like every moment, it waits while a story is in the mailbox)
      if (!asked || busy() || useExpeditions.getState().stories.length > 0) {
        calmSince = 0;
        return;
      }
      const now = Date.now();
      calmSince ||= now;
      if (now - calmSince < NOTE_AFTER_MS) return;
      const line = usePetLineStore.getState();
      if (line.text && !line.ambient) return; // (never cut another line off)
      window.clearInterval(id);
      useFinds.getState().apply((d) => (d.islandNote === 'due' ? { ...d, islandNote: null } : d));
      line.say(COPY.islandNote, 5200);
      reactIfAwake('happy');
    }, 250);
    return () => window.clearInterval(id);
  }, [noteReady]);

  const close = (show?: FindId) => {
    if (!moment) return;
    useFinds.getState().apply((d) => markShown(d, moment.finds, moment.complete, todayKey()));
    setMoment(null);
    // Show me where: the find appears on the island as the card goes, and the camera frames it
    if (show) showFindOnIsland(show);
    else reactIfAwake('happy');
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>{moment && !cinematic && <FindDialog key="find" moment={moment} onClose={close} />}</AnimatePresence>,
    document.body,
  );
}

function FindDialog({ moment, onClose }: { moment: Moment; onClose: (show?: FindId) => void }) {
  const name = useProfile((s) => s.petName) || 'Mallow';
  const reduce = useReduceMotion();
  const button = useRef<HTMLButtonElement>(null);
  const done = useRef(false);
  const finds = moment.finds.map((id) => findById(id)).filter((f) => f !== undefined);
  const many = finds.length > 1;
  const only = finds.length === 1 ? finds[0]! : null;
  // explore: where each find went (the realms have no meadow trees) and the place the trip explored
  const trees = usePet((s) => placeWorld(s.environment).trees);
  const from = useExpeditions((s) => {
    const item = useFinds.getState().found.find((f) => f.id === moment.finds[0]);
    const trip = item ? [...s.history, ...s.stories].find((e) => e.id === item.expeditionId) : undefined;
    return trip ? (tripPlace(trip)?.from ?? null) : null;
  });
  const finish = (show?: FindId) => {
    if (done.current) return;
    done.current = true;
    onClose(show);
  };
  // Escape (topmost layer only) closes it; while it's open the app behind is inert.
  useLayer(true, { onEscape: () => finish() });
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    sound.play(moment.complete ? 'achievement_unlock' : 'reward_star_collect');
    haptic(moment.complete ? 'celebrate' : 'success');
    focusQuietly(button.current, { preventScroll: true });
    return () => focusQuietly(before, { preventScroll: true });
  }, [moment.complete]);

  const titleText = finds.length ? COPY.cardTitle(name, finds.length) : COPY.completeTitle;
  return (
    <motion.div
      className="pointer-events-auto fixed inset-0 z-[85] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="find-title"
      aria-describedby="find-kept"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.15 : 0.25 }}
    >
      {/* Above the toasts (z-80) and the tab bar; below the parental gate (z-90). Phones: anchored low, like the story.
          b4 r2 (home): a Home card (cardRest.ts): on phones the camera frames Mallow above it; wide screens, on the right. */}
      <div className={HOME_CARD_FRAME}>
        <div className={HOME_CARD_SCRIM} aria-hidden onClick={() => finish()} />
        <motion.section
          data-home-card=""
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 50, scale: 0.94 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.97 }}
          transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 240, damping: 24 }}
          className="relative w-full max-w-sm overflow-hidden rounded-[1.75rem] bg-surface shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line hc:ring-2 hc:ring-ink"
        >
          <div className="relative grid place-items-center overflow-hidden bg-[linear-gradient(160deg,#fff0cf,var(--tc-surface))] px-5 pt-6 pb-4 dark:bg-[linear-gradient(160deg,#3e3420,var(--tc-surface))] hc:bg-surface-2">
            <StoryArt sticker="sparkles" size={26} className="absolute top-4 left-6 opacity-90" />
            <StoryArt sticker="sparkles" size={18} className="absolute right-8 bottom-6 opacity-80" />
            {only ? (
              <motion.span
                className="grid size-32 place-items-center rounded-full bg-white/85 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] ring-4 ring-white/70 dark:bg-white/10 dark:ring-white/10 [@media(max-height:700px)]:size-24"
                initial={reduce ? false : { rotate: -8, scale: 0.8 }}
                animate={reduce ? undefined : { rotate: 0, scale: 1 }}
                transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.12 }}
                aria-hidden
              >
                <FindArt find={only.id} size={96} className="[@media(max-height:700px)]:size-[72px]" />
              </motion.span>
            ) : finds.length ? (
              <span className="flex flex-wrap justify-center gap-2" aria-hidden>
                {finds.slice(0, 6).map((f) => (
                  <span key={f.id} className="grid size-16 place-items-center rounded-full bg-white/85 ring-2 ring-white/70 dark:bg-white/10 dark:ring-white/10">
                    <FindArt find={f.id} size={50} />
                  </span>
                ))}
              </span>
            ) : (
              <span className="grid size-28 place-items-center rounded-full bg-white/85 ring-4 ring-white/70 dark:bg-white/10 dark:ring-white/10" aria-hidden>
                <StoryArt sticker="heart-gold" size={80} />
              </span>
            )}
          </div>

          <div className="px-5 pt-4 pb-5">
            <p className="text-[0.72rem] font-extrabold tracking-widest text-ink-soft uppercase">{from ? COPY.cardKickerFrom(from) : COPY.cardKicker}</p>
            <h2 id="find-title" className="mt-0.5 font-display text-[1.55rem] leading-tight font-semibold text-ink [@media(max-height:720px)]:text-[1.35rem]">
              {titleText}
            </h2>
            {only && (
              <div className="mt-2">
                <h3 className="font-display text-xl font-semibold text-ink">{only.name}</h3>
                <p className="mt-0.5 font-semibold text-ink-soft">{only.note}</p>
              </div>
            )}
            {many && (
              <ul className="mt-3 flex flex-col gap-2">
                {finds.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-2xl bg-surface-2 px-3 py-2">
                    <FindArt find={f.id} size={40} className="shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-display font-semibold text-ink">{f.name}</span>
                      <span className="block text-sm font-semibold text-ink-soft" data-testid="find-where">
                        {COPY.cardWhere(findWhere(f.id, trees).where)}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {moment.complete && (
              <div className="mt-3 flex items-start gap-2.5 rounded-2xl bg-[#fff3cf] px-3 py-2.5 text-[#5a4300] ring-1 ring-[#f1d27a] dark:bg-[#3e3420] dark:text-[#ffe7a6] dark:ring-[#6b5a2c] hc:bg-surface hc:text-ink hc:ring-ink">
                <StoryArt sticker="rosette-5" size={34} className="-my-0.5 shrink-0" />
                <span>
                  <span className="block font-display font-semibold">{COPY.completeTitle}</span>
                  <span className="block text-sm font-semibold">{COPY.completeBody(name)}</span>
                </span>
              </div>
            )}
            <p id="find-kept" className={clsx('mt-3 font-bold text-ink', !finds.length && 'sr-only')} data-testid={only ? 'find-where' : undefined}>
              {only ? COPY.cardWhere(findWhere(only.id, trees).where) : finds.length ? COPY.cardManyWhere : COPY.completeTitle}
            </p>
            <div className="mt-4 flex items-center gap-2">
              <Button ref={finds.length ? undefined : button} variant="secondary" size="md" sfx="ui_back_soft" className={clsx(!finds.length && 'flex-1')} onClick={() => finish()}>
                {COPY.close}
              </Button>
              {finds.length > 0 && (
                <Button ref={button} size="md" variant="sun" className="min-w-0 flex-1" sfx="ui_tap_confirm" onClick={() => finish(finds[0]!.id)}>
                  {COPY.showMe}
                </Button>
              )}
            </div>
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}

export default FindCard;
