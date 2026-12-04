/**
 * Mounts the monthly time-lapse's layer (batch b7, marks track) while it is open. This is the first-load part, so it
 * stays tiny: the layer itself (the veil, the day counter, the end card, the postcard) is its own chunk, fetched when
 * a time-lapse starts (or ahead, when a "Play your month" shows). If that chunk can't load, the time-lapse ends at
 * once: the interface never stays hidden.
 */
import { useEffect } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { endTimelapse, useTimelapse } from './timelapseStore';

const layer = lazyModule(() => import('./TimelapseLayer'));

/** Fetch the layer ahead (the recap card and the journal call this when they offer a month to play). Never rejects. */
export function preloadTimelapse(): void {
  void layer.load();
}

function Layer() {
  const mod = layer.use();
  useEffect(() => {
    void layer.load().then((m) => !m && endTimelapse());
  }, []);
  return mod ? <mod.TimelapseLayer /> : null;
}

export function TimelapseHost() {
  const open = useTimelapse((s) => s.open);
  return open ? <Layer /> : null;
}
