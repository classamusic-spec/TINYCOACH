/**
 * Mirrors persisted settings onto <html> data-attributes and the sound
 * engine, so CSS variants (dark/hc/reduced) and audio react instantly.
 * "Auto" theme and motion follow the OS live: switching Dark mode or Reduce motion in the system settings
 * applies at once, without a reload.
 */
import { useEffect, useState } from 'react';
import { useSettings, prefersReducedMotion } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { SOUND_CATEGORIES } from '@/sound/soundEvents';
import { dayPartForHour, localHour } from '@/utils/time';

/** Whether an OS media query matches right now, kept live. */
function useSystemPref(query: string): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const fn = () => setOn(mq.matches);
    fn();
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, [query]);
  return on;
}

export function SettingsSync() {
  const theme = useSettings((s) => s.theme);
  const highContrast = useSettings((s) => s.highContrast);
  const textScale = useSettings((s) => s.textScale);
  const motion = useSettings((s) => s.motion);
  const soundPrefs = useSettings((s) => s.sound);
  const timeZone = useSettings((s) => s.timeZone);
  // calm: low stimulation (features/calm) — `data-calm` for CSS and DOM effects, quieter celebrations in the engine
  const lowStim = useSettings((s) => s.calm?.lowStim ?? false);
  const systemDark = useSystemPref('(prefers-color-scheme: dark)');
  // Read by prefersReducedMotion('system') below; listed as a dependency so an OS change re-applies it.
  const systemReduce = useSystemPref('(prefers-reduced-motion: reduce)');

  useEffect(() => {
    const root = document.documentElement;
    const dark = theme === 'dark' || (theme === 'system' && systemDark);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.contrast = highContrast ? 'high' : 'normal';
    root.dataset.motion = prefersReducedMotion(motion) ? 'reduced' : 'full';
    root.style.setProperty('--tc-text-scale', String(textScale));
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', dark ? '#0e1913' : '#fff8ec');
  }, [theme, highContrast, textScale, motion, systemDark, systemReduce]);

  useEffect(() => {
    sound.setMuted(soundPrefs.muted);
    sound.setMasterVolume(soundPrefs.master);
    for (const c of SOUND_CATEGORIES) sound.setCategoryVolume(c, soundPrefs.categories[c]);
    sound.setVoiceEnabled(soundPrefs.voice);
    sound.setAmbientEnabled(soundPrefs.ambient);
  }, [soundPrefs]);

  useEffect(() => {
    document.documentElement.dataset.calm = lowStim ? 'low' : 'off';
    sound.setLowStim(lowStim);
  }, [lowStim]);

  useEffect(() => {
    const tick = () => sound.setDayPart(dayPartForHour(localHour(new Date(), timeZone)));
    tick();
    const t = window.setInterval(tick, 60_000);
    return () => window.clearInterval(t);
  }, [timeZone]);

  return null;
}
