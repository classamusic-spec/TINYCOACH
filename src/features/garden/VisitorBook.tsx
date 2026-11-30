/**
 * Visitor book — every little garden visitor, how to invite them (their visit condition, in plain words),
 * and the day each one first came. Each visitor is drawn art (its rule's `sticker`); visitors you haven't met yet
 * show as a silhouette. Self-contained: it reads the user's own data read-only and the first-visit store
 * (`tc.visitors.v1`); drop it in anywhere.
 */
import { useEffect, useMemo } from 'react';
import clsx from 'clsx';
import { StoryArt } from '@/design-system/stickers/story';
import { useHabits } from '@/stores/habitStore';
import { useFocus } from '@/stores/focusStore';
import { useMood } from '@/stores/moodStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import { useVisitors } from '@/stores/visitorStore';
import { MAX_VISITORS, pickVisitors, VISITORS } from '@/game/rules/visitors';
import { dateKey, type DateKey } from '@/utils/time';

/** "Nov 29" (this year) or "Nov 29, 2025". DateKeys are calendar days, so format them in UTC. */
function dayLabel(day: DateKey, today: DateKey): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(sameYear ? {} : { year: 'numeric' }) }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  } catch {
    return day;
  }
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

  const met = VISITORS.filter((v) => firstVisits[v.id]).length;
  return (
    <section aria-labelledby="visitor-book-title" className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="visitor-book-title" className="font-display text-lg font-semibold text-ink">
          Visitor book
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">
          {met} of {VISITORS.length} met
        </span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        Little friends drop by because of your own rhythm this week — up to {MAX_VISITORS} at a time. There’s always someone around.
      </p>
      <ul className="flex flex-col gap-2">
        {VISITORS.map((v) => {
          const first = firstVisits[v.id];
          const here = visiting.includes(v.id);
          return (
            <li key={v.id} className="flex list-none items-start gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
              <span className="relative grid size-12 shrink-0 place-items-center rounded-xl bg-surface-2" aria-hidden>
                <StoryArt sticker={v.sticker} size={42} className={clsx(!first && 'opacity-[0.16] brightness-0 grayscale dark:opacity-[0.2] dark:invert')} />
                {!first && <span className="absolute font-display text-lg font-semibold text-ink-faint">?</span>}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-display text-base leading-tight font-semibold text-ink">{first ? v.name : '???'}</span>
                  {here && <span className="rounded-full bg-mint px-2 py-0.5 text-[0.7rem] font-extrabold text-[#244b3a]">Visiting now</span>}
                </span>
                <span className="mt-0.5 block text-sm leading-snug text-ink-soft">{v.condition}</span>
                <span className="mt-1 block text-xs font-bold text-ink-soft">{first ? `First visit: ${dayLabel(first, today)}` : 'Not met yet'}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default VisitorBook;
