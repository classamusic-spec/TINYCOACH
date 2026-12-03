/**
 * Progression ledger — XP, levels, evolution, Dewdrops, Sunbeam, postcards.
 *
 * Integrity rules (MASTER_SPEC §9, §20):
 * - Every award has an idempotency key. Awarding an existing key is a no-op.
 * - Revoking (undo) removes the award; net XP per key is therefore 0 or 1x.
 * - Level rewards are paid once per level (claimedLevel high-water mark).
 * - Evolution never regresses; due evolutions are queued one stage at a time.
 * - Client-side only for now; the server-authoritative version mirrors this
 *   contract (see docs/architecture/BACKEND_CONTRACT.md).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { dueEvolution, MAX_STAGE } from '@/game/rules/evolution';
import { EVOLUTION_DEW, LEVEL_UP_DEW, levelForXp, SUNBEAM_DEW, SUNBEAM_GOAL } from '@/game/rules/economy';
import { nextPostcardId } from '@/game/rules/postcards';
import type { DateKey } from '@/utils/time';
import { seasonFor, useSeasonOverride, type Season } from '@/game/world/seasons';
import { effectiveTimeZone, useSettings } from '@/stores/settingsStore';
// arc: the seasons' postcard words load in their own chunk, warmed at idle (services/seasonalPostcards.ts)
import '@/game/services/seasonalPostcards';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, dayList, dict, id, int, isRecord, list, num, oneOf, rec, str, strList, time, type PersistSpec } from '@/stores/shape';

export type XpReason = 'habit' | 'routine' | 'focus' | 'mood' | 'sunbeam' | 'bonus' | 'demo';

export interface Award {
  amount: number;
  dew: number;
  reason: XpReason;
  at: string;
  dateKey: DateKey;
}

export interface HistoryEntry {
  at: string;
  key: string;
  xp: number;
  dew: number;
  reason: XpReason | 'undo' | 'level' | 'evolution' | 'purchase' | 'sunbeam';
}

export interface AwardResult {
  awarded: boolean;
  levelsGained: number[];
  dewFromLevels: number;
  evolutionDue: number | null;
}

export interface SunbeamDay {
  keys: string[];
  claimed: boolean;
  goal?: number;
}

export interface ProgressData {
  hatched: boolean;
  stage: number;
  xpTotal: number;
  dew: number;
  awards: Record<string, Award>;
  claimedLevel: number;
  pendingEvolution: number | null;
  evolutionHistory: { stage: number; at: string; xp: number }[];
  /** Per-day Sunbeam: steps so far, whether its postcard was sent, and the day's goal (fixed at the first step). */
  sunbeam: Record<DateKey, SunbeamDay>;
  postcards: { id: string; at: string; dateKey: DateKey }[];
  history: HistoryEntry[];
  /** Per-user seed for the postcard deck order (set once, kept forever). */
  deckSeed: string;
  /** Every day with at least one tiny step (sorted, permanent). Forms are reached by this count (D-048). */
  showedUpDays: DateKey[];
}

export interface ProgressState extends ProgressData {
  award: (key: string, a: Omit<Award, 'at'>) => AwardResult;
  revoke: (key: string) => boolean;
  hasAward: (key: string) => boolean;
  hatch: () => void;
  completeEvolution: () => number | null;
  /** A tiny step happened on this day: count it as a day you showed up (idempotent). */
  markShowedUp: (dateKey: DateKey) => void;
  /** The last step of this day was undone: it no longer counts. */
  unmarkShowedUp: (dateKey: DateKey) => void;
  spendDew: (amount: number, key: string) => boolean;
  /**
   * A tiny step toward the day's Sunbeam. `season` is the calendar season of `dateKey` (arc: a season's postcard set
   * opens in its season; rules/postcards.ts `nextPostcardId`); null leaves the seasons' sets to what is already open.
   */
  addSunbeamStep: (dateKey: DateKey, key: string, goal?: number, season?: Season | null) => { count: number; goal: number; becameFull: boolean; postcardId: string | null };
  removeSunbeamStep: (dateKey: DateKey, key: string) => void;
  xpEarnedToday: (dateKey: DateKey, reason?: XpReason) => number;
  dewEarnedToday: (dateKey: DateKey, reason?: XpReason) => number;
  reset: () => void;
}

const HISTORY_CAP = 400;

const defaults = (): ProgressData => ({
  hatched: false,
  stage: 0,
  xpTotal: 0,
  dew: 0,
  awards: {} as Record<string, Award>,
  claimedLevel: 1,
  pendingEvolution: null as number | null,
  evolutionHistory: [] as { stage: number; at: string; xp: number }[],
  sunbeam: {} as Record<DateKey, SunbeamDay>,
  postcards: [] as { id: string; at: string; dateKey: DateKey }[],
  history: [] as HistoryEntry[],
  deckSeed: Math.random().toString(36).slice(2, 12),
  showedUpDays: [] as DateKey[],
});

