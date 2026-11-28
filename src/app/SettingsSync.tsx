/**
 * Mirrors persisted settings onto <html> data-attributes and the sound
 * engine, so CSS variants (dark/hc/reduced) and audio react instantly.
 */
import { useEffect, useState } from 'react';
import { useSettings, prefersReducedMotion } from '@/stores/settingsStore';
import { sound } from '@/sound/soundEngine';
import { SOUND_CATEGORIES } from '@/sound/soundEvents';
import { dayPartForHour, localHour } from '@/utils/time';

function useSystemDark() {
  const [dark, setDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const fn = () => setDark(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return dark;
}

export function SettingsSync() {
  const theme = useSettings((s) => s.theme);
  const highContrast = useSettings((s) => s.highContrast);
  const textScale = useSettings((s) => s.textScale);
  const motion = useSettings((s) => s.motion);
  const soundPrefs = useSettings((s) => s.sound);
  const timeZone = useSettings((s) => s.timeZone);
  const systemDark = useSystemDark();

  useEffect(() => {
    const root = document.documentElement;
    const dark = theme === 'dark' || (theme === 'system' && systemDark);
    root.dataset.theme = dark ? 'dark' : 'light';
    root.dataset.contrast = highContrast ? 'high' : 'normal';
    root.dataset.motion = prefersReducedMotion(motion) ? 'reduced' : 'full';
    root.style.setProperty('--tc-text-scale', String(textScale));
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', dark ? '#0e1913' : '#fff8ec');
  }, [theme, highContrast, textScale, motion, systemDark]);

  useEffect(() => {
    sound.setMuted(soundPrefs.muted);
    sound.setMasterVolume(soundPrefs.master);
    for (const c of SOUND_CATEGORIES) sound.setCategoryVolume(c, soundPrefs.categories[c]);
    sound.setVoiceEnabled(soundPrefs.voice);
    sound.setAmbientEnabled(soundPrefs.ambient);
  }, [soundPrefs]);

  useEffect(() => {
    const tick = () => sound.setDayPart(dayPartForHour(localHour(new Date(), timeZone)));
    tick();
    const t = window.setInterval(tick, 60_000);
    return () => window.clearInterval(t);
  }, [timeZone]);

  return null;
}
