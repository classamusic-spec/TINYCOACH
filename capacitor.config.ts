/**
 * The iPhone and Android apps (Capacitor 8). They wrap the same web app, built without the browser-only parts
 * (`npm run build:native` → dist-native/, see vite.native.config.ts). Native code lives in src/native and loads only
 * inside the apps.
 *
 * Placeholders until the owner picks the app's name (BUILD_STATUS "Owner review" 6): the bundle id
 * `app.tinycoach.mobile` and the display name "Mallow Days". Changing them later: here, then `npx cap sync`, plus the
 * Xcode target's bundle identifier and Android's `applicationId`/`namespace` (ios/App, android/app/build.gradle).
 *
 * Run the CLI with `CI=1` (no telemetry prompt). Signing, App Store Connect and Play Console are owner steps.
 */
import type { CapacitorConfig } from '@capacitor/cli';

/** The splash's day sky (the web manifest's `background_color`): the launch screen hands straight over to it. */
const DAY_SKY = '#a9d6f6';

const config: CapacitorConfig = {
  appId: 'app.tinycoach.mobile',
  appName: 'Mallow Days',
  webDir: 'dist-native',
  backgroundColor: DAY_SKY,
  ios: {
    // The page runs edge to edge (viewport-fit=cover) and pads itself with env(safe-area-inset-*).
    contentInset: 'never',
    preferredContentMode: 'mobile',
    // Link previews would offer to open the app's own pages in Safari.
    allowsLinkPreview: false,
  },
  android: {
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      // The native launch screen stays up until the page has painted its own boot sky (src/native/nativeBoot.ts hides
      // it then), and 3 s at most if the page never starts; then it fades into the sky.
      launchShowDuration: 3000,
      launchAutoHide: true,
      launchFadeOutDuration: 250,
      backgroundColor: DAY_SKY,
      showSpinner: false,
    },
    LocalNotifications: {
      // Android: the small white status-bar icon (res/drawable-*/ic_stat_tiny_coach.png) and its tint.
      smallIcon: 'ic_stat_tiny_coach',
      iconColor: '#3f7f3a',
    },
    SystemBars: {
      // Android: older WebViews get padding, newer ones env(safe-area-inset-*); both also get --safe-area-inset-*.
      insetsHandling: 'css',
    },
  },
};

export default config;
