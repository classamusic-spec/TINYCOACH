/**
 * Mallow's lines for the islands moments (an islet drifting close, a habit taking root or blooming). Warm, short, second
 * person, never about days missed. Spoken through the usual `say()` (ThoughtBubble), so bubbles, sleep and
 * cinematics are respected.
 */
import type { IsletId } from '@/game/rules/islets';
import type { PlantSpecies } from '@/game/rules/rooted';

export const ISLET_LINES: Readonly<Record<IsletId, string>> = {
  'lantern-rock': 'A little lighthouse! Now we can always find our way home.',
  'tea-islet': 'A teapot house… I wonder who keeps the kettle warm.',
  'chime-arch': 'Listen. The new islet sings when the wind comes by.',
  'cloud-orchard': 'Cloud fruit! I hope it tastes like a sunny day.',
  'bell-meadow': 'The bell flowers nod hello. I think they like us.',
  'star-well': 'A wishing well. I already know what I’d wish for.',
};

/** Several at once (a long time since the last open, or an older garden): one line for all. */
export const ISLETS_LINE = 'Look at all our islets. Someone has been building bridges.';

export function rootedLine(name: string, species: PlantSpecies): string {
  const what: Record<PlantSpecies, string> = {
    reeds: 'little reed pond',
    birch: 'young birch',
    lavender: 'lavender patch',
    moonflower: 'moonflower',
    berry: 'berry bush',
    shrub: 'round shrub',
  };
  return `Our ${what[species]} for “${name}” has roots now. It grew from your tiny steps.`;
}

export function bloomLine(name: string): string {
  return `“${name}” is blooming. That’s a lot of tiny steps, all yours.`;
}

export const ROOTED_MANY_LINE = 'So many roots under the island now. They grew from your days.';
