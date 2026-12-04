/**
 * plants: the moment Mallow tends a habit's plant (written by the 3D world, scene/plantsBridge.ts; read on Home by
 * PlantTendLines, which may say a line about it). Not saved. No three.js, so both lazy chunks can import it.
 */
import { create } from 'zustand';
import type { PlantSpecies, PlantStage } from '@/game/rules/rooted';

export interface Tended {
  /** Counts tends, so the same plant tended twice is still a new moment. */
  n: number;
  habitId: string;
  /** The plant's name: its habit's title (or the last one kept); '' when unknown (QA's sample plants). */
  name: string;
  species: PlantSpecies;
  /** The stage it shows now. */
  stage: PlantStage;
  /** This check brought it to a new young stage (leafy, a bud). */
  stageUp: boolean;
  /** Mallow walked over (false: the plant only sparkled — reduced motion, asleep, Watch mode…). */
  walked: boolean;
  /** b8 (daily growth): the done days it wears on the island now, and whether this check grew it a piece. */
  days?: number;
  grew?: boolean;
}

export const useTended = create<{ last: Tended | null }>(() => ({ last: null }));

export function publishTended(t: Omit<Tended, 'n'>): void {
  useTended.setState((s) => ({ last: { ...t, n: (s.last?.n ?? 0) + 1 } }));
}
