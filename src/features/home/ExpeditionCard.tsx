/**
 * Little Expeditions on Home (state machine: `src/game/services/expeditions.ts`).
 *
 * - `ExpeditionCard` — the return card and the mailbox. When a trip or dream is home, its story waits in the
 *   mailbox. The first AUTO_OPEN_STORIES told stories open by themselves in a calm moment on Home; after that a
 *   Today notice ("Read it", portalled into `#tc-today-notice`) and the island mailbox's raised flag (WorldCanvas)
 *   open it. A story is a 3-panel story (Next / Back, swipe, ← →) — one short page when it was told before — then
 *   the postcard the trip carried (if its Sunbeam filled), then the keepsake when there is one. "Read later" keeps
 *   it waiting; Escape or ✕ close it (told: it stays on the keepsake shelf). Never over an evolution, the first-run
 *   tour or another dialog. Mounted once in HomeScreen; renders through portals so it sits above the tab bar.
 * - The trip moments (a packed bag, the postcard riding along, the classic postcard) live in TripCards.tsx, a small
 *   lazy chunk that CelebrationLayer → PostcardModal shows.
 *
 * Explore (flavor pass): a trip names the island place it explored (rules/tripPlaces.ts): the return card's kicker
 * and a chip on its first page, the mailbox notice, and `tripPlace()` for the other surfaces (the story history).
 *
 * Presentation only: no rules live here. Never shown in Little Sprouts.
 */
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import clsx from 'clsx';
import { X } from 'lucide-react';
import { Button, focusQuietly, haptic, toast, useLayer } from '@/design-system';
import { LazyPostcardFront as PostcardFront, LazyStampArt as StampArt } from '@/design-system/stickers/lazy';
import type { StorySticker } from '@/design-system/stickers/story';
import { LazyStoryArt as StoryArt, preloadStoryStickers, storyIcon } from '@/design-system/stickers/storyLazy';
import { UiArt } from '@/design-system/stickers/ui';
import { itemById } from '@/features/garden/catalog';
import { companionAsleep } from '@/game/rules/care';
import {
  EXPEDITION_COPY as COPY,
  fillName,
  keepsakeById,
  normalizeWorld,
  type WorldId,
} from '@/game/rules/expeditionStories';
import { postcardById } from '@/game/rules/postcards';
import { tripPlaceById } from '@/game/rules/tripPlaces';
import { useStage } from '@/game/scene/stageStore';
import { finishStory, isNight, isRepeat, opensByItself, readStoryLater, openMailbox, useStoryRequest } from '@/game/services/expeditions';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { useStory, useStoryTextReady, waitingStory } from '@/game/services/storyText';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';
import { useExpeditions, type Expedition } from '@/stores/expeditionStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { gameEvents } from '@/game/core/events';
import { sound } from '@/sound/soundEngine';
import { localHour } from '@/utils/time';
import { TRIP_COPY as TRIP } from './lines/trips';
// moment batch: one celebration at a time
import { celebrationTurn } from './moments/sequence';
// b4 r2 (home): where Home's cards rest (no card ever covers Mallow's face)
import { HOME_CARD_FRAME, HOME_CARD_SCRIM } from './cardRest';

/* ------------------------------------------------------------- shared looks */

/** Soft illustration tints per world (day / dark mode). */
export const WORLD_LOOK: Readonly<Record<WorldId | 'dream', { tint: string; night: string }>> = {
  'env-meadow': { tint: '#E6F4CF', night: '#2B3D23' },
  'env-moonlight': { tint: '#E4E0F8', night: '#2A2747' },
  'env-greenhouse': { tint: '#DCEBEE', night: '#21353A' },
  'env-woodland': { tint: '#D3EEE2', night: '#1C3A2F' },
  'env-blossom': { tint: '#FFF0C6', night: '#3E3420' },
  'env-starbloom': { tint: '#DEE3F8', night: '#232B4A' },
  'env-prism': { tint: '#F4E4F6', night: '#3A2943' },
  dream: { tint: '#E7E2FA', night: '#27243F' },
};

