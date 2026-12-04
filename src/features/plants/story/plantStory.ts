/**
 * A plant's story (b8 stories), worked out from its rules alone (pure: no stores, no React, no three.js), so the sheet
 * only lays it out and tests can pin every word. ADHD and autistic people first: the same sections in the same order
 * every time, literal words, progress you can count, never a gap, a missed day or time pressure.
 *
 * The sections, always in this order (features/plants/story/PlantStorySheet.tsx draws them):
 * a) the header: its sticker, its name, "young birch · leafy" and "9 days done" (or "Planted Dec 2");
 * b) Mallow's line about it (features/home/lines/plantStory.ts);
 * c) today and next: "Today it grew a new leaf." when its latest done day is today, and "Next time you do it: a new
 *    leaf." (fully grown: it says so, and that every day still counts in its story);
 * d) the stage ladder, seedling → leafy (7) → in bud (14) → rooted (21) → in bloom (66), and the next stage in words
 *    ("Rooted at 21 days: 4 more.");
 * e) what it has now: one to three counts, exactly as the island draws them (rules/growth.ts `plantHas` at
 *    `islandDays`);
 * f) its story: a dated list, oldest first — planted, the first day done, the day each stage came, the last few days'
 *    growth and the person's notes on their days (only days that happened: nothing in between is mentioned);
 * g) a note for this plant (the sheet's composer);
 * h) what to do next: "Show me on the island", "Open its habit", or one plain line about where the plant is.
 *
 * Days: the days stated to the person are `shownDays` (a rooted plant never shows fewer than its milestone); what it
 * has follows the island (`islandDays`: held on a stage's last day until its card); what grew on a day follows the
 * done days themselves (`growthOn`).
 */
import {
  GROWTH_DONE,
  GROWTH_WORDS,
  growthOn,
  hasText,
  islandDays,
  nextGrowth,
  nextStage,
  plantHas,
  stageDays,
  type GrowthPiece,
  type PlantHas,
} from '@/game/rules/growth';
import {
  BLOOM_DAYS,
  BUD_DAYS,
  daysDoneText,
  LEAFY_DAYS,
  PLANT_SPECIES,
  PLANT_STAGES,
  plantLabel,
  ROOT_DAYS,
  SEEDLING_LEAVES,
  stageRank,
  type PlantPlace,
  type PlantRow,
  type PlantSpecies,
  type PlantStage,
  type RootedPlant,
} from '@/game/rules/rooted';
import type { PlantNote } from '@/stores/plantNotesStore';
import type { DateKey } from '@/utils/time';

/** How many of its latest done days the story lists with what each grew (milestones are always there). */
export const RECENT_DAYS = 3;
/** Most counts "What it has now" shows. */
export const MAX_HAS = 3;

/** A stage's name on its own (the ladder, the story's milestones). */
export const STAGE_NAME: Readonly<Record<PlantStage, string>> = {
  seedling: 'Seedling',
  leafy: 'Leafy',
  bud: 'In bud',
  rooted: 'Rooted',
  bloom: 'In bloom',
};

/** The done days each stage comes on (a seedling from the day it is planted). */
export const STAGE_AT: Readonly<Record<PlantStage, number>> = { seedling: 0, leafy: LEAFY_DAYS, bud: BUD_DAYS, rooted: ROOT_DAYS, bloom: BLOOM_DAYS };

export interface LadderStep {
  stage: PlantStage;
  /** "Leafy" */
  name: string;
  /** Done days it comes at (0 for the seedling). */
  at: number;
  /** It has been reached (the current one included). */
  reached: boolean;
  current: boolean;
}

/** One dated line of its story (`day` orders it, `date` is how it is written: "Dec 2"). */
export type StoryEvent =
  | { kind: 'planted'; day: DateKey; date: string; title: string; text: string }
  | {
      kind: 'done';
      day: DateKey;
      date: string;
      /** Its n-th done day. */
      n: number;
      /** "First day done", a stage ("Leafy"), or "Day 12". */
      title: string;
      /** What the day grew ("It grew a new leaf."). */
      text: string;
      /** The stage this day brought, if any. */
      stage: PlantStage | null;
    }
  | { kind: 'note'; day: DateKey; date: string; note: PlantNote };

