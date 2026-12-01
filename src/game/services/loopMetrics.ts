/**
 * Loop health — a passive, on-device ledger that shows whether the daily loop works: retention (D1/D7/D30),
 * Sunbeam fill rate, steps, low-energy and rest-day use, comebacks after a break, and two wellbeing guardrails
 * (heavy daily use, late-night opens).
 *
 * Privacy rules (docs/legal/data-retention.md → "Loop health ledger"):
 * - Facts, never content. Per local day key: counts and yes/no only. Never habit titles or categories, mood
 *   values, notes, names, IDs or clock times (the clock hour only decides "bedtime open" and is not stored).
 * - Nothing leaves the device: no network, no analytics SDK. The studio's "Copy anonymous summary" puts
 *   aggregates on the clipboard only when a person taps it.
 * - Little Sprouts records nothing: every write first checks the child-session boolean and the route.
 * - Passive: listeners observe gameEvents and stores read-only; no business rules live here.
 *
 * Top: pure functions (tests/unit/loopMetrics.test.ts). Bottom: `installLoopMetrics()`, called once from main.tsx.
 */
import { gameEvents, type MomentKind } from '@/game/core/events';
import { todayKey } from '@/game/services/progression';
import { useLittleSprouts } from '@/game/toddler/local-storage/toddlerStore';
import { useExpeditions } from '@/stores/expeditionStore';
import { useHabits } from '@/stores/habitStore';
import { useProfile } from '@/stores/profileStore';
import { useProgress } from '@/stores/progressStore';
import { useSettings } from '@/stores/settingsStore';
import {
  emptyDay,
  METRICS_STORE_KEY,
  useMetrics,
  type DayRecord,
  type DayZeroSource,
  type DisplayMode,
  type FirstStepBucket,
  type InstallRecord,
  type MetricsLedger,
  type PlatformFamily,
  type RetentionKey,
} from '@/stores/metricsStore';
import { addDays, diffDays, localHour, type DateKey } from '@/utils/time';

/* ------------------------------------------------------------------ constants */

/** Per-day records older than this are pruned (install record, milestones and settled D-N outcomes stay). */
export const KEEP_DAYS = 120;
/** Rolling window for rates and guardrails. */
export const WINDOW_DAYS = 28;
export const STRIP_DAYS = 35;
/** Hidden at least this long, then visible again = a new session. A page load always starts one. */
export const SESSION_GAP_MS = 5 * 60_000;
/** A "bedtime open" is a session that starts from 23:00 up to (not including) 05:00 local time. */
export const BEDTIME_START_HOUR = 23;
export const BEDTIME_END_HOUR = 5;
/** Target share of active days that fill the Sunbeam (economy tuning band). */
export const SUNBEAM_TARGET_BAND: readonly [number, number] = [0.5, 0.8];
/** A comeback: 7–30 days in a row without opening the app, then a return. */
export const COMEBACK_MIN_GAP_DAYS = 7;
export const COMEBACK_MAX_GAP_DAYS = 30;
export const RETENTION_KEYS: readonly RetentionKey[] = ['d1', 'd7', 'd30'];
export const RETENTION_OFFSET: Record<RetentionKey, number> = { d1: 1, d7: 7, d30: 30 };
/** Provisional guardrail lines (for the team to tune): above these, look closer at heavy or late-night use. */
export const GUARDRAIL_SESSIONS_P95 = 8;
export const GUARDRAIL_BEDTIME_SHARE = 0.2;

/* --------------------------------------------------------- ledger transforms */
// Each returns the same ledger object when nothing changed, so the store skips the write.

const DAY_FIELDS = Object.keys(emptyDay()) as (keyof DayRecord)[];
const sameDay = (a: DayRecord, b: DayRecord) => DAY_FIELDS.every((f) => a[f] === b[f]);

/** Update one day's record, creating it on demand. A record left all-empty is dropped, never stored. */
export function withDay(ledger: MetricsLedger, day: DateKey, fn: (d: DayRecord) => DayRecord): MetricsLedger {
  const prev = ledger.days[day];
  const next = fn(prev ?? emptyDay());
  if (sameDay(prev ?? emptyDay(), next)) return ledger;
  if (sameDay(next, emptyDay())) {
    const { [day]: _dropped, ...rest } = ledger.days;
    void _dropped;
    return { ...ledger, days: rest };
  }
  return { ...ledger, days: { ...ledger.days, [day]: next } };
}

