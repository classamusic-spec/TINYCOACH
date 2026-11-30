/**
 * Little Sprouts store — anonymous, on-device only (namespace tc.littleSprouts.v1).
 * Holds parent settings (owned by the parent area), the child's play progress,
 * and the current session. No names, no emotional state, no device IDs.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { ACTIVITY_IDS, type ActivityId, type StickerId, type WorldId } from '../engine/activities';
import { applyReward, rewardForCompletion, type CompletionReward } from '../rewards/rewards';
import { extendedLimit } from '../engine/session';
import { LITTLE_SPROUTS_STORE_KEY, clearLittleSproutsStorage, littleSproutsStorage } from './storage';
import { syncAcrossTabs } from '@/stores/crossTab';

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
        clearLittleSproutsStorage();
        set({ parent: defaultParentSettings(), progress: defaultProgress(), session: idleSession() });
      },
    }),
    {
      name: LITTLE_SPROUTS_STORE_KEY,
      version: 1,
      storage: createJSONStorage(() => littleSproutsStorage),
      partialize: (s) => ({ parent: s.parent, progress: s.progress, session: s.session }),
      // A saved world this version doesn't know (an old or hand-edited save) used to crash the world map.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<LittleSproutsState>;
        const merged = { ...current, ...p } as LittleSproutsState;
        if (merged.progress && !KNOWN_WORLDS.includes(merged.progress.lastWorld)) {
          merged.progress = { ...merged.progress, lastWorld: 'sunny-garden' };
        }
        return merged;
      },
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useLittleSprouts);
