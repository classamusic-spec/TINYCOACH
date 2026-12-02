/**
 * Calm mode — the shared interface (calm batch). Two preferences in Settings (`settings.calm`, settings v4):
 *
 * - **Low stimulation** (`lowStim`): softer colours, about a third of the particles (motes, petals, sparkles,
 *   confetti), no camera sway or shake, no flashes, quieter and shorter celebration sounds, smaller celebrations.
 *   Every feature honours it in its own effects (read `useCalm().lowStim`, or `useSettings((s) => s.calm?.lowStim)`).
 * - **Fewer surprises** (`fewerSurprises`): one-time moments don't pop up by themselves; they wait behind a small
 *   Today note until the person asks ("Show me"). Gate a moment with `canSurprise(id)` (momentGate.ts).
 *
 * Preferences, never labels: nothing here names a diagnosis, and everything stays on the device.
 */
import { useSettings, type CalmPrefs } from '@/stores/settingsStore';

export type { CalmPrefs } from '@/stores/settingsStore';

/** Both off: the default, and what a save from before settings v4 loads with. */
export const CALM_OFF: Readonly<CalmPrefs> = Object.freeze({ lowStim: false, fewerSurprises: false });

/** Calm mode right now (outside React: services, the 3D world's frame loop, event handlers). */
export function calmSettings(): CalmPrefs {
  return useSettings.getState().calm ?? CALM_OFF;
}

/** Calm mode, live (re-renders when either switch changes). */
export function useCalm(): CalmPrefs {
  return useSettings((s) => s.calm) ?? CALM_OFF;
}
