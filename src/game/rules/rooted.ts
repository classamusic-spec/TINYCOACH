/**
 * Rooted habits — the island keeps a living record of the person's own habits (pure rules; no stores, no three.js).
 *
 * A habit done on 21 days takes root as a named plant on the island; on 66 days it blooms. The days are the habit's
 * own "done" records (`habitStore` completions: one per habit per logical day, tiny versions included), in any order
 * and with any gaps — days missed are never counted or shown.
 *
 * Never lost:
 * - a plant, once rooted (or in bloom), stays: archiving or deleting the habit keeps it (the islands store keeps its
 *   last name), and renaming the habit renames it (the live title wins while the habit exists);
 * - counts are read from the completion ledger, which nothing trims; only the person's own Undo of a check takes that
 *   one day back, and even then a rooted or blooming plant never shows fewer days than its milestone.
 *
 * Each ceremony happens once: a plant's record is written when its "took root" card opens, and `bloomedOn` when its
 * "in bloom" card opens (stores/islandStore.ts). Nothing here exists in Little Sprouts.
 */
import type { HabitCategory } from '@/stores/habitStore';

export const ROOT_DAYS = 21;
export const BLOOM_DAYS = 66;
/** Planting spots around the island's outer ring (world/rooted.ts places them); later plants are listed only. */
export const PLANT_SPOTS = 10;

export type PlantSpecies = 'reeds' | 'birch' | 'lavender' | 'moonflower' | 'berry' | 'shrub';

export interface PlantSpeciesDef {
  id: PlantSpecies;
  /** Plain words for the plant, read after “a” or “its” (cards, Garden, screen readers). */
  name: string;
  /** What it does at 66 days, as a sentence for the bloom card. */
  bloom: string;
}

export const PLANT_SPECIES: Readonly<Record<PlantSpecies, PlantSpeciesDef>> = {
  reeds: { id: 'reeds', name: 'reed pond', bloom: 'A pink water lily opens on its pond.' },
  birch: { id: 'birch', name: 'young birch', bloom: 'Golden catkins sway on its birch.' },
  lavender: { id: 'lavender', name: 'lavender patch', bloom: 'Its lavender opens in soft purple.' },
  moonflower: { id: 'moonflower', name: 'moonflower', bloom: 'Its moonflowers glow softly at night.' },
  berry: { id: 'berry', name: 'berry bush', bloom: 'Its berries are ripe and round.' },
  shrub: { id: 'shrub', name: 'round shrub', bloom: 'Little flowers open all over its shrub.' },
};

/** The habit fields a plant is chosen from. */
export interface PlantHabit {
  id: string;
  title: string;
  emoji: string;
  category: HabitCategory;
  archived?: boolean;
}

/** A plant on the island (persisted by stores/islandStore.ts). Its existence means its "took root" card was shown. */
export interface RootedPlant {
  habitId: string;
  /** The habit's last known title (kept when the habit is deleted; the live title wins while it exists). */
  name: string;
  species: PlantSpecies;
  /** Planting spot 0…PLANT_SPOTS-1 (fixed once given), or -1 when every spot is taken (listed in Garden only). */
  spot: number;
  /** The day of the habit's 21st done day. */
  rootedOn: string;
  /** The day of its 66th done day, once its "in bloom" card was shown; null before. */
  bloomedOn: string | null;
}

/** Minimal completion shape (habitStore `Completion`). */
export interface DoneRecord {
  habitId: string;
  dateKey: string;
}

/** Each habit's done days, sorted (one entry per logical day, however the ledger is keyed). */
export function doneDaysByHabit(completions: Readonly<Record<string, DoneRecord>>): Map<string, string[]> {
  const sets = new Map<string, Set<string>>();
  for (const c of Object.values(completions)) {
    if (!c || typeof c.habitId !== 'string' || typeof c.dateKey !== 'string') continue;
    let s = sets.get(c.habitId);
    if (!s) sets.set(c.habitId, (s = new Set()));
    s.add(c.dateKey);
  }
  const out = new Map<string, string[]>();
  for (const [id, s] of sets) out.set(id, [...s].sort());
  return out;
}

/** Days done per habit. */
export function daysDoneByHabit(completions: Readonly<Record<string, DoneRecord>>): Map<string, number> {
  const out = new Map<string, number>();
  for (const [id, days] of doneDaysByHabit(completions)) out.set(id, days.length);
  return out;
}

export type RootStage = 'growing' | 'rooted' | 'bloom';

export function rootStage(days: number): RootStage {
  return days >= BLOOM_DAYS ? 'bloom' : days >= ROOT_DAYS ? 'rooted' : 'growing';
}

/**
 * The days a plant shows: the live count, never below the milestone its card celebrated (an undone check never
 * shrinks a rooted plant).
 */
export function shownDays(live: number, plant?: Pick<RootedPlant, 'bloomedOn'> | null): number {
  if (!plant) return live;
  return Math.max(live, plant.bloomedOn ? BLOOM_DAYS : ROOT_DAYS);
}

const strip = (e: string) => e.replace(/[︎️]/g, '').trim();
const SLEEP = new Set(['😴', '🌙', '🛌']);
const FOOD = new Set(['🍎', '🥗', '🍓', '🥕', '🍌', '🥦', '🍇', '🫐']);
const MIND = new Set(['🧘', '🫧']);
const MOVE = new Set(['🤸', '🚶', '🏃', '🚴', '🏊', '🧗', '⚽', '🎾', '💃', '🏋', '🧎']);

