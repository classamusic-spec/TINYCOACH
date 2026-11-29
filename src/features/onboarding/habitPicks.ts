/**
 * First-habit suggestions tailored to the goals picked in onboarding.
 * Pure and deterministic so it can be unit tested.
 */
import type { GoalId } from '@/stores/profileStore';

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
