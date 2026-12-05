/**
 * Every pool of Mallow's lines, for the voice lint (tests/unit/voice-lint.test.ts) and the chip/bubble fit check
 * (tests/e2e/voice-lines.spec.ts). Templates are filled long ({n} = 365, the longest set label…), so the caps are
 * checked on what is actually said.
 *
 * Only pure modules are imported here (no stores, no DOM), so Playwright can load this file too.
 *
 * Adding a pool: one `pool(...)` entry, and its file in `FILES` (the lint fails for a `lines/*.ts` module that isn't
 * listed). Other scopes' pools go in `otherScopePools()`; the flavor-pass lead switches them on after merging.
 */
import {
  AFTER_STEP,
  AFTER_STEP_BY_CATEGORY,
  ALL_DONE,
  BY_FORM,
  BY_PART,
  BY_WORLD,
  CARE_FALLBACK,
  CARE_LINES,
  IDLE,
  MEMORY,
  MEMORY_MILESTONES,
  TODAY_MANY,
  TODAY_ONE,
} from '@/features/home/petLines';
import { FAVORITE_AGAIN_LINES, FAVORITE_FOUND_LINE, SNACK_LINES } from '@/features/home/lines/care';
import { FOCUS_LINES } from '@/features/home/lines/focus';
// b7 together: what Mallow says while it does a small version of your task beside you
import { MIMIC_LINES, TOGETHER_LINES } from '@/features/home/lines/together';
// b9 routine: "One at a time", the line as a routine's run starts and the one on its end card
import { ROUTINE_LINES } from '@/features/home/lines/routine';
// b10 house: Mallow's answers to a knock on its cottage, and a visit's quiet lines (going in when it rains, coming out)
import { HOUSE_LINES } from '@/features/home/lines/house';
import { ANNIVERSARY_COPY, collectionLine, MORNING_LINES, TOMORROW_LINE, VISITOR_AGAIN, VISITOR_FIRST } from '@/features/home/lines/moments';
import { ARRIVALS, FULL_MOON_LINE, SEASON_AMBIENT, seedMoment, SOLSTICE_LINE } from '@/features/home/lines/seasons';
import { QUEST_LINES } from '@/features/home/lines/tasks';
import { TOUCH_LINES } from '@/features/home/lines/touch';
import { RETURN_LINES } from '@/features/home/lines/returns';
import { WEEK_LINES } from '@/features/home/lines/week';
import { BOND_MILESTONES, FAVORITE_LINES, HAPPY_MEMORY_LINE, TRICKS } from '@/game/rules/bond';
import { POSTCARD_SETS } from '@/game/rules/postcards';
import { REMINDER_BODY, REMINDER_LINES } from '@/features/settings/reminderIcs';
import { COACH_INTRO, NO_NEW_HABIT_REPLY, respondDeterministic, type CoachContext } from '@/game/services/coachService';
// flavor pass, other scopes (lead, at merge): explore's trip and finds lines
import { TRIP_COPY } from '@/features/home/lines/trips';
import { FIND_COPY, FINDS, SEED_GROWN } from '@/game/rules/finds';
import { STORY_TEXT } from '@/game/rules/expeditionStoryText';
// …and plants' island lines
import { bloomLine, grewLine, ISLET_LINES, ISLETS_LINE, ROOTED_MANY_LINE, rootedLine, stageUpLine, tendLine } from '@/features/home/lines/islands';
import { PLANT_SPECIES, PLANT_STAGES, type PlantSpecies } from '@/game/rules/rooted';
// …and Watch mode's ambient lines
import { WATCH_LINES } from '@/features/home/lines/watch';
// arc batch: the monthly recap card's line
import { RECAP_LINES } from '@/features/home/lines/recap';
// native (b4): the phone app's hellos (notification bodies)
import { HABIT_HELLO_LINES, ISLAND_NOTE_FALLBACK, ISLAND_NOTE_LINES, MAILBOX_LINES, TEST_HELLO_LINE } from '@/features/home/lines/notifications';
// b7 energy: the day's energy (the answer's line, and a low day's idle thoughts)
import { ENERGY_LINES, LOW_DAY_LINES } from '@/features/home/lines/energy';
// b7 morning: the morning reveal's lines
import { findLine, MORNING_MAILBOX, MORNING_SMALL, MORNING_WEATHER, plantGrewLine } from '@/features/home/lines/morning';
import { FIND_AREAS } from '@/game/rules/finds';
// b8 stories: Mallow's line at the top of a plant's story
import { storyLine } from '@/features/home/lines/plantStory';
import { GROWN_DAYS, growthOn, plantHas } from '@/game/rules/growth';
import { plantStage } from '@/game/rules/rooted';
import { CAPS, COACH_INTRO_CAP, type VoiceKind } from './rules';