/** Activity proves the adult used the app that day (e.g. a session that began before midnight). */
export const touch = (d: DayRecord): DayRecord =>
  d.opened && d.sessions > 0 ? d : { ...d, opened: true, sessions: Math.max(1, d.sessions) };

export const isBedtimeHour = (hour: number): boolean => hour >= BEDTIME_START_HOUR || hour < BEDTIME_END_HOUR;

/** Create the install record on the ledger's first write. `env` is only read when it is missing. */
export function withInstall(
  ledger: MetricsLedger,
  day: DateKey,
  env: () => { hatched: boolean; display: DisplayMode; platform: PlatformFamily },
): MetricsLedger {
  if (ledger.install) return ledger;
  const { hatched, display, platform } = env();
  return {
    ...ledger,
    install: {
      since: day,
      hatchDay: hatched ? day : null,
      hatchSource: hatched ? 'ledger-start' : null,
      display,
      platform,
    },
  };
}

export function recordSessionStart(
  ledger: MetricsLedger,
  day: DateKey,
  { hour, display }: { hour: number; display: DisplayMode },
): MetricsLedger {
  let next = withDay(ledger, day, (d) => ({
    ...d,
    opened: true,
    sessions: d.sessions + 1,
    bedtimeOpens: d.bedtimeOpens + (isBedtimeHour(hour) ? 1 : 0),
  }));
  if (display === 'standalone' && next.install && next.install.display !== 'standalone') {
    next = { ...next, install: { ...next.install, display: 'standalone' } };
  }
  return next;
}

export function recordForm(ledger: MetricsLedger, stage: number, day: DateKey): MetricsLedger {
  const key = String(stage);
  if (ledger.milestones.formDays[key]) return ledger;
  return { ...ledger, milestones: { ...ledger.milestones, formDays: { ...ledger.milestones.formDays, [key]: day } } };
}

/** The companion hatched today: day 0 (if not set yet) and the first form. */
export function recordHatch(ledger: MetricsLedger, day: DateKey): MetricsLedger {
  let next = ledger;
  if (next.install && next.install.hatchDay === null) {
    next = { ...next, install: { ...next.install, hatchDay: day, hatchSource: 'hatch' } };
  }
  return recordForm(next, 1, day);
}

/** Hatch → first step: same session, same day, or later. Unknown (null) when the ledger did not see the hatch. */
export function firstStepBucket(
  install: InstallRecord | null,
  day: DateKey,
  hatchedThisSession: boolean,
): FirstStepBucket | null {
  if (!install?.hatchDay || install.hatchSource !== 'hatch') return null;
  if (hatchedThisSession) return 'same-session';
  return day === install.hatchDay ? 'same-day' : 'later';
}

/**
 * Set a day's step counts (recounted from the habit store, so undo stays exact). A completion only marks its day
 * as opened when that day is today (a step logged for another day says nothing about opening the app then).
 */
export function recordSteps(
  ledger: MetricsLedger,
  day: DateKey,
  counts: { steps: number; lowEnergy: number },
  { completed, today, hatchedThisSession }: { completed: boolean; today: DateKey; hatchedThisSession: boolean },
): MetricsLedger {
  let next = withDay(ledger, day, (d) => {
    const updated = { ...d, steps: counts.steps, lowEnergySteps: counts.lowEnergy };
    return completed && day === today ? touch(updated) : updated;
  });
  if (completed && next.milestones.firstStepDay === null) {
    next = {
      ...next,
      milestones: {
        ...next.milestones,
        firstStepDay: day,
        firstStepBucket: firstStepBucket(next.install, day, hatchedThisSession),
      },
    };
  }
  return next;
}

export function recordSunbeamFull(ledger: MetricsLedger, day: DateKey, today: DateKey): MetricsLedger {
  let next = withDay(ledger, day, (d) => {
    const updated = { ...d, sunbeamFilled: true, postcards: d.postcards + 1 };
    return day === today ? touch(updated) : updated;
  });
  if (next.milestones.firstFullSunbeamDay === null) {
    next = { ...next, milestones: { ...next.milestones, firstFullSunbeamDay: day } };
  }
  return next;
}

