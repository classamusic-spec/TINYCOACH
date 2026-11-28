/**
 * Toddler audio helpers. All sound goes through the shared engine (which is
 * in 'toddler' mode while Little Sprouts is mounted). Speech uses on-device
 * voices only (sound.speak skips network voices) and only when a grown-up
 * enabled spoken instructions.
 */
import { useCallback } from 'react';
import { sound, type PlayOptions } from '@/sound/soundEngine';
import { SOUND_MANIFEST } from '@/sound/soundManifest';
import type { SoundEventKey } from '@/sound/soundEvents';
import { useLittleSprouts } from '../local-storage/toddlerStore';

export type ToddlerVoiceKey = 'toddler_voice_welcome' | 'toddler_voice_try_again' | 'toddler_voice_great_job' | 'toddler_voice_goodbye';

export function speakIfAllowed(text: string): boolean {
  if (!useLittleSprouts.getState().parent.voice) return false;
  return sound.speak(text, { rate: 0.9, pitch: 1.12 });
}

/** Plays an approved voice line (or its gentle non-voice fallback). */
export function sayLine(key: ToddlerVoiceKey): void {
  const entry = SOUND_MANIFEST[key];
  if (entry.voiceLine && speakIfAllowed(entry.voiceLine)) return;
  if (entry.fallbackKey) sound.play(entry.fallbackKey, { force: true });
}

export function sfx(key: SoundEventKey, opts?: PlayOptions): void {
  sound.play(key, opts);
}

export function stopSpeech(): void {
  if (typeof speechSynthesis !== 'undefined') {
    try {
      speechSynthesis.cancel();
    } catch {
      /* unsupported */
    }
  }
}

export function useToddlerVoice() {
  const voice = useLittleSprouts((s) => s.parent.voice);
  const say = useCallback((text: string) => (voice ? speakIfAllowed(text) : false), [voice]);
  return { voice, say };
}
