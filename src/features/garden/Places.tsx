/**
 * Island → Places: where the companion lives. The rules are the Garden's (owned and buyable places, with their
 * price, and your Dewdrops at the top), with two things kept back and named in one plain line instead: a world that
 * opens with a form isn't shown before that form (no padlocks), and priced places wait until Dewdrops are shown (the
 * wardrobe).
 */
import { useUnlocked } from '@/features/disclosure/unlocks';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { CATALOG, type CatalogItem } from './catalog';
import { DewCount, ItemCard, useCatalogShop } from './ItemShelf';
import { PLACES_MORE, placeShows } from './journal/pages';

const PLACES: readonly CatalogItem[] = CATALOG.filter((i) => i.kind === 'environment');

export function Places() {
  const wardrobeOpen = useUnlocked('wardrobe');
  const stage = useProgress((s) => s.stage);
  const dew = useProgress((s) => s.dew);
  const owned = usePet((s) => s.owned);
  const environment = usePet((s) => s.environment);
  const { press, dialog } = useCatalogShop();
  const shown = PLACES.filter((p) => placeShows({ id: p.id, price: p.price, minStage: p.minStage }, { owned, stage, wardrobeOpen }));

  return (
    <div>
      {/* the balance where prices are shown (once Dewdrops are, with the wardrobe) */}
      {wardrobeOpen && <DewCount dew={dew} className="mb-3" />}
      <div className="grid grid-cols-2 gap-2.5">
        {shown.map((p) => (
          <ItemCard key={p.id} item={p} owned={owned.includes(p.id) || p.price === 0} equipped={environment === p.id} onPress={() => press(p)} />
        ))}
      </div>
      {shown.length < PLACES.length && <p className="mt-4 rounded-2xl bg-surface-2 px-3.5 py-3 text-sm font-semibold text-ink-soft hc:text-ink">{PLACES_MORE}</p>}
      {dialog}
    </div>
  );
}

export default Places;
