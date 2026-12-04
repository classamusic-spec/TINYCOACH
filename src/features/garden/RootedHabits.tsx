/**
 * The journal's Plants page (plants; the journal mounts this body as is, so the export name stays `RootedHabits`):
 * every habit's plant. On the island — its stage, its kind, the habit's name, the days done and "Show me" (the camera
 * frames it: scene/focusCamera.ts); waiting for a spot (every spot taken); resting (its habit archived, or deleted
 * after it was done). Rooted plants stay on the island under the habit's last name, whatever happens to the habit.
 * Calm and literal: what's there, never days missed. Self-contained: reads the habit ledger and the islands store.
 * (b8 stories) Each row opens its plant's story (features/plants/story): this list is the accessible way to every
 * story, the island's own taps being for pointers only.
 * `heading={false}`: the page around it (the journal's page template) is the region and shows the title, so this body
 * adds neither (lead, at merge: two nested regions both named "Plants" read twice to a screen reader).
 */
import { useEffect, useId, useMemo, useState } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router';
import clsx from 'clsx';
import { Button } from '@/design-system';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { BLOOM_DAYS, BUD_DAYS, daysDoneText, LEAFY_DAYS, plantLabel, plantRows, ROOT_DAYS, type PlantRow } from '@/game/rules/rooted';
import { setIslandFocus } from '@/game/scene/islandFocus';
import { useStage } from '@/game/scene/stageStore';
import { useWorldStatus } from '@/app/worldStatus';
import { plantedOn } from '@/features/plants/usePlant';
import { openPlantStory } from '@/features/plants/story/storyStore';
import { preloadPlantStory } from '@/features/plants/story/PlantStoryHost';
import { useHabits } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';

export function RootedHabits({ className, heading = true }: { className?: string; heading?: boolean }) {
  const habits = useHabits((s) => s.habits);
  const completions = useHabits((s) => s.completions);
  const rooted = useIslands((s) => s.plants);
  const young = useIslands((s) => s.young);
  const world = useWorldStatus((s) => !s.failed);
  const navigate = useNavigate();
  const [said, setSaid] = useState('');
  const rows = useMemo(() => plantRows(habits, completions, rooted, young), [habits, completions, rooted, young]);
  // (b8 stories) the story sheet's chunk, fetched while the list shows, so a row opens its story at once
  useEffect(() => preloadPlantStory(), []);
  if (!rows.length) return null;
  const island = rows.filter((r) => r.place === 'island');
  const waiting = rows.filter((r) => r.place === 'waiting');
  const resting = rows.filter((r) => r.place === 'resting');
  const created = (id: string) => habits.find((h) => h.id === id)?.createdAt ?? '';
  const show = (r: PlantRow) => {
    setIslandFocus({ kind: 'plant', id: r.habitId });
    // (the Island screen and Home show the island; anywhere else, Home does)
    const view = useStage.getState().view;
    if (view !== 'garden' && view !== 'home') navigate('/');
    setSaid(`The camera shows the plant for “${r.name}”.`);
  };
  const Wrap = heading ? 'section' : 'div';
  return (
    <Wrap aria-labelledby={heading ? 'plants-title' : undefined} className={className}>
      {heading && (
        <h2 id="plants-title" className="mb-1 font-display text-lg font-semibold text-ink">
          Plants
        </h2>
      )}
      <p className="mb-3 text-sm font-semibold text-ink-soft">
        Every habit grows a plant on your island. Every day you do it, its plant grows one new thing. It is leafy at {LEAFY_DAYS} days done, in bud at {BUD_DAYS}, rooted at {ROOT_DAYS} and in bloom at {BLOOM_DAYS}. Days can be in any order, and tiny versions count.
      </p>
      <PlantGroup id="plants-island" title="On the island" rows={island} created={created} onShow={world ? show : null} />
      {waiting.length > 0 && <PlantGroup id="plants-waiting" title="Waiting for a spot" note="Every spot on the island is taken. These go there when one is free." rows={waiting} created={created} />}
      {resting.length > 0 && <PlantGroup id="plants-resting" title="Resting" note="Their habits are archived or deleted. Restoring a habit plants it again." rows={resting} created={created} />}
      <p role="status" className="sr-only">
        {said}
      </p>
    </Wrap>
  );
}

