/**
 * The phone app's own overlay, mounted by features/safety/SafetyLayer.tsx behind `isNativeApp()` (a lazy chunk the
 * web never loads): today, the restore offer when a new install finds an automatic backup.
 */
import { RestoreOffer } from './backup/RestoreOffer';

export default function NativeLayer() {
  return <RestoreOffer />;
}
