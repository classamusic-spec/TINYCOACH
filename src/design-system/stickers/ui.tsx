/**
 * UI stickers by name: `UiArt` and the toast art size. The drawings live in uiArt.tsx, in their own small chunk. The
 * import starts when this module is evaluated (with the app shell), so the art lands right after the entry, long
 * before the splash lifts or a toast shows. Until then `UiArt` draws an empty box of the sticker's exact size, so
 * nothing shifts. Import this module by path (see index.ts).
 */
import { useSyncExternalStore } from 'react';
import type { StickerProps } from './core';
import type { UI_STICKERS } from './uiArt';

export type UiSticker = keyof typeof UI_STICKERS;

/** The size toast icons use: the art inside the die-cut reads like a 22 px emoji next to the toast's title. */
export const TOAST_ART_SIZE = 26;

type UiArtModule = typeof import('./uiArt');

/** The loaded drawings, or 'failed' if their chunk could not load (the box stays empty; the text carries the meaning). */
let art: UiArtModule | 'failed' | null = null;
const listeners = new Set<() => void>();

/** Settles once the UI art has loaded (or failed to). Never rejects. */
export const uiArtReady: Promise<void> = import('./uiArt').then(
  (m) => {
    art = m;
    listeners.forEach((l) => l());
  },
  () => {
    art = 'failed';
    listeners.forEach((l) => l());
  },
);

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}
const snapshot = () => art;

/**
 * One UI sticker by name, `block` so it centres in a flex row (an inline SVG sits on the text baseline). `size`
 * defaults to the toast size. Decorative unless given a `title`.
 */
export function UiArt({ name, size = TOAST_ART_SIZE, className = 'block shrink-0', title }: StickerProps & { name: UiSticker }) {
  const loaded = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!loaded || loaded === 'failed') {
    // still loading (or the chunk failed): the sticker's exact box, keeping its accessible name if it has one
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        className={className}
        role={title ? 'img' : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        focusable="false"
      />
    );
  }
  const Art = loaded.UI_STICKERS[name];
  return <Art size={size} className={className} title={title} />;
}
