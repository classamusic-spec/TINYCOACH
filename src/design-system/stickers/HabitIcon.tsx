/**
 * A habit's icon: the drawn sticker for its emoji (registry in habits.tsx). An emoji the set doesn't know (an old
 * save, anything unexpected) falls back to the emoji as text in the same square box. Always decorative
 * (aria-hidden): the habit's title, or the control's own label, carries the meaning.
 *
 * The art (~70 stickers plus the motifs they reuse) rides in its own chunk, out of the first load: this module
 * starts fetching it as soon as it is evaluated, so it downloads alongside the entry chunk. Until it lands, an
 * icon is an empty box of the same size (never emoji text, so nothing flashes); mounted icons re-render when it
 * arrives. Home sits behind the splash until the world is ready, so a cold start never shows the empty box.
 */
import { useSyncExternalStore, type ReactNode } from 'react';
import clsx from 'clsx';
import { TOAST_ART_SIZE } from './ui';

type HabitArt = typeof import('./habits');

/** The loaded art module, or 'failed' if its chunk could not load (icons then show the emoji text). */
let art: HabitArt | 'failed' | null = null;
const listeners = new Set<() => void>();

/** Settles once the drawn icons have loaded (or failed to; icons then fall back to emoji text). Never rejects. */
export const habitIconsReady: Promise<void> = import('./habits').then(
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

export function HabitIcon({ emoji, size = 32, className }: { emoji: string; size?: number; className?: string }) {
  const loaded = useSyncExternalStore(subscribe, snapshot, snapshot);
  if (!loaded) {
    // still loading: an empty box with the sticker's exact box (same attributes, same classes)
    return <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden focusable="false" className={clsx('shrink-0 align-middle', className)} />;
  }
  const icon = loaded === 'failed' ? undefined : loaded.habitSticker(emoji);
  if (icon) return <icon.Art size={size} className={clsx('shrink-0 align-middle', className)} />;
  return (
    <span
      aria-hidden
      className={clsx('shrink-0 place-items-center leading-none select-none', className)}
      style={{ display: 'inline-grid', verticalAlign: 'middle', width: size, height: size, fontSize: Math.round(size * 0.72) }}
    >
      {emoji}
    </span>
  );
}

/** A habit icon for a toast's `icon` slot. */
export function habitToastIcon(emoji: string): ReactNode {
  return <HabitIcon emoji={emoji} size={TOAST_ART_SIZE} className="block" />;
}