export const recordMood = (ledger: MetricsLedger, day: DateKey): MetricsLedger =>
  withDay(ledger, day, (d) => touch({ ...d, mood: true }));

export const bumpDay = (
  ledger: MetricsLedger,
  day: DateKey,
  field: 'focusSessions' | 'careActions' | 'levelUps',
): MetricsLedger => withDay(ledger, day, (d) => touch({ ...d, [field]: d[field] + 1 }));

/** Mirror the habit store's rest days (up to today, within the kept window) onto the day records. */
export function applyRestDays(ledger: MetricsLedger, restDays: readonly DateKey[], today: DateKey): MetricsLedger {
  const cutoff = addDays(today, -(KEEP_DAYS - 1));
  const wanted = new Set(restDays.filter((d) => d >= cutoff && d <= today));
  let next = ledger;
  for (const day of wanted) next = withDay(next, day, (d) => ({ ...d, restDay: true }));
  for (const [day, rec] of Object.entries(next.days)) {
    if (rec.restDay && !wanted.has(day)) next = withDay(next, day, (d) => ({ ...d, restDay: false }));
  }
  return next;
}

const MOMENT_FLAG = { 'week-card': 'weekCard', 'welcome-back': 'welcomeBack', 'fresh-start': 'freshStart' } as const;

/**
 * A moment showed (which kind, on which day; never its content). The Today reminder card counts visits; a reminder
 * added keeps its first day; everything else marks the day (first-time items are counted).
 */
export function recordMoment(ledger: MetricsLedger, day: DateKey, kind: MomentKind | 'story-at-open'): MetricsLedger {
  const m = ledger.milestones;
  if (kind === 'reminder-card') return { ...ledger, milestones: { ...m, reminderCardShows: m.reminderCardShows + 1 } };
  if (kind === 'reminder-added') return m.reminderAddedDay ? ledger : { ...ledger, milestones: { ...m, reminderAddedDay: day } };
  return withDay(ledger, day, (d) =>
    touch(
      kind === 'first-time'
        ? { ...d, firstTimes: d.firstTimes + 1 }
        : kind === 'story-at-open'
          ? { ...d, storyAtOpen: true }
          : { ...d, [MOMENT_FLAG[kind]]: true },
    ),
  );
}

export const markDemoUsed = (ledger: MetricsLedger): MetricsLedger =>
  ledger.milestones.demoUsed ? ledger : { ...ledger, milestones: { ...ledger.milestones, demoUsed: true } };

/** Keep the last `keep` days up to today; older records go. */
export function pruneDays(
  days: Record<DateKey, DayRecord>,
  today: DateKey,
  keep = KEEP_DAYS,
): Record<DateKey, DayRecord> {
  const cutoff = addDays(today, -(keep - 1));
  if (Object.keys(days).every((d) => d >= cutoff)) return days;
  return Object.fromEntries(Object.entries(days).filter(([d]) => d >= cutoff));
}

/** Freeze D1/D7/D30 once that day is over, so pruning old records can never lose them. */
export function settleRetention(ledger: MetricsLedger, today: DateKey): MetricsLedger {
  const anchor = ledger.install?.hatchDay;
  if (!anchor) return ledger;
  let retained = ledger.milestones.retained;
  for (const key of RETENTION_KEYS) {
    if (retained[key] !== undefined) continue;
    const target = addDays(anchor, RETENTION_OFFSET[key]);
    if (target >= today) continue;
    retained = { ...retained, [key]: isActiveDay(ledger.days[target]) };
  }
  return retained === ledger.milestones.retained ? ledger : { ...ledger, milestones: { ...ledger.milestones, retained } };
}

/** Every write ends here: settle finished D-N days first, then prune. */
export function finalizeLedger(ledger: MetricsLedger, today: DateKey): MetricsLedger {
  const settled = settleRetention(ledger, today);
  const days = pruneDays(settled.days, today);
  return days === settled.days ? settled : { ...settled, days };
}

/* ------------------------------------------------------------ pure metrics */

/** Active = the adult opened the app that day (any recorded activity also counts as opening it). */
export const isActiveDay = (d: DayRecord | undefined): boolean => !!d?.opened;

/** Day keys of the last `n` days, oldest first, ending today. */
export const lastDays = (today: DateKey, n: number): DateKey[] =>
  Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)));

