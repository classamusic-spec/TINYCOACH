/**
 * Daily finds on Home: mounts the find card (features/finds/FindCard.tsx), which rides in its own chunk with the
 * find art and the award listener. It loads once Home has settled (or at once when a find is already waiting to be
 * shown) and never throws into Home: until it lands, or if it can't (lazyModule.ts retries once), nothing shows and
 * the finds simply wait for the next visit. Stories batch.
 */
import { useEffect, useState } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';

const card = lazyModule(() => import('@/features/finds/FindCard'));

/** Calm time after Home mounts before the card's chunk is fetched (the 3D world and story art come first). */
const LOAD_AFTER_MS = 2500;

export function FindMoment() {
  const [go, setGo] = useState(() => card.get() !== null);
  useEffect(() => {
    if (go) return;
    const t = window.setTimeout(() => setGo(true), LOAD_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [go]);
  return go ? <LoadedFindCard /> : null;
}

function LoadedFindCard() {
  const mod = card.use();
  return mod ? <mod.FindCard /> : null;
}
