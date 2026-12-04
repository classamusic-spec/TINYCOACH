/**
 * "Pick one for me" (focus batch): one remaining task for now, chosen by a fixed rule (no odds, nothing to win).
 *
 * 1. Never a task that is already done.
 * 2. This part of the day and Anytime come first; then what is still open from earlier today; a later part of the
 *    day only when nothing else is left.
 * 3. On a low-energy day (a tired or heavy check-in today, a gentle week, a tiny version already used today, or — b7
 *    energy — "Low" as today's energy), tiny tasks come first within that group.
 * 4. Otherwise the order is a stable shuffle of the day and the pick's round (`seed`), so "Another one" moves on and
 *    the same round always gives the same answer.
 */
import type { Completion, Habit } from '@/stores/habitStore';
import type { MoodEntry } from '@/stores/moodStore';
import { LOW_MOODS } from '@/game/services/moodService';
import { hashString } from '@/utils/id';
import type { DayPart } from './nowNext';

/** "Another one" at most this many times per pick. */
export const MAX_REPICKS = 2;

const PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening'];
const EFFORT = { tiny: 0, small: 1, big: 2 } as const;

export interface PickInput {
  /** Today's habits (as Today lists them). */
  habits: readonly Habit[];
  isDone: (h: Habit) => boolean;
  part: DayPart;
  lowEnergy: boolean;
  /** Already shown in this pick (so "Another one" is always another one). */
  exclude?: readonly string[];
  seed: string;
}

/** 0: now or anytime · 1: still open from earlier · 2: later today. */
function group(h: Habit, part: DayPart): number {
  if (h.timeOfDay === 'anytime' || h.timeOfDay === part) return 0;
  return PARTS.indexOf(h.timeOfDay) < PARTS.indexOf(part) ? 1 : 2;
}

/** Every task that could be picked, best first. */
export function rankPicks({ habits, isDone, part, lowEnergy, exclude = [], seed }: PickInput): Habit[] {
  const key = (h: Habit) => [
    group(h, part),
    lowEnergy ? EFFORT[h.size] : 0,
    // this part of the day before Anytime
    h.timeOfDay === part ? 0 : 1,
    hashString(`${seed}:${h.id}`),
  ];
  return habits
    .filter((h) => !h.archived && !isDone(h) && !exclude.includes(h.id))
    .map((h) => ({ h, k: key(h) }))
    .sort((a, b) => {
      for (let i = 0; i < a.k.length; i += 1) if (a.k[i] !== b.k[i]) return a.k[i]! - b.k[i]!;
      return a.h.order - b.h.order;
    })
    .map((x) => x.h);
}

export const pickOne = (input: PickInput): Habit | null => rankPicks(input)[0] ?? null;

/**
 * A low-energy day: today's latest check-in was tired or heavy, a gentle week is on, a tiny version was used, or (b7
 * energy) today's energy is low.
 */
export function lowEnergyDay({
  day,
  moods,
  gentleUntil,
  completions,
  energy = null,
}: {
  day: string;
  moods: readonly MoodEntry[];
  gentleUntil: string | null;
  completions: Record<string, Completion>;
  /** b7 energy: today's answer (stores/energyStore.ts). */
  energy?: 'low' | 'okay' | 'good' | null;
}): boolean {
  if (energy === 'low') return true;
  const latest = moods.filter((m) => m.dateKey === day).sort((a, b) => (a.at < b.at ? 1 : -1))[0];
  if (latest && LOW_MOODS.includes(latest.mood)) return true;
  if (gentleUntil && gentleUntil >= day) return true;
  return Object.values(completions).some((c) => c.dateKey === day && c.lowEnergy);
}
