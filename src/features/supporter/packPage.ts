/**
 * The pack's page in words and items (b11; SupporterScreen.tsx draws it). Pure, so the copy is pinned by tests: no
 * price, no countdown, nothing "limited" anywhere on it.
 */
import { CATALOG, type CatalogItem } from '@/features/garden/catalog';
import { ALL_DECOR, type DecorItem } from '@/features/garden/decorCatalog';
import type { SupporterPart } from '@/game/rules/supporter';

export const PACK_TITLE = 'The Supporter pack';
export const PACK_LINE = 'Extras for your island, paid once. Everything that helps you do things stays free.';

/** What stays free, said once. */
export function freeForever(petName: string): string {
  return `every habit, routine, timer and helper, Calm mode, every form ${petName.trim() || 'Mallow'} grows into, your data and the help pages.`;
}

/** Each part's heading and one plain line, in the page's order (`SUPPORTER_PARTS`). */
export function partCopy(part: SupporterPart, petName: string): { title: string; line: string } {
  const name = petName.trim() || 'Mallow';
  switch (part) {
    case 'realms':
      return { title: 'Each later form’s own world', line: 'Blossom, Starbloom and Prism Guardian each have a world made for them. Growing into every form stays free.' };
    case 'looks':
      return { title: 'Looks for every form', line: 'Seasonal and night versions of every form. The shape and the face stay the same.' };
    case 'hats':
      return { title: 'Extra hats', line: 'More hats for the Wardrobe, made to fit every form.' };
    case 'decor':
      return { title: 'Decor sets', line: 'Matching island pieces: a bench, a lantern, a flower bed and cottage paint.' };
    case 'themes':
      return { title: 'Island themes', line: 'Whole new places for the island, with their own light and sky.' };
    case 'room':
      return { title: `Room styles for ${name}’s house`, line: 'Looking inside is free. A style changes the quilt, the rug, the walls and the lamp.' };
  }
}

/** Where the page stands: the preview (lock off), the lock on without the pack, or the pack unlocked. */
export type PackPageState = 'preview' | 'locked' | 'thanks';

export function packPageState(o: { gate: boolean; unlocked: boolean }): PackPageState {
  if (!o.gate) return 'preview';
  return o.unlocked ? 'thanks' : 'locked';
}

export const PREVIEW_LINE = 'In this preview, everything in the pack is open to try.';
export const COMING_BUTTON = 'Coming with the app';
export const THANKS_LINE = 'Thank you for supporting the island.';

/** The pack's items from the catalogs, by part (looks and rooms have their own art: packArt.tsx). */
export function packCatalogItems(part: 'realms' | 'hats' | 'themes'): CatalogItem[] {
  return CATALOG.filter((i) => {
    if (!i.supporter) return false;
    if (part === 'hats') return i.kind === 'hat';
    if (part === 'realms') return i.kind === 'environment' && i.minStage !== undefined;
    return i.kind === 'environment' && i.minStage === undefined;
  });
}

export function packDecorItems(): DecorItem[] {
  return ALL_DECOR.filter((i) => i.supporter);
}
