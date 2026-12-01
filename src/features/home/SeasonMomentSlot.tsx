/**
 * Home's season moments (SeasonMoment.tsx) in their own small chunk, fetched when Home mounts. Like decorative art,
 * it never throws into Home (lazyModule.ts): if the chunk can't load, the moments simply wait for the next visit.
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';

const moments = lazyModule(() => import('./SeasonMoment'));

export function SeasonMomentSlot() {
  const m = moments.use();
  return m ? <m.SeasonMoment /> : null;
}
