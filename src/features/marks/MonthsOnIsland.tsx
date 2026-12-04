/**
 * "Your month on the island" (batch b7, marks track), on the Island journal's landing: every past month whose tiny
 * steps left marks, newest first, each with Play (the time-lapse) and Postcard (its postcard at once). The month
 * still going is left out (it isn't over yet); nothing shows until a month with marks has passed. Counts only: no
 * totals to reach, no comparisons.
 */
import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/design-system';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { dateKey } from '@/utils/time';
import { monthLabel } from '@/features/memories/monthRecap';
import { startTimelapse } from './timelapseStore';
import { preloadTimelapse } from './TimelapseHost';

/** How many months show before "Show older months". */
const FIRST = 4;

/** Past months with at least one tiny step, newest first, with how many (pure: tests/unit/marks.test.ts). */
export function pastMonths(completions: Readonly<Record<string, { dateKey: string }>>, today: string): { month: string; steps: number }[] {
  const now = today.slice(0, 7);
  const n = new Map<string, number>();
  for (const c of Object.values(completions)) {
    const m = typeof c?.dateKey === 'string' ? c.dateKey.slice(0, 7) : '';
    if (/^\d{4}-\d{2}$/.test(m) && m < now) n.set(m, (n.get(m) ?? 0) + 1);
  }
  return [...n.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1)).map(([month, steps]) => ({ month, steps }));
}

export function MonthsOnIsland() {
  const completions = useHabits((s) => s.completions);
  const pet = useProfile((s) => s.petName);
  const tz = useSettings((s) => effectiveTimeZone(s));
  const dayStart = useSettings((s) => s.dayStartHour);
  const today = dateKey(new Date(), tz, dayStart);
  const months = useMemo(() => pastMonths(completions, today), [completions, today]);
  const [all, setAll] = useState(false);
  useEffect(() => {
    if (months.length) preloadTimelapse();
  }, [months.length]);
  if (!months.length) return null;
  const year = today.slice(0, 4);
  const label = (m: string) => (m.startsWith(year) ? monthLabel(m) : `${monthLabel(m)} ${m.slice(0, 4)}`);
  const shown = all ? months : months.slice(0, FIRST);
  return (
    <section aria-labelledby="tc-months-title" className="mt-4 rounded-[1.4rem] bg-surface px-3 py-3 shadow-[0_8px_18px_-14px_rgba(40,60,30,0.55)] ring-1 ring-line dark:bg-surface-2 hc:ring-2 hc:ring-ink" data-testid="journal-months">
      <h2 id="tc-months-title" className="px-1 font-display text-[1.02rem] leading-tight font-semibold text-ink">
        Your month on the island
      </h2>
      <p className="mt-0.5 px-1 text-[0.8rem] leading-snug font-bold text-ink-soft hc:text-ink">Watch a month’s tiny steps appear on the island, or make its postcard.</p>
      <ul className="mt-2 flex flex-col divide-y divide-line">
        {shown.map(({ month, steps }) => (
          <li key={month} className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-1 py-2">
            <p className="min-w-[7.5rem] flex-1 leading-tight">
              <span className="block font-bold text-ink">{label(month)}</span>
              <span className="text-[0.78rem] font-bold text-ink-soft hc:text-ink">{steps === 1 ? '1 tiny step' : `${steps} tiny steps`}</span>
            </p>
            <span className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => startTimelapse(month, 'journal', 'play', pet)} aria-label={`Play ${label(month)}`}>
                Play
              </Button>
              <Button size="sm" variant="soft" onClick={() => startTimelapse(month, 'journal', 'postcard', pet)} aria-label={`Make a postcard of ${label(month)}`}>
                Postcard
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {months.length > FIRST && (
        <Button size="sm" variant="ghost" className="mt-1" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? 'Show fewer months' : 'Show older months'}
        </Button>
      )}
    </section>
  );
}
