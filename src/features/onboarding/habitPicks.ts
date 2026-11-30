/**
 * First-habit suggestions tailored to the goals picked in onboarding.
 * Pure and deterministic so it can be unit tested.
 */
import type { GoalId } from '@/stores/profileStore';
import type { HabitTemplate } from '@/features/habits/catalog';
import { TIME_OF_DAY_LABEL } from '@/stores/habitStore';

const BY_GOAL: Record<GoalId, string[]> = {
  routines: ['t-water', 't-bed', 't-teeth', 't-plan'],
  organized: ['t-tidy', 't-inbox', 't-plan', 't-room'],
  focus: ['t-breathe', 't-plan', 't-read', 't-inbox'],
  selfcare: ['t-water', 't-breathe', 't-stretch', 't-outside'],
  easier: ['t-tidy', 't-room', 't-bed', 't-water'],
};

const FALLBACK = ['t-water', 't-stretch', 't-breathe', 't-bed', 't-outside', 't-tidy'];

export const MAX_FIRST_HABITS = 3;

/** Six suggestions: goal picks first (round-robin across goals), topped up with gentle defaults. */
export function suggestFirstHabits(goals: readonly GoalId[], count = 6): string[] {
  const out: string[] = [];
  const lists = goals.map((g) => BY_GOAL[g] ?? []);
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest && out.length < count; i += 1) {
    for (const l of lists) {
      const id = l[i];
      if (id && !out.includes(id) && out.length < count) out.push(id);
    }
  }
  for (const id of FALLBACK) {
    if (out.length >= count) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * About how long each suggestion takes, so a first pick reads as "Morning · 1 min" rather than an XP number
 * (forms grow by days showed up since D-048). Unknown habits fall back on their size.
 */
const MINUTES: Record<string, number> = {
  't-water': 1,
  't-breathe': 1,
  't-bed': 2,
  't-teeth': 2,
  't-stretch': 2,
  't-plan': 3,
  't-outside': 5,
  't-tidy': 5,
  't-read': 5,
  't-inbox': 5,
  't-walk': 10,
  't-room': 15,
};
const BY_SIZE: Record<HabitTemplate['size'], number> = { tiny: 1, small: 5, big: 10 };

/** "Morning · 1 min" — when it fits in the day and roughly how long it takes. */
export function habitPickMeta(t: Pick<HabitTemplate, 'id' | 'size' | 'timeOfDay'>): string {
  const min = MINUTES[t.id] ?? BY_SIZE[t.size];
  return `${TIME_OF_DAY_LABEL[t.timeOfDay]} · ${min} min`;
}
