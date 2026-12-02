/**
 * plants: a habit's plant as the screens show it (the Today row's chip, the habit page, the journal): its kind, the
 * stage by the days it shows, those days stated literally, and where it is (on the island, waiting for a spot, or
 * resting). Reads the habit ledger and the islands store; loads with the lazy plant UI, never with the first screen.
 */
import { useHabits, type Habit } from '@/stores/habitStore';
import { useIslands } from '@/stores/islandStore';
import { daysDoneByHabit, plantSpecies, shownDays, shownStage, type DoneRecord, type PlantPlace, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';

/** Days done per habit, worked out once per ledger (every row on Today shares it). */
let memo: { c: object | null; m: Map<string, number> } = { c: null, m: new Map() };
export function daysByHabit(completions: Readonly<Record<string, DoneRecord>>): Map<string, number> {
  if (completions !== memo.c) memo = { c: completions, m: daysDoneByHabit(completions) };
  return memo.m;
}

export interface HabitPlant {
  species: PlantSpecies;
  stage: PlantStage;
  /** Days done (a rooted plant never below its milestone). */
  days: number;
  place: PlantPlace;
  rooted: boolean;
}

export function useHabitPlant(habit: Pick<Habit, 'id' | 'emoji' | 'category' | 'archived'>): HabitPlant {
  const live = useHabits((s) => daysByHabit(s.completions).get(habit.id) ?? 0);
  const rooted = useIslands((s) => s.plants.find((p) => p.habitId === habit.id) ?? null);
  const young = useIslands((s) => s.young.find((y) => y.habitId === habit.id) ?? null);
  const species = rooted?.species ?? plantSpecies(habit);
  const spot = rooted ? rooted.spot : (young?.spot ?? -1);
  const place: PlantPlace = !rooted && habit.archived ? 'resting' : spot >= 0 ? 'island' : 'waiting';
  return { species, stage: shownStage(live, rooted), days: shownDays(live, rooted), place, rooted: !!rooted };
}

/** “Dec 2” (the day a plant was planted, for one not done yet). */
export function plantedOn(iso: string): string {
  const d = new Date(iso);
  return Number.isFinite(d.getTime()) ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
}
