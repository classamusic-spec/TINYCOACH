/**
 * Small shared bits of Today's helpers (focus batch): the companion's lines (never over another line that is still
 * showing, never in Little Sprouts) and the helpers' sounds, softer and shorter in Calm mode's low stimulation.
 * Sounds go through the sound engine, so mute and the volume settings always apply.
 */
import { usePetLineStore } from '@/features/home/ThoughtBubble';
import { focusLine, type FocusLineKind } from '@/features/home/lines/focus';
import { littleSproutsActive } from '@/game/services/loopMetrics';
import { sound } from '@/sound/soundEngine';
import { prefersReducedMotion, useSettings } from '@/stores/settingsStore';
import { lowStimNow } from './toolActions';

/** Say a line once nothing else (a reply, a moment) is still showing; idle chatter can be replaced. */
export function sayWhenFree(text: string, tries = 0): void {
  if (typeof window === 'undefined' || littleSproutsActive(window.location.pathname)) return;
  const line = usePetLineStore.getState();
  if (line.text && !line.ambient && tries < 40) {
    window.setTimeout(() => sayWhenFree(text, tries + 1), 250);
    return;
  }
  line.say(text);
}

export const sayFocusLine = (kind: FocusLineKind) => sayWhenFree(focusLine(kind));

/** Reduced motion (Settings, or the OS on "Auto") or Calm mode's low stimulation: no bounces, no drum-roll. */
export const quietMotionNow = () => prefersReducedMotion(useSettings.getState().motion) || lowStimNow();
/** The same, live: the helpers' sheets slide in, or only fade (reduced motion and low stimulation). */
export const useQuietMotion = () =>
  useSettings((s) => prefersReducedMotion(s.motion) || ((s as { calm?: { lowStim?: boolean } }).calm?.lowStim ?? false));

export type ToolSound = 'roll' | 'reveal' | 'headsUp' | 'end' | 'tick' | 'untick' | 'add' | 'letGo';

/** The helpers' sounds. Low stimulation: softer, shorter ones (and no drum-roll at all). */
export function toolSound(kind: ToolSound): void {
  const low = lowStimNow();
  switch (kind) {
    case 'roll':
      if (!low) sound.play('ui_tap_soft', { volume: 0.6 });
      return;
    case 'reveal':
      sound.play(low ? 'ui_toggle_on' : 'ui_tap_confirm', { volume: low ? 0.5 : 0.8 });
      return;
    case 'headsUp':
      sound.play(low ? 'ui_toggle_on' : 'notif_daily_checkin', { volume: low ? 0.5 : 0.7 });
      return;
    case 'end':
      sound.play(low ? 'success_soft_chime' : 'focus_complete', { volume: low ? 0.45 : 0.8 });
      return;
    case 'tick':
      sound.play('ui_toggle_on');
      return;
    case 'untick':
      sound.play('ui_toggle_off');
      return;
    case 'add':
      sound.play(low ? 'ui_toggle_on' : 'ui_tap_confirm', { volume: low ? 0.5 : 0.7 });
      return;
    case 'letGo':
      sound.play('ui_back_soft');
      return;
  }
}

/** The start sound's volume for a quick timer (softer in low stimulation). */
export const startVolume = () => (lowStimNow() ? 0.5 : 1);
