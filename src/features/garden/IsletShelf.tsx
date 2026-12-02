/**
 * Island journal → Forms → Islets: after Prism Guardian, the islets that drifted close (drawn art, name, the day each
 * arrived; tap one for its line), and the next one as one literal line in days you show up (never days missed, never
 * a countdown, never a silhouette or a total). Before Prism it isn't shown (the forms are the goal). Reads progress and
 * the islands store (`tc.islands.v1`).
 */
import { useState } from 'react';
import { IsletArt } from '@/design-system/stickers/islands';
import { ISLET_STAGE, isletDef, isletGoal, type IsletGoal, type IsletId } from '@/game/rules/islets';
import { todayKey } from '@/game/services/progression';
import { useIslands } from '@/stores/islandStore';
import { useProgress } from '@/stores/progressStore';
import { dayLabel, ItemCard, ItemGrid, ItemGroup, JournalDetail, PageNote } from './journal/kit';

/** The one line about the next islet. */
export function nextIsletLine(goal: IsletGoal | null): string | null {
  if (!goal) return null;
  if (goal.kind === 'all') return 'Every islet has drifted close. They float by your island for good.';
  if (goal.kind === 'tonight') return 'The next islet drifts close tonight.';
  return `Next islet: in ${goal.left} ${goal.left === 1 ? 'day' : 'days'} you show up.`;
}

export function IsletShelf({ className }: { className?: string }) {
  const stage = useProgress((s) => s.stage);
  const showedUp = useProgress((s) => s.showedUpDays);
  const found = useIslands((s) => s.islets);
  const [open, setOpen] = useState<{ id: IsletId; day: string } | null>(null);
  if (stage < ISLET_STAGE) return null;
  const goal = isletGoal(stage, showedUp, todayKey(), found.length);
  const line = nextIsletLine(goal);
  const sel = open ? isletDef(open.id) : null;
  return (
    <ItemGroup id="islets-title" title="Islets" className={className}>
      {found.length > 0 ? (
        <ItemGrid label="Islets found">
          {found.map((f) => {
            const def = isletDef(f.id);
            return (
              <ItemCard
                key={f.id}
                art={<IsletArt id={f.id} size={56} />}
                name={def.name}
                meta={`Arrived ${dayLabel(f.day)}`}
                label={`${def.name}, arrived ${dayLabel(f.day)}, look closer`}
                onOpen={() => setOpen(f)}
              />
            );
          })}
        </ItemGrid>
      ) : (
        <p className="text-sm font-semibold text-ink-soft hc:text-ink">After Prism Guardian, a little islet drifts close every 15 days you show up.</p>
      )}
      {line && <PageNote>{line}</PageNote>}
      <JournalDetail
        open={!!sel}
        onClose={() => setOpen(null)}
        title={sel?.name ?? ''}
        art={open && <IsletArt id={open.id} size={104} />}
        note={sel?.line}
        meta={open && `Arrived ${dayLabel(open.day)}`}
        backLabel="Back to the forms"
      />
    </ItemGroup>
  );
}

export default IsletShelf;
