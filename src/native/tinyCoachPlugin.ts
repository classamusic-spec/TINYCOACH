/**
 * The app's own Capacitor plugin (b7 native), in the iPhone app's target: ios/App/App/TinyCoachNativePlugin.swift,
 * registered by TinyCoachBridgeViewController. It does the few things no installed plugin does:
 * - the widget's data in the App Group the app shares with its widget (ios/App/Shared/WidgetShared.swift): the snapshot
 *   the widget shows (src/native/widget/snapshot.ts) and the check-ins made on the widget;
 * - the system share sheet for a file the person made (src/native/shareImage.ts's native path).
 *
 * Native chunk only (nativeBoot imports it). In a browser that pretends to be the app (Capacitor's custom platform,
 * used by tests/e2e/native-*.spec.ts) the web stand-in in ./tinyCoachPluginWeb.ts answers instead. Android has no
 * native side yet: every call there rejects, and the callers treat that as "nothing to do".
 */
import { registerPlugin } from '@capacitor/core';

/** A check made with the widget's button, waiting for the app to apply it. */
export interface PendingCheck {
  /** Unique per tap (one file per check in the App Group). */
  id: string;
  habitId: string;
  /** The logical day the widget showed the step for. */
  day: string;
  /** The tiny version was the step (a low-energy day). */
  tiny: boolean;
  /** When the button was tapped (epoch ms). */
  at: number;
}

export type ShareFileResult = 'shared' | 'saved' | 'cancelled' | 'failed';

export interface TinyCoachNativePlugin {
  /** Save the widget's snapshot (JSON) in the App Group and reload the widget; `null` removes it. */
  writeSnapshot(options: { json: string | null }): Promise<{ written: boolean }>;
  /** The snapshot as the widget reads it (QA). */
  readSnapshot(): Promise<{ json: string | null }>;
  /** Check-ins made on the widget that the app hasn't applied yet. */
  readPending(): Promise<{ checks: PendingCheck[] }>;
  /** Forget these check-ins (applied, or for a day that can't take them). */
  clearPending(options: { ids: string[] }): Promise<void>;
  /** Delete all data: the snapshot and every waiting check-in go, and the widget shows its empty face. */
  eraseWidget(): Promise<void>;
  /** The system share sheet for one file (`data` is base64). */
  shareFile(options: { data: string; fileName: string; mimeType: string; text?: string }): Promise<{ result: ShareFileResult }>;
}

export const TinyCoachNative = registerPlugin<TinyCoachNativePlugin>('TinyCoachNative', {
  web: () => import('./tinyCoachPluginWeb').then((m) => new m.TinyCoachNativeWeb()),
});
