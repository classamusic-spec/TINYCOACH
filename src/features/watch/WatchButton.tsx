/**
 * Home's Watch mode button (flavor pass, watch track), at the right end of the HUD row (features/home/HomeHud.tsx).
 * A round glass button with a drawn telescope in the care dock's line language (24 px box, round caps and joins, one
 * tint, stroke 2.4, one soft fill; asset name ui__icon__watch). Its name and desktop tooltip: "Watch the island".
 * Shown only once Watch mode is part of the app for this person (`useUnlocked('watch')`).
 *
 * This is Home's first-load part, so it stays small. The Watch layer (WatchLayer.tsx: the clear layer over the screen,
 * leaving, Back, the Done pill, lines and sound) is its own chunk, fetched once Home has settled or as the button is
 * reached for, and it mounts from here, so nothing else on Home changes. If that chunk can't load, Watch mode ends at
 * once: the interface never stays hidden with no way back.
 */
import { useEffect, useState } from 'react';
import { useUnlocked } from '@/features/disclosure/unlocks';
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { haptic } from '@/design-system/haptics';
import { sound } from '@/sound/soundEngine';
// (Home's own line store, handed to the Watch layer so its chunk never imports Home's stores: watchQuiet.ts)
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { setWatching, useWatch, WATCH_BUTTON_ID } from './watchStore';

const LABEL = 'Watch the island';
/** The layer's chunk is fetched this long after Home mounts (the world and Home's own art come first). */
const PREFETCH_MS = 5000;

const layer = lazyModule(() => import('./WatchLayer'));

function Layer() {
  const mod = layer.use();
  const watching = useWatch((s) => s.watching);
  useEffect(() => {
    if (watching) void layer.load().then((m) => !m && setWatching(false));
  }, [watching]);
  return mod ? <mod.WatchLayer lines={usePetLineStore} /> : null;
}

/** A little telescope on its stand (decorative: the button carries the name). */
function TelescopeIcon() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {/* the tube, its lens rim at the front and the eyepiece at the back, on a little tripod */}
      <path d="M5.2 13.1 16.6 6.6l1.8 3.6L6.6 15.9Z" fill="currentColor" fillOpacity={0.22} />
      <path d="m19.2 4.5 1.9 3.8M3.9 14.6l-1.3.7" />
      <path d="M11.6 13.6 8.6 20.4M11.6 13.6l3 6.8" />
    </svg>
  );
}

export function WatchButton() {
  const unlocked = useUnlocked('watch');
  const watching = useWatch((s) => s.watching);
  const [fetch, setFetch] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setFetch(true), PREFETCH_MS);
    return () => window.clearTimeout(t);
  }, []);
  const enter = () => {
    sound.play('ui_tap_soft');
    haptic('light');
    setFetch(true);
    void layer.load().then((m) => m && setWatching(true));
  };
  return (
    <>
      {unlocked && (
        <button
          id={WATCH_BUTTON_ID}
          type="button"
          aria-label={LABEL}
          title={LABEL}
          onClick={enter}
          onPointerEnter={() => setFetch(true)}
          onFocus={() => setFetch(true)}
          className="glass pointer-events-auto grid size-11 shrink-0 place-items-center rounded-full text-[#1d6b70] transition active:scale-90 dark:text-[#9be3da] hc:text-ink"
        >
          <TelescopeIcon />
        </button>
      )}
      {((unlocked && fetch) || watching) && <Layer />}
    </>
  );
}
