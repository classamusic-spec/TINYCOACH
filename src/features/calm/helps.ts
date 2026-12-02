/**
 * Onboarding's "What helps you?" step (calm batch), as pure rules: the seven choices, which start picked (what is
 * already set), and the settings a set of picks means. Each choice is a preference, never a label.
 *
 * - Fewer surprises / Calm visuals → `settings.calm` (fewerSurprises / lowStim);
 * - One thing at a time → `settings.experience` ('simplified' or 'standard');
 * - Quiet sounds → a lower volume and no background music (unpicking it puts the usual sound back);
 * - Reminders help me → `settings.notifications.enabled` (the calendar offer and future reminders);
 * - Short steps / Timers help me → `tc.prefs.v1` (stores/prefsStore.ts), for steps and timers to read.
 */
import type { CalmPrefs, Experience, SoundPrefs } from '@/stores/settingsStore';

export type HelpId = 'fewer-surprises' | 'calm-visuals' | 'short-steps' | 'timers' | 'reminders' | 'quiet-sounds' | 'one-thing';

export const HELPS: readonly { id: HelpId; label: string; body: string }[] = [
  { id: 'fewer-surprises', label: 'Fewer surprises', body: 'New things wait until you tap to see them.' },
  { id: 'calm-visuals', label: 'Calm visuals', body: 'Softer colours. Fewer sparkles. No flashing.' },
  { id: 'short-steps', label: 'Short steps', body: 'Start with the smallest version of a step.' },
  { id: 'timers', label: 'Timers help me', body: 'Offer a timer next to steps.' },
  { id: 'reminders', label: 'Reminders help me', body: 'Offer a daily reminder in your calendar.' },
  { id: 'quiet-sounds', label: 'Quiet sounds', body: 'Lower volume. No background music.' },
  { id: 'one-thing', label: 'One thing at a time', body: 'Today shows one step at a time.' },
];

export const HELPS_COPY = {
  kicker: 'Optional',
  title: 'What helps you?',
  hint: 'Pick any that fit. You can change these anytime in Settings.',
  skip: 'Skip',
  next: 'Continue',
  replay: 'In a look back, your choices here aren’t saved.',
} as const;

/** "Quiet sounds": the volume at most this, and no background music. */
export const QUIET_MASTER = 0.4;
/** Unpicking "Quiet sounds" puts the usual sound back. */
export const USUAL_MASTER = 0.8;

/** Everything the step reads and sets. */
export interface HelpsState {
  calm: CalmPrefs;
  experience: Experience;
  sound: Pick<SoundPrefs, 'master' | 'ambient'>;
  remindersOn: boolean;
  shortSteps: boolean;
  timers: boolean;
}

const isQuiet = (s: HelpsState['sound']) => s.master <= QUIET_MASTER && !s.ambient;

/** The chips that start picked: what is set right now (Back to this step shows the choices as they are). */
export function helpsFrom(s: HelpsState): HelpId[] {
  const on: Record<HelpId, boolean> = {
    'fewer-surprises': s.calm.fewerSurprises,
    'calm-visuals': s.calm.lowStim,
    'short-steps': s.shortSteps,
    timers: s.timers,
    reminders: s.remindersOn,
    'quiet-sounds': isQuiet(s.sound),
    'one-thing': s.experience === 'simplified',
  };
  return HELPS.map((h) => h.id).filter((id) => on[id]);
}

/**
 * What a set of picks means: each choice on when picked and off when not. Sound changes only when its chip changed
 * (quiet → the usual sound; usual → quiet), so a volume the person tuned themselves is never touched by accident.
 */
export function helpsPatch(picked: readonly HelpId[], before: HelpsState): HelpsState {
  const has = (id: HelpId) => picked.includes(id);
  const wasQuiet = isQuiet(before.sound);
  const sound = has('quiet-sounds') === wasQuiet ? before.sound : has('quiet-sounds') ? { master: Math.min(before.sound.master, QUIET_MASTER), ambient: false } : { master: USUAL_MASTER, ambient: true };
  return {
    calm: { lowStim: has('calm-visuals'), fewerSurprises: has('fewer-surprises') },
    experience: has('one-thing') ? 'simplified' : 'standard',
    sound,
    remindersOn: has('reminders'),
    shortSteps: has('short-steps'),
    timers: has('timers'),
  };
}
