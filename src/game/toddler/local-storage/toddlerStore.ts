/**
 * Little Sprouts store — anonymous, on-device only (namespace tc.littleSprouts.v1).
 * Holds parent settings (owned by the parent area), the child's play progress,
 * and the current session. No names, no emotional state, no device IDs.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ACTIVITY_IDS, type ActivityId, type StickerId, type WorldId } from '../engine/activities';
import { applyReward, rewardForCompletion, type CompletionReward } from '../rewards/rewards';
import { extendedLimit } from '../engine/session';
import { LITTLE_SPROUTS_STORE_KEY, listLittleSproutsKeys, littleSproutsStorage } from './storage';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dict, id, int, isRecord, num, oneOf, optNum, rec, simpleSpec, strList } from '@/stores/shape';

/** Worlds this version knows (engine/activities.ts WorldId). */
const KNOWN_WORLDS: readonly WorldId[] = ['sunny-garden', 'rainbow-meadow', 'animal-forest', 'music-pond', 'moon-garden'];

export interface ParentSettings {
  enabledActivities: ActivityId[];
  sessionLimitMin: number; // 0 = off
  countingMax: number; // 3 | 5 | 10
  memoryPairs: number; // 2 | 3 | 4
  voice: boolean; // spoken instructions — OFF until a grown-up turns it on
  volume: number; // 0..1 (toddler + voice category)
  reducedMotion: boolean;
  allWorldsOpen: boolean;
  pinHash: string | null;
  pinSalt: string | null;
}

export interface ChildProgress {
  stars: number;
  stickers: StickerId[];
  completions: Partial<Record<ActivityId, number>>;
  plays: Partial<Record<ActivityId, number>>;
  secondsPlayed: number;
  sessionsPlayed: number;
  lastWorld: WorldId;
  /** World whose opening animation hasn't been shown on the map yet. */
  pendingUnlock: WorldId | null;
}

export interface SessionState {
  active: boolean;
  startedAt: number | null;
  elapsedMs: number;
  limitMin: number;
}

export interface LittleSproutsState {
  parent: ParentSettings;
  progress: ChildProgress;
  session: SessionState;

  setParent: (patch: Partial<ParentSettings>) => void;
  toggleActivity: (id: ActivityId) => void;
  setPin: (hash: string, salt: string) => void;
  clearPin: () => void;

  startSession: (now?: number) => void;
  tick: (deltaMs: number) => void;
  extendSession: (extraMin: number) => void;
  endSession: () => void;

  recordPlay: (id: ActivityId) => void;
  completeActivity: (id: ActivityId) => CompletionReward;
  setLastWorld: (id: WorldId) => void;
  ackUnlock: () => void;

  resetProgress: () => void;
  deleteAll: () => void;
}

export const defaultParentSettings = (): ParentSettings => ({
  enabledActivities: [...ACTIVITY_IDS],
  sessionLimitMin: 10,
  countingMax: 3,
  memoryPairs: 2,
  voice: false,
  volume: 0.6,
  reducedMotion: false,
  allWorldsOpen: false,
  pinHash: null,
  pinSalt: null,
});

export const defaultProgress = (): ChildProgress => ({
  stars: 0,
  stickers: [],
  completions: {},
  plays: {},
  secondsPlayed: 0,
  sessionsPlayed: 0,
  lastWorld: 'sunny-garden',
  pendingUnlock: null,
});

const idleSession = (): SessionState => ({ active: false, startedAt: null, elapsedMs: 0, limitMin: 0 });

/* ------------------------------------------------------------ saved shape */

export type LittleSproutsData = Pick<LittleSproutsState, 'parent' | 'progress' | 'session'>;

const counts = (v: unknown): Partial<Record<ActivityId, number>> =>
  dict(v, (n, key) => (ACTIVITY_IDS.includes(key as ActivityId) ? int(n, 0, 0) : null)) as Partial<Record<ActivityId, number>>;

function normalizeParent(raw: unknown): ParentSettings {
  const d = defaultParentSettings();
  const p = rec(raw);
  const picked = Array.isArray(p.enabledActivities) ? ACTIVITY_IDS.filter((a) => (p.enabledActivities as unknown[]).includes(a)) : [];
  const pinHash = id(p.pinHash, 512);
  const pinSalt = id(p.pinSalt, 512);
  return {
    // The parent area never lets the last activity go; an empty or broken list opens them all again.
    enabledActivities: picked.length ? picked : d.enabledActivities,
    sessionLimitMin: int(p.sessionLimitMin, d.sessionLimitMin, 0, 120),
    countingMax: oneOf(p.countingMax, [3, 5, 10] as const, 3),
    memoryPairs: oneOf(p.memoryPairs, [2, 3, 4] as const, 2),
    voice: bool(p.voice, d.voice),
    volume: num(p.volume, d.volume, 0, 1),
    reducedMotion: bool(p.reducedMotion, d.reducedMotion),
    allWorldsOpen: bool(p.allWorldsOpen, d.allWorldsOpen),
    // A PIN is a hash and its salt together, or nothing.
    pinHash: pinHash && pinSalt ? pinHash : null,
    pinSalt: pinHash && pinSalt ? pinSalt : null,
  };
}

