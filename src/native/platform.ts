/**
 * Is this the phone app (Capacitor) or a browser? The one native module that is safe to import anywhere: it reads
 * the global that the app's native bridge injects before any page script runs, and imports nothing. Everything else
 * in src/native loads with the dynamic import in main.tsx behind `isNativeApp()`, so the web build never downloads it.
 */

/** True inside the iPhone or Android app; false in every browser (installed web app included). */
export function isNativeApp(): boolean {
  try {
    return (globalThis as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.() === true;
  } catch {
    return false;
  }
}
