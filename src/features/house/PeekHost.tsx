/**
 * b11 (Mallow's house, a peek inside): mounts the peek's controls while it is open (AppShell, beside the time-lapse's
 * host). The first-load part, so it stays tiny: the controls (PeekLayer.tsx: the title, Close, the room row, the kept
 * things' cards) are their own chunk, fetched when the peek opens. If that chunk can't load, the peek closes at once:
 * the interface never stays hidden.
 *
 * It hands the controls what they read from the first load's rules (`peekInfo`: a keepsake's or a postcard's name, note
 * and drawing), so their chunk imports none of those modules (importing them there regrouped the first load's shared
 * chunks: +0.5 KB, measured).
 */
import { useEffect } from 'react';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { keepsakeById } from '@/game/rules/expeditionStories';
import { postcardById, type PostcardStamp } from '@/game/rules/postcards';
import { useSeasonalPostcards } from '@/game/services/seasonalPostcards';
import { houseHost } from './HouseSlot';
import { closePeek, usePeek } from './peekStore';

/** A kept thing's words and drawing key, for its card (PeekLayer.tsx). */
export interface PeekKept {
  name: string;
  note: string;
  stamp: PostcardStamp;
}

/** What the peek's controls read from the first load's rules. */
export interface PeekInfo {
  keepsake: (id: string) => PeekKept | null;
  postcard: (id: string) => PeekKept | null;
  /** The seasons' postcard words (their own chunk, warmed at idle): true once they are in. */
  useCardWords: () => boolean;
}

export const peekInfo: PeekInfo = {
  keepsake: (id) => {
    const k = keepsakeById(id);
    return k ? { name: k.name, note: k.note, stamp: k.sticker } : null;
  },
  postcard: (id) => {
    const p = postcardById(id);
    return p ? { name: p.title, note: p.text, stamp: p.stamp } : null;
  },
  useCardWords: useSeasonalPostcards,
};

const layer = lazyModule(() => import('./PeekLayer'));

function Layer() {
  const mod = layer.use();
  useEffect(() => {
    void layer.load().then((m) => !m && closePeek());
  }, []);
  return mod ? <mod.PeekLayer host={houseHost} info={peekInfo} /> : null;
}

export function PeekHost() {
  const open = usePeek((s) => s.open);
  return open ? <Layer /> : null;
}
