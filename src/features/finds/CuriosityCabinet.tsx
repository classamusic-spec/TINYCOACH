/**
 * Curiosity cabinet (Garden → Keepsakes): the small things trips bring home, one per trip (rules/finds.ts).
 * Wooden shelves fill in the order the finds arrived; each find shows its drawn art and name, and a tap shows its
 * note and the day it was found. Spots still to fill are soft outlines with no labels and no "???". When every shelf
 * is full the cabinet says so quietly (the find card carried the moment itself).
 *
 * Self-contained (mounted with one line in KeepsakeShelf.tsx, which renders nothing in Little Sprouts): it reads the
 * finds and the expedition record, and installs the award listener so a trip told in an earlier session is caught up.
 */
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Button, Dialog } from '@/design-system';
import { FindArt } from '@/design-system/stickers/finds';
import { placeOf } from '@/features/home/ExpeditionCard';
import { cabinetComplete, FIND_COPY as COPY, FIND_IDS, findById, type FoundItem } from '@/game/rules/finds';
import { installFinds } from '@/game/services/finds';
import { useExpeditions } from '@/stores/expeditionStore';
import { useFinds } from '@/stores/findsStore';
import { useProfile } from '@/stores/profileStore';
import { sound } from '@/sound/soundEngine';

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

/** Finds per shelf (the grid's four columns): nine shelves hold all 36. */
const PER_SHELF = 4;

export function CuriosityCabinet({ className }: { className?: string }) {
  useEffect(() => {
    installFinds();
  }, []);
  const name = useProfile((s) => s.petName) || 'Mallow';
  const found = useFinds((s) => s.found);
  const history = useExpeditions((s) => s.history);
  const [viewing, setViewing] = useState<FoundItem | null>(null);
  const [open, setOpen] = useState(false);

  const total = FIND_IDS.length;
  const complete = cabinetComplete({ found });
  const slots: (FoundItem | null)[] = [...found.slice(0, total), ...Array.from({ length: Math.max(0, total - found.length) }, () => null)];
  const shelves: (FoundItem | null)[][] = [];
  for (let i = 0; i < slots.length; i += PER_SHELF) shelves.push(slots.slice(i, i + PER_SHELF));
  const lastDay = complete ? (found.at(-1)?.dateKey ?? '') : '';
  const viewingFind = viewing ? findById(viewing.id) : undefined;
  const viewingTrip = viewing ? history.find((e) => e.id === viewing.expeditionId) : undefined;

  return (
    <section aria-labelledby="cabinet-title" className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="cabinet-title" className="font-display text-lg font-semibold text-ink">
          {COPY.cabinetTitle}
        </h2>
        <span className="flex items-center gap-1.5 text-sm font-bold text-ink-soft tabular-nums">
          {complete && (
            <span className="rounded-full bg-[#fff3cf] px-2 py-0.5 text-[0.7rem] font-extrabold text-[#6b4f00] ring-1 ring-[#f1d27a] dark:bg-[#3e3420] dark:text-[#ffe7a6] dark:ring-[#6b5a2c] hc:bg-surface hc:text-ink hc:ring-ink">
              {COPY.cabinetComplete}
            </span>
          )}
          <span aria-hidden>{COPY.cabinetCount(found.length, total)}</span>
          <span className="sr-only">{COPY.cabinetCountLabel(found.length, total)}</span>
        </span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        {found.length === 0 ? COPY.cabinetEmpty(name) : complete ? COPY.cabinetCompleteNote(dayLabel(lastDay)) : COPY.cabinetIntro(name)}
      </p>

      <div className="rounded-[1.4rem] bg-[#f4e4c6] p-2 shadow-[inset_0_2px_8px_rgba(110,70,20,0.18)] ring-1 ring-[#dcbc8c] dark:bg-[#2b2418] dark:ring-[#5a4a30] hc:bg-surface hc:ring-2 hc:ring-ink">
        {shelves.map((shelf, i) => (
          <ul
            key={i}
            className="grid grid-cols-4 gap-1.5 border-b-[5px] border-[#c48e57] px-1 pt-2 pb-1.5 shadow-[0_3px_0_-1px_rgba(90,55,20,0.18)] last:mb-0 dark:border-[#7a5a35] hc:border-ink"
          >
            {shelf.map((slot, j) =>
              slot ? (
                <li key={slot.expeditionId} className="list-none">
                  <FindTile
                    item={slot}
                    onOpen={() => {
                      sound.play('ui_tap_soft');
                      setViewing(slot);
                      setOpen(true);
                    }}
                  />
                </li>
              ) : (
                <li key={`open-${i}-${j}`} className="list-none" aria-hidden>
                  <span className="block aspect-[4/5] w-full rounded-xl border-2 border-dashed border-[#d6b88e] dark:border-[#5c4b31] hc:border-ink-soft" />
                </li>
              ),
            )}
          </ul>
        ))}
      </div>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={viewingFind?.name ?? ''}
        actions={
          <Button block variant="secondary" onClick={() => setOpen(false)}>
            {COPY.back}
          </Button>
        }
      >
        {viewing && viewingFind && (
          <>
            <div className="mt-1 grid h-36 place-items-center rounded-2xl bg-[linear-gradient(160deg,#fff0cf,var(--tc-surface))] ring-1 ring-black/5 dark:bg-[linear-gradient(160deg,#3e3420,var(--tc-surface))] dark:ring-white/5">
              <FindArt find={viewing.id} size={96} className="drop-shadow-[0_8px_8px_rgba(0,0,0,0.15)]" />
            </div>
            <p className="mt-3 font-semibold text-ink">{viewingFind.note}</p>
            <p className="mt-2 text-sm font-bold text-ink-soft">
              {viewingTrip
                ? COPY.foundOnTrip(placeOf(viewingTrip.world).name, dayLabel(viewing.dateKey))
                : COPY.foundOn(dayLabel(viewing.dateKey))}
            </p>
          </>
        )}
      </Dialog>
    </section>
  );
}

function FindTile({ item, onOpen }: { item: FoundItem; onOpen: () => void }) {
  const find = findById(item.id);
  if (!find) return null;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={COPY.look(find.name)}
      className={clsx(
        'flex aspect-[4/5] w-full flex-col items-center justify-center gap-1 rounded-xl bg-[#fffaf0] px-1 pt-1.5 pb-1 text-center shadow-[0_4px_10px_-8px_rgba(60,40,10,0.7)] ring-1 ring-[#e7cfa6] transition active:scale-95',
        'dark:bg-[#3a3122] dark:ring-[#5a4a30] hc:bg-surface hc:ring-2 hc:ring-ink',
      )}
    >
      <FindArt find={item.id} size={40} className="shrink-0" />
      <span className="line-clamp-2 text-[0.68rem] leading-tight font-bold text-[#4d3b24] dark:text-[#f3e4c8] hc:text-ink">{find.name}</span>
    </button>
  );
}

export default CuriosityCabinet;
