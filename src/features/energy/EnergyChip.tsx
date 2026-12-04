/**
 * Today's header chip (batch b7, energy): where the day's energy shows, and changes, in Today's header (TodayPanel and
 * SimplifiedToday). Shown once the question is part of the days (from the day after this device first knew it), or
 * when today has an answer. The chip itself loads in its own small chunk (EnergyChipButton.tsx); this slot holds the
 * line's height meanwhile, so nothing moves when it lands.
 */
import { lazyModule } from '@/design-system/stickers/lazyModule';
import { useEnergy } from '@/stores/energyStore';
import type { DateKey } from '@/utils/time';

const chip = lazyModule(() => import('./EnergyChipButton'));

function Loaded({ day, className }: { day: DateKey; className?: string }) {
  const m = chip.use();
  return m ? <m.EnergyChipButton day={day} className={className} /> : <span className="block h-[26px]" aria-hidden />;
}

export function EnergyChip({ day, className }: { day: DateKey; className?: string }) {
  const shown = useEnergy((s) => !!s.days[day] || (s.since !== null && s.since < day));
  return shown ? <Loaded day={day} className={className} /> : null;
}
