/**
 * Little Sprouts rewards — predictable and deterministic.
 * Every finished activity gives one star. Each activity has two stickers,
 * given in order on the 1st and 2nd completion. Finishing every activity in a
 * world once gives that world's sticker. Worlds open through participation.
 * No random rewards, no streaks, nothing to buy.
 */
import { ACTIVITIES, activityDef, type ActivityId, type StickerId, type WorldId } from '../engine/activities';
import { WORLDS, worldDef } from '../worlds/worlds';

export interface RewardProgress {
  stars: number;
  stickers: StickerId[];
  completions: Partial<Record<ActivityId, number>>;
}

export interface CompletionReward {
  stars: number;
  sticker: StickerId | null;
  worldSticker: StickerId | null;
  newlyUnlocked: WorldId[];
}

export function totalCompletions(p: Pick<RewardProgress, 'completions'>): number {
  return Object.values(p.completions).reduce<number>((sum, n) => sum + (n ?? 0), 0);
}

export function isWorldUnlocked(worldId: WorldId, total: number, allOpen = false): boolean {
  if (allOpen) return true;
  return total >= worldDef(worldId).unlockAt;
}

export function unlockedWorlds(total: number, allOpen = false): WorldId[] {
  return WORLDS.filter((w) => isWorldUnlocked(w.id, total, allOpen)).map((w) => w.id);
}

export function rewardForCompletion(p: RewardProgress, activity: ActivityId): CompletionReward {
  const def = activityDef(activity);
  const sticker = def.stickers.find((s) => !p.stickers.includes(s)) ?? null;

  const before = totalCompletions(p);
  const after = before + 1;
  const newlyUnlocked = WORLDS.filter((w) => w.unlockAt > before && w.unlockAt <= after).map((w) => w.id);

  const completionsAfter = { ...p.completions, [activity]: (p.completions[activity] ?? 0) + 1 };
  const world = worldDef(def.world);
  const worldDone = world.activities.every((a) => (completionsAfter[a] ?? 0) > 0);
  const worldSticker = worldDone && !p.stickers.includes(world.sticker) ? world.sticker : null;

  return { stars: 1, sticker, worldSticker, newlyUnlocked };
}

/** Apply a reward to progress (pure). */
export function applyReward(p: RewardProgress, activity: ActivityId, r: CompletionReward): RewardProgress {
  const stickers = [...p.stickers];
  if (r.sticker && !stickers.includes(r.sticker)) stickers.push(r.sticker);
  if (r.worldSticker && !stickers.includes(r.worldSticker)) stickers.push(r.worldSticker);
  return {
    stars: p.stars + r.stars,
    stickers,
    completions: { ...p.completions, [activity]: (p.completions[activity] ?? 0) + 1 },
  };
}

export interface StickerDef {
  id: StickerId;
  art: string;
  label: string;
  /** For world stickers the world they celebrate. */
  world?: WorldId;
}

const STICKER_ART: Record<string, { art: string; label: string }> = {
  'st-watering-can': { art: 'wateringCan', label: 'Watering can' },
  'st-raindrop': { art: 'drop', label: 'Raindrop' },
  'st-sun': { art: 'sun', label: 'Sunny' },
  'st-cloud': { art: 'cloud', label: 'Cloud' },
  'st-balloon': { art: 'balloon', label: 'Balloon' },
  'st-rainbow': { art: 'rainbow', label: 'Rainbow' },
  'st-star-shape': { art: 'shapeStar', label: 'Star shape' },
  'st-blocks': { art: 'block', label: 'Block' },
  'st-puppy': { art: 'dog', label: 'Puppy' },
  'st-kitty': { art: 'cat', label: 'Kitty' },
  'st-flower': { art: 'flower', label: 'Flower' },
  'st-ladybug': { art: 'ladybug', label: 'Ladybug' },
  'st-teddy': { art: 'teddy', label: 'Teddy' },
  'st-duck': { art: 'duck', label: 'Duck' },
  'st-music-note': { art: 'musicNote', label: 'Music note' },
  'st-froggy': { art: 'frog', label: 'Froggy' },
  'st-bubble': { art: 'bubble', label: 'Bubble' },
  'st-butterfly': { art: 'butterfly', label: 'Butterfly' },
  'st-heart': { art: 'heart', label: 'Heart' },
  'st-smile': { art: 'buddyHappy', label: 'Big smile' },
  'st-mushroom': { art: 'mushroom', label: 'Mushroom' },
  'st-leaf': { art: 'leaf', label: 'Leaf' },
  'st-moon': { art: 'moon', label: 'Moon' },
  'st-star': { art: 'star', label: 'Star' },
  'st-world-sunny': { art: 'island-sunny-garden', label: 'Sunny Garden' },
  'st-world-rainbow': { art: 'island-rainbow-meadow', label: 'Rainbow Meadow' },
  'st-world-forest': { art: 'island-animal-forest', label: 'Animal Forest' },
  'st-world-pond': { art: 'island-music-pond', label: 'Music Pond' },
  'st-world-moon': { art: 'island-moon-garden', label: 'Moon Garden' },
};

export const STICKERS: readonly StickerDef[] = [
  ...ACTIVITIES.flatMap((a) => a.stickers.map((id) => ({ id, ...STICKER_ART[id]! }))),
  ...WORLDS.map((w) => ({ id: w.sticker, world: w.id, ...STICKER_ART[w.sticker]! })),
];

export function stickerDef(id: StickerId): StickerDef | undefined {
  return STICKERS.find((s) => s.id === id);
}

/** How many little flowers decorate the world map (grows with stars, capped). */
export function mapDecorCount(stars: number): number {
  return Math.max(0, Math.min(36, stars));
}
