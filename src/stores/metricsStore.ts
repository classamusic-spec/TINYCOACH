/**
 * Loop-health ledger — on-device only, key `tc.metrics.v1`.
 *
 * Facts, never content: per local day key a handful of counts and yes/no flags, one install record and a few
 * milestone days. No habit titles or categories, no mood values, no notes, no names, no IDs, no clock times, no
 * network. Little Sprouts never writes here. The only writer is the passive listener set in
 * `game/services/loopMetrics.ts`; the studio's Loop health tab reads it. See docs/legal/data-retention.md.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DateKey } from '@/utils/time';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { simpleSpec } from '@/stores/shape';

export const METRICS_STORE_KEY = 'tc.metrics.v1';

export type PlatformFamily = 'ios' | 'android' | 'desktop' | 'other';
export type DisplayMode = 'standalone' | 'browser';
/** How day 0 was set: the ledger saw the companion hatch, or it was already hatched when the ledger began. */
export type DayZeroSource = 'hatch' | 'ledger-start';
export type FirstStepBucket = 'same-session' | 'same-day' | 'later';
export type RetentionKey = 'd1' | 'd7' | 'd30';

export interface InstallRecord {
  /** First day this ledger existed on the device. */
  since: DateKey;
  /** Day 0 for D1/D7/D30: the hatch day (null until the companion hatches). */
  hatchDay: DateKey | null;
  hatchSource: DayZeroSource | null;
  /** 'standalone' once the app has been opened as an installed PWA at least once. */
  display: DisplayMode;
  platform: PlatformFamily;
}

/** One compact record per local day (kept 120 days). Counts and yes/no only. */
export interface DayRecord {
  opened: boolean;
  sessions: number;
  steps: number;
  lowEnergySteps: number;
  sunbeamFilled: boolean;
  mood: boolean;
  focusSessions: number;
  careActions: number;
  restDay: boolean;
  postcards: number;
  /** Sessions started between 23:00 and 05:00 local time. */
  bedtimeOpens: number;
  levelUps: number;
  /** A trip or dream story was waiting when the app opened. */
  storyAtOpen: boolean;
  /** The Week in bloom card showed. */
  weekCard: boolean;
  /** A welcome back (wave and line) or a fresh start showed. */
  welcomeBack: boolean;
  freshStart: boolean;
  /** Things met for the first time: a postcard, a visitor, a pressed flower, a collection completed, an anniversary. */
  firstTimes: number;
}

export interface Milestones {
  firstStepDay: DateKey | null;
  /** Time from hatch to the first step; null when the ledger did not see the hatch. */
  firstStepBucket: FirstStepBucket | null;
  demoUsed: boolean;
  /** Stage index → first day that form was reached. */
  formDays: Record<string, DateKey>;
  firstFullSunbeamDay: DateKey | null;
  /** D1/D7/D30 outcomes, frozen once that day is over so pruning old days never loses them. */
  retained: Partial<Record<RetentionKey, boolean>>;
  /** First day a calendar reminder was added (Settings or the Today card). */
  reminderAddedDay: DateKey | null;
  /** How many visits showed the Today reminder card (it shows on at most three days). */
  reminderCardShows: number;
}

export interface MetricsLedger {
  install: InstallRecord | null;
  days: Record<DateKey, DayRecord>;
  milestones: Milestones;
}

export interface MetricsState extends MetricsLedger {
  /** Replace the ledger with `fn(ledger)`. Returning the same objects writes nothing. */
  update: (fn: (ledger: MetricsLedger) => MetricsLedger) => void;
  reset: () => void;
}

export const emptyDay = (): DayRecord => ({
  opened: false,
  sessions: 0,
  steps: 0,
  lowEnergySteps: 0,
  sunbeamFilled: false,
  mood: false,
  focusSessions: 0,
  careActions: 0,
  restDay: false,
  postcards: 0,
  bedtimeOpens: 0,
  levelUps: 0,
  storyAtOpen: false,
  weekCard: false,
  welcomeBack: false,
  freshStart: false,
  firstTimes: 0,
});