function PlantGroup({ id, title, note, rows, created, onShow }: { id: string; title: string; note?: string; rows: PlantRow[]; created: (id: string) => string; onShow?: ((r: PlantRow) => void) | null }) {
  if (!rows.length) return null;
  return (
    <section aria-labelledby={id} className="mt-4 first-of-type:mt-0">
      <h3 className="flex items-baseline justify-between gap-2 text-sm font-extrabold text-ink">
        <span id={id}>{title}</span>{' '}
        <span className="text-xs font-bold text-ink-soft tabular-nums">{rows.length}</span>
      </h3>
      {note && <p className="mt-0.5 text-[0.8rem] font-semibold text-ink-soft">{note}</p>}
      <ul className="mt-2 flex flex-col gap-2">
        {rows.map((r) => (
          <PlantItem key={r.habitId} row={r} planted={created(r.habitId)} onShow={onShow ?? null} />
        ))}
      </ul>
    </section>
  );
}

/** Keep each part of a detail line together: the line only breaks between the parts (“·”). */
const together = (s: string) => s.replace(/ /g, '\u00a0');

function PlantItem({ row: r, planted, onShow }: { row: PlantRow; planted: string; onShow: ((r: PlantRow) => void) | null }) {
  const days = daysDoneText(r.days) ?? (planted ? `Planted ${plantedOn(planted)}` : 'Planted');
  const parts = [...plantLabel(r.species, r.stage).split(' · '), days, ...(r.habitGone === 'archived' ? ['its habit is archived'] : r.habitGone === 'deleted' ? ['its habit was deleted'] : [])];
  const badge = r.stage === 'bloom' ? 'In bloom' : r.stage === 'rooted' ? 'Rooted' : null;
  const resting = r.place === 'resting';
  const detailsId = useId();
  return (
    <li className="flex list-none items-center gap-2 rounded-2xl bg-surface p-1.5 pr-3 ring-1 ring-line" data-plant={r.habitId}>
      {/* (b8 stories) the row opens its plant's story; "Show me" stays beside it */}
      <button
        type="button"
        aria-label={`The story of “${r.name}”`}
        aria-describedby={detailsId}
        onClick={() => openPlantStory(r.habitId)}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1.5 text-left transition hover:bg-surface-2 active:scale-[0.99] reduced:active:scale-100"
      >
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-[#eef7e2] dark:bg-[#22382a]" aria-hidden>
          <PlantStageArt species={r.species} stage={r.stage} size={52} className={clsx('block', resting && 'opacity-60')} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {/* (b8 stories: the name wraps to two lines rather than cutting off, now that the row is a button) */}
            <span className="line-clamp-2 min-w-0 font-display text-base leading-tight font-semibold break-words text-ink">{r.name}</span>
            {badge && (
              <span className={clsx('rounded-full px-2 py-0.5 text-[0.7rem] font-extrabold hc:bg-transparent hc:text-ink hc:ring-1 hc:ring-ink', r.stage === 'bloom' ? 'bg-[#ffe3ee] text-[#8a2d55] dark:bg-[#4a2738] dark:text-[#ffc4dc]' : 'bg-mint text-[#244b3a]')}>
                {badge}
              </span>
            )}
          </span>
          <span id={detailsId} className="mt-0.5 block text-xs font-bold text-ink-soft">
            {parts.map(together).join(' · ')}
          </span>
        </span>
        <ChevronRight size={16} aria-hidden className="-ml-1 shrink-0 text-ink-soft" />
      </button>
      {onShow && r.place === 'island' && (
        <Button size="sm" variant="secondary" className="shrink-0 px-3" icon={<MapPin size={16} aria-hidden />} aria-label={`Show me “${r.name}” on the island`} onClick={() => onShow(r)}>
          Show me
        </Button>
      )}
    </li>
  );
}

export default RootedHabits;
