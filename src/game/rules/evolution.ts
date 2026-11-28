/**
 * Evolution line — single source of truth for stage names, thresholds,
 * and lore. Thresholds are configurable here only (MASTER_SPEC §5).
 *
 * Art for every stage comes from the owner's reference sheets in
 * docs/design/reference (stage0 is an original hatch form).
 */

export type StageId = 'seed' | 'sprout' | 'blossom' | 'starbloom' | 'prism';

export interface StageDef {
  id: StageId;
  index: number;
  name: string;
  /** Cumulative XP needed (after hatching). Seed is pre-hatch. */
  minXp: number;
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
    minXp: 0,
    tagline: 'Something small is dreaming in there.',
    personality: 'Sleepy and full of promise',
    signature: 'Wiggles when you say hello',
    accent: '#9FD47A',
  },
  {
    id: 'sprout',
    index: 1,
    name: 'Sprout',
    minXp: 0,
    tagline: 'A jelly-soft sprout with two brave leaves.',
    personality: 'Curious, giggly, easily delighted',
    signature: 'Leaf wiggle and dewdrop sparkle',
    accent: '#7BC043',
    reference: 'docs/design/reference/stage1-sprout.png',
  },
  {
    id: 'blossom',
    index: 2,
    name: 'Blossom',
    minXp: 100,
    tagline: 'Sun-warmed and wearing a crown of flowers.',
    personality: 'Cheerful, warm, a little bit dramatic',
    signature: 'Golden glow and drifting petals',
    accent: '#F5B829',
    reference: 'docs/design/reference/stage2-blossom.png',
  },
  {
    id: 'starbloom',
    index: 3,
    name: 'Starbloom',
    minXp: 300,
    tagline: 'A pocket of night sky, crowned in crystal.',
    personality: 'Dreamy, thoughtful, quietly wise',
    signature: 'Twinkling body-stars and stardust',
    accent: '#3B6FD8',
    reference: 'docs/design/reference/stage3-starbloom.png',
  },
  {
    id: 'prism',
    index: 4,
    name: 'Prism Guardian',
    minXp: 700,
    tagline: 'Rainbow light, prism crystals, a gentle guardian.',
    personality: 'Serene, protective, endlessly kind',
    signature: 'Iridescent sheen and a floating diamond halo',
    accent: '#E8A33A',
    reference: 'docs/design/reference/stage4-prism-guardian.png',
  },
] as const;

export const MAX_STAGE = STAGES.length - 1;

export function stageDef(index: number): StageDef {
  return STAGES[Math.max(0, Math.min(MAX_STAGE, index))]!;
}

/** Highest stage the XP total qualifies for (assuming hatched). */
export function stageForXp(xp: number): number {
  let best = 1;
  for (const s of STAGES) {
    if (s.index >= 1 && xp >= s.minXp) best = s.index;
  }
  return best;
}

/**
 * Next stage to evolve into, one step at a time, never regressing.
 * Returns null when no evolution is due.
 */
export function dueEvolution(currentStage: number, xp: number): number | null {
  if (currentStage < 1) return null; // seed hatches via onboarding, not XP
  const target = stageForXp(xp);
  return target > currentStage ? currentStage + 1 : null;
}

export interface EvolutionProgress {
  current: StageDef;
  next: StageDef | null;
  xpIntoStage: number;
  xpForNext: number;
  ratio: number;
}

export function evolutionProgress(stageIndex: number, xp: number): EvolutionProgress {
  const current = stageDef(stageIndex);
  const next = stageIndex < MAX_STAGE ? stageDef(stageIndex + 1) : null;
  if (!next) {
    return { current, next: null, xpIntoStage: xp - current.minXp, xpForNext: 0, ratio: 1 };
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const into = Math.max(0, xp - current.minXp);
  return { current, next, xpIntoStage: into, xpForNext: span, ratio: Math.min(1, into / span) };
}
