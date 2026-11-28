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
  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    /* unsupported */
  }
}
