/**
 * Keepsake shelf — a self-contained section for Garden (the lead places it; it needs no props):
 * - the keepsakes trips brought home (every third trip), a "?" for the ones still out there, tap one to look;
 * - every told trip and dream, newest first, with its story to read again;
 * - one gentle line about a bag that's packed, a story brewing, or a story waiting on Home (never a countdown).
 * Reads the expedition record only. Renders nothing in Little Sprouts.
 */
import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import { Button, Dialog } from '@/design-system';
import { StampArt } from '@/design-system/stickers';
import { StoryArt } from '@/design-system/stickers/story';
import { LOOK_BG, lookStyle, placeOf } from '@/features/home/ExpeditionCard';
import { LazyCuriosityCabinet } from '@/features/home/FindMoment';
import {
  EXPEDITION_COPY as COPY,
  fillName,
  keepsakeById,
  KEEPSAKES,
  normalizeWorld,
  type Keepsake,
} from '@/game/rules/expeditionStories';
import { postcardById } from '@/game/rules/postcards';
import { phaseOf } from '@/game/services/expeditions';
import { useStory } from '@/game/services/storyText';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { useExpeditions, type Expedition, type KeepsakeFind } from '@/stores/expeditionStore';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';
import { CompleteMark } from './CompleteMark';

/** Told stories listed before "Show all". */
const FIRST_STORIES = 8;

/** "Nov 29" (with the year when it isn't this year) for a YYYY-MM-DD day key. */
function formatDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return '';
  const date = new Date(y, m - 1, d);
  if (!Number.isFinite(date.getTime())) return '';
  const sameYear = y === new Date().getFullYear();
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) }).format(date);
}

