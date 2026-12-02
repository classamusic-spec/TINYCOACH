/**
 * The Snack book (the Island journal's Snacks page; care batch): every snack the companion has tried, with the day it
 * was first tried, in that order; a favorite found wears a heart. Only what was tried shows: no outlines for the rest
 * (flavor pass: the journal shows what you have, never empty slots). `heading={false}` in the journal, whose page
 * template is the region and carries the title (and no "x of 24": the journal shows no totals).
 * Calm, literal copy with no pressure: no "collect them all", no countdown, nothing missed. Seasonal specials show up
 * in their own season, and the book says so plainly.
 *
 * Self-contained (one mount line in GardenScreen, through `LazySnackBook` in ./lazy.tsx): it reads the Snack book
 * (`tc.snacks.v1`) and the companion's name. Never in Little Sprouts.
 */
import clsx from 'clsx';
import { Heart } from 'lucide-react';
import { SnackArt } from '@/design-system/stickers/snacks';
import { SNACK_IDS, snackById } from '@/game/rules/snacks';
import { FEED_COPY as COPY } from '@/features/home/lines/care';
import { useProfile } from '@/stores/profileStore';
import { useSnackBook } from '@/stores/snackStore';

/** "Dec 1" this year, "Dec 1, 2025" otherwise. Day keys are calendar days, so format them in UTC. */
function dayLabel(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return '';
  try {
    const sameYear = y === new Date().getFullYear();
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(sameYear ? {} : { year: 'numeric' }) }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  } catch {
    return day;
  }
}

export function SnackBook({ className, heading = true }: { className?: string; heading?: boolean }) {
  const name = useProfile((s) => s.petName) || 'Mallow';
  const tried = useSnackBook((s) => s.tried);
  const favorites = useSnackBook((s) => s.favorites);
  const total = SNACK_IDS.length;
  const Wrap = heading ? 'section' : 'div';

  return (
    <Wrap aria-labelledby={heading ? 'snack-book-title' : undefined} className={className} data-testid="snack-book">
      {heading && (
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h2 id="snack-book-title" className="font-display text-lg font-semibold text-ink">
            {COPY.bookTitle}
          </h2>
          <span className="text-sm font-bold text-ink-soft tabular-nums">
            <span aria-hidden>{COPY.bookCount(tried.length, total)}</span>
            <span className="sr-only">{COPY.bookCountLabel(tried.length, total)}</span>
          </span>
        </div>
      )}
      <p className="mb-1 text-sm font-semibold text-ink-soft">{tried.length === 0 ? COPY.bookEmpty(name) : COPY.bookIntro(name)}</p>
      {favorites.length > 0 && (
        <p className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[#a8325a] dark:text-[#ffb3c7] hc:text-ink">
          <span className="flex" aria-hidden>
            {favorites.map((f) => (
              <Heart key={f.id} size={14} fill="currentColor" strokeWidth={0} />
            ))}
          </span>
          {COPY.bookFavorites(favorites.length)}
        </p>
      )}
      {tried.length > 0 && (
        <ul className="mt-2 grid grid-cols-4 gap-1.5 rounded-[1.4rem] bg-[#eef7e6] p-2 ring-1 ring-[#cfe6bd] dark:bg-[#1f2b1c] dark:ring-[#3a5233] hc:bg-surface hc:ring-2 hc:ring-ink">
          {tried.map((e) => {
            const snack = snackById(e.id);
            if (!snack) return null;
            const loved = favorites.some((f) => f.id === e.id);
            return (
              <li
                key={e.id}
                className={clsx(
                  'relative flex aspect-[4/5] list-none flex-col items-center justify-center gap-0.5 rounded-xl bg-[#fffdf6] px-1 py-1 text-center shadow-[0_4px_10px_-8px_rgba(40,60,20,0.7)] ring-1 ring-[#dcebcf]',
                  'dark:bg-[#2b3a27] dark:ring-[#41593a] hc:bg-surface hc:ring-2 hc:ring-ink',
                )}
              >
                <SnackArt snack={e.id} size={40} className="shrink-0" />
                <span className="line-clamp-2 text-[0.68rem] leading-tight font-bold text-[#2f4a2b] dark:text-[#e3f2d8] hc:text-ink" aria-hidden>
                  {snack.name}
                </span>
                <span className="text-[0.62rem] leading-tight font-bold text-[#56704f] dark:text-[#b9d3ae] hc:text-ink" aria-hidden>
                  {dayLabel(e.day)}
                </span>
                {loved && (
                  <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-[#ff8fb0] text-white ring-2 ring-[#fffdf6] dark:ring-[#2b3a27]" aria-hidden>
                    <Heart size={10} fill="currentColor" strokeWidth={0} />
                  </span>
                )}
                <span className="sr-only">
                  {snack.name}, {COPY.tried(dayLabel(e.day))}
                  {loved ? `, ${COPY.favoriteLabel.toLowerCase()}` : ''}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-xs font-semibold text-ink-soft">{COPY.bookSeasonal}</p>
    </Wrap>
  );
}

export default SnackBook;
