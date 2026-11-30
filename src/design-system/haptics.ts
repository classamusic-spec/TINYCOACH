import { useSettings } from '@/stores/settingsStore';

export type HapticKind = 'light' | 'medium' | 'success' | 'celebrate';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 16,
  success: [10, 40, 18],
  celebrate: [12, 50, 12, 50, 30],
};

/**
 * Haptics adapter. Web uses the Vibration API where available (Android);
 * a Capacitor Haptics adapter replaces this on native builds.
 */
export function haptic(kind: HapticKind = 'light'): void {
  if (!useSettings.getState().haptics) return;
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  // Browsers block (and log) vibration before the person has tapped anything; moments that arrive on their
  // own (a trip story on open) stay quiet until then.
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    /* unsupported */
  }
}
