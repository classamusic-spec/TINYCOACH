import { useSettings } from '@/stores/settingsStore';

export type HapticKind = 'light' | 'medium' | 'success' | 'celebrate';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 8,
  medium: 16,
  success: [10, 40, 18],
  celebrate: [12, 50, 12, 50, 30],
};

// native (b4): the phone app plays haptics through @capacitor/haptics (src/native/haptics.ts sets this); null in a browser.
let nativeHaptic: ((kind: HapticKind) => void) | null = null;

/** native (b4): route haptics to the phone's own engine (null puts the Vibration API back). */
export function setNativeHaptics(fn: ((kind: HapticKind) => void) | null): void {
  nativeHaptic = fn;
}

/**
 * Haptics adapter. Web uses the Vibration API where available (Android);
 * the phone app uses Capacitor Haptics (`setNativeHaptics`).
 */
export function haptic(kind: HapticKind = 'light'): void {
  if (!useSettings.getState().haptics) return;
  if (!nativeHaptic && (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function')) return;
  // Browsers block (and log) vibration before the person has tapped anything; moments that arrive on their
  // own (a trip story on open) stay quiet until then.
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (activation && !activation.hasBeenActive) return;
  if (nativeHaptic) {
    nativeHaptic(kind);
    return;
  }
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    /* unsupported */
  }
}
