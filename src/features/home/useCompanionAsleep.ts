import { useEffect, useState } from 'react';
import { companionAsleep } from '@/game/rules/care';
import { usePet } from '@/stores/petStore';
import { useSettings } from '@/stores/settingsStore';
import { localHour } from '@/utils/time';

/** UI view of `companionAsleep` (tucked in, or napping through bedtime), re-checked every minute. */
export function useCompanionAsleep(): boolean {
  const asleep = usePet((s) => s.asleep);
  const wokeAt = usePet((s) => s.wokeAt);
  const bedtimeHour = useSettings((s) => s.bedtimeHour);
  const wakeHour = useSettings((s) => s.wakeHour);
  const timeZone = useSettings((s) => s.timeZone);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return companionAsleep({ asleep, wokeAt }, { bedtimeHour, wakeHour }, localHour(new Date(now), timeZone), Math.max(now, wokeAt));
}
