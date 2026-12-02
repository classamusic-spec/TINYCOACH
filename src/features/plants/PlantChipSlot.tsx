/**
 * plants: the Today row's plant (HabitRow, one mount line). A zero-width anchor right after the row's icon tile: the
 * chip (PlantChip.tsx, its art and the islands store) loads lazily and sits on the tile's lower-right corner, so the
 * row's layout, taps and checks never change. Until it lands (or if it can't), nothing is drawn. It comes with Home's
 * island moments chunk, which Home loads anyway (a chunk of its own split the first load's stores: +0.7 KB gz).
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import type { Habit } from '@/stores/habitStore';

const chip = lazyModule(() => import('@/features/home/islandMomentsBody'));

export function PlantChipSlot({ habit }: { habit: Habit }) {
  const m = chip.use();
  // (-ml-3 takes back the row's gap, so the tile and the title stay exactly where they were)
  return <span className="relative -ml-3 w-0 shrink-0 self-stretch">{m ? <m.PlantChip habit={habit} /> : null}</span>;
}
