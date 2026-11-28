import { useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useReducedMotion } from 'motion/react';
import { sound } from '@/sound/soundEngine';
import { useLittleSprouts } from '../local-storage/toddlerStore';
import { limitReached, mustRestNow } from './session';
import { stopSpeech } from './audio';

/** Switch the shared sound engine into toddler mode for the lifetime of Little Sprouts. */
export function useToddlerAudioMode(): void {
  useEffect(() => {
    sound.setMode('toddler');
    const adultVoice = sound.getCategoryVolume('voice');
    return () => {
      stopSpeech();
      sound.setCategoryVolume('voice', adultVoice);
      sound.setMode('adult');
    };
  }, []);
  const volume = useLittleSprouts((s) => s.parent.volume);
  useEffect(() => {
    sound.setCategoryVolume('toddler', volume);
    sound.setCategoryVolume('voice', volume);
  }, [volume]);
}

/** Counts visible play time for the active session (1s resolution). */
export function useSessionClock(): void {
  useEffect(() => {
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - last;
      last = now;
      if (typeof document !== 'undefined' && document.hidden) return;
      const s = useLittleSprouts.getState();
      if (s.session.active) s.tick(Math.min(delta, 5000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);
}

/** Sends the child to the gentle rest screen when the parent's limit is reached. */
export function useRestGuard(inActivity: boolean): boolean {
  const elapsed = useLittleSprouts((s) => s.session.elapsedMs);
  const limit = useLittleSprouts((s) => s.session.limitMin);
  const active = useLittleSprouts((s) => s.session.active);
  const navigate = useNavigate();
  const restNow = active && mustRestNow(elapsed, limit, inActivity);
  useEffect(() => {
    if (restNow) navigate('/little-sprouts/rest', { replace: true });
  }, [restNow, navigate]);
  return active && limitReached(elapsed, limit);
}

/** Parent toggle OR system/app reduced-motion preference. */
export function useToddlerReducedMotion(): boolean {
  const parent = useLittleSprouts((s) => s.parent.reducedMotion);
  const system = useReducedMotion();
  const app = typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduced';
  return parent || !!system || app;
}
