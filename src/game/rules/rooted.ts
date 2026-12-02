/**
 * Habit plants — every habit is a named plant on the island from its first day (pure rules; no stores, no three.js).
 *
 * Stages come from the habit's own done days (`habitStore` completions: one per habit per logical day, tiny versions
 * included), in any order and with any gaps — days missed are never counted or shown: a seedling (0–6), leafy (7–13),
 * a bud (14–20), rooted at 21 and in bloom at 66. Taking root and blooming keep their ceremonies (a card on Home);
 * the young stages have none (Mallow may mention one when it tends the plant).
 *
 * Never lost, never backwards:
 * - counts are read from the completion ledger, which nothing trims; only the person's own Undo of a check takes that
 *   one day back (a young plant then shows the day before's stage), and a rooted or blooming plant never shows fewer
 *   days than its milestone;
 * - a plant, once rooted (or in bloom), stays where it stands: archiving or deleting the habit keeps it (the islands
 *   store keeps its last name), and renaming the habit renames it;
 * - a young plant keeps its spot once given. Archiving its habit lets it rest off the island (listed as Resting);
 *   restoring the habit brings it back. A deleted habit's young plant rests under its last name if the habit was ever
 *   done; one that was never done (an Undo of an add, onboarding's Back) simply goes with it.
 *
 * Spots: PLANT_SPOTS around the outer ring (world/rooted.ts places them, most visible first). When every spot is
 * taken, a new plant waits for one and is placed when one frees up.
 *
 * Each ceremony happens once: a rooted plant's record is written when its "took root" card opens, and `bloomedOn`
 * when its "in bloom" card opens (stores/islandStore.ts).
 */
import type { HabitCategory } from '@/stores/habitStore';

export const ROOT_DAYS = 21;
export const BLOOM_DAYS = 66;
/** plants: the young stages (a seedling until then). */
export const LEAFY_DAYS = 7;
export const BUD_DAYS = 14;
/** Planting spots around the island's outer ring (world/rooted.ts places them); later plants wait for one. */
export const PLANT_SPOTS = 10;

export type PlantSpecies = 'reeds' | 'birch' | 'lavender' | 'moonflower' | 'berry' | 'shrub';

export interface PlantSpeciesDef {
  id: PlantSpecies;
  /** Plain words for the plant, read after “a” or “its” (cards, the journal, screen readers). */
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

/** The plant's stages, youngest first. */
export type PlantStage = 'seedling' | 'leafy' | 'bud' | 'rooted' | 'bloom';
export const PLANT_STAGES: readonly PlantStage[] = ['seedling', 'leafy', 'bud', 'rooted', 'bloom'];

/** Plain words for a stage after “·” (“young birch · leafy”). */
export const STAGE_LABEL: Readonly<Record<PlantStage, string>> = {
  seedling: 'seedling',
  leafy: 'leafy',
  bud: 'in bud',
  rooted: 'rooted',
  bloom: 'in bloom',
};

/**
 * What each stage shows, counted on the 3D plant and the stickers (world/rooted.ts and stickers/plants.tsx build
 * exactly these, and Mallow's lines quote them): a seedling's first leaves, a leafy plant's leaves, and what the
 * plant in bloom carries.
 */
export const SEEDLING_LEAVES = 2;
export const LEAFY_LEAVES = 5;
export const BLOOM_PARTS: Readonly<Record<PlantSpecies, number>> = { reeds: 1, birch: 7, lavender: 9, moonflower: 3, berry: 11, shrub: 5 };

/**
 * Each kind's young look (the 3D plant and its stickers): the leaves and their shade, the closed bud and its tip, and
 * whether the bud is long (the birch's catkin, a lavender spike). Generic shapes; the colours hint at what it will be.
 */
export const YOUNG_COLORS: Readonly<Record<PlantSpecies, { leaf: string; dark: string; bud: string; budTip: string; long: boolean }>> = {
  reeds: { leaf: '#7cc49a', dark: '#4f9a74', bud: '#f6b8cc', budTip: '#ff9fbf', long: false },
  birch: { leaf: '#a6dc74', dark: '#6fb552', bud: '#d8d27a', budTip: '#e8c25a', long: true },
  lavender: { leaf: '#9fbc98', dark: '#748f70', bud: '#b3a3df', budTip: '#8e6fd2', long: true },
  moonflower: { leaf: '#5fae4e', dark: '#3f8a3c', bud: '#f3f8ea', budTip: '#fffbe0', long: false },
  berry: { leaf: '#7cc35a', dark: '#4f9a45', bud: '#fff0f3', budTip: '#f7c6d2', long: false },
  shrub: { leaf: '#93d067', dark: '#5fa548', bud: '#ffd0e0', budTip: '#ffb3c7', long: false },
};

/** A stage by days done: seedling 0–6, leafy 7–13, bud 14–20, rooted 21–65, in bloom 66+. */
export function plantStage(days: number): PlantStage {
  if (days >= BLOOM_DAYS) return 'bloom';
  if (days >= ROOT_DAYS) return 'rooted';
  if (days >= BUD_DAYS) return 'bud';
  if (days >= LEAFY_DAYS) return 'leafy';
  return 'seedling';
}

export const stageRank = (s: PlantStage): number => PLANT_STAGES.indexOf(s);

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
  /** Planting spot 0…PLANT_SPOTS-1 (fixed once given), or -1 while every spot is taken (it waits for one). */
  spot: number;
  /** The day of the habit's 21st done day. */
  rootedOn: string;
  /** The day of its 66th done day, once its "in bloom" card was shown; null before. */
  bloomedOn: string | null;
}

