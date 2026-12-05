/**
 * Island → Wardrobe: hats and island pieces, hidden until earned. It shows what you own and what you can get now (the
 * piece's form reached, in its season, and within the Dewdrops you had when the Wardrobe opened, so buying one never
 * makes the rest vanish mid-visit). Pieces you can't get yet don't appear: no padlocks, no greyed cards, no prices you
 * can't reach, and one line says new pieces arrive as you keep showing up. The Dewdrops count lives here (Home's HUD
 * no longer shows it).
 *
 * b11: the companion's Looks (Looks.tsx: classic, follow the seasons or one season, and Glow at night) sit under the hats.
 */
import { useState } from 'react';
import { useSeason } from '@/game/world/seasons';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { CATALOG, onShelf, type CatalogItem } from './catalog';
import { IslandShelf } from './IslandShelf';
import { Looks } from './Looks';
import { DewCount, ItemCard, useCatalogShop } from './ItemShelf';
import { WARDROBE_MORE, WARDROBE_SEASONAL, wardrobeShows } from './journal/pages';

const HATS: readonly CatalogItem[] = CATALOG.filter((i) => i.kind === 'hat');

export function Wardrobe() {
  const dew = useProgress((s) => s.dew);
  const stage = useProgress((s) => s.stage);
  const owned = usePet((s) => s.owned);
  const equippedHat = usePet((s) => s.equippedHat);
  const season = useSeason();
  // the shelf as it was when the Wardrobe opened: spending never makes pieces disappear mid-visit
  const [openedWith] = useState(() => useProgress.getState().dew);
  const budget = Math.max(openedWith, dew);
  const { press, dialog } = useCatalogShop();

  const hats = HATS.filter((h) => wardrobeShows({ id: h.id, price: h.price, minStage: h.minStage, inSeason: onShelf(h, season) }, { owned, stage, budget }));
  const resting = HATS.some((h) => !onShelf(h, season) && !owned.includes(h.id));

  return (
    <div>
      <DewCount dew={dew} />
      <p className="mt-2 mb-4 text-sm font-semibold text-ink-soft hc:text-ink">
        {WARDROBE_MORE}
        {resting && ` ${WARDROBE_SEASONAL}`}
      </p>
      <section aria-labelledby="hats-title">
        <h2 id="hats-title" className="mb-2 font-display text-lg font-semibold text-ink">
          Hats
        </h2>
        {hats.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {hats.map((h) => (
              <ItemCard key={h.id} item={h} owned={owned.includes(h.id)} equipped={equippedHat === h.id} onPress={() => press(h)} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl bg-surface-2 p-3.5 text-sm font-semibold text-ink-soft hc:text-ink">Hats show here once you have enough Dewdrops for one.</p>
        )}
      </section>
      <Looks className="mt-7" />
      <IslandShelf budget={budget} className="mt-7" />
      {dialog}
    </div>
  );
}

export default Wardrobe;
