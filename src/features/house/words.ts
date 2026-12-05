/**
 * b10 (Mallow's house): the house's interface words (plain, literal, third person; Mallow's own words are in
 * features/home/lines/house.ts). Only the lazy chunks load this (the cue, the cards, Settings, the bedtime note); the
 * decisions the first load needs are in rules.ts.
 */
import { sleepPlaceOf, type SleepPlace } from '@/game/rules/house';
import type { HouseCue } from './rules';

/** The two choices, in this order everywhere (outside first: where it always slept). */
export const SLEEP_CHOICES: readonly SleepPlace[] = ['outside', 'inside'];

/** Each choice's words under its picture (the card and Settings). */
export const SLEEP_PLACE_LABEL: Readonly<Record<SleepPlace, string>> = {
  outside: 'Outside, under its quilt',
  inside: 'Inside the house',
};

/** The bedtime note's quiet line: where it sleeps now (outside until chosen). */
export function sleepingWhere(saved: SleepPlace | null | undefined): string {
  return sleepPlaceOf(saved) === 'inside' ? 'Sleeping inside' : 'Sleeping outside';
}

/** The question's title, by name. */
export const sleepQuestion = (name: string): string => `Where should ${name} sleep?`;

/** Settings' label, by name. */
export const sleepSettingLabel = (name: string): string => `Where ${name} sleeps`;

/** The cue's words, by name. */
export function houseCueText(cue: HouseCue, name: string): string {
  return cue === 'asleep' ? `${name} is asleep inside.` : `${name} is inside the house.`;
}

/** Said (to screen readers) when Mallow is out of the house again. */
export const outsideAgainText = (name: string): string => `${name} is outside.`;

/** The Knock button's name, by name (its visible word is "Knock"). */
export const knockLabel = (name: string): string => `Knock on ${name}’s door`;