export interface VoicePool {
  /** "petLines.BY_PART.dawn" */
  id: string;
  /** The module it lives in, from src/. */
  file: string;
  kind: VoiceKind;
  lines: readonly string[];
  /** A cap other than the kind's own. */
  cap?: number;
}

const pool = (id: string, file: string, kind: VoiceKind, lines: readonly string[], cap?: number): VoicePool => ({
  id,
  file,
  kind,
  lines,
  ...(cap ? { cap } : {}),
});
const fillN = (t: string) => t.replaceAll('{n}', '365');
const entries = <T,>(o: Readonly<Record<string, T>> | Partial<Record<string, T>>) => Object.entries(o) as [string, T][];

const PET = 'features/home/petLines.ts';
const LINES = 'features/home/lines/';
/** The longest theme label (the unit lint also fills in every real one from WEEK_THEMES). */
export const LONG_THEME_LABEL = 'Slow & steady';

/** The coach's replies to a spread of messages (every intent but the crisis, which is `CRISIS_TEXT`, never linted). */
export function coachReplies(): string[] {
  const ctx = (completedToday: number, habitsToday: number, hour: number): CoachContext => ({ habitsToday, completedToday, stageName: 'Sprout', petName: 'Mallow', hour });
  const messages = [
    'help me clean my room',
    'break down my essay',
    'laundry',
    'I keep putting off my taxes',
    'help me with the dishes',
    'my presentation',
    'suggest a habit for sleep',
    'I’m tired and need a break',
    'I am so tired',
    'thanks',
    'thank you so much',
    'ty',
    'hello',
    'what is this',
    'blue',
    'hmm ok',
    'tell me something',
  ];
  const out = new Set<string>();
  for (const m of messages) for (const c of [ctx(0, 3, 8), ctx(1, 3, 14), ctx(3, 3, 20)]) out.add(respondDeterministic(m, c).text);
  for (const c of [ctx(0, 3, 8), ctx(1, 3, 14), ctx(2, 4, 10), ctx(3, 3, 20)]) out.add(respondDeterministic('how am I doing?', c).text);
  return [...out];
}