function normalizeChildProgress(raw: unknown): ChildProgress {
  const d = defaultProgress();
  const p = rec(raw);
  return {
    stars: int(p.stars, 0, 0),
    stickers: strList(p.stickers) as StickerId[],
    completions: counts(p.completions),
    plays: counts(p.plays),
    secondsPlayed: num(p.secondsPlayed, 0, 0),
    sessionsPlayed: int(p.sessionsPlayed, 0, 0),
    // A saved world this version doesn't know (an old or hand-edited save) used to crash the world map.
    lastWorld: oneOf(p.lastWorld, KNOWN_WORLDS, d.lastWorld),
    pendingUnlock: KNOWN_WORLDS.includes(p.pendingUnlock as WorldId) ? (p.pendingUnlock as WorldId) : null,
  };
}

function normalizeSession(raw: unknown): SessionState {
  if (!isRecord(raw)) return idleSession();
  return {
    active: bool(raw.active, false),
    startedAt: optNum(raw.startedAt),
    elapsedMs: num(raw.elapsedMs, 0, 0),
    limitMin: num(raw.limitMin, 0, 0),
  };
}

/** Any saved Little Sprouts record → a well-formed one (data audit 2026-11-30: `session: null` blanked every page). */
export function normalizeLittleSprouts(raw: unknown): LittleSproutsData {
  const s = rec(raw);
  return { parent: normalizeParent(s.parent), progress: normalizeChildProgress(s.progress), session: normalizeSession(s.session) };
}

export const LITTLE_SPROUTS_PERSIST = simpleSpec(LITTLE_SPROUTS_STORE_KEY, 1, normalizeLittleSprouts);

export const useLittleSprouts = create<LittleSproutsState>()(
  persist(
    (set, get) => ({
      parent: defaultParentSettings(),
      progress: defaultProgress(),
      session: idleSession(),

      setParent: (patch) => set((s) => ({ parent: { ...s.parent, ...patch } })),

      toggleActivity: (id) =>
        set((s) => {
          const on = s.parent.enabledActivities.includes(id);
          const next = on ? s.parent.enabledActivities.filter((a) => a !== id) : [...s.parent.enabledActivities, id];
          return { parent: { ...s.parent, enabledActivities: ACTIVITY_IDS.filter((a) => next.includes(a)) } };
        }),

      setPin: (hash, salt) => set((s) => ({ parent: { ...s.parent, pinHash: hash, pinSalt: salt } })),
      clearPin: () => set((s) => ({ parent: { ...s.parent, pinHash: null, pinSalt: null } })),

      startSession: (now = Date.now()) =>
        set((s) => ({
          session: { active: true, startedAt: now, elapsedMs: 0, limitMin: s.parent.sessionLimitMin },
          progress: { ...s.progress, sessionsPlayed: s.progress.sessionsPlayed + 1 },
        })),

      tick: (deltaMs) =>
        set((s) => {
          if (!s.session.active || deltaMs <= 0) return s;
          return {
            session: { ...s.session, elapsedMs: s.session.elapsedMs + deltaMs },
            progress: { ...s.progress, secondsPlayed: s.progress.secondsPlayed + deltaMs / 1000 },
          };
        }),

      extendSession: (extraMin) =>
        set((s) => ({ session: { ...s.session, limitMin: extendedLimit(s.session.elapsedMs, extraMin) } })),

      endSession: () => set({ session: idleSession() }),

      recordPlay: (id) =>
        set((s) => ({ progress: { ...s.progress, plays: { ...s.progress.plays, [id]: (s.progress.plays[id] ?? 0) + 1 } } })),

      completeActivity: (id) => {
        const p = get().progress;
        const reward = rewardForCompletion(p, id);
        const applied = applyReward(p, id, reward);
        set({
          progress: {
            ...p,
            ...applied,
            pendingUnlock: reward.newlyUnlocked.length ? reward.newlyUnlocked[reward.newlyUnlocked.length - 1]! : p.pendingUnlock,
          },
        });
        return reward;
      },

      setLastWorld: (id) => set((s) => ({ progress: { ...s.progress, lastWorld: id } })),
      ackUnlock: () => set((s) => ({ progress: { ...s.progress, pendingUnlock: null } })),

      resetProgress: () => set({ progress: defaultProgress(), session: idleSession() }),

      deleteAll: () => {
        // Written over rather than removed: other tabs read a removed key as an erase (data audit 2026-11-30).
        set({ parent: defaultParentSettings(), progress: defaultProgress(), session: idleSession() });
        for (const k of listLittleSproutsKeys()) if (k !== LITTLE_SPROUTS_STORE_KEY) littleSproutsStorage.removeItem(k);
      },
    }),
    {
      name: LITTLE_SPROUTS_STORE_KEY,
      version: 1,
      storage: safeJSONStorage({ backend: littleSproutsStorage }),
      partialize: (s) => ({ parent: s.parent, progress: s.progress, session: s.session }),
      migrate: (persisted, version) => LITTLE_SPROUTS_PERSIST.migrate(persisted, version),
      merge: (persisted, current) => ({ ...current, ...normalizeLittleSprouts(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useLittleSprouts);
