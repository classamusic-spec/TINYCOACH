/**
 * Keep what people have (b11, the Supporter pack; game/rules/supporter.ts): once per device, at app start and before
 * any screen reads who owns what, every world of a form this garden has already reached becomes the person's own
 * (`realmsToKeep`), and the device remembers it did (supporterStore `kept`). It runs now, while the pack's lock is off,
 * so when the lock first turns on nobody loses the Honey bloom garden, the Starlight grove or Prism isle they already
 * live in. Later evolutions open their world with the pack (features/home/CelebrationLayer.tsx).
 *
 * Small and in the first load on purpose (main.tsx calls it before the first render); the stores hydrate from local
 * storage synchronously, so they hold the saved garden by then. A restored backup reloads the page and, if its record
 * hasn't kept yet, keeps again then.
 */
import { CATALOG, type CatalogItem } from '@/features/garden/catalog';
import { realmsToKeep } from '@/game/rules/supporter';
import { usePet } from '@/stores/petStore';
import { useProgress } from '@/stores/progressStore';
import { useSupporter } from '@/stores/supporterStore';

/** The later forms' own worlds: the environments that open with a form (`minStage`). */
export const REALMS: readonly CatalogItem[] = CATALOG.filter((i) => i.kind === 'environment' && i.minStage !== undefined);

/** Run the pass once per device; returns the worlds it kept (none on every later start). */
export function keepReachedRealms(): string[] {
  const supporter = useSupporter.getState();
  if (supporter.kept) return [];
  const keep = realmsToKeep(useProgress.getState().stage, REALMS, usePet.getState().owned);
  for (const id of keep) usePet.getState().grant(id);
  supporter.markKept();
  return keep;
}

/** App start (main.tsx). Never throws: a failure here must not keep the app from opening (it tries again next start). */
export function installSupporterKeep(): void {
  try {
    keepReachedRealms();
  } catch (err) {
    console.error('[supporter] keeping reached worlds failed', err);
  }
}