/** Every pool the voice track owns. */
export function voicePools(): VoicePool[] {
  return [
    pool('petLines.IDLE', PET, 'spoken', IDLE),
    ...entries(BY_PART).map(([k, v]) => pool(`petLines.BY_PART.${k}`, PET, 'spoken', v)),
    ...entries(BY_FORM).map(([k, v]) => pool(`petLines.BY_FORM.${k}`, PET, 'spoken', v ?? [])),
    ...entries(BY_WORLD).map(([k, v]) => pool(`petLines.BY_WORLD.${k}`, PET, 'spoken', v)),
    pool('petLines.MEMORY_MILESTONES', PET, 'spoken', Object.values(MEMORY_MILESTONES)),
    pool('petLines.MEMORY', PET, 'spoken', MEMORY.map(fillN)),
    pool('petLines.TODAY_ONE', PET, 'spoken', TODAY_ONE),
    pool('petLines.TODAY_MANY', PET, 'spoken', TODAY_MANY.map(fillN)),
    pool('petLines.AFTER_STEP', PET, 'spoken', AFTER_STEP),
    ...entries(AFTER_STEP_BY_CATEGORY).map(([k, v]) => pool(`petLines.AFTER_STEP_BY_CATEGORY.${k}`, PET, 'spoken', v)),
    pool('petLines.ALL_DONE', PET, 'spoken', ALL_DONE),
    ...entries(CARE_LINES).map(([k, v]) => pool(`petLines.CARE_LINES.${k}`, PET, 'spoken', v)),
    pool('petLines.CARE_FALLBACK', PET, 'spoken', [CARE_FALLBACK]),
    pool('care.SNACK_LINES', `${LINES}care.ts`, 'spoken', Object.values(SNACK_LINES)),
    pool('care.FAVORITE', `${LINES}care.ts`, 'spoken', [FAVORITE_FOUND_LINE, ...FAVORITE_AGAIN_LINES]),
    ...entries(FOCUS_LINES).map(([k, v]) => pool(`focus.${k}`, `${LINES}focus.ts`, 'spoken', v)),
    // b7 together
    ...entries(TOGETHER_LINES).map(([k, v]) => pool(`together.${k}`, `${LINES}together.ts`, 'spoken', v)),
    ...entries(MIMIC_LINES).map(([k, v]) => pool(`together.MIMIC_LINES.${k}`, `${LINES}together.ts`, 'spoken', v)),
    // b9 routine
    ...entries(ROUTINE_LINES).map(([k, v]) => pool(`routine.${k}`, `${LINES}routine.ts`, 'spoken', v)),
    // b10 house
    ...entries(HOUSE_LINES).map(([k, v]) => pool(`house.${k}`, `${LINES}house.ts`, 'spoken', v)),
    pool('moments.MORNING_LINES', `${LINES}moments.ts`, 'spoken', MORNING_LINES),
    pool('moments.TOMORROW_LINE', `${LINES}moments.ts`, 'spoken', [TOMORROW_LINE]),
    pool('moments.VISITOR_FIRST', `${LINES}moments.ts`, 'spoken', Object.values(VISITOR_FIRST).map((v) => v.line)),
    ...entries(VISITOR_AGAIN).map(([k, v]) => pool(`moments.VISITOR_AGAIN.${k}`, `${LINES}moments.ts`, 'spoken', v)),
    pool('moments.collectionLine', `${LINES}moments.ts`, 'spoken', [
      ...POSTCARD_SETS.map((s) => collectionLine(s.id, s.label)),
      collectionLine('album', ''),
      collectionLine('shelf', ''),
    ]),
    pool('moments.ANNIVERSARY_COPY.line', `${LINES}moments.ts`, 'spoken', Object.values(ANNIVERSARY_COPY).map((a) => a.line)),
    pool('seasons.ARRIVALS.line', `${LINES}seasons.ts`, 'spoken', Object.values(ARRIVALS).map((a) => a.line)),
    ...entries(SEASON_AMBIENT).map(([k, v]) => pool(`seasons.SEASON_AMBIENT.${k}`, `${LINES}seasons.ts`, 'spoken', v)),
    pool('seasons.dated', `${LINES}seasons.ts`, 'spoken', [
      SOLSTICE_LINE,
      FULL_MOON_LINE,
      ...new Set([true, false].flatMap((ribbon) => [true, false].map((newYear) => seedMoment({ newYear, ribbon }).line))),
    ]),
    pool('tasks.QUEST_LINES', `${LINES}tasks.ts`, 'spoken', QUEST_LINES),
    ...entries(TOUCH_LINES).map(([k, v]) => pool(`touch.${k}`, `${LINES}touch.ts`, 'spoken', v)),
    pool('returns.RETURN_LINES', `${LINES}returns.ts`, 'spoken', RETURN_LINES),
    pool('week.WEEK_LINES', `${LINES}week.ts`, 'spoken', [
      WEEK_LINES.keep,
      WEEK_LINES.gentle,
      WEEK_LINES.theme(LONG_THEME_LABEL),
      WEEK_LINES.themeAgain(LONG_THEME_LABEL),
    ]),
    ...entries(TRICKS).map(([k, v]) => pool(`bond.TRICKS.${k}`, 'game/rules/bond.ts', 'spoken', v.lines)),
    pool('bond.BOND_MILESTONES.line', 'game/rules/bond.ts', 'spoken', BOND_MILESTONES.map((m) => m.line)),
    pool('bond.BOND_MILESTONES.lines', 'game/rules/bond.ts', 'spoken', BOND_MILESTONES.flatMap((m) => m.lines)),
    ...entries(FAVORITE_LINES).map(([k, v]) => pool(`bond.FAVORITE_LINES.${k}`, 'game/rules/bond.ts', 'spoken', v)),
    pool('bond.HAPPY_MEMORY_LINE', 'game/rules/bond.ts', 'spoken', [HAPPY_MEMORY_LINE]),
    pool('reminderIcs.REMINDER_LINES', 'features/settings/reminderIcs.ts', 'calendar', REMINDER_LINES),
    pool('reminderIcs.REMINDER_BODY', 'features/settings/reminderIcs.ts', 'calendar', [REMINDER_BODY]),
    pool('coach.COACH_INTRO', 'game/services/coachService.ts', 'coach', [COACH_INTRO], COACH_INTRO_CAP),
    pool('coach.replies', 'game/services/coachService.ts', 'coach', [...coachReplies(), NO_NEW_HABIT_REPLY]),
    // arc batch: the monthly recap card's line ({month} filled with the longest month name)
    pool('recap.RECAP_LINES', `${LINES}recap.ts`, 'spoken', RECAP_LINES.map((l) => l.replace('{month}', 'September'))),
    // b7 energy: Mallow's line for each answer, and its slow-day thoughts
    ...entries(ENERGY_LINES).map(([k, v]) => pool(`energy.ENERGY_LINES.${k}`, `${LINES}energy.ts`, 'spoken', v)),
    pool('energy.LOW_DAY_LINES', `${LINES}energy.ts`, 'spoken', LOW_DAY_LINES),
  ];
}

