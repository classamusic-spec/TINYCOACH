/**
 * Mood check-ins. One XP award per local day (key `mood:<dateKey>`); extra
 * check-ins are always welcome but don't pay again. The private note is
 * stored only in the mood store and is never emitted, logged, or granted.
 */
import { gameEvents } from '@/game/core/events';
import { MOOD_CHECKIN_DEW, MOOD_CHECKIN_XP } from '@/game/rules/economy';
import { useStage } from '@/game/scene/stageStore';
import { sound } from '@/sound/soundEngine';
import { useMood, type MoodEntry, type MoodId } from '@/stores/moodStore';
import { persistTogether } from '@/stores/safeStorage';
import { uid } from '@/utils/id';
import { grant, todayKey } from './progression';

export const LOW_MOODS: readonly MoodId[] = ['tired', 'overwhelmed', 'sad', 'anxious'];

export interface LogMoodInput {
  mood: MoodId;
  intensity?: number | null;
  note?: string;
  now?: Date;
}

export interface LogMoodResult {
  entry: MoodEntry;
  awarded: boolean;
  xp: number;
  dew: number;
}

/** A check-in and its XP are saved together (`persistTogether`). */
export function logMood(input: LogMoodInput): LogMoodResult {
  return persistTogether(() => logMoodNow(input));
}

function logMoodNow({ mood, intensity = null, note = '', now = new Date() }: LogMoodInput): LogMoodResult {
  const dateKey = todayKey(now);
  const entry: MoodEntry = {
    id: uid('mood'),
    mood,
    intensity: intensity === null ? null : Math.max(1, Math.min(5, Math.round(intensity))),
    note: note.trim().slice(0, 1000),
    dateKey,
    at: now.toISOString(),
  };
  useMood.getState().add(entry);
  const res = grant(`mood:${dateKey}`, { xp: MOOD_CHECKIN_XP, dew: MOOD_CHECKIN_DEW, reason: 'mood', dateKey });
  // Only the mood id leaves this function — never the note.
  gameEvents.emit('mood:logged', { mood });
  const low = LOW_MOODS.includes(mood);
  sound.play(low ? 'mood_soft_downbeat' : 'success_soft_chime');
  useStage.getState().trigger(low ? 'comfort' : 'happy');
  return {
    entry,
    awarded: res.awarded,
    xp: res.awarded ? MOOD_CHECKIN_XP : 0,
    dew: res.awarded ? MOOD_CHECKIN_DEW : 0,
  };
}

export function deleteMoodEntry(id: string): void {
  useMood.getState().remove(id);
}

export function exportMoodJson(): string {
  return JSON.stringify(
    { exportedAt: new Date().toISOString(), app: 'tiny-coach', kind: 'mood-history', entries: useMood.getState().entries },
    null,
    2,
  );
}
