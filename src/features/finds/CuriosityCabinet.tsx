/**
 * The journal's Finds page (explore, flavor pass; the journal mounts it — keep this module's exports). Every find
 * trips have brought home stands at its own spot on the island (rules/finds.ts `FIND_AREA`); this page lists the
 * finds you have — only those, no empty outlines and no "???" — grouped by where they sit, each with **Show me
 * where** (the island camera frames its spot: features/finds/showMe.ts). A tap on a find shows its note, the trip it
 * came from and, for a seed, what it grew into. When all of them are here the quiet "complete" line stays.
 *
 * Self-contained: it reads the finds and the expedition record, and installs the award listener so a trip told in an
 * earlier session is caught up. `heading={false}` leaves the title to the page around it.
 */
import { useEffect, useMemo, useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog } from '@/design-system';
import { FindArt } from '@/design-system/stickers/finds';
import { tripPlace } from '@/features/home/ExpeditionCard';
import {
  everyFindHere,
  FIND_AREA,
  FIND_AREAS,
  FIND_COPY as COPY,
  FIND_IDS,
  findById,
  findWhere,
  isSeedFind,
  SEED_GROWN,
  sproutStage,
  SPROUT_STAGES,
  type FindArea,
  type FoundItem,
} from '@/game/rules/finds';
import { placeWorld } from '@/game/rules/tripPlaces';
import { installFinds } from '@/game/services/finds';
import { todayKey } from '@/game/services/progression';
import { useExpeditions } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { usePet } from '@/stores/petStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { sound } from '@/sound/soundEngine';
import { releaseFindFocus, showFindOnIsland } from './showMe';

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

/** The areas in the page's order: the ones near the companion first, then round the island. */
const AREA_ORDER: readonly FindArea[] = ['toadstools', 'pond', 'pond-water', 'bench', 'mailbox', 'lantern', 'stones', 'reeds', 'big-tree', 'blossom-tree', 'fence', 'far-side'];

