/**
 * b11 (Mallow's house, track "interior"): the one round room inside the cottage, as numbers — where the bed, the
 * keepsake shelf, the lamp, the stove, the rug, the window and the door sit, the shelf's places, and where Mallow lies
 * or sits. Pure (no geometry is built here): world/houseInterior.ts draws from these, the peek's camera frames them
 * (scene/peekInside.ts) and the tests check that every piece fits the wall.
 *
 * Everything is in the cottage's own frame, before COTTAGE_SCALE (props.ts buildCottage): y up from the cottage's foot,
 * angles measured round from the door (local +z) toward local +x, as props.ts `onWall` does. The wall is a bellied
 * lathe (`wallR`), the roof's underside closes the room at ROOF_LINE (its cone's base, inside the wall's top), so every
 * piece stands inside the wall's inner face at its height and under that line.
 *
 * The peek looks in from above, from the room's back (PEEK_AZ): the far half of the wall faces the camera, so the
 * things on show stand there — the door and the round window on the left, the shelf over the bed in the middle, the
 * lamp, the pinned cards and the little stove (under the chimney, which the lid takes away) on the right.
 */
import { ROOF_H, ROOF_Y, WALL_H, wallR, COTTAGE_WINDOW_A } from './props';
import { COTTAGE_DOOR } from './layout';
import { SHELF_PLACES, type ShelfKind } from '@/game/rules/houseShelf';

/** The wall's thickness (its inner face is this far inside the plaster). */
export const WALL_T = 0.035;
/** The floor's height above the cottage's foot. */
export const FLOOR_Y = 0.02;
/** The roof's underside: its cone's base (the room's ceiling while the lid is on). */
export const ROOF_LINE = ROOF_Y - ROOF_H / 2;
/** How close a piece may come to the wall's inner face or the roof's underside. */
export const ROOM_CLEAR = 0.004;

/** The wall's inner face at height y. */
export function innerR(y: number): number {
  return wallR(y) - WALL_T;
}

/** A point at angle `a` (radians round from the door), `r` out from the middle. */
export function polar(a: number, r: number): { x: number; z: number } {
  return { x: Math.sin(a) * r, z: Math.cos(a) * r };
}

/**
 * Where the peek's camera looks in from (radians round from the door, in the cottage's frame): the room's back, so
 * the door, the window, the shelf and the stove all stand on the far half of the wall.
 */
export const PEEK_AZ = 2.6;

/** The bed: its middle's angle, its head against the wall (`head`: how far out its head end is), length and width. */
export const BED = { a: -0.8, head: 0.53, length: 0.38, width: 0.25, frame: 0.07, mattress: 0.13, quilt: 0.155, headboard: 0.3, footboard: 0.18 } as const;
/** The bed's middle (on the floor), its long axis pointing out to the wall. */
export const BED_MID = polar(BED.a, BED.head - BED.length / 2);

/** The keepsake shelf: a curved board along the wall over the bed and the lamp (angles, height, depth). */
export const SHELF = { a0: -1.6, a1: -0.42, y: 0.47, depth: 0.075, board: 0.022 } as const;
/** The shelf board's outer edge (its 0.004 bevel included, clear of the wall at the board's top, where the wall leans in). */
export const SHELF_OUTER = innerR(SHELF.y + SHELF.board / 2 + 0.004) - ROOM_CLEAR - 0.004;
/** The keepsakes' places on the shelf (angles, left to right as the peek sees them: from the door's side). */
export const SHELF_SLOTS: readonly number[] = [-0.56, -0.85, -1.14, -1.43];
/** How far out a keepsake stands on the shelf, and how tall it may be. */
export const SHELF_TOKEN = { r: 0.515, h: 0.1, half: 0.032 } as const;
/** Pressed flowers' little frames, on the wall above the shelf (angle, middle height; size). */
export const FRAME_SLOTS: readonly { a: number; y: number }[] = [
  { a: -0.7, y: 0.655 },
  { a: -1.0, y: 0.655 },
  { a: -1.29, y: 0.655 },
];
export const FRAME = { w: 0.078, h: 0.092 } as const;
/** Postcards, pinned to the inside of the door (the far wall faces the peek there): two side by side, one below. */
export const CARD_SLOTS: readonly { a: number; y: number }[] = [
  { a: 0.16, y: 0.47 },
  { a: -0.16, y: 0.47 },
  { a: 0, y: 0.3 },
];
export const CARD = { w: 0.105, h: 0.075 } as const;