/**
 * Other scopes' pools (flavor pass): plants' `lines/islands.ts`, explore's `lines/trips.ts`, watch's `lines/watch.ts`.
 * Their rewrites land at merge, so fp/voice doesn't check them (`CHECK_OTHER_SCOPES` in the lint). After merging,
 * the lead adds their samples here, e.g.
 *   pool('islands.ISLET_LINES', `${LINES}islands.ts`, 'spoken', Object.values(ISLET_LINES)),
 *   pool('islands.rooted', `${LINES}islands.ts`, 'spoken', [rootedLine('Drink a glass of water', 'reeds'), bloomLine('Drink a glass of water')]),
 *   pool('trips.TRIP_COPY.nightLine', `${LINES}trips.ts`, 'spoken', [TRIP_COPY.nightLine]),
 *   pool('watch.WATCH_LINES', `${LINES}watch.ts`, 'spoken', WATCH_LINES),
 * (interface copy in those modules, such as button labels, stays out: it isn't Mallow speaking).
 */
export function otherScopePools(): VoicePool[] {
  // the longest companion name onboarding allows (20) and the longest story title, so caps hold for what is shown
  const name = 'Pumpernickel Bramble';
  const title = Object.values(STORY_TEXT).reduce((a, [t]) => (t.length > a.length ? t : a), '');
  return [
    // explore: the two lines Mallow says out loud (the rest of TRIP_COPY / FIND_COPY is interface copy)
    pool('trips.TRIP_COPY.nightLine', `${LINES}trips.ts`, 'spoken', [TRIP_COPY.nightLine]),
    pool('finds.FIND_COPY.islandNote', 'game/rules/finds.ts', 'spoken', [FIND_COPY.islandNote]),
    // explore: card lines in Mallow's words (the repeat page, the find notes, the grown seeds, the story panels)
    pool('trips.TRIP_COPY.repeatLine', `${LINES}trips.ts`, 'card', [TRIP_COPY.repeatLine(title, 'trip'), TRIP_COPY.repeatLine(title, 'dream')]),
    pool('finds.FINDS.note', 'game/rules/finds.ts', 'card', FINDS.map((f) => f.note)),
    pool('finds.SEED_GROWN', 'game/rules/finds.ts', 'card', Object.values(SEED_GROWN).filter((l): l is string => !!l)),
    // plants: islets, rooted and blooming plants, a new stage, a tend — templates filled with a short, a typical and a
    // very long habit name (a long one switches to the plant's kind), across every species and stage
    pool('islands.ISLET_LINES', `${LINES}islands.ts`, 'spoken', Object.values(ISLET_LINES)),
    pool('islands.static', `${LINES}islands.ts`, 'spoken', [ISLETS_LINE, ROOTED_MANY_LINE]),
    pool(
      'islands.templates',
      `${LINES}islands.ts`,
      'spoken',
      ['Read', 'Drink a glass of water', 'Take my vitamins with breakfast before the school run'].flatMap((habit) =>
        (Object.keys(PLANT_SPECIES) as PlantSpecies[]).flatMap((species) => [
          rootedLine(habit, species),
          bloomLine(habit, species),
          ...PLANT_STAGES.flatMap((stage) => [stageUpLine(habit, species, stage), ...[0, 1, 2, 3].map((pick) => tendLine(habit, species, stage, pick))]),
          // b8: what each done day grew, every kind, every day to the bloom
          ...Array.from({ length: 67 }, (_, d) => grewLine(habit, species, d)),
        ]).filter((l): l is string => !!l),
      ),
    ),
    // watch: Mallow's rare ambient lines in Watch mode (no "you", no questions)
    ...entries(WATCH_LINES).map(([k, lines]) => pool(`watch.WATCH_LINES.${k}`, `${LINES}watch.ts`, 'spoken', lines)),
    // native (b4): the phone app's hellos, notification bodies in the calendar notes' register (64 characters); the
    // daily hello reuses reminderIcs.REMINDER_LINES, already checked above
    pool('notifications.HABIT_HELLO_LINES', `${LINES}notifications.ts`, 'calendar', HABIT_HELLO_LINES),
    ...entries(MAILBOX_LINES).map(([k, v]) => pool(`notifications.MAILBOX_LINES.${k}`, `${LINES}notifications.ts`, 'calendar', v)),
    pool('notifications.TEST_HELLO_LINE', `${LINES}notifications.ts`, 'calendar', [TEST_HELLO_LINE]),
    // native (b7): the island note, a morning hello when the island's weather is special
    ...entries(ISLAND_NOTE_LINES).map(([k, v]) => pool(`notifications.ISLAND_NOTE_LINES.${k}`, `${LINES}notifications.ts`, 'calendar', v)),
    ...entries(ISLAND_NOTE_FALLBACK).map(([k, v]) => pool(`notifications.ISLAND_NOTE_FALLBACK.${k}`, `${LINES}notifications.ts`, 'calendar', v)),
    // b7 morning: the morning reveal — the weather, the small changes, the mailbox; a plant that grew and a find that
    // came home, filled with a short, a typical and a very long habit name and every find in its farthest spot
    ...entries(MORNING_WEATHER).map(([k, v]) => pool(`morning.MORNING_WEATHER.${k}`, `${LINES}morning.ts`, 'spoken', v)),
    ...entries(MORNING_SMALL).map(([k, v]) => pool(`morning.MORNING_SMALL.${k}`, `${LINES}morning.ts`, 'spoken', v)),
    pool('morning.MORNING_MAILBOX', `${LINES}morning.ts`, 'spoken', MORNING_MAILBOX),
    pool(
      'morning.templates',
      `${LINES}morning.ts`,
      'spoken',
      [
        ...['Read', 'Drink a glass of water', 'Take my vitamins with breakfast before the school run'].flatMap((habit) =>
          (Object.keys(PLANT_SPECIES) as PlantSpecies[]).flatMap((species) => [plantGrewLine(habit, species, 'leafy'), plantGrewLine(habit, species, 'bud')]),
        ),
        ...FINDS.flatMap((f) => Object.values(FIND_AREAS).flatMap((a) => [findLine(f.name, a.where), ...(a.elsewhere ? [findLine(f.name, a.elsewhere.where)] : [])])),
      ],
    ),
    // b8 stories: the line at the top of a plant's story — what grew today (every kind, every day up to the bloom), where
    // it is (waiting, resting) and each stage's lines, with the counts the island draws, filled with a short, a typical
    // and a very long habit name (a long one switches to the plant's kind)
    pool(
      'plantStory.storyLine',
      `${LINES}plantStory.ts`,
      'spoken',
      [
        ...new Set(
          ['Read', 'Drink a glass of water', 'Take my vitamins with breakfast before the school run'].flatMap((name) =>
            (Object.keys(PLANT_SPECIES) as PlantSpecies[]).flatMap((species) => [
              ...Array.from({ length: GROWN_DAYS }, (_, i) => storyLine({ name, species, stage: plantStage(i + 1), place: 'island', grewToday: growthOn(species, i + 1), has: plantHas(species, i + 1), pick: 0 })),
              ...(['island', 'waiting', 'resting'] as const).flatMap((place) =>
                [0, 2, 6, 7, 13, 14, 20, 21, 25, 65, 66, 90].flatMap((d) => [0, 1].map((pick) => storyLine({ name, species, stage: plantStage(d), place, grewToday: null, has: plantHas(species, d), pick }))),
              ),
            ]),
          ),
        ),
      ],
    ),
    pool(
      'stories.STORY_TEXT.panels',
      'game/rules/expeditionStoryText.ts',
      'card',
      Object.values(STORY_TEXT).flatMap(([, panels]) => panels.map(([, , text]) => text.replaceAll('{name}', name))),
    ),
  ];
}