/* ------------------------------------------------------------ saved shape */

const AWARD_REASONS: readonly XpReason[] = ['habit', 'routine', 'focus', 'mood', 'sunbeam', 'bonus', 'demo'];
const HISTORY_REASONS: readonly HistoryEntry['reason'][] = [...AWARD_REASONS, 'undo', 'level', 'evolution', 'purchase'];

/** An award whose shape was damaged is kept (its key is what stops a step paying twice), with harmless values. */
function toAward(v: unknown): Award {
  const a = rec(v);
  return {
    amount: num(a.amount, 0),
    dew: num(a.dew, 0),
    reason: oneOf(a.reason, AWARD_REASONS, 'bonus'),
    at: time(a.at, ''),
    dateKey: str(a.dateKey, '', 10),
  };
}

function toHistory(v: unknown): HistoryEntry | null {
  if (!isRecord(v)) return null;
  const key = id(v.key);
  if (!key) return null;
  return { at: time(v.at, ''), key, xp: num(v.xp, 0), dew: num(v.dew, 0), reason: oneOf(v.reason, HISTORY_REASONS, 'bonus') };
}

function toSunbeamDay(v: unknown): SunbeamDay | null {
  if (!isRecord(v)) return null;
  const day: SunbeamDay = { keys: strList(v.keys), claimed: bool(v.claimed, false) };
  if (typeof v.goal === 'number' && Number.isFinite(v.goal)) day.goal = int(v.goal, SUNBEAM_GOAL, 1, 10);
  return day;
}

/**
 * Any saved progress → a well-formed ledger (data audit 2026-11-30: `awards`, `sunbeam` or `showedUpDays` set to
 * null crashed Home, Habits and Focus on every load). Values keep their meaning; only broken ones are replaced.
 */
export function normalizeProgress(raw: unknown): ProgressData {
  const d = defaults();
  const s = rec(raw);
  const savedStage = int(s.stage, 0, 0, MAX_STAGE);
  // A hatched companion is at least a Sprout, and a Sprout or later has hatched.
  const hatched = bool(s.hatched, false) || savedStage >= 1;
  const stage = hatched ? Math.max(1, savedStage) : 0;
  const pending = s.pendingEvolution;
  return {
    hatched,
    stage,
    xpTotal: num(s.xpTotal, 0, 0),
    dew: num(s.dew, 0, 0),
    awards: dict(s.awards, toAward),
    claimedLevel: int(s.claimedLevel, 1, 1),
    pendingEvolution: hatched && typeof pending === 'number' && Number.isInteger(pending) && pending > stage && pending <= MAX_STAGE ? pending : null,
    evolutionHistory: list(s.evolutionHistory, (e) =>
      isRecord(e) ? { stage: int(e.stage, 1, 0, MAX_STAGE), at: time(e.at, ''), xp: num(e.xp, 0, 0) } : null,
    ),
    sunbeam: dict(s.sunbeam, (v, key) => (dayKey(key) ? toSunbeamDay(v) : null)),
    postcards: list(s.postcards, (p) => {
      const pid = isRecord(p) ? id(p.id) : null;
      return isRecord(p) && pid ? { id: pid, at: time(p.at, ''), dateKey: str(p.dateKey, '', 10) } : null;
    }),
    history: list(s.history, toHistory, HISTORY_CAP),
    deckSeed: id(s.deckSeed, 64) ?? d.deckSeed,
    showedUpDays: dayList(s.showedUpDays),
  };
}

/**
 * Older saved ledgers → today's (v4). Accepts anything: it's shape-checked first.
 *
 * v4 (arc batch, 2026-12-02): the year-long schedule (evolution.ts: Budling 3 · Blossom 30 · Starbloom 120 · Prism
 * 300). Nothing in the saved shape changes: a form already reached is kept (it never regresses), and an evolution that
 * was queued under the old numbers but not yet watched is worked out again below, so the next form waits for the new
 * number.
 */
