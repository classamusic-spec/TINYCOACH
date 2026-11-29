import { useEffect, useState } from 'react';
import { useSettings } from '@/stores/settingsStore';

/** Resolved dark mode (setting + OS preference), reactive to both. */
export function useIsDark(): boolean {
  const theme = useSettings((s) => s.theme);
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-color-scheme: dark)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mq) return;
    const fn = () => setSystemDark(mq.matches);
    mq.addEventListener('change', fn);
    return () => mq.removeEventListener('change', fn);
  }, []);
  return theme === 'dark' || (theme === 'system' && systemDark);
}
