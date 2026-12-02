/**
 * plants: a habit's plant on its Today row — a small drawn sticker of its stage, tinted by its kind, on the icon tile's
 * corner, with a spoken name ("Its plant: young birch, leafy"). No numbers on the row. A new stage pops in (fades under
 * reduced motion). Decorative to the pointer: the row's taps and checks are unchanged. Loaded lazily (PlantChipSlot).
 */
import { useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { plantSpoken } from '@/game/rules/rooted';
import type { Habit } from '@/stores/habitStore';
import { useHabitPlant } from './usePlant';

export const CHIP_SIZE = 26;

export function PlantChip({ habit }: { habit: Habit }) {
  const plant = useHabitPlant(habit);
  const reduce = useReducedMotion();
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
      <motion.span
        key={plant.stage}
        className="block"
        initial={grew ? (reduce ? { opacity: 0 } : { opacity: 0, scale: 0.4 }) : false}
        animate={{ opacity: 1, scale: 1 }}
        transition={reduce ? { duration: 0.25 } : { type: 'spring', stiffness: 420, damping: 18 }}
      >
        <PlantStageArt species={plant.species} stage={plant.stage} tag={false} size={CHIP_SIZE} className="block" />
      </motion.span>
    </span>
  );
}
