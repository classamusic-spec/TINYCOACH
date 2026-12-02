/**
 * plants: a habit's plant on its Today row — a small drawn sticker of its stage, tinted by its kind, on the icon tile's
 * corner, with a spoken name ("Its plant: young birch, leafy"). No numbers on the row. A new stage pops in (a CSS pop;
 * reduced motion swaps it without moving). Decorative to the pointer: the row's taps and checks are unchanged. Loaded
 * lazily (PlantChipSlot). (No motion library here: it kept motion out of the design-system chunk — first load.)
 */
import { useRef } from 'react';
import clsx from 'clsx';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { plantSpoken } from '@/game/rules/rooted';
import type { Habit } from '@/stores/habitStore';
import { useHabitPlant } from './usePlant';

export const CHIP_SIZE = 24;
/** The badge disc around it: reads as the habit's plant, not part of the habit's icon. */
const BADGE = 30;

export function PlantChip({ habit }: { habit: Habit }) {
  const plant = useHabitPlant(habit);
  const firstStage = useRef(plant.stage);
  const grew = plant.stage !== firstStage.current;
  return (
    <span
      role="img"
      aria-label={`Its plant: ${plantSpoken(plant.species, plant.stage)}`}
      data-plant-stage={plant.stage}
      // the tile is 48 px and centred in the row: the badge's lower-right edge overhangs the tile's corner by 5 px
      className="pointer-events-none absolute top-[calc(50%-1px)] left-[-25px] grid place-items-center rounded-full bg-[#fffdf6] shadow-[0_1px_3px_rgba(30,50,40,0.22)] ring-1 ring-[#cfe7b4] dark:bg-[#1f3326] dark:ring-[#3a5a44] hc:ring-2 hc:ring-ink"
      style={{ width: BADGE, height: BADGE }}
    >
      <span key={plant.stage} className={clsx('block', grew && 'motion-safe:animate-[tc-pop_0.5s_ease-out]')}>
        <PlantStageArt species={plant.species} stage={plant.stage} tag={false} size={CHIP_SIZE} className="block" />
      </span>
    </span>
  );
}
