/**
 * The morning reveal's lines (b7 morning; features/home/moments/MorningReveal.tsx): one line from Mallow about what
 * changed on the island overnight, in its voice (docs/design/VOICE.md): literal, one thing, often a number, glad and
 * never needy. It never says how long you were away, never "missed", never asks for anything. Loaded with Home's
 * moments chunk, never in the first load. Registered in the voice lint (tests/unit/voice/pools.ts).
 */
import type { WeatherKind } from '@/game/rules/weather';
import { PLANT_SPECIES, LEAFY_LEAVES, type PlantSpecies, type PlantStage } from '@/game/rules/rooted';

/** The day's weather or sky event (one picked by the day). */
export const MORNING_WEATHER: Readonly<Record<Exclude<WeatherKind, 'clear'>, readonly string[]>> = {
  mist: ['Mist this morning. The trees are gray shapes.', 'It is misty. I can see half of the island.', 'Mist. The pond and the sky are the same color.'],
  rain: ['It is raining. Small, soft rain.', 'Rain on my leaves. I counted eleven drops.', 'Soft rain. The pond has rings on it.'],
  rainbow: ['A rainbow. It came after the rain.', 'There is a rainbow. I counted seven colors.', 'The rain stopped. Now there is a rainbow.'],
  snow: ['It snowed in the night. It is still snowing.', 'Snow is falling. One flake landed on my leaf.', 'Snow. The flakes are slow today.'],
  'shooting-stars': ['A shooting star. Then another one.', 'Shooting stars tonight. I saw two so far.', 'Some of the stars are moving tonight.'],
  aurora: ['The sky is green and purple tonight.', 'There are lights in the sky. Green ones.', 'The sky is glowing. It is called an aurora.'],
};

/** A small natural change, when nothing else is new. */
export const MORNING_SMALL: Readonly<Record<'dew' | 'frost' | 'flower' | 'night', readonly string[]>> = {
  dew: ['There is dew on every blade of grass.', 'Dew on the grass. Each blade has one drop.', 'The grass is wet with dew. It sparkles.'],
  frost: ['Frost on the grass. Every blade has a white tip.', 'The grass is frosty. It crunches. I checked.', 'Frost on the lawn. The pond froze at the edges.'],
  flower: ['A new flower opened in the night.', 'One more flower is open. I counted it.', 'There is one new flower on the lawn today.'],
  night: ['The stars are out. I counted the first nine.', 'The pond has the moon in it tonight.', 'The fireflies are out. Seven of them.'],
};

/** A story waiting in the mailbox (the reveal points at it; the story opens on its own turn). */
export const MORNING_MAILBOX: readonly string[] = ['A story came in the night. It is in the mailbox.', 'The mailbox flag is up. There is a story inside.'];

/** The longest a spoken line may be (the speech chip's two lines: VOICE.md). */
const CAP = 56;
/** Small counts in words (VOICE.md). */
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const;

/**
 * A habit's young plant grew with yesterday's step: the leaves (leafy) or the bud, named after the habit in “quotes”
 * (a long name switches to the plant's kind, so the line always fits).
 */
export function plantGrewLine(title: string, species: PlantSpecies, stage: PlantStage): string {
  const what = stage === 'leafy' ? `has ${WORDS[LEAFY_LEAVES] ?? LEAFY_LEAVES} leaves now.` : 'has a bud now.';
  const named = `“${title.trim()}” ${what}`;
  return named.length <= CAP ? named : `The ${PLANT_SPECIES[species].name} ${what}`;
}

/** A find that came home since yesterday, where it sits now (“The blue marble is in the toadstool ring now.”). */
export function findLine(name: string, where: string): string {
  const named = `The ${name.toLowerCase()} is ${where} now.`;
  return named.length <= CAP ? named : `The new find is ${where} now.`;
}
