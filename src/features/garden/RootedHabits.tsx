/**
 * Garden → Keepsakes → Rooted habits: every habit that took root as a plant on the island (21 days done, in any order,
 * tiny versions counting) and the ones in bloom (66), then gentle progress for the others ("12 of 21 days") — days
 * done, never days missed. Archived and deleted habits keep their plants (and their last name); a rename renames the
 * plant. Self-contained: reads the habit ledger and the islands store (`tc.islands.v1`); drop it in anywhere.
 */
import { useMemo } from 'react';
import clsx from 'clsx';
import { ProgressBar } from '@/design-system';
import { PlantArt } from '@/design-system/stickers/islands';
import { BLOOM_DAYS, PLANT_SPECIES, ROOT_DAYS, rootedRows } from '@/game/rules/rooted';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';

export function RootedHabits({ className }: { className?: string }) {
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const plants = useIslands((s) => s.plants);
  const rows = useMemo(() => rootedRows(habits, completions, plants), [habits, completions, plants]);
  if (!rows.length) return null;
  const rooted = rows.filter((r) => r.stage !== 'growing').length;
  return (
    <section aria-labelledby="rooted-habits-title" className={className}>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <h2 id="rooted-habits-title" className="font-display text-lg font-semibold text-ink">
          Rooted habits
        </h2>
        <span className="text-sm font-bold text-ink-soft tabular-nums">{rooted} rooted</span>
      </div>
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        A habit done on {ROOT_DAYS} days takes root as a plant on your island, and blooms at {BLOOM_DAYS}. Any order, any pace; tiny versions count.
      </p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => {
          const growing = r.stage === 'growing';
          const status = r.stage === 'bloom' ? 'In bloom' : r.stage === 'rooted' ? 'Rooted' : null;
          return (
            <li key={r.habitId} className="flex list-none items-center gap-3 rounded-2xl bg-surface p-3 ring-1 ring-line">
              <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-[#eef7e2] dark:bg-[#22382a]" aria-hidden>
                <PlantArt species={r.species} bloomed={r.stage === 'bloom'} size={50} className={clsx(growing && 'opacity-45 grayscale-[55%]')} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="min-w-0 truncate font-display text-base leading-tight font-semibold text-ink">{r.name}</span>
                  {status && (
                    <span className={clsx('rounded-full px-2 py-0.5 text-[0.7rem] font-extrabold hc:bg-transparent hc:text-ink hc:ring-1 hc:ring-ink', r.stage === 'bloom' ? 'bg-[#ffe3ee] text-[#8a2d55] dark:bg-[#4a2738] dark:text-[#ffc4dc]' : 'bg-mint text-[#244b3a]')}>
                      {status}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-xs font-bold text-ink-soft">
                  {r.goal ? `${Math.min(r.days, r.goal)} of ${r.goal} days` : `${r.days} days`}
                  {r.stage === 'rooted' ? ' · blooms at 66' : r.stage === 'bloom' ? ` · its ${PLANT_SPECIES[r.species].name}` : ` · a ${PLANT_SPECIES[r.species].name} at 21`}
                </span>
                {r.goal && (
                  <ProgressBar
                    className="mt-1.5"
                    height={6}
                    value={r.days / r.goal}
                    label={`${r.name}: ${Math.min(r.days, r.goal)} of ${r.goal} days done`}
                    fill={r.stage === 'rooted' ? 'linear-gradient(90deg,#ffc4dc,#f38da9)' : undefined}
                  />
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default RootedHabits;