export const emptyMilestones = (): Milestones => ({
  firstStepDay: null,
  firstStepBucket: null,
  demoUsed: false,
  formDays: {},
  firstFullSunbeamDay: null,
  retained: {},
  reminderAddedDay: null,
  reminderCardShows: 0,
});

export const emptyLedger = (): MetricsLedger => ({ install: null, days: {}, milestones: emptyMilestones() });

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Defensive load: unknown fields are dropped, missing ones get defaults (older or hand-edited data). */
export function normalizeLedger(raw: unknown): MetricsLedger {
  const base = emptyLedger();
  if (!isObject(raw)) return base;
  const days: Record<DateKey, DayRecord> = {};
  if (isObject(raw.days)) {
    const template = emptyDay();
    for (const [key, rec] of Object.entries(raw.days)) {
      if (!DAY_KEY.test(key) || !isObject(rec)) continue;
      const day = emptyDay();
      for (const field of Object.keys(template) as (keyof DayRecord)[]) {
        const v = rec[field];
        if (typeof v === typeof template[field]) (day as unknown as Record<string, unknown>)[field] = v;
      }
      days[key] = day;
    }
  }
  const m = isObject(raw.milestones) ? raw.milestones : {};
  const day = (v: unknown): DateKey | null => (typeof v === 'string' && DAY_KEY.test(v) ? v : null);
  const formDays: Record<string, DateKey> = {};
  if (isObject(m.formDays)) {
    for (const [stage, d] of Object.entries(m.formDays)) if (/^\d+$/.test(stage) && day(d)) formDays[stage] = d as DateKey;
  }
  const retained: Milestones['retained'] = {};
  const rawRetained = isObject(m.retained) ? m.retained : {};
  for (const k of ['d1', 'd7', 'd30'] as const) {
    const v = rawRetained[k];
    if (typeof v === 'boolean') retained[k] = v;
  }
  const bucket = m.firstStepBucket;
  const install = isObject(raw.install) && day(raw.install.since) ? raw.install : null;
  return {
    install: install
      ? {
          since: install.since as DateKey,
          hatchDay: day(install.hatchDay),
          hatchSource: install.hatchSource === 'hatch' || install.hatchSource === 'ledger-start' ? install.hatchSource : null,
          display: install.display === 'standalone' ? 'standalone' : 'browser',
          platform: (['ios', 'android', 'desktop'] as const).find((p) => p === install.platform) ?? 'other',
        }
      : null,
    days,
    milestones: {
      firstStepDay: day(m.firstStepDay),
      firstStepBucket: bucket === 'same-session' || bucket === 'same-day' || bucket === 'later' ? bucket : null,
      demoUsed: m.demoUsed === true,
      formDays,
      firstFullSunbeamDay: day(m.firstFullSunbeamDay),
      retained,
      reminderAddedDay: day(m.reminderAddedDay),
      reminderCardShows: Number.isFinite(m.reminderCardShows) && (m.reminderCardShows as number) > 0 ? Math.floor(m.reminderCardShows as number) : 0,
    },
  };
}

export const METRICS_PERSIST = simpleSpec(METRICS_STORE_KEY, 1, normalizeLedger);

export const useMetrics = create<MetricsState>()(
  persist(
    (set, get) => ({
      ...emptyLedger(),

      update: (fn) => {
        const s = get();
        const next = fn({ install: s.install, days: s.days, milestones: s.milestones });
        if (next.install === s.install && next.days === s.days && next.milestones === s.milestones) return;
        set({ install: next.install, days: next.days, milestones: next.milestones });
      },

      reset: () => set(emptyLedger()),
    }),
    {
      name: METRICS_STORE_KEY,
      version: 1,
      storage: safeJSONStorage(),
      partialize: (s) => ({ install: s.install, days: s.days, milestones: s.milestones }),
      migrate: (persisted, version) => METRICS_PERSIST.migrate(persisted, version),
      merge: (persisted, current) => ({ ...current, ...normalizeLedger(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useMetrics);