/**
 * A habit's plant before it takes root (seedling, leafy, bud): saved so its spot never changes (stores/islandStore.ts,
 * islands v2). When it roots, the rooted record takes over its spot.
 */
export interface YoungPlant {
  habitId: string;
  /** The habit's last known title (a deleted habit's resting plant keeps it). */
  name: string;
  /** Its kind, from the habit (kept for a deleted habit's resting plant). */
  species: PlantSpecies;
  /**
   * Its spot while on the island, or -1 while it waits for one. A resting plant keeps the spot it had as a soft claim:
   * restoring its habit brings it back there if no other plant has needed it meanwhile.
   */
  spot: number;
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

/** (D-095) Rooted or not by days alone; kept for the ceremony rules. */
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

/** A plant's stage in words and lists: by the days it shows (a rooted plant never below its milestone). */
export function shownStage(live: number, rooted?: Pick<RootedPlant, 'bloomedOn'> | null): PlantStage {
  return plantStage(shownDays(live, rooted));
}

/**
 * The stage a plant wears on the island. Young stages follow the days; taking root and blooming wait for their card
 * (the card grows the plant in, as before), so a habit with 21 days and its card still to come stays a bud there,
 * and a rooted plant keeps its look until its "in bloom" card.
 */
export function islandStage(live: number, rooted?: Pick<RootedPlant, 'bloomedOn'> | null): PlantStage {
  if (rooted) return rooted.bloomedOn ? 'bloom' : 'rooted';
  const s = plantStage(live);
  return s === 'rooted' || s === 'bloom' ? 'bud' : s;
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

/** Young plants on the island now: their habit exists and isn't archived. */
function activeYoung(young: readonly YoungPlant[], habits: readonly PlantHabit[]): YoungPlant[] {
  const live = new Map(habits.map((h) => [h.id, h]));
  return young.filter((y) => {
    const h = live.get(y.habitId);
    return !!h && !h.archived;
  });
}

/**
 * The plants after showing these ceremonies' cards (idempotent: a ceremony already applied changes nothing). A new
 * rooted plant keeps its young plant's spot (plants: it has stood there since its first day), else takes the next
 * spot no plant on the island has, or waits for one; it takes the habit's species and current title.
 */
export function applyCeremonies(
  plants: readonly RootedPlant[],
  ceremonies: readonly Ceremony[],
  habits: readonly PlantHabit[],
  young: readonly YoungPlant[] = [],
): RootedPlant[] {
  const out = plants.map((p) => ({ ...p }));
  const standing = activeYoung(young, habits);
  for (const c of ceremonies) {
    const existing = out.find((p) => p.habitId === c.habitId);
    if (c.kind === 'root') {
      if (existing) continue;
      const h = habits.find((x) => x.id === c.habitId);
      if (!h) continue;
      const own = young.find((y) => y.habitId === h.id);
      const others = standing.filter((y) => y.habitId !== h.id);
      const keep = own && own.spot >= 0 && !out.some((p) => p.spot === own.spot) && !others.some((y) => y.spot === own.spot);
      const spot = keep ? own.spot : freeSpot([...out, ...others]);
      out.push({ habitId: h.id, name: h.title, species: plantSpecies(h), spot, rootedOn: c.day, bloomedOn: null });
    } else if (existing && !existing.bloomedOn) {
      existing.bloomedOn = c.day;
    }
  }
  return out;
}

/**
 * Where every plant stands (the one reconcile step, run when the habit list changes, on load and after a ceremony):
 * - every live habit without a rooted record has a young plant (a new one waits for a spot first);
 * - rooted plants never move; young ones on the island keep their spots;
 * - an archived habit's young plant rests off the island; a deleted habit's rests under its last name if it was ever
 *   done, and goes with it if not;
 * - plants waiting for a spot take the lowest free one, rooted ones first, then young ones in planting order; a
 *   resting plant's old spot is given out last, so a quick archive and restore comes back to the same place.
 * Returns the same arrays when nothing changed.
 */
export function placePlants(
  habits: readonly PlantHabit[],
  daysByHabit: ReadonlyMap<string, number>,
  rooted: readonly RootedPlant[],
  young: readonly YoungPlant[],
  spots = PLANT_SPOTS,
): { rooted: readonly RootedPlant[]; young: readonly YoungPlant[] } {
  const live = new Map(habits.map((h) => [h.id, h]));
  const rootedIds = new Set(rooted.map((p) => p.habitId));
  let changed = false;

  // 1) one young plant per live habit that hasn't rooted; a deleted habit's rests only if it was ever done
  const seen = new Set<string>();
  const nextYoung: YoungPlant[] = [];
  for (const y of young) {
    if (rootedIds.has(y.habitId) || seen.has(y.habitId)) {
      changed = true;
      continue;
    }
    const h = live.get(y.habitId);
    if (!h && !(daysByHabit.get(y.habitId) ?? 0)) {
      changed = true;
      continue;
    }
    seen.add(y.habitId);
    if (h) {
      const name = h.title.trim().slice(0, 200) || y.name;
      const species = plantSpecies(h);
      if (name !== y.name || species !== y.species) {
        nextYoung.push({ ...y, name, species });
        changed = true;
        continue;
      }
    }
    nextYoung.push(y);
  }
  for (const h of habits) {
    if (rootedIds.has(h.id) || seen.has(h.id)) continue;
    seen.add(h.id);
    nextYoung.push({ habitId: h.id, name: h.title.trim().slice(0, 200), species: plantSpecies(h), spot: -1 });
    changed = true;
  }

  // 2) who stands where: rooted plants first (they never move), then young plants on the island
  const valid = (s: number) => Number.isInteger(s) && s >= 0 && s < spots;
  const taken = new Set<number>();
  const nextRooted = rooted.map((p) => {
    if (valid(p.spot) && !taken.has(p.spot)) {
      taken.add(p.spot);
      return p;
    }
    if (p.spot === -1) return p;
    changed = true;
    return { ...p, spot: -1 };
  });
  const isActive = (y: YoungPlant) => {
    const h = live.get(y.habitId);
    return !!h && !h.archived;
  };
  for (let i = 0; i < nextYoung.length; i += 1) {
    const y = nextYoung[i]!;
    if (!isActive(y)) continue;
    if (valid(y.spot) && !taken.has(y.spot)) taken.add(y.spot);
    else if (y.spot !== -1) {
      nextYoung[i] = { ...y, spot: -1 };
      changed = true;
    }
  }

  // 3) waiting plants take the lowest free spot (a resting plant's old spot last)
  const soft = new Set<number>();
  for (const y of nextYoung) if (!isActive(y) && valid(y.spot) && !taken.has(y.spot)) soft.add(y.spot);
  const nextFree = (): number => {
    let fallback = -1;
    for (let s = 0; s < spots; s += 1) {
      if (taken.has(s)) continue;
      if (!soft.has(s)) return s;
      if (fallback < 0) fallback = s;
    }
    return fallback;
  };
  for (let i = 0; i < nextRooted.length; i += 1) {
    if (nextRooted[i]!.spot !== -1) continue;
    const s = nextFree();
    if (s < 0) break;
    taken.add(s);
    nextRooted[i] = { ...nextRooted[i]!, spot: s };
    changed = true;
  }
  for (let i = 0; i < nextYoung.length; i += 1) {
    const y = nextYoung[i]!;
    if (!isActive(y) || y.spot !== -1) continue;
    const s = nextFree();
    if (s < 0) break;
    taken.add(s);
    nextYoung[i] = { ...y, spot: s };
    changed = true;
  }

  // 4) a resting plant whose old spot went to someone else no longer claims it
  for (let i = 0; i < nextYoung.length; i += 1) {
    const y = nextYoung[i]!;
    if (isActive(y) || y.spot === -1 || (valid(y.spot) && !taken.has(y.spot))) continue;
    nextYoung[i] = { ...y, spot: -1 };
    changed = true;
  }

  return changed ? { rooted: nextRooted, young: nextYoung } : { rooted, young };
}

/** Where a plant is: on the island, waiting for a spot, or resting (its habit archived or deleted). */
export type PlantPlace = 'island' | 'waiting' | 'resting';

/** A row of the journal's Plants page (and the habit page's plant header). */
export interface PlantRow {
  habitId: string;
  name: string;
  species: PlantSpecies;
  /** The stage in words (by the days it shows). */
  stage: PlantStage;
  /** Days done, stated literally (a rooted plant never below its milestone). */
  days: number;
  place: PlantPlace;
  spot: number;
  /** Rooted (its card shown); false for a young plant. */
  rooted: boolean;
  /** The habit is archived or deleted (a rooted plant stays on the island all the same). */
  habitGone: 'archived' | 'deleted' | null;
}

/**
 * Every plant, for the journal: on the island (rooted ones in the order they took root, then young ones in planting
 * order), then the ones waiting for a spot, then the resting ones. Only what's there: never days missed.
 */
export function plantRows(
  habits: readonly PlantHabit[],
  completions: Readonly<Record<string, DoneRecord>>,
  rooted: readonly RootedPlant[],
  young: readonly YoungPlant[],
): PlantRow[] {
  const liveDays = daysDoneByHabit(completions);
  const byId = new Map(habits.map((h) => [h.id, h]));
  const gone = (id: string): PlantRow['habitGone'] => (byId.get(id) ? (byId.get(id)!.archived ? 'archived' : null) : 'deleted');
  const island: PlantRow[] = [];
  const waiting: PlantRow[] = [];
  const resting: PlantRow[] = [];
  for (const p of rooted) {
    const days = shownDays(liveDays.get(p.habitId) ?? 0, p);
    const row: PlantRow = { habitId: p.habitId, name: plantName(p, habits), species: p.species, stage: p.bloomedOn ? 'bloom' : 'rooted', days, place: p.spot >= 0 ? 'island' : 'waiting', spot: p.spot, rooted: true, habitGone: gone(p.habitId) };
    (row.place === 'island' ? island : waiting).push(row);
  }
  const rootedIds = new Set(rooted.map((p) => p.habitId));
  for (const y of young) {
    if (rootedIds.has(y.habitId)) continue;
    const h = byId.get(y.habitId);
    const days = liveDays.get(y.habitId) ?? 0;
    const habitGone = gone(y.habitId);
    const place: PlantPlace = habitGone ? 'resting' : y.spot >= 0 ? 'island' : 'waiting';
    const row: PlantRow = { habitId: y.habitId, name: plantName(y, habits), species: h ? plantSpecies(h) : y.species, stage: plantStage(days), days, place, spot: place === 'island' ? y.spot : -1, rooted: false, habitGone };
    (place === 'island' ? island : place === 'waiting' ? waiting : resting).push(row);
  }
  return [...island, ...waiting, ...resting];
}

/** “young birch · leafy” */
export function plantLabel(species: PlantSpecies, stage: PlantStage): string {
  return `${PLANT_SPECIES[species].name} · ${STAGE_LABEL[stage]}`;
}

/** A plant for screen readers and alt text: “young birch, leafy”. */
export function plantSpoken(species: PlantSpecies, stage: PlantStage): string {
  return `${PLANT_SPECIES[species].name}, ${STAGE_LABEL[stage]}`;
}

/** “9 days done” / “1 day done”; null before the first (the page says when it was planted instead). */
export function daysDoneText(days: number): string | null {
  if (days <= 0) return null;
  return `${days} day${days === 1 ? '' : 's'} done`;
}
