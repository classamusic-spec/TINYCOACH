/**
 * First-habit suggestions tailored to the goals picked in onboarding, "Pick for me", and the grouped "Show more"
 * ideas. Pure and deterministic so it can be unit tested.
 */
import type { GoalId } from '@/stores/profileStore';
import type { HabitCategory } from '@/stores/habitStore';
import type { HabitTemplate } from '@/features/habits/catalog';
import { HABIT_TEMPLATES, templateById } from '@/features/habits/library';
import { TIME_OF_DAY_LABEL } from '@/stores/habitStore';

/**
 * Each goal's ideas, best first (the first four of each are the original library's). Nothing here assumes a life:
 * meds, pets, a job or school wait in the library until someone picks them (D-169).
 */
const BY_GOAL: Record<GoalId, string[]> = {
  routines: ['t-water', 't-bed', 't-teeth', 't-plan', 't-clothes', 't-dim', 't-breakfast'],
  organized: ['t-tidy', 't-inbox', 't-plan', 't-room', 't-keys', 't-letter', 't-clothes', 't-timer'],
  focus: ['t-breathe', 't-plan', 't-read', 't-inbox', 't-timer', 't-todo', 't-silent', 't-first-step'],
  selfcare: ['t-water', 't-breathe', 't-stretch', 't-outside', 't-eat', 't-headphones', 't-lie-down'],
  easier: ['t-tidy', 't-room', 't-bed', 't-water', 't-put-back', 't-keys', 't-first-step'],
};

const FALLBACK = ['t-water', 't-stretch', 't-breathe', 't-bed', 't-outside', 't-tidy'];

/** Up to five first habits (tasks batch; it was three). */
export const MAX_FIRST_HABITS = 5;
/** How many of the suggestions are marked "Suggested" (and what "Pick for me" picks). */
export const SUGGESTED_COUNT = 3;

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
 * "Pick for me": a gentle, balanced few from the suggestions. The first suggestion (the goal's best idea) always
 * comes; each next pick favours a shelf and a time of day not chosen yet, and short, tiny tasks over long ones.
 * Ties go to the earlier suggestion, so the same suggestions always give the same picks.
 */
export function pickForMe(options: readonly string[], count = SUGGESTED_COUNT): string[] {
  const pool = options.map(templateById).filter((t): t is HabitTemplate => !!t);
  if (pool.length === 0) return [];
  const chosen: HabitTemplate[] = [pool[0]!];
  while (chosen.length < Math.min(count, pool.length)) {
    const shelves = new Set(chosen.map((c) => c.category));
    const parts = new Set(chosen.map((c) => c.timeOfDay));
    let best: HabitTemplate | null = null;
    let bestScore = -Infinity;
    for (const t of pool) {
      if (chosen.includes(t)) continue;
      let score = shelves.has(t.category) ? 0 : 4;
      score += t.timeOfDay === 'anytime' ? 1 : parts.has(t.timeOfDay) ? 0 : 2;
      score -= Math.min(t.minutes, 10) / 5;
      if (t.size === 'tiny') score += 1;
      if (t.size === 'big') score -= 3;
      if (score > bestScore) {
        best = t;
        bestScore = score;
      }
    }
    if (!best) break;
    chosen.push(best);
  }
  return chosen.map((t) => t.id);
}

/** "Show more": a few more ideas from shelves people often want, two per shelf. */
const MORE_SHELVES: readonly { category: HabitCategory; ids: readonly string[] }[] = [
  { category: 'nourish', ids: ['t-eat', 't-breakfast', 't-snack', 't-fruit'] },
  { category: 'sensory', ids: ['t-headphones', 't-dim', 't-cold-water'] },
  { category: 'rest', ids: ['t-lie-down', 't-nothing', 't-phone-away'] },
  { category: 'organization', ids: ['t-keys', 't-clothes', 't-put-back'] },
  { category: 'connection', ids: ['t-emoji', 't-voice-note', 't-thanks'] },
  { category: 'creative', ids: ['t-doodle', 't-photo', 't-idea'] },
];

export interface IdeaGroup {
  category: HabitCategory;
  ids: string[];
}

/** Up to three shelves of two more ideas (six more in all, so twelve at most on screen), none already shown. */
export function moreFirstHabits(options: readonly string[], shelves = 3, perShelf = 2): IdeaGroup[] {
  const out: IdeaGroup[] = [];
  for (const s of MORE_SHELVES) {
    if (out.length >= shelves) break;
    const ids = s.ids.filter((id) => !options.includes(id) && templateById(id)).slice(0, perShelf);
    if (ids.length === perShelf) out.push({ category: s.category, ids });
  }
  return out;
}

/**
 * The library's "Suggested" shelf: the goal ideas, then the gentle defaults, then every tiny task, leaving out what
 * is already in the plan.
 */
export function librarySuggestions(goals: readonly GoalId[], taken: (t: HabitTemplate) => boolean, count = 6): HabitTemplate[] {
  const ids = [...suggestFirstHabits(goals, 12), ...FALLBACK, ...HABIT_TEMPLATES.filter((t) => t.size === 'tiny').map((t) => t.id)];
  const out: HabitTemplate[] = [];
  for (const id of ids) {
    if (out.length >= count) break;
    const t = templateById(id);
    if (t && !out.includes(t) && !taken(t)) out.push(t);
  }
  return out;
}

const BY_SIZE: Record<HabitTemplate['size'], number> = { tiny: 1, small: 5, big: 10 };

/**
 * "Morning · 1 min" — when it fits in the day and roughly how long it takes (a first pick reads this way rather
 * than as an XP number, since forms grow by days showed up, D-048). Without minutes it falls back on the size.
 */
export function habitPickMeta(t: Pick<HabitTemplate, 'size' | 'timeOfDay'> & { id?: string; minutes?: number }): string {
  const min = t.minutes ?? BY_SIZE[t.size];
  return `${TIME_OF_DAY_LABEL[t.timeOfDay]} · ${min} min`;
}
