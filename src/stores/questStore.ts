/**
 * Bonus quests (`tc.quests.v1`, tasks batch 2026-12-01): "Hide bonus quests", whether the Today card is open, and
 * today's three quests after swaps. Which quests are done lives in the progress ledger (`quest:<day>:<id>`), so XP and
 * the done marks can never disagree. On-device only; no habit or mood content.
 *
 * A plain container: the rules live in `game/rules/quests.ts`. It loads with the Bonus quests card and Settings (both
 * lazy), never in the first load; Little Sprouts never reads or writes it. Saves from before quests have no key: they
 * load the defaults (shown, closed, nothing swapped).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { emptyQuests, QUEST_SWAPS_PER_DAY, QUESTS_PER_DAY, type QuestsData } from '@/game/rules/quests';
import { isQuestId } from '@/game/rules/questPool';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { bool, dayKey, int, list, rec, simpleSpec } from '@/stores/shape';

export const QUESTS_STORE_KEY = 'tc.quests.v1';

export interface QuestsState extends QuestsData {
  setHidden: (hidden: boolean) => void;
  setOpen: (open: boolean) => void;
  /** Apply a pure transition (rules/quests.ts); returning the same object means "nothing changed". */
  apply: (fn: (d: QuestsData) => QuestsData) => void;
  reset: () => void;
}

export function pickQuestsData(s: QuestsData): QuestsData {
  return { hidden: s.hidden, open: s.open, day: s.day, slots: s.slots, swaps: s.swaps };
}

/**
 * Any saved quests data → a well-formed one: a day's slots are kept only as three different known quests (else that
 * day starts fresh), swaps 0–3. Unknown fields are dropped.
 */
export function normalizeQuests(raw: unknown): QuestsData {
  const r = rec(raw);
  const day = dayKey(r.day);
  const slots = list(r.slots, (v) => (isQuestId(v) ? v : null));
  const ok = !!day && slots.length === QUESTS_PER_DAY && new Set(slots).size === QUESTS_PER_DAY;
  return {
    hidden: bool(r.hidden, false),
    open: bool(r.open, false),
    day: ok ? day : null,
    slots: ok ? slots : [],
    swaps: ok ? int(r.swaps, 0, 0, QUEST_SWAPS_PER_DAY) : 0,
  };
}

export const QUESTS_PERSIST = simpleSpec(QUESTS_STORE_KEY, 1, normalizeQuests);

export const useQuests = create<QuestsState>()(
  persist(
    (set, get) => ({
      ...emptyQuests(),
      setHidden: (hidden) => set({ hidden }),
      setOpen: (open) => set({ open }),
      apply: (fn) => {
        const before = pickQuestsData(get());
        const after = fn(before);
        if (after !== before) set(pickQuestsData(after));
      },
      reset: () => set(emptyQuests()),
    }),
    {
      name: QUESTS_PERSIST.name,
      version: QUESTS_PERSIST.version,
      storage: safeJSONStorage(),
      partialize: (s) => pickQuestsData(s),
      migrate: (persisted, version) => QUESTS_PERSIST.migrate(persisted, version) as QuestsState,
      merge: (persisted, current) => ({ ...current, ...normalizeQuests(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useQuests);
