/** Which phone the app runs on (native chunk only; first-load code uses `isNativeApp()` from ./platform). */
import { isNativeApp } from './platform';

export type NativePlatform = 'ios' | 'android';

/** 'ios' or 'android' inside the app, null in a browser. */
export function nativePlatform(): NativePlatform | null {
  if (!isNativeApp()) return null;
  try {
    const p = (globalThis as { Capacitor?: { getPlatform?: () => string } }).Capacitor?.getPlatform?.();
    return p === 'ios' || p === 'android' ? p : null;
  } catch {
    return null;
  }
}
