/**
 * Island journal → Keepsakes & stories (the page body; the page template in journal/kit.tsx adds the title, the
 * sentence and the back control):
 * - the keepsakes trips brought home (every third trip), only the ones you have, as cards; tap one to look closer;
 * - every told trip and dream, newest first, each with its story to read again;
 * - one plain line about a bag that's packed, a story on its way, or a story waiting on Home (never a countdown).
 * A keepsake whose story still waits in the mailbox shows once the story is told. Reads the expedition record only.
 */
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/design-system';
import { StampArt } from '@/design-system/stickers/stamps';
import { StoryArt } from '@/design-system/stickers/story';
import { LOOK_BG, lookStyle, placeOf, tripPlace } from '@/features/home/ExpeditionCard';
import { EXPEDITION_COPY as COPY, fillName, keepsakeById, KEEPSAKES, normalizeWorld, type Keepsake } from '@/game/rules/expeditionStories';
import { postcardById } from '@/game/rules/postcards';
import { phaseOf } from '@/game/services/expeditions';
import { useStory } from '@/game/services/storyText';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';
import { useExpeditions, type Expedition, type KeepsakeFind } from '@/stores/expeditionStore';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { CompleteMark } from './CompleteMark';
import { CopiesBadge, dayLabel, ItemCard, ItemGrid, ItemGroup, JournalDetail, PageNote } from './journal/kit';

/** Told stories listed before "Show all". */
const FIRST_STORIES = 8;

export function KeepsakeShelf({ className }: { className?: string }) {
  const name = useProfile((s) => s.petName) || 'Mallow';
  const finds = useExpeditions((s) => s.keepsakes);
  const waitingStories = useExpeditions((s) => s.stories);
  const history = useExpeditions((s) => s.history);
  const current = useExpeditions((s) => s.current);
  const trips = useExpeditions((s) => s.tripsTaken);
  const dreams = useExpeditions((s) => s.dreamsDreamt);
  const [viewing, setViewing] = useState<Keepsake | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [openStory, setOpenStory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const { firstFind, copies, kept } = useMemo(() => {
    // a keepsake in a story still waiting in the mailbox is the story's surprise: it shows once the story is told
    // (the same rule as the shelf's "full" moment, rules/moments.ts `revealedKeepsakes`)
    const waiting = new Set(waitingStories.map((s) => s.id));
    const first = new Map<string, KeepsakeFind>();
    const n = new Map<string, number>();
    for (const f of finds) {
      if (waiting.has(f.expeditionId)) continue;
      if (!first.has(f.id)) first.set(f.id, f);
      n.set(f.id, (n.get(f.id) ?? 0) + 1);
    }
    return { firstFind: first, copies: n, kept: KEEPSAKES.filter((k) => first.has(k.id)) };
  }, [finds, waitingStories]);
  const told = useMemo(() => [...history].reverse(), [history]);

  const listed = showAll ? told : told.slice(0, FIRST_STORIES);
  const note = (() => {
    if (current) {
      // explore (flavor pass): a trip names the island place it went to; a dream keeps the plain note
      const trip = tripPlace(current);
      if (!trip) return COPY.awayNote(name);
      return phaseOf(current) === 'packed' ? COPY.packedNoteTo(name, trip.to) : COPY.awayNoteTo(name, trip.to);
    }
    return waitingStories.length > 0 ? COPY.waitingNote(name) : null;
  })();
  const viewingFind = viewing ? firstFind.get(viewing.id) : undefined;
  const viewingCopies = viewing ? (copies.get(viewing.id) ?? 0) : 0;

  return (
    <div className={clsx('flex flex-col', className)}>
      {kept.length > 0 && (
        <ItemGroup
          id="ks-shelf-title"
          title={
            <>
              {COPY.shelfTitle} {kept.length === KEEPSAKES.length && <CompleteMark label="Full shelf" />}
            </>
          }
          aside={<span className="shrink-0 text-sm font-bold text-ink-soft tabular-nums">{kept.length === 1 ? '1 keepsake' : `${kept.length} keepsakes`}</span>}
        >
          <ItemGrid>
            {kept.map((k) => {
              const n = copies.get(k.id) ?? 0;
              return (
                <ItemCard
                  key={k.id}
                  art={<StampArt stamp={k.sticker} size={44} />}
                  name={k.name}
                  label={`${k.name}${n > 1 ? `, ${n} on the shelf` : ''}, look closer`}
                  badge={n > 1 ? <CopiesBadge>{COPY.shelfCopies(n)}</CopiesBadge> : undefined}
                  tone={LOOK_BG}
                  toneStyle={lookStyle(k.world ?? 'dream')}
                  onOpen={() => {
                    setViewing(k);
                    setDialogOpen(true);
                  }}
                />
              );
            })}
          </ItemGrid>
        </ItemGroup>
      )}

      <ItemGroup id="ks-trips-title" title={COPY.tripsTitle} aside={<span className="shrink-0 text-sm font-bold text-ink-soft tabular-nums">{COPY.tripsCount(trips, dreams)}</span>}>
        {note && (
          <p className="mb-2 flex items-start gap-2 rounded-2xl bg-surface-2 p-3 text-sm font-semibold text-ink-soft hc:text-ink" role="status">
            <StoryArt sticker={current?.kind === 'dream' ? 'moon' : 'backpack'} size={26} className="-my-1 shrink-0" />
            <span>{note}</span>
          </p>
        )}
        {told.length === 0 ? (
          <PageNote className="mt-0">{trips + dreams === 0 ? COPY.shelfEmpty(name) : COPY.tripsEmpty(name)}</PageNote>
        ) : (
          <ul className="flex flex-col gap-2">
            {listed.map((e) => (
              <StoryRow key={e.id} expedition={e} name={name} open={openStory === e.id} onToggle={() => setOpenStory(openStory === e.id ? null : e.id)} />
            ))}
          </ul>
        )}
        {told.length > FIRST_STORIES && (
          <Button variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((v) => !v)}>
            {showAll ? COPY.showFewer : COPY.showAll(told.length)}
          </Button>
        )}
      </ItemGroup>

      <JournalDetail
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={viewing?.name ?? ''}
        art={viewing && <StampArt stamp={viewing.sticker} size={96} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.15)]" />}
        tone={LOOK_BG}
        toneStyle={viewing ? lookStyle(viewing.world ?? 'dream') : undefined}
        note={viewing?.note}
        meta={
          viewing &&
          viewingFind && (
            <>
              {viewing.world
                ? COPY.shelfFoundOn(placeOf(viewingFind.world).name, dayLabel(viewingFind.dateKey))
                : COPY.shelfFoundAnywhere(dayLabel(viewingFind.dateKey))}
              {viewingCopies > 1 && ` · ${COPY.shelfCopies(viewingCopies)}`}
            </>
          )
        }
        backLabel={COPY.shelfBack}
      />
    </div>
  );
}

