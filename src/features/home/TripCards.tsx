/**
 * Trip moments (trips batch), in their own small chunk: CelebrationLayer → PostcardModal fetches it right after the
 * app starts (or when the first card is due) and shows these inside its dialog (which supplies `pc-title`/`pc-text`).
 *
 * - `PackingCard` — the day's first step packed a little bag; it says when the companion is back. When that same
 *   step filled the Sunbeam, its postcard rides in the bag (revealed by the return card) and the Dewdrops show. The
 *   first packing card ever offers a hello tomorrow through the person's own calendar (`calendar`: the existing
 *   CalendarReminder flow, D-050, rendered by the caller) — with no "Not now": closing the card skips it.
 * - `RideAlongCard` — a later step filled the Sunbeam while today's bag is packed or away: the postcard rides along.
 * - `PostcardCard` — the classic Sunbeam postcard, when today's bag is already home or none could pack.
 *
 * Explore (flavor pass): the bag's pill names the island place this trip explores ("Off to the reeds"), read from
 * the packed trip itself (rules/tripPlaces.ts); a trip saved before places names its world as before.
 *
 * Presentation only. Reduced motion: fades only.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { motion } from 'motion/react';
import clsx from 'clsx';
import { CalendarHeart } from 'lucide-react';
import { Button, DewdropIcon, focusQuietly } from '@/design-system';
import { useShown } from '@/features/disclosure/unlocks';
import { LazyPostcardFront as PostcardFront, LazyStampArt as StampArt } from '@/design-system/stickers/lazy';
import type { StorySticker } from '@/design-system/stickers/story';
import type { LazyStoryArt } from '@/design-system/stickers/storyLazy';
import type { EXPEDITION_COPY } from '@/game/rules/expeditionStories';
import type { Postcard, PostcardStamp } from '@/game/rules/postcards';
import { tripPlaceById } from '@/game/rules/tripPlaces';
import { useExpeditions } from '@/stores/expeditionStore';
import { useSettings } from '@/stores/settingsStore';
import { TRIP_COPY as TRIP } from './lines/trips';

/**
 * What the cards borrow from Home, handed in by the caller (CelebrationLayer): the story art and the trip copy, and
 * where the bag is off to with its tint (ExpeditionCard's `placeOf`, `LOOK_BG`, `lookStyle`). Importing those modules
 * here would make the bundler split them out of the first load into extra preloaded chunks.
 */
export interface TripKit {
  StoryArt: typeof LazyStoryArt;
  copy: typeof EXPEDITION_COPY;
  place: { name: string; sticker: StorySticker; lookClass: string; look: CSSProperties };
}

/** The tinted picture at the top of the packing and ride-along cards: the bag (and the postcard), on its way. */
/** A card's Dewdrops. They appear with the wardrobe (flavor pass, calm by design); before it, an empty spacer keeps the
 * card's button where it was. */
function DewGift({ dew, className }: { dew: number; className: string }) {
  const shown = useShown('wardrobe');
  if (!shown) return <span aria-hidden />;
  return (
    <span className={className}>
      +{dew} <DewdropIcon size={18} />
      <span className="sr-only">Dewdrops</span>
    </span>
  );
}