/** The bedside table and its lamp. */
export const TABLE = { ...polar(-1.4, 0.45), r: 0.05, h: 0.19 } as const;
export const LAMP_TOP = TABLE.h + 0.21;
/** The little stove, right under the chimney (props.ts: the chimney stands at x −0.28, z −0.05). */
export const STOVE = { x: -0.28, z: -0.05, r: 0.08, h: 0.22, pipe: 0.024 } as const;
/** The stove's pipe rises to just under the roof (the chimney rides on the lid). */
export const PIPE_TOP = ROOF_LINE - 0.008;
/** The rug, in the middle toward the door. */
export const RUG = { ...polar(0.12, 0.16), r: 0.2 } as const;
/** The window from inside (the same window as outside: props.ts COTTAGE_WINDOW_A, 0.52 up, 0.1 across). */
export const WINDOW_IN = { a: COTTAGE_WINDOW_A, y: 0.52, r: 0.1 } as const;
/** The door from inside (the same doorway as outside: layout.ts COTTAGE_DOOR). */
export const DOOR_IN = { a: 0, half: COTTAGE_DOOR.half, bottom: COTTAGE_DOOR.bottom, spring: COTTAGE_DOOR.spring, top: COTTAGE_DOOR.top } as const;
/** The style's small touch: under the window (a plant, a fern), or strung above the door (stars, bunting). */
export const TOUCH = { floor: polar(COTTAGE_WINDOW_A + 0.05, 0.46), string: { a0: -0.36, a1: 0.5, y: 0.7 } } as const;

/** Where Mallow is in the peek: in its bed (asleep inside), by the shelf on its rug (a visit), or not in the house. */
export type MallowPlace = 'bed' | 'shelf' | 'none';

/** Mallow's spot for a place: on the floor (x, z, the height it rests at), facing `face` (radians round from the door). */
export const MALLOW_AT: Readonly<Record<Exclude<MallowPlace, 'none'>, { x: number; z: number; y: number; face: number }>> = {
  // in bed, its middle a little toward the pillow, facing out along the bed into the room
  bed: { ...polar(BED.a, BED.head - BED.length * 0.42), y: BED.mattress - 0.03, face: BED.a + Math.PI },
  // on the rug beside the shelf's end, facing the peek's camera
  shelf: { ...polar(0.46, 0.24), y: FLOOR_Y + 0.006, face: PEEK_AZ },
};
/** How big Mallow is in its house (its height, in the cottage's frame): curled in bed, sitting on a visit. */
export const MALLOW_SIZE = { bed: 0.3, shelf: 0.36 } as const;
/** Its body's half-width at most (in the cottage's frame), so it fits the bed and clears the furniture. */
export const MALLOW_HALF_W = { bed: 0.11, shelf: 0.13 } as const;

/** Where Mallow is drawn in the peek: its house frame says where it is (inside: asleep in bed or on a visit). */
export function mallowPlace(o: { inside: boolean; reason: 'sleep' | 'visit' | null }): MallowPlace {
  if (!o.inside) return 'none';
  return o.reason === 'sleep' ? 'bed' : 'shelf';
}

/** A token's place in the room (the cottage's frame): its middle, and the way it faces (into the room). */
export function tokenPlace(kind: ShelfKind, slot: number): { x: number; y: number; z: number; a: number } {
  if (kind === 'keepsake') {
    const a = SHELF_SLOTS[slot] ?? SHELF_SLOTS[0]!;
    const p = polar(a, SHELF_TOKEN.r);
    return { x: p.x, y: SHELF.y + SHELF.board / 2 + SHELF_TOKEN.h * 0.45, z: p.z, a };
  }
  const s = (kind === 'flower' ? FRAME_SLOTS : CARD_SLOTS)[slot] ?? (kind === 'flower' ? FRAME_SLOTS : CARD_SLOTS)[0]!;
  // (frames hang on the plaster; postcards are pinned to the door's planks)
  const p = polar(s.a, innerR(s.y) - (kind === 'flower' ? 0.012 : 0.04));
  return { x: p.x, y: s.y, z: p.z, a: s.a };
}

/** Every place the room has, per kind (as many as rules/houseShelf.ts SHELF_PLACES). */
export const ROOM_PLACES: Readonly<Record<ShelfKind, number>> = {
  keepsake: Math.min(SHELF_SLOTS.length, SHELF_PLACES.keepsake),
  flower: Math.min(FRAME_SLOTS.length, SHELF_PLACES.flower),
  postcard: Math.min(CARD_SLOTS.length, SHELF_PLACES.postcard),
};

/** A piece of furniture as the fit checks see it: a footprint (points on the floor plan) over a height range. */
export interface RoomPiece {
  name: string;
  /** Floor-plan outline points (x, z) in the cottage's frame. */
  outline: readonly { x: number; z: number }[];
  y0: number;
  y1: number;
}

const circlePts = (x: number, z: number, r: number, n = 12) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * Math.PI * 2) * r, z: z + Math.sin((i / n) * Math.PI * 2) * r }));

/** The bed's four corners on the floor plan. */
export function bedCorners(): { x: number; z: number }[] {
  const ux = Math.sin(BED.a);
  const uz = Math.cos(BED.a);
  const vx = uz;
  const vz = -ux;
  const out: { x: number; z: number }[] = [];
  for (const [su, sv] of [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ] as const) {
    out.push({ x: BED_MID.x + ux * (BED.length / 2) * su + vx * (BED.width / 2) * sv, z: BED_MID.z + uz * (BED.length / 2) * su + vz * (BED.width / 2) * sv });
  }
  return out;
}

