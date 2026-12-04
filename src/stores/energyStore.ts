/**
 * The day's energy (`tc.energy.v1`, batch b7; the energy track owns the store, its persistence and the UI). One plain
 * answer per day — low, okay or good — to "How’s your energy today?": Home asks once, on the first calm open of a day
 * (features/energy/EnergyMoment.tsx), and Today's header chip changes it any time (features/energy/EnergyChip.tsx).
 * It shapes the day: on a low day the tiny version of each task is the task (features/energy/rules.ts), "Pick one for
 * me" picks tiny ones first and Mallow takes it slow; a good day brings one gentle offer. Private, on this device,
 * never a score: the mood journal and the monthly recap say it plainly.
 *
 * Kept: the answers of the last `ENERGY_KEEP_DAYS` days (older ones drop off as new ones come), the last day the
 * question came (never twice a day), the first day this device knew the question (it starts the day after, so a first
 * day — or the day the app updates — stays quiet) and the last day of a good day's offer (one a day, never more).
 * Erased with everything else (every `tc.*` key), shared across tabs, backed up, restored and exported like the other
 * stores (stores/persistRegistry.ts). Saves from before b7 have no key: they load empty.
 *
 * Contract (other tracks rely on these names): `Energy`; `useEnergy` with `days` and `setEnergy(day, energy | null)`;
 * `energyOn(day)`.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { dayKey, dict, rec, simpleSpec } from '@/stores/shape';
import { addDays, type DateKey } from '@/utils/time';

export const ENERGY_STORE_KEY = 'tc.energy.v1';

/** How many days of answers are kept (counted back from the newest answer). */
export const ENERGY_KEEP_DAYS = 120;

export type Energy = 'low' | 'okay' | 'good';
export const isEnergy = (v: unknown): v is Energy => v === 'low' || v === 'okay' || v === 'good';

export interface EnergyData {
  /** Each day's answer (local day keys), the last `ENERGY_KEEP_DAYS` days. */
  days: Record<DateKey, Energy>;
  /** The last day the question came by itself (answered or skipped): it never comes twice a day. */
  asked: DateKey | null;
  /** The first day this device knew the question: it comes from the day after. */
  since: DateKey | null;
  /** The last day a good day's one offer was made. */
  offered: DateKey | null;
}

/**
 * The store (first load: Today reads it). Its other writes — an answer, the day asked, the first day, the offer —
 * live with the lazy card and moment (features/energy/actions.ts).
 */
export interface EnergyState extends EnergyData {
  /** Set (or, with null, clear) a day's answer. */
  setEnergy: (day: DateKey, energy: Energy | null) => void;
  reset: () => void;
}

export const emptyEnergy = (): EnergyData => ({ days: {}, asked: null, since: null, offered: null });

/** Only the last `ENERGY_KEEP_DAYS` days, counted back from the newest answer (the same object when nothing drops). */
export function keepRecent(days: Record<DateKey, Energy>): Record<DateKey, Energy> {
  const keys = Object.keys(days).sort();
  const newest = keys[keys.length - 1];
  if (!newest) return days;
  const from = addDays(newest, -(ENERGY_KEEP_DAYS - 1));
  if (keys[0]! >= from) return days;
  const out: Record<DateKey, Energy> = {};
  for (const k of keys) if (k >= from) out[k] = days[k]!;
  return out;
}

/** Whatever is in storage (or a restored backup) → a well-formed record: real day keys and known answers only. */
export function normalizeEnergy(raw: unknown): EnergyData {
  const r = rec(raw);
  const days = keepRecent(dict(r.days, (v, k) => (dayKey(k) && isEnergy(v) ? v : null)));
  return { days, asked: dayKey(r.asked), since: dayKey(r.since), offered: dayKey(r.offered) };
}

export const ENERGY_PERSIST = simpleSpec(ENERGY_STORE_KEY, 1, normalizeEnergy);

export const useEnergy = create<EnergyState>()(
  persist(
    (set, get) => ({
      ...emptyEnergy(),
      setEnergy: (day, energy) => {
        if (!dayKey(day) || (energy !== null && !isEnergy(energy))) return;
        const before = get().days;
        if ((before[day] ?? null) === energy) return;
        const days = { ...before };
        if (energy) days[day] = energy;
        else delete days[day];
        set({ days: keepRecent(days) });
      },
      reset: () => set(emptyEnergy()),
    }),
    {
      name: ENERGY_PERSIST.name,
      version: ENERGY_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s): EnergyData => ({ days: s.days, asked: s.asked, since: s.since, offered: s.offered }),
      migrate: (persisted, version) => ENERGY_PERSIST.migrate(persisted, version) as EnergyState,
      merge: (persisted, current) => ({ ...current, ...normalizeEnergy(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useEnergy);

/** The answer for a day, or null when there isn't one (not asked yet, or skipped). */
export function energyOn(day: DateKey): Energy | null {
  return useEnergy.getState().days[day] ?? null;
}

/** React: the answer for a day (null: none). */
export function useEnergyOn(day: DateKey): Energy | null {
  return useEnergy((s) => s.days[day] ?? null);
}