function TripArt({ kit, postcard, envelope }: { kit: TripKit; postcard: boolean; envelope?: boolean }) {
  const { StoryArt, copy: COPY, place } = kit;
  // explore: the packed trip's island place (the kit's place is its world: kept for trips saved before places)
  const island = useExpeditions((s) => (s.current?.kind === 'trip' ? tripPlaceById(s.current.place) : undefined));
  const badge = island?.sticker ?? place.sticker;
  const where = COPY.packDestination(island ? island.to : `to the ${place.name}`);
  return (
    <div
      // (b4 r2 home: a little shorter on phones up to 900 px tall, so Mallow has room above the card)
      className={clsx('relative grid h-48 place-items-center overflow-hidden rounded-[1.05rem] [@media(max-height:700px)]:h-36 max-lg:[@media(min-height:701px)_and_(max-height:900px)]:h-40', place.lookClass)}
      style={place.look}
    >
      <StoryArt sticker="sparkles" size={30} className="absolute top-4 left-6 opacity-90" />
      <StoryArt sticker="sparkles" size={22} className="absolute right-9 bottom-12 opacity-80" />
      <span
        className="relative block drop-shadow-[0_12px_12px_rgba(0,0,0,0.18)] motion-safe:animate-[tc-float_3.2s_ease-in-out_infinite] reduced:animate-none"
        aria-hidden
      >
        <StoryArt sticker="backpack" size={116} className="block [@media(max-height:700px)]:size-[88px]" />
        {envelope && (
          <StoryArt sticker="envelope-heart" size={58} className="absolute top-7 -left-12 -rotate-12 [@media(max-height:700px)]:top-5 [@media(max-height:700px)]:-left-9 [@media(max-height:700px)]:size-[46px]" />
        )}
      </span>
      {postcard && (
        <span className="absolute top-3 right-3 rotate-6 rounded-md border-2 border-dashed border-[#d9a426] bg-white/85 px-2 py-1 text-[0.65rem] font-extrabold tracking-widest text-[#a87a0a] uppercase">
          {COPY.postcardStamp}
        </span>
      )}
      <span
        className="absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-white/90 py-1 pr-2.5 pl-1.5 text-[0.78rem] font-extrabold text-[#4d5a50] shadow-[0_2px_8px_-3px_rgba(40,50,30,0.35)] dark:bg-[#0e1913]/80 dark:text-cream hc:bg-surface hc:text-ink hc:ring-1 hc:ring-ink"
        data-testid="trip-destination"
      >
        <StoryArt sticker={badge} size={24} className="-my-1 shrink-0" />
        <span className="truncate">{where}</span>
      </span>
    </div>
  );
}

const cardMotion = (reduce: boolean) => ({
  initial: reduce ? { opacity: 0 } : { opacity: 0, rotate: -6, y: 80, scale: 0.9 },
  animate: reduce ? { opacity: 1 } : { opacity: 1, rotate: -1.5, y: 0, scale: 1 },
  exit: reduce ? { opacity: 0 } : { opacity: 0, rotate: 5, y: 40 },
  transition: reduce ? { duration: 0.18 } : { type: 'spring' as const, stiffness: 200, damping: 20 },
});

/**
 * The day's first step: the companion packs a little bag for a trip around its world, and says truthfully when it
 * will be back (`back`). When that same step filled the Sunbeam, its postcard rides in the bag (revealed by the
 * return card) and the Sunbeam's Dewdrops show. Render inside PostcardModal's dialog (it supplies `pc-title`/`pc-text`).
 */
