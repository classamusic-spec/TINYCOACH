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
  return mod ? <mod.WatchLayer /> : null;
}

/** A little telescope on its stand (decorative: the button carries the name). */
function TelescopeIcon() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M4.3 12.7 17.4 5.4l2.3 4.8L5.7 15.7Z" fill="currentColor" fillOpacity={0.22} />
      <path d="m15.5 6.5 2.2 4.6" />
      <path d="M12 13.4 8.7 20.6M12 13.4l3.3 7.2" />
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
