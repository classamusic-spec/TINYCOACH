/**
 * The Island journal's landing: a calm grid of pages, each with its drawn sticker, a noun title and one plain line
 * ("3 plants"). Only pages with something in them are shown: no padlocks, no greyed silhouettes, no totals. A
 * brand-new garden shows Plants (and Memories once there's a note). Light on purpose: counts come straight from the
 * saved stores; the page bodies and the art load in their own chunks.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { focusQuietly } from '@/design-system';
import { LazyJournalArt } from '@/design-system/stickers/journalLazy';
import { sound } from '@/sound/soundEngine';
import { useProfile } from '@/stores/profileStore';
import { focusLost, journalFocus } from './focus';
import { islandPath, journalMore, journalTiles, type JournalPageId } from './pages';
import { useJournalCounts } from './useJournalCounts';
// (b7 marks) "Your month on the island": past months' time-lapses and postcards
import { MonthsOnIsland } from '@/features/marks/MonthsOnIsland';
// b11 (Mallow's house): "Mallow's house", the calm way to look inside while Mallow is outside
import { HouseEntry } from '@/features/house/HouseEntry';

export function JournalLanding() {
  const tiles = journalTiles(useJournalCounts());
  const name = useProfile((s) => s.petName) || 'Mallow';
  // back from a page: the tile you came from takes focus again (only if nothing else has it)
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const from = journalFocus.lastPage;
    journalFocus.lastPage = null;
    if (!from || !focusLost()) return;
    focusQuietly(list.current?.querySelector<HTMLElement>(`a[href="${islandPath(from as JournalPageId)}"]`), { preventScroll: true });
  }, []);
  return (
    <section aria-label="Journal pages" data-testid="journal-landing">
      <HouseEntry />
      {tiles.length > 0 && (
        <ul ref={list} className="grid grid-cols-2 gap-2.5">
          {tiles.map((t) => (
            <li key={t.id} className="list-none">
              <Link
                to={islandPath(t.id)}
                onClick={() => sound.play('ui_tap_soft')}
                className="flex min-h-[8.6rem] w-full flex-col items-center justify-center gap-1 rounded-[1.4rem] bg-surface px-2 py-3 text-center shadow-[0_8px_18px_-14px_rgba(40,60,30,0.55)] ring-1 ring-line transition hover:ring-2 hover:ring-primary/50 active:scale-[0.97] reduced:active:scale-100 dark:bg-surface-2 hc:ring-2 hc:ring-ink"
              >
                <LazyJournalArt page={t.id} size={56} className="shrink-0" />
                <span className="font-display text-[1.02rem] leading-tight font-semibold text-ink">{t.title}</span>
                <span className="text-[0.78rem] leading-tight font-bold text-ink-soft hc:text-ink">{t.line}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <MonthsOnIsland />
      <p className="mt-4 px-2 text-center text-sm font-semibold text-ink-soft hc:text-ink">
        {tiles.length > 0 ? journalMore(name) : `Pages appear here as you and ${name} spend days together.`}
      </p>
    </section>
  );
}
