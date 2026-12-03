/**
 * plants: a habit's plant on its Today row — a small drawn sticker of its stage, tinted by its kind, on the icon tile's
 * corner, with a spoken name ("Its plant: young birch, leafy"). No numbers on the row. A new stage pops in (a CSS pop;
 * reduced motion swaps it without moving). Decorative to the pointer: the row's taps and checks are unchanged. Loaded
 * lazily (PlantChipSlot). (No motion library here: it kept motion out of the design-system chunk — first load.)
 *
 * moment batch: checking the habit grows its plant in the tiny-step moment, and the chip grows with it, in time with
 * the island's growth pop (scene/stepMoment.ts STEP_TIMES.pop): a little pop up and back — gentler with low
 * stimulation, a soft fade pulse under reduced motion — so the growth is in view right where the step was checked.
 */
import { useEffect, useRef } from 'react';
import { gameEvents } from '@/game/core/events';
import clsx from 'clsx';
import { PlantStageArt } from '@/design-system/stickers/plants';
import { plantSpoken } from '@/game/rules/rooted';
import type { Habit } from '@/stores/habitStore';
import { useHabitPlant } from './usePlant';

export const CHIP_SIZE = 24;
/** moment batch: the chip's growth pop comes with the island's (seconds after the check: stepMoment STEP_TIMES.pop). */
export const CHIP_POP_AT_MS = 1450;
/** The badge disc around it: reads as the habit's plant, not part of the habit's icon. */
const BADGE = 30;

export function PlantChip({ habit }: { habit: Habit }) {
  const plant = useHabitPlant(habit);
  const firstStage = useRef(plant.stage);
  const grew = plant.stage !== firstStage.current;
  // moment batch: a check of this habit grows the chip too, in time with the island's growth pop
  const art = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const timers = new Set<number>();
    const off = gameEvents.on('habit:completed', ({ habitId }) => {
      if (habitId !== habit.id) return;
      const t = window.setTimeout(() => {
        timers.delete(t);
        const el = art.current;
        if (!el || typeof el.animate !== 'function') return;
        const root = document.documentElement.dataset;
        if (root.motion === 'reduced') el.animate([{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }], { duration: 900, easing: 'ease-in-out' });
        else {
          const up = root.calm === 'low' ? 1.14 : 1.32;
          el.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)', offset: 0.14 }, { transform: `scale(${up})`, offset: 0.42 }, { transform: 'scale(0.97)', offset: 0.68 }, { transform: 'scale(1)' }], {
            duration: root.calm === 'low' ? 1100 : 800,
            easing: 'ease-out',
          });
        }
      }, CHIP_POP_AT_MS);
      timers.add(t);
    });
    return () => {
      off();
      for (const t of timers) window.clearTimeout(t);
    };
  }, [habit.id]);
  return (
    <span
      role="img"
      aria-label={`Its plant: ${plantSpoken(plant.species, plant.stage)}`}
      data-plant-stage={plant.stage}
      // the tile is 48 px and centred in the row: the badge's lower-right edge overhangs the tile's corner by 5 px
      className="pointer-events-none absolute top-[calc(50%-1px)] left-[-25px] grid place-items-center rounded-full bg-[#fffdf6] shadow-[0_1px_3px_rgba(30,50,40,0.22)] ring-1 ring-[#cfe7b4] dark:bg-[#1f3326] dark:ring-[#3a5a44] hc:ring-2 hc:ring-ink"
      style={{ width: BADGE, height: BADGE }}
    >
      <span ref={art} key={plant.stage} className={clsx('block', grew && 'motion-safe:animate-[tc-pop_0.5s_ease-out]')}>
        <PlantStageArt species={plant.species} stage={plant.stage} tag={false} size={CHIP_SIZE} className="block" />
      </span>
    </span>
  );
}