/**
 * A plant for a habit, from its category and its icon: water → reeds and a lily; movement → a young birch;
 * mind and breath, and sensory calm → lavender; sleep and rest → a moonflower; food and meds → a berry bush;
 * anything else (connection and creative too) → a round shrub. Icons decide for habits filed elsewhere; a bed made
 * in the morning stays a shrub. (The rest, food & meds and sensory shelves arrived with the task library.)
 */
export function plantSpecies(habit: Pick<PlantHabit, 'emoji' | 'category'>): PlantSpecies {
  const e = strip(habit.emoji ?? '');
  if (habit.category === 'rest' || SLEEP.has(e) || (e === '🛏' && habit.category !== 'household' && habit.category !== 'organization')) return 'moonflower';
  if (habit.category === 'nourish' || FOOD.has(e)) return 'berry';
  if (e === '💧' || habit.category === 'hydration') return 'reeds';
  if (MIND.has(e) || habit.category === 'mindfulness' || habit.category === 'sensory') return 'lavender';
  if (MOVE.has(e) || habit.category === 'movement') return 'birch';
  return 'shrub';
}

/** The lowest planting spot nobody has (spot order = most visible first), or -1. */
export function freeSpot(plants: readonly Pick<RootedPlant, 'spot'>[], spots = PLANT_SPOTS): number {
  const taken = new Set(plants.map((p) => p.spot));
  for (let i = 0; i < spots; i += 1) if (!taken.has(i)) return i;
  return -1;
}

/** A plant's name right now: the habit's live title while it exists (renames follow), else the last one kept. */
export function plantName(plant: Pick<RootedPlant, 'habitId' | 'name'>, habits: readonly Pick<PlantHabit, 'id' | 'title'>[]): string {
  const live = habits.find((h) => h.id === plant.habitId)?.title;
  return (live && live.trim()) || plant.name || 'A tiny habit';
}

export interface Ceremony {
  kind: 'root' | 'bloom';
  habitId: string;
  /** The day the milestone was reached (its 21st / 66th done day). */
  day: string;
}

/**
 * Ceremonies waiting to be shown, oldest milestone first: a habit (still in the list, archived or not) with 21+ done
 * days and no plant yet → "took root"; a plant whose habit has 66+ done days and no bloom yet → "in bloom".
 */
export function pendingCeremonies(
  habits: readonly Pick<PlantHabit, 'id'>[],
  completions: Readonly<Record<string, DoneRecord>>,
  plants: readonly RootedPlant[],
): Ceremony[] {
  const days = doneDaysByHabit(completions);
  const byId = new Map(plants.map((p) => [p.habitId, p]));
  const out: Ceremony[] = [];
  for (const h of habits) {
    const done = days.get(h.id) ?? [];
    const plant = byId.get(h.id);
    if (!plant && done.length >= ROOT_DAYS) out.push({ kind: 'root', habitId: h.id, day: done[ROOT_DAYS - 1]! });
  }
  // a deleted habit's plant still blooms if its days were already there (its completions are kept)
  for (const p of plants) {
    const done = days.get(p.habitId) ?? [];
    if (!p.bloomedOn && done.length >= BLOOM_DAYS) out.push({ kind: 'bloom', habitId: p.habitId, day: done[BLOOM_DAYS - 1]! });
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === b.kind ? 0 : a.kind === 'root' ? -1 : 1));
}

/**
 * The plants after showing these ceremonies' cards (idempotent: a ceremony already applied changes nothing). New
 * plants take the next free spot, the habit's species and its current title.
 */
export function applyCeremonies(
  plants: readonly RootedPlant[],
  ceremonies: readonly Ceremony[],
  habits: readonly PlantHabit[],
): RootedPlant[] {
  const out = plants.map((p) => ({ ...p }));
  for (const c of ceremonies) {
    const existing = out.find((p) => p.habitId === c.habitId);
    if (c.kind === 'root') {
      if (existing) continue;
      const h = habits.find((x) => x.id === c.habitId);
      if (!h) continue;
      out.push({ habitId: h.id, name: h.title, species: plantSpecies(h), spot: freeSpot(out), rootedOn: c.day, bloomedOn: null });
    } else if (existing && !existing.bloomedOn) {
      existing.bloomedOn = c.day;
    }
  }
  return out;
}

/** Garden's list: every rooted habit, then gentle progress for the other active habits (days done, never missed). */
export interface RootedRow {
  habitId: string;
  name: string;
  species: PlantSpecies;
  stage: RootStage;
  days: number;
  /** The next milestone (21 or 66), or null in bloom. */
  goal: number | null;
  plant: RootedPlant | null;
}

export function rootedRows(
  habits: readonly PlantHabit[],
  completions: Readonly<Record<string, DoneRecord>>,
  plants: readonly RootedPlant[],
): RootedRow[] {
  const live = daysDoneByHabit(completions);
  const rows: RootedRow[] = plants.map((p) => {
    const days = shownDays(live.get(p.habitId) ?? 0, p);
    const stage: RootStage = p.bloomedOn ? 'bloom' : 'rooted';
    return { habitId: p.habitId, name: plantName(p, habits), species: p.species, stage, days, goal: stage === 'bloom' ? null : BLOOM_DAYS, plant: p };
  });
  const planted = new Set(plants.map((p) => p.habitId));
  for (const h of habits) {
    if (planted.has(h.id)) continue;
    const days = live.get(h.id) ?? 0;
    // (a habit whose card is still waiting for Home already shows as rooted here; an archived one that never took
    // root rests, off the list)
    const stage = rootStage(days);
    if (h.archived && stage === 'growing') continue;
    rows.push({ habitId: h.id, name: h.title || 'A tiny habit', species: plantSpecies(h), stage, days, goal: stage === 'bloom' ? null : stage === 'rooted' ? BLOOM_DAYS : ROOT_DAYS, plant: null });
  }
  return rows;
}
