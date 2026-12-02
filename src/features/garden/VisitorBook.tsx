/**
 * Island journal → Visitors (the page body; journal/kit.tsx adds the title, sentence and back control): the little
 * visitors you have met, each drawn (its rule's `sticker`) with the day it first came and whether it's here today;
 * tap one for what brings it. Visitors not met yet don't appear (no silhouettes, no "???"): one plain line says what
 * brings the others. It also records who is visiting today (first visits are never overwritten), like the 3D world.
 */
import { useEffect, useMemo, useState } from 'react';
import { StoryArt } from '@/design-system/stickers/story';
import { useHabits } from '@/stores/habitStore';
import { useFocus } from '@/stores/focusStore';
import { useMood } from '@/stores/moodStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { pickVisitors, VISITORS, type VisitorId } from '@/game/rules/visitors';
import { dateKey } from '@/utils/time';
import { dayLabel, ItemCard, ItemGrid, JournalDetail, PageNote } from './journal/kit';

/** What brings each visitor, as a short plain phrase (for the line about the ones not met yet). */
const CUE: Record<VisitorId, string> = {
  frog: 'water',
  owl: 'focus sessions',
  hedgehog: 'a rest day',
  songbird: 'mood check-ins',
  bunny: 'moving your body',
  ladybug: 'tidying',
  snail: 'tiny versions',
};

/** "a, b or c" */
function orList(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} or ${items.at(-1)}`;
}

export function VisitorBook({ className }: { className?: string }) {
  const firstVisits = useVisitors((s) => s.firstVisits);
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const restDays = useHabits((s) => s.restDays);
  const sessions = useFocus((s) => s.sessions);
  const moods = useMood((s) => s.entries);
  const hatched = useProgress((s) => s.hatched);
  const timeZone = useSettings((s) => s.timeZone);
  const dayStartHour = useSettings((s) => s.dayStartHour);
  const today = dateKey(new Date(), timeZone, dayStartHour);
  const [open, setOpen] = useState<VisitorId | null>(null);

  const visiting = useMemo(
    () =>
      hatched
        ? pickVisitors({ today, habits, completions, restDays, focusSessions: sessions, moodDays: moods.map((e) => e.dateKey) })
        : [],
    [hatched, today, habits, completions, restDays, sessions, moods],
  );
  // Whoever is on the island today has visited (the world records this too; first visits are never overwritten).
  useEffect(() => {
    if (visiting.length) useVisitors.getState().recordVisits(visiting, today);
  }, [visiting, today]);

  const met = VISITORS.filter((v) => firstVisits[v.id]);
  const unmet = VISITORS.filter((v) => !firstVisits[v.id]);
  const sel = open ? VISITORS.find((v) => v.id === open) : undefined;
  const selFirst = sel ? firstVisits[sel.id] : undefined;
  if (met.length === 0) return null;
  return (
    <div className={className}>
      <ItemGrid label="Visitors met">
        {met.map((v) => {
          const here = visiting.includes(v.id);
          return (
            <ItemCard
              key={v.id}
              art={<StoryArt sticker={v.sticker} size={48} />}
              name={v.name}
              meta={here ? 'Here today' : `First came ${dayLabel(firstVisits[v.id]!)}`}
              label={`${v.name}, ${here ? 'here today' : `first came ${dayLabel(firstVisits[v.id]!)}`}, look closer`}
              onOpen={() => setOpen(v.id)}
            />
          );
        })}
      </ItemGrid>
      {unmet.length > 0 && <PageNote>Others come by when your week has {orList(unmet.map((v) => CUE[v.id]))}.</PageNote>}
      <JournalDetail
        open={!!sel}
        onClose={() => setOpen(null)}
        title={sel?.name ?? ''}
        art={sel && <StoryArt sticker={sel.sticker} size={96} />}
        note={sel?.condition}
        meta={sel && selFirst && `First came ${dayLabel(selFirst)}${visiting.includes(sel.id) ? ' · Here today' : ''}`}
        backLabel="Back to the visitors"
      />
    </div>
  );
}

export default VisitorBook;
