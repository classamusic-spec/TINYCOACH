/**
 * Daily finds' lazy chunk (features/finds): the find card on Home and the Curiosity cabinet in Garden → Keepsakes,
 * with the find art and the award listener. The chunk loads once Home has settled (or as soon as the cabinet is on
 * screen) and never throws into a screen: until it lands, or if it can't (lazyModule.ts retries once), nothing shows
 * and the finds simply wait for the next visit. Stories batch.
 */
import { useEffect, useState } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';

const finds = lazyModule(() => import('@/features/finds'));

/** Calm time after Home mounts before the chunk is fetched (the 3D world and the story art come first). */
const LOAD_AFTER_MS = 2500;

/** Home: "Mallow found something" (features/finds/FindCard.tsx). */
export function FindMoment() {
  const [go, setGo] = useState(() => finds.get() !== null);
  useEffect(() => {
    if (go) return;
    const t = window.setTimeout(() => setGo(true), LOAD_AFTER_MS);
    return () => window.clearTimeout(t);
  }, [go]);
  return go ? <LoadedFindCard /> : null;
}

function LoadedFindCard() {
  const mod = finds.use();
  return mod ? <mod.FindCard /> : null;
}

/** Garden → Keepsakes: the Curiosity cabinet (features/finds/CuriosityCabinet.tsx), fetched when it mounts. */
export function LazyCuriosityCabinet() {
  const mod = finds.use();
  return mod ? <mod.CuriosityCabinet /> : null;
}