/** Background for a tinted illustration box: pair with `lookStyle()`. Follows light/dark mode. */
export const LOOK_BG =
  'bg-[linear-gradient(160deg,var(--xp-tint),var(--tc-surface))] dark:bg-[linear-gradient(160deg,var(--xp-night),var(--tc-surface))]';

export function lookStyle(key: WorldId | 'dream'): CSSProperties {
  const look = WORLD_LOOK[key];
  return { '--xp-tint': look.tint, '--xp-night': look.night } as CSSProperties;
}

/** A world's display name and drawn place badge (a PLACE_STICKERS key), from the garden catalog (the one source of place names). */
export function placeOf(world: string): { name: string; sticker: StorySticker } {
  const item = itemById(normalizeWorld(world));
  return { name: item?.name ?? 'Sunny meadow', sticker: item?.sticker ?? 'sunny-meadow' };
}

/** Where a trip went, in words: `to` ("to the reeds"), `from` ("the reeds"), `label` ("The reeds") and its badge. */
export interface TripPlaceWords {
  to: string;
  from: string;
  label: string;
  sticker: StorySticker;
}

/**
 * Explore: where a trip went. Its island place (rules/tripPlaces.ts); a trip saved before places existed keeps its
 * world's name ("the Sunny meadow"). Dreams have none (null).
 */
export function tripPlace(e: { kind: string; world: string; place?: string | null }): TripPlaceWords | null {
  if (e.kind === 'dream') return null;
  const p = tripPlaceById(e.place);
  if (p) return { to: p.to, from: p.from, label: p.label, sticker: p.sticker };
  const w = placeOf(e.world);
  return { to: `to the ${w.name}`, from: `the ${w.name}`, label: w.name, sticker: w.sticker };
}

/** Reduced motion from Settings (Reduce / Full) or, on "System", the OS preference. */
export function useReduceMotion(): boolean {
  const pref = useSettings((s) => s.motion);
  const os = useReducedMotion();
  return pref === 'reduced' || (pref === 'system' && !!os);
}

const usePetName = () => useProfile((s) => s.petName) || 'Mallow';

/** A little companion reaction, unless it's asleep (any action would wake it). */
export function reactIfAwake(action: 'happy' | 'wave'): void {
  const now = Date.now();
  const s = useSettings.getState();
  if (!companionAsleep(usePet.getState(), s, localHour(new Date(now), s.timeZone), now)) useStage.getState().trigger(action);
}

/* -------------------------------------------------------------- return card */

/** Calm time on Home (no dialog, no cinematic, app visible) before a story opens by itself. */
export const SHOW_AFTER_MS = 900;
const SWIPE_MIN_PX = 44;

type Step = { kind: 'panel'; panel: 0 | 1 | 2 } | { kind: 'repeat' } | { kind: 'postcard' } | { kind: 'keepsake' };

/** The Today sheet's slot for one-time notes (TodayPanel and SimplifiedToday both render it). */
function useTodayNoticeSlot(): HTMLElement | null {
  const experience = useSettings((s) => s.experience);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  // (looked up after each commit: the slot is a sibling's child, and switching the Today view replaces it)
  useLayoutEffect(() => {
    const el = document.getElementById('tc-today-notice');
    if (el !== slot) setSlot(el);
  });
  void experience;
  return slot;
}

