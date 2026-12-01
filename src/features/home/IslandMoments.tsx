/**
 * Home's island moments — an islet drifting close after Prism, a habit taking root or blooming
 * (islandMomentsBody.tsx). The cards, their art and the islands store load lazily, right after Home: only this small
 * shell ships with the first screen. A chunk that can't load draws nothing (the moments wait for the next visit).
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';

const body = lazyModule(() => import('./islandMomentsBody'));

export function IslandMoments() {
  const m = body.use();
  return m ? <m.IslandMomentsBody /> : null;
}
