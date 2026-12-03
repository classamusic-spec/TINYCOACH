/**
 * Evolution line — single source of truth for stage names, thresholds,
 * and lore. Thresholds are configurable here only (MASTER_SPEC §5).
 *
 * Art for every stage comes from the owner's reference sheets in
 * docs/design/reference (stage0 is an original hatch form). The owner
 * inserted Budling (stage 2) between Sprout and Blossom on 2026-11-28. Since 2026-11-29 forms are
 * reached by days you showed up (D-048).
 *
 * The year-long arc (arc batch, 2026-12-02; owner: "the final form should take at least about a year of app use"):
 * Budling 3 · Blossom 30 · Starbloom 120 · Prism Guardian 300 days showed up. For someone who shows up about five
 * days a week that is Budling in the first week, Blossom in the second month, Starbloom in the sixth and Prism
 * Guardian after about fourteen months; island expansions (rules/islets.ts), seasonal postcard sets, monthly recaps
 * and seasonal finds fill the months in between. A save that reached a form under an older, faster schedule keeps
 * it (forms never regress); its next form waits for the number here.
 */

export type StageId = 'seed' | 'sprout' | 'budling' | 'blossom' | 'starbloom' | 'prism';

export interface StageDef {
  id: StageId;
  index: number;
  name: string;
  /**
   * Days you showed up (any day with at least one tiny step; never resets, needn't be in a row) needed to
   * reach this form. Seed is pre-hatch. XP still drives levels and Dewdrops.
   */
  minDays: number;
  tagline: string;
  personality: string;
  signature: string;
  /** Accent used by UI chrome when this stage is active. */
  accent: string;
  reference?: string;
}

export const STAGES: readonly StageDef[] = [
  {
    id: 'seed',
    index: 0,
    name: 'Seedling Pod',
    minDays: 0,
    tagline: 'Something small is dreaming in there.',
    personality: 'Sleepy and full of promise',
    signature: 'Wiggles when you say hello',
    accent: '#9FD47A',
  },
  {
    id: 'sprout',
    index: 1,
    name: 'Sprout',
    minDays: 0,
    tagline: 'A jelly-soft sprout with two brave leaves.',
    personality: 'Curious, giggly, easily delighted',
    signature: 'Leaf wiggle and dewdrop sparkle',
    accent: '#7BC043',
    reference: 'docs/design/reference/stage1-sprout.png',
  },
  {
    id: 'budling',
    index: 2,
    name: 'Budling',
    minDays: 3,
    tagline: 'Two big leaves, one brave little flower.',
    personality: 'Earnest, bouncy, proud of its flower',
    signature: 'Flower bob and a leafy wave',
    accent: '#5FB04A',
    reference: 'docs/design/reference/stage2-budling.png',
  },
  {
    id: 'blossom',
    index: 3,
    name: 'Blossom',
    minDays: 30,
    tagline: 'Sun-warmed and wearing a crown of flowers.',
    personality: 'Cheerful, warm, a little bit dramatic',
    signature: 'Golden glow and drifting petals',
    accent: '#F5B829',
    reference: 'docs/design/reference/stage3-blossom.png',
  },
  {
    id: 'starbloom',
    index: 4,
    name: 'Starbloom',
    minDays: 120,
    tagline: 'A pocket of night sky, crowned in crystal.',
    personality: 'Dreamy, thoughtful, quietly wise',
    signature: 'Twinkling body-stars and stardust',
    accent: '#3B6FD8',
    reference: 'docs/design/reference/stage4-starbloom.png',
  },
  {
    id: 'prism',
    index: 5,
    name: 'Prism Guardian',
    minDays: 300,
    tagline: 'Rainbow light, prism crystals, a gentle guardian.',
    personality: 'Serene, protective, endlessly kind',
    signature: 'Clear crystal glass and a floating diamond halo',
    accent: '#7F97E0',
    reference: 'docs/design/reference/stage5-prism-guardian.png',
  },
] as const;

export const MAX_STAGE = STAGES.length - 1;

export function stageDef(index: number): StageDef {
  return STAGES[Math.max(0, Math.min(MAX_STAGE, index))]!;
}

/** Highest stage the days-showed-up count qualifies for (assuming hatched). */
export function stageForDays(days: number): number {
  let best = 1;
  for (const s of STAGES) {
    if (s.index >= 1 && days >= s.minDays) best = s.index;
  }
  return best;
}

/**
 * Next stage to evolve into, one step at a time, never regressing.
 * Returns null when no evolution is due.
 */
export function dueEvolution(currentStage: number, daysShowedUp: number): number | null {
  if (currentStage < 1) return null; // seed hatches via onboarding, not by days
  const target = stageForDays(daysShowedUp);
  return target > currentStage ? currentStage + 1 : null;
}

export interface EvolutionProgress {
  current: StageDef;
  next: StageDef | null;
  /** Days showed up so far (all-time). */
  days: number;
  /** Days needed for the next form (absolute), or 0 at the last form. */
  daysNeeded: number;
  ratio: number;
}

export function evolutionProgress(stageIndex: number, daysShowedUp: number): EvolutionProgress {
  const current = stageDef(stageIndex);
  const next = stageIndex < MAX_STAGE ? stageDef(stageIndex + 1) : null;
  if (!next) return { current, next: null, days: daysShowedUp, daysNeeded: 0, ratio: 1 };
  const span = Math.max(1, next.minDays - current.minDays);
  const into = Math.max(0, daysShowedUp - current.minDays);
  return { current, next, days: daysShowedUp, daysNeeded: next.minDays, ratio: Math.min(1, into / span) };
}