export function ExpeditionCard() {
  const waiting = useExpeditions((s) => s.stories[0] ?? null);
  const inMailbox = useExpeditions((s) => s.stories.length);
  // calm: with fewer surprises every story waits in the mailbox, even in the first week (features/calm)
  const fewerSurprises = useSettings((s) => s.calm?.fewerSurprises ?? false);
  const byItself = useExpeditions((s) => (s.stories[0] ? opensByItself(s, s.stories[0]) : false)) && !fewerSurprises;
  const onboarded = useProfile((s) => s.onboarded);
  const tutorialDone = useProfile((s) => s.tutorialDone);
  const cinematic = useStage((s) => s.cinematic);
  const pendingEvolution = useProgress((s) => s.pendingEvolution);
  const request = useStoryRequest();
  const [openId, setOpenId] = useState<string | null>(null);
  const slot = useTodayNoticeSlot();
  const name = usePetName();
  useDreamToast();
  // Stories batch: the words load in their own chunk (services/storyText.ts); the card opens once they're here.
  const textReady = useStoryTextReady();

  const ready = !!waiting && onboarded && tutorialDone && !cinematic && pendingEvolution === null && textReady;
  const waitingId = waiting?.id ?? null;
  // The story art rides in its own chunk: warm it once Home has settled, or right away when a story is waiting.
  useEffect(() => {
    if (waitingId !== null) {
      preloadStoryStickers();
      return;
    }
    const t = window.setTimeout(preloadStoryStickers, 4000);
    return () => window.clearTimeout(t);
  }, [waitingId]);
  // The first week of stories opens by itself, in a calm moment.
  useEffect(() => {
    if (!ready || !byItself || waitingId === null || openId !== null) return;
    // Wait for a calm moment: nothing modal on screen (welcome back, install sheet, a postcard…), app in view.
    let calmSince = 0;
    const id = window.setInterval(() => {
      const busy =
        littleSproutsActive(window.location.pathname) ||
        document.visibilityState === 'hidden' ||
        document.querySelector('[aria-modal="true"]') !== null;
      if (busy) {
        calmSince = 0;
        return;
      }
      const now = Date.now();
      calmSince ||= now;
      if (now - calmSince < SHOW_AFTER_MS) return;
      // moment batch: one celebration at a time — its turn in the order (moments/sequence.ts)
      if (!celebrationTurn('story')) return;
      window.clearInterval(id);
      setOpenId(waitingId);
    }, 150);
    return () => window.clearInterval(id);
  }, [ready, byItself, waitingId, openId]);
  // Asked for (the Today notice, the island's mailbox): it opens now.
  useEffect(() => {
    if (request.n === 0 || request.id === null) return;
    useStoryRequest.setState({ id: null });
    if (request.id === waitingId && !cinematic && !littleSproutsActive(window.location.pathname)) setOpenId(request.id);
  }, [request, waitingId, cinematic]);

  if (typeof document === 'undefined') return null;
  const open = !!waiting && openId === waiting.id && !cinematic;
  const close = () => setOpenId(null);
  // The mailbox notice: a story that waits (not one about to open by itself), never during the tour or a cinematic. It
  // stays put under an open story, so "Read later" hands focus back to its "Read it".
  const notice = !!waiting && !byItself && onboarded && tutorialDone && !cinematic && slot;
  return (
    <>
      {createPortal(
        <AnimatePresence>
          {open && waiting && (
            <ReturnStory
              key={waiting.id}
              expedition={waiting}
              onDone={() => {
                close();
                finishStory(waiting.id);
              }}
              onLater={() => {
                close();
                readStoryLater(waiting.id);
              }}
            />
          )}
        </AnimatePresence>,
        document.body,
      )}
      {notice && createPortal(<MailboxNotice name={name} count={inMailbox} oldest={waiting} />, slot)}
    </>
  );
}