/** The `lines/*.ts` modules and what they hold; the lint fails for one that isn't here. */
export const FILES: Readonly<Record<string, 'voice' | 'plants' | 'explore' | 'watch' | 'arc' | 'native' | 'energy' | 'morning' | 'stories' | 'no lines'>> = {
  'care.ts': 'voice',
  'focus.ts': 'voice',
  // b7 together (registered in voicePools above)
  'together.ts': 'voice',
  // b9 routine (registered in voicePools above)
  'routine.ts': 'voice',
  // b10 house (registered in voicePools above)
  'house.ts': 'voice',
  'moments.ts': 'voice',
  'returns.ts': 'voice',
  'seasonHook.ts': 'no lines',
  'seasons.ts': 'voice',
  'tasks.ts': 'voice',
  'touch.ts': 'voice',
  'week.ts': 'voice',
  'islands.ts': 'plants',
  'trips.ts': 'explore',
  'watch.ts': 'watch',
  'recap.ts': 'arc',
  // native (b4)
  'notifications.ts': 'native',
  // b7 energy
  'energy.ts': 'energy',
  // b7 morning: the morning reveal
  'morning.ts': 'morning',
  // b8 stories: a plant's story (registered in otherScopePools above)
  'plantStory.ts': 'stories',
};

export { CAPS };