/** The shelf board's outline on the floor plan (its outer and inner edges, sampled along its arc; bevel included). */
function shelfOutline(): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  const outer = SHELF_OUTER + 0.004;
  for (let i = 0; i <= 8; i += 1) out.push(polar(SHELF.a0 + ((SHELF.a1 - SHELF.a0) * i) / 8, outer));
  for (let i = 8; i >= 0; i -= 1) out.push(polar(SHELF.a0 + ((SHELF.a1 - SHELF.a0) * i) / 8, outer - SHELF.depth - 0.008));
  return out;
}

/** Where the shelf's three brackets stand (angles). */
export const BRACKETS: readonly number[] = [SHELF.a0 + 0.09, (SHELF.a0 + SHELF.a1) / 2, SHELF.a1 - 0.09];

/** The pieces the fit checks test (tests/unit/house-interior.test.ts): each must stand inside the wall, under the roof. */
export function roomPieces(): RoomPiece[] {
  return [
    { name: 'bed', outline: bedCorners(), y0: FLOOR_Y, y1: BED.headboard },
    { name: 'shelf', outline: shelfOutline(), y0: SHELF.y - SHELF.board / 2 - 0.004, y1: SHELF.y + SHELF.board / 2 + 0.004 },
    ...BRACKETS.map((a, i) => ({ name: `bracket-${i}`, outline: [polar(a, innerR(SHELF.y) - 0.004), polar(a, innerR(SHELF.y) - 0.054)], y0: SHELF.y - SHELF.board / 2 - 0.06, y1: SHELF.y - SHELF.board / 2 })),
    ...SHELF_SLOTS.map((a, i) => {
      const p = polar(a, SHELF_TOKEN.r);
      return { name: `keepsake-${i}`, outline: circlePts(p.x, p.z, SHELF_TOKEN.half, 8), y0: SHELF.y + SHELF.board / 2, y1: SHELF.y + SHELF.board / 2 + SHELF_TOKEN.h };
    }),
    { name: 'table', outline: circlePts(TABLE.x, TABLE.z, TABLE.r), y0: FLOOR_Y, y1: LAMP_TOP },
    { name: 'stove', outline: circlePts(STOVE.x, STOVE.z, STOVE.r), y0: FLOOR_Y, y1: STOVE.h },
    { name: 'pipe', outline: circlePts(STOVE.x, STOVE.z, STOVE.pipe), y0: STOVE.h, y1: PIPE_TOP },
    { name: 'rug', outline: circlePts(RUG.x, RUG.z, RUG.r), y0: FLOOR_Y, y1: FLOOR_Y + 0.012 },
    { name: 'touch', outline: circlePts(TOUCH.floor.x, TOUCH.floor.z, 0.075), y0: FLOOR_Y, y1: 0.24 },
    ...FRAME_SLOTS.map((s, i) => ({ name: `frame-${i}`, outline: [polar(s.a - 0.07, innerR(s.y + FRAME.h / 2) - 0.004), polar(s.a + 0.07, innerR(s.y + FRAME.h / 2) - 0.004)], y0: s.y - FRAME.h / 2, y1: s.y + FRAME.h / 2 })),
    ...CARD_SLOTS.map((s, i) => ({ name: `card-${i}`, outline: [polar(s.a - 0.1, innerR(s.y + CARD.h / 2) - 0.004), polar(s.a + 0.1, innerR(s.y + CARD.h / 2) - 0.004)], y0: s.y - CARD.h / 2, y1: s.y + CARD.h / 2 })),
    { name: 'mallow-bed', outline: circlePts(MALLOW_AT.bed.x, MALLOW_AT.bed.z, MALLOW_HALF_W.bed), y0: MALLOW_AT.bed.y, y1: MALLOW_AT.bed.y + MALLOW_SIZE.bed },
    { name: 'mallow-shelf', outline: circlePts(MALLOW_AT.shelf.x, MALLOW_AT.shelf.z, MALLOW_HALF_W.shelf), y0: MALLOW_AT.shelf.y, y1: MALLOW_AT.shelf.y + MALLOW_SIZE.shelf },
  ];
}

/** Does a piece stand inside the wall's inner face all the way up, and under the roof's underside? */
export function pieceFits(p: RoomPiece): boolean {
  if (p.y1 > ROOF_LINE - ROOM_CLEAR || p.y0 < FLOOR_Y - 1e-6) return false;
  for (let k = 0; k <= 4; k += 1) {
    const y = p.y0 + ((p.y1 - p.y0) * k) / 4;
    const lim = innerR(y);
    for (const q of p.outline) if (Math.hypot(q.x, q.z) > lim + 1e-6) return false;
  }
  return true;
}

/** Interior room height while the lid is off (the wall's top). */
export const WALL_TOP = WALL_H;