/** "Mallow is back from the reeds. Its story is in the mailbox.": the Today sheet's quiet way in once stories wait. */
function MailboxNotice({ name, count, oldest }: { name: string; count: number; oldest: Expedition | null }) {
  // explore: the notice names where the oldest waiting trip went
  const from = oldest ? (tripPlace(oldest)?.from ?? null) : null;
  return (
    <div
      className="card-soft pointer-events-auto flex items-center gap-2.5 p-2.5 pl-3 not-first:mt-2 not-last:mb-2"
      role="status"
      data-testid="mailbox-notice"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-[#ffe9e3] dark:bg-[#3d2a26]" aria-hidden>
        <UiArt name="mailbox" size={30} />
      </span>
      <p className="min-w-0 flex-1 text-[0.84rem] leading-snug font-semibold text-ink">{TRIP.mailbox(name, count, from, oldest?.kind === 'dream')}</p>
      <Button size="sm" onClick={() => openMailbox()}>
        {TRIP.mailboxRead}
      </Button>
    </div>
  );
}

function ReturnStory({ expedition, onDone, onLater }: { expedition: Expedition; onDone: () => void; onLater: () => void }) {
  const name = usePetName();
  const reduce = useReduceMotion();
  const story = useStory(expedition) ?? waitingStory(expedition); // words in their own chunk (services/storyText.ts)
  useSeasonalPostcards(); // arc: a seasonal postcard's words load in their own chunk (services/seasonalPostcards.ts)
  const isDream = expedition.kind === 'dream';
  // explore: the island place it explored (or, for a trip saved before places, its world)
  const place = tripPlace(expedition);
  const look = lookStyle(isDream ? 'dream' : normalizeWorld(expedition.world));
  const postcard = expedition.postcardId ? postcardById(expedition.postcardId) : undefined;
  const keepsake = expedition.keepsakeId ? keepsakeById(expedition.keepsakeId) : undefined;
  // Told before (a world's whole set has been told once): one short page instead of three. Read once, as it opens.
  const [repeat] = useState(() => isRepeat(useExpeditions.getState(), expedition));
  const steps = useMemo<Step[]>(
    () => [
      ...(repeat
        ? [{ kind: 'repeat' } as const]
        : ([{ kind: 'panel', panel: 0 }, { kind: 'panel', panel: 1 }, { kind: 'panel', panel: 2 }] as const)),
      ...(postcard ? [{ kind: 'postcard' } as const] : []),
      ...(keepsake ? [{ kind: 'keepsake' } as const] : []),
    ],
    [repeat, postcard, keepsake],
  );
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const nextRef = useRef<HTMLButtonElement>(null);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const done = useRef(false);
  const step = steps[index]!;
  const last = index === steps.length - 1;

  const finish = () => {
    if (done.current) return;
    done.current = true;
    haptic('success');
    reactIfAwake('happy');
    onDone();
  };
  // "Read later": it stays in the mailbox (not told), and nothing is marked or counted.
  const later = () => {
    if (done.current) return;
    done.current = true;
    onLater();
  };
  const go = (delta: 1 | -1) => {
    const n = Math.min(steps.length - 1, Math.max(0, index + delta));
    if (n === index) return;
    setDir(delta);
    setIndex(n);
    if (n === 0) focusQuietly(nextRef.current, { preventScroll: true }); // Back leaves on the first page: keep focus on Next
  };
  // Escape (topmost layer only) closes it; while it's open the app behind is inert, so Tab stays in the card.
  useLayer(true, { onEscape: () => finish() });
  // A happy hello when the card opens; a little fanfare for each reveal. Focus starts on Next without scrolling,
  // so a card taller than a short screen opens at its title; on close it goes back where it was. The story often
  // opens by itself on launch, so the focus ring waits for a key press (design-system/focus.ts).
  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
    sound.play('pet_happy_chime');
    haptic('success');
    focusQuietly(nextRef.current, { preventScroll: true });
    return () => focusQuietly(before, { preventScroll: true });
  }, []);
  useEffect(() => {
    if (step.kind === 'panel' || step.kind === 'repeat') return;
    sound.play(step.kind === 'postcard' ? 'reward_star_collect' : 'achievement_unlock');
    haptic('celebrate');
  }, [step.kind]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onPointerDown = (e: ReactPointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const from = swipe.current;
    swipe.current = null;
    if (!from) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.2) go(dx < 0 ? 1 : -1);
  };

  return (
    <motion.div
      className="pointer-events-auto fixed inset-0 z-[85] overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="xp-title"
      aria-describedby="xp-step"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduce ? 0.12 : 0.25 }}
    >
      {/* Above the toasts (z-80) and tab bar; below the parental gate (z-90). Scrolls on short screens.
          Phones: anchored to the bottom (the companion stays in view above it, and Next never moves). b4 r2 (home): a
          Home card (cardRest.ts): on phones the camera frames Mallow above it; wide screens dock it on the right. */}
      <div className={HOME_CARD_FRAME}>
        <div className={HOME_CARD_SCRIM} aria-hidden />
        <motion.section
          data-home-card=""
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 60, scale: 0.95 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 30, scale: 0.97 }}
          transition={reduce ? { duration: 0.15 } : { type: 'spring', stiffness: 230, damping: 24 }}
          className="relative w-full max-w-sm overflow-hidden rounded-[1.75rem] bg-surface shadow-[0_30px_80px_-30px_rgba(0,0,0,0.6)] ring-1 ring-line"
        >
          <header className="flex items-start gap-2 px-5 pt-5">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[0.72rem] leading-[1.35] font-extrabold tracking-widest text-ink-soft uppercase">
                <StoryArt sticker={place?.sticker ?? 'sun'} size={22} className="-my-1 shrink-0" />
                <span>{place ? COPY.tripKicker(place.from) : COPY.dreamKicker}</span>
              </p>
              <h2 id="xp-title" className="mt-0.5 font-display text-[1.6rem] leading-tight font-semibold text-ink [@media(max-height:720px)]:text-[1.35rem]">
                {isDream ? COPY.dreamTitle(name) : COPY.tripTitle(name)}
              </h2>
            </div>
            <button
              type="button"
              aria-label={COPY.close}
              onClick={() => {
                sound.play('ui_back_soft');
                finish();
              }}
              className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink-soft hover:bg-surface-2"
            >
              <X size={22} />
            </button>
          </header>

          <div
            // (b4 r2 home: on phones up to 900 px tall the pages are a little shorter, so the card rests lower and Mallow
            // has room above it; the tallest page still fits, so Next never moves)
            className="relative min-h-[21rem] touch-pan-y overflow-hidden px-5 pt-3 select-none [@media(max-height:720px)]:min-h-0 max-lg:[@media(min-height:721px)_and_(max-height:900px)]:min-h-[17.5rem]"
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={() => (swipe.current = null)}
            aria-live="polite"
          >
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <StepFrame key={index} dir={dir} reduce={reduce}>
                <p className="sr-only">{COPY.panelOf(index + 1, steps.length)}</p>
                {step.kind === 'panel' && (
                  <>
                    <div
                      className={clsx(
                        'relative grid h-60 place-items-center overflow-hidden rounded-[1.25rem] ring-1 ring-black/5 dark:ring-white/5 [@media(max-height:720px)]:h-36 max-lg:[@media(min-height:721px)_and_(max-height:900px)]:h-44',
                        LOOK_BG,
                      )}
                      style={look}
                    >
                      <StoryArt
                        sticker={story.panels[step.panel].sticker}
                        size={132}
                        className="drop-shadow-[0_10px_10px_rgba(0,0,0,0.14)] [@media(max-height:720px)]:size-[92px]"
                      />
                      <span className="absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[0.72rem] font-extrabold text-[#4d5a50] shadow-[0_2px_8px_-3px_rgba(40,50,30,0.35)] dark:bg-[#0e1913]/75 dark:text-cream">
                        <span className="truncate">{story.title}</span>
                      </span>
                      {/* explore: where it went, on the first page */}
                      {place && step.panel === 0 && <PlaceChip place={place} />}
                    </div>
                    <StepDescription className="mt-4 min-h-[3.2em] font-display text-[1.2rem] leading-snug font-medium text-ink">
                      {fillName(story.panels[step.panel].text, name)}
                    </StepDescription>
                  </>
                )}
                {step.kind === 'repeat' && (
                  <>
                    <div
                      className={clsx(
                        'relative grid h-60 place-items-center overflow-hidden rounded-[1.25rem] ring-1 ring-black/5 dark:ring-white/5 [@media(max-height:720px)]:h-36 max-lg:[@media(min-height:721px)_and_(max-height:900px)]:h-44',
                        LOOK_BG,
                      )}
                      style={look}
                    >
                      <StoryArt
                        sticker={story.panels[0].sticker}
                        size={132}
                        className="drop-shadow-[0_10px_10px_rgba(0,0,0,0.14)] [@media(max-height:720px)]:size-[92px]"
                      />
                      <span className="absolute top-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[0.72rem] font-extrabold text-[#4d5a50] shadow-[0_2px_8px_-3px_rgba(40,50,30,0.35)] dark:bg-[#0e1913]/75 dark:text-cream">
                        <span className="truncate">{story.title}</span>
                      </span>
                      {place && <PlaceChip place={place} />}
                    </div>
                    <StepDescription className="mt-4 min-h-[3.2em] font-display text-[1.2rem] leading-snug font-medium text-ink">
                      {TRIP.repeatLine(story.title, isDream ? 'dream' : 'trip')}
                    </StepDescription>
                  </>
                )}
                {step.kind === 'postcard' && postcard && (
                  <>
                    <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{COPY.postcardKicker}</p>
                    <div className="mx-1 mt-2 -rotate-[1.5deg] rounded-[1.2rem] bg-[#fffaf0] p-2.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.5)] ring-1 ring-black/5">
                      <PostcardFront
                        set={postcard.set}
                        stamp={postcard.stamp}
                        tint={postcard.tint}
                        stampSize={72}
                        className="h-36 rounded-[0.9rem] [@media(max-height:720px)]:h-28 max-lg:[@media(max-height:900px)]:h-28"
                        stampClassName="[@media(max-height:720px)]:scale-[0.78]"
                      >
                        <span className="absolute top-2.5 right-2.5 rotate-6 rounded-md border-2 border-dashed border-[#d9a426] bg-white/80 px-1.5 py-0.5 text-[0.6rem] font-extrabold tracking-widest text-[#a87a0a] uppercase">
                          {COPY.postcardStamp}
                        </span>
                      </PostcardFront>
                      <div className="px-1.5 pt-2.5 pb-1 text-[#3b3226]">
                        <h3 className="font-display text-xl font-semibold">{postcard.title}</h3>
                        <p className="mt-0.5 font-semibold text-[#5d5040]">{postcard.text}</p>
                        <p className="mt-1 text-right font-display text-[#8a7a60]">{COPY.postcardFrom(name)}</p>
                      </div>
                    </div>
                    <StepDescription className="mt-3 text-sm font-bold text-ink-soft">{COPY.postcardKept}</StepDescription>
                  </>
                )}
                {step.kind === 'keepsake' && keepsake && (
                  <>
                    <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{COPY.keepsakeKicker}</p>
                    <div
                      className={clsx(
                        'mt-2 flex flex-col items-center rounded-[1.25rem] px-4 py-7 text-center ring-1 ring-black/5 dark:ring-white/5 [@media(max-height:720px)]:py-4 max-lg:[@media(min-height:721px)_and_(max-height:900px)]:py-4',
                        LOOK_BG,
                      )}
                      style={look}
                    >
                      <span
                        className="grid size-32 place-items-center rounded-full bg-white/85 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.45)] ring-4 ring-white/70 dark:bg-white/10 dark:ring-white/10 [@media(max-height:720px)]:size-24 max-lg:[@media(min-height:721px)_and_(max-height:900px)]:size-24"
                        aria-hidden
                      >
                        <StampArt stamp={keepsake.sticker} size={96} className="[@media(max-height:720px)]:size-[72px] max-lg:[@media(min-height:721px)_and_(max-height:900px)]:size-[72px]" />
                      </span>
                      <h3 className="mt-3 font-display text-xl font-semibold text-ink">{keepsake.name}</h3>
                      <p className="mt-0.5 font-semibold text-ink-soft">{keepsake.note}</p>
                    </div>
                    <StepDescription className="mt-3 text-sm font-bold text-ink-soft">{COPY.keepsakeKept(name)}</StepDescription>
                  </>
                )}
              </StepFrame>
            </AnimatePresence>
          </div>

          <div className="px-5 pt-3 pb-3 max-lg:pt-2.5 max-lg:pb-2">
            <div className="flex items-center justify-center gap-1.5" aria-hidden>
              {steps.map((s, j) => (
                <span
                  key={j}
                  className={clsx(
                    'h-2 rounded-full transition-all duration-200',
                    j === index ? 'w-5 bg-primary' : s.kind === 'panel' ? 'w-2 bg-ink-faint/35' : 'w-2 bg-honey/70',
                  )}
                />
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2">
              {index > 0 && (
                <Button variant="secondary" size="md" sfx="ui_back_soft" onClick={() => go(-1)}>
                  {COPY.back}
                </Button>
              )}
              <Button
                ref={nextRef}
                size="md"
                variant={last ? 'sun' : 'primary'}
                className="min-w-0 flex-1"
                sfx={last ? 'ui_tap_confirm' : 'ui_tap_soft'}
                onClick={() => (last ? finish() : go(1))}
              >
                {last ? COPY.finish(name) : COPY.next}
              </Button>
            </div>
            {/* Not now, not lost: the story waits in the mailbox (and isn't counted as told). */}
            <button
              type="button"
              onClick={() => {
                sound.play('ui_back_soft');
                later();
              }}
              className="mt-1 min-h-11 w-full rounded-full text-sm font-bold text-ink-soft hover:bg-surface-2 hover:text-ink"
            >
              {TRIP.readLater}
            </button>
          </div>
        </motion.section>
      </div>
    </motion.div>
  );
}

/** Explore: the place a trip explored, as a chip at the foot of the story's picture ("The reeds"). */
function PlaceChip({ place }: { place: TripPlaceWords }) {
  return (
    <span
      className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-white/90 py-1 pr-2.5 pl-1.5 text-[0.75rem] font-extrabold text-[#4d5a50] shadow-[0_2px_8px_-3px_rgba(40,50,30,0.35)] dark:bg-[#0e1913]/80 dark:text-cream hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink"
      data-testid="trip-place"
    >
      <StoryArt sticker={place.sticker} size={22} className="-my-1 shrink-0" />
      <span className="truncate">{place.label}</span>
    </span>
  );
}

/** Whether this page is the one on screen (a page sliding away is not). */
const StepPresence = createContext(true);

/** One page of the story. Pages slide in the direction of travel; the page leaving is hidden from assistive tech. */
function StepFrame({ dir, reduce, children, ref }: { dir: 1 | -1; reduce: boolean; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  const present = useIsPresent();
  return (
    <motion.div
      ref={ref}
      custom={dir}
      variants={{
        enter: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * 64 }),
        center: { opacity: 1, x: 0 },
        exit: (d: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: d * -64 }),
      }}
      initial="enter"
      animate="center"
      exit="exit"
      transition={{ duration: reduce ? 0.1 : 0.22, ease: 'easeOut' }}
      aria-hidden={!present || undefined}
      inert={!present || undefined}
    >
      <StepPresence.Provider value={present}>{children}</StepPresence.Provider>
    </motion.div>
  );
}

