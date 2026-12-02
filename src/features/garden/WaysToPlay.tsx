/**
 * Island journal → Ways to play (the page body; journal/kit.tsx adds the title, sentence and back control): the ways
 * the companion reacts to touch that you have found, as cards. Tap one for its bigger drawing, what it does, how to do
 * it, the day it was found, and **Try it**, which plays the reaction on the companion: the button alternative to every
 * gesture (WCAG 2.5.1). The detail opens on the page (not over it), so you can watch the companion react.
 *
 * Ways not found yet don't appear as silhouettes. "Show a hint" gives one plain hint at a time with its own Try it,
 * which counts as finding it, so every gesture can be reached without doing it.
 */
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/design-system/Button';
import { haptic } from '@/design-system/haptics';
import { LazyTrickArt, preloadTrickStickers } from '@/design-system/stickers/tricksLazy';
import { fillPet, TRICK_IDS, TRICKS, type TrickId } from '@/game/rules/touch';
import { todayKey } from '@/game/services/progression';
import { playReaction } from '@/game/services/touchPlayer';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';
import { useProfile } from '@/stores/profileStore';
import { useTricks } from '@/stores/trickStore';
import { dayLabel, ItemGrid, PageNote } from './journal/kit';

export function WaysToPlay({ className }: { className?: string }) {
  const found = useTricks((s) => s.found);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const asleep = useCompanionAsleep();
  const [open, setOpen] = useState<TrickId | null>(null);
  const [hinting, setHinting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => preloadTrickStickers(), []);

  const foundOn = (id: TrickId) => found.find((f) => f.id === id)?.day ?? null;
  const foundIds = TRICK_IDS.filter((id) => foundOn(id));
  const nextHint = TRICK_IDS.find((id) => !foundOn(id)) ?? null;

  const tryIt = (id: TrickId) => {
    haptic('light');
    if (!playReaction(TRICKS[id].reaction, 'try')) {
      setNote(`${petName} isn’t ready yet. Try again in a moment.`);
      return;
    }
    setNote(null);
    // trying one from its hint counts as finding it (the button is the way in for anyone who can't do the gesture)
    if (!foundOn(id)) {
      useTricks.getState().discover(id, todayKey());
      setHinting(false);
      setOpen(id);
    }
  };

  const sel = open && foundOn(open) ? TRICKS[open] : null;
  const selDay = open ? foundOn(open) : null;
  const statusLines = (
    <>
      {asleep && <p className="mt-1.5 text-xs font-bold text-ink-soft hc:text-ink">{petName} is asleep, so it will only stir.</p>}
      {note && (
        <p role="status" className="mt-1.5 text-xs font-bold text-ink-soft hc:text-ink">
          {note}
        </p>
      )}
    </>
  );

  return (
    <div className={className}>
      {foundIds.length > 0 ? (
        <ItemGrid label="Ways found">
          {foundIds.map((id) => (
            <WayCard
              key={id}
              id={id}
              name={TRICKS[id].name}
              day={dayLabel(foundOn(id)!)}
              selected={open === id}
              onOpen={() => {
                haptic('light');
                setNote(null);
                setOpen(open === id ? null : id);
              }}
            />
          ))}
        </ItemGrid>
      ) : (
        <PageNote className="mt-0">Touch {petName} in different ways to find them, or ask for a hint.</PageNote>
      )}

      <div id="ways-to-play-detail" className={clsx(sel && 'mt-3')}>
        {sel && open && selDay && (
          <div className="flex gap-3 rounded-2xl bg-surface-2 p-3 ring-1 ring-line hc:ring-2 hc:ring-ink">
            <span className="grid size-24 shrink-0 place-items-center rounded-2xl bg-surface ring-1 ring-black/5 dark:ring-white/5">
              <LazyTrickArt trick={open} size={80} />
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-base leading-tight font-semibold text-ink">{sel.name}</h3>
              <p className="mt-0.5 text-sm text-ink">{sel.does}</p>
              <p className="mt-1 text-sm text-ink-soft hc:text-ink">
                <span className="font-bold">How:</span> {fillPet(sel.how, petName)}
              </p>
              <p className="mt-1 text-xs font-bold text-ink-soft hc:text-ink">Found {dayLabel(selDay)}</p>
              <Button size="sm" variant="secondary" className="mt-2" onClick={() => tryIt(open)} aria-label={`Try it: ${sel.name}`}>
                Try it
              </Button>
              {statusLines}
            </div>
          </div>
        )}
      </div>

      {nextHint && (
        <section aria-labelledby="ways-hint-title" className="mt-4 rounded-2xl bg-surface-2 p-3.5 ring-1 ring-line hc:ring-2 hc:ring-ink">
          <h3 id="ways-hint-title" className="font-display text-base leading-tight font-semibold text-ink">
            More ways to find
          </h3>
          <p className="mt-0.5 text-sm text-ink-soft hc:text-ink">{petName} reacts to more kinds of touch. A hint tells you one, and Try it plays it.</p>
          <Button
            size="sm"
            variant="ghost"
            className="mt-1 -ml-2"
            aria-expanded={hinting}
            aria-controls="ways-to-play-hint"
            onClick={() => {
              setNote(null);
              setHinting((v) => !v);
            }}
          >
            {hinting ? 'Hide the hint' : 'Show a hint'}
          </Button>
          <div id="ways-to-play-hint">
            {hinting && (
              <>
                <p className="mt-0.5 text-sm text-ink">
                  <span className="font-bold">Hint:</span> {fillPet(TRICKS[nextHint].how, petName)}
                </p>
                <Button size="sm" variant="secondary" className="mt-2" onClick={() => tryIt(nextHint)}>
                  Try it
                </Button>
                {!sel && statusLines}
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

function WayCard({ id, name, day, selected, onOpen }: { id: TrickId; name: string; day: string; selected: boolean; onOpen: () => void }) {
  return (
    <li className="list-none">
      <button
        type="button"
        aria-expanded={selected}
        aria-controls="ways-to-play-detail"
        aria-label={name}
        onClick={onOpen}
        className={clsx(
          'flex min-h-[7.2rem] w-full flex-col items-center justify-center gap-1 rounded-2xl bg-surface px-1.5 pt-2 pb-2 text-center shadow-[0_6px_14px_-10px_rgba(40,50,30,0.55)] ring-1 ring-black/5 transition active:scale-95 reduced:active:scale-100 dark:ring-white/5 hc:ring-2 hc:ring-ink',
          selected && 'ring-2 ring-primary',
        )}
      >
        <LazyTrickArt trick={id} size={48} className="shrink-0" />
        <span className="text-[0.72rem] leading-tight font-bold text-ink">{name}</span>
        <span className="text-[0.66rem] leading-tight font-bold text-ink-soft">{day}</span>
      </button>
    </li>
  );
}

export default WaysToPlay;
