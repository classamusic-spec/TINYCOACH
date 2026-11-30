/**
 * App lifecycle (installed once from main.tsx). Small checks when the app starts, when it comes back into view,
 * and once a minute while it's visible (a new day can begin with the app open):
 *
 * - the device's time zone is read again, unless the person picked one (settingsStore);
 * - an onboarded companion that isn't hatched (its saved progress was lost or unreadable) hatches, instead of
 *   staying a seed forever;
 * - a focus session whose time ran out while Focus wasn't open is credited to the moment it ended (the Focus
 *   screen does it itself while open);
 * - writes that didn't fit are tried again;
 * - today counts as an active day (presence.ts), and a mounted Home is told to look again.
 */
import { retryPendingWrites } from '@/stores/safeStorage';
import { refreshDeviceTimeZone, useSettings, effectiveTimeZone } from '@/stores/settingsStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { dateKey } from '@/utils/time';
import { settleFocus } from './focusService';
import { noteWake, touchActiveDay } from './presence';

export interface LifecycleOptions {
  now?: () => Date;
  pathname?: () => string;
  visible?: () => boolean;
  /** How often to look for a new day while visible (ms). */
  tickMs?: number;
}

/** Onboarded but not hatched (lost or unreadable progress): hatch, so the companion isn't a seed forever. */
export function hatchIfOnboarded(): boolean {
  if (!useProfile.getState().onboarded || useProgress.getState().hatched) return false;
  useProgress.getState().hatch();
  return true;
}

let uninstall: (() => void) | null = null;

/** Start the checks (main.tsx). Safe to call again. */
export function installLifecycle(options: LifecycleOptions = {}): () => void {
  if (uninstall) return uninstall;
  const now = options.now ?? (() => new Date());
  const pathname = options.pathname ?? (() => window.location.pathname);
  const visible = options.visible ?? (() => document.visibilityState === 'visible');
  let lastDay = '';

  const check = (wake: boolean) => {
    const at = now();
    try {
      refreshDeviceTimeZone();
      hatchIfOnboarded();
      // The Focus screen completes its own timer (and shows the result card).
      if (!pathname().startsWith('/focus')) settleFocus(at.getTime());
      retryPendingWrites();
      touchActiveDay(at);
    } catch (err) {
      console.error('[lifecycle] check failed', err);
    }
    const s = useSettings.getState();
    const day = dateKey(at, effectiveTimeZone(s), s.dayStartHour);
    if (wake || day !== lastDay) noteWake();
    lastDay = day;
  };

  check(true);
  const onShow = () => {
    if (visible()) check(true);
    // Going away: one last try at anything that didn't fit (space may have been freed meanwhile).
    else retryPendingWrites();
  };
  const onHide = () => retryPendingWrites();
  document.addEventListener('visibilitychange', onShow);
  window.addEventListener('pageshow', onShow);
  window.addEventListener('pagehide', onHide);
  const timer = window.setInterval(() => {
    if (visible()) check(false);
  }, options.tickMs ?? 60_000);

  uninstall = () => {
    document.removeEventListener('visibilitychange', onShow);
    window.removeEventListener('pageshow', onShow);
    window.removeEventListener('pagehide', onHide);
    window.clearInterval(timer);
    uninstall = null;
  };
  return uninstall;
}
