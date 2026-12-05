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

/* ------------------------------------------------------------------ b11: a peek inside */

/** The "Look inside" button's name, by name (its visible words are "Look inside"). */
export const lookInsideLabel = (name: string): string => `Look inside ${name}’s house`;

/** The peek's title, by name. */
export const houseTitle = (name: string): string => `${name}’s house`;

/** The peek's one line under its title: where Mallow is (plain, third person). */
export function peekWhere(place: 'bed' | 'shelf' | 'none', name: string, asleepOutside: boolean): string {
  if (place === 'bed') return `${name} is asleep in its bed.`;
  if (place === 'shelf') return `${name} is on its rug, by the shelf.`;
  return asleepOutside ? `${name} is asleep outside. The bed is made.` : `${name} is out on the grass. The bed is made.`;
}

/** The Island journal's card: what is in the house (no counts). */
export const houseEntryLine = (): string => 'Its bed, its lamp and a shelf for the things you keep.';

/** The room row's label, and a locked style's plain note (its picture stays; the pack's label leads to the pack). */
export const ROOM_ROW_LABEL = 'Room';
export const roomLockedNote = (room: string): string => `${room} comes with the Supporter pack.`;
export const roomLockedLabel = (room: string): string => `${room}, comes with the Supporter pack`;

/** A kept thing's button name: what it is and where it is. */
export function tokenLabel(kind: 'keepsake' | 'flower' | 'postcard', name: string): string {
  if (kind === 'keepsake') return `${name}, a keepsake on the shelf`;
  if (kind === 'flower') return `${name}, a pressed flower in a frame`;
  return `${name}, a postcard pinned up`;
}

/** A kept thing's card: the day it came (or nothing, when unknown). */
export function tokenMeta(kind: 'keepsake' | 'flower' | 'postcard', day: string): string {
  if (!day) return '';
  if (kind === 'keepsake') return `Brought home ${day}`;
  if (kind === 'flower') return `Pressed ${day}`;
  return `Came ${day}`;
}