export function KeepsakeShelf({ className }: { className?: string }) {
  const name = useProfile((s) => s.petName) || 'Mallow';
  const finds = useExpeditions((s) => s.keepsakes);
  const history = useExpeditions((s) => s.history);
  const waiting = useExpeditions((s) => s.stories.length);
  const current = useExpeditions((s) => s.current);
  const trips = useExpeditions((s) => s.tripsTaken);
  const dreams = useExpeditions((s) => s.dreamsDreamt);
  const childSession = useLittleSprouts((s) => s.session.active);
  const [viewing, setViewing] = useState<Keepsake | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [openStory, setOpenStory] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  const { firstFind, copies } = useMemo(() => {
    const first = new Map<string, KeepsakeFind>();
    const n = new Map<string, number>();
    for (const f of finds) {
      if (!first.has(f.id)) first.set(f.id, f);
      n.set(f.id, (n.get(f.id) ?? 0) + 1);
    }
    return { firstFind: first, copies: n };
  }, [finds]);
  const told = useMemo(() => [...history].reverse(), [history]);

  if (childSession || (typeof window !== 'undefined' && window.location.pathname.startsWith('/little-sprouts'))) return null;

  const owned = KEEPSAKES.filter((k) => firstFind.has(k.id)).length;
  const listed = showAll ? told : told.slice(0, FIRST_STORIES);
  const note = (() => {
    if (current) {
      return phaseOf(current) === 'packed' && current.kind === 'trip'
        ? COPY.packedNote(name, placeOf(current.world).name)
        : COPY.awayNote(name);
    }
    return waiting > 0 ? COPY.waitingNote(name) : null;
  })();
  const viewingFind = viewing ? firstFind.get(viewing.id) : undefined;

  return (
    <div className={clsx('flex flex-col gap-6', className)}>
      <section aria-labelledby="ks-shelf-title">
        <div className="mb-1 flex items-baseline justify-between gap-2">
          <h2 id="ks-shelf-title" className="font-display text-lg font-semibold text-ink">
            {COPY.shelfTitle} {owned === KEEPSAKES.length && <CompleteMark label="Full shelf" />}
          </h2>
          <span className="text-sm font-bold text-ink-soft tabular-nums">
            <span aria-hidden>{COPY.shelfCount(owned, KEEPSAKES.length)}</span>
            <span className="sr-only">
              {owned} of {KEEPSAKES.length} keepsakes found
            </span>
          </span>
        </div>
        <p className="mb-3 text-sm font-semibold text-ink-soft">{COPY.shelfIntro(name)}</p>
        {note && (
          <p className="mb-3 flex items-start gap-2 rounded-2xl bg-surface-2 p-3 text-sm font-semibold text-ink-soft" role="status">
            <StoryArt sticker={current?.kind === 'dream' ? 'moon' : 'backpack'} size={26} className="-my-1 shrink-0" />
            <span>{note}</span>
          </p>
        )}
        <ul className="grid grid-cols-3 gap-2">
          {KEEPSAKES.map((k) => {
            const n = copies.get(k.id) ?? 0;
            return (
              <li key={k.id} className="list-none">
                {n > 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      sound.play('ui_tap_soft');
                      setViewing(k);
                      setDialogOpen(true);
                    }}
                    aria-label={`${k.name}${n > 1 ? `, ${n} on the shelf` : ''}, look closer`}
                    className={clsx(
                      'relative flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-2xl p-1.5 text-center shadow-[0_6px_14px_-10px_rgba(40,50,30,0.6)] ring-1 ring-black/5 transition active:scale-95 dark:ring-white/5',
                      LOOK_BG,
                    )}
                    style={lookStyle(k.world ?? 'dream')}
                  >
                    <StampArt stamp={k.sticker} size={40} />
                    <span className="line-clamp-2 text-[0.7rem] leading-tight font-bold text-ink">{k.name}</span>
                    {n > 1 && (
                      <span className="absolute top-1.5 right-1.5 rounded-full bg-white/90 px-1.5 text-[0.65rem] font-extrabold text-[#5d5040] dark:bg-[#0e1913]/80 dark:text-cream" aria-hidden>
                        {COPY.shelfCopies(n)}
                      </span>
                    )}
                  </button>
                ) : (
                  <div className="relative grid aspect-square place-items-center rounded-2xl border-2 border-dashed border-line bg-surface-2/70" title={COPY.shelfUnfoundHint}>
                    <StampArt stamp={k.sticker} size={40} className="opacity-[0.13] brightness-0 grayscale dark:opacity-[0.16] dark:invert" />
                    <span className="absolute font-display text-xl font-semibold text-ink-faint" aria-hidden>
                      ?
                    </span>
                    <span className="sr-only">{COPY.shelfUnfound}</span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <LazyCuriosityCabinet />

      <section aria-labelledby="ks-trips-title">
        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h2 id="ks-trips-title" className="font-display text-lg font-semibold text-ink">
            {COPY.tripsTitle}
          </h2>
          <span className="text-sm font-bold text-ink-soft tabular-nums">{COPY.tripsCount(trips, dreams)}</span>
        </div>
        {told.length === 0 ? (
          <p className="rounded-2xl bg-surface-2 p-4 text-sm text-ink-soft">{trips + dreams === 0 ? COPY.shelfEmpty(name) : COPY.tripsEmpty(name)}</p>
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
      </section>

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={viewing?.name ?? ''}
        actions={
          <Button block variant="secondary" onClick={() => setDialogOpen(false)}>
            {COPY.shelfBack}
          </Button>
        }
      >
        {viewing && (
          <>
            <div
              className={clsx('mt-1 grid h-36 place-items-center rounded-2xl ring-1 ring-black/5 dark:ring-white/5', LOOK_BG)}
              style={lookStyle(viewing.world ?? 'dream')}
            >
              <StampArt stamp={viewing.sticker} size={96} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.15)]" />
            </div>
            <p className="mt-3 font-semibold text-ink">{viewing.note}</p>
            {viewingFind && (
              <p className="mt-2 text-sm font-bold text-ink-soft">
                {viewing.world
                  ? COPY.shelfFoundOn(placeOf(viewingFind.world).name, formatDay(viewingFind.dateKey))
                  : COPY.shelfFoundAnywhere(formatDay(viewingFind.dateKey))}
                {(copies.get(viewing.id) ?? 0) > 1 && ` · ${COPY.shelfCopies(copies.get(viewing.id) ?? 0)}`}
              </p>
            )}
          </>
        )}
      </Dialog>
    </div>
  );
}

function StoryRow({ expedition: e, name, open, onToggle }: { expedition: Expedition; name: string; open: boolean; onToggle: () => void }) {
  const story = useStory(e); // words in their own chunk (services/storyText.ts): a brief "…" until they land
  const place = placeOf(e.world);
  const dream = e.kind === 'dream';
  const postcard = e.postcardId ? postcardById(e.postcardId) : undefined;
  const keepsake = e.keepsakeId ? keepsakeById(e.keepsakeId) : undefined;
  const day = formatDay(e.dateKey);
  const panelId = `ks-story-${e.id}`;
  return (
    <li className="list-none overflow-hidden rounded-2xl bg-surface-2">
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
          <StoryArt sticker={dream ? 'moon' : place.sticker} size={36} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display font-semibold text-ink">{story?.title ?? '…'}</span>
          <span className="block truncate text-xs font-bold text-ink-soft">
            {dream ? COPY.dreamLine : place.name}
            {day && ` · ${day}`}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-xs font-extrabold text-primary-strong">
          {open ? COPY.hideStory : COPY.readAgain}
          <ChevronDown size={16} className={clsx('transition-transform', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open && (
        <ol id={panelId} className="flex flex-col gap-1.5 px-3 pb-3">
          {story?.panels.map((p, i) => (
            <li key={i} className="flex items-start gap-2.5 rounded-xl bg-surface px-3 py-2">
              <StoryArt sticker={p.sticker} size={30} className="-my-1 shrink-0" />
              <span className="text-sm font-semibold text-ink">{fillName(p.text, name)}</span>
            </li>
          ))}
          {postcard && (
            <li className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2 text-sm font-bold text-ink-soft">
              <StampArt stamp={postcard.stamp} size={26} />
              <span>
                {COPY.postcardKicker}: {postcard.title}
              </span>
            </li>
          )}
          {keepsake && (
            <li className="flex items-center gap-2.5 rounded-xl bg-surface px-3 py-2 text-sm font-bold text-ink-soft">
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