export interface PlantStory {
  habitId: string;
  name: string;
  species: PlantSpecies;
  /** The stage in words (rules `shownStage`). */
  stage: PlantStage;
  /** "young birch · leafy" */
  label: string;
  /** Days done, stated literally (a rooted plant never below its milestone). */
  days: number;
  /** "9 days done", or "Planted Dec 2" before the first. */
  daysText: string;
  place: PlantPlace;
  rooted: boolean;
  habitGone: 'archived' | 'deleted' | null;
  /** Its habit still exists (archived or not): its page can open. */
  habitExists: boolean;
  /** One plain line about where the plant is, when it isn't simply on the island with its habit; else null. */
  where: string | null;
  /** Its latest done day is today. */
  doneToday: boolean;
  /** What its done day today grew, or null (not done today, or done after it was fully grown). */
  grewToday: GrowthPiece | null;
  /** "Today it grew a new leaf." when its latest done day is today; else null. */
  today: string | null;
  /** "Next time you do it: a new leaf." — or, fully grown, that it is and that every day still counts. */
  next: string;
  ladder: LadderStep[];
  /** "Rooted at 21 days: 4 more." — or, in bloom, since when. */
  nextStage: string;
  /** What it has, as the island draws it (most telling first). */
  has: PlantHas[];
  /** One to three counts in words ("11 leaves"). */
  hasLines: string[];
  /** Its story, oldest first. */
  events: StoryEvent[];
}

export interface StoryInput {
  /** The plant as the journal lists it (rules `plantRows`): name, kind, shown stage and days, place, its habit. */
  row: PlantRow;
  /** Its rooted record, if it has taken root (the island holds its look until the cards). */
  rooted: Pick<RootedPlant, 'rootedOn' | 'bloomedOn'> | null;
  /** Its done days, sorted, one per day (rules `doneDaysByHabit`). */
  doneDays: readonly DateKey[];
  /** This plant's notes. */
  notes: readonly PlantNote[];
  /** The app's logical day now. */
  today: DateKey;
  /** The logical day it was planted (its habit's `createdAt`), or null when unknown (its habit was deleted). */
  plantedDay: DateKey | null;
  /** "Dec 2": how the rest of the app writes the day it was planted (features/plants/usePlant.ts `plantedOn`). */
  plantedText: string | null;
  /** How a day is written in the list ("Dec 2"). */
  dateText: (day: DateKey) => string;
}

/** "Today it grew a new leaf." from "It grew a new leaf." */
const todaySentence = (piece: GrowthPiece) => `Today ${GROWTH_DONE[piece].charAt(0).toLowerCase()}${GROWTH_DONE[piece].slice(1)}`;

/** One plain line about where it is (null: on the island, with its habit). */
export function whereLine(row: Pick<PlantRow, 'place' | 'rooted' | 'habitGone'>): string | null {
  const { place, habitGone } = row;
  if (place === 'island') {
    if (habitGone === 'archived') return 'Its habit is archived. The plant stays on the island.';
    if (habitGone === 'deleted') return 'Its habit was deleted. The plant stays on the island, with its story.';
    return null;
  }
  if (place === 'waiting') {
    const spot = 'Every spot on the island is taken. It goes there when one is free.';
    return habitGone === 'deleted' ? `Its habit was deleted. ${spot}` : habitGone === 'archived' ? `Its habit is archived. ${spot}` : spot;
  }
  if (habitGone === 'deleted') return 'Its habit was deleted. The plant rests off the island, with its story.';
  return 'It rests off the island while its habit is archived. Restoring the habit plants it again.';
}

/** Its next stage in words: "Rooted at 21 days: 4 more." In bloom: "In bloom since Mar 3." (or "Fully grown."). */
export function nextStageLine(days: number, bloomDay: string | null): string {
  const n = nextStage(days);
  if (!n) return bloomDay ? `In bloom since ${bloomDay}.` : 'Fully grown.';
  return `${STAGE_NAME[n.stage]} at ${n.at} days: ${n.left} more.`;
}

/** The ladder, youngest first: each stage, the days it comes at, reached, and which is current. */
export function stageLadder(stage: PlantStage): LadderStep[] {
  const r = stageRank(stage);
  return PLANT_STAGES.map((s) => ({ stage: s, name: STAGE_NAME[s], at: STAGE_AT[s], reached: stageRank(s) <= r, current: s === stage }));
}

/** What a done day is called in the list: its first, a stage it brought, or its number. */
function doneTitle(n: number): { title: string; stage: PlantStage | null } {
  if (n === 1) return { title: 'First day done', stage: null };
  for (const s of PLANT_STAGES) if (s !== 'seedling' && STAGE_AT[s] === n) return { title: STAGE_NAME[s], stage: s };
  return { title: `Day ${n}`, stage: null };
}

