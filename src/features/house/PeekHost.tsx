/**
 * b11 (Mallow's house, a peek inside): mounts the peek's controls while it is open (AppShell, beside the time-lapse's
 * host). The first-load part, so it stays tiny: the controls (PeekLayer.tsx: the title, Close, the room row, the kept
 * things' cards) are their own chunk, fetched when the peek opens. If that chunk can't load, the peek closes at once:
 * the interface never stays hidden.
 */
import { useEffect } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { houseHost } from './HouseSlot';
import { closePeek, usePeek } from './peekStore';

const layer = lazyModule(() => import('./PeekLayer'));

function Layer() {
  const mod = layer.use();
  useEffect(() => {
    void layer.load().then((m) => !m && closePeek());
  }, []);
  return mod ? <mod.PeekLayer host={houseHost} /> : null;
}

export function PeekHost() {
  const open = usePeek((s) => s.open);
  return open ? <Layer /> : null;
}