export function PackingCard({
  kit,
  name,
  dew,
  reduce,
  postcard,
  back,
  calendar,
  onClose,
}: {
  kit: TripKit;
  name: string;
  dew: number;
  reduce: boolean;
  /** Today's Sunbeam is full and its postcard rides along. */
  postcard: boolean;
  /** When the bag is back, in words (TRIP_COPY.packReturn). */
  back: string;
  /** The first packing card ever: the calendar flow to offer a hello tomorrow (null: no offer). */
  calendar?: ReactNode;
  onClose: () => void;
}) {
  const { StoryArt, copy: COPY } = kit;
  return (
    <motion.div {...cardMotion(reduce)} data-home-card="" className="relative w-full max-w-sm rounded-[1.5rem] bg-surface p-3 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.55)] ring-1 ring-line">
      <TripArt kit={kit} postcard={postcard} />
      <div className="px-2 pt-3 pb-1">
        <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{postcard ? COPY.packKicker : TRIP.packStepKicker}</p>
        <h2 id="pc-title" className="mt-1 font-display text-2xl leading-tight font-semibold text-ink">
          {COPY.packTitle(name)}
        </h2>
        <p id="pc-text" className="mt-1 font-semibold text-ink-soft">
          {back}
        </p>
        {postcard && (
          <p className="mt-2 flex items-start gap-1.5 text-[0.92rem] font-bold text-[#5f7035] dark:text-lime">
            <StoryArt sticker="envelope-heart" size={24} className="-mt-0.5 shrink-0" />
            <span>{COPY.packPostcardHint}</span>
          </p>
        )}
        {calendar && <ReminderOffer name={name} calendar={calendar} />}
        <div className={clsx('mt-3 flex items-center gap-3', postcard ? 'justify-between' : 'justify-end')}>
          {postcard && (
            <DewGift dew={dew} className="flex items-center gap-1 font-display font-semibold text-ink" />
          )}
          <Button size="md" onClick={onClose} sfx="ui_tap_confirm" autoFocus>
            {COPY.packButton}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * A later step filled the Sunbeam while today's bag is packed or away: its postcard rides along, still a surprise
 * until the story is told. Render inside PostcardModal's dialog (it supplies `pc-title`/`pc-text`).
 */
export function RideAlongCard({
  kit,
  name,
  dew,
  reduce,
  back,
  onClose,
}: {
  kit: TripKit;
  name: string;
  dew: number;
  reduce: boolean;
  back: string;
  onClose: () => void;
}) {
  return (
    <motion.div {...cardMotion(reduce)} data-home-card="" className="relative w-full max-w-sm rounded-[1.5rem] bg-surface p-3 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.55)] ring-1 ring-line">
      <TripArt kit={kit} postcard envelope />
      <div className="px-2 pt-3 pb-1">
        <p className="text-xs font-extrabold tracking-widest text-ink-soft uppercase">{TRIP.rideKicker}</p>
        <h2 id="pc-title" className="mt-1 font-display text-2xl leading-tight font-semibold text-ink">
          {TRIP.rideTitle}
        </h2>
        <p id="pc-text" className="mt-1 font-semibold text-ink-soft">
          {TRIP.rideBody(name)}
        </p>
        <p className="mt-1.5 text-[0.92rem] font-bold text-[#5f7035] dark:text-lime">{back}</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <DewGift dew={dew} className="flex items-center gap-1 font-display font-semibold text-ink" />
          <Button size="md" onClick={onClose} sfx="ui_tap_confirm" autoFocus>
            {TRIP.rideButton}
          </Button>
        </div>
      </div>
    </motion.div>
  );
}

/**
 * The first packing card's offer: "Want a hello from Mallow tomorrow morning?" (morning when the calendar's default
 * time is before noon). "Yes, please" opens the calendar flow inline, with its own default time.
 */
function ReminderOffer({ name, calendar }: { name: string; calendar: ReactNode }) {
  const [open, setOpen] = useState(false);
  const time = useSettings((s) => s.notifications.reminderTime ?? '09:00');
  const box = useRef<HTMLDivElement>(null);
  // Taking the offer moves focus to the time picker (the button that was pressed is gone).
  useEffect(() => {
    if (open) focusQuietly(box.current?.querySelector<HTMLElement>('select'));
  }, [open]);
  return (
    <div className="mt-3 rounded-2xl bg-surface-2 p-2.5 hc:ring-1 hc:ring-ink" data-testid="trip-reminder-offer">
      <div className="flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8f3ff] text-[#3b6fb6] dark:bg-[#22324a] dark:text-[#a9c8f5]" aria-hidden>
          <CalendarHeart size={20} />
        </span>
        <p className="min-w-0 flex-1 text-sm leading-snug font-bold text-ink">{TRIP.offer(name, time < '12:00')}</p>
        {!open && (
          <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
            {TRIP.offerButton}
          </Button>
        )}
      </div>
      {open && (
        <div ref={box} className="mt-2.5 [&_#calendar-reminder]:bg-surface [&_#calendar-reminder]:p-2.5">
          {calendar}
        </div>
      )}
    </div>
  );
}

/** The classic Sunbeam postcard, shown right away (no bag could carry it, or today's is already home). */
export function PostcardCard({
  card,
  set,
  note,
  petName,
  dew,
  reduce,
  onClose,
}: {
  card: Postcard;
  /** Its set's badge ("Garden friends · 3/9"), when there is one. */
  set: { label: string; stamp: PostcardStamp; owned: number; total: number } | null;
  /** The P.S. (rules/postcards `postcardNote`). */
  note: string;
  petName: string;
  dew: number;
  reduce: boolean;
  onClose: () => void;
}) {
  return (
    <motion.div
      data-home-card=""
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
        {set && (
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[0.75rem] font-extrabold text-[#5d5040] shadow-[0_2px_8px_-3px_rgba(60,40,10,0.35)]">
            <StampArt stamp={set.stamp} size={20} className="-my-1 shrink-0" />
            <span aria-hidden>
              {set.label} · {set.owned}/{set.total}
            </span>
            <span className="sr-only">
              {set.label}: {set.owned} of {set.total} found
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
          <span className="font-extrabold">P.S.</span> {note}
        </p>
        <p className="mt-1.5 text-right font-display text-[#8a7a60]">— {petName}</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <DewGift dew={dew} className="flex items-center gap-1 font-display font-semibold" />
          <Button size="md" onClick={onClose} sfx="ui_tap_confirm" autoFocus>
            Keep it
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