export function migrateProgress(persisted: unknown, version: number): ProgressData {
  let st = normalizeProgress(persisted);
  if (version < 2) {
    // v2: Budling was inserted at stage 2, so saved Blossom/Starbloom/Prism shift up one index
    // (same form, same Dewdrops already paid — evolution keys move with them).
    const up = (n: number) => (n >= 2 ? Math.min(MAX_STAGE, n + 1) : n);
    st = {
      ...st,
      stage: up(st.stage),
      evolutionHistory: st.evolutionHistory.map((e) => ({ ...e, stage: up(e.stage) })),
      history: st.history.map((h) => {
        const m = /^evolution:(\d+)$/.exec(h.key);
        return m ? { ...h, key: `evolution:${up(Number(m[1]))}` } : h;
      }),
    };
  }
  if (version < 3) {
    // v3: forms are reached by days showed up. Rebuild that count from the award ledger (steps only).
    const stepReasons = new Set(['habit', 'mood', 'focus', 'demo']);
    const days = new Set<string>();
    for (const [key, a] of Object.entries(st.awards)) {
      if ((stepReasons.has(a.reason) || key === 'hatch:first-step') && dayKey(a.dateKey)) days.add(a.dateKey);
    }
    st = { ...st, showedUpDays: [...days].sort() };
  }
  // Never regress a form; queue the next one only if the (new) rule says it's due.
  return { ...st, pendingEvolution: st.hatched ? dueEvolution(st.stage, st.showedUpDays.length) : null };
}

/**
 * arc: the calendar season of a step's day for the postcard deck (a season's set opens in its season), or a season
 * forced by the QA hooks (`season=…`). The deck follows the calendar even when the island's seasonal dressing is off.
 */
export function deckSeason(day: DateKey): Season {
  const forced = useSeasonOverride.getState().season;
  if (forced && forced !== 'off') return forced;
  return seasonFor(day, effectiveTimeZone(useSettings.getState()));
}

export const PROGRESS_PERSIST: PersistSpec<ProgressData> = {
  name: 'tc.progress.v1',
  // v4: the year-long schedule (re-queues the next form by the new numbers; the shape is unchanged)
  version: 4,
  migrate: migrateProgress,
  normalize: normalizeProgress,
};