function StoryRow({ expedition: e, name, open, onToggle }: { expedition: Expedition; name: string; open: boolean; onToggle: () => void }) {
  const story = useStory(e); // words in their own chunk (services/storyText.ts): a brief "…" until they land
  useSeasonalPostcards(); // arc: a seasonal postcard's words load in their own chunk (services/seasonalPostcards.ts)
  // explore (flavor pass): the island place a trip went to (trips saved before places name their world); null for a dream
  const trip = tripPlace(e);
  const dream = e.kind === 'dream';
  const postcard = e.postcardId ? postcardById(e.postcardId) : undefined;
  const keepsake = e.keepsakeId ? keepsakeById(e.keepsakeId) : undefined;
  const day = dayLabel(e.dateKey);
  const panelId = `ks-story-${e.id}`;
  return (
    <li className="list-none overflow-hidden rounded-2xl bg-surface shadow-[0_6px_14px_-12px_rgba(40,50,30,0.55)] ring-1 ring-line hc:ring-2 hc:ring-ink">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => {
          sound.play('ui_tap_soft');
          onToggle();
        }}
        className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left"
      >
        <span
          className={clsx('grid size-11 shrink-0 place-items-center rounded-xl ring-1 ring-black/5 dark:ring-white/5', LOOK_BG)}
          style={lookStyle(dream ? 'dream' : normalizeWorld(e.world))}
          aria-hidden
        >
          <StoryArt sticker={trip ? trip.sticker : 'moon'} size={36} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display font-semibold text-ink">{story?.title ?? '…'}</span>
          <span className="block truncate text-xs font-bold text-ink-soft">
            {trip ? trip.label : COPY.dreamLine}
            {day && ` · ${day}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-xs font-extrabold text-primary-strong hc:text-ink">
          {open ? COPY.hideStory : COPY.readAgain}
          <ChevronDown size={16} className={clsx('transition-transform reduced:transition-none', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open && (
        <ol id={panelId} className="flex flex-col gap-1.5 px-3 pb-3">
          {story?.panels.map((p, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-xl bg-surface-2 px-3 py-2">
              <StoryArt sticker={p.sticker} size={30} className="-my-1 shrink-0" />
              <span className="text-sm font-semibold text-ink">{fillName(p.text, name)}</span>
            </li>
          ))}
          {postcard && (
            <li className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2 text-sm font-bold text-ink-soft">
              <StampArt stamp={postcard.stamp} size={26} />
              <span>
                {COPY.postcardKicker}: {postcard.title}
              </span>
            </li>
          )}
          {keepsake && (
            <li className="flex items-center gap-2.5 rounded-xl bg-surface-2 px-3 py-2 text-sm font-bold text-ink-soft">
              <StampArt stamp={keepsake.sticker} size={26} />
              <span>
                {COPY.keepsakeKicker}: {keepsake.name}
              </span>
            </li>
          )}
        </ol>
      )}
    </li>
  );
}

export default KeepsakeShelf;
