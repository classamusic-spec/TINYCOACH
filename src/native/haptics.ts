/**
 * Haptics in the phone app: the design system's `haptic(kind)` (which already checks Settings → Haptics) plays here
 * through @capacitor/haptics instead of the Vibration API (iPhones have none in a WebView). Calm mode's low
 * stimulation keeps them small: one soft tap at most.
 */
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { setNativeHaptics, type HapticKind } from '@/design-system';
import { useSettings } from '@/stores/settingsStore';

const quiet = (p: Promise<unknown>) => void p.catch(() => undefined);

export function playNativeHaptic(kind: HapticKind): void {
  if (useSettings.getState().calm?.lowStim) {
    quiet(Haptics.impact({ style: ImpactStyle.Light }));
    return;
  }
  switch (kind) {
    case 'light':
      quiet(Haptics.impact({ style: ImpactStyle.Light }));
      return;
    case 'medium':
      quiet(Haptics.impact({ style: ImpactStyle.Medium }));
      return;
    case 'success':
      quiet(Haptics.notification({ type: NotificationType.Success }));
      return;
    case 'celebrate':
      // One short three-tap pattern (under 0.3 s), like the web's `celebrate` vibration, never repeated.
      quiet(Haptics.impact({ style: ImpactStyle.Medium }));
      setTimeout(() => quiet(Haptics.impact({ style: ImpactStyle.Light })), 140);
      setTimeout(() => quiet(Haptics.notification({ type: NotificationType.Success })), 280);
      return;
  }
}

export function installNativeHaptics(): () => void {
  setNativeHaptics(playNativeHaptic);
  return () => setNativeHaptics(null);
}
