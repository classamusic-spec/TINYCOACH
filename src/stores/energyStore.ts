/**
 * The day's energy (batch b7, shared contract; the energy track owns the store, its persistence and the UI). One plain
 * answer per day — low, okay or good — that shapes the day: on a low day the tiny version of each task is the task.
 * Private, on this device, never a score.
 *
 * Contract (other tracks rely on these names): `Energy`; `useEnergy` with `days` and `setEnergy(day, energy | null)`;
 * `energyOn(day)`. The placeholder below keeps answers in memory only until the energy track adds persistence
 * (persistRegistry, normalize, erase and backup).
 */
import { create } from 'zustand';
import type { DateKey } from '@/utils/time';

export type Energy = 'low' | 'okay' | 'good';

export interface EnergyState {
  days: Record<DateKey, Energy>;
  setEnergy: (day: DateKey, energy: Energy | null) => void;
}

export const useEnergy = create<EnergyState>()((set) => ({
  days: {},
  setEnergy: (day, energy) =>
    set((s) => {
      const days = { ...s.days };
      if (energy) days[day] = energy;
      else delete days[day];
      return { days };
    }),
}));

/** The answer for a day, or null when there isn't one (not asked yet, or skipped). */
export function energyOn(day: DateKey): Energy | null {
  return useEnergy.getState().days[day] ?? null;
}
