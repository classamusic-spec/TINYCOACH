/**
 * plants: the habit page's plant (HabitEditorScreen, one mount line): its drawn sticker, "Its plant: young birch ·
 * leafy", the days done stated literally ("9 days done"; a plant not done yet says when it was planted) and, while it
 * stands on the island, "Show me on the island" — Home's camera frames it (scene/focusCamera.ts) for a few seconds.
 * A plant waiting for a spot or resting says so plainly instead. Nothing about days missed. (b8 stories) "Its story"
 * opens the plant's story (features/plants/story): what it has grown, what comes next, its days and notes.
 */
import { useEffect } from 'react';
import { BookOpen, MapPin } from 'lucide-react';
import { useNavigate } from 'react-router';
import { Button } from '@/design-system';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { daysDoneText, plantLabel } from '@/game/rules/rooted';
import { setIslandFocus } from '@/game/scene/islandFocus';
import { useWorldStatus } from '@/app/worldStatus';
import type { Habit } from '@/stores/habitStore';
import { plantedOn, useHabitPlant } from './usePlant';
import { openPlantStory } from './story/storyStore';
import { preloadPlantStory } from './story/PlantStoryHost';

export function PlantHeader({ habit }: { habit: Habit }) {
  const plant = useHabitPlant(habit);
  const navigate = useNavigate();
  // without the 3D world there is no island to show
  const world = useWorldStatus((s) => !s.failed);
  const days = daysDoneText(plant.days) ?? `Planted ${plantedOn(habit.createdAt)}`.trim();
  const show = () => {
    setIslandFocus({ kind: 'plant', id: habit.id });
    navigate('/');
  };
  // (b8 stories) the story sheet's chunk, fetched while the page shows, so "Its story" opens at once
  useEffect(() => preloadPlantStory(), []);
  return (
    <section aria-labelledby="habit-plant-title" className="card-soft flex items-center gap-4 p-4" data-testid="habit-plant">
      {/* (decorative: the heading names the plant) */}
      <span className="grid size-[76px] shrink-0 place-items-center rounded-2xl bg-[#eef7e2] ring-1 ring-[#d6ebc0] dark:bg-[#22382a] dark:ring-[#2f4a37] hc:ring-ink" aria-hidden>
        <PlantStageArt species={plant.species} stage={plant.stage} size={68} />
      </span>
      <div className="min-w-0 flex-1">
        {/* (the label stays in one piece: it only moves to its own line after “Its plant:”) */}
        <h2 id="habit-plant-title" className="font-display text-[1.05rem] leading-snug font-semibold text-ink">
          Its plant: <span className="inline-block">{plantLabel(plant.species, plant.stage)}</span>
        </h2>
        <p className="mt-0.5 text-sm font-bold text-ink-soft">{days}</p>
        {plant.place !== 'island' && (
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            {plant.place === 'waiting'
              ? 'Every spot on the island is taken. It goes there when one is free.'
              : 'It rests off the island while this habit is archived. Restore the habit to plant it again.'}
          </p>
        )}
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" icon={<BookOpen size={16} aria-hidden />} onClick={() => openPlantStory(habit.id)}>
            Its story
          </Button>
          {plant.place === 'island' && world && (
            <Button size="sm" variant="secondary" icon={<MapPin size={16} aria-hidden />} onClick={show}>
              Show me on the island
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}
