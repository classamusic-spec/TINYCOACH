/**
 * The status bar (clock, battery) stays readable over what is under it. The app runs edge to edge, so:
 * - On the island (the splash, Home, onboarding, the garden: the 3D world fills the top of the screen) the sky is under
 *   it, which follows the local hour and the place: the text is light at dusk and at night, and in the places whose
 *   sky is dark all day.
 * - On every other screen the page scrolls, so a bar in the page's own colour sits behind the clock (text never
 *   scrolls under it, as in the installed web app) and the text follows the theme.
 * Native only (the web build never loads this).
 */
import { SystemBars, SystemBarsStyle } from '@capacitor/core';
import { useStage } from '@/game/scene/stageStore';
import { usePet } from '@/stores/petStore';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';

/** Places whose sky is dark at every hour: the moonlight garden (night) and the starlight grove (a starry dusk). */
const DARK_SKY_PLACES: ReadonlySet<string> = new Set(['env-moonlight', 'env-starbloom']);

export interface BarsInput {
  /** The 3D island (or the splash's sky) fills the top of the screen. */
  onIsland: boolean;
  /** Local hour, 0–24, in the app's time zone. */
  hour: number;
  /** The companion's place (environment id). */
  place: string;
  theme: 'light' | 'dark';
}

/** The sky is dark from dusk (17:00, the splash's dusk) until dawn (05:00), or all day in a dark-sky place. */
export function skyIsDark(hour: number, place: string): boolean {
  return hour >= 17 || hour < 5 || DARK_SKY_PLACES.has(place);
}

/** Light text (`SystemBarsStyle.Dark`: "light content on a dark background") or dark text. */
export function lightStatusText({ onIsland, hour, place, theme }: BarsInput): boolean {
  return onIsland ? skyIsDark(hour, place) : theme === 'dark';
}

function current(): BarsInput {
  const stage = useStage.getState();
  const settings = useSettings.getState();
  return {
    onIsland: stage.view !== 'hidden' || stage.splashUp,
    hour: localHour(new Date(), effectiveTimeZone(settings)),
    place: usePet.getState().environment,
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  };
}

/** The bar behind the clock on scrolling screens (under dialogs and sheets, which dim it with everything else). */
function statusScrim(): HTMLElement {
  const el = document.createElement('div');
  el.id = 'tc-native-status-scrim';
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText =
    'position:fixed;left:0;right:0;top:0;height:env(safe-area-inset-top,0px);background:var(--color-bg);z-index:65;pointer-events:none;display:none';
  document.body.appendChild(el);
  return el;
}

export function installSystemBars(): () => void {
  let last: boolean | null = null;
  const scrim = statusScrim();
  const apply = () => {
    const now = current();
    scrim.style.display = now.onIsland ? 'none' : 'block';
    const light = lightStatusText(now);
    if (light === last) return;
    last = light;
    void SystemBars.setStyle({ style: light ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {
      last = null;
    });
  };
  apply();
  const watcher = new MutationObserver(apply);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const offs = [useStage.subscribe(apply), usePet.subscribe(apply), useSettings.subscribe(apply)];
  const clock = setInterval(apply, 60_000); // the sky turns at dusk and at dawn
  return () => {
    watcher.disconnect();
    offs.forEach((off) => off());
    clearInterval(clock);
    scrim.remove();
  };
}