const windowRecords = (ledger: MetricsLedger, today: DateKey, n: number): DayRecord[] =>
  lastDays(today, n).flatMap((d) => (ledger.days[d] ? [ledger.days[d]] : []));

const ratio = (num: number, den: number): number | null => (den > 0 ? num / den : null);
const sum = (recs: DayRecord[], f: (d: DayRecord) => number) => recs.reduce((t, d) => t + f(d), 0);

/** Was the user active on day N after day 0? null = not over yet (or no day 0). Settled values win. */
export function retentionOutcome(ledger: MetricsLedger, key: RetentionKey, today: DateKey): boolean | null {
  const settled = ledger.milestones.retained[key];
  if (settled !== undefined) return settled;
  const anchor = ledger.install?.hatchDay;
  if (!anchor) return null;
  const target = addDays(anchor, RETENTION_OFFSET[key]);
  if (target > today) return null;
  if (isActiveDay(ledger.days[target])) return true;
  return target < today ? false : null; // today without activity yet: still open
}

export const activeDayCount = (ledger: MetricsLedger, today: DateKey, n: number): number =>
  windowRecords(ledger, today, n).filter(isActiveDay).length;

/** Share of active days that filled the Sunbeam (target band 50–80%). */
export function sunbeamFillRate(ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number | null {
  const active = windowRecords(ledger, today, n).filter(isActiveDay);
  return ratio(active.filter((d) => d.sunbeamFilled).length, active.length);
}

export type Band = 'below' | 'in' | 'above';
export function bandOf(rate: number | null, [low, high] = SUNBEAM_TARGET_BAND): Band | null {
  if (rate === null) return null;
  if (rate < low) return 'below';
  return rate > high ? 'above' : 'in';
}

export function stepsPerActiveDay(ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number | null {
  const active = windowRecords(ledger, today, n).filter(isActiveDay);
  return ratio(sum(active, (d) => d.steps), active.length);
}

/** Low-energy versions as a share of all steps. */
export function lowEnergyShare(ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number | null {
  const recs = windowRecords(ledger, today, n);
  return ratio(sum(recs, (d) => d.lowEnergySteps), sum(recs, (d) => d.steps));
}

export const restDaysUsed = (ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number =>
  windowRecords(ledger, today, n).filter((d) => d.restDay).length;

/** Gaps of 7–30 days without opening the app that ended in a return, across the kept window. */
export function comebackCount(days: Record<DateKey, DayRecord>): number {
  const active = Object.keys(days)
    .filter((d) => isActiveDay(days[d]))
    .sort();
  let count = 0;
  for (let i = 1; i < active.length; i += 1) {
    const gap = diffDays(active[i]!, active[i - 1]!) - 1;
    if (gap >= COMEBACK_MIN_GAP_DAYS && gap <= COMEBACK_MAX_GAP_DAYS) count += 1;
  }
  return count;
}

/** Nearest-rank percentile (p in 0..100). */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length, Math.max(1, Math.ceil((p / 100) * sorted.length)));
  return sorted[rank - 1]!;
}

/** Guardrail: 95th-percentile sessions on active days. */
export const sessionsP95 = (ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number | null =>
  percentile(
    windowRecords(ledger, today, n)
      .filter(isActiveDay)
      .map((d) => d.sessions),
    95,
  );

/** Guardrail: share of sessions that started between 23:00 and 05:00. */
export function bedtimeOpenShare(ledger: MetricsLedger, today: DateKey, n = WINDOW_DAYS): number | null {
  const recs = windowRecords(ledger, today, n);
  return ratio(sum(recs, (d) => d.bedtimeOpens), sum(recs, (d) => d.sessions));
}

export interface LoopHealth {
  today: DateKey;
  /** Days since day 0 (hatch), or null before hatching. */
  dayIndex: number | null;
  dayZero: DayZeroSource | null;
  retention: Record<RetentionKey, boolean | null>;
  activeDays7: number;
  activeDays28: number;
  sunbeamFillRate: number | null;
  sunbeamBand: Band | null;
  stepsPerActiveDay: number | null;
  lowEnergyShare: number | null;
  restDays28: number;
  comebacks: number;
  sessionsP95: number | null;
  bedtimeOpenShare: number | null;
  totals28: { moodDays: number; focusSessions: number; careActions: number; postcards: number; levelUps: number };
  /** Moments in the last 28 days: days with each, and first-time items. */
  moments28: { storyAtOpenDays: number; weekCardDays: number; welcomeBackDays: number; freshStartDays: number; firstTimes: number };
  daysKept: number;
}

export function computeLoopHealth(ledger: MetricsLedger, today: DateKey): LoopHealth {
  const anchor = ledger.install?.hatchDay ?? null;
  const recs28 = windowRecords(ledger, today, WINDOW_DAYS);
  const fill = sunbeamFillRate(ledger, today);
  return {
    today,
    dayIndex: anchor ? diffDays(today, anchor) : null,
    dayZero: ledger.install?.hatchSource ?? null,
    retention: {
      d1: retentionOutcome(ledger, 'd1', today),
      d7: retentionOutcome(ledger, 'd7', today),
      d30: retentionOutcome(ledger, 'd30', today),
    },
    activeDays7: activeDayCount(ledger, today, 7),
    activeDays28: activeDayCount(ledger, today, WINDOW_DAYS),
    sunbeamFillRate: fill,
    sunbeamBand: bandOf(fill),
    stepsPerActiveDay: stepsPerActiveDay(ledger, today),
    lowEnergyShare: lowEnergyShare(ledger, today),
    restDays28: restDaysUsed(ledger, today),
    comebacks: comebackCount(ledger.days),
    sessionsP95: sessionsP95(ledger, today),
    bedtimeOpenShare: bedtimeOpenShare(ledger, today),
    totals28: {
      moodDays: recs28.filter((d) => d.mood).length,
      focusSessions: sum(recs28, (d) => d.focusSessions),
      careActions: sum(recs28, (d) => d.careActions),
      postcards: sum(recs28, (d) => d.postcards),
      levelUps: sum(recs28, (d) => d.levelUps),
    },
    moments28: {
      storyAtOpenDays: recs28.filter((d) => d.storyAtOpen).length,
      weekCardDays: recs28.filter((d) => d.weekCard).length,
      welcomeBackDays: recs28.filter((d) => d.welcomeBack).length,
      freshStartDays: recs28.filter((d) => d.freshStart).length,
      firstTimes: sum(recs28, (d) => d.firstTimes),
    },
    daysKept: Object.keys(ledger.days).length,
  };
}

export type StripLevel = 'none' | 'opened' | 'rest' | 'step' | 'sunbeam';
export interface StripCell {
  day: DateKey;
  level: StripLevel;
  opened: boolean;
  restDay: boolean;
}

/** One cell per day, oldest first: Sunbeam > step > rest day > opened > nothing. */
export function activityStrip(ledger: MetricsLedger, today: DateKey, n = STRIP_DAYS): StripCell[] {
  return lastDays(today, n).map((day) => {
    const d = ledger.days[day];
    const level: StripLevel = !d
      ? 'none'
      : d.sunbeamFilled
        ? 'sunbeam'
        : d.steps > 0
          ? 'step'
          : d.restDay
            ? 'rest'
            : d.opened
              ? 'opened'
              : 'none';
    return { day, level, opened: isActiveDay(d), restDay: !!d?.restDay };
  });
}

export interface AnonymousSummary {
  kind: 'tiny-coach/loop-health';
  schema: 1;
  note: string;
  device: { platform: PlatformFamily | null; display: DisplayMode | null };
  dayZero: { source: DayZeroSource | null; daysSince: number | null; daysRecorded: number };
  retention: Record<RetentionKey, boolean | null>;
  last28Days: {
    activeDays: number;
    activeDaysLast7: number;
    sunbeamFillRate: number | null;
    sunbeamTargetBand: readonly [number, number];
    sunbeamBand: Band | null;
    stepsPerActiveDay: number | null;
    lowEnergyShare: number | null;
    restDays: number;
    moodCheckInDays: number;
    focusSessions: number;
    careActions: number;
    postcards: number;
    levelUps: number;
    storyAtOpenDays: number;
    weekCardDays: number;
    welcomeBackDays: number;
    freshStartDays: number;
    firstTimes: number;
  };
  /** Calendar reminders: the day one was first added (day N from day 0) and how many visits showed the Today card. */
  reminders: { addedOnDay: number | null; todayCardShows: number };
  comebacks: number;
  guardrails: { sessionsPerDayP95: number | null; bedtimeOpenShare: number | null };
  milestones: {
    firstStepOnDay: number | null;
    firstStepBucket: FirstStepBucket | null;
    demoUsed: boolean;
    formReachedOnDay: Record<string, number>;
    firstFullSunbeamOnDay: number | null;
  };
}

const round = (v: number | null, digits = 2): number | null =>
  v === null ? null : Math.round(v * 10 ** digits) / 10 ** digits;

/**
 * Aggregates only, for a person to paste to the team on purpose: no content, no IDs and no calendar dates
 * (milestones are "day N" counted from day 0 = hatch).
 */
export function anonymousSummary(ledger: MetricsLedger, today: DateKey): AnonymousSummary {
  const h = computeLoopHealth(ledger, today);
  const anchor = ledger.install?.hatchDay ?? null;
  const offset = (day: DateKey | null) => (day && anchor ? diffDays(day, anchor) : null);
  const formReachedOnDay: Record<string, number> = {};
  for (const [stage, day] of Object.entries(ledger.milestones.formDays)) {
    const o = offset(day);
    if (o !== null) formReachedOnDay[stage] = o;
  }
  return {
    kind: 'tiny-coach/loop-health',
    schema: 1,
    note: 'Aggregates from one on-device ledger. No content, no IDs, no dates; days count from day 0 (hatch).',
    device: { platform: ledger.install?.platform ?? null, display: ledger.install?.display ?? null },
    dayZero: { source: h.dayZero, daysSince: h.dayIndex, daysRecorded: h.daysKept },
    retention: h.retention,
    last28Days: {
      activeDays: h.activeDays28,
      activeDaysLast7: h.activeDays7,
      sunbeamFillRate: round(h.sunbeamFillRate),
      sunbeamTargetBand: SUNBEAM_TARGET_BAND,
      sunbeamBand: h.sunbeamBand,
      stepsPerActiveDay: round(h.stepsPerActiveDay, 1),
      lowEnergyShare: round(h.lowEnergyShare),
      restDays: h.restDays28,
      moodCheckInDays: h.totals28.moodDays,
      focusSessions: h.totals28.focusSessions,
      careActions: h.totals28.careActions,
      postcards: h.totals28.postcards,
      levelUps: h.totals28.levelUps,
      ...h.moments28,
    },
    reminders: { addedOnDay: offset(ledger.milestones.reminderAddedDay), todayCardShows: ledger.milestones.reminderCardShows },
    comebacks: h.comebacks,
    guardrails: { sessionsPerDayP95: h.sessionsP95, bedtimeOpenShare: round(h.bedtimeOpenShare) },
    milestones: {
      firstStepOnDay: offset(ledger.milestones.firstStepDay),
      firstStepBucket: ledger.milestones.firstStepBucket,
      demoUsed: ledger.milestones.demoUsed,
      formReachedOnDay,
      firstFullSunbeamOnDay: offset(ledger.milestones.firstFullSunbeamDay),
    },
  };
}

/* --------------------------------------------------------- device probes */

/** Platform family from the user agent (iPadOS reports as a Mac with touch). */
export function platformFamily(userAgent: string, maxTouchPoints = 0): PlatformFamily {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  if (/Macintosh/i.test(userAgent) && maxTouchPoints > 1) return 'ios';
  if (/Windows|Macintosh|Mac OS X|CrOS|X11|Linux/i.test(userAgent)) return 'desktop';
  return 'other';
}

/** 'standalone' when running as an installed app (home-screen PWA), else 'browser'. */
export function detectDisplayMode(): DisplayMode {
  try {
    const media = (q: string) => window.matchMedia?.(q).matches === true;
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone ||
      media('(display-mode: standalone)') ||
      media('(display-mode: minimal-ui)') ||
      media('(display-mode: window-controls-overlay)')
      ? 'standalone'
      : 'browser';
  } catch {
    return 'browser';
  }
}

/* ------------------------------------------------------ passive listeners */

export interface LoopMetricsOptions {
  now?: () => Date;
  pathname?: () => string;
  visible?: () => boolean;
  display?: () => DisplayMode;
  platform?: () => PlatformFamily;
}

interface Runtime {
  opts: Required<LoopMetricsOptions>;
  /** In-memory only: which session this is (never stored). */
  sessionSeq: number;
  hatchSession: number | null;
  shown: boolean;
  hiddenAt: number | null;
  uninstall: () => void;
}

let runtime: Runtime | null = null;

/** Little Sprouts guard. Reads only the child-session boolean (no other child data) and the route. */
export function littleSproutsActive(pathname: string): boolean {
  return useLittleSprouts.getState().session.active === true || pathname.startsWith('/little-sprouts');
}

const DAY_SUFFIX = /(\d{4}-\d{2}-\d{2})$/;

/** Steps for one day, recounted from the habit store (counts only; titles are never read). */
function stepCountsFor(day: DateKey): { steps: number; lowEnergy: number } {
  let steps = 0;
  let lowEnergy = 0;
  for (const c of Object.values(useHabits.getState().completions)) {
    if (c.dateKey !== day) continue;
    steps += 1;
    if (c.lowEnergy) lowEnergy += 1;
  }
  return { steps, lowEnergy };
}

/**
 * The single write path. Store subscribers run inside other stores' updates (e.g. the hatch), so this must never
 * throw: a full or blocked storage just skips the ledger.
 */
function write(
  fn: (ledger: MetricsLedger, today: DateKey) => MetricsLedger,
  { fromEvent = false, wasHatched }: { fromEvent?: boolean; wasHatched?: boolean } = {},
): void {
  const rt = runtime;
  if (!rt) return;
  try {
    const path = rt.opts.pathname();
    if (littleSproutsActive(path)) return; // child mode records nothing
    if (fromEvent && path.startsWith('/studio')) return; // studio previews are not real activity
    const today = todayKey(rt.opts.now());
    const env = () => ({
      hatched: wasHatched ?? useProgress.getState().hatched,
      display: rt.opts.display(),
      platform: rt.opts.platform(),
    });
    useMetrics.getState().update((ledger) => finalizeLedger(fn(withInstall(ledger, today, env), today), today));
  } catch (err) {
    if (import.meta.env.DEV) console.warn('[loopMetrics] ledger write skipped', err);
  }
}

function startSession(rt: Runtime): void {
  rt.sessionSeq += 1;
  write((ledger, today) => {
    const hour = localHour(rt.opts.now(), useSettings.getState().timeZone);
    let next = recordSessionStart(ledger, today, { hour, display: rt.opts.display() });
    next = applyRestDays(next, useHabits.getState().restDays, today);
    return useProfile.getState().demo ? markDemoUsed(next) : next;
  });
  // Was a story waiting as the app opened? Asked once the trips have been brought home (expeditions.ts runs next).
  setTimeout(() => {
    if (useExpeditions.getState().stories.length > 0) write((ledger, today) => recordMoment(ledger, today, 'story-at-open'));
  }, 0);
}

/**
 * Start the passive listeners once (main.tsx). Safe to call again (returns the same uninstall).
 * Options exist for tests; the app uses the defaults.
 */
export function installLoopMetrics(options: LoopMetricsOptions = {}): () => void {
  if (runtime) return runtime.uninstall;
  const opts: Required<LoopMetricsOptions> = {
    now: options.now ?? (() => new Date()),
    pathname: options.pathname ?? (() => window.location.pathname),
    visible: options.visible ?? (() => document.visibilityState === 'visible'),
    display: options.display ?? detectDisplayMode,
    platform: options.platform ?? (() => platformFamily(navigator.userAgent, navigator.maxTouchPoints ?? 0)),
  };
  const offs: (() => void)[] = [];
  const rt: Runtime = {
    opts,
    sessionSeq: 0,
    hatchSession: null,
    shown: false,
    hiddenAt: null,
    uninstall: () => {
      for (const off of offs) off();
      if (runtime === rt) runtime = null;
    },
  };
  runtime = rt;

  const onHatch = () => {
    if (!useMetrics.getState().install?.hatchDay) rt.hatchSession = rt.sessionSeq;
    write((ledger, today) => recordHatch(ledger, today), { wasHatched: false });
  };

  // Game events: only that something happened (and its day). Titles, mood values and IDs in payloads are never read.
  offs.push(
    gameEvents.on('habit:completed', ({ key }) => {
      write(
        (ledger, today) => {
          const day = DAY_SUFFIX.exec(key)?.[1] ?? today;
          return recordSteps(ledger, day, stepCountsFor(day), {
            completed: true,
            today,
            hatchedThisSession: rt.hatchSession === rt.sessionSeq,
          });
        },
        { fromEvent: true },
      );
    }),
    gameEvents.on('habit:undone', ({ key }) => {
      const day = DAY_SUFFIX.exec(key)?.[1];
      if (!day) return;
      write(
        (ledger, today) =>
          ledger.days[day]
            ? recordSteps(ledger, day, stepCountsFor(day), { completed: false, today, hatchedThisSession: false })
            : ledger,
        { fromEvent: true },
      );
    }),
    gameEvents.on('sunbeam:full', ({ dateKey, postcardId }) =>
      write(
        (ledger, today) => {
          const next = recordSunbeamFull(ledger, dateKey, today);
          // A postcard's first copy is a first-time find.
          const copies = useProgress.getState().postcards.filter((p) => p.id === postcardId).length;
          return copies === 1 ? recordMoment(next, today, 'first-time') : next;
        },
        { fromEvent: true },
      ),
    ),
    gameEvents.on('moment:shown', ({ kind }) => write((ledger, today) => recordMoment(ledger, today, kind), { fromEvent: true })),
    gameEvents.on('mood:logged', () => write((ledger, today) => recordMood(ledger, today), { fromEvent: true })),
    gameEvents.on('focus:completed', () =>
      write((ledger, today) => bumpDay(ledger, today, 'focusSessions'), { fromEvent: true }),
    ),
    gameEvents.on('care:done', () =>
      write((ledger, today) => bumpDay(ledger, today, 'careActions'), { fromEvent: true }),
    ),
    gameEvents.on('level:up', () => write((ledger, today) => bumpDay(ledger, today, 'levelUps'), { fromEvent: true })),
    // The studio can preview an evolution card; only count forms the real progress store has reached.
    gameEvents.on('evolution:complete', ({ stage }) =>
      write((ledger, today) => (useProgress.getState().stage >= stage ? recordForm(ledger, stage, today) : ledger), {
        fromEvent: true,
      }),
    ),
    gameEvents.on('hatch:complete', onHatch),
  );

  // Read-only store subscriptions: hatch and forms (store truth), rest days, the demo flag.
  offs.push(
    useProgress.subscribe((s, prev) => {
      if (s.hatched && !prev.hatched) onHatch();
      else if (s.hatched && s.stage > prev.stage) write((ledger, today) => recordForm(ledger, s.stage, today));
    }),
    useHabits.subscribe((s, prev) => {
      if (s.restDays !== prev.restDays) write((ledger, today) => applyRestDays(ledger, s.restDays, today));
    }),
    useProfile.subscribe((s, prev) => {
      if (s.demo && !prev.demo) write(markDemoUsed);
    }),
  );

  // Sessions: a page load, or a return after being hidden for SESSION_GAP_MS or longer.
  const onVisibility = () => {
    const t = opts.now().getTime();
    if (!opts.visible()) {
      if (rt.shown) rt.hiddenAt = t;
      rt.shown = false;
      return;
    }
    if (rt.shown) return;
    rt.shown = true;
    const quickReturn = rt.hiddenAt !== null && t - rt.hiddenAt < SESSION_GAP_MS;
    rt.hiddenAt = null;
    if (!quickReturn) startSession(rt);
  };
  document.addEventListener('visibilitychange', onVisibility);
  offs.push(() => document.removeEventListener('visibilitychange', onVisibility));

  // Another tab wrote (or erased) the ledger: reload it so this tab never writes stale data back.
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === METRICS_STORE_KEY) void useMetrics.persist.rehydrate();
  };
  window.addEventListener('storage', onStorage);
  offs.push(() => window.removeEventListener('storage', onStorage));

  if (opts.visible()) {
    rt.shown = true;
    startSession(rt);
  }
  return rt.uninstall;
}

/** Studio "Reset ledger": erase everything; the current visit then counts as today's first session. */
export function resetLoopLedger(): void {
  useMetrics.getState().reset();
  const rt = runtime;
  if (!rt) return;
  rt.hatchSession = null;
  if (rt.opts.visible()) startSession(rt);
}
