/**
 * The phone app's web build (Capacitor, `npm run build:native` → `dist-native/`, the `webDir` in
 * capacitor.config.ts). It is the web build (vite.config.ts, unchanged) without the parts that only make sense in a
 * browser:
 * - no service worker and no web manifest (vite-plugin-pwa): inside the app the files ship with the app itself, and a
 *   service worker would keep serving old files after an app update;
 * - no calendar files (`/reminders/*.ics`): the app sends its own hellos (src/native/reminders).
 * Everything else, including every chunk, is the same code; native parts load only behind `isNativeApp()`.
 */
import type { PluginOption, UserConfig } from 'vite';
import base from './vite.config';

const BROWSER_ONLY = /^(vite-plugin-pwa|tc-reminder-files)/;

function named(p: unknown): p is { name: string } {
  return typeof p === 'object' && p !== null && 'name' in p && typeof (p as { name: unknown }).name === 'string';
}

const flat = (list: PluginOption[]): PluginOption[] => list.flatMap((p) => (Array.isArray(p) ? flat(p) : [p]));

const config: UserConfig = {
  ...base,
  plugins: flat(base.plugins ?? []).filter((p) => !(named(p) && BROWSER_ONLY.test(p.name))),
  build: { ...base.build, outDir: 'dist-native', emptyOutDir: true },
};

export default config;
