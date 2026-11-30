/**
 * Coach conversation (adult only), stored on-device. Separate from support
 * conversations by design (MASTER_SPEC §24).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { HabitSize } from '@/game/rules/economy';
import type { HabitCategory, TimeOfDay } from '@/stores/habitStore';
import { syncAcrossTabs } from '@/stores/crossTab';
import { safeJSONStorage } from '@/stores/safeStorage';
import { id, int, isRecord, list, num, oneOf, rec, simpleSpec, str, time } from '@/stores/shape';

export interface HabitSuggestion {
  title: string;
  emoji: string;
  category: HabitCategory;
  size: HabitSize;
  timeOfDay: TimeOfDay;
  lowEnergy: string;
  steps: string[];
}

export type CoachCard =
  | { type: 'breakdown'; task: string; steps: string[]; saved?: boolean }
  | { type: 'habit'; suggestion: HabitSuggestion; status: 'pending' | 'added' | 'dismissed' }
  | { type: 'crisis' }
  | { type: 'break'; minutes: number }
  | { type: 'progress'; completedToday: number; habitsToday: number; stageName: string };

export interface CoachMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  at: string;
  card?: CoachCard;
}

export interface CoachData {
  messages: CoachMessage[];
  sentAt: number[];
}

/* ------------------------------------------------------------ saved shape */

const MESSAGES_KEPT = 200;
const CATEGORIES: readonly HabitCategory[] = ['hydration', 'organization', 'movement', 'mindfulness', 'household', 'learning', 'personal-care', 'other'];
const SIZES: readonly HabitSize[] = ['tiny', 'small', 'big'];
const PARTS: readonly TimeOfDay[] = ['morning', 'afternoon', 'evening', 'anytime'];

function toSuggestion(v: unknown): HabitSuggestion | null {
  if (!isRecord(v) || typeof v.title !== 'string' || !v.title) return null;
  return {
    title: v.title.slice(0, 120),
    emoji: str(v.emoji, '🌱', 32) || '🌱',
    category: oneOf(v.category, CATEGORIES, 'other'),
    size: oneOf(v.size, SIZES, 'small'),
    timeOfDay: oneOf(v.timeOfDay, PARTS, 'anytime'),
    lowEnergy: str(v.lowEnergy, '', 200),
    steps: list(v.steps, (x) => (typeof x === 'string' ? x.slice(0, 200) : null)),
  };
}

/** A card the app can't draw is dropped; the message itself stays. */
function toCard(v: unknown): CoachCard | null {
  if (!isRecord(v)) return null;
  switch (v.type) {
    case 'breakdown':
      return {
        type: 'breakdown',
        task: str(v.task, '', 200),
        steps: list(v.steps, (x) => (typeof x === 'string' ? x.slice(0, 200) : null)),
        ...(typeof v.saved === 'boolean' ? { saved: v.saved } : {}),
      };
    case 'habit': {
      const suggestion = toSuggestion(v.suggestion);
      return suggestion ? { type: 'habit', suggestion, status: oneOf(v.status, ['pending', 'added', 'dismissed'] as const, 'pending') } : null;
    }
    case 'crisis':
      return { type: 'crisis' };
    case 'break':
      return { type: 'break', minutes: int(v.minutes, 5, 1, 30) };
    case 'progress':
      return { type: 'progress', completedToday: int(v.completedToday, 0, 0), habitsToday: int(v.habitsToday, 0, 0), stageName: str(v.stageName, '', 40) };
    default:
      return null;
  }
}

function toMessage(v: unknown, i: number): CoachMessage | null {
  if (!isRecord(v) || (v.role !== 'user' && v.role !== 'coach') || typeof v.text !== 'string') return null;
  const card = toCard(v.card);
  return { id: id(v.id) ?? `msg_saved_${i}`, role: v.role, text: v.text.slice(0, 4000), at: time(v.at, ''), ...(card ? { card } : {}) };
}

/** Any saved conversation → a well-formed one (data audit 2026-11-30: `messages: null` crashed Coach). */
export function normalizeCoach(raw: unknown): CoachData {
  const s = rec(raw);
  return {
    messages: list(s.messages, toMessage).slice(-MESSAGES_KEPT),
    sentAt: list(s.sentAt, (t) => (typeof t === 'number' && Number.isFinite(t) ? num(t, 0) : null)).slice(-20),
  };
}

export const COACH_PERSIST = simpleSpec('tc.coach.v1', 1, normalizeCoach);

export interface CoachState extends CoachData {
  add: (m: CoachMessage) => void;
  updateCard: (id: string, card: CoachCard) => void;
  recordSend: (now: number) => void;
  clear: () => void;
}

export const useCoach = create<CoachState>()(
  persist(
    (set) => ({
      messages: [],
      sentAt: [],
      add: (m) => set((s) => ({ messages: [...s.messages, m].slice(-MESSAGES_KEPT) })),
      updateCard: (id, card) =>
        set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, card } : m)) })),
      recordSend: (now) => set((s) => ({ sentAt: [...s.sentAt.filter((t) => now - t < 60_000), now] })),
      clear: () => set({ messages: [], sentAt: [] }),
    }),
    {
      name: COACH_PERSIST.name,
      version: COACH_PERSIST.version,
      storage: safeJSONStorage(),
      migrate: (persisted, version) => COACH_PERSIST.migrate(persisted, version) as CoachState,
      merge: (persisted, current) => ({ ...current, ...normalizeCoach(persisted) }),
    },
  ),
);

// Another tab's writes reach this one (stores/crossTab.ts).
syncAcrossTabs(useCoach);