/** The current page's description (the dialog's `aria-describedby`). */
function StepDescription({ className, children }: { className: string; children: ReactNode }) {
  const present = useContext(StepPresence);
  return (
    <p id={present ? 'xp-step' : undefined} className={className}>
      {children}
    </p>
  );
}

/**
 * A tuck-in at night just started a dream: a soft "sweet dreams" note (only for a fresh tuck-in). When today's bag
 * is already packed or away no dream can start (one at a time), so the note says its trip story comes in the morning.
 */
function useDreamToast() {
  const name = usePetName();
  const dream = useExpeditions((s) => (s.current?.kind === 'dream' ? s.current : null));
  const seen = useRef<string | null>(null);
  const timer = useRef<number | null>(null);
  const later = (fn: () => void) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      fn();
    }, 1800);
  };
  useEffect(() => {
    if (!dream || seen.current === dream.id) return;
    seen.current = dream.id;
    if (Date.now() - dream.packedAt > 10_000) return;
    later(() => toast({ icon: storyIcon('moon'), title: COPY.dreamToastTitle(name), body: COPY.dreamToastBody }));
  }, [dream, name]);
  useEffect(
    () =>
      gameEvents.on('care:done', ({ action }) => {
        if (action !== 'tuck' || littleSproutsActive(window.location.pathname)) return;
        const s = useSettings.getState();
        const out = useExpeditions.getState().current;
        if (out?.kind !== 'trip' || !isNight(localHour(new Date(), s.timeZone), s)) return;
        later(() => toast({ icon: storyIcon('moon'), title: TRIP.tuckTripTitle(name), body: TRIP.tuckTripBody }));
      }),
    [name],
  );
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
}
