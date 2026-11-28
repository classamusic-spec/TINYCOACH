import type { ActivityId, StickerId, WorldId } from '../engine/activities';

export interface WorldDef {
  id: WorldId;
  index: number;
  name: string;
  activities: readonly ActivityId[];
  /** Total completed activities needed to open this world (participation, not speed). */
  unlockAt: number;
  sticker: StickerId;
  sky: readonly [string, string];
  grass: readonly [string, string];
  accent: string;
}

export const WORLDS: readonly WorldDef[] = [
  {
    id: 'sunny-garden',
    index: 0,
    name: 'Sunny Garden',
    activities: ['water', 'sunshine', 'counting'],
    unlockAt: 0,
    sticker: 'st-world-sunny',
    sky: ['#BFE8FF', '#FFF4D6'],
    grass: ['#9BDB6B', '#6FBF4A'],
    accent: '#FFD23F',
  },
  {
    id: 'rainbow-meadow',
    index: 1,
    name: 'Rainbow Meadow',
    activities: ['color', 'shapes', 'bubbles'],
    unlockAt: 2,
    sticker: 'st-world-rainbow',
    sky: ['#FFD9EC', '#E6F3FF'],
    grass: ['#B6E37F', '#7FC85A'],
    accent: '#F2797B',
  },
  {
    id: 'animal-forest',
    index: 2,
    name: 'Animal Forest',
    activities: ['animals', 'cleanup'],
    unlockAt: 4,
    sticker: 'st-world-forest',
    sky: ['#D3F1DC', '#F3FBE9'],
    grass: ['#7FC765', '#4E9F45'],
    accent: '#C98A4B',
  },
  {
    id: 'music-pond',
    index: 3,
    name: 'Music Pond',
    activities: ['music', 'feelings'],
    unlockAt: 7,
    sticker: 'st-world-pond',
    sky: ['#C9F2EC', '#EAF7FF'],
    grass: ['#8ED89A', '#58B67A'],
    accent: '#3ED8C8',
  },
  {
    id: 'moon-garden',
    index: 4,
    name: 'Dreamy Moon Garden',
    activities: ['memory', 'bedtime'],
    unlockAt: 10,
    sticker: 'st-world-moon',
    sky: ['#3B3F8F', '#8E86D8'],
    grass: ['#6E9FC9', '#4D74A8'],
    accent: '#C9B8F2',
  },
] as const;

export function worldDef(id: WorldId): WorldDef {
  const w = WORLDS.find((x) => x.id === id);
  if (!w) throw new Error(`Unknown world ${id}`);
  return w;
}
