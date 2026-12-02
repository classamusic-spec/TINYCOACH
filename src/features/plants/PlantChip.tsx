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

export const CHIP_SIZE = 26;

export function PlantChip({ habit }: { habit: Habit }) {
  const plant = useHabitPlant(habit);
  const firstStage = useRef(plant.stage);
  const grew = plant.stage !== firstStage.current;
  return (
    <span
      role="img"
      aria-label={`Its plant: ${plantSpoken(plant.species, plant.stage)}`}
      data-plant-stage={plant.stage}
      // the tile is 48 px and centred in the row: the chip's lower-right corner overhangs the tile's by 4 px
      className="pointer-events-none absolute top-[calc(50%+2px)] left-[-22px] block"
      style={{ width: CHIP_SIZE, height: CHIP_SIZE }}
    >
      <span key={plant.stage} className={clsx('block', grew && 'motion-safe:animate-[tc-pop_0.5s_ease-out]')}>
        <PlantStageArt species={plant.species} stage={plant.stage} tag={false} size={CHIP_SIZE} className="block" />
      </span>
    </span>
  );
}
