/** Garden catalog art: every hat and place sticker, keyed by the catalog's `sticker` field (src/features/garden/catalog.ts). */
import { PLACE_STICKERS } from './places';
import { WARDROBE_STICKERS } from './wardrobe';

export const ITEM_STICKERS = { ...WARDROBE_STICKERS, ...PLACE_STICKERS } as const;

export type ItemSticker = keyof typeof ITEM_STICKERS;
