/**
 * Alternate looks for every companion form (b11; a Supporter pack extra: rules/supporter.ts). A look recolors the
 * form (and may add a small seasonal touch); the form's shape, face and animations never change, and a look never
 * hides what the form is.
 *
 * - `FormLook`: what the rig wears right now: its classic colors, a season's, or the night look.
 * - `LookChoice`: what the person picked: classic, "follow the seasons" (the island's season: game/world/seasons.ts),
 *   or one season all year.
 * - `nightLook`: also glow softly at night (on top of the choice, from dusk to dawn).
 *
 * Saved on the pet (petStore `look`, `nightLook`). Without the pack, the rig wears classic (`lookNow`'s `supporter`).
 */
import type { Season } from '@/game/world/seasons';

export const FORM_LOOKS = ['classic', 'spring', 'summer', 'autumn', 'winter', 'night'] as const;
export type FormLook = (typeof FORM_LOOKS)[number];

export const LOOK_CHOICES = ['classic', 'seasons', 'spring', 'summer', 'autumn', 'winter'] as const;
export type LookChoice = (typeof LOOK_CHOICES)[number];

/** How dark it must be (0 day … 1 night, the world's own night value) for the night look to show. */
export const NIGHT_LOOK_AT = 0.55;

/** The look the rig wears now. */
export function lookNow(o: { choice: LookChoice; nightLook: boolean; season: Season | null; night: number; supporter: boolean }): FormLook {
  if (!o.supporter) return 'classic';
  if (o.nightLook && o.night >= NIGHT_LOOK_AT) return 'night';
  if (o.choice === 'seasons') return o.season ?? 'classic';
  return o.choice;
}