export function plantStory(input: StoryInput): PlantStory {
  const { row, rooted, doneDays, notes, today, plantedDay, plantedText, dateText } = input;
  const { species } = row;
  const live = doneDays.length;
  const shown = row.days;
  const stage = row.stage;

  // c) today and next
  const latest = doneDays[live - 1] ?? null;
  const doneToday = latest === today;
  // (a rooted plant whose days were undone below its milestone says nothing about today: its look didn't change)
  const grewToday = doneToday && !(row.rooted && live < ROOT_DAYS) ? growthOn(species, live) : null;
  const todayLine = grewToday ? todaySentence(grewToday) : doneToday && live > BLOOM_DAYS ? 'Today is in its story.' : null;
  const coming = nextGrowth(species, shown);
  const next =
    row.habitGone === 'deleted'
      ? 'Its habit was deleted, so it keeps the look it has now.'
      : coming
        ? `Next time you do it: ${GROWTH_WORDS[coming]}.`
        : 'It is fully grown. Every day you do it still counts in its story.';

  // f) its story: planted, its first day, each stage's day, the last few days, the notes
  const events: StoryEvent[] = [];
  if (plantedDay) events.push({ kind: 'planted', day: plantedDay, date: plantedText ?? dateText(plantedDay), title: 'Planted', text: `A seedling with ${SEEDLING_LEAVES} leaves.` });
  const ns = new Set<number>();
  if (live >= 1) ns.add(1);
  for (const s of stageDays(doneDays)) ns.add(STAGE_AT[s.stage]);
  for (let n = Math.max(1, live - RECENT_DAYS + 1); n <= live; n += 1) ns.add(n);
  for (const n of [...ns].sort((a, b) => a - b)) {
    const day = doneDays[n - 1]!;
    const piece = growthOn(species, n);
    const { title, stage: brought } = doneTitle(n);
    const text = piece === 'bloom' ? `${GROWTH_DONE.bloom} ${PLANT_SPECIES[species].bloom}` : piece ? GROWTH_DONE[piece] : 'A day done. It stays in bloom.';
    events.push({ kind: 'done', day, date: dateText(day), n, title, text, stage: brought });
  }
  // (a rooted plant keeps the days its cards celebrated, even if a later Undo took a done day back)
  if (rooted?.rootedOn && live < ROOT_DAYS) events.push({ kind: 'done', day: rooted.rootedOn, date: dateText(rooted.rootedOn), n: ROOT_DAYS, title: STAGE_NAME.rooted, text: GROWTH_DONE.rooted, stage: 'rooted' });
  if (rooted?.bloomedOn && live < BLOOM_DAYS) events.push({ kind: 'done', day: rooted.bloomedOn, date: dateText(rooted.bloomedOn), n: BLOOM_DAYS, title: STAGE_NAME.bloom, text: `${GROWTH_DONE.bloom} ${PLANT_SPECIES[species].bloom}`, stage: 'bloom' });
  for (const note of notes) events.push({ kind: 'note', day: note.day, date: dateText(note.day), note });
  const order = { planted: 0, done: 1, note: 2 } as const;
  events.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : order[a.kind] - order[b.kind] || (a.kind === 'done' && b.kind === 'done' ? a.n - b.n : 0)));

  // e) what it has, as the island draws it
  const has = plantHas(species, islandDays(live, rooted)).filter((h) => h.n > 0);
  const hasLines = has.slice(0, MAX_HAS).map(hasText);
  if (!hasLines.length) hasLines.push('Roots');

  const bloomDay = rooted?.bloomedOn ?? doneDays[BLOOM_DAYS - 1] ?? null;
  return {
    habitId: row.habitId,
    name: row.name,
    species,
    stage,
    label: plantLabel(species, stage),
    days: shown,
    daysText: daysDoneText(shown) ?? (plantedText ? `Planted ${plantedText}` : 'Planted'),
    place: row.place,
    rooted: row.rooted,
    habitGone: row.habitGone,
    habitExists: row.habitGone !== 'deleted',
    where: whereLine(row),
    doneToday,
    grewToday,
    today: todayLine,
    next,
    ladder: stageLadder(stage),
    nextStage: nextStageLine(shown, bloomDay ? dateText(bloomDay) : null),
    has,
    hasLines,
    events,
  };
}
