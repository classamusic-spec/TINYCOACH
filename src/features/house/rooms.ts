/**
 * b11 (Mallow's house, track "interior"): the room styles inside Mallow's cottage. Looking inside is free; the classic
 * room is everyone's, and three more styles come with the Supporter pack (rules/supporter.ts). Each style is a
 * catalog-like item (`id`, `name`, `price: 0`, `supporter`), so the contract's `itemOwned` / `lockedBySupporter`
 * decide who has it, exactly as for hats and decor: the classic room has no `supporter` flag (free forever).
 *
 * A style changes the bed's quilt, the rug, the wall's inner colour, the lamp and one small touch
 * (world/houseInterior.ts draws it; RoomArt.tsx draws its chip). Plain data only: the 3D chunk, the peek's room row
 * and the Supporter pack's page all read this file. The person's choice is saved on the pet (`room`, petStore v4);
 * what shows is `roomShown` (a pack style shows only while the person has it, never deleting the saved choice).
 */
import { itemOwned, type OwnableItem } from '@/game/rules/supporter';

export const ROOM_CLASSIC = 'room-classic';

/** The lamp beside the bed. */
export type RoomLamp = 'classic' | 'moon' | 'mushroom' | 'sunflower';
/** The rug's pattern. */
export type RoomRug = 'rings' | 'stars' | 'leaf' | 'stripes';
/** The quilt's pattern. */
export type RoomQuilt = 'patches' | 'stars' | 'leaves' | 'stripes';
/** The small touch each style adds. */
export type RoomTouch = 'plant' | 'mobile' | 'moss' | 'bunting';

export interface RoomLook {
  /** The wall's inner plaster, and its lower band (the wainscot). */
  wall: readonly [string, string];
  /** The floorboards (two tones). */
  floor: readonly [string, string];
  rug: RoomRug;
  /** The rug's colours: ground, pattern, edge. */
  rugColors: readonly [string, string, string];
  quilt: RoomQuilt;
  /** The quilt's colours: ground, pattern, cuff. */
  quiltColors: readonly [string, string, string];
  /** The bed's wood and its pillow. */
  bed: readonly [string, string];
  lamp: RoomLamp;
  /** The lamp's light (its shade glows this colour at dusk). */
  glow: string;
  touch: RoomTouch;
}

export interface RoomStyle extends OwnableItem {
  id: string;
  name: string;
  /** One plain line: what it is (the chip's accessible name, the pack's page). */
  blurb: string;
  price: 0;
  /** A Supporter pack extra (absent: free). */
  supporter?: true;
  look: RoomLook;
}

/** The four styles, in the room row's order (classic first). */
export const ROOM_STYLES: readonly RoomStyle[] = [
  {
    id: ROOM_CLASSIC,
    name: 'Classic',
    blurb: 'Cream walls, a patchwork quilt and a little lamp.',
    price: 0,
    look: {
      wall: ['#fff1dc', '#e7cfae'],
      floor: ['#d9a86c', '#c99659'],
      rug: 'rings',
      rugColors: ['#f3a08f', '#fff4e2', '#d97a6a'],
      quilt: 'patches',
      quiltColors: ['#ab9df2', '#f5b4cb', '#fff3dc'],
      bed: ['#b8854f', '#fffaf0'],
      lamp: 'classic',
      glow: '#ffd28a',
      touch: 'plant',
    },
  },
  {
    id: 'room-starry',
    name: 'Starry night',
    blurb: 'Navy walls, a star quilt and a moon lamp.',
    price: 0,
    supporter: true,
    look: {
      wall: ['#3b4f8f', '#2c3c70'],
      floor: ['#a9754a', '#956441'],
      rug: 'stars',
      rugColors: ['#28376b', '#ffe07a', '#1d2a55'],
      quilt: 'stars',
      quiltColors: ['#33478a', '#ffe07a', '#d9e2ff'],
      bed: ['#8a5a36', '#e9eeff'],
      lamp: 'moon',
      glow: '#fff1b0',
      touch: 'mobile',
    },
  },
  {
    id: 'room-mossy',
    name: 'Mossy nook',
    blurb: 'Soft greens, a leaf rug and a mushroom lamp.',
    price: 0,
    supporter: true,
    look: {
      wall: ['#dcebc8', '#b9d39f'],
      floor: ['#c8955c', '#b5834d'],
      rug: 'leaf',
      rugColors: ['#7fbf5c', '#a8db78', '#4f8f3e'],
      quilt: 'leaves',
      quiltColors: ['#79b45a', '#c8ec9a', '#f3f7e4'],
      bed: ['#9a6a3f', '#f6f8ea'],
      lamp: 'mushroom',
      glow: '#ffc9a8',
      touch: 'moss',
    },
  },
  {
    id: 'room-sunny',
    name: 'Sunny loft',
    blurb: 'Warm yellows, a striped rug and a sunflower lamp.',
    price: 0,
    supporter: true,
    look: {
      wall: ['#fff0b6', '#f5d27e'],
      floor: ['#e2b67a', '#d3a568'],
      rug: 'stripes',
      rugColors: ['#ffd25a', '#f6806c', '#fff6dc'],
      quilt: 'stripes',
      quiltColors: ['#ffcf4a', '#ff9f80', '#fffaf0'],
      bed: ['#c98a5a', '#fffdf4'],
      lamp: 'sunflower',
      glow: '#ffe08a',
      touch: 'bunting',
    },
  },
];

const BY_ID = new Map(ROOM_STYLES.map((r) => [r.id, r]));

export const isRoomId = (id: unknown): id is string => typeof id === 'string' && BY_ID.has(id);

/** A style by id (anything unknown is the classic room). */
export function roomById(id: string | null | undefined): RoomStyle {
  return (id && BY_ID.get(id)) || BY_ID.get(ROOM_CLASSIC)!;
}

/** Does the person have this style to use? (The contract's `itemOwned`: free stays free, pack styles need the pack.) */
export function roomOwned(room: RoomStyle, owned: readonly string[], supporter: boolean): boolean {
  return itemOwned(room, owned, supporter);
}

/**
 * The style that shows: the saved one while the person has it, else the classic room. The saved choice itself is never
 * changed here (if the pack comes back, so does the room).
 */
export function roomShown(saved: string | null | undefined, owned: readonly string[], supporter: boolean): RoomStyle {
  const room = roomById(saved);
  return roomOwned(room, owned, supporter) ? room : roomById(ROOM_CLASSIC);
}
