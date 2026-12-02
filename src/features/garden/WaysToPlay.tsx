/**
 * Ways to play (touch scope) — Garden → Keepsakes' trick book: the nine ways the companion reacts to touch, "6 of 9
 * found". A found way shows its drawing; tap it for a bigger drawing, what it does, how to do it, the day it was
 * found, and **Try it**, which plays the reaction on the companion: the button alternative to every gesture
 * (WCAG 2.5.1). A way not found yet is a soft outline; its hint is there only if asked for ("Show a hint"), with its
 * own Try it (that counts as finding it). Self-contained: one mount line in GardenScreen.
 */
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/design-system/Button';
import { haptic } from '@/design-system/haptics';
import { LazyTrickArt, preloadTrickStickers } from '@/design-system/stickers/tricksLazy';
import { fillPet, TRICK_IDS, TRICKS, trickCount, type TrickId } from '@/game/rules/touch';
import { todayKey } from '@/game/services/progression';
import { playReaction } from '@/game/services/touchPlayer';
import { useCompanionAsleep } from '@/features/home/useCompanionAsleep';
import { useProfile } from '@/stores/profileStore';
import { useTricks } from '@/stores/trickStore';

/** "Dec 3" (this year) or "Dec 3, 2025". Day keys are calendar days, so they are formatted in UTC. */
function dayLabel(day: string, today: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  } catch {
    return day;
  }
}

export function WaysToPlay({ className }: { className?: string }) {
  const found = useTricks((s) => s.found);
  const petName = useProfile((s) => s.petName).trim() || 'Mallow';
  const asleep = useCompanionAsleep();
  const [open, setOpen] = useState<TrickId | null>(null);
  const [hint, setHint] = useState<TrickId | null>(null);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => preloadTrickStickers(), []);

  const { found: n, total } = trickCount({ found });
  const foundOn = (id: TrickId) => found.find((f) => f.id === id)?.day ?? null;
  const today = todayKey();

  const tryIt = (id: TrickId) => {
    haptic('light');
    if (!playReaction(TRICKS[id].reaction, 'try')) {
      setNote(`${petName} isn’t ready yet. Try again in a moment.`);
      return;
    }
    setNote(null);
    // trying one from its hint counts as finding it (the button is the way in for anyone who can't do the gesture)
    if (!foundOn(id)) useTricks.getState().discover(id, today);
  };

  const sel = open ? TRICKS[open] : null;
  const selDay = open ? foundOn(open) : null;
  return (
    <section aria-labelledby="ways-to-play-title" className={clsx('rounded-[1.4rem] bg-surface p-4 ring-1 ring-line hc:ring-2 hc:ring-ink', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="ways-to-play-title" className="font-display text-lg leading-tight font-semibold text-ink">
          Ways to play
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">
          {n} of {total} found
        </span>
      </div>
      <p className="mt-1 mb-3 text-sm font-semibold text-ink-soft">
        {petName} reacts to swipes, circles, a hold and more, not just taps. Each way you find is kept here.
      </p>
      <ul className="grid grid-cols-3 gap-2">
        {TRICK_IDS.map((id, i) => {
          const day = foundOn(id);
          const t = TRICKS[id];
          const selected = open === id;
          return (
            <li key={id} className="list-none">
              <button
                type="button"
                aria-expanded={selected}
                aria-controls="ways-to-play-detail"
                aria-label={day ? t.name : `Way ${i + 1} of ${total}: not found yet`}
                onClick={() => {
                  haptic('light');
                  setNote(null);
                  setHint(null);
                  setOpen(selected ? null : id);
                }}
                className={clsx(
                  'flex min-h-[5.6rem] w-full flex-col items-center justify-center gap-1 rounded-2xl p-2 text-center ring-1 transition active:scale-[0.97] hc:ring-2',
                  day ? 'bg-surface ring-line hc:ring-ink' : 'bg-surface-2 ring-line hc:ring-ink-soft',
                  selected && 'ring-2 ring-primary hc:ring-ink',
                )}
              >
                <LazyTrickArt trick={id} size={46} className={clsx('shrink-0', !day && 'opacity-[0.18] brightness-0 grayscale dark:opacity-[0.25] dark:invert')} />
                <span className={clsx('text-xs leading-tight font-extrabold', day ? 'text-ink' : 'text-ink-soft')}>{day ? t.name : 'Not found yet'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      <div id="ways-to-play-detail" className={clsx(sel && 'mt-3')}>
        {sel && open && (
          <div className="flex gap-3 rounded-2xl bg-surface-2 p-3 ring-1 ring-line hc:ring-2 hc:ring-ink">
            <LazyTrickArt trick={open} size={88} className={clsx('shrink-0', !selDay && 'opacity-[0.18] brightness-0 grayscale dark:opacity-[0.25] dark:invert')} />
            <div className="min-w-0 flex-1">
              {selDay ? (
                <>
                  <h3 className="font-display text-base leading-tight font-semibold text-ink">{sel.name}</h3>
                  <p className="mt-0.5 text-sm text-ink">{sel.does}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    <span className="font-bold">How:</span> {fillPet(sel.how, petName)}
                  </p>
                  <p className="mt-1 text-xs font-bold text-ink-soft">Found {dayLabel(selDay, today)}</p>
                  <Button size="sm" variant="secondary" className="mt-2" onClick={() => tryIt(open)} aria-label={`Try it: ${sel.name}`}>
                    Try it
                  </Button>
                </>
              ) : (
                <>
                  <h3 className="font-display text-base leading-tight font-semibold text-ink">Not found yet</h3>
                  <p className="mt-0.5 text-sm text-ink-soft">You can find this one by playing with {petName}.</p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-1 -ml-2"
                    aria-expanded={hint === open}
                    aria-controls="ways-to-play-hint"
                    onClick={() => setHint(hint === open ? null : open)}
                  >
                    {hint === open ? 'Hide the hint' : 'Show a hint'}
                  </Button>
                  <div id="ways-to-play-hint">
                    {hint === open && (
                      <>
                        <p className="mt-0.5 text-sm text-ink">
                          <span className="font-bold">Hint:</span> {fillPet(sel.how, petName)}
                        </p>
                        <Button size="sm" variant="secondary" className="mt-2" onClick={() => tryIt(open)} aria-label={`Try it: ${sel.name}`}>
                          Try it
                        </Button>
                      </>
                    )}
                  </div>
                </>
              )}
              {asleep && <p className="mt-1.5 text-xs font-bold text-ink-soft">{petName} is asleep, so it will only stir.</p>}
              {note && (
                <p role="status" className="mt-1.5 text-xs font-bold text-ink-soft">
                  {note}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default WaysToPlay;