const pushHistory = (h: HistoryEntry[], e: HistoryEntry) => [e, ...h].slice(0, HISTORY_CAP);

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...defaults(),

      hasAward: (key) => key in get().awards,

      award: (key, a) => {
        const s = get();
        if (key in s.awards) {
          return { awarded: false, levelsGained: [], dewFromLevels: 0, evolutionDue: null };
        }
        const at = new Date().toISOString();
        const xpTotal = s.xpTotal + a.amount;
        const levelBefore = s.claimedLevel;
        const levelNow = levelForXp(xpTotal);
        const levelsGained: number[] = [];
        for (let l = levelBefore + 1; l <= levelNow; l += 1) levelsGained.push(l);
        const dewFromLevels = levelsGained.length * LEVEL_UP_DEW;
        let history = pushHistory(s.history, { at, key, xp: a.amount, dew: a.dew, reason: a.reason });
        for (const l of levelsGained) {
          history = pushHistory(history, { at, key: `level:${l}`, xp: 0, dew: LEVEL_UP_DEW, reason: 'level' });
        }
        // Forms are reached by days showed up (markShowedUp), not by XP.
        const evolutionDue = s.pendingEvolution;
        set({
          awards: { ...s.awards, [key]: { ...a, at } },
          xpTotal,
          dew: s.dew + a.dew + dewFromLevels,
          claimedLevel: Math.max(s.claimedLevel, levelNow),
          pendingEvolution: evolutionDue,
          history,
        });
        return { awarded: true, levelsGained, dewFromLevels, evolutionDue };
      },

      revoke: (key) => {
        const s = get();
        const existing = s.awards[key];
        if (!existing) return false;
        const { [key]: _removed, ...rest } = s.awards;
        void _removed;
        const xpTotal = Math.max(0, s.xpTotal - existing.amount);
        set({
          awards: rest,
          xpTotal,
          dew: Math.max(0, s.dew - existing.dew),
          history: pushHistory(s.history, {
            at: new Date().toISOString(),
            key,
            xp: -existing.amount,
            dew: -existing.dew,
            reason: 'undo',
          }),
        });
        return true;
      },

      hatch: () => {
        const s = get();
        if (s.hatched) return;
        const at = new Date().toISOString();
        set({
          hatched: true,
          stage: 1,
          evolutionHistory: [...s.evolutionHistory, { stage: 1, at, xp: s.xpTotal }],
          pendingEvolution: dueEvolution(1, s.showedUpDays.length),
        });
      },

      completeEvolution: () => {
        const s = get();
        if (s.pendingEvolution === null) return null;
        const stage = Math.min(MAX_STAGE, s.pendingEvolution);
        const at = new Date().toISOString();
        const evoKey = `evolution:${stage}`;
        const alreadyPaid = s.history.some((h) => h.key === evoKey);
        set({
          stage,
          evolutionHistory: [...s.evolutionHistory, { stage, at, xp: s.xpTotal }],
          dew: s.dew + (alreadyPaid ? 0 : EVOLUTION_DEW),
          history: alreadyPaid
            ? s.history
            : pushHistory(s.history, { at, key: evoKey, xp: 0, dew: EVOLUTION_DEW, reason: 'evolution' }),
          pendingEvolution: dueEvolution(stage, s.showedUpDays.length),
        });
        return stage;
      },

      markShowedUp: (dateKey) => {
        const s = get();
        if (s.showedUpDays.includes(dateKey)) return;
        const showedUpDays = [...s.showedUpDays, dateKey].sort();
        set({
          showedUpDays,
          pendingEvolution: s.hatched && s.pendingEvolution === null ? dueEvolution(s.stage, showedUpDays.length) : s.pendingEvolution,
        });
      },

      unmarkShowedUp: (dateKey) => {
        const s = get();
        if (!s.showedUpDays.includes(dateKey)) return;
        const showedUpDays = s.showedUpDays.filter((d) => d !== dateKey);
        // Undoing the step that would have grown the companion also un-queues that evolution (audit F1).
        set({ showedUpDays, pendingEvolution: s.hatched ? dueEvolution(s.stage, showedUpDays.length) : s.pendingEvolution });
      },

      spendDew: (amount, key) => {
        const s = get();
        if (amount < 0 || s.dew < amount) return false;
        set({
          dew: s.dew - amount,
          history: pushHistory(s.history, {
            at: new Date().toISOString(),
            key,
            xp: 0,
            dew: -amount,
            reason: 'purchase',
          }),
        });
        return true;
      },

      addSunbeamStep: (dateKey, key, goal = SUNBEAM_GOAL, season = null) => {
        const s = get();
        const day: SunbeamDay = s.sunbeam[dateKey] ?? { keys: [], claimed: false };
        const dayGoal = day.goal ?? goal;
        if (day.keys.includes(key)) return { count: day.keys.length, goal: dayGoal, becameFull: false, postcardId: null };
        const keys = [...day.keys, key];
        let becameFull = false;
        let postcardId: string | null = null;
        let claimed = day.claimed;
        let dew = s.dew;
        let postcards = s.postcards;
        let history = s.history;
        if (!claimed && keys.length >= dayGoal) {
          becameFull = true;
          claimed = true;
          const cardId = nextPostcardId(
            s.postcards.map((p) => p.id),
            s.deckSeed,
            s.stage,
            // arc: the season's set (from the 10th day showed up, this step's day included)
            { season, days: s.showedUpDays.length + (s.showedUpDays.includes(dateKey) ? 0 : 1) },
          );
          postcardId = cardId;
          postcards = [...s.postcards, { id: cardId, at: new Date().toISOString(), dateKey }];
          dew += SUNBEAM_DEW;
          history = pushHistory(history, {
            at: new Date().toISOString(),
            key: `sunbeam:${dateKey}`,
            xp: 0,
            dew: SUNBEAM_DEW,
            reason: 'sunbeam',
          });
        }
        // Keep only the last 60 days of sunbeam bookkeeping.
        const entries = Object.entries({ ...s.sunbeam, [dateKey]: { keys, claimed, goal: dayGoal } })
          .sort(([a], [b]) => (a < b ? 1 : -1))
          .slice(0, 60);
        set({ sunbeam: Object.fromEntries(entries), dew, postcards, history });
        return { count: keys.length, goal: dayGoal, becameFull, postcardId };
      },

      removeSunbeamStep: (dateKey, key) => {
        const s = get();
        const day = s.sunbeam[dateKey];
        if (!day) return;
        // The postcard (if already earned) is a keepsake and is not taken back.
        set({ sunbeam: { ...s.sunbeam, [dateKey]: { ...day, keys: day.keys.filter((k) => k !== key) } } });
      },

      xpEarnedToday: (dateKey, reason) =>
        Object.values(get().awards)
          .filter((a) => a.dateKey === dateKey && (!reason || a.reason === reason))
          .reduce((sum, a) => sum + a.amount, 0),

      dewEarnedToday: (dateKey, reason) =>
        Object.values(get().awards)
          .filter((a) => a.dateKey === dateKey && (!reason || a.reason === reason))
          .reduce((sum, a) => sum + a.dew, 0),

      reset: () => set(defaults()),
    }),
    {
      name: PROGRESS_PERSIST.name,
      version: PROGRESS_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => PROGRESS_PERSIST.migrate(persisted, version) as ProgressState,
      merge: (persisted, current) => ({ ...current, ...normalizeProgress(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useProgress);
