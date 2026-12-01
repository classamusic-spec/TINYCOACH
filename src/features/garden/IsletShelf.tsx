/**
 * Garden → Forms → Islets: after Prism Guardian, the islets that drifted close (drawn art, name, the day each arrived)
 * and the next one as a soft silhouette with how many days you show up until it comes — never days missed, never a
 * countdown. Before Prism it isn't shown (the forms list is the goal). Self-contained: reads progress and the islands
 * store (`tc.islands.v1`); drop it in anywhere.
 */
import clsx from 'clsx';
import { IsletArt } from '@/design-system/stickers/islands';
import { ISLET_DAYS, ISLET_STAGE, isletDef, isletGoal, isletOrder } from '@/game/rules/islets';
import { todayKey } from '@/game/services/progression';
import { useIslands } from '@/stores/islandStore';
import { useProgress } from '@/stores/progressStore';
import type { DateKey } from '@/utils/time';

/** "Dec 3" (this year) or "Dec 3, 2026" — day keys are calendar days, so format them in UTC. */
function dayLabel(day: DateKey, today: DateKey): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }).format(
      new Date(Date.UTC(y, m - 1, d)),
    );
  } catch {
    return day;
  }
}

export function IsletShelf({ className }: { className?: string }) {
  const stage = useProgress((s) => s.stage);
  const showedUp = useProgress((s) => s.showedUpDays);
  const seed = useProgress((s) => s.deckSeed);
  const found = useIslands((s) => s.islets);
  if (stage < ISLET_STAGE) return null;
  const today = todayKey();
  const goal = isletGoal(stage, showedUp, today, found.length);
  const have = new Set(found.map((f) => f.id));
  const next = goal && goal.kind !== 'all' ? isletOrder(seed).find((id) => !have.has(id)) : undefined;
  const nextText = goal?.kind === 'next' ? `In ${goal.left} ${goal.left === 1 ? 'day' : 'days'} you show up` : goal?.kind === 'tonight' ? 'Drifts close tonight' : '';
  return (
    <section aria-labelledby="islets-title" className={clsx('mt-5', className)}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="islets-title" className="font-display text-lg font-semibold text-ink">
          Islets
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">
          {found.length} of {ISLET_DAYS.length} found
        </span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        {goal?.kind === 'all'
          ? 'Every islet found. They float by your island for good.'
          : 'After Prism Guardian, a little islet drifts close every 15 days you show up, and someone builds it a bridge.'}
      </p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {found.map((f) => {
          const def = isletDef(f.id);
          return (
            <li key={f.id} className="flex list-none flex-col items-center rounded-2xl bg-surface p-3 text-center ring-1 ring-line">
              <IsletArt id={f.id} size={64} />
              <span className="mt-1 font-display text-[0.95rem] leading-tight font-semibold text-ink">{def.name}</span>
              <span className="mt-0.5 text-xs font-bold text-ink-soft">Arrived {dayLabel(f.day, today)}</span>
            </li>
          );
        })}
        {next && (
          <li className="relative flex list-none flex-col items-center rounded-2xl border-2 border-dashed border-line bg-surface-2/70 p-3 text-center">
            <span className="grid" aria-hidden>
              <IsletArt id={next} size={64} className="opacity-[0.16] brightness-0 grayscale dark:opacity-[0.2] dark:invert hc:opacity-40" />
            </span>
            <span className="mt-1 font-display text-[0.95rem] leading-tight font-semibold text-ink">Next islet</span>
            <span className="mt-0.5 text-xs font-bold text-ink-soft">{nextText}</span>
          </li>
        )}
      </ul>
    </section>
  );
}

export default IsletShelf;