export function CuriosityCabinet({ className, heading = true }: { className?: string; heading?: boolean }) {
  useEffect(() => {
    installFinds();
    // leaving the page ends its "Show me where"
    return () => releaseFindFocus();
  }, []);
  const name = useProfile((s) => s.petName) || 'Mallow';
  const found = useFinds((s) => s.found);
  const unseen = useFinds((s) => s.unseen);
  const trees = usePet((s) => placeWorld(s.environment).trees);
  const [viewing, setViewing] = useState<FoundItem | null>(null);
  const [open, setOpen] = useState(false);

  const total = FIND_IDS.length;
  // arc: "Complete" only once every find is here, the seasons' included (the first 36 bring their own moment)
  const complete = everyFindHere({ found });
  // (a find whose card hasn't been shown yet is still on its way to its spot: it joins the page with the card)
  const shown = useMemo(() => found.filter((f) => !unseen.includes(f.id)), [found, unseen]);
  const groups = useMemo(() => {
    const by = new Map<FindArea, FoundItem[]>();
    for (const f of shown) {
      const a = FIND_AREA[f.id];
      by.set(a, [...(by.get(a) ?? []), f]);
    }
    return AREA_ORDER.filter((a) => by.has(a)).map((a) => ({ area: a, items: by.get(a)! }));
  }, [shown]);
  const lastDay = complete ? (found.at(-1)?.dateKey ?? '') : '';

  return (
    <section aria-labelledby={heading ? 'finds-title' : undefined} className={className} data-testid="finds-page">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        {heading && (
          <h2 id="finds-title" className="font-display text-lg font-semibold text-ink">
            {COPY.cabinetTitle}
          </h2>
        )}
        <span className="ml-auto flex items-center gap-1.5 text-sm font-bold text-ink-soft tabular-nums">
          {complete && (
            <span className="rounded-full bg-[#fff3cf] px-2 py-0.5 text-[0.7rem] font-extrabold text-[#6b4f00] ring-1 ring-[#f1d27a] dark:bg-[#3e3420] dark:text-[#ffe7a6] dark:ring-[#6b5a2c] hc:bg-surface hc:text-ink hc:ring-ink">
              {COPY.cabinetComplete}
            </span>
          )}
          {shown.length > 0 && (
            <>
              <span aria-hidden>{COPY.cabinetCount(shown.length)}</span>
              <span className="sr-only">{COPY.cabinetCountLabel(shown.length)}</span>
            </>
          )}
        </span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        {shown.length === 0 ? COPY.cabinetEmpty(name) : complete ? COPY.cabinetCompleteNote(total, dayLabel(lastDay)) : COPY.cabinetIntro(name)}
      </p>

      <div className="flex flex-col gap-3">
        {groups.map(({ area, items }) => (
          <section key={area} aria-label={findWhere(items[0]!.id, trees).label} className="rounded-[1.2rem] bg-surface-2 p-2 ring-1 ring-line hc:ring-2 hc:ring-ink">
            <h3 className="px-1.5 pt-0.5 pb-1.5 text-[0.72rem] font-extrabold tracking-wider text-ink-soft uppercase">
              {area === 'big-tree' || area === 'blossom-tree' ? findWhere(items[0]!.id, trees).label : FIND_AREAS[area].label}
            </h3>
            <ul className="flex flex-col gap-1.5">
              {items.map((item) => (
                <FindRow
                  key={item.expeditionId}
                  item={item}
                  onOpen={() => {
                    sound.play('ui_tap_soft');
                    setViewing(item);
                    setOpen(true);
                  }}
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <FindDetail item={viewing} open={open} trees={trees} onClose={() => setOpen(false)} />
    </section>
  );
}

function FindRow({ item, onOpen }: { item: FoundItem; onOpen: () => void }) {
  const find = findById(item.id);
  if (!find) return null;
  return (
    <li className="flex list-none items-center gap-1.5 rounded-2xl bg-surface pr-1.5 shadow-[0_4px_10px_-9px_rgba(40,50,30,0.6)] hc:ring-1 hc:ring-ink">
      <button
        type="button"
        onClick={onOpen}
        aria-label={COPY.look(find.name)}
        className={clsx('flex min-h-14 min-w-0 flex-1 items-center gap-2.5 rounded-2xl py-1.5 pl-2 text-left transition active:scale-[0.98]')}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#fff6e4] ring-1 ring-[#efdcb6] dark:bg-[#3a3122] dark:ring-[#5a4a30]" aria-hidden>
          <FindArt find={item.id} size={36} />
        </span>
        <span className="min-w-0">
          <span className="line-clamp-2 font-display leading-tight font-semibold text-ink">{find.name}</span>
          <span className="line-clamp-2 text-xs leading-snug font-bold text-ink-soft">{find.note}</span>
        </span>
      </button>
      <Button
        size="sm"
        variant="secondary"
        className="shrink-0"
        aria-label={COPY.showMeLabel(find.name)}
        onClick={() => {
          sound.play('ui_tap_soft');
          showFindOnIsland(item.id);
        }}
      >
        {COPY.showMe}
      </Button>
    </li>
  );
}

function FindDetail({ item, open, trees, onClose }: { item: FoundItem | null; open: boolean; trees: boolean; onClose: () => void }) {
  const find = item ? findById(item.id) : undefined;
  const trip = useExpeditions((s) => (item ? [...s.history, ...s.stories].find((e) => e.id === item.expeditionId) : undefined));
  const showedUpDays = useProgress((s) => s.showedUpDays);
  const to = trip ? tripPlace(trip)?.to : undefined;
  const stage = item && isSeedFind(item.id) ? sproutStage(item.dateKey, showedUpDays, todayKey()) : 0;
  const grew = item && stage >= SPROUT_STAGES ? SEED_GROWN[item.id] : stage > 0 ? COPY.sprouted : undefined;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={find?.name ?? ''}
      actions={
        <div className="flex w-full items-center gap-2">
          <Button variant="secondary" onClick={onClose}>
            {COPY.back}
          </Button>
          {item && (
            <Button
              className="min-w-0 flex-1"
              onClick={() => {
                onClose();
                showFindOnIsland(item.id);
              }}
            >
              {COPY.showMe}
            </Button>
          )}
        </div>
      }
    >
      {item && find && (
        <>
          <div className="mt-1 grid h-32 place-items-center rounded-2xl bg-[linear-gradient(160deg,#fff0cf,var(--tc-surface))] ring-1 ring-black/5 dark:bg-[linear-gradient(160deg,#3e3420,var(--tc-surface))] dark:ring-white/5">
            <FindArt find={item.id} size={88} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.15)]" />
          </div>
          <p className="mt-3 font-semibold text-ink">{find.note}</p>
          <p className="mt-2 font-bold text-ink">
            {COPY.sits(findWhere(item.id, trees).where)}
            {grew ? ` ${grew}` : ''}
          </p>
          <p className="mt-1 text-sm font-bold text-ink-soft">{to ? COPY.foundOnTrip(to, dayLabel(item.dateKey)) : COPY.foundOn(dayLabel(item.dateKey))}</p>
        </>
      )}
    </Dialog>
  );
}

export default CuriosityCabinet;
